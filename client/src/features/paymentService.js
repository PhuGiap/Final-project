
const API_BASE_URL = "http://localhost:5000/api";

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

export async function createVnpayPayment(token, bookingId) {
  return paymentRequest("/payments/vnpay", token, {
    method: "POST",
    body: JSON.stringify({ bookingId }),
  });
}

export async function getPaymentStatus(token, txnRef) {
  return paymentRequest(
    `/payments/vnpay/status/${encodeURIComponent(txnRef)}`,
    token,
    { method: "GET" },
  );
}
