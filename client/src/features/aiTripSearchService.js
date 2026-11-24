
const API_URL = "http://localhost:5000/api/ai/search";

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
