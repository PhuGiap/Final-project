import type { Request, Response } from "express";
import { seedTestTrips } from "./dev.service";

export const seedTestTripsController = async (
  _req: Request,
  res: Response,
): Promise<void> => {
  if (process.env.NODE_ENV === "production") {
    res.status(404).json({
      success: false,
      message: "This endpoint is not available.",
    });
    return;
  }

  try {
    const result = await seedTestTrips();

    res.status(201).json({
      success: true,
      message: "Test trips created successfully.",
      data: result,
    });
  } catch (error) {
    console.error("[Dev] Seed trips error:", error);

    res.status(409).json({
      success: false,
      message:
        error instanceof Error
          ? error.message
          : "Could not create test trips.",
    });
  }
};