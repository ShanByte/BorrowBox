const WELCOME_SEEN_PREFIX = "borrowbox:welcome-seen:";

function getWelcomeStorageKey(userId: string) {
  return `${WELCOME_SEEN_PREFIX}${userId}`;
}

function readStorage(): Storage | null {
  if (typeof window === "undefined") {
    return null;
  }

  return window.localStorage;
}

export function hasSeenWelcome(userId: string): boolean {
  return readStorage()?.getItem(getWelcomeStorageKey(userId)) === "true";
}

export function markWelcomeSeen(userId: string): void {
  readStorage()?.setItem(getWelcomeStorageKey(userId), "true");
}

export function clearWelcomeSeen(userId: string): void {
  readStorage()?.removeItem(getWelcomeStorageKey(userId));
}
