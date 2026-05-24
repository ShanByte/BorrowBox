import nodemailer from "nodemailer";

type PasswordResetEmailInput = {
  email: string;
  resetLink: string;
};

type RegistrationVerificationEmailInput = {
  email: string;
  name: string;
  otp: string;
  phone: string;
  verificationUrl: string;
};

type OtpEmailPurpose = "VERIFY_PHONE" | "RESET_PASSWORD" | "LOGIN";

type OtpEmailInput = {
  email: string;
  name?: string;
  otp: string;
  purpose: OtpEmailPurpose;
  phone?: string;
  actionUrl?: string;
};

let transporter: nodemailer.Transporter | null = null;
const MAIL_DELIVERY_TIMEOUT_MS = 10000;

const HTML_ESCAPE_MAP: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;"
};

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (char) => HTML_ESCAPE_MAP[char] || char);
}

function isPlaceholder(value: string | undefined): boolean {
  return !value || value === "REPLACE_ME";
}

function isTruthy(value: string | undefined): boolean {
  if (!value) {
    return false;
  }

  return ["1", "true", "yes", "on"].includes(value.trim().toLowerCase());
}

function getConfiguredSmtpHost(): string | null {
  const smtpHost = process.env.SMTP_HOST;

  if (isPlaceholder(smtpHost)) {
    return null;
  }

  return smtpHost as string;
}

function getConfiguredResendApiKey(): string | null {
  const resendApiKey = process.env.RESEND_API_KEY;

  if (isPlaceholder(resendApiKey)) {
    return null;
  }

  return resendApiKey as string;
}

function getConfiguredSmtpPort(): number | null {
  const smtpPort = Number(process.env.SMTP_PORT ?? 587);

  if (!Number.isFinite(smtpPort) || smtpPort <= 0) {
    return null;
  }

  return smtpPort;
}

function getFromAddress(): string | null {
  const senderCandidates = [
    process.env.RESEND_FROM_EMAIL,
    process.env.SES_FROM_EMAIL,
    process.env.SMTP_FROM,
    process.env.SMTP_USER
  ];

  const sender = senderCandidates.find((value) => !isPlaceholder(value));
  return sender ?? null;
}

export function isEmailDeliveryConfigured(): boolean {
  const fromAddress = getFromAddress();

  if (!fromAddress) {
    return false;
  }

  return Boolean(getConfiguredResendApiKey() || (getConfiguredSmtpHost() && getConfiguredSmtpPort()));
}

function getTransporter(): nodemailer.Transporter {
  if (transporter) {
    return transporter;
  }

  const smtpHost = getConfiguredSmtpHost();
  const smtpPort = getConfiguredSmtpPort();
  const smtpUser = process.env.SMTP_USER;
  const smtpPass = process.env.SMTP_PASS;

  if (smtpHost && smtpPort) {
    transporter = nodemailer.createTransport({
      host: smtpHost,
      port: smtpPort,
      secure: isTruthy(process.env.SMTP_SECURE),
      connectionTimeout: MAIL_DELIVERY_TIMEOUT_MS,
      greetingTimeout: MAIL_DELIVERY_TIMEOUT_MS,
      socketTimeout: MAIL_DELIVERY_TIMEOUT_MS,
      ...(smtpUser && smtpPass
        ? {
            auth: {
              user: smtpUser,
              pass: smtpPass
            }
          }
        : {})
    });

    return transporter;
  }

  transporter = nodemailer.createTransport({
    jsonTransport: true
  });

  return transporter;
}

async function withMailTimeout<T>(operation: Promise<T>, label: string): Promise<T> {
  return Promise.race([
    operation,
    new Promise<never>((_, reject) => {
      setTimeout(() => {
        reject(new Error(`${label} timed out`));
      }, MAIL_DELIVERY_TIMEOUT_MS);
    })
  ]);
}

async function sendMailWithResend({
  to,
  subject,
  text,
  html
}: {
  to: string;
  subject: string;
  text: string;
  html: string;
}): Promise<boolean> {
  const apiKey = getConfiguredResendApiKey();
  const fromAddress = getFromAddress();

  if (!apiKey || !fromAddress) {
    return false;
  }

  const response = await withMailTimeout(
    fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        from: fromAddress,
        to: [to],
        subject,
        text,
        html
      }),
      signal: AbortSignal.timeout(MAIL_DELIVERY_TIMEOUT_MS)
    }),
    "Resend email delivery"
  );

  return response.ok;
}

async function sendMailWithSmtp({
  to,
  subject,
  text,
  html
}: {
  to: string;
  subject: string;
  text: string;
  html: string;
}): Promise<boolean> {
  const fromAddress = getFromAddress();

  if (!fromAddress || !getConfiguredSmtpHost() || !getConfiguredSmtpPort()) {
    return false;
  }

  await withMailTimeout(
    getTransporter().sendMail({
      from: fromAddress,
      to,
      subject,
      text,
      html
    }),
    "SMTP email delivery"
  );

  return true;
}

async function sendTransactionalMail(input: {
  to: string;
  subject: string;
  text: string;
  html: string;
}): Promise<boolean> {
  if (await sendMailWithResend(input)) {
    return true;
  }

  return sendMailWithSmtp(input);
}

function getOtpEmailCopy(purpose: OtpEmailPurpose) {
  switch (purpose) {
    case "RESET_PASSWORD":
      return {
        subject: "BorrowBox password reset OTP",
        intro: "You requested help resetting your BorrowBox password.",
        otpLabel: "Use this OTP to continue your password reset",
        actionLabel: "Open BorrowBox password reset",
        footer: "If you did not request this reset, you can ignore this email."
      };
    case "LOGIN":
      return {
        subject: "BorrowBox sign-in verification OTP",
        intro: "Use this OTP to continue signing in to BorrowBox.",
        otpLabel: "Your sign-in OTP",
        actionLabel: "Open BorrowBox sign-in verification",
        footer: "If this was not you, please reset your password."
      };
    case "VERIFY_PHONE":
    default:
      return {
        subject: "Welcome to BorrowBox - verify your account",
        intro: "Welcome to BorrowBox. Your account has been created successfully.",
        otpLabel: "Use this verification code to activate your account",
        actionLabel: "Open BorrowBox verification",
        footer: "If you did not sign up for BorrowBox, you can ignore this email."
      };
  }
}

export async function sendOtpEmail({
  email,
  name,
  otp,
  purpose,
  phone,
  actionUrl
}: OtpEmailInput): Promise<boolean> {
  if (!isEmailDeliveryConfigured()) {
    return false;
  }

  const copy = getOtpEmailCopy(purpose);
  const safeName = escapeHtml(name?.trim() || "there");
  const safeOtp = escapeHtml(otp);
  const safePhone = phone ? escapeHtml(phone) : null;
  const safeActionUrl = actionUrl ? escapeHtml(actionUrl) : null;

  return sendTransactionalMail({
    to: email,
    subject: copy.subject,
    text: [
      `Hi ${name?.trim() || "there"},`,
      "",
      copy.intro,
      `${copy.otpLabel}: ${otp}`,
      ...(phone ? [`Registered phone: ${phone}`] : []),
      ...(actionUrl ? ["", `${copy.actionLabel}: ${actionUrl}`] : []),
      "",
      "The code expires in 5 minutes.",
      copy.footer
    ].join("\n"),
    html: [
      `<p>Hi ${safeName},</p>`,
      `<p>${escapeHtml(copy.intro)}</p>`,
      `<p><strong>${escapeHtml(copy.otpLabel)}:</strong> ${safeOtp}</p>`,
      ...(safePhone ? [`<p><strong>Registered phone:</strong> ${safePhone}</p>`] : []),
      ...(safeActionUrl
        ? [`<p><a href="${safeActionUrl}">${escapeHtml(copy.actionLabel)}</a></p>`]
        : []),
      "<p>The code expires in 5 minutes.</p>",
      `<p>${escapeHtml(copy.footer)}</p>`
    ].join("")
  });
}

export async function sendPasswordResetEmail({
  email,
  resetLink
}: PasswordResetEmailInput): Promise<void> {
  if (!isEmailDeliveryConfigured()) {
    return;
  }

  const safeLink = escapeHtml(resetLink);

  await sendTransactionalMail({
    to: email,
    subject: "BorrowBox password reset",
    text: [
      "You requested a password reset for BorrowBox.",
      "",
      `Reset your password using this link: ${resetLink}`,
      "",
      "This link expires in 15 minutes.",
      "If you did not request this email, you can ignore it."
    ].join("\n"),
    html: [
      "<p>You requested a password reset for BorrowBox.</p>",
      `<p><a href="${safeLink}">Reset your password</a></p>`,
      "<p>This link expires in 15 minutes.</p>",
      "<p>If you did not request this email, you can ignore it.</p>"
    ].join("")
  });
}

export async function sendRegistrationVerificationEmail({
  email,
  name,
  otp,
  phone,
  verificationUrl
}: RegistrationVerificationEmailInput): Promise<boolean> {
  return sendOtpEmail({
    email,
    name,
    otp,
    purpose: "VERIFY_PHONE",
    phone,
    actionUrl: verificationUrl
  });
}

