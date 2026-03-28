import { attachRequestId, logError, logger, scrubSensitive, winstonStream } from "../src/utils/logger";

describe("scrubSensitive", () => {
  it("redacts sensitive fields recursively", () => {
    const result = scrubSensitive({
      email: "admin@borrowbox.app",
      password: "secret",
      nested: {
        token: "abc",
        refreshToken: "def",
        otp: "123456",
        cardNumber: "4111111111111111"
      }
    });

    expect(result).toEqual({
      email: "admin@borrowbox.app",
      password: "[REDACTED]",
      nested: {
        token: "[REDACTED]",
        refreshToken: "[REDACTED]",
        otp: "[REDACTED]",
        cardNumber: "[REDACTED]"
      }
    });
  });

  it("attaches a request id and exposes it on the response", () => {
    const next = jest.fn();
    const req = {
      get: jest.fn().mockReturnValue(undefined)
    } as any;
    const res = {
      locals: {},
      setHeader: jest.fn()
    } as any;

    attachRequestId(req, res, next);

    expect(typeof req.requestId).toBe("string");
    expect(res.locals.requestId).toBe(req.requestId);
    expect(res.setHeader).toHaveBeenCalledWith("X-Request-Id", req.requestId);
    expect(next).toHaveBeenCalled();
  });

  it("forwards JSON and plain-text messages through the winston stream", () => {
    const httpSpy = jest.spyOn(logger, "http").mockImplementation(() => logger);

    winstonStream.write(
      JSON.stringify({
        message: "HTTP request",
        requestId: "req-1",
        status: 200
      })
    );
    winstonStream.write("plain request log");

    expect(httpSpy).toHaveBeenCalledTimes(2);
    expect(httpSpy).toHaveBeenNthCalledWith(
      1,
      "HTTP request",
      expect.objectContaining({
        requestId: "req-1",
        status: 200
      })
    );
    expect(httpSpy).toHaveBeenNthCalledWith(
      2,
      "HTTP request",
      expect.objectContaining({
        message: "plain request log"
      })
    );

    httpSpy.mockRestore();
  });

  it("logs structured errors without throwing", () => {
    const errorSpy = jest.spyOn(logger, "error").mockImplementation(() => logger);

    logError("Unexpected failure", new Error("boom"), {
      requestId: "req-2",
      token: "secret-token"
    });

    expect(errorSpy).toHaveBeenCalledWith(
      "Unexpected failure",
      expect.objectContaining({
        requestId: "req-2",
        token: "secret-token",
        error: expect.objectContaining({
          message: "boom"
        })
      })
    );

    errorSpy.mockRestore();
  });
});
