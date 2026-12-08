
import { API_BASE_URL } from "../lib/api.js";

async function paymentRequest(url, token, options = {}) {
  if (!token) {
    throw new Error("Vui lòng đăng nhập để thanh toán.");
  }

  const response = await fetch(`${API_BASE_URL}${url}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      ...options.headers,
    },
  });

  const result = await response.json();

  if (!response.ok || !result.success) {
    throw new Error(result.message || "Yêu cầu thanh toán không thành công.");
  }

  return result.data;
}

export async function createVnpayPayment(token, bookingIdOrIds) {
  const payload = Array.isArray(bookingIdOrIds)
    ? { bookingIds: bookingIdOrIds }
    : { bookingId: bookingIdOrIds };

  const response = await fetch(`${API_BASE_URL}/payments/vnpay`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });

  const result = await response.json();

  if (!response.ok || !result.success) {
    throw new Error(result.message || "Không thể tạo thanh toán VNPay.");
  }

  return result.data;
}

export async function getPaymentStatus(token, txnRef) {
  return paymentRequest(
    `/payments/vnpay/status/${encodeURIComponent(txnRef)}`,
    token,
    { method: "GET" },
  );
}
