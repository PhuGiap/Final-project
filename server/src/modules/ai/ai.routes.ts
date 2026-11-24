
import { Router } from "express";
import { aiTripSearchController } from "./ai.controller";

const router = Router();

router.post("/search", aiTripSearchController);

export default router;
