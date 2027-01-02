import { createSlice } from "@reduxjs/toolkit";

const savedAuth = (() => {
  try {
    return JSON.parse(localStorage.getItem("auth"));
  } catch {
    return null;
  }
})();

// Shared by ordinary Redux logout and the interceptor's hard redirect.
export const clearStoredAuth = () => {
  try { localStorage.removeItem("auth"); } catch { /* Storage may be unavailable. */ }
};

const initialState = {
  isAuthenticated: !!savedAuth,
  token: savedAuth?.token || null,
  userId:savedAuth?.userId || null,
  role: savedAuth?.role || null,
  userIdentifier: savedAuth?.userIdentifier || null,
};

const authSlice = createSlice({
  name: "auth",
  initialState,
  reducers: {
    loginSuccess: (state, action) => {
      state.isAuthenticated = true;
      state.token = action.payload.token;
      state.role = action.payload.role;
      state.userId=action.payload.userId || null;
      state.userIdentifier = action.payload.userIdentifier || null;

      localStorage.setItem("auth", JSON.stringify(action.payload));
    },

    logout: (state) => {
      state.isAuthenticated = false;
      state.token = null;
      state.role = null;
      state.userId = null;
      state.userIdentifier = null;

      clearStoredAuth();
    },
  },
});

export const { loginSuccess, logout } = authSlice.actions;
export default authSlice.reducer;
