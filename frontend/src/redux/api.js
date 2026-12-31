import { hrefOf, isPublisherPath, withReturnTo } from "../bulletin/routes.js";
import axios from "axios";
import { logout, loginSuccess } from "./authslice";

let reduxStore;

// 🔌 Inject store ONCE in main.jsx
export const injectStore = (store) => {
  reduxStore = store;
};

const api = axios.create({
  baseURL: `${import.meta.env.VITE_API_URL || ""}/api/v1`,
  withCredentials: true,
});

// =======================
// REQUEST INTERCEPTOR
// =======================
api.interceptors.request.use((config) => {
  const token = reduxStore?.getState()?.auth?.token;

  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  if (!(config.data instanceof FormData)) {
    config.headers["Content-Type"] = "application/json";
  } else {
    delete config.headers["Content-Type"];
  }

  return config;
}, Promise.reject);

let redirectingToSignIn = false;
function returnToSignIn() {
  if (redirectingToSignIn) return;
  const path = window.location.pathname;
  const publisher = isPublisherPath(path);
  const next = withReturnTo(
    publisher ? "/admin/login" : "/login",
    hrefOf(window.location),
    { publisher },
  );
  const target = new URL(next, window.location.origin);
  target.searchParams.set("expired", "1");
  if (
    window.location.pathname + window.location.search !==
    target.pathname + target.search
  ) {
    redirectingToSignIn = true;
    window.location.assign(target.pathname + target.search);
  }
}

// =======================
// RESPONSE INTERCEPTOR
// =======================
api.interceptors.response.use(
  (res) => res,
  async (error) => {
    if (!error.response || !reduxStore) {
      return Promise.reject(error);
    }

    const originalRequest = error.config;
    const endpoint = new URL(originalRequest.url, window.location.origin).pathname.replace(/^\/api\/v1/, "");

    // 🟢 PUBLIC AUTH ROUTES (do NOT auto-logout / redirect)
    const publicAuthRoutes = [
      "/auth/student/login",
      "/auth/professor/login",
      "/auth/admin/login",
      "/auth/admin/mfa/verify",
      "/auth/admin/mfa/recover",
      "/auth/admin/mfa/recover/confirm",
      "/auth/logout",
      "/auth/forgot-password",
      "/auth/reset-password",
    ];

    if (publicAuthRoutes.includes(endpoint)) {
      return Promise.reject(error);
    }

    // Authenticated security mutations require explicit re-entry after expiry.
    // Never replay password/TOTP/recovery-code mutations after refresh.
    const noReplayAdminMutations = [
      "/auth/admin/mfa/enroll",
      "/auth/admin/mfa/enroll/confirm",
      "/auth/admin/mfa/recovery-codes",
      "/auth/admin/change-password",
    ];
    if (noReplayAdminMutations.includes(endpoint)) {
      if (error.response.status === 401 && error.response.data?.code === "SESSION_EXPIRED") {
        reduxStore.dispatch(logout());
        returnToSignIn();
      }
      return Promise.reject(error);
    }

    // 🚫 Don't retry refresh itself
    if (originalRequest.url.includes("/auth/refresh")) {
      reduxStore.dispatch(logout());
      returnToSignIn();
      return Promise.reject(error);
    }

    // 🔁 Try refresh ONCE
    if (error.response.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true;

      try {
        const res = await api.post("/auth/refresh");

        const { accessToken, role, userId } = res.data.data;
        const previous = reduxStore.getState().auth;
        const userIdentifier =
          userId && previous.userId === userId && previous.role === role
            ? previous.userIdentifier
            : null;

        reduxStore.dispatch(
          loginSuccess({
            token: accessToken,
            role,
            userIdentifier,
            userId,
          }),
        );

        originalRequest.headers.Authorization = `Bearer ${accessToken}`;
        return api(originalRequest);
      } catch {
        reduxStore.dispatch(logout());
        returnToSignIn();
        return Promise.reject(error);
      }
    }

    return Promise.reject(error);
  },
);

export default api;
