import { useEffect } from "react";

import { getAppSocket } from "../services/socket";

export function useOrderRoom(orderId: string | null | undefined) {
  useEffect(() => {
    if (!orderId) {
      return;
    }

    const socket = getAppSocket();

    const joinRoom = () => {
      socket.emit("order:join", orderId);
    };

    if (!socket.connected) {
      socket.connect();
    }

    if (socket.connected) {
      joinRoom();
    }

    socket.on("connect", joinRoom);

    return () => {
      socket.emit("order:leave", orderId);
      socket.off("connect", joinRoom);
    };
  }, [orderId]);

  return getAppSocket();
}
