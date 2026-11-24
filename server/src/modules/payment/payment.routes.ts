import { Router } from "express";
import { requireAuth } from "../../middlewares/auth.middleware";
import {
  createVnpayPaymentController,
  vnpayIpnController,
  vnpayReturnController,
  getPaymentStatusController,
} from "./payment.controller";

const router = Router();

// Authenticated endpoint used by the BusGo frontend.
router.post("/vnpay", requireAuth, createVnpayPaymentController);

// VNPay server-to-server notification; must remain public.
router.get("/vnpay/ipn", vnpayIpnController);

// Browser return after the user finishes the payment flow.
router.get("/vnpay/return", vnpayReturnController);
router.get(
  "/vnpay/status/:txnRef",
  requireAuth,
  getPaymentStatusController,
);
export default router;