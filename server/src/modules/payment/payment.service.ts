import {
  createHmac,
  randomBytes,
  timingSafeEqual,
} from "node:crypto";

import prisma from "../../lib/prisma";

const VN_PAY_VERSION = "2.1.0";
const VN_PAY_CURRENCY = "VND";
const VN_PAY_LOCALE = "vn";

export class PaymentError extends Error {
  statusCode: number;

  constructor(message: string, statusCode: number) {
    super(message);
    this.name = "PaymentError";
    this.statusCode = statusCode;
  }
}

const getVnpayConfig = () => {
  const tmnCode = process.env.VNPAY_TMN_CODE?.trim();
  const hashSecret = process.env.VNPAY_HASH_SECRET?.trim();
  const paymentUrl = process.env.VNPAY_URL?.trim();
  const returnUrl = process.env.VNPAY_RETURN_URL?.trim();

  if (!tmnCode || !hashSecret || !paymentUrl || !returnUrl) {
    throw new PaymentError(
      "Cấu hình VNPay chưa đầy đủ. Vui lòng kiểm tra file .env.",
      500,
    );
  }

  return { tmnCode, hashSecret, paymentUrl, returnUrl };
};

const formatVnpayDate = (date: Date): string => {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Ho_Chi_Minh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);

  const values = Object.fromEntries(
    parts.map((part) => [part.type, part.value]),
  );

  return (
    values.year +
    values.month +
    values.day +
    values.hour +
    values.minute +
    values.second
  );
};

const sortAndEncodeParams = (
  params: Record<string, string>,
): string => {
  return Object.keys(params)
    .sort()
    .map((key) => {
      const encodedKey = encodeURIComponent(key).replace(/%20/g, "+");
      const encodedValue = encodeURIComponent(params[key]).replace(
        /%20/g,
        "+",
      );

      return `${encodedKey}=${encodedValue}`;
    })
    .join("&");
};

const createVnpaySignature = (
  params: Record<string, string>,
  secret: string,
): string => {
  const signData = sortAndEncodeParams(params);

  return createHmac("sha512", secret)
    .update(signData, "utf8")
    .digest("hex");
};

const normalizeIpAddress = (ipAddress: string): string => {
  const normalized = ipAddress.replace(/^::ffff:/, "").trim();

  if (
    !normalized ||
    normalized.length > 45 ||
    !/^[0-9a-fA-F:.]+$/.test(normalized)
  ) {
    return "127.0.0.1";
  }

  return normalized;
};

export const createVnpayPayment = async (
  userId: number,
  bookingIds: number[],
  ipAddress: string,
) => {
  if (!Number.isSafeInteger(userId) || userId < 1) {
    throw new PaymentError("Người dùng không hợp lệ.", 401);
  }

  if (!Array.isArray(bookingIds) || bookingIds.length === 0) {
    throw new PaymentError("ID đặt vé không hợp lệ.", 400);
  }

  const { tmnCode, hashSecret, paymentUrl, returnUrl } = getVnpayConfig();
  const now = new Date();

  // Expire overdue holds before checking the requested bookings.
  await prisma.booking.updateMany({
    where: {
      userId,
      status: "PENDING",
      expiresAt: { lte: now },
    },
    data: { status: "EXPIRED" },
  });

  const bookings = await prisma.booking.findMany({
    where: {
      id: { in: bookingIds },
      userId,
    },
    select: {
      id: true,
      bookingCode: true,
      totalAmount: true,
      status: true,
      expiresAt: true,
      trip: {
        select: {
          departureAt: true,
        },
      },
    },
  });

  if (bookings.length !== bookingIds.length) {
    throw new PaymentError("Không tìm thấy đầy đủ thông tin vé.", 404);
  }

  for (const booking of bookings) {
    if (booking.status !== "PENDING") {
      throw new PaymentError(
        `Vé ${booking.bookingCode} không ở trạng thái chờ thanh toán.`,
        409,
      );
    }

    if (!booking.expiresAt || booking.expiresAt <= now) {
      await prisma.booking.updateMany({
        where: {
          id: booking.id,
          userId,
          status: "PENDING",
        },
        data: { status: "EXPIRED" },
      });

      throw new PaymentError(
        `Thời gian giữ vé ${booking.bookingCode} đã hết. Vui lòng đặt vé lại.`,
        409,
      );
    }

    if (booking.trip.departureAt <= now) {
      throw new PaymentError(
        "Chuyến xe đã khởi hành hoặc không còn hợp lệ.",
        400,
      );
    }

    if (
      !Number.isSafeInteger(booking.totalAmount) ||
      booking.totalAmount <= 0
    ) {
      throw new PaymentError("Số tiền thanh toán không hợp lệ.", 400);
    }
  }

  const primaryBooking = bookings[0];
  const totalAmount = bookings.reduce((sum, item) => sum + item.totalAmount, 0);
  const batchTxnRef = `${primaryBooking.id}${Date.now()}${randomBytes(4).toString("hex")}`;

  await prisma.payment.deleteMany({
    where: {
      bookingId: { in: bookingIds },
      status: "PENDING",
    },
  });

  const createdPayments = await prisma.$transaction(
    bookings.map((item, index) =>
      prisma.payment.create({
        data: {
          bookingId: item.id,
          txnRef:
            bookings.length === 1
              ? batchTxnRef
              : `${batchTxnRef}-${index + 1}`,
          amount: item.totalAmount,
          status: "PENDING",
          paymentMethod: "VNPAY",
        },
        select: {
          id: true,
          txnRef: true,
          amount: true,
        },
      }),
    ),
  );

  const bookingCodesLabel = bookings.map((item) => item.bookingCode).join(" ");

  const params: Record<string, string> = {
    vnp_Version: VN_PAY_VERSION,
    vnp_Command: "pay",
    vnp_TmnCode: tmnCode,
    vnp_Amount: String(totalAmount * 100),
    vnp_CurrCode: VN_PAY_CURRENCY,
    vnp_TxnRef: batchTxnRef,
    vnp_OrderInfo: `Thanh toan ve BusGo ${bookingCodesLabel}`,
    vnp_OrderType: "other",
    vnp_Locale: VN_PAY_LOCALE,
    vnp_ReturnUrl: returnUrl,
    vnp_IpAddr: normalizeIpAddress(ipAddress),
    vnp_CreateDate: formatVnpayDate(now),
  };

  const queryString = sortAndEncodeParams(params);
  const signature = createVnpaySignature(params, hashSecret);

  return {
    paymentId: createdPayments[0].id,
    txnRef: batchTxnRef,
    amount: totalAmount,
    paymentUrl: `${paymentUrl}?${queryString}&vnp_SecureHash=${signature}`,
  };
};

export interface VnpayIpnResult {
  RspCode: string;
  Message: string;
}

export const processVnpayIpn = async (
  rawQuery: Record<string, string>,
): Promise<VnpayIpnResult> => {
  const { tmnCode, hashSecret } = getVnpayConfig();

  const receivedHash = rawQuery.vnp_SecureHash;

  if (!receivedHash || !/^[a-fA-F0-9]{128}$/.test(receivedHash)) {
    return { RspCode: "97", Message: "Invalid signature" };
  }

  const params: Record<string, string> = {};

  for (const [key, value] of Object.entries(rawQuery)) {
    if (
      key.startsWith("vnp_") &&
      key !== "vnp_SecureHash" &&
      key !== "vnp_SecureHashType"
    ) {
      params[key] = value;
    }
  }

  const expectedHash = createVnpaySignature(params, hashSecret);
  const receivedBuffer = Buffer.from(receivedHash, "hex");
  const expectedBuffer = Buffer.from(expectedHash, "hex");

  if (
    receivedBuffer.length !== expectedBuffer.length ||
    !timingSafeEqual(receivedBuffer, expectedBuffer)
  ) {
    return { RspCode: "97", Message: "Invalid signature" };
  }

  if (params.vnp_TmnCode !== tmnCode) {
    return { RspCode: "97", Message: "Invalid merchant" };
  }

  const txnRef = params.vnp_TxnRef;
  const amountRaw = params.vnp_Amount;
  const responseCode = params.vnp_ResponseCode;
  const transactionStatus = params.vnp_TransactionStatus;

  if (
    !txnRef ||
    !amountRaw ||
    !/^\d+$/.test(amountRaw) ||
    !responseCode ||
    !transactionStatus
  ) {
    return { RspCode: "99", Message: "Invalid payment data" };
  }

  const amountInSmallestUnit = Number(amountRaw);

  if (!Number.isSafeInteger(amountInSmallestUnit)) {
    return { RspCode: "04", Message: "Invalid amount" };
  }

  try {
    const payments = await prisma.payment.findMany({
      where: {
        OR: [
          { txnRef },
          { txnRef: { startsWith: `${txnRef}-` } },
        ],
      },
      orderBy: { id: "asc" },
      include: {
        booking: {
          include: {
            trip: {
              select: { departureAt: true },
            },
          },
        },
      },
    });

    if (payments.length === 0) {
      return { RspCode: "01", Message: "Order not found" };
    }

    const expectedTotalAmount = payments.reduce(
      (sum, item) => sum + item.amount,
      0,
    );

    if (amountInSmallestUnit !== expectedTotalAmount * 100) {
      return { RspCode: "04", Message: "Invalid amount" };
    }

    // A previously processed notification is acknowledged idempotently.
    if (
      payments.every(
        (item) => item.status === "SUCCESS" || item.status === "FAILED",
      )
    ) {
      return { RspCode: "00", Message: "Confirm Success" };
    }

    const transactionNo = params.vnp_TransactionNo?.trim() || null;
    const bankCode = params.vnp_BankCode;
    const payDateRaw = params.vnp_PayDate;

    const payDate =
      payDateRaw && /^\d{14}$/.test(payDateRaw)
        ? new Date(
            `${payDateRaw.slice(0, 4)}-${payDateRaw.slice(4, 6)}-${payDateRaw.slice(6, 8)}T${payDateRaw.slice(8, 10)}:${payDateRaw.slice(10, 12)}:${payDateRaw.slice(12, 14)}+07:00`,
          )
        : null;

    const isSuccessful =
      responseCode === "00" && transactionStatus === "00";

    const resolveTransactionNo = (index: number) =>
      transactionNo
        ? index === 0
          ? transactionNo
          : `${transactionNo}-${index + 1}`
        : null;

    if (!isSuccessful) {
      await prisma.$transaction(
        payments.map((payment, index) =>
          prisma.payment.updateMany({
            where: {
              id: payment.id,
              status: "PENDING",
            },
            data: {
              status: "FAILED",
              responseCode,
              bankCode: bankCode || null,
              transactionNo: resolveTransactionNo(index),
              payDate,
            },
          }),
        ),
      );

      return { RspCode: "00", Message: "Confirm Success" };
    }

    const now = new Date();

    await prisma.$transaction(async (tx) => {
      let updatedCount = 0;

      for (let i = 0; i < payments.length; i++) {
        const payment = payments[i];
        const resUpdate = await tx.payment.updateMany({
          where: {
            id: payment.id,
            status: "PENDING",
          },
          data: {
            status: "SUCCESS",
            responseCode,
            bankCode: bankCode || null,
            transactionNo: resolveTransactionNo(i),
            payDate,
          },
        });

        updatedCount += resUpdate.count;
      }

      if (updatedCount === 0) {
        return;
      }

      for (const payment of payments) {
        const booking = payment.booking;
        const bookingIsEligible =
          booking.status === "PENDING" &&
          booking.expiresAt !== null &&
          booking.expiresAt > now &&
          booking.trip.departureAt > now;

        if (bookingIsEligible) {
          await tx.booking.updateMany({
            where: {
              id: booking.id,
              status: "PENDING",
              expiresAt: { gt: now },
              trip: {
                departureAt: { gt: now },
              },
            },
            data: {
              status: "CONFIRMED",
              expiresAt: null,
            },
          });
        } else {
          console.error(
            `[VNPay] Payment ${txnRef} succeeded, but booking ${booking.id} is no longer eligible. Manual review/refund may be required.`,
          );
        }
      }
    });

    return { RspCode: "00", Message: "Confirm Success" };
  } catch (error) {
    console.error("[VNPay] IPN processing error:", error);
    return { RspCode: "99", Message: "Unknown error" };
  }
};

export const getPaymentStatus = async (
  userId: number,
  txnRef: string,
) => {
  if (!Number.isSafeInteger(userId) || userId < 1) {
    throw new PaymentError("Người dùng không hợp lệ.", 401);
  }

  if (!txnRef || !/^[a-zA-Z0-9_-]{1,100}$/.test(txnRef)) {
    throw new PaymentError("Mã giao dịch không hợp lệ.", 400);
  }

  const matchedPayments = await prisma.payment.findMany({
    where: {
      OR: [
        { txnRef },
        { txnRef: { startsWith: `${txnRef}-` } },
      ],
      booking: {
        userId,
      },
    },
    orderBy: { id: "asc" },
    select: {
      txnRef: true,
      amount: true,
      status: true,
      paymentMethod: true,
      createdAt: true,
      updatedAt: true,
      booking: {
        select: {
          id: true,
          bookingCode: true,
          status: true,
          expiresAt: true,
        },
      },
    },
  });

  if (matchedPayments.length === 0) {
    throw new PaymentError(
      "Không tìm thấy giao dịch hoặc bạn không có quyền xem giao dịch này.",
      404,
    );
  }

  const primaryPayment = matchedPayments[0];
  const combinedAmount = matchedPayments.reduce(
    (sum, item) => sum + item.amount,
    0,
  );

  return {
    txnRef,
    amount: combinedAmount,
    paymentStatus: primaryPayment.status,
    paymentMethod: primaryPayment.paymentMethod,
    createdAt: primaryPayment.createdAt,
    updatedAt: primaryPayment.updatedAt,
    booking: {
      id: primaryPayment.booking.id,
      bookingCode: matchedPayments
        .map((item) => item.booking.bookingCode)
        .join(", "),
      status: primaryPayment.booking.status,
      expiresAt: primaryPayment.booking.expiresAt,
    },
  };
};