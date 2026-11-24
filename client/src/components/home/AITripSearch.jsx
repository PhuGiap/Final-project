import { useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Sparkles,
  Send,
  Bus,
  Clock,
  Armchair,
  ArrowRight,
  LoaderCircle,
  MessageCircle,
} from "lucide-react";
import { searchTripsWithAI } from "../../features/aiTripSearchService";
const samplePrompts = [
  "Tôi muốn đi từ Đà Nẵng đến Huế sáng mai, 2 người",
  "Tìm xe từ Hà Nội đến Đà Nẵng buổi tối, giá dưới 500 nghìn",
  "Tôi muốn đi từ Đà Nẵng đến Huế, ngày 10/11/2026"
];

const formatPrice = (price) =>
  `${Number(price).toLocaleString("vi-VN")}đ`;

const formatTime = (value) =>
  new Date(value).toLocaleTimeString("vi-VN", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Ho_Chi_Minh",
  });

const formatDate = (value) =>
  new Date(value).toLocaleDateString("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone: "Asia/Ho_Chi_Minh",
  });

export default function AITripSearch() {
  const navigate = useNavigate();

  const [message, setMessage] = useState("");
  const [result, setResult] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSearch = async (event) => {
    event.preventDefault();

    if (!message.trim() || isLoading) return;

    setIsLoading(true);
    setError("");
    setResult(null);

    try {
      const data = await searchTripsWithAI(message.trim());
      setResult(data);
    } catch (err) {
      setError(err.message || "Không thể kết nối đến máy chủ.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleSelectTrip = (trip) => {
    const passengers = result?.filters?.passengers || 1;

    navigate(
      `/trips/${trip.id}/seats?passengers=${passengers}`
    );
  };

  return (
    <section
      id="ai-trip-search"
      className="rounded-3xl border border-blue-100 bg-white p-5 shadow-sm sm:p-8"
    >
      <div className="flex items-start gap-4">
        <div className="rounded-2xl bg-blue-600 p-3 text-white">
          <Sparkles size={25} />
        </div>

        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-xl font-extrabold text-slate-900 sm:text-2xl">
              Tìm chuyến xe bằng AI
            </h2>
            <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-600">
              BusGo AI
            </span>
          </div>

          <p className="mt-2 text-sm leading-6 text-slate-500">
            Mô tả hành trình bằng ngôn ngữ tự nhiên. AI sẽ phân tích
            yêu cầu và tìm chuyến xe phù hợp cho bạn.
          </p>
        </div>
      </div>

      <form onSubmit={handleSearch} className="mt-6">
        <label
          htmlFor="ai-trip-message"
          className="mb-2 block text-sm font-semibold text-slate-700"
        >
          Bạn muốn tìm chuyến xe như thế nào?
        </label>

        <textarea
          id="ai-trip-message"
          value={message}
          onChange={(event) => setMessage(event.target.value)}
          placeholder="Ví dụ: Tôi muốn đi từ Đà Nẵng đến Huế sáng mai, 2 người, giá dưới 150 nghìn..."
          rows={3}
          maxLength={1000}
          disabled={isLoading}
          className="w-full resize-y rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-50 disabled:opacity-60"
        />

        <div className="mt-3 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <p className="text-xs text-slate-400">
            Bạn có thể nhập tuyến đường, ngày đi, giờ đi và mức giá.
          </p>

          <button
            type="submit"
            disabled={!message.trim() || isLoading}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-6 py-3 text-sm font-bold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-slate-300"
          >
            {isLoading ? (
              <>
                <LoaderCircle className="animate-spin" size={18} />
                AI đang phân tích...
              </>
            ) : (
              <>
                <Send size={17} />
                Tìm chuyến xe
              </>
            )}
          </button>
        </div>
      </form>
    
<div className="mt-4">
  <div className="mb-2 flex items-center justify-between gap-2">
    <p className="text-xs font-semibold text-slate-500">
      Gợi ý yêu cầu tìm kiếm
    </p>

    <button
      type="button"
      onClick={() => {
        setMessage("");
        setResult(null);
        setError("");
      }}
      className="text-xs font-medium text-slate-400 transition hover:text-red-500"
    >
      Xóa nội dung
    </button>
  </div>

  <div className="flex flex-wrap gap-2">
    {samplePrompts.map((prompt, index) => (
      <button
        key={index}
        type="button"
        disabled={isLoading}
        onClick={() => {
          setMessage(prompt);
          setResult(null);
          setError("");
        }}
        className="rounded-xl border border-blue-100 bg-blue-50 px-3 py-2 text-left text-xs text-blue-700 transition hover:border-blue-300 hover:bg-blue-100 disabled:opacity-50"
      >
        {prompt}
      </button>
    ))}
  </div>
</div>

      {error && (
        <div
          role="alert"
          className="mt-5 rounded-xl bg-red-50 p-4 text-sm text-red-700"
        >
          {error}
        </div>
      )}

      {result && (
        <div className="mt-6 border-t border-slate-100 pt-6">
          {result.intent === "clarification" && (
            <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5">
              <div className="flex items-start gap-3">
                <MessageCircle
                  className="mt-0.5 shrink-0 text-amber-600"
                  size={22}
                />
                <div>
                  <h3 className="font-bold text-slate-900">
                    BusGo cần thêm thông tin
                  </h3>
                  <p className="mt-2 text-sm leading-6 text-slate-700">
                    {result.message}
                  </p>
                  <p className="mt-3 text-xs text-slate-500">
                    Hãy bổ sung thông tin vào ô tìm kiếm phía trên.
                  </p>
                </div>
              </div>
            </div>
          )}

          {result.intent === "other" && (
            <div className="rounded-2xl bg-blue-50 p-5 text-sm text-blue-800">
              {result.message}
            </div>
          )}

          {result.intent === "search_trips" && (
            <>
              <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-lg font-bold text-slate-900">
                    Kết quả tìm kiếm
                  </h3>
                  <p className="mt-1 text-sm text-slate-500">
                    {result.message}
                  </p>
                </div>

                <span className="rounded-full bg-green-50 px-3 py-1.5 text-sm font-bold text-green-700">
                  {result.count || 0} chuyến xe
                </span>
              </div>

              {result.data?.length > 0 ? (
                <div className="space-y-4">
                  {result.data.map((trip) => (
                    <article
                      key={trip.id}
                      className="rounded-2xl border border-slate-200 p-5 transition hover:border-blue-300 hover:shadow-md"
                    >
                      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                        <div>
                          <h4 className="font-bold text-slate-900">
                            {trip.operatorName}
                          </h4>
                          <p className="mt-1 text-sm text-slate-500">
                            {trip.busType}
                          </p>
                        </div>

                        <div className="sm:text-right">
                          <p className="text-xl font-extrabold text-blue-600">
                            {formatPrice(trip.price)}
                          </p>
                          <p className="text-xs text-slate-500">
                            / người
                          </p>
                        </div>
                      </div>

                      <div className="mt-5 grid grid-cols-[1fr_auto_1fr] items-center gap-3">
                        <div>
                          <p className="text-xl font-bold text-slate-900">
                            {formatTime(trip.departureAt)}
                          </p>
                          <p className="mt-1 text-sm text-slate-500">
                            {trip.fromCity}
                          </p>
                        </div>

                        <div className="flex flex-col items-center text-blue-500">
                          <Clock size={18} />
                          <ArrowRight className="mt-2" size={18} />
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

                      <div className="mt-5 flex flex-col justify-between gap-3 border-t border-slate-100 pt-4 sm:flex-row sm:items-center">
                        <div className="flex flex-wrap items-center gap-3 text-sm text-slate-500">
                          <span className="flex items-center gap-2">
                            <Bus size={16} />
                            {formatDate(trip.departureAt)}
                          </span>

                          <span className="flex items-center gap-2">
                            <Armchair size={16} />
                            Còn {trip.availableSeats}/{trip.totalSeats} ghế
                          </span>
                        </div>

                        <button
                          type="button"
                          disabled={
                            trip.availableSeats <
                            Number(result.filters?.passengers || 1)
                          }
                          onClick={() => handleSelectTrip(trip)}
                          className="rounded-xl bg-blue-600 px-5 py-3 text-sm font-bold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-slate-300"
                        >
                          Chọn chuyến
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              ) : (
                <div className="rounded-2xl bg-slate-50 px-5 py-8 text-center">
                  <Bus className="mx-auto text-slate-400" size={34} />
                  <p className="mt-3 font-bold text-slate-800">
                    Chưa tìm thấy chuyến xe phù hợp
                  </p>
                  <p className="mt-2 text-sm text-slate-500">
                    Hãy thử thay đổi ngày đi, khung giờ hoặc mức giá.
                  </p>
                </div>
              )}
            </>
          )}
        </div>
      )}
    </section>
  );
}