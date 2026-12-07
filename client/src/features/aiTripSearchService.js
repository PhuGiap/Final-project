import { API_BASE_URL } from "../lib/api.js";

const API_URL = `${API_BASE_URL}/ai/search`;

export const searchTripsWithAI = async (message) => {
  const response = await fetch(API_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ message }),
  });

  const result = await response.json();

  if (!response.ok || !result.success) {
    throw new Error(
      result.message || "Không thể tìm kiếm chuyến xe bằng AI."
    );
  }

  return result;
};