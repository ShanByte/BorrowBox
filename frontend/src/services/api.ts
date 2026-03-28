import axios from "axios";

import { getBackendBaseUrl } from "./baseUrl";

const api = axios.create({
  baseURL: getBackendBaseUrl(),
  withCredentials: true
});

const getCookieValue = (name: string): string | null => {
  const escapedName = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = document.cookie.match(
    new RegExp(`(?:^|; )${escapedName}=([^;]*)`)
  );
  return match ? decodeURIComponent(match[1]) : null;
};

api.interceptors.request.use((config) => {
  const csrfToken = getCookieValue("csrfToken");

  if (csrfToken) {
    config.headers = config.headers ?? {};
    config.headers["X-CSRF-Token"] = csrfToken;
  }

  return config;
});

export default api;
