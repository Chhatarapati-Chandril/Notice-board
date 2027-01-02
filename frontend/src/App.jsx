import { useEffect } from "react";
import {
  Routes,
  Route,
  Navigate,
  useLocation,
  useParams,
} from "react-router-dom";
import { useSelector } from "react-redux";
import Login from "./pages/login";
import AdminLogin from "./pages/AdminLogin";
import ForgotPassword from "./pages/ForgotPassword";
import NoticeBoard from "./pages/NoticeBoard";
import CampusHome from "./pages/CampusHome";
import PostNotice from "./pages/PostNotice";
import Unauthorized from "./pages/Unauthorized";
import AdminChangePassword from "./pages/AdminChangePassword";
import AdminMfaSettings from "./pages/AdminMfaSettings";
import UpdateNotice from "./pages/UpdateNotice";
import NotFound from "./pages/NotFound";
import {
  HOME_PATH,
  BOARD_PATH,
  EDIT_PATH,
  PUBLISH_PATH,
  boardRoute,
  canonicalCollection,
  hrefOf,
  pageTitle,
  returnFromSearch,
  validNoticeId,
  withReturnTo,
} from "./bulletin/routes";

function HomeRoute() {
  const location = useLocation();
  const legacy = canonicalCollection(location.pathname, location.search);
  if (legacy) return <Navigate to={legacy} replace />;
  if (location.pathname !== HOME_PATH)
    return <Navigate to={HOME_PATH + location.search} replace />;
  return <CampusHome />;
}
function BoardRoute() {
  const location = useLocation();
  const canonical = canonicalCollection(location.pathname, location.search);
  if (canonical && hrefOf(canonical) !== hrefOf(location))
    return <Navigate to={canonical} replace />;
  return boardRoute(location.pathname) ? <NoticeBoard /> : <NotFound />;
}
function AdminOnly({ children }) {
  const { role, isAuthenticated } = useSelector((s) => s.auth);
  const location = useLocation();
  return isAuthenticated && role === "ADMIN" ? (
    children
  ) : (
    <Navigate
      to={withReturnTo("/unauthorized", hrefOf(location), { publisher: true })}
      replace
    />
  );
}
function LegacyEdit() {
  const { id } = useParams();
  const location = useLocation();
  return validNoticeId(id) === null ? (
    <NotFound notice />
  ) : (
    <Navigate to={EDIT_PATH(id) + location.search} replace />
  );
}
function EditRoute() {
  const { id } = useParams();
  return validNoticeId(id) === null ? (
    <NotFound notice />
  ) : (
    <AdminOnly>
      <UpdateNotice />
    </AdminOnly>
  );
}
function LoginRoute({ publisher = false }) {
  const { role, isAuthenticated } = useSelector((s) => s.auth);
  const { search } = useLocation();
  if (
    isAuthenticated &&
    (publisher ? role === "ADMIN" : role && role !== "GUEST")
  )
    return (
      <Navigate
        to={returnFromSearch(search, { publisher: role === "ADMIN" })}
        replace
      />
    );
  return publisher ? <AdminLogin /> : <Login />;
}
function RouteTitle() {
  const { pathname } = useLocation();
  useEffect(() => {
    document.title = `${pageTitle(pathname)} | IIIT Sonepat`;
  }, [pathname]);
  return null;
}
export default function App() {
  return (
    <>
      <RouteTitle />
      <Routes>
        <Route path={HOME_PATH} element={<HomeRoute />} />
        <Route path="/home" element={<HomeRoute />} />
        <Route path="/home/noticeboard" element={<BoardRoute />} />
        <Route path={`${BOARD_PATH}/*`} element={<BoardRoute />} />
        <Route path="/login" element={<LoginRoute />} />
        <Route path="/admin/login" element={<LoginRoute publisher />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route
          path="/post-notice"
          element={<Navigate to={PUBLISH_PATH} replace />}
        />
        <Route
          path={PUBLISH_PATH}
          element={
            <AdminOnly>
              <PostNotice />
            </AdminOnly>
          }
        />
        <Route path="/noticeboard/edit/:id" element={<LegacyEdit />} />
        <Route path="/noticeboard/notices/:id/edit" element={<EditRoute />} />
        <Route
          path="/admin/change-password"
          element={
            <AdminOnly>
              <AdminChangePassword />
            </AdminOnly>
          }
        />
        <Route path="/admin/security" element={<AdminMfaSettings />} />
        <Route path="/unauthorized" element={<Unauthorized />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </>
  );
}
