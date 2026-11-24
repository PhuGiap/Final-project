
import { Prisma } from "@prisma/client";
import prisma from "../../lib/prisma";

interface CreateBookingInput {
  userId: number;
  tripId: number;
  seatIds: number[];
}

const HOLD_DURATION_MINUTES = 10;
const MAX_TRANSACTION_ATTEMPTS = 3;

export class BookingError extends Error {
  statusCode: number;

  constructor(message: string, statusCode: number) {
    super(message);
    this.name = "BookingError";
    this.statusCode = statusCode;
  }
}

export const createBooking = async ({
  userId,
  tripId,
  seatIds,
}: CreateBookingInput) => {
  if (!Number.isSafeInteger(userId) || userId < 1) {
    throw new BookingError("Người dùng không hợp lệ.", 401);
  }

  if (!Number.isSafeInteger(tripId) || tripId < 1) {
    throw new BookingError("ID chuyến xe không hợp lệ.", 400);
  }

  if (
    !Array.isArray(seatIds) ||
    seatIds.length === 0 ||
    seatIds.length > 10 ||
    seatIds.some((id) => !Number.isSafeInteger(id) || id < 1) ||
    new Set(seatIds).size !== seatIds.length
  ) {
    throw new BookingError("Danh sách ghế không hợp lệ.", 400);
  }

  for (
    let attempt = 1;
    attempt <= MAX_TRANSACTION_ATTEMPTS;
    attempt += 1
  ) {
    try {
      return await prisma.$transaction(
        async (tx) => {
          const now = new Date();
          const expiresAt = new Date(
            now.getTime() + HOLD_DURATION_MINUTES * 60 * 1000,
          );

          const trip = await tx.trip.findUnique({
            where: { id: tripId },
            select: {
              id: true,
              operatorName: true,
              fromCity: true,
              toCity: true,
              departureAt: true,
              arrivalAt: true,
              price: true,
            },
          });

          if (!trip) {
            throw new BookingError("Không tìm thấy chuyến xe.", 404);
          }

          if (trip.departureAt <= now) {
            throw new BookingError(
              "Chuyến xe đã khởi hành hoặc không còn hợp lệ.",
              400,
            );
          }

          // Lock requested seat rows in a stable order.
          // Concurrent transactions requesting the same seats must wait.
          const lockedSeats = await tx.$queryRaw<Array<{ id: number }>>(
            Prisma.sql`
              SELECT "id"
              FROM "Seat"
              WHERE "tripId" = ${tripId}
                AND "id" IN (${Prisma.join(seatIds)})
              ORDER BY "id"
              FOR UPDATE
            `,
          );

          if (lockedSeats.length !== seatIds.length) {
            throw new BookingError(
              "Một hoặc nhiều ghế không thuộc chuyến xe này.",
              400,
            );
          }

          // Check occupancy only after acquiring the seat locks.
          const seats = await tx.seat.findMany({
            where: {
              id: { in: seatIds },
              tripId,
            },
            select: {
              id: true,
              seatCode: true,
              bookingSeats: {
                where: {
                  booking: {
                    OR: [
                      { status: "CONFIRMED" },
                      {
                        status: "PENDING",
                        expiresAt: { gt: now },
                      },
                    ],
                  },
                },
                select: {
                  id: true,
                },
              },
            },
          });

          const occupiedSeats = seats.filter(
            (seat) => seat.bookingSeats.length > 0,
          );

          if (occupiedSeats.length > 0) {
            throw new BookingError(
              `Ghế ${occupiedSeats
                .map((seat) => seat.seatCode)
                .join(", ")} đã được đặt. Vui lòng chọn ghế khác.`,
              409,
            );
          }

          const booking = await tx.booking.create({
            data: {
              userId,
              tripId,
              totalAmount: trip.price * seatIds.length,
              status: "PENDING",
              expiresAt,
              bookingSeats: {
                create: seats.map((seat) => ({
                  seatId: seat.id,
                  price: trip.price,
                })),
              },
            },
            include: {
              bookingSeats: {
                include: {
                  seat: {
                    select: {
                      seatCode: true,
                      floor: true,
                    },
                  },
                },
              },
            },
          });

          return {
            id: booking.id,
            bookingCode: booking.bookingCode,
            status: booking.status,
            totalAmount: booking.totalAmount,
            createdAt: booking.createdAt,
            expiresAt: booking.expiresAt,
            trip: {
              id: trip.id,
              operatorName: trip.operatorName,
              fromCity: trip.fromCity,
              toCity: trip.toCity,
              departureAt: trip.departureAt,
              arrivalAt: trip.arrivalAt,
            },
            seats: booking.bookingSeats.map((item) => ({
              seatCode: item.seat.seatCode,
              floor: item.seat.floor,
              price: item.price,
            })),
          };
        },
        {
          isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
        },
      );
    } catch (error) {
      const isSerializationConflict =
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2034";

      if (isSerializationConflict && attempt < MAX_TRANSACTION_ATTEMPTS) {
        continue;
      }

      if (isSerializationConflict) {
        throw new BookingError(
          "Hệ thống đang xử lý nhiều yêu cầu đặt vé. Vui lòng thử lại.",
          409,
        );
      }

      throw error;
    }
  }

  throw new BookingError("Không thể tạo đặt vé. Vui lòng thử lại.", 409);
};
export const expirePendingBookings = async (): Promise<number> => {
  const result = await prisma.booking.updateMany({
    where: {
      status: "PENDING",
      expiresAt: {
        lte: new Date(),
      },
    },
    data: {
      status: "EXPIRED",
    },
  });

  return result.count;
};

export const getMyBookings = async (userId: number) => {
  // Update expired bookings before retrieving the user's bookings.
  await expirePendingBookings();

  const bookings = await prisma.booking.findMany({
    where: {
      userId,
    },
    orderBy: {
      createdAt: "desc",
    },
    include: {
      trip: {
        select: {
          id: true,
          operatorName: true,
          busType: true,
          fromCity: true,
          toCity: true,
          departureAt: true,
          arrivalAt: true,
        },
      },
      bookingSeats: {
        include: {
          seat: {
            select: {
              seatCode: true,
              floor: true,
            },
          },
        },
      },
    },
  });

  return bookings.map((booking) => ({
    id: booking.id,
    bookingCode: booking.bookingCode,
    status: booking.status,
    totalAmount: booking.totalAmount,
    createdAt: booking.createdAt,
    expiresAt: booking.expiresAt,
    trip: booking.trip,
    seats: booking.bookingSeats.map((item) => ({
      seatCode: item.seat.seatCode,
      floor: item.seat.floor,
      price: item.price,
    })),
  }));
};

export const getBookingById = async (
  userId: number,
  bookingId: number,
) => {
  if (!Number.isSafeInteger(bookingId) || bookingId < 1) {
    throw new BookingError("ID đặt vé không hợp lệ.", 400);
  }

  await expirePendingBookings();

  const booking = await prisma.booking.findFirst({
    where: {
      id: bookingId,
      userId,
    },
    include: {
      trip: {
        select: {
          id: true,
          operatorName: true,
          busType: true,
          fromCity: true,
          toCity: true,
          departureAt: true,
          arrivalAt: true,
        },
      },
      bookingSeats: {
        include: {
          seat: {
            select: {
              seatCode: true,
              floor: true,
            },
          },
        },
      },
    },
  });

  if (!booking) {
    throw new BookingError("Không tìm thấy vé.", 404);
  }

  return {
    id: booking.id,
    bookingCode: booking.bookingCode,
    status: booking.status,
    totalAmount: booking.totalAmount,
    createdAt: booking.createdAt,
    expiresAt: booking.expiresAt,
    trip: booking.trip,
    seats: booking.bookingSeats.map((item) => ({
      seatCode: item.seat.seatCode,
      floor: item.seat.floor,
      price: item.price,
    })),
  };
};

export const cancelBooking = async (
  userId: number,
  bookingId: number,
) => {
  if (!Number.isSafeInteger(bookingId) || bookingId < 1) {
    throw new BookingError("ID đặt vé không hợp lệ.", 400);
  }

  await expirePendingBookings();

  const booking = await prisma.booking.findFirst({
    where: {
      id: bookingId,
      userId,
    },
    select: {
      id: true,
      status: true,
      trip: {
        select: {
          departureAt: true,
        },
      },
    },
  });

  if (!booking) {
    throw new BookingError("Không tìm thấy vé.", 404);
  }

  if (booking.status !== "PENDING") {
    throw new BookingError(
      "Chỉ có thể hủy vé đang chờ thanh toán.",
      400,
    );
  }

  if (booking.trip.departureAt <= new Date()) {
    throw new BookingError(
      "Không thể hủy vé của chuyến xe đã khởi hành.",
      400,
    );
  }

  const result = await prisma.booking.updateMany({
    where: {
      id: bookingId,
      userId,
      status: "PENDING",
      expiresAt: {
        gt: new Date(),
      },
      trip: {
        departureAt: {
          gt: new Date(),
        },
      },
    },
    data: {
      status: "CANCELLED",
    },
  });

  if (result.count === 0) {
    throw new BookingError(
      "Vé đã thay đổi trạng thái hoặc hết hạn. Vui lòng tải lại danh sách vé.",
      409,
    );
  }

  return {
    id: booking.id,
    status: "CANCELLED" as const,
    message: "Hủy vé thành công.",
  };
};

