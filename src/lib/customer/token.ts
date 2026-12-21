const TOKEN_KEY_PREFIX = "scandhaba_token:";

function tokenStorageKey(slug: string): string {
  return `${TOKEN_KEY_PREFIX}${slug}`;
}

export function getStoredToken(slug: string): string | null {
  try {
    const value = window.localStorage.getItem(tokenStorageKey(slug));
    return value && value.trim().length > 0 ? value.trim() : null;
  } catch {
    return null;
  }
}

export function saveStoredToken(slug: string, token: string): void {
  try {
    window.localStorage.setItem(tokenStorageKey(slug), token.trim());
  } catch {
    // Ignore storage errors (e.g. private browsing restrictions).
  }
}

export function clearStoredToken(slug: string): void {
  try {
    window.localStorage.removeItem(tokenStorageKey(slug));
  } catch {
    // Ignore storage errors.
  }
}
