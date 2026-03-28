import api from "./api";

export interface TotpStatusResponse {
  enabled: boolean;
  pendingSetup: boolean;
}

export interface TotpSetupResponse {
  secret: string;
  otpauthUrl: string;
  expiresInSeconds: number;
}

export async function getTotpStatus() {
  const { data } = await api.get<TotpStatusResponse>("/api/auth/totp");
  return data;
}

export async function setupTotp() {
  const { data } = await api.post<TotpSetupResponse>("/api/auth/totp/setup");
  return data;
}

export async function verifyTotpSetup(code: string) {
  const { data } = await api.post<{ message: string }>("/api/auth/totp/verify", { code });
  return data;
}

export async function disableTotp(code: string) {
  const { data } = await api.delete<{ message: string }>("/api/auth/totp", {
    data: { code }
  });
  return data;
}
