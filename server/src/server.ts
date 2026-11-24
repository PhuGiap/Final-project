import dotenv from "dotenv";
import app from "./app";
import { startBookingExpirationScheduler } from "./modules/booking/booking.scheduler";

dotenv.config();

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`[Server] Running at http://localhost:${PORT}`);

  startBookingExpirationScheduler();
});
