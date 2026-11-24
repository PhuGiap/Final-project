
import { expirePendingBookings } from "./booking.service";

const EXPIRATION_INTERVAL_MS = 60 * 1000;

let expirationInterval: ReturnType<typeof setInterval> | null = null;

const runExpirationTask = async (): Promise<void> => {
  try {
    const expiredCount = await expirePendingBookings();

    if (expiredCount > 0) {
      console.log(
        `[Booking Scheduler] Expired ${expiredCount} pending booking(s).`,
      );
    }
  } catch (error) {
    console.error("[Booking Scheduler] Expiration task failed:", error);
  }
};

export const startBookingExpirationScheduler = (): void => {
  if (expirationInterval) {
    return;
  }

  console.log("[Booking Scheduler] Started.");

  // Run once immediately when the server starts.
  void runExpirationTask();

  // Check expired bookings every minute.
  expirationInterval = setInterval(() => {
    void runExpirationTask();
  }, EXPIRATION_INTERVAL_MS);
};
