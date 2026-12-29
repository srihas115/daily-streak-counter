"use server";

import { database } from "@/lib/database";
import { authRequest, saveSession, clearSession, hasSessionCookie, requireUser } from "@/lib/auth";
import { authConfigured, isAllowedUser, isValidSlug, normalizeEmail, validateNewPassword, type AuthUser } from "@/lib/session";
import { ensureUserProfile, setSiteDescription } from "@/lib/settings";
import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";

export async function loginAction(email: string, password: string): Promise<{ ok: boolean; verify?: boolean; user?: AuthUser }> {
  if (!authConfigured()) return { ok: false };
  const normalized = normalizeEmail(email);
  if (!normalized) return { ok: false };
  const response = await authRequest("sign-in/email", { email: normalized, password });
  const result = await response.json();
  if (result?.code === "EMAIL_NOT_VERIFIED") return { ok: false, verify: true };
  const user = result?.user as AuthUser | undefined;
  if (!response.ok || !isAllowedUser(user) || !user) return { ok: false };
  const saved = await saveSession(response);
  if (!saved) return { ok: false };
  await ensureUserProfile(user);
  return { ok: true, user };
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
  await requireUser();
  if (validateNewPassword(newPassword)) return false;
  const response = await authRequest("change-password", {
    currentPassword, newPassword, revokeOtherSessions: true,
  });
  if (!response.ok) return false;
  await saveSession(response);
  return true;
}

export async function setSiteDescriptionAction(text: string): Promise<void> {
  const user = await requireUser();
  await ensureUserProfile(user);
  await setSiteDescription(user.id, text);
  revalidatePath("/", "layout");
}

// Per-browser display preference, not user-specific data — no auth required.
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
  const normalized = normalizeEmail(email);
  if (!normalized) return false;
  const response = await authRequest("email-otp/verify-email", { email: normalized, otp: otp.trim() });
  return response.ok;
}

export async function createStreakAction(slug: string) {
  const user = await requireUser();
  if (!isValidSlug(slug)) return false;
  await ensureUserProfile(user);
  const rows = await database()`
    insert into public.streaks (user_id, slug)
    values (${user.id}, ${slug})
    on conflict do nothing
    returning slug
  `;
  if (rows.length > 0) revalidatePath("/", "layout");
  return rows.length > 0;
}

export async function deleteStreakAction(slug: string) {
  const user = await requireUser();
  if (!isValidSlug(slug)) throw new Error("Invalid streak");
  // The composite foreign key cascades only this user's matching check-ins.
  await database()`
    delete from public.streaks where user_id = ${user.id} and slug = ${slug}
  `;
  revalidatePath("/", "layout");
}
