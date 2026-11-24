import { Router } from "express";
import { requireAuth } from "../../middlewares/auth.middleware";
import {
  cancelBookingController,
  createBookingController,
  getBookingByIdController,
  getMyBookingsController,
} from "./booking.controller";

const router = Router();

router.get("/my", requireAuth, getMyBookingsController);
router.post("/", requireAuth, createBookingController);

// Keep /my above /:id so "my" is handled by the intended route.
router.get("/:id", requireAuth, getBookingByIdController);
router.patch("/:id/cancel", requireAuth, cancelBookingController);

export default router;