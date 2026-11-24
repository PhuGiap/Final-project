import type { Response } from "express";
import type { AuthenticatedRequest } from "../../middlewares/auth.middleware";
import {
  createVnpayPayment,
  processVnpayIpn,
  getPaymentStatus,
  PaymentError,
} from "./payment.service";

export const createVnpayPaymentController = async (
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> => {
  try {
    const userId = req.userId;

    if (!userId) {
      res.status(401).json({
        success: false,
        message: "Bạn cần đăng nhập để thanh toán.",
      });
      return;
    }

    const { bookingId } = req.body as {
      bookingId?: unknown;
    };

    if (
      typeof bookingId !== "number" ||
      !Number.isSafeInteger(bookingId) ||
      bookingId < 1
    ) {
      res.status(400).json({
        success: false,
        message: "ID đặt vé không hợp lệ.",
      });
      return;
    }

    const result = await createVnpayPayment(
      userId,
      bookingId,
      req.ip || "127.0.0.1",
    );

    res.status(200).json({
      success: true,
      message: "Tạo yêu cầu thanh toán VNPay thành công.",
      data: result,
    });
  } catch (error) {
    if (error instanceof PaymentError) {
      res.status(error.statusCode).json({
        success: false,
        message: error.message,
      });
      return;
    }

    console.error("Create VNPay payment error:", error);

    res.status(500).json({
      success: false,
      message: "Đã xảy ra lỗi khi tạo yêu cầu thanh toán.",
    });
  }
};
export const getPaymentStatusController = async (
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> => {
  try {
    const userId = req.userId;

    if (!userId) {
      res.status(401).json({
        success: false,
        message: "Bạn cần đăng nhập để kiểm tra thanh toán.",
      });
      return;
    }

    const txnRef = req.params.txnRef;

    if (typeof txnRef !== "string") {
      res.status(400).json({
        success: false,
        message: "Mã giao dịch không hợp lệ.",
      });
      return;
    }

    const result = await getPaymentStatus(userId, txnRef);

    res.status(200).json({
      success: true,
      message: "Lấy trạng thái thanh toán thành công.",
      data: result,
    });
  } catch (error) {
    if (error instanceof PaymentError) {
      res.status(error.statusCode).json({
        success: false,
        message: error.message,
      });
      return;
    }

    console.error("Get payment status error:", error);

    res.status(500).json({
      success: false,
      message: "Đã xảy ra lỗi khi kiểm tra trạng thái thanh toán.",
    });
  }
};

export const vnpayIpnController = async (
  req: import("express").Request,
  res: Response,
): Promise<void> => {
  console.log("[VNPay IPN] Controller reached");

  try {
    const rawQuery: Record<string, string> = {};

    for (const [key, value] of Object.entries(req.query)) {
      if (typeof value === "string") {
        rawQuery[key] = value;
      }
    }

    console.log("[VNPay IPN] Processing request");

    const result = await processVnpayIpn(rawQuery);

    console.log("[VNPay IPN] Processing result:", result);

    res.status(200).json(result);
  } catch (error) {
    console.error("[VNPay] IPN controller error:", error);

    res.status(200).json({
      RspCode: "99",
      Message: "Unknown error",
    });
  }
};
export const vnpayReturnController = (
  req: import("express").Request,
  res: Response,
): void => {
  const clientUrl = process.env.CLIENT_URL?.trim();

  if (!clientUrl) {
    res.status(500).send("CLIENT_URL is not configured.");
    return;
  }

  const txnRef =
    typeof req.query.vnp_TxnRef === "string"
      ? req.query.vnp_TxnRef
      : "";

  const responseCode =
    typeof req.query.vnp_ResponseCode === "string"
      ? req.query.vnp_ResponseCode
      : "";

  const redirectUrl = new URL("/payment/result", clientUrl);

  redirectUrl.searchParams.set("txnRef", txnRef);
  redirectUrl.searchParams.set("status", "processing");
  redirectUrl.searchParams.set("responseCode", responseCode);

  res.redirect(302, redirectUrl.toString());
};