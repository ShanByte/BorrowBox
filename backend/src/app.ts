import cors from "cors";
import express from "express";
import cookieParser from "cookie-parser";
import morgan from "morgan";

import { webhookHandler } from "./controllers/payment.controller";
import { globalLimiter } from "./middleware/rateLimit";
import { sanitizeInput } from "./middleware/sanitize";
import { securityMiddleware } from "./middleware/security";
import healthRoutes from "./routes/health.routes";
import routes from "./routes";
import { attachRequestId, winstonStream } from "./utils/logger";
import { handleControllerError } from "./utils/service-error";

const app = express();
const allowedFrontendOrigins = (process.env.FRONTEND_URL || "http://localhost:5173")
  .split(",")
  .map((value) => value.trim().replace(/\/+$/, ""))
  .filter((value) => value.length > 0);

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
      callback(null, allowedFrontendOrigins.includes(normalizedOrigin));
    },
    credentials: true
  })
);
app.use(cookieParser());
app.use(securityMiddleware());
app.use("/health", healthRoutes);
app.post(
  "/api/payments/webhook",
  express.raw({ type: "application/json" }),
  webhookHandler
);
app.use(express.json({ limit: "10mb" }));
app.use(sanitizeInput);
app.use(globalLimiter);
app.use("/api", routes);

app.use((_req, res) => {
  res.status(404).json({ message: "Not Found" });
});

app.use((_err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  handleControllerError(res, _err);
});

export default app;
