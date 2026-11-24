import cors from "cors";
import express from "express";
import helmet from "helmet";
import authRoutes from "./modules/auth/auth.routes";
import userRoutes from "./modules/user/user.routes";
import tripRoutes from "./modules/trip/trip.routes";
import bookingRoutes from "./modules/booking/booking.routes";
import paymentRoutes from "./modules/payment/payment.routes";
import aiRoutes from "./modules/ai/ai.routes";
import devRoutes from "./modules/dev/dev.routes";
const app = express();
app.use(helmet());
app.use(cors());
app.use(express.json());
app.use("/api/trips", tripRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/users", userRoutes);
app.use("/api/bookings", bookingRoutes);
app.use("/api/payments", paymentRoutes);
app.use("/api/ai", aiRoutes);
app.use("/api/dev", devRoutes);
console.log("[Routes] Payment routes mounted");
app.get("/api/health", (_req, res) => {
  res.status(200).json({
    success: true,
    message: "Backend is running",
  });
});

export default app;