function isPlaceholder(value: string | undefined): boolean {
  return !value || value === "REPLACE_ME";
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
  const accountSid = process.env.TWILIO_ACCOUNT_SID;
  const authToken = process.env.TWILIO_AUTH_TOKEN;
  const fromPhone = process.env.TWILIO_PHONE;

  if (isPlaceholder(accountSid) || isPlaceholder(authToken) || isPlaceholder(fromPhone)) {
    return false;
  }

  const configuredAccountSid = accountSid as string;
  const configuredAuthToken = authToken as string;
  const configuredFromPhone = fromPhone as string;

  const body = new URLSearchParams({
    To: phone,
    From: configuredFromPhone,
    Body: `Your BorrowBox ${getPurposeLabel(purpose)} OTP is ${otp}. It expires in 10 minutes.`
  });

  const response = await fetch(
    `https://api.twilio.com/2010-04-01/Accounts/${configuredAccountSid}/Messages.json`,
    {
      method: "POST",
      headers: {
        Authorization: `Basic ${Buffer.from(`${configuredAccountSid}:${configuredAuthToken}`).toString("base64")}`,
        "Content-Type": "application/x-www-form-urlencoded"
      },
      body: body.toString()
    }
  );

  return response.ok;
}
