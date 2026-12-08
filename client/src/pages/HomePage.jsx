import { useEffect, useState } from "react";
import { useNavigate, useSearchParams, Link } from "react-router-dom";
import {
  ArrowLeftRight,
  ArrowRight,
  BusFront,
  CalendarDays,
  CheckCircle2,
  Clock3,
  Headphones,
  LogOut,
  MapPin,
  Menu,
  Search,
  ShieldCheck,
  Sparkles,
  Ticket,
  UserCircle,
  Users,
  X,
} from "lucide-react";
import { useAuth } from "../app/AuthContext.jsx";
import AITripSearch from "../components/home/AITripSearch.jsx";
import { API_BASE_URL } from "../lib/api.js";

const popularRoutes = [
  {
    from: "Đà Nẵng",
    to: "Huế",
    price: "150.000đ",
    duration: "Khoảng 2 giờ 30 phút",
  },
  {
    from: "Đà Nẵng",
    to: "Hội An",
    price: "100.000đ",
    duration: "Khoảng 1 giờ 30 phút",
  },
  {
    from: "Hồ Chí Minh",
    to: "Đà Lạt",
    price: "250.000đ",
    duration: "Khoảng 7 giờ",
  },
  {
    from: "Hà Nội",
    to: "Ninh Bình",
    price: "180.000đ",
    duration: "Khoảng 2 giờ",
  },
];

function HomePage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const isSelectingReturnLeg = searchParams.get("leg") === "return";
  const { user, isAuthenticated, logout } = useAuth();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [tripType, setTripType] = useState("oneWay");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [departureDate, setDepartureDate] = useState("");
  const [returnDate, setReturnDate] = useState("");
  const [passengers, setPassengers] = useState("1");
  const [message, setMessage] = useState("");
  const [trips, setTrips] = useState([]);
  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState("");
  const [returnTrips, setReturnTrips] = useState([]);

  useEffect(() => {
    const qFrom = searchParams.get("from");
    const qTo = searchParams.get("to");
    const qDate = searchParams.get("departureDate");
    const qPassengers = searchParams.get("passengers") || "1";

    if (!qFrom || !qTo || !qDate) return;

    setFrom(qFrom);
    setTo(qTo);
    setDepartureDate(qDate);
    setPassengers(qPassengers);
    setTripType("oneWay");

    const autoSearchReturn = async () => {
      setIsSearching(true);
      setSearchError("");
      setTrips([]);

      try {
        const params = new URLSearchParams({
          from: qFrom,
          to: qTo,
          departureDate: qDate,
          passengers: qPassengers,
        });

        const res = await fetch(
          `${API_BASE_URL}/trips/search?${params.toString()}`,
        );
        const result = await res.json();

        if (res.ok && result.success) {
          const list = result.data || [];
          setTrips(list);
          setMessage(
            list.length > 0
              ? `Chọn chuyến chiều về (${qFrom} → ${qTo}): tìm thấy ${list.length} chuyến.`
              : `Không tìm thấy chuyến chiều về cho ngày ${qDate}.`,
          );
        }
      } catch {
        setSearchError("Không thể tải danh sách chuyến chiều về.");
      } finally {
        setIsSearching(false);
      }
    };

    autoSearchReturn();
  }, [searchParams]);

  const swapLocations = () => {
    setFrom(to);
    setTo(from);
  };

  const handleSearch = async (event) => {
    event.preventDefault();

    setMessage("");
    setSearchError("");
    setTrips([]);
    setReturnTrips([]);

    if (!from.trim() || !to.trim() || !departureDate) {
      setMessage(
        "Vui lòng nhập điểm đi, điểm đến và ngày khởi hành.",
      );
      return;
    }

    if (from.trim().toLowerCase() === to.trim().toLowerCase()) {
      setMessage(
        "Điểm đi và điểm đến không được giống nhau.",
      );
      return;
    }

    if (tripType === "roundTrip" && !returnDate) {
      setMessage("Vui lòng chọn ngày về.");
      return;
    }

    if (tripType === "roundTrip" && returnDate < departureDate) {
      setMessage("Ngày về không được trước ngày đi.");
      return;
    }

    setIsSearching(true);

    try {
      // 1. Tìm chuyến chiều đi
      const params = new URLSearchParams({
        from: from.trim(),
        to: to.trim(),
        departureDate,
        passengers,
      });

      const response = await fetch(
        `${API_BASE_URL}/trips/search?${params.toString()}`,
      );

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          result.message || "Không thể tìm kiếm chuyến xe.",
        );
      }

      const outboundData = result.data || [];
      setTrips(outboundData);

      // 2. Nếu là khứ hồi thì tìm thêm chuyến chiều về
      let returnData = [];
      if (tripType === "roundTrip") {
        const returnParams = new URLSearchParams({
          from: to.trim(),
          to: from.trim(),
          departureDate: returnDate,
          passengers,
        });

        const returnResponse = await fetch(
          `${API_BASE_URL}/trips/search?${returnParams.toString()}`,
        );
        const returnResult = await returnResponse.json();

        if (returnResponse.ok && returnResult.success) {
          returnData = returnResult.data || [];
          setReturnTrips(returnData);
        }
      }

      // 3. Hiển thị thông báo kết quả
      if (tripType === "roundTrip") {
        setMessage(
          `Tìm thấy ${outboundData.length} chuyến chiều đi và ${returnData.length} chuyến chiều về.`,
        );
      } else if (outboundData.length > 0) {
        setMessage(`Tìm thấy ${outboundData.length} chuyến xe phù hợp.`);
      } else {
        setMessage(
          "Không tìm thấy chuyến xe phù hợp. Bạn hãy thử tuyến đường hoặc ngày khác.",
        );
      }
    } catch (error) {
      console.error("Search trips error:", error);
      setSearchError(
        error.message || "Không thể kết nối đến máy chủ.",
      );
    } finally {
      setIsSearching(false);
    }
  };

  const selectPopularRoute = (route) => {
    setFrom(route.from);
    setTo(route.to);
    setMessage("");

    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  };

  const buildSeatsUrl = (tripId) => {
    const query = new URLSearchParams({ passengers });

    if (isSelectingReturnLeg) {
      query.set("tripType", "roundTrip");
      query.set("leg", "return");
    } else if (tripType === "roundTrip" && returnDate) {
      query.set("tripType", "roundTrip");
      query.set("returnDate", returnDate);
      query.set("returnFrom", to.trim());
      query.set("returnTo", from.trim());
    }

    return `/trips/${tripId}/seats?${query.toString()}`;
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800">
      {/* Header */}
      <header className="sticky top-0 z-50 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-4 lg:px-8">
          <a href="#home" className="flex items-center gap-2">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-blue-600 text-white shadow-sm">
              <BusFront size={25} strokeWidth={2.4} />
            </div>

            <div>
              <p className="text-xl font-extrabold tracking-tight text-blue-700">
                BusGo
              </p>

              <p className="text-[11px] font-medium text-slate-500">
                Đi mọi nơi, dễ dàng hơn
              </p>
            </div>
          </a>

          <nav className="hidden items-center gap-8 lg:flex">
            <a
              href="#home"
              className="font-semibold text-blue-700 transition hover:text-blue-500"
            >
              Trang chủ
            </a>

            <a
              href="#routes"
              className="font-medium text-slate-600 transition hover:text-blue-600"
            >
              Tuyến phổ biến
            </a>

            <a
              href="#features"
              className="font-medium text-slate-600 transition hover:text-blue-600"
            >
              Vì sao chọn BusGo
            </a>

            <a
              href="#support"
              className="font-medium text-slate-600 transition hover:text-blue-600"
            >
              Hỗ trợ
            </a>
          </nav>

          <div className="hidden items-center gap-3 sm:flex">
            {isAuthenticated ? (
              <>
                <button
                  type="button"
                  onClick={() => navigate("/my-bookings")}
                  className="flex items-center gap-2 rounded-xl px-3 py-2 font-semibold text-slate-700 transition hover:bg-blue-50 hover:text-blue-700"
                >
                  <Ticket size={20} className="text-blue-600" />
                  Vé của tôi
                </button>
                <button
                  type="button"
                  onClick={() => navigate("/profile")}
                  className="flex items-center gap-2 rounded-xl px-3 py-2 text-slate-700 transition hover:bg-blue-50 hover:text-blue-700"
                  title="Xem hồ sơ tài khoản"
                >
                  <UserCircle size={22} className="text-blue-600" />
                  <span className="max-w-40 truncate font-semibold">
                    {user?.fullName || "Tài khoản"}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={logout}
                  className="flex items-center gap-2 rounded-xl px-4 py-2.5 font-semibold text-slate-600 transition hover:bg-red-50 hover:text-red-600"
                >
                  <LogOut size={18} />
                  Đăng xuất
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => navigate("/login")}
                  className="rounded-xl px-4 py-2.5 font-semibold text-slate-600 transition hover:bg-blue-50 hover:text-blue-700"
                >
                  Đăng nhập
                </button>

                <button
                  type="button"
                  onClick={() => navigate("/register")}
                  className="rounded-xl bg-blue-600 px-5 py-2.5 font-semibold text-white shadow-sm transition hover:bg-blue-700"
                >
                  Đăng ký
                </button>
              </>
            )}
          </div>

          <button
            type="button"
            aria-label="Mở menu"
            className="rounded-xl p-2 text-slate-700 hover:bg-slate-100 lg:hidden"
            onClick={() => setIsMenuOpen(!isMenuOpen)}
          >
            {isMenuOpen ? <X size={24} /> : <Menu size={24} />}
          </button>
        </div>

        {isMenuOpen && (
          <div className="border-t border-slate-200 bg-white px-5 py-4 lg:hidden">
            <nav className="flex flex-col gap-4">
              <a
                href="#home"
                onClick={() => setIsMenuOpen(false)}
              >
                Trang chủ
              </a>

              <a
                href="#routes"
                onClick={() => setIsMenuOpen(false)}
              >
                Tuyến phổ biến
              </a>

              <a
                href="#features"
                onClick={() => setIsMenuOpen(false)}
              >
                Vì sao chọn BusGo
              </a>

              <a
                href="#support"
                onClick={() => setIsMenuOpen(false)}
              >
                Hỗ trợ
              </a>

              <div className="pt-2">
                {isAuthenticated ? (
                  <div className="space-y-3">
                    <button
                      type="button"
                      onClick={() => {
                        navigate("/my-bookings");
                        setIsMenuOpen(false);
                      }}
                      className="flex w-full items-center gap-2 rounded-xl bg-blue-50 px-4 py-3 text-left font-semibold text-blue-700 transition hover:bg-blue-100"
                    >
                      <Ticket size={22} />
                      Vé của tôi
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        navigate("/profile");
                        setIsMenuOpen(false);
                      }}
                      className="flex w-full items-center gap-2 rounded-xl bg-blue-50 px-4 py-3 text-left text-blue-700 transition hover:bg-blue-100"
                      title="Xem hồ sơ tài khoản"
                    >
                      <UserCircle size={22} />

                      <span className="font-semibold">
                        {user?.fullName || "Tài khoản"}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        logout();
                        setIsMenuOpen(false);
                      }}
                      className="flex w-full items-center justify-center gap-2 rounded-xl border border-red-100 py-2.5 font-semibold text-red-600 transition hover:bg-red-50"
                    >
                      <LogOut size={18} />
                      Đăng xuất
                    </button>
                  </div>
                ) : (
                  <div className="flex gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        navigate("/login");
                        setIsMenuOpen(false);
                      }}
                      className="flex-1 rounded-xl border border-slate-200 py-2.5 font-semibold transition hover:bg-blue-50"
                    >
                      Đăng nhập
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        navigate("/register");
                        setIsMenuOpen(false);
                      }}
                      className="flex-1 rounded-xl bg-blue-600 py-2.5 font-semibold text-white transition hover:bg-blue-700"
                    >
                      Đăng ký
                    </button>
                  </div>
                )}
              </div>
            </nav>
          </div>
        )}
      </header>

      {/* Hero */}
      <main id="home">
        <section className="relative overflow-hidden bg-gradient-to-br from-blue-50 via-white to-cyan-50">
          <div className="absolute -right-24 -top-24 h-80 w-80 rounded-full bg-blue-100/60 blur-3xl" />

          <div className="absolute -bottom-32 -left-24 h-96 w-96 rounded-full bg-cyan-100/50 blur-3xl" />

          <div className="relative mx-auto grid max-w-7xl gap-12 px-5 pb-20 pt-14 lg:grid-cols-[1.05fr_1fr] lg:items-center lg:px-8 lg:pb-28 lg:pt-20">
            <div>
              <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-blue-100 bg-white px-4 py-2 text-sm font-semibold text-blue-700 shadow-sm">
                <Sparkles size={16} />
                Hành trình thuận tiện bắt đầu từ đây
              </div>

              <h1 className="max-w-2xl text-4xl font-extrabold leading-tight tracking-tight text-slate-900 sm:text-5xl lg:text-6xl">
                Đặt vé xe khách
                <span className="block text-blue-600">
                  nhanh chóng và dễ dàng
                </span>
              </h1>

              <p className="mt-6 max-w-xl text-base leading-8 text-slate-600 sm:text-lg">
                Tìm kiếm chuyến xe phù hợp, lựa chọn ghế ngồi
                yêu thích và quản lý hành trình của bạn trên một
                nền tảng đơn giản, dễ sử dụng.
              </p>

              <div className="mt-8 flex flex-wrap gap-5 text-sm text-slate-600">
                <div className="flex items-center gap-2">
                  <CheckCircle2
                    className="text-blue-600"
                    size={19}
                  />
                  Tìm chuyến dễ dàng
                </div>

                <div className="flex items-center gap-2">
                  <CheckCircle2
                    className="text-blue-600"
                    size={19}
                  />
                  Chọn ghế trực tuyến
                </div>

                <div className="flex items-center gap-2">
                  <CheckCircle2
                    className="text-blue-600"
                    size={19}
                  />
                  Hỗ trợ 24/7
                </div>
              </div>
            </div>

            {/* Search Card */}
            <div className="rounded-3xl border border-white bg-white p-5 shadow-xl shadow-blue-100/60 sm:p-7">
              <div className="mb-6 flex items-center justify-between">
                <div>
                  <h2 className="text-2xl font-bold text-slate-900">
                    Tìm chuyến xe
                  </h2>

                  <p className="mt-1 text-sm text-slate-500">
                    Chọn thông tin hành trình của bạn
                  </p>
                </div>

                <div className="hidden h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-blue-600 sm:flex">
                  <Search size={23} />
                </div>
              </div>

              <div className="mb-5 flex gap-2 rounded-xl bg-slate-100 p-1">
                <button
                  type="button"
                  onClick={() => setTripType("oneWay")}
                  className={`flex-1 rounded-lg px-4 py-2.5 text-sm font-semibold transition ${
                    tripType === "oneWay"
                      ? "bg-white text-blue-700 shadow-sm"
                      : "text-slate-500 hover:text-slate-800"
                  }`}
                >
                  Một chiều
                </button>

                <button
                  type="button"
                  onClick={() => setTripType("roundTrip")}
                  className={`flex-1 rounded-lg px-4 py-2.5 text-sm font-semibold transition ${
                    tripType === "roundTrip"
                      ? "bg-white text-blue-700 shadow-sm"
                      : "text-slate-500 hover:text-slate-800"
                  }`}
                >
                  Khứ hồi
                </button>
              </div>

              <form
                onSubmit={handleSearch}
                className="space-y-4"
              >
                <div className="relative grid gap-4 sm:grid-cols-[1fr_auto_1fr] sm:items-end">
                  <label className="block">
                    <span className="mb-2 flex items-center gap-2 text-sm font-semibold text-slate-700">
                      <MapPin
                        size={16}
                        className="text-blue-600"
                      />
                      Điểm đi
                    </span>

                    <input
                      value={from}
                      onChange={(event) =>
                        setFrom(event.target.value)
                      }
                      placeholder="Bạn đi từ đâu?"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3.5 text-sm outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-100"
                    />
                  </label>

                  <button
                    type="button"
                    aria-label="Đổi điểm đi và điểm đến"
                    onClick={swapLocations}
                    className="absolute right-3 top-9 flex h-10 w-10 items-center justify-center rounded-full border border-blue-100 bg-white text-blue-600 shadow-sm transition hover:bg-blue-50 sm:static sm:mb-0 sm:h-11 sm:w-11"
                  >
                    <ArrowLeftRight size={18} />
                  </button>

                  <label className="block">
                    <span className="mb-2 flex items-center gap-2 text-sm font-semibold text-slate-700">
                      <MapPin
                        size={16}
                        className="text-blue-600"
                      />
                      Điểm đến
                    </span>

                    <input
                      value={to}
                      onChange={(event) =>
                        setTo(event.target.value)
                      }
                      placeholder="Bạn muốn đến đâu?"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3.5 text-sm outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-100"
                    />
                  </label>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="block">
                    <span className="mb-2 flex items-center gap-2 text-sm font-semibold text-slate-700">
                      <CalendarDays
                        size={16}
                        className="text-blue-600"
                      />
                      Ngày đi
                    </span>

                    <input
                      type="date"
                      value={departureDate}
                      onChange={(event) =>
                        setDepartureDate(event.target.value)
                      }
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3.5 text-sm outline-none transition focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-100"
                    />
                  </label>

                  {tripType === "roundTrip" ? (
                    <label className="block">
                      <span className="mb-2 flex items-center gap-2 text-sm font-semibold text-slate-700">
                        <CalendarDays
                          size={16}
                          className="text-blue-600"
                        />
                        Ngày về
                      </span>

                      <input
                        type="date"
                        value={returnDate}
                        onChange={(event) =>
                          setReturnDate(event.target.value)
                        }
                        className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3.5 text-sm outline-none transition focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-100"
                      />
                    </label>
                  ) : (
                    <label className="block">
                      <span className="mb-2 flex items-center gap-2 text-sm font-semibold text-slate-700">
                        <Users
                          size={16}
                          className="text-blue-600"
                        />
                        Số hành khách
                      </span>

                      <select
                        value={passengers}
                        onChange={(event) =>
                          setPassengers(event.target.value)
                        }
                        className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3.5 text-sm outline-none transition focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-100"
                      >
                        <option value="1">
                          1 hành khách
                        </option>
                        <option value="2">
                          2 hành khách
                        </option>
                        <option value="3">
                          3 hành khách
                        </option>
                        <option value="4">
                          4 hành khách
                        </option>
                        <option value="5">
                          5 hành khách
                        </option>
                      </select>
                    </label>
                  )}
                </div>

                <button
                  type="submit"
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-4 font-bold text-white shadow-lg shadow-blue-200 transition hover:bg-blue-700 hover:shadow-blue-300"
                >
                  <Search size={19} />
                  Tìm chuyến xe
                  <ArrowRight size={18} />
                </button>

                {message && (
                  <p
                    role="status"
                    className="rounded-xl bg-blue-50 px-4 py-3 text-sm font-medium text-blue-700"
                  >
                    {message}
                  </p>
                )}
              </form>

              {searchError && (
                <div
                  role="alert"
                  className="mt-4 rounded-xl border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-700"
                >
                  {searchError}
                </div>
              )}

              {isSearching && (
                <div className="mt-5 flex items-center justify-center gap-3 rounded-xl bg-blue-50 p-5 text-sm font-medium text-blue-700">
                  <span className="h-5 w-5 animate-spin rounded-full border-2 border-blue-600 border-t-transparent" />
                  Đang tìm chuyến xe...
                </div>
              )}

              {!isSearching && trips.length > 0 && (
                <div className="mt-6 space-y-4">
                  <h3 className="text-lg font-bold text-slate-900">
                    Chuyến xe tìm được ({trips.length})
                  </h3>

                  {trips.map((trip) => (
                    <article
                      key={trip.id}
                      className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-blue-200 hover:shadow-md"
                    >
                      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                        <div>
                          <h4 className="text-lg font-bold text-slate-900">
                            {trip.operatorName}
                          </h4>
                          <p className="mt-1 text-sm text-slate-500">
                            {trip.busType}
                          </p>
                        </div>

                        <p className="text-xl font-extrabold text-blue-600">
                          {Number(trip.price).toLocaleString("vi-VN")}đ
                          <span className="ml-1 text-xs font-medium text-slate-500">
                            / người
                          </span>
                        </p>
                      </div>

                      <div className="mt-5 grid grid-cols-[1fr_auto_1fr] items-center gap-3">
                        <div>
                          <p className="text-base font-bold text-slate-900">
                            {new Date(trip.departureAt).toLocaleTimeString(
                              "vi-VN",
                              {
                                hour: "2-digit",
                                minute: "2-digit",
                                timeZone: "Asia/Ho_Chi_Minh",
                              },
                            )}
                          </p>
                          <p className="mt-1 text-sm text-slate-500">
                            {trip.fromCity}
                          </p>
                        </div>

                        <div className="flex flex-col items-center text-slate-400">
                          <span className="text-xs">Đến</span>
                          <ArrowRight size={18} className="mt-1 text-blue-500" />
                        </div>

                        <div className="text-right">
                          <p className="text-base font-bold text-slate-900">
                            {new Date(trip.arrivalAt).toLocaleTimeString(
                              "vi-VN",
                              {
                                hour: "2-digit",
                                minute: "2-digit",
                                timeZone: "Asia/Ho_Chi_Minh",
                              },
                            )}
                          </p>
                          <p className="mt-1 text-sm text-slate-500">
                            {trip.toCity}
                          </p>
                        </div>
                      </div>

                      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
                        <span className="text-sm text-slate-500">
                          Còn {trip.availableSeats} / {trip.totalSeats} chỗ
                        </span>
                        <button
                          type="button"
                          onClick={() => navigate(buildSeatsUrl(trip.id))}
                          className="rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-bold text-white transition hover:bg-blue-700"
                        >
                          Chọn chuyến
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              )}

              {!isSearching && tripType === "roundTrip" && (
                <div className="mt-6 space-y-4 border-t border-slate-100 pt-6">
                  <h3 className="text-lg font-bold text-slate-900">
                    Chuyến chiều về ({returnTrips.length}) · {to} → {from}
                  </h3>

                  {returnTrips.length === 0 ? (
                    <p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-500">
                      Chưa tìm thấy chuyến chiều về cho ngày {returnDate}.
                    </p>
                  ) : (
                    returnTrips.map((rTrip) => (
                      <article
                        key={rTrip.id}
                        className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-blue-200 hover:shadow-md"
                      >
                        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                          <div>
                            <h4 className="text-lg font-bold text-slate-900">
                              {rTrip.operatorName}
                            </h4>
                            <p className="mt-1 text-sm text-slate-500">
                              {rTrip.busType}
                            </p>
                          </div>
                          <p className="text-xl font-extrabold text-blue-600">
                            {Number(rTrip.price).toLocaleString("vi-VN")}đ
                            <span className="ml-1 text-xs font-medium text-slate-500">
                              / người
                            </span>
                          </p>
                        </div>

                        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
                          <span className="text-sm text-slate-500">
                            Còn {rTrip.availableSeats} / {rTrip.totalSeats} chỗ
                          </span>
                          <button
                            type="button"
                            onClick={() => navigate(buildSeatsUrl(rTrip.id))}
                            className="rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-bold text-white transition hover:bg-blue-700"
                          >
                            Chọn chuyến về
                          </button>
                        </div>
                      </article>
                    ))
                  )}
                </div>
              )}
            </div>
          </div>
        </section>

        {/* AI Trip Search */}
        <section className="bg-slate-50 py-12 sm:py-16">
          <div className="mx-auto max-w-7xl px-5 lg:px-8">
            <AITripSearch />
          </div>
        </section>

        {/* Features */}
        <section
          id="features"
          className="bg-white py-16 sm:py-20"
        >
          <div className="mx-auto max-w-7xl px-5 lg:px-8">
            <div className="mx-auto max-w-2xl text-center">
              <p className="text-sm font-bold uppercase tracking-[0.2em] text-blue-600">
                Trải nghiệm BusGo
              </p>

              <h2 className="mt-3 text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
                Mọi chuyến đi, nhẹ nhàng hơn
              </h2>

              <p className="mt-4 leading-7 text-slate-500">
                BusGo tập trung vào những thao tác quan trọng nhất
                để bạn đặt vé nhanh và dễ hiểu.
              </p>
            </div>

            <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              <FeatureCard
                icon={<Search size={25} />}
                title="Tìm kiếm thuận tiện"
                description="Nhập điểm đi, điểm đến và ngày khởi hành để tìm chuyến phù hợp."
              />

              <FeatureCard
                icon={<Ticket size={25} />}
                title="Chọn ghế trực tuyến"
                description="Chủ động lựa chọn vị trí ghế hoặc giường theo nhu cầu."
              />

              <FeatureCard
                icon={<ShieldCheck size={25} />}
                title="Thông tin rõ ràng"
                description="Theo dõi giá vé, thời gian, nhà xe và thông tin hành trình."
              />

              <FeatureCard
                icon={<Headphones size={25} />}
                title="Hỗ trợ tận tâm"
                description="Dễ dàng tìm kiếm hướng dẫn và nhận hỗ trợ khi cần."
              />
            </div>
          </div>
        </section>

        {/* Popular Routes */}
        <section
          id="routes"
          className="bg-slate-50 py-16 sm:py-20"
        >
          <div className="mx-auto max-w-7xl px-5 lg:px-8">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
              <div>
                <p className="text-sm font-bold uppercase tracking-[0.2em] text-blue-600">
                  Khám phá hành trình
                </p>

                <h2 className="mt-3 text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
                  Tuyến xe phổ biến
                </h2>

                <p className="mt-3 text-slate-500">
                  Một số hành trình được nhiều hành khách quan tâm.
                </p>
              </div>

              <button className="flex items-center gap-2 self-start rounded-xl border border-blue-100 bg-white px-4 py-3 text-sm font-semibold text-blue-700 transition hover:bg-blue-50 sm:self-auto">
                Xem tất cả
                <ArrowRight size={17} />
              </button>
            </div>

            <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {popularRoutes.map((route) => (
                <button
                  key={`${route.from}-${route.to}`}
                  type="button"
                  onClick={() => selectPopularRoute(route)}
                  className="group rounded-2xl border border-slate-200 bg-white p-5 text-left shadow-sm transition hover:-translate-y-1 hover:border-blue-200 hover:shadow-lg hover:shadow-blue-100"
                >
                  <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-blue-600 transition group-hover:bg-blue-600 group-hover:text-white">
                    <BusFront size={24} />
                  </div>

                  <div className="flex items-center gap-2 text-base font-bold text-slate-900">
                    <span>{route.from}</span>
                    <ArrowRight
                      size={16}
                      className="text-blue-500"
                    />
                  </div>

                  <p className="mt-1 text-base font-bold text-slate-900">
                    {route.to}
                  </p>

                  <div className="mt-5 flex items-center gap-2 text-sm text-slate-500">
                    <Clock3 size={15} />
                    {route.duration}
                  </div>

                  <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-4">
                    <span className="text-xs text-slate-500">
                      Giá từ
                    </span>

                    <span className="font-extrabold text-blue-600">
                      {route.price}
                    </span>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* CTA */}
        <section className="bg-white py-16 sm:py-20">
          <div className="mx-auto max-w-7xl px-5 lg:px-8">
            <div className="overflow-hidden rounded-3xl bg-gradient-to-r from-blue-600 to-cyan-500 px-6 py-10 text-white shadow-xl shadow-blue-100 sm:px-12 sm:py-14">
              <div className="grid gap-8 lg:grid-cols-[1fr_auto] lg:items-center">
                <div>
                  <h2 className="text-3xl font-extrabold tracking-tight sm:text-4xl">
                    Sẵn sàng cho chuyến đi tiếp theo?
                  </h2>

                  <p className="mt-4 max-w-2xl leading-7 text-blue-50">
                    Tìm kiếm hành trình phù hợp và bắt đầu đặt vé
                    chỉ với vài thao tác đơn giản.
                  </p>
                </div>

                <button
                  onClick={() =>
                    document
                      .getElementById("home")
                      ?.scrollIntoView({
                        behavior: "smooth",
                      })
                  }
                  className="flex items-center justify-center gap-2 rounded-xl bg-white px-6 py-3.5 font-bold text-blue-700 transition hover:bg-blue-50"
                >
                  Tìm chuyến ngay
                  <ArrowRight size={18} />
                </button>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer
        id="support"
        className="border-t border-slate-200 bg-white"
      >
        <div className="mx-auto grid max-w-7xl gap-10 px-5 py-12 sm:grid-cols-2 lg:grid-cols-4 lg:px-8">
          <div>
            <div className="flex items-center gap-2">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-600 text-white">
                <BusFront size={22} />
              </div>

              <span className="text-xl font-extrabold text-blue-700">
                BusGo
              </span>
            </div>

            <p className="mt-4 text-sm leading-6 text-slate-500">
              Nền tảng đặt vé xe khách trực tuyến giúp hành khách
              tìm kiếm và quản lý hành trình thuận tiện hơn.
            </p>
          </div>

          <div>
            <h3 className="font-bold text-slate-900">
              BusGo
            </h3>

            <div className="mt-4 space-y-3 text-sm text-slate-500">
              <p>Về chúng tôi</p>
              <p>Điều khoản sử dụng</p>
              <p>Chính sách bảo mật</p>
            </div>
          </div>

          <div>
            <h3 className="font-bold text-slate-900">
              Hỗ trợ khách hàng
            </h3>

            <div className="mt-4 space-y-3 text-sm text-slate-500">
              <p>Hướng dẫn đặt vé</p>
              <p>Tra cứu vé</p>
              <p>Chính sách hoàn vé</p>
            </div>
          </div>

          <div>
            <h3 className="font-bold text-slate-900">
              Liên hệ
            </h3>

            <div className="mt-4 space-y-3 text-sm text-slate-500">
              <p>Email: support@busgo.vn</p>
              <p>Hotline: 1900 0000</p>
              <p>Thời gian: 24/7</p>
            </div>
          </div>
        </div>

        <div className="border-t border-slate-100 px-5 py-5 text-center text-sm text-slate-500">
          © 2026 BusGo. All rights reserved.
        </div>
      </footer>
    </div>
  );
}

function FeatureCard({ icon, title, description }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition hover:-translate-y-1 hover:border-blue-100 hover:shadow-lg hover:shadow-blue-50">
      <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-50 text-blue-600">
        {icon}
      </div>

      <h3 className="mt-5 text-lg font-bold text-slate-900">
        {title}
      </h3>

      <p className="mt-3 text-sm leading-6 text-slate-500">
        {description}
      </p>
    </div>
  );
}

export default HomePage;