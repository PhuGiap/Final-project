
import type { Request, Response } from "express";
import { analyzeTripSearch } from "./ai.service";
import { searchTrips } from "../trip/trip.service";

const getVietnamHour = (date: Date): number => {
  const hour = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Ho_Chi_Minh",
    hour: "2-digit",
    hourCycle: "h23",
  }).format(date);

  return Number(hour);
};

export const aiTripSearchController = async (
  req: Request,
  res: Response,
): Promise<void> => {
  try {
    const { message } = req.body;

    if (typeof message !== "string" || !message.trim()) {
      res.status(400).json({
        success: false,
        message: "Vui lòng nhập nội dung tìm kiếm.",
      });
      return;
    }

    if (message.length > 1000) {
      res.status(400).json({
        success: false,
        message: "Nội dung tìm kiếm không được vượt quá 1000 ký tự.",
      });
      return;
    }

    // Step 1: Analyze the user's natural language request.
    const filters = await analyzeTripSearch(message);

    if (filters.intent !== "search_trips") {
      res.status(200).json({
        success: true,
        intent: "other",
        message: "Tôi có thể hỗ trợ bạn tìm kiếm chuyến xe. Bạn muốn đi đâu?",
        data: [],
      });
      return;
    }

    // Step 2: Ask for missing essential information.
    if (
      filters.needsClarification ||
      !filters.fromCity?.trim() ||
      !filters.toCity?.trim() ||
      !filters.departureDate
    ) {
      res.status(200).json({
        success: true,
        intent: "clarification",
        message:
          filters.clarificationQuestion ||
          "Bạn vui lòng cung cấp điểm đi, điểm đến và ngày khởi hành nhé.",
        filters,
        data: [],
      });
      return;
    }

    const from = filters.fromCity.trim();
    const to = filters.toCity.trim();
    const departureDate = filters.departureDate;

    // Step 3: Validate the extracted filters.
    const normalize = (value: string) =>
      value
        .trim()
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/đ/g, "d");

    if (normalize(from) === normalize(to)) {
      res.status(400).json({
        success: false,
        message: "Điểm đi và điểm đến không được giống nhau.",
      });
      return;
    }

    if (!/^\d{4}-\d{2}-\d{2}$/.test(departureDate)) {
      res.status(400).json({
        success: false,
        message: "AI trả về ngày khởi hành không hợp lệ.",
      });
      return;
    }

    const parsedDate = new Date(`${departureDate}T00:00:00.000Z`);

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

    const todayInVietnam = new Date(
      new Date().toLocaleDateString("en-CA", {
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

    const passengers = filters.passengers;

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

    if (
      (filters.minPrice !== null && filters.minPrice < 0) ||
      (filters.maxPrice !== null && filters.maxPrice < 0) ||
      (filters.minPrice !== null &&
        filters.maxPrice !== null &&
        filters.minPrice > filters.maxPrice)
    ) {
      res.status(400).json({
        success: false,
        message: "Khoảng giá vé không hợp lệ.",
      });
      return;
    }

    // Step 4: Reuse the existing PostgreSQL trip search service.
    const trips = await searchTrips({
      from,
      to,
      departureDate,
      passengers,
    });

    // Step 5: Apply additional price and departure-time filters.
    const filteredTrips = trips.filter((trip) => {
      const price = Number(trip.price);

      if (
        filters.minPrice !== null &&
        price < filters.minPrice
      ) {
        return false;
      }

      if (
        filters.maxPrice !== null &&
        price > filters.maxPrice
      ) {
        return false;
      }

      const hour = getVietnamHour(trip.departureAt);

      if (filters.timePeriod === "morning" && (hour < 5 || hour >= 12)) {
        return false;
      }

      if (
        filters.timePeriod === "afternoon" &&
        (hour < 12 || hour >= 18)
      ) {
        return false;
      }

      if (filters.timePeriod === "evening" && (hour < 18 || hour >= 24)) {
        return false;
      }

      return true;
    });

    res.status(200).json({
      success: true,
      intent: "search_trips",
      message:
        filteredTrips.length > 0
          ? "AI đã tìm thấy các chuyến xe phù hợp."
          : "Không tìm thấy chuyến xe phù hợp với yêu cầu của bạn.",
      filters,
      count: filteredTrips.length,
      data: filteredTrips,
    });
  } catch (error) {
    console.error("AI trip search error:", error);

    res.status(500).json({
      success: false,
      message: "Đã xảy ra lỗi khi AI tìm kiếm chuyến xe.",
    });
  }
};
