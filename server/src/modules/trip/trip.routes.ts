
import { Router } from "express";
import {
  getTripSeatsController,
  searchTripsController,
} from "./trip.controller";

const router = Router();

router.get("/search", searchTripsController);
router.get("/:id/seats", getTripSeatsController);

export default router;
