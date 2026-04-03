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

let transporter: nodemailer.Transporter | null = null;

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

  const response = await fetch("https://api.resend.com/emails", {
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
    })
  });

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

  await getTransporter().sendMail({
    from: fromAddress,
    to,
    subject,
    text,
    html
  });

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
  if (!isEmailDeliveryConfigured()) {
    return false;
  }

  const safeName = escapeHtml(name);
  const safeOtp = escapeHtml(otp);
  const safePhone = escapeHtml(phone);
  const safeVerificationUrl = escapeHtml(verificationUrl);

  return sendTransactionalMail({
    to: email,
    subject: "Welcome to BorrowBox - verify your account",
    text: [
      `Hi ${name},`,
      "",
      "Welcome to BorrowBox. Your account has been created successfully.",
      `Use this verification code to activate your account: ${otp}`,
      `Registered phone: ${phone}`,
      "",
      `Complete verification here: ${verificationUrl}`,
      "",
      "The code expires in 10 minutes.",
      "If you did not sign up for BorrowBox, you can ignore this email."
    ].join("\n"),
    html: [
      `<p>Hi ${safeName},</p>`,
      "<p>Welcome to BorrowBox. Your account has been created successfully.</p>",
      `<p><strong>Your verification code:</strong> ${safeOtp}</p>`,
      `<p><strong>Registered phone:</strong> ${safePhone}</p>`,
      `<p><a href="${safeVerificationUrl}">Open BorrowBox verification</a></p>`,
      "<p>The code expires in 10 minutes.</p>",
      "<p>If you did not sign up for BorrowBox, you can ignore this email.</p>"
    ].join("")
  });
}

