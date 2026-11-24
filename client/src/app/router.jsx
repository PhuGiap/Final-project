
import { createBrowserRouter } from "react-router-dom";
import App from "./app.jsx";
import ProtectedRoute from "./ProtectedRoute.jsx";

import HomePage from "../pages/HomePage.jsx";
import LoginPage from "../pages/LoginPage.jsx";
import RegisterPage from "../pages/RegisterPage.jsx";
import ProfilePage from "../pages/ProfilePage.jsx";
import EditProfilePage from "../pages/EditProfilePage.jsx";
import TripsPage from "../pages/TripsPage.jsx";
import SeatsPage from "../pages/SeatsPage.jsx";
import MyBookingsPage from "../pages/MyBookingsPage.jsx";
import PaymentResultPage from "../pages/PaymentResultPage.jsx";

export const router = createBrowserRouter([
  {
    path: "/",
    element: <App />,
    children: [
      {
        index: true,
        element: <HomePage />,
      },
      {
        path: "login",
        element: <LoginPage />,
      },
      {
        path: "register",
        element: <RegisterPage />,
      },
      {
        element: <ProtectedRoute />,
        children: [
          {
            path: "profile",
            element: <ProfilePage />,
          },
          {
            path: "profile/edit",
            element: <EditProfilePage />,
          },
          {
            path: "my-bookings",
            element: <MyBookingsPage />,
          },
          {
            path: "payment/result",
            element: <PaymentResultPage />,
          },
          {
            path: "trips",
            element: <TripsPage />,
          },
          {
            path: "trips/:id/seats",
            element: <SeatsPage />,
          },
        ],
      },
    ],
  },
]);
