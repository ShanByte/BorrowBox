import { existsSync } from "fs";
import cors from "cors";
import express from "express";
import cookieParser from "cookie-parser";
import rateLimit from "express-rate-limit";
import morgan from "morgan";
import path from "path";

import { webhookHandler } from "./controllers/payment.controller";
import { globalLimiter } from "./middleware/rateLimit";
import { sanitizeInput } from "./middleware/sanitize";
import { securityMiddleware } from "./middleware/security";
import healthRoutes, { pingHandler } from "./routes/health.routes";
import routes from "./routes";
import { getFrontendUrls } from "./utils/frontend-url";
import { attachRequestId, winstonStream } from "./utils/logger";
import { handleControllerError, ServiceError } from "./utils/service-error";

const app = express();
const allowedOrigins = (process.env.FRONTEND_URL ?? "")
  .split(",")
  .map((value) => value.trim().replace(/\/+$/, ""))
  .filter((value) => value.length > 0);
const allowedFrontendOrigins = allowedOrigins.length > 0 ? allowedOrigins : getFrontendUrls();
const frontendDistPath = path.resolve(__dirname, "../../frontend/dist");
const uploadsPath = path.resolve(__dirname, "../uploads");
const frontendIndexPath = path.join(frontendDistPath, "index.html");
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  message: { error: "Too many requests, please try again later." }
});

function setFrontendAssetCacheHeaders(res: express.Response, filePath: string) {
  const segments = path.normalize(filePath).split(path.sep);
  const fileName = segments[segments.length - 1];

  if (fileName === "index.html") {
    res.setHeader("Cache-Control", "no-store");
    return;
  }

  if (segments.includes("assets")) {
    res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
    return;
  }

  res.setHeader("Cache-Control", "public, max-age=3600");
}

app.disable("x-powered-by");

app.use(attachRequestId);
app.use(
  morgan(
    (_tokens, req, res) =>
      JSON.stringify({
        message: "HTTP request",
        requestId: req.requestId ?? null,
        method: req.method,
        url: req.originalUrl,
        status: res.statusCode,
        ip: req.ip,
        userAgent: req.get("user-agent") ?? null
      }),
    {
      stream: winstonStream
    }
  )
);
app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin) {
        callback(null, true);
        return;
      }

      const normalizedOrigin = origin.replace(/\/+$/, "");

      if (allowedFrontendOrigins.some((allowedOrigin) => normalizedOrigin === allowedOrigin)) {
        callback(null, true);
        return;
      }

      callback(new ServiceError(403, "Not allowed by CORS"));
    },
    credentials: true
  })
);
app.use(cookieParser());
app.use(securityMiddleware());
app.get("/ping", pingHandler);
app.use("/health", healthRoutes);
app.post(
  "/api/payments/webhook",
  express.raw({ type: "application/json" }),
  webhookHandler
);
app.use(express.json({ limit: "10mb" }));
app.use(sanitizeInput);
app.use("/api/auth", authLimiter);
app.use(globalLimiter);
app.use("/api", routes);
app.use("/uploads", express.static(uploadsPath));

if (existsSync(frontendDistPath)) {
  app.use(
    express.static(frontendDistPath, {
      index: false,
      setHeaders: setFrontendAssetCacheHeaders
    })
  );
  app.use((req, res, next) => {
    if (!["GET", "HEAD"].includes(req.method)) {
      next();
      return;
    }

    if (
      req.path.startsWith("/api") ||
      req.path.startsWith("/health") ||
      req.path.startsWith("/socket.io") ||
      path.extname(req.path).length > 0
    ) {
      next();
      return;
    }

    res.setHeader("Cache-Control", "no-store");
    res.sendFile(frontendIndexPath);
  });
}

app.use((_req, res) => {
  res.status(404).json({ message: "Not Found" });
});

app.use((_err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  handleControllerError(res, _err);
});

export default app;
