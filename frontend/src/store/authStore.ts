import { create } from "zustand";

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  roles: string[];
  isEmailVerified?: boolean;
  isPhoneVerified?: boolean;
  totpEnabled?: boolean;
}

interface AuthState {
  user: AuthUser | null;
  isLoading: boolean;
  setUser: (user: AuthUser | null) => void;
  clearUser: () => void;
  setLoading: (loading: boolean) => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  isLoading: true,
  setUser: (user) => set({ user }),
  clearUser: () => set({ user: null }),
  setLoading: (isLoading) => set({ isLoading })
}));
