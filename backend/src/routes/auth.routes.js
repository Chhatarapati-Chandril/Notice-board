import { Router } from "express";
import rateLimit from "express-rate-limit";
import { requireAuth } from "../middlewares/auth.middleware.js";
import { requireRole } from "../middlewares/role.middleware.js";
import {
  loginLimit,
  adminLoginLimit,
  changeAdminPasswordLimit,
  changePasswordLimit,
  forgotPasswordLimit,
} from "../middlewares/rateLimit.middleware.js";
import {
  studentLogin,
  professorLogin,
  logout,
  forgotPassword,
  resetPassword,
  verifyOtp,
  refreshAccessToken,
} from "../controllers/auth.controller.js";
import {
  adminLogin,
  changeAdminPassword,
  adminMfaVerify, getAdminMfaStatus, beginAdminMfaEnrollment, finishAdminMfaEnrollment,
  beginAdminMfaReplacement, finishAdminMfaReplacement, regenerateRecoveryCodes,
} from "../controllers/adminAuth.controller.js";
import { ROLES } from "../constants.js";

const router = Router();

// ADMIN
router.route("/admin/login").post(adminLoginLimit, adminLogin);
const mfaLimit = rateLimit({ windowMs: 15 * 60 * 1000, limit: 30, standardHeaders: "draft-8", legacyHeaders: false });
const adminOnly = [requireAuth, requireRole(ROLES.ADMIN)];
router.post("/admin/mfa/verify", mfaLimit, adminMfaVerify);
router.get("/admin/mfa/status", ...adminOnly, getAdminMfaStatus);
router.post("/admin/mfa/enroll", ...adminOnly, mfaLimit, beginAdminMfaEnrollment);
router.post("/admin/mfa/enroll/confirm", ...adminOnly, mfaLimit, finishAdminMfaEnrollment);
router.post("/admin/mfa/recovery-codes", ...adminOnly, mfaLimit, regenerateRecoveryCodes);
router.post("/admin/mfa/recover", mfaLimit, beginAdminMfaReplacement);
router.post("/admin/mfa/recover/confirm", mfaLimit, finishAdminMfaReplacement);

router
  .route("/admin/change-password")
  .patch(
    requireAuth,
    requireRole(ROLES.ADMIN),
    changeAdminPasswordLimit,
    changeAdminPassword,
  );

// LOGIN
router.route("/student/login").post(loginLimit, studentLogin);
router.route("/professor/login").post(loginLimit, professorLogin);

// PASSWORD RESET
router.route("/forgot-password").post(forgotPasswordLimit, forgotPassword);
router.route("/verify-otp").post(changePasswordLimit, verifyOtp);
router.route("/reset-password").patch(changePasswordLimit, resetPassword);

// TOKEN
router.route("/refresh").post(refreshAccessToken);

// LOGOUT
router.route("/logout").post(requireAuth, logout);

export default router;
