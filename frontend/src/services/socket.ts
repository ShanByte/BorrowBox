import { io, type Socket } from "socket.io-client";

let socket: Socket | null = null;

function getSocketBaseUrl() {
  return (import.meta.env.VITE_API_URL || "http://localhost:3000").replace(/\/+$/, "");
}

export function getAdminSocket() {
  if (!socket) {
    socket = io(getSocketBaseUrl(), {
      withCredentials: true,
      autoConnect: false,
      transports: ["websocket", "polling"]
    });
  }

  return socket;
}
