import { create } from "zustand";

import {
  type BorrowBoxRole,
  getPreferredWorkspaceRole
} from "../utils/authNavigation";

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  roles: BorrowBoxRole[];
  isEmailVerified?: boolean;
  isPhoneVerified?: boolean;
}

interface AuthState {
  user: AuthUser | null;
  activeRole: BorrowBoxRole | null;
  isLoading: boolean;
  setUser: (user: AuthUser | null) => void;
  setActiveRole: (role: BorrowBoxRole) => void;
  clearUser: () => void;
  setLoading: (loading: boolean) => void;
}

const ACTIVE_ROLE_STORAGE_PREFIX = "borrowbox:active-role:";

function getActiveRoleStorageKey(userId: string) {
  return `${ACTIVE_ROLE_STORAGE_PREFIX}${userId}`;
}

function readStoredActiveRole(userId: string): BorrowBoxRole | null {
  if (typeof window === "undefined") {
    return null;
  }

  const raw = window.localStorage.getItem(getActiveRoleStorageKey(userId));
  return raw === "ADMIN" || raw === "OWNER" || raw === "RENTER" || raw === "DELIVERY_AGENT"
    ? raw
    : null;
}

export function getStoredActiveRole(userId: string): BorrowBoxRole | null {
  return readStoredActiveRole(userId);
}

function persistActiveRole(userId: string, role: BorrowBoxRole | null) {
  if (typeof window === "undefined") {
    return;
  }

  const key = getActiveRoleStorageKey(userId);

  if (role) {
    window.localStorage.setItem(key, role);
  } else {
    window.localStorage.removeItem(key);
  }
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  activeRole: null,
  isLoading: true,
  setUser: (user) =>
    set((state) => {
      if (!user) {
        return { user: null, activeRole: null };
      }

      const preferredRole =
        state.user?.id === user.id ? state.activeRole : readStoredActiveRole(user.id);
      const activeRole = getPreferredWorkspaceRole(user, preferredRole);

      persistActiveRole(user.id, activeRole);

      return {
        user,
        activeRole
      };
    }),
  setActiveRole: (role) =>
    set((state) => {
      if (!state.user) {
        return state;
      }

      const activeRole = getPreferredWorkspaceRole(state.user, role);
      persistActiveRole(state.user.id, activeRole);

      if (activeRole === state.activeRole) {
        return state;
      }

      return { activeRole };
    }),
  clearUser: () => set({ user: null, activeRole: null }),
  setLoading: (isLoading) => set({ isLoading })
}));
