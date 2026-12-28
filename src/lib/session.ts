export function authConfigured() {
  return Boolean(process.env.NEON_AUTH_BASE_URL && process.env.OWNER_USER_ID);
}

export function isOwner(user?: { id: string; emailVerified: boolean } | null) {
  return Boolean(user?.emailVerified && user.id === process.env.OWNER_USER_ID);
}

export function sessionCookieOptions(production = process.env.NODE_ENV === "production") {
  return {
    path: "/",
    secure: production,
    httpOnly: true,
    sameSite: (production ? "none" : "lax") as "none" | "lax",
  };
}

export function normalizeEmail(email: string): string | null {
  const normalized = email.trim().toLowerCase();
  if (!normalized || normalized.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)) {
    return null;
  }
  return normalized;
}

export function validateNewPassword(password: string): string | null {
  if (password.length < 12) return "Use at least 12 characters.";
  if (password.length > 128) return "Use 128 characters or fewer.";
  return null;
}
