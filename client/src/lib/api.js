const RAW_API_URL =
import.meta.env.VITE_API_URL || "https://busgo-backend-tb98.onrender.com";

export const API_ORIGIN = RAW_API_URL.replace(/\/+$/, "").replace(/\/api$/, "");
export const API_BASE_URL = `${API_ORIGIN}/api`;