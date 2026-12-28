"use server";

import { database } from "@/lib/database";
import { authRequest, saveSession, clearSession, hasSessionCookie, requireAuthenticated } from "@/lib/auth";
import { authConfigured, isOwner, normalizeEmail, validateNewPassword } from "@/lib/session";
import { setSiteDescription } from "@/lib/settings";
import { revalidatePath } from "next/cache";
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
    if (await hasSessionCookie()) {
      await authRequest("sign-out", {});
    }
  } catch {
    // Still clear the local session cookie if the upstream auth service fails.
  } finally {
    await clearSession();
    revalidatePath("/", "layout");
  }
}

export async function changePasswordAction(currentPassword: string, newPassword: string) {
  await requireAuthenticated();
  if (validateNewPassword(newPassword)) return false;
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

export async function requestCodeAction(email: string): Promise<{ ok: boolean; error?: string }> {
  if (!authConfigured()) return { ok: false, error: "Sign-in is not configured." };
  const normalized = normalizeEmail(email);
  if (!normalized) return { ok: false, error: "Enter a valid email address." };
  try {
    const response = await authRequest("email-otp/request-password-reset", { email: normalized });
    if (response.status === 429) {
      return { ok: false, error: "Too many requests. Wait a moment and try again." };
    }
    if (!response.ok) {
      return { ok: false, error: "Could not send a reset code. Try again later." };
    }
    return { ok: true };
  } catch {
    return { ok: false, error: "Could not reach the sign-in service. Please retry." };
  }
}

export async function resetPasswordAction(
  email: string,
  otp: string,
  password: string
): Promise<{ ok: boolean; error?: string }> {
  if (!authConfigured()) return { ok: false, error: "Sign-in is not configured." };
  const normalized = normalizeEmail(email);
  if (!normalized) return { ok: false, error: "Enter a valid email address." };
  const code = otp.trim();
  if (!code) return { ok: false, error: "Enter the reset code from your email." };
  const passwordError = validateNewPassword(password);
  if (passwordError) return { ok: false, error: passwordError };
  try {
    const response = await authRequest("email-otp/reset-password", {
      email: normalized, otp: code, password,
    });
    if (response.status === 429) {
      return { ok: false, error: "Too many attempts. Wait a moment and try again." };
    }
    if (!response.ok) {
      return { ok: false, error: "Invalid or expired code. Check the code or request a new one." };
    }
    await clearSession();
    revalidatePath("/", "layout");
    return { ok: true };
  } catch {
    return { ok: false, error: "Could not reach the sign-in service. Please retry." };
  }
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
