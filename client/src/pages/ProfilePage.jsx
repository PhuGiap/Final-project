import { Link, useNavigate } from "react-router-dom";
import { useEffect, useState } from "react";
import { useAuth } from "../app/AuthContext.jsx";
import { API_BASE_URL } from "../lib/api.js";
function ProfilePage() {
  const { user: authUser, token, logout } = useAuth();
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();

    async function fetchProfile() {
      setIsLoading(true);
      setError("");

      try {
        if (!token) {
          setError("Bạn cần đăng nhập để xem hồ sơ.");
          return;
        }

      const response = await fetch(
        `${API_BASE_URL}/users/me`,
        {
          method: "GET",
          headers: {
            Authorization: `Bearer ${token}`,
          },
          signal: controller.signal,
        },
      );

        const result = await response.json();

        if (!response.ok) {
          throw new Error(
            result.message || "Không thể tải thông tin tài khoản.",
          );
        }

        setUser(result.data.user);
      } catch (err) {
        if (err.name !== "AbortError") {
          setError(err.message || "Đã xảy ra lỗi khi tải hồ sơ.");
        }
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      }
    }

    fetchProfile();

    return () => controller.abort();
  }, [token]);

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <p className="text-slate-600">Đang tải thông tin tài khoản...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
        <div className="w-full max-w-md rounded-2xl bg-white p-8 text-center shadow">
          <p className="text-red-600">{error}</p>
          <Link
            to="/login"
            className="mt-5 inline-block rounded-lg bg-sky-600 px-5 py-2 text-white hover:bg-sky-700"
          >
            Đăng nhập
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 px-4 py-10">
      <div className="mx-auto max-w-3xl">
        <Link
          to="/"
          className="text-sm font-medium text-sky-700 hover:text-sky-900"
        >
          ← Quay lại trang chủ
        </Link>

        <div className="mt-6 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="bg-sky-600 px-6 py-8 text-white sm:px-8">
            <h1 className="text-2xl font-bold">Hồ sơ tài khoản</h1>
            <p className="mt-2 text-sky-100">
              Quản lý thông tin cá nhân của bạn trên BusGo.
            </p>
          </div>

          <div className="space-y-6 p-6 sm:p-8">
            <div>
              <p className="text-sm text-slate-500">Họ và tên</p>
              <p className="mt-1 font-semibold text-slate-900">
                {user?.fullName || authUser?.fullName || "Chưa cập nhật"}
              </p>
            </div>

            <div>
              <p className="text-sm text-slate-500">Email</p>
              <p className="mt-1 font-semibold text-slate-900">
                {user?.email || "Chưa cập nhật"}
              </p>
            </div>

            <div>
              <p className="text-sm text-slate-500">Số điện thoại</p>
              <p className="mt-1 font-semibold text-slate-900">
                {user?.phone || "Chưa cập nhật"}
              </p>
            </div>

            <div>
              <p className="text-sm text-slate-500">Ngày tạo tài khoản</p>
              <p className="mt-1 font-semibold text-slate-900">
                {user?.createdAt
                  ? new Date(user.createdAt).toLocaleDateString("vi-VN")
                  : "Chưa có thông tin"}
              </p>
            </div>

            <div className="flex flex-wrap gap-3 border-t border-slate-200 pt-6">
              <button
                type="button"
                onClick={() => navigate("/profile/edit")}
                className="rounded-lg bg-sky-600 px-5 py-2.5 text-white transition hover:bg-sky-700"
            >
                Chỉnh sửa thông tin
              </button>

              <button
                type="button"
                disabled
                title="Sẽ được triển khai ở bước tiếp theo"
                className="cursor-not-allowed rounded-lg border border-slate-300 px-5 py-2.5 text-slate-600 opacity-60"
              >
                Đổi mật khẩu
              </button>

              <button
                type="button"
                onClick={logout}
                className="rounded-lg border border-red-200 px-5 py-2.5 text-red-600 hover:bg-red-50"
              >
                Đăng xuất
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default ProfilePage;