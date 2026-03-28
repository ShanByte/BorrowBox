import { useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";

import { logout } from "../services/auth.service";
import { useAuthStore } from "../store/authStore";

const INACTIVITY_MS = 15 * 60 * 1000;
const ACTIVITY_EVENTS: Array<keyof WindowEventMap> = [
  "mousemove",
  "mousedown",
  "keydown",
  "scroll",
  "touchstart"
];

export function useSessionTimeout() {
  const navigate = useNavigate();
  const clearUser = useAuthStore((state) => state.clearUser);
  const timeoutRef = useRef<number | null>(null);

  useEffect(() => {
    const handleTimeout = async () => {
      try {
        await logout();
      } catch {
        // The session may already be invalid. Local state still needs clearing.
      }

      clearUser();
      navigate("/login?reason=timeout", { replace: true });
    };

    const resetTimer = () => {
      if (timeoutRef.current !== null) {
        window.clearTimeout(timeoutRef.current);
      }

      timeoutRef.current = window.setTimeout(() => {
        void handleTimeout();
      }, INACTIVITY_MS);
    };

    ACTIVITY_EVENTS.forEach((eventName) => {
      window.addEventListener(eventName, resetTimer);
    });

    resetTimer();

    return () => {
      ACTIVITY_EVENTS.forEach((eventName) => {
        window.removeEventListener(eventName, resetTimer);
      });

      if (timeoutRef.current !== null) {
        window.clearTimeout(timeoutRef.current);
      }
    };
  }, [clearUser, navigate]);
}
