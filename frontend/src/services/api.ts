import axios from "axios";
import type { AxiosError, InternalAxiosRequestConfig } from "axios";

import { getBackendBaseUrl } from "./baseUrl";
import { normalizeMediaUrls } from "../utils/mediaUrl";

const api = axios.create({
  baseURL: getBackendBaseUrl(),
  withCredentials: true
});

const refreshClient = axios.create({
  baseURL: getBackendBaseUrl(),
  withCredentials: true
});

type RetriableRequestConfig = InternalAxiosRequestConfig & {
  _retry?: boolean;
};

const getCookieValue = (name: string): string | null => {
  const escapedName = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = document.cookie.match(
    new RegExp(`(?:^|; )${escapedName}=([^;]*)`)
  );
  return match ? decodeURIComponent(match[1]) : null;
};

function attachCsrfToken(config: InternalAxiosRequestConfig) {
  const csrfToken = getCookieValue("csrfToken");

  if (csrfToken) {
    config.headers = config.headers ?? {};
    config.headers["X-CSRF-Token"] = csrfToken;
  }

  return config;
}

api.interceptors.request.use((config) => attachCsrfToken(config));
refreshClient.interceptors.request.use((config) => attachCsrfToken(config));
refreshClient.interceptors.response.use((response) => {
  response.data = normalizeMediaUrls(response.data);
  return response;
});

let refreshPromise: Promise<void> | null = null;

function shouldAttemptRefresh(error: AxiosError): error is AxiosError & { config: RetriableRequestConfig } {
  const originalRequest = error.config as RetriableRequestConfig | undefined;
  const requestUrl = originalRequest?.url ?? "";

  if (error.response?.status !== 401 || !originalRequest || originalRequest._retry) {
    return false;
  }

  if (requestUrl.includes("/api/auth/login") || requestUrl.includes("/api/auth/refresh")) {
    return false;
  }

  return true;
}

async function refreshAccessToken() {
  await refreshClient.post("/api/auth/refresh");
}

api.interceptors.response.use(
  (response) => {
    response.data = normalizeMediaUrls(response.data);
    return response;
  },
  async (error: unknown) => {
    if (!axios.isAxiosError(error) || !shouldAttemptRefresh(error)) {
      return Promise.reject(error);
    }

    const originalRequest = error.config;
    originalRequest._retry = true;

    if (!refreshPromise) {
      refreshPromise = refreshAccessToken().finally(() => {
        refreshPromise = null;
      });
    }

    try {
      await refreshPromise;
      return api(originalRequest);
    } catch (refreshError) {
      return Promise.reject(refreshError);
    }
  }
);

export default api;
