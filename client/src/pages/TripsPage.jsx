import { useEffect, useState } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import { ArrowLeft, ArrowRight, Bus, Clock, Armchair } from "lucide-react";
import { API_BASE_URL } from "../lib/api.js";
const API_URL = `${API_BASE_URL}/trips/search`;

const normalizeCity = (value = "") =>
  value
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/[^a-z0-9]/g, "");

const formatTime = (value) =>
  new Date(value).toLocaleTimeString("vi-VN", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Ho_Chi_Minh",
  });

const formatDate = (value) =>
  new Date(`${value}T00:00:00+07:00`).toLocaleDateString("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone: "Asia/Ho_Chi_Minh",
  });

const formatPrice = (value) =>
  `${Number(value).toLocaleString("vi-VN")}đ`;

export default function TripsPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const from = searchParams.get("from") || "";
  const to = searchParams.get("to") || "";
  const departureDate = searchParams.get("departureDate") || "";
  const passengers = searchParams.get("passengers") || "1";

  const [trips, setTrips] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const loadTrips = async () => {
      if (!from || !to || !departureDate) {
        setError("Thiếu thông tin tìm kiếm. Vui lòng quay lại trang chủ.");
        setIsLoading(false);
        return;
      }

      setIsLoading(true);
      setError("");

      try {
        const params = new URLSearchParams({
          from,
          to,
          departureDate,
          passengers,
        });

        const response = await fetch(`${API_URL}?${params.toString()}`);
        const result = await response.json();

        if (!response.ok || !result.success) {
          throw new Error(result.message || "Không thể tải danh sách chuyến xe.");
        }

        setTrips(result.data || []);
      } catch (err) {
        setError(err.message || "Không thể kết nối đến máy chủ.");
      } finally {
        setIsLoading(false);
      }
    };

    loadTrips();
  }, [from, to, departureDate, passengers]);

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-8 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-5xl">
        <button
          type="button"
          onClick={() => navigate("/")}
          className="mb-6 inline-flex items-center gap-2 text-sm font-semibold text-blue-600 hover:text-blue-700"
        >
          <ArrowLeft size={18} />
          Quay lại tìm kiếm
        </button>

        <section className="rounded-3xl border border-slate-100 bg-white p-5 shadow-sm sm:p-8">
          <div className="flex items-start gap-4">
            <div className="rounded-2xl bg-blue-50 p-3 text-blue-600">
              <Bus size={25} />
            </div>

            <div className="min-w-0 flex-1">
              <h1 className="text-2xl font-extrabold text-slate-900">
                Chuyến xe phù hợp
              </h1>
              <p className="mt-2 text-sm text-slate-500">
                {from} <ArrowRight className="mx-1 inline" size={15} /> {to}
              </p>
              <p className="mt-1 text-sm text-slate-500">
                Ngày đi: {formatDate(departureDate)} · {passengers} hành khách
              </p>
            </div>
          </div>

          <div className="mt-6 border-t border-slate-100 pt-6">
            {isLoading && (
              <div className="py-12 text-center text-sm text-slate-500">
                Đang tìm chuyến xe...
              </div>
            )}

            {!isLoading && error && (
              <div
                role="alert"
                className="rounded-xl bg-red-50 p-4 text-sm text-red-700"
              >
                {error}
              </div>
            )}

            {!isLoading && !error && trips.length === 0 && (
              <div className="rounded-2xl bg-blue-50 px-5 py-10 text-center">
                <Bus className="mx-auto text-blue-500" size={34} />
                <h2 className="mt-3 font-bold text-slate-900">
                  Chưa tìm thấy chuyến xe
                </h2>
                <p className="mt-2 text-sm text-slate-600">
                  Hãy thử chọn ngày khác hoặc thay đổi hành trình.
                </p>
              </div>
            )}

            {!isLoading && !error && trips.length > 0 && (
              <div className="space-y-4">
                <p className="mb-4 text-sm font-medium text-slate-600">
                  Tìm thấy {trips.length} chuyến xe
                </p>

                {trips.map((trip) => (
                  <article
                    key={trip.id}
                    className="rounded-2xl border border-slate-200 p-5 transition hover:border-blue-200 hover:shadow-md"
                  >
                    <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                      <div>
                        <h2 className="text-lg font-bold text-slate-900">
                          {trip.operatorName}
                        </h2>
                        <p className="mt-1 text-sm text-slate-500">
                          {trip.busType}
                        </p>
                      </div>

                      <div className="sm:text-right">
                        <p className="text-xl font-extrabold text-blue-600">
                          {formatPrice(trip.price)}
                        </p>
                        <p className="text-xs text-slate-500">/ người</p>
                      </div>
                    </div>

                    <div className="mt-6 grid grid-cols-[1fr_auto_1fr] items-center gap-3">
                      <div>
                        <p className="text-xl font-bold text-slate-900">
                          {formatTime(trip.departureAt)}
                        </p>
                        <p className="mt-1 text-sm text-slate-500">
                          {trip.fromCity}
                        </p>
                      </div>

                      <div className="flex flex-col items-center text-slate-400">
                        <Clock size={18} />
                        <ArrowRight className="mt-2 text-blue-500" size={18} />
                      </div>

                      <div className="text-right">
                        <p className="text-xl font-bold text-slate-900">
                          {formatTime(trip.arrivalAt)}
                        </p>
                        <p className="mt-1 text-sm text-slate-500">
                          {trip.toCity}
                        </p>
                      </div>
                    </div>

                    <div className="mt-5 flex flex-col justify-between gap-4 border-t border-slate-100 pt-4 sm:flex-row sm:items-center">
                      <div className="flex items-center gap-2 text-sm text-slate-500">
                        <Armchair size={17} />
                        Còn {trip.availableSeats}/{trip.totalSeats} chỗ
                      </div>

                      <button
                        type="button"
                        disabled={trip.availableSeats < Number(passengers)}
                        onClick={() =>
                          navigate(`/trips/${trip.id}/seats?passengers=${passengers}`)
                        }
                        className="rounded-xl bg-blue-600 px-5 py-3 text-sm font-bold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-slate-300"
                      >
                        Chọn chuyến
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>
    </main>
  );
}