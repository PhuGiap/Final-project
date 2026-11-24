
import type { Request, Response } from "express";
import {
  getTripSeats,
  searchTrips,
} from "./trip.service";

export const searchTripsController = async (
  req: Request,
  res: Response,
): Promise<void> => {
  try {
    const from = req.query.from;
    const to = req.query.to;
    const departureDate = req.query.departureDate;
    const passengersValue = req.query.passengers ?? "1";

    if (
      typeof from !== "string" ||
      typeof to !== "string" ||
      typeof departureDate !== "string" ||
      typeof passengersValue !== "string"
    ) {
      res.status(400).json({
        success: false,
        message: "Tham số tìm kiếm không hợp lệ.",
      });
      return;
    }

    if (!from.trim() || !to.trim() || !departureDate.trim()) {
      res.status(400).json({
        success: false,
        message:
          "Vui lòng nhập điểm đi, điểm đến và ngày khởi hành.",
      });
      return;
    }

    if (
      from.trim().toLowerCase() ===
      to.trim().toLowerCase()
    ) {
      res.status(400).json({
        success: false,
        message: "Điểm đi và điểm đến không được giống nhau.",
      });
      return;
    }

    if (!/^\d{4}-\d{2}-\d{2}$/.test(departureDate)) {
      res.status(400).json({
        success: false,
        message: "Ngày khởi hành phải có định dạng YYYY-MM-DD.",
      });
      return;
    }

    const parsedDate = new Date(
      `${departureDate}T00:00:00.000Z`,
    );

    if (
      Number.isNaN(parsedDate.getTime()) ||
      parsedDate.toISOString().slice(0, 10) !== departureDate
    ) {
      res.status(400).json({
        success: false,
        message: "Ngày khởi hành không hợp lệ.",
      });
      return;
    }

    const passengers = Number(passengersValue);

    if (
      !Number.isSafeInteger(passengers) ||
      passengers < 1 ||
      passengers > 10
    ) {
      res.status(400).json({
        success: false,
        message: "Số hành khách phải từ 1 đến 10.",
      });
      return;
    }

    const today = new Date();
    const todayInVietnam = new Date(
      today.toLocaleDateString("en-CA", {
        timeZone: "Asia/Ho_Chi_Minh",
      }) + "T00:00:00.000Z",
    );

    if (parsedDate < todayInVietnam) {
      res.status(400).json({
        success: false,
        message: "Ngày khởi hành không được ở trong quá khứ.",
      });
      return;
    }

    const trips = await searchTrips({
      from,
      to,
      departureDate,
      passengers,
    });

    res.status(200).json({
      success: true,
      message:
        trips.length > 0
          ? "Tìm thấy chuyến xe phù hợp."
          : "Không tìm thấy chuyến xe phù hợp.",
      count: trips.length,
      data: trips,
    });
  } catch (error) {
    console.error("Search trips error:", error);

    res.status(500).json({
      success: false,
      message: "Đã xảy ra lỗi khi tìm kiếm chuyến xe.",
    });
  }
};

export const getTripSeatsController = async (
  req: Request,
  res: Response,
): Promise<void> => {
  try {
    const tripIdValue = req.params.id;

    if (
      typeof tripIdValue !== "string" ||
      !/^[1-9]\d*$/.test(tripIdValue)
    ) {
      res.status(400).json({
        success: false,
        message: "ID chuyến xe không hợp lệ.",
      });
      return;
    }

    const tripId = Number(tripIdValue);

    if (!Number.isSafeInteger(tripId)) {
      res.status(400).json({
        success: false,
        message: "ID chuyến xe không hợp lệ.",
      });
      return;
    }

    const trip = await getTripSeats(tripId);

    if (!trip) {
      res.status(404).json({
        success: false,
        message: "Không tìm thấy chuyến xe.",
      });
      return;
    }

    res.status(200).json({
      success: true,
      message: "Lấy sơ đồ ghế thành công.",
      data: trip,
    });
  } catch (error) {
    console.error("Get trip seats error:", error);

    res.status(500).json({
      success: false,
      message: "Đã xảy ra lỗi khi lấy sơ đồ ghế.",
    });
  }
};
