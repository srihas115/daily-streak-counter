import { randomInt } from "node:crypto";

export type AuthUser = {
  id: string;
  email: string;
  name?: string | null;
  emailVerified: boolean;
};

const RESERVED_HANDLES = new Set([
  "api",
  "auth",
  "login",
  "logout",
  "settings",
  "admin",
  "static",
  "favicon",
  "icon",
  "apple-icon",
]);

export function authConfigured() {
  return Boolean(process.env.NEON_AUTH_BASE_URL);
}

export function isAllowedUser(user?: { id?: string; emailVerified?: boolean } | null): boolean {
  return Boolean(user?.id && user?.emailVerified);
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

export function generateTenDigitId(): string {
  return randomInt(1_000_000_000, 10_000_000_000).toString();
}

export function isTenDigitId(value: string): boolean {
  return /^\d{10}$/.test(value);
}

export function normalizeHandle(raw: string): string | null {
  const handle = raw.trim().toLowerCase();
  if (!handle || handle.length > 32) return null;
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(handle)) return null;
  if (RESERVED_HANDLES.has(handle)) return null;
  return handle;
}

export function isValidSlug(slug: string): boolean {
  return slug.length > 0 && slug.length <= 64 && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug);
}
