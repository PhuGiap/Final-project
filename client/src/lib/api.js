const RAW_API_URL =
  import.meta.env.VITE_API_URL || "http://localhost:5000";

export const API_ORIGIN = RAW_API_URL.replace(/\/+$/, "").replace(/\/api$/, "");
export const API_BASE_URL = `${API_ORIGIN}/api`;