import { Routes, Route, Navigate } from "react-router-dom";
import { useSelector } from "react-redux";
import Login from "./pages/login";
import AdminLogin from "./pages/AdminLogin";
import ForgotPassword from "./pages/ForgotPassword";
import NoticeBoard from "./pages/NoticeBoard";
import PostNotice from "./pages/PostNotice";
import Unauthorized from "./pages/Unauthorized";
import AdminChangePassword from "./pages/AdminChangePassword";
import UpdateNotice from "./pages/UpdateNotice";

export default function App() {
  const { role, isAuthenticated } = useSelector((state) => state.auth);
  const admin = (page) =>
    isAuthenticated && role === "ADMIN" ? (
      page
    ) : (
      <Navigate to="/unauthorized" replace />
    );
  const board = <Navigate to="/noticeboard" replace />;
  return (
    <Routes>
      <Route path="/" element={board} />
      <Route path="/home/*" element={board} />
      <Route path="/noticeboard" element={<NoticeBoard />} />
      <Route
        path="/login"
        element={isAuthenticated && role !== "GUEST" ? board : <Login />}
      />
      <Route path="/admin/login" element={<AdminLogin />} />
      <Route path="/forgot-password" element={<ForgotPassword />} />
      <Route path="/post-notice" element={admin(<PostNotice />)} />
      <Route path="/noticeboard/edit/:id" element={admin(<UpdateNotice />)} />
      <Route
        path="/admin/change-password"
        element={admin(<AdminChangePassword />)}
      />
      <Route path="/unauthorized" element={<Unauthorized />} />
      <Route path="*" element={board} />
    </Routes>
  );
}
