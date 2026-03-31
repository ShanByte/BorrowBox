function isPlaceholder(value: string | undefined): boolean {
  return !value || value === "REPLACE_ME";
}

export function isSmsDeliveryConfigured(): boolean {
  return !isPlaceholder(process.env.TWILIO_ACCOUNT_SID)
    && !isPlaceholder(process.env.TWILIO_AUTH_TOKEN)
    && !isPlaceholder(process.env.TWILIO_PHONE);
}

function getPurposeLabel(purpose: string): string {
  switch (purpose) {
    case "VERIFY_PHONE":
      return "phone verification";
    case "RESET_PASSWORD":
      return "password reset";
    default:
      return "login";
  }
}

export async function sendOtpSms(phone: string, otp: string, purpose: string): Promise<boolean> {
  if (!isSmsDeliveryConfigured()) {
    return false;
  }

  const accountSid = process.env.TWILIO_ACCOUNT_SID as string;
  const authToken = process.env.TWILIO_AUTH_TOKEN as string;
  const fromPhone = process.env.TWILIO_PHONE as string;

  const body = new URLSearchParams({
    To: phone,
    From: fromPhone,
    Body: `Your BorrowBox ${getPurposeLabel(purpose)} OTP is ${otp}. It expires in 10 minutes.`
  });

  const response = await fetch(
    `https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Messages.json`,
    {
      method: "POST",
      headers: {
        Authorization: `Basic ${Buffer.from(`${accountSid}:${authToken}`).toString("base64")}`,
        "Content-Type": "application/x-www-form-urlencoded"
      },
      body: body.toString()
    }
  );

  if (!response.ok) {
    const errorBody = await response.text();
    throw new Error(`Twilio SMS failed (${response.status}): ${errorBody}`);
  }

  return true;
}
