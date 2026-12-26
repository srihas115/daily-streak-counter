"use server";

import { database } from "@/lib/database";
import { authRequest, saveSession, clearSession, requireAuthenticated } from "@/lib/auth";
import { authConfigured, isOwner } from "@/lib/session";
import { setSiteDescription } from "@/lib/settings";
import { cookies } from "next/headers";

export async function loginAction(email: string, password: string) {
  if (!authConfigured()) return { ok: false };
  const response = await authRequest("sign-in/email", { email: email.trim(), password });
  const result = await response.json();
  if (result?.code === "EMAIL_NOT_VERIFIED") return { ok: false, verify: true };
  if (!response.ok || !isOwner(result?.user)) return { ok: false };
  return { ok: await saveSession(response) };
}

export async function logoutAction() {
  try {
    await authRequest("sign-out", {});
  } finally {
    await clearSession();
  }
}

export async function changePasswordAction(currentPassword: string, newPassword: string) {
  await requireAuthenticated();
  if (newPassword.length < 12) return false;
  const response = await authRequest("change-password", {
    currentPassword, newPassword, revokeOtherSessions: true,
  });
  if (!response.ok) return false;
  await saveSession(response);
  return true;
}

export async function setSiteDescriptionAction(text: string): Promise<void> {
  await requireAuthenticated();
  await setSiteDescription(text);
}

// Per-browser display preference, not owner-only data — no auth required.
export async function setThemeAction(theme: "light" | "dark" | "system"): Promise<void> {
  const store = await cookies();
  if (theme === "system") {
    store.delete("dsc_theme");
    return;
  }
  store.set("dsc_theme", theme, { maxAge: 60 * 60 * 24 * 365, path: "/" });
}

export async function requestCodeAction(email: string) {
  if (!authConfigured()) return false;
  const response = await authRequest("email-otp/request-password-reset", { email: email.trim() });
  return response.ok;
}

export async function resetPasswordAction(email: string, otp: string, password: string) {
  if (!authConfigured() || password.length < 12) return false;
  const response = await authRequest("email-otp/reset-password", {
    email: email.trim(), otp: otp.trim(), password,
  });
  return response.ok;
}

export async function verifyEmailAction(email: string, otp: string) {
  const response = await authRequest("email-otp/verify-email", { email: email.trim(), otp: otp.trim() });
  return response.ok;
}

export async function createStreakAction(slug: string) {
  await requireAuthenticated();
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || slug.length > 64) return false;
  const rows = await database()`insert into streaks (slug) values (${slug})
    on conflict do nothing returning slug`;
  return rows.length > 0;
}
