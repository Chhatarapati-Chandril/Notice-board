import express from "express";
import { helmetMiddleware } from "./middlewares/security/hemet.middleware.js";
import { corsMiddleware } from "./middlewares/security/cors.middleware.js";
import { globalRateLimiter } from "./middlewares/security/globalRateLimit.middleware.js";
import { hppProtection } from "./middlewares/security/hpp.middleware.js";
import { enforceContentType } from "./middlewares/security/contentType.middleware.js";
import { errorMiddleware } from "./middlewares/error.middleware.js";
import { methodGuard } from "./middlewares/security/method.middleware.js";
import { queryLimitGuard } from "./middlewares/security/queryLimit.middleware.js";
import { noCache } from "./middlewares/security/cacheControl.middleware.js";
import { safeRedirectGuard } from "./middlewares/security/redirect.middleware.js";
import { JSON_LIMIT } from "./constants.js";
import cookieParser from "cookie-parser";
import { runAdminMfaRetentionIfDue } from "./services/adminMfaRetentionRuntime.js";

const app = express();

// hide fingerprint
app.disable("x-powered-by");

// trust proxy
app.set("trust proxy", 1);

// core http security
app.use(helmetMiddleware);
app.use(corsMiddleware);

// parsing
app.use(cookieParser());
app.use(express.json({ limit: JSON_LIMIT }));
app.use(express.urlencoded({ extended: true, limit: JSON_LIMIT }));

// request sanity checks
app.use(methodGuard);
app.use(queryLimitGuard);
app.use(hppProtection);
app.use(enforceContentType);

// abuse prevention
app.use(globalRateLimiter);

// response safety
app.use(noCache);
app.use(safeRedirectGuard);

// Process-only liveness: do not wake the database for routine uptime probes.
app.get("/health", (_req, res) => res.status(200).json({ status: "ok" }));
// A completed ordinary bulletin read is another legitimate wake/catch-up
// opportunity. Process-only health probes and failed requests are excluded;
// the shared runner deduplicates and backs off, and never holds the response.
app.use("/api/v1/noticeboard", (req, res, next) => {
  if (process.env.NODE_ENV !== "test" && req.method === "GET") {
    res.once("finish", () => {
      if (res.statusCode >= 200 && res.statusCode < 300)
        void runAdminMfaRetentionIfDue();
    });
  }
  next();
});


// routes import
import authRoutes from "./routes/auth.routes.js";
import noticeRoutes from "./routes/noticeBoardNotice.routes.js";
import categoryRoutes from "./routes/category.routes.js";

app.use("/api/v1/noticeboard/notices", noticeRoutes);
app.use("/api/v1/noticeboard/categories", categoryRoutes);
app.use("/api/v1/auth", authRoutes);

app.use(errorMiddleware);

export default app;
