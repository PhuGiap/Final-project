import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { CheckCircle2, Clock, XCircle, LoaderCircle } from "lucide-react";
import { getPaymentStatus } from "../features/paymentService.js";
import { useAuth } from "../app/AuthContext.jsx";

const formatPrice = (value) =>
  `${Number(value || 0).toLocaleString("vi-VN")}đ`;

export default function PaymentResultPage() {
  const [searchParams] = useSearchParams();
  const { token } = useAuth();

  const txnRef = searchParams.get("txnRef");

  const [payment, setPayment] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");

  
useEffect(() => {
  let isActive = true;
  let timeoutId = null;
  let attempts = 0;

  const MAX_ATTEMPTS = 15;
  const POLL_INTERVAL = 2000;

  const checkPayment = async () => {
    if (!token || !txnRef) {
      setError("Không tìm thấy thông tin giao dịch.");
      setIsLoading(false);
      return;
    }

    attempts += 1;

    try {
      const result = await getPaymentStatus(token, txnRef);

      if (!isActive) return;

      setPayment(result);
      setIsLoading(false);
      setError("");

      const isTerminal =
        result.paymentStatus === "SUCCESS" ||
        result.paymentStatus === "FAILED" ||
        result.booking?.status === "EXPIRED" ||
        result.booking?.status === "CANCELLED";

      if (isTerminal) {
        return;
      }

      if (attempts < MAX_ATTEMPTS) {
        timeoutId = setTimeout(checkPayment, POLL_INTERVAL);
      }
    } catch (err) {
      if (!isActive) return;

      if (attempts < MAX_ATTEMPTS) {
        timeoutId = setTimeout(checkPayment, POLL_INTERVAL);
      } else {
        setError(
          err.message || "Không thể kiểm tra trạng thái thanh toán."
        );
        setIsLoading(false);
      }
    }
  };

  checkPayment();

  return () => {
    isActive = false;

    if (timeoutId) {
      clearTimeout(timeoutId);
    }
  };
}, [token, txnRef]);


  if (isLoading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
        <div className="text-center">
          <LoaderCircle className="mx-auto animate-spin text-blue-600" size={40} />
          <p className="mt-4 font-medium text-slate-600">
            Đang kiểm tra kết quả thanh toán...
          </p>
        </div>
      </main>
    );
  }

  const isSuccess =
    payment?.paymentStatus === "SUCCESS" &&
    payment?.booking?.status === "CONFIRMED";

  const isFailed =
    payment?.paymentStatus === "FAILED" ||
    payment?.booking?.status === "EXPIRED" ||
    payment?.booking?.status === "CANCELLED";

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-10">
      <section className="w-full max-w-lg rounded-3xl border border-slate-100 bg-white p-8 text-center shadow-sm">
        {error ? (
          <>
            <XCircle className="mx-auto text-red-500" size={56} />
            <h1 className="mt-5 text-2xl font-extrabold text-slate-900">
              Không thể kiểm tra giao dịch
            </h1>
            <p className="mt-3 text-sm text-slate-600">{error}</p>
          </>
        ) : isSuccess ? (
          <>
            <CheckCircle2 className="mx-auto text-emerald-500" size={56} />
            <h1 className="mt-5 text-2xl font-extrabold text-slate-900">
              Thanh toán thành công!
            </h1>
            <p className="mt-3 text-sm text-slate-600">
              Vé của bạn đã được xác nhận.
            </p>
          </>
        ) : isFailed ? (
          <>
            <XCircle className="mx-auto text-red-500" size={56} />
            <h1 className="mt-5 text-2xl font-extrabold text-slate-900">
              Thanh toán không thành công
            </h1>
            <p className="mt-3 text-sm text-slate-600">
              Giao dịch không hoàn tất. Vui lòng kiểm tra lại đơn đặt vé.
            </p>
          </>
        ) : (
          <>
            <Clock className="mx-auto text-amber-500" size={56} />
            <h1 className="mt-5 text-2xl font-extrabold text-slate-900">
              Giao dịch đang được xử lý
            </h1>
            <p className="mt-3 text-sm text-slate-600">
              Hệ thống chưa ghi nhận kết quả cuối cùng. Vui lòng kiểm tra lại sau.
            </p>
          </>
        )}

        {payment && (
          <div className="mt-6 space-y-3 rounded-2xl bg-slate-50 p-4 text-left text-sm">
            <div className="flex justify-between gap-3">
              <span className="text-slate-500">Mã giao dịch</span>
              <span className="break-all text-right font-semibold text-slate-800">
                {payment.txnRef}
              </span>
            </div>

            <div className="flex justify-between">
              <span className="text-slate-500">Số tiền</span>
              <span className="font-bold text-slate-800">
                {formatPrice(payment.amount)}
              </span>
            </div>

            <div className="flex justify-between">
              <span className="text-slate-500">Trạng thái thanh toán</span>
              <span className="font-semibold text-slate-800">
                {payment.paymentStatus}
              </span>
            </div>

            {payment.booking?.bookingCode && (
              <div className="flex justify-between gap-3">
                <span className="text-slate-500">Mã đặt vé</span>
                <span className="font-semibold text-slate-800">
                  {payment.booking.bookingCode}
                </span>
              </div>
            )}
          </div>
        )}

        <Link
          to="/my-bookings"
          className="mt-7 block w-full rounded-xl bg-blue-600 px-5 py-3 font-bold text-white transition hover:bg-blue-700"
        >
          Xem vé của tôi
        </Link>

        <Link
          to="/"
          className="mt-3 block text-sm font-semibold text-blue-600 hover:text-blue-800"
        >
          Về trang chủ
        </Link>
      </section>
    </main>
  );
}