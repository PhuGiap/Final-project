
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../app/AuthContext.jsx";
import {
  cancelBooking,
  getBookingById,
  getMyBookings,
} from "../features/bookingService.js";

import { createVnpayPayment } from "../features/paymentService.js";

const formatDateTime = (value) => {
  if (!value) return "Chưa có thông tin";

  return new Date(value).toLocaleString("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh",
    hour: "2-digit",
    minute: "2-digit",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
};

const formatMoney = (value) =>
  new Intl.NumberFormat("vi-VN", {
    style: "currency",
    currency: "VND",
    maximumFractionDigits: 0,
  }).format(Number(value) || 0);

const getStatusInfo = (status) => {
  switch (status) {
    case "CONFIRMED":
      return { label: "Đã xác nhận", color: "#15803d", background: "#dcfce7" };
    case "PENDING":
      return { label: "Chờ thanh toán", color: "#a16207", background: "#fef3c7" };
    case "CANCELLED":
      return { label: "Đã hủy", color: "#b91c1c", background: "#fee2e2" };
    case "EXPIRED":
      return { label: "Đã hết hạn", color: "#64748b", background: "#f1f5f9" };
    default:
      return { label: status || "Không xác định", color: "#475569", background: "#f1f5f9" };
  }
};

export default function MyBookingsPage() {
  const { token, isLoading: authLoading } = useAuth();
  const [bookings, setBookings] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedBooking, setSelectedBooking] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState("");
  const [cancellingId, setCancellingId] = useState(null);
  const [payingId, setPayingId] = useState(null);
  const [actionMessage, setActionMessage] = useState("");
  const [actionError, setActionError] = useState("");
  useEffect(() => {
    if (authLoading) return;

    if (!token) {
      setBookings([]);
      setIsLoading(false);
      setError("Phiên đăng nhập không tồn tại. Vui lòng đăng nhập lại.");
      return;
    }

    let cancelled = false;

    const loadBookings = async () => {
      setIsLoading(true);
      setError("");

      try {
        const data = await getMyBookings(token);

        if (!cancelled) {
          setBookings(Array.isArray(data) ? data : []);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err.message || "Đã xảy ra lỗi khi tải danh sách vé.");
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    };

    loadBookings();

    return () => {
      cancelled = true;
    };
  }, [token, authLoading]);
  const handleViewDetails = async (bookingId) => {
  setSelectedBooking(null);
  setDetailError("");
  setDetailLoading(true);

  try {
    const booking = await getBookingById(token, bookingId);
    setSelectedBooking(booking);
  } catch (err) {
    setDetailError(err.message || "Không thể tải chi tiết vé.");
  } finally {
    setDetailLoading(false);
  }
};

const handleCancelBooking = async (booking) => {
  const confirmed = window.confirm(
    `Bạn có chắc muốn hủy vé ${
      booking.bookingCode || `#${booking.id}`
    } không?`,
  );

  if (!confirmed) return;

  setCancellingId(booking.id);
  setActionMessage("");
  setActionError("");

  try {
    const result = await cancelBooking(token, booking.id);

    setBookings((currentBookings) =>
      currentBookings.map((item) =>
        item.id === booking.id
          ? { ...item, status: result.status || "CANCELLED" }
          : item,
      ),
    );

    if (selectedBooking?.id === booking.id) {
      setSelectedBooking((current) =>
        current
          ? { ...current, status: result.status || "CANCELLED" }
          : current,
      );
    }

    setActionMessage(result.message || "Hủy vé thành công.");
  } catch (err) {
    setActionError(err.message || "Không thể hủy vé.");
  } finally {
    setCancellingId(null);
  }
};
  if (authLoading || isLoading) {
    return (
      <main style={styles.page}>
        <div style={styles.message}>Đang tải danh sách vé...</div>
      </main>
    );
  }
  const handleVnpayPayment = async (booking) => {
  if (!token) {
    setActionError("Vui lòng đăng nhập lại để thanh toán.");
    return;
  }

  if (booking.status !== "PENDING") {
    setActionError("Vé này không còn ở trạng thái chờ thanh toán.");
    return;
  }

  setPayingId(booking.id);
  setActionMessage("");
  setActionError("");

  try {
    const payment = await createVnpayPayment(token, booking.id);

    if (!payment?.paymentUrl) {
      throw new Error("Không nhận được đường dẫn thanh toán VNPay.");
    }

    window.location.href = payment.paymentUrl;
  } catch (err) {
    setActionError(err.message || "Không thể khởi tạo thanh toán VNPay.");
    setPayingId(null);
  }
};

  return (
    <main style={styles.page}>
      <div style={styles.container}>
        <div style={styles.heading}>
          <div>
            <p style={styles.eyebrow}>QUẢN LÝ CHUYẾN ĐI</p>
            <h1 style={styles.title}>Vé của tôi</h1>
            <p style={styles.subtitle}>
              Theo dõi thông tin và trạng thái các vé xe bạn đã đặt.
            </p>
          </div>

          <Link to="/trips" style={styles.searchButton}>
            Tìm chuyến xe
          </Link>
        </div>
              {actionMessage && (
        <p style={styles.successText} role="status">
          {actionMessage}
        </p>
      )}

      {actionError && (
        <p style={styles.errorText} role="alert">
          {actionError}
        </p>
      )}
        {error ? (
          <section style={styles.messageCard}>
            <p style={styles.errorText}>{error}</p>
            <button
              type="button"
              style={styles.retryButton}
              onClick={() => window.location.reload()}
            >
              Thử lại
            </button>
          </section>
        ) : bookings.length === 0 ? (
          <section style={styles.emptyCard}>
            <div style={styles.emptyIcon}>▤</div>
            <h2 style={styles.emptyTitle}>Bạn chưa có vé xe nào</h2>
            <p style={styles.subtitle}>
              Những vé bạn đặt sẽ xuất hiện tại đây.
            </p>
            <Link to="/trips" style={styles.searchButton}>
              Khám phá chuyến xe
            </Link>
          </section>
        ) : (
          <>
            <div style={styles.count}>
              Bạn có <strong>{bookings.length}</strong> lượt đặt vé
            </div>

            <div style={styles.list}>
              {bookings.map((booking) => {
                const status = getStatusInfo(booking.status);

                return (
                  <article key={booking.id} style={styles.card}>
                    <div style={styles.cardHeader}>
                      <div>
                        <span style={styles.muted}>MÃ ĐẶT VÉ</span>
                        <h2 style={styles.bookingCode}>
                          {booking.bookingCode || `#${booking.id}`}
                        </h2>
                      </div>

                      <span
                        style={{
                          ...styles.status,
                          color: status.color,
                          background: status.background,
                        }}
                      >
                        {status.label}
                      </span>
                    </div>

                    <div style={styles.route}>
                      <div style={styles.city}>
                        <span style={styles.muted}>ĐIỂM ĐI</span>
                        <strong>{booking.trip?.fromCity || "Chưa có thông tin"}</strong>
                        <span style={styles.date}>
                          {formatDateTime(booking.trip?.departureAt)}
                        </span>
                      </div>

                      <div style={styles.routeArrow}>→</div>

                      <div style={styles.city}>
                        <span style={styles.muted}>ĐIỂM ĐẾN</span>
                        <strong>{booking.trip?.toCity || "Chưa có thông tin"}</strong>
                        <span style={styles.date}>
                          {formatDateTime(booking.trip?.arrivalAt)}
                        </span>
                      </div>
                    </div>

                    <div style={styles.details}>
                      <div style={styles.detail}>
                        <span style={styles.muted}>Nhà xe</span>
                        <strong>{booking.trip?.operatorName || "Chưa cập nhật"}</strong>
                      </div>

                      <div style={styles.detail}>
                        <span style={styles.muted}>Ghế đã chọn</span>
                        <strong>
                          {booking.seats?.length
                            ? booking.seats.map((seat) => seat.seatCode).join(", ")
                            : "Chưa có thông tin"}
                        </strong>
                      </div>

                      <div style={styles.detail}>
                        <span style={styles.muted}>Ngày đặt</span>
                        <strong>{formatDateTime(booking.createdAt)}</strong>
                      </div>

                      {booking.status === "PENDING" && booking.expiresAt && (
                        <div style={styles.detail}>
                          <span style={styles.muted}>Thời hạn giữ vé</span>
                          <strong>{formatDateTime(booking.expiresAt)}</strong>
                        </div>
                      )}
                    </div>

                    <div style={styles.cardFooter}>
                      <span style={styles.muted}>Tổng tiền</span>
                      <strong style={styles.amount}>
                        {formatMoney(booking.totalAmount)}
                      </strong>
                    </div>
                    <div style={styles.actions}>
  {booking.status === "PENDING" && (
    <button
      type="button"
      style={styles.paymentButton}
      onClick={() => handleVnpayPayment(booking)}
      disabled={payingId === booking.id}
    >
      {payingId === booking.id
        ? "Đang chuyển đến VNPay..."
        : "Thanh toán VNPay"}
    </button>
  )}

  <button
    type="button"
    style={styles.detailButton}
    onClick={() => handleViewDetails(booking.id)}
    disabled={detailLoading}
  >
    {detailLoading ? "Đang tải..." : "Xem chi tiết"}
  </button>

  {booking.status === "PENDING" && (
    <button
      type="button"
      style={styles.cancelButton}
      onClick={() => handleCancelBooking(booking)}
      disabled={cancellingId === booking.id || payingId === booking.id}
    >
      {cancellingId === booking.id ? "Đang hủy..." : "Hủy vé"}
    </button>
  )}
</div>
                  </article>
                );
              })}
            </div>
          </>
        )}
      </div>
      {(selectedBooking || detailLoading || detailError) && (
  <div style={styles.modalOverlay}>
    <section
      style={styles.modal}
      role="dialog"
      aria-modal="true"
      aria-labelledby="booking-detail-title"
    >
      <div style={styles.modalHeader}>
        <h2 id="booking-detail-title" style={styles.modalTitle}>
          Chi tiết vé
        </h2>

        <button
          type="button"
          style={styles.closeButton}
          onClick={() => {
            setSelectedBooking(null);
            setDetailError("");
          }}
          aria-label="Đóng chi tiết vé"
        >
          ×
        </button>
      </div>

      {detailLoading ? (
        <p>Đang tải chi tiết vé...</p>
      ) : detailError ? (
        <p style={styles.errorText}>{detailError}</p>
      ) : selectedBooking ? (
        <>
          <p>
            <strong>Mã vé:</strong>{" "}
            {selectedBooking.bookingCode || `#${selectedBooking.id}`}
          </p>

          <p>
            <strong>Trạng thái:</strong>{" "}
            {getStatusInfo(selectedBooking.status).label}
          </p>

          <p>
            <strong>Nhà xe:</strong>{" "}
            {selectedBooking.trip?.operatorName || "Chưa cập nhật"}
          </p>

          <p>
            <strong>Loại xe:</strong>{" "}
            {selectedBooking.trip?.busType || "Chưa cập nhật"}
          </p>

          <p>
            <strong>Điểm đi:</strong>{" "}
            {selectedBooking.trip?.fromCity || "Chưa có thông tin"}
          </p>

          <p>
            <strong>Điểm đến:</strong>{" "}
            {selectedBooking.trip?.toCity || "Chưa có thông tin"}
          </p>

          <p>
            <strong>Khởi hành:</strong>{" "}
            {formatDateTime(selectedBooking.trip?.departureAt)}
          </p>

          <p>
            <strong>Dự kiến đến:</strong>{" "}
            {formatDateTime(selectedBooking.trip?.arrivalAt)}
          </p>

          <p>
            <strong>Ghế:</strong>{" "}
            {selectedBooking.seats?.length
              ? selectedBooking.seats
                  .map((seat) => seat.seatCode)
                  .join(", ")
              : "Chưa có thông tin"}
          </p>

          <p>
            <strong>Ngày đặt:</strong>{" "}
            {formatDateTime(selectedBooking.createdAt)}
          </p>

          {selectedBooking.status === "PENDING" &&
            selectedBooking.expiresAt && (
              <p>
                <strong>Hạn giữ vé:</strong>{" "}
                {formatDateTime(selectedBooking.expiresAt)}
              </p>
            )}

          <p style={styles.modalAmount}>
            Tổng tiền: {formatMoney(selectedBooking.totalAmount)}
          </p>

          {selectedBooking.status === "PENDING" && (
            <button
              type="button"
              style={styles.cancelButton}
              disabled={cancellingId === selectedBooking.id}
              onClick={() => handleCancelBooking(selectedBooking)}
            >
              {cancellingId === selectedBooking.id
                ? "Đang hủy..."
                : "Hủy vé này"}
            </button>
          )}
        </>
      ) : null}
    </section>
  </div>
)}
    </main>
  );
}


const styles = {
  page: {
    minHeight: "70vh",
    padding: "40px 20px 64px",
    background: "#f5f9ff",
  },
  container: {
    width: "100%",
    maxWidth: "1000px",
    margin: "0 auto",
  },
  heading: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: "20px",
    marginBottom: "28px",
  },
  eyebrow: {
    color: "#2563eb",
    fontSize: "12px",
    fontWeight: 700,
    letterSpacing: "1.4px",
    margin: "0 0 8px",
  },
  title: {
    color: "#172554",
    fontSize: "32px",
    margin: "0 0 8px",
  },
  subtitle: {
    color: "#64748b",
    lineHeight: 1.6,
    margin: "0 0 20px",
  },
  searchButton: {
    display: "inline-block",
    padding: "12px 18px",
    borderRadius: "10px",
    background: "#2563eb",
    color: "#fff",
    fontWeight: 600,
    textDecoration: "none",
    border: "none",
    cursor: "pointer",
  },
  count: {
    color: "#475569",
    marginBottom: "16px",
  },
  list: {
    display: "grid",
    gap: "18px",
  },
  card: {
    background: "#fff",
    border: "1px solid #e2e8f0",
    borderRadius: "16px",
    padding: "22px",
    boxShadow: "0 4px 18px rgba(15, 23, 42, 0.04)",
  },
  cardHeader: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: "12px",
    paddingBottom: "18px",
    borderBottom: "1px solid #edf2f7",
  },
  muted: {
    display: "block",
    color: "#64748b",
    fontSize: "12px",
    marginBottom: "7px",
  },
  bookingCode: {
    color: "#1e3a8a",
    fontSize: "19px",
    margin: 0,
  },
  status: {
    display: "inline-block",
    borderRadius: "999px",
    padding: "7px 12px",
    fontSize: "12px",
    fontWeight: 700,
  },
  route: {
    display: "grid",
    gridTemplateColumns: "1fr auto 1fr",
    alignItems: "center",
    gap: "16px",
    padding: "22px 0",
  },
  city: {
    display: "flex",
    flexDirection: "column",
    gap: "5px",
    color: "#172554",
    overflowWrap: "anywhere",
  },
  routeArrow: {
    color: "#3b82f6",
    fontSize: "24px",
  },
  date: {
    color: "#64748b",
    fontSize: "13px",
    lineHeight: 1.5,
  },
  details: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
    gap: "18px",
    padding: "18px 0",
    borderTop: "1px solid #edf2f7",
  },
  detail: {
    color: "#334155",
    overflowWrap: "anywhere",
  },
  cardFooter: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "12px",
    borderTop: "1px solid #edf2f7",
    paddingTop: "18px",
  },
  amount: {
    color: "#2563eb",
    fontSize: "21px",
  },
  emptyCard: {
    textAlign: "center",
    background: "#fff",
    border: "1px solid #e2e8f0",
    borderRadius: "16px",
    padding: "48px 20px",
  },
  emptyIcon: {
    color: "#3b82f6",
    fontSize: "42px",
    marginBottom: "12px",
  },
  emptyTitle: {
    color: "#172554",
    fontSize: "21px",
    margin: "0 0 10px",
  },
  message: {
    maxWidth: "1000px",
    margin: "40px auto",
    color: "#475569",
    textAlign: "center",
  },
  messageCard: {
    textAlign: "center",
    background: "#fff",
    border: "1px solid #fecaca",
    borderRadius: "16px",
    padding: "32px 20px",
  },
  errorText: {
    color: "#b91c1c",
    marginBottom: "18px",
  },
  retryButton: {
    padding: "10px 16px",
    border: "none",
    borderRadius: "8px",
    color: "#fff",
    background: "#2563eb",
    cursor: "pointer",
  },
    actions: {
    display: "flex",
    flexWrap: "wrap",
    gap: "10px",
    marginTop: "16px",
  },
  paymentButton: {
  padding: "10px 16px",
  border: "none",
  borderRadius: "8px",
  color: "#fff",
  background: "#2563eb",
  cursor: "pointer",
  fontWeight: 600,
  },
  detailButton: {
    padding: "10px 16px",
    border: "1px solid #2563eb",
    borderRadius: "8px",
    color: "#2563eb",
    background: "#eff6ff",
    cursor: "pointer",
    fontWeight: 600,
  },
  cancelButton: {
    padding: "10px 16px",
    border: "none",
    borderRadius: "8px",
    color: "#fff",
    background: "#dc2626",
    cursor: "pointer",
    fontWeight: 600,
  },
  successText: {
    color: "#15803d",
    background: "#dcfce7",
    padding: "12px 16px",
    borderRadius: "8px",
    marginBottom: "16px",
  },
  modalOverlay: {
    position: "fixed",
    inset: 0,
    zIndex: 1000,
    background: "rgba(15, 23, 42, 0.55)",
    display: "flex",
    justifyContent: "center",
    alignItems: "center",
    padding: "20px",
    overflowY: "auto",
  },
  modal: {
    width: "100%",
    maxWidth: "560px",
    maxHeight: "85vh",
    overflowY: "auto",
    background: "#fff",
    borderRadius: "16px",
    padding: "24px",
    boxShadow: "0 20px 50px rgba(15, 23, 42, 0.2)",
    color: "#334155",
    lineHeight: 1.6,
  },
  modalHeader: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "12px",
    marginBottom: "18px",
  },
  modalTitle: {
    color: "#172554",
    fontSize: "22px",
    margin: 0,
  },
  closeButton: {
    border: "none",
    background: "transparent",
    color: "#64748b",
    fontSize: "28px",
    cursor: "pointer",
  },
  modalAmount: {
    color: "#2563eb",
    fontSize: "20px",
    fontWeight: 700,
    borderTop: "1px solid #e2e8f0",
    paddingTop: "16px",
  },
};
