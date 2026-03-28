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

function getConfiguredSmtpPort(): number | null {
  const smtpPort = Number(process.env.SMTP_PORT ?? 587);

  if (!Number.isFinite(smtpPort) || smtpPort <= 0) {
    return null;
  }

  return smtpPort;
}

function getFromAddress(): string | null {
  const senderCandidates = [
    process.env.SES_FROM_EMAIL,
    process.env.SMTP_FROM,
    process.env.SMTP_USER
  ];

  const sender = senderCandidates.find((value) => !isPlaceholder(value));
  return sender ?? null;
}

export function isEmailDeliveryConfigured(): boolean {
  return Boolean(getConfiguredSmtpHost() && getConfiguredSmtpPort() && getFromAddress());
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

export async function sendPasswordResetEmail({
  email,
  resetLink
}: PasswordResetEmailInput): Promise<void> {
  const fromAddress = getFromAddress();

  if (!fromAddress || !isEmailDeliveryConfigured()) {
    return;
  }

  await getTransporter().sendMail({
    from: fromAddress,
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
      `<p><a href="${resetLink}">Reset your password</a></p>`,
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
  const fromAddress = getFromAddress();

  if (!fromAddress || !isEmailDeliveryConfigured()) {
    return false;
  }

  await getTransporter().sendMail({
    from: fromAddress,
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
      `<p>Hi ${name},</p>`,
      "<p>Welcome to BorrowBox. Your account has been created successfully.</p>",
      `<p><strong>Your verification code:</strong> ${otp}</p>`,
      `<p><strong>Registered phone:</strong> ${phone}</p>`,
      `<p><a href="${verificationUrl}">Open BorrowBox verification</a></p>`,
      "<p>The code expires in 10 minutes.</p>",
      "<p>If you did not sign up for BorrowBox, you can ignore this email.</p>"
    ].join("")
  });

  return true;
}
