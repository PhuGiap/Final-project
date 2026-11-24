import type { Response } from "express";
import type { AuthenticatedRequest } from "../../middlewares/auth.middleware";
import {
  BookingError,
  cancelBooking,
  createBooking,
  getBookingById,
  getMyBookings,
} from "./booking.service";

export const createBookingController = async (
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> => {
  try {
    const userId = req.userId;

    if (!userId) {
      res.status(401).json({
        success: false,
        message: "Bạn cần đăng nhập để đặt vé.",
      });
      return;
    }

    const { tripId, seatIds } = req.body as {
      tripId?: unknown;
      seatIds?: unknown;
    };

    if (
      typeof tripId !== "number" ||
      !Number.isSafeInteger(tripId) ||
      !Array.isArray(seatIds) ||
      !seatIds.every((id): id is number => typeof id === "number")
    ) {
      res.status(400).json({
        success: false,
        message: "Dữ liệu đặt vé không hợp lệ.",
      });
      return;
    }

    const booking = await createBooking({
      userId,
      tripId,
      seatIds,
    });

    res.status(201).json({
      success: true,
      message: "Đặt vé thành công. Vui lòng hoàn tất bước xác nhận tiếp theo.",
      data: booking,
    });
  } catch (error) {
    if (error instanceof BookingError) {
      res.status(error.statusCode).json({
        success: false,
        message: error.message,
      });
      return;
    }

    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "P2034"
    ) {
      res.status(409).json({
        success: false,
        message: "Ghế vừa được người khác đặt. Vui lòng tải lại sơ đồ ghế.",
      });
      return;
    }

    console.error("Create booking error:", error);

    res.status(500).json({
      success: false,
      message: "Đã xảy ra lỗi khi đặt vé.",
    });
  }
};

export const getMyBookingsController = async (
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> => {
  try {
    const userId = req.userId;

    if (!userId) {
      res.status(401).json({
        success: false,
        message: "Bạn cần đăng nhập để xem vé.",
      });
      return;
    }

    const bookings = await getMyBookings(userId);

    res.status(200).json({
      success: true,
      message: "Lấy danh sách vé thành công.",
      data: bookings,
    });
  } catch (error) {
    console.error("Get my bookings error:", error);

    res.status(500).json({
      success: false,
      message: "Đã xảy ra lỗi khi lấy danh sách vé.",
    });
  }
};

export const getBookingByIdController = async (
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> => {
  try {
    const userId = req.userId;

    if (!userId) {
      res.status(401).json({
        success: false,
        message: "Bạn cần đăng nhập để xem chi tiết vé.",
      });
      return;
    }

    const bookingId = Number(req.params.id);
    const booking = await getBookingById(userId, bookingId);

    res.status(200).json({
      success: true,
      message: "Lấy chi tiết vé thành công.",
      data: booking,
    });
  } catch (error) {
    if (error instanceof BookingError) {
      res.status(error.statusCode).json({
        success: false,
        message: error.message,
      });
      return;
    }

    console.error("Get booking detail error:", error);

    res.status(500).json({
      success: false,
      message: "Đã xảy ra lỗi khi lấy chi tiết vé.",
    });
  }
};

export const cancelBookingController = async (
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> => {
  try {
    const userId = req.userId;

    if (!userId) {
      res.status(401).json({
        success: false,
        message: "Bạn cần đăng nhập để hủy vé.",
      });
      return;
    }

    const bookingId = Number(req.params.id);
    const result = await cancelBooking(userId, bookingId);

    res.status(200).json({
      success: true,
      message: result.message,
      data: result,
    });
  } catch (error) {
    if (error instanceof BookingError) {
      res.status(error.statusCode).json({
        success: false,
        message: error.message,
      });
      return;
    }

    console.error("Cancel booking error:", error);

    res.status(500).json({
      success: false,
      message: "Đã xảy ra lỗi khi hủy vé.",
    });
  }
};