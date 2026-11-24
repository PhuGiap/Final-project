const API_BASE_URL = "http://localhost:5000/api";

async function bookingRequest(url, token, options = {}) {
  if (!token) {
    throw new Error("Vui lòng đăng nhập để xem vé của bạn.");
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
    throw new Error(result.message || "Yêu cầu không thành công.");
  }

  return result.data;
}

export async function getMyBookings(token) {
  return bookingRequest("/bookings/my", token, {
    method: "GET",
  });
}

export async function getBookingById(token, bookingId) {
  return bookingRequest(`/bookings/${bookingId}`, token, {
    method: "GET",
  });
}

export async function cancelBooking(token, bookingId) {
  return bookingRequest(`/bookings/${bookingId}/cancel`, token, {
    method: "PATCH",
  });
}