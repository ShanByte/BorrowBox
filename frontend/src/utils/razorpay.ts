const RAZORPAY_CHECKOUT_URL = "https://checkout.razorpay.com/v1/checkout.js";

type RazorpaySuccessPayload = {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
};

type RazorpayFailurePayload = {
  error?: {
    description?: string;
    reason?: string;
  };
};

type RazorpayOptions = {
  key: string;
  amount: number;
  currency: string;
  name: string;
  description: string;
  order_id: string;
  prefill?: {
    name?: string;
    email?: string;
  };
  theme?: {
    color?: string;
  };
  handler: (payload: RazorpaySuccessPayload) => void;
  modal?: {
    ondismiss?: () => void;
  };
};

type RazorpayInstance = {
  on: (event: "payment.failed", callback: (payload: RazorpayFailurePayload) => void) => void;
  open: () => void;
};

type RazorpayConstructor = new (options: RazorpayOptions) => RazorpayInstance;

declare global {
  interface Window {
    Razorpay?: RazorpayConstructor;
  }
}

let razorpayScriptPromise: Promise<void> | null = null;

export class RazorpayCheckoutDismissedError extends Error {
  constructor() {
    super("Checkout was dismissed before payment completed.");
    this.name = "RazorpayCheckoutDismissedError";
  }
}

export async function loadRazorpayCheckoutScript(): Promise<void> {
  if (typeof window === "undefined" || typeof document === "undefined") {
    throw new Error("Razorpay checkout is only available in the browser.");
  }

  if (window.Razorpay) {
    return;
  }

  if (!razorpayScriptPromise) {
    razorpayScriptPromise = new Promise<void>((resolve, reject) => {
      const existingScript = document.querySelector<HTMLScriptElement>(
        `script[src="${RAZORPAY_CHECKOUT_URL}"]`
      );

      if (existingScript) {
        existingScript.addEventListener("load", () => resolve(), { once: true });
        existingScript.addEventListener(
          "error",
          () => {
            razorpayScriptPromise = null;
            reject(new Error("Could not load Razorpay checkout."));
          },
          { once: true }
        );
        return;
      }

      const script = document.createElement("script");
      script.src = RAZORPAY_CHECKOUT_URL;
      script.async = true;
      script.onload = () => resolve();
      script.onerror = () => {
        razorpayScriptPromise = null;
        reject(new Error("Could not load Razorpay checkout."));
      };
      document.body.appendChild(script);
    });
  }

  await razorpayScriptPromise;

  if (!window.Razorpay) {
    razorpayScriptPromise = null;
    throw new Error("Razorpay checkout did not initialize correctly.");
  }
}

export async function openRazorpayCheckout({
  keyId,
  amountPaise,
  currency,
  razorpayOrderId,
  name,
  description,
  prefill
}: {
  keyId: string;
  amountPaise: number;
  currency: string;
  razorpayOrderId: string;
  name: string;
  description: string;
  prefill?: {
    name?: string;
    email?: string;
  };
}): Promise<{
  razorpayOrderId: string;
  razorpayPaymentId: string;
  razorpaySignature: string;
}> {
  await loadRazorpayCheckoutScript();

  if (!window.Razorpay) {
    throw new Error("Razorpay checkout is unavailable.");
  }

  const RazorpayCheckout = window.Razorpay;

  return new Promise((resolve, reject) => {
    let settled = false;

    const settle = (callback: () => void) => {
      if (settled) {
        return;
      }

      settled = true;
      callback();
    };

    const checkout = new RazorpayCheckout({
      key: keyId,
      amount: amountPaise,
      currency,
      name,
      description,
      order_id: razorpayOrderId,
      prefill,
      theme: {
        color: "#2563eb"
      },
      handler: (payload) =>
        settle(() =>
          resolve({
            razorpayOrderId: payload.razorpay_order_id,
            razorpayPaymentId: payload.razorpay_payment_id,
            razorpaySignature: payload.razorpay_signature
          })
        ),
      modal: {
        ondismiss: () => settle(() => reject(new RazorpayCheckoutDismissedError()))
      }
    });

    checkout.on("payment.failed", (payload) =>
      settle(() =>
        reject(
          new Error(
            payload.error?.description ?? payload.error?.reason ?? "Payment could not be completed."
          )
        )
      )
    );

    checkout.open();
  });
}
