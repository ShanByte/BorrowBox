import { io, type Socket } from "socket.io-client";

import { getBackendBaseUrl } from "./baseUrl";

let socket: Socket | null = null;

export function getAdminSocket() {
  if (!socket) {
    socket = io(getBackendBaseUrl(), {
      withCredentials: true,
      autoConnect: false,
      transports: ["websocket", "polling"]
    });
  }

  return socket;
}
