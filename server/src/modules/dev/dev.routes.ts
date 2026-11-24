import { Router } from "express";
import { seedTestTripsController } from "./dev.controller";

const router = Router();

router.post("/seed-trips", seedTestTripsController);

export default router;