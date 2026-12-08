import { useAuth } from "../app/AuthContext.jsx";
import { createVnpayPayment } from "../features/paymentService.js";
import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { API_BASE_URL } from "../lib/api.js";
import {
  ArrowLeft,
  ArrowRight,
  Armchair,
  Bus,
  Check,
  Clock,
  Info,
  LoaderCircle,
  MapPin,
  ShieldCheck,
  Users,
  X,
} from "lucide-react";

const TRIPS_API_URL = `${API_BASE_URL}/trips`;

const formatPrice = (value) =>
  `${Number(value || 0).toLocaleString("vi-VN")}đ`;

const formatTime = (value) =>
  new Date(value).toLocaleTimeString("vi-VN", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Ho_Chi_Minh",
  });

const formatDate = (value) =>
  new Date(value).toLocaleDateString("vi-VN", {
    weekday: "long",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone: "Asia/Ho_Chi_Minh",
  });

export default function SeatsPage() {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user, token, isLoading: isAuthLoading } = useAuth();
  const passengerCount = Math.max(
    1,
    Math.min(10, Number(searchParams.get("passengers")) || 1),
  );
  const isRoundTrip = searchParams.get("tripType") === "roundTrip";
  const returnDate = searchParams.get("returnDate") || "";
  const returnFrom = searchParams.get("returnFrom") || "";
  const returnTo = searchParams.get("returnTo") || "";
  const leg = searchParams.get("leg") || "outbound";

  const [outboundBooking, setOutboundBooking] = useState(() => {
    try {
      const saved = sessionStorage.getItem("busgo_outbound_booking");
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [trip, setTrip] = useState(null);
  const [selectedSeats, setSelectedSeats] = useState([]);
  const [activeFloor, setActiveFloor] = useState(1);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [showSummary, setShowSummary] = useState(false);
  const [isBooking, setIsBooking] = useState(false);
  const [bookingError, setBookingError] = useState("");
  const [bookingResult, setBookingResult] = useState(null);
  const [isPaying, setIsPaying] = useState(false);
  const [paymentError, setPaymentError] = useState("");
  useEffect(() => {
    const controller = new AbortController();

    const loadSeats = async () => {
      setIsLoading(true);
      setError("");

      try {
        const response = await fetch(`${TRIPS_API_URL}/${id}/seats`, {
          signal: controller.signal,
        });

        const result = await response.json();

        if (!response.ok || !result.success) {
          throw new Error(
            result.message || "Không thể tải sơ đồ ghế.",
          );
        }

        setTrip(result.data);
      } catch (err) {
        if (err.name !== "AbortError") {
          setError(
            err.message || "Không thể kết nối đến máy chủ.",
          );
        }
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      }
    };

    if (!id || !/^[1-9]\d*$/.test(id)) {
      setError("ID chuyến xe không hợp lệ.");
      setIsLoading(false);
    } else {
      loadSeats();
    }

    return () => controller.abort();
  }, [id]);

  const seats = trip?.seats || [];

  const floorSeats = useMemo(
    () =>
      seats
        .filter((seat) => seat.floor === activeFloor)
        .sort((a, b) =>
          a.seatCode.localeCompare(b.seatCode, undefined, {
            numeric: true,
          }),
        ),
    [seats, activeFloor],
  );

  const selectedSeatObjects = seats.filter((seat) =>
    selectedSeats.includes(seat.id),
  );

  const totalPrice = selectedSeats.length * (trip?.price || 0);

  const toggleSeat = (seat) => {
    if (seat.status !== "AVAILABLE") return;

    setShowSummary(false);

    setSelectedSeats((current) => {
      if (current.includes(seat.id)) {
        return current.filter((seatId) => seatId !== seat.id);
      }

      if (current.length >= passengerCount) {
        return current;
      }

      return [...current, seat.id];
    });
  };
  
const getSeatClass = (seat) => {
  if (seat.status !== "AVAILABLE") {
    return "border-slate-200 bg-slate-200 text-slate-400 cursor-not-allowed";
  }

  if (selectedSeats.includes(seat.id)) {
    return "border-blue-600 bg-blue-600 text-white shadow-md shadow-blue-100";
  }

  return "border-sky-200 bg-sky-50 text-sky-700 hover:border-blue-500 hover:bg-blue-100";
};

const handleBooking = async () => {
  if (selectedSeats.length !== passengerCount || isBooking) {
    return;
  }

  setBookingError("");
  setBookingResult(null);

  if (isAuthLoading) {
    setBookingError("Đang kiểm tra trạng thái đăng nhập. Vui lòng thử lại.");
    return;
  }

  if (!user || !token) {
    navigate("/login", {
      state: {
        from: `${window.location.pathname}${window.location.search}`,
      },
    });
    return;
  }

  setIsBooking(true);

  try {
    const response = await fetch(`${API_BASE_URL}/bookings`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        tripId: Number(id),
        seatIds: selectedSeats,
      }),
    });

    const result = await response.json();

    if (!response.ok || !result.success) {
      throw new Error(result.message || "Không thể đặt vé.");
    }

    setBookingResult(result.data);
    if (isRoundTrip && leg === "outbound") {
      sessionStorage.setItem(
        "busgo_outbound_booking",
        JSON.stringify(result.data),
      );
      setOutboundBooking(result.data);
    }
    // Refresh seat statuses after a successful booking.
    const seatsResponse = await fetch(`${TRIPS_API_URL}/${id}/seats`);
    const seatsResult = await seatsResponse.json();

    if (seatsResponse.ok && seatsResult.success) {
      setTrip(seatsResult.data);
    }
  } catch (error) {
    setBookingError(
      error.message || "Đã xảy ra lỗi khi đặt vé. Vui lòng thử lại.",
    );
  } finally {
    setIsBooking(false);
  }
};
const handleVnpayPayment = async () => {
  if (!bookingResult?.id || !token || isPaying) {
    return;
  }

  setIsPaying(true);
  setPaymentError("");

  try {
    const isCombinedRoundTrip =
      isRoundTrip && leg === "return" && Boolean(outboundBooking?.id);
    const targetBookingIds = isCombinedRoundTrip
      ? [outboundBooking.id, bookingResult.id]
      : bookingResult.id;

    const payment = await createVnpayPayment(token, targetBookingIds);

    if (!payment.paymentUrl) {
      throw new Error("Không nhận được đường dẫn thanh toán VNPay.");
    }

    if (isCombinedRoundTrip) {
      sessionStorage.removeItem("busgo_outbound_booking");
    }

    window.location.href = payment.paymentUrl;
  } catch (error) {
    setPaymentError(
      error.message || "Không thể khởi tạo thanh toán VNPay.",
    );
    setIsPaying(false);
  }
};

if (isLoading) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
      <div className="text-center">
        <LoaderCircle
          className="mx-auto animate-spin text-blue-600"
          size={38}
        />
        <p className="mt-4 font-medium text-slate-600">
          Đang tải sơ đồ ghế...
        </p>
      </div>
    </main>
  );
}

  
  if (error || !trip) {
    return (
      <main className="min-h-screen bg-slate-50 px-4 py-16">
        <div className="mx-auto max-w-lg rounded-3xl border border-slate-100 bg-white p-8 text-center shadow-sm">
          <Bus className="mx-auto text-slate-400" size={42} />
          <h1 className="mt-4 text-xl font-bold text-slate-900">
            Không thể tải sơ đồ ghế
          </h1>
          <p role="alert" className="mt-2 text-sm text-red-600">
            {error || "Không tìm thấy thông tin chuyến xe."}
          </p>
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="mt-6 rounded-xl bg-blue-600 px-5 py-3 font-bold text-white hover:bg-blue-700"
          >
            Quay lại
          </button>
        </div>
      </main>
    );
  }
  const handleGoToReturnTrip = () => {
  const params = new URLSearchParams({
    from: returnFrom,
    to: returnTo,
    departureDate: returnDate,
    passengers: String(passengerCount),
    tripType: "oneWay",
    leg: "return",
  });

  navigate(`/?${params.toString()}`);
};

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-6 sm:px-6 sm:py-10">
      <div className="mx-auto max-w-6xl">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="mb-6 inline-flex items-center gap-2 text-sm font-semibold text-blue-600 transition hover:text-blue-800"
        >
          <ArrowLeft size={18} />
          Quay lại danh sách chuyến xe
        </button>

        <div className="grid items-start gap-6 lg:grid-cols-[1fr_350px]">
          <section className="min-w-0 rounded-3xl border border-slate-100 bg-white p-5 shadow-sm sm:p-8">
            <div className="flex items-start gap-4">
              <div className="rounded-2xl bg-blue-50 p-3 text-blue-600">
                <Bus size={27} />
              </div>

              <div className="min-w-0 flex-1">
                <h1 className="text-2xl font-extrabold text-slate-900">
                  Chọn ghế của bạn
                </h1>
                <p className="mt-1 text-sm text-slate-500">
                  Chọn vị trí phù hợp cho hành trình của bạn.
                </p>
              </div>
            </div>

            <div className="mt-6 rounded-2xl bg-gradient-to-r from-blue-50 to-sky-50 p-5">
              <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                <div>
                  <h2 className="text-lg font-bold text-slate-900">
                    {trip.operatorName}
                  </h2>
                  <p className="mt-1 text-sm text-slate-500">
                    {trip.busType}
                  </p>
                </div>

                <div className="sm:text-right">
                  <p className="text-2xl font-extrabold text-blue-600">
                    {formatPrice(trip.price)}
                  </p>
                  <p className="text-xs text-slate-500">Mỗi hành khách</p>
                </div>
              </div>

              <div className="mt-5 grid grid-cols-[1fr_auto_1fr] items-center gap-3">
                <div>
                  <p className="text-xl font-extrabold text-slate-900">
                    {formatTime(trip.departureAt)}
                  </p>
                  <p className="mt-1 flex items-center gap-1 text-sm text-slate-600">
                    <MapPin size={14} />
                    {trip.fromCity}
                  </p>
                </div>

                <div className="flex flex-col items-center text-blue-500">
                  <Clock size={18} />
                  <ArrowRight size={22} className="mt-1" />
                </div>

                <div className="text-right">
                  <p className="text-xl font-extrabold text-slate-900">
                    {formatTime(trip.arrivalAt)}
                  </p>
                  <p className="mt-1 flex items-center justify-end gap-1 text-sm text-slate-600">
                    <MapPin size={14} />
                    {trip.toCity}
                  </p>
                </div>
              </div>

              <p className="mt-4 border-t border-blue-100 pt-3 text-sm text-slate-500">
                {formatDate(trip.departureAt)}
              </p>
            </div>

            <div className="mt-8">
              <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                <div>
                  <h2 className="text-lg font-bold text-slate-900">
                    Sơ đồ ghế
                  </h2>
                  <p className="mt-1 text-sm text-slate-500">
                    Đã chọn {selectedSeats.length}/{passengerCount} ghế
                  </p>
                </div>

                <div className="flex rounded-xl bg-slate-100 p-1">
                  {[1, 2].map((floor) => (
                    <button
                      key={floor}
                      type="button"
                      onClick={() => setActiveFloor(floor)}
                      className={`rounded-lg px-4 py-2 text-sm font-bold transition ${
                        activeFloor === floor
                          ? "bg-white text-blue-700 shadow-sm"
                          : "text-slate-500 hover:text-slate-800"
                      }`}
                    >
                      Tầng {floor}
                    </button>
                  ))}
                </div>
              </div>

              <div className="mt-5 flex flex-wrap gap-x-4 gap-y-2 rounded-xl bg-slate-50 p-3">
                <div className="flex items-center gap-2 text-xs text-slate-600">
                  <span className="h-3.5 w-3.5 rounded border border-sky-300 bg-sky-50" />
                  Còn trống
                </div>
                <div className="flex items-center gap-2 text-xs text-slate-600">
                  <span className="h-3.5 w-3.5 rounded bg-blue-600" />
                  Đang chọn
                </div>
                <div className="flex items-center gap-2 text-xs text-slate-600">
                  <span className="h-3.5 w-3.5 rounded bg-slate-300" />
                  Đã đặt
                </div>
              </div>

              <div className="mt-5 rounded-3xl border border-slate-100 bg-slate-50 p-4 sm:p-6">
                <div className="mb-5 flex items-center justify-between rounded-2xl border border-slate-200 bg-white px-4 py-3">
                  <div className="flex items-center gap-2 text-slate-500">
                    <Bus size={19} />
                    <span className="text-xs font-bold tracking-wider">
                      ĐẦU XE
                    </span>
                  </div>
                  <span className="text-xs text-slate-400">
                    Tầng {activeFloor}
                  </span>
                </div>

                {floorSeats.length === 0 ? (
                  <div className="py-10 text-center text-sm text-slate-500">
                    Chưa có dữ liệu ghế cho tầng này.
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
                    {floorSeats.map((seat) => {
                      const isSelected = selectedSeats.includes(seat.id);
                      const isBooked = seat.status !== "AVAILABLE";
                      const isLimitReached =
                        selectedSeats.length >= passengerCount &&
                        !isSelected;

                      return (
                        <button
                          key={seat.id}
                          type="button"
                          disabled={isBooked || isLimitReached}
                          onClick={() => toggleSeat(seat)}
                          title={
                            isBooked
                              ? "Ghế đã được đặt"
                              : isLimitReached
                                ? `Bạn chỉ có thể chọn ${passengerCount} ghế`
                                : `Chọn ghế ${seat.seatCode}`
                          }
                          className={`flex min-h-20 flex-col items-center justify-center gap-1 rounded-2xl border-2 p-3 transition ${getSeatClass(
                            seat,
                          )} ${
                            isLimitReached && !isBooked
                              ? "cursor-not-allowed opacity-50"
                              : ""
                          }`}
                        >
                          {isSelected ? (
                            <Check size={22} strokeWidth={2.5} />
                          ) : (
                            <Armchair size={22} />
                          )}
                          <span className="text-sm font-extrabold">
                            {seat.seatCode}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}

                <div className="mt-5 flex items-start gap-2 rounded-xl border border-blue-100 bg-blue-50 p-3 text-xs leading-5 text-blue-800">
                  <Info size={17} className="mt-0.5 shrink-0" />
                  <p>
                    Bạn có thể chọn tối đa {passengerCount} ghế theo số
                    hành khách đã khai báo. Ghế đã đặt không thể lựa chọn.
                  </p>
                </div>
              </div>
            </div>
          </section>

          <aside className="space-y-5 lg:sticky lg:top-6">
            <section className="rounded-3xl border border-slate-100 bg-white p-5 shadow-sm sm:p-6">
              <h2 className="text-lg font-extrabold text-slate-900">
                Thông tin đặt vé
              </h2>

              <div className="mt-5 flex items-center justify-between text-sm">
                <span className="flex items-center gap-2 text-slate-500">
                  <Users size={17} />
                  Hành khách
                </span>
                <span className="font-bold text-slate-800">
                  {passengerCount} người
                </span>
              </div>

              <div className="mt-4 flex items-start justify-between gap-3 text-sm">
                <span className="text-slate-500">Ghế đã chọn</span>
                <span className="text-right font-bold text-slate-800">
                  {selectedSeatObjects.length > 0
                    ? selectedSeatObjects
                        .map((seat) => seat.seatCode)
                        .join(", ")
                    : "Chưa chọn"}
                </span>
              </div>

              <div className="mt-5 border-t border-dashed border-slate-200 pt-5">
                <div className="flex justify-between text-sm text-slate-500">
                  <span>
                    {selectedSeats.length} ghế × {formatPrice(trip.price)}
                  </span>
                  <span>{formatPrice(totalPrice)}</span>
                </div>

                <div className="mt-4 flex items-end justify-between gap-3">
                  <span className="font-bold text-slate-700">
                    Tổng cộng
                  </span>
                  <span className="text-2xl font-extrabold text-blue-600">
                    {formatPrice(totalPrice)}
                  </span>
                </div>
              </div>

              <button
                type="button"
                disabled={selectedSeats.length !== passengerCount}
                onClick={() => setShowSummary(true)}
                className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-3.5 font-bold text-white shadow-lg shadow-blue-100 transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:shadow-none"
              >
                Tiếp tục
                <ArrowRight size={18} />
              </button>

              {selectedSeats.length !== passengerCount && (
                <p className="mt-3 text-center text-xs text-slate-500">
                  Vui lòng chọn đủ {passengerCount} ghế để tiếp tục.
                </p>
              )}

              <div className="mt-5 flex items-start gap-2 rounded-xl bg-emerald-50 p-3 text-xs leading-5 text-emerald-800">
                <ShieldCheck size={18} className="mt-0.5 shrink-0" />
                <p>
                  Trạng thái ghế được tải từ hệ thống. Ghế sẽ cần được kiểm
                  tra lại ở backend khi triển khai đặt vé.
                </p>
              </div>
            </section>

            {showSummary && (
              <section
                aria-live="polite"
                className="rounded-3xl border border-blue-100 bg-white p-5 shadow-sm"
              >
                {/* Header của card */}
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="font-extrabold text-slate-900">
                      Xác nhận lựa chọn
                    </h3>
                    <p className="mt-1 text-sm text-slate-500">
                      Kiểm tra thông tin trước khi đặt vé.
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => setShowSummary(false)}
                    aria-label="Đóng xác nhận"
                    className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                  >
                    <X size={18} />
                  </button>
                </div>

                {/* Chi tiết hành trình, ghế và tổng tiền */}
                <div className="mt-4 space-y-3 text-sm">
                  <div className="flex justify-between gap-3">
                    <span className="text-slate-500">Hành trình</span>
                    <span className="text-right font-semibold text-slate-800">
                      {trip.fromCity} → {trip.toCity}
                    </span>
                  </div>
                  <div className="flex justify-between gap-3">
                    <span className="text-slate-500">Ghế</span>
                    <span className="text-right font-semibold text-slate-800">
                      {selectedSeatObjects
                        .map((seat) => seat.seatCode)
                        .join(", ")}
                    </span>
                  </div>
                  <div className="flex justify-between gap-3 border-t border-slate-100 pt-3">
                    <span className="font-bold text-slate-700">
                      Tổng tiền
                    </span>
                    <span className="font-extrabold text-blue-600">
                      {formatPrice(totalPrice)}
                    </span>
                  </div>
                </div>

                {/* Nút xác nhận đặt vé + thông báo lỗi + kết quả đặt vé */}
                <button
                  type="button"
                  onClick={handleBooking}
                  disabled={isBooking || !!bookingResult || isAuthLoading}
                  className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-3 font-bold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-slate-300"
                >
                  {isBooking ? "Đang tạo đơn..." : "Xác nhận đặt vé"}
                </button>

                {bookingError && (
                  <p role="alert" className="mt-3 text-sm text-red-600">
                    {bookingError}
                  </p>
                )}

                {bookingResult && (
                  <div className="mt-4 rounded-xl bg-emerald-50 p-4 text-sm text-emerald-800">
                    <p className="font-bold">Đặt vé thành công!</p>

                    <p className="mt-2">
                      Mã đặt vé: {bookingResult.bookingCode}
                    </p>

                    <p className="mt-1">
                      Tổng tiền: {formatPrice(bookingResult.totalAmount)}
                    </p>

                    <p className="mt-1">
                      Trạng thái: {bookingResult.status}
                    </p>

                    <button
                        type="button"
                        onClick={handleVnpayPayment}
                        disabled={isPaying}
                        className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-3 font-bold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-slate-300"
                      >
                        {isPaying
                          ? "Đang chuyển đến VNPay..."
                          : isRoundTrip && leg === "return" && outboundBooking
                            ? `Thanh toán 2 vé qua VNPay (${formatPrice(
                                Number(outboundBooking.totalAmount || 0) +
                                  Number(bookingResult.totalAmount || 0),
                              )})`
                            : "Thanh toán qua VNPay"}
                      </button>
                    {isRoundTrip && leg === "outbound" && (
                      <button
                        type="button"
                        onClick={handleGoToReturnTrip}
                        className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl border border-blue-600 bg-white px-5 py-3 font-bold text-blue-600 transition hover:bg-blue-50"
                      >
                        Chọn ghế chiều về ({returnFrom} → {returnTo})
                        <ArrowRight size={17} />
                      </button>
                    )}

                    {isRoundTrip && leg === "return" && outboundBooking && (
                      <div className="mt-4 rounded-xl border border-emerald-200 bg-white p-3 text-xs text-slate-700">
                        <p className="font-bold text-emerald-700">
                          Đã đặt đủ 2 vé khứ hồi:
                        </p>
                        <p className="mt-1">
                          • Chiều đi:{" "}
                          <strong>{outboundBooking.bookingCode}</strong> (
                          {formatPrice(outboundBooking.totalAmount)})
                        </p>
                        <p className="mt-0.5">
                          • Chiều về:{" "}
                          <strong>{bookingResult.bookingCode}</strong> (
                          {formatPrice(bookingResult.totalAmount)})
                        </p>
                      </div>
                    )}

                    {paymentError && (
                      <p role="alert" className="mt-3 text-sm text-red-600">
                        {paymentError}
                      </p>
                    )}
                  </div>
                )}
              </section>
            )}
          </aside>
        </div>
      </div>
    </main>
  );
}
