import cookieParser from "cookie-parser";
import express from "express";
import request from "supertest";

import { sanitizeInput } from "../src/middleware/sanitize";
import { securityMiddleware } from "../src/middleware/security";

describe("security middleware", () => {
  it("issues a CSRF cookie on GET and validates it on POST", async () => {
    const app = express();

    app.use(cookieParser());
    app.use(securityMiddleware());
    app.use(express.json());
    app.use(sanitizeInput);

    app.get("/form", (_req, res) => {
      res.status(200).json({ status: "ok" });
    });

    app.post("/submit", (req, res) => {
      res.status(200).json(req.body);
    });

    const getResponse = await request(app).get("/form");
    const setCookies = getResponse.headers["set-cookie"] as unknown as string[] | undefined;
    const csrfCookie = setCookies?.find((value) =>
      value.startsWith("csrfToken=")
    );

    expect(csrfCookie).toBeDefined();

    const csrfToken = csrfCookie!.split(";")[0].split("=")[1];

    const postResponse = await request(app)
      .post("/submit")
      .set("Cookie", csrfCookie!)
      .set("X-CSRF-Token", csrfToken)
      .send({
        title: "  <b>Power Drill</b>  ",
        note: "  <script>alert('x')</script>Available  "
      });

    expect(postResponse.status).toBe(200);
    expect(postResponse.body.title).toBe("Power Drill");
    expect(postResponse.body.note).toBe("Available");
  });

  it("skips CSRF verification for the Razorpay webhook route", async () => {
    const app = express();

    app.use(cookieParser());
    app.use(securityMiddleware());
    app.post(
      "/api/payments/webhook",
      express.raw({ type: "application/json" }),
      (_req, res) => {
        res.status(200).json({ status: "ok" });
      }
    );

    const response = await request(app)
      .post("/api/payments/webhook")
      .set("Content-Type", "application/json")
      .send(JSON.stringify({ event: "payment.captured" }));

    expect(response.status).toBe(200);
    expect(response.body.status).toBe("ok");
  });

  it("rejects invalid CSRF tokens for mutating requests", async () => {
    const app = express();

    app.use(cookieParser());
    app.use(securityMiddleware());
    app.get("/resource-preview", (_req, res) => {
      res.status(200).json({ status: "ok" });
    });
    app.use(express.json());
    app.delete("/resource", (_req, res) => {
      res.status(200).json({ status: "deleted" });
    });

    const getResponse = await request(app).get("/resource-preview");
    const setCookies = getResponse.headers["set-cookie"] as unknown as string[] | undefined;
    const csrfCookie = setCookies?.find((value) =>
      value.startsWith("csrfToken=")
    );

    const response = await request(app)
      .delete("/resource")
      .set("Cookie", csrfCookie!)
      .set("X-CSRF-Token", "invalid-token");

    expect(response.status).toBe(403);
    expect(response.body.message).toBe("Invalid CSRF token");
  });

  it("sets CSP and security headers", async () => {
    const app = express();

    app.use(cookieParser());
    app.use(securityMiddleware());
    app.get("/headers", (_req, res) => {
      res.status(200).json({ status: "ok" });
    });

    const response = await request(app).get("/headers");

    expect(response.headers["content-security-policy"]).toContain("default-src 'self'");
    expect(response.headers["content-security-policy"]).toContain(
      "connect-src 'self' https://api.razorpay.com https://checkout.razorpay.com ws: wss:"
    );
    expect(response.headers["content-security-policy"]).toContain(
      "script-src 'self' https://checkout.razorpay.com"
    );
    expect(response.headers["content-security-policy"]).toContain(
      "frame-src 'self' https://api.razorpay.com https://checkout.razorpay.com"
    );
    expect(response.headers["content-security-policy"]).toContain("https://*.tile.openstreetmap.org");
    expect(response.headers["content-security-policy"]).toContain(
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com"
    );
    expect(response.headers["content-security-policy"]).toContain(
      "font-src 'self' https://fonts.gstatic.com data:"
    );
    expect(response.headers["x-content-type-options"]).toBe("nosniff");
    expect(response.headers["x-frame-options"]).toBe("DENY");
    expect(response.headers["referrer-policy"]).toBe("no-referrer");
  });

  it("sets HSTS in production mode", async () => {
    const previousNodeEnv = process.env.NODE_ENV;
    process.env.NODE_ENV = "production";

    const app = express();
    app.use(cookieParser());
    app.use(securityMiddleware());
    app.get("/secure", (_req, res) => {
      res.status(200).json({ status: "ok" });
    });

    const response = await request(app).get("/secure");

    expect(response.headers["strict-transport-security"]).toContain("max-age=31536000");
    expect(response.headers["strict-transport-security"]).toContain("includeSubDomains");

    process.env.NODE_ENV = previousNodeEnv;
  });
});
