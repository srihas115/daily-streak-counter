"use server";

import { requireUser } from "@/lib/auth";
import { isValidSlug } from "@/lib/session";
import { ensureUserProfile, getProfileByHandle } from "@/lib/settings";
import { checkIn, undoToday, setAllowUndo, setDescription, setTimezone, type StreakDisplay } from "@/lib/streaks";
import { loginAction } from "@/app/actions";
import { revalidatePath } from "next/cache";

export async function checkInAction(slug: string): Promise<StreakDisplay> {
  if (!isValidSlug(slug)) throw new Error("Invalid streak");
  const user = await requireUser();
  await ensureUserProfile(user);
  const result = await checkIn(user.id, slug);
  revalidatePath("/", "layout");
  return result;
}

export async function setTimezoneAction(
  slug: string,
  timezone: string
): Promise<StreakDisplay & { checkedInToday: boolean }> {
  if (!isValidSlug(slug)) throw new Error("Invalid streak");
  const user = await requireUser();
  await ensureUserProfile(user);
  const result = await setTimezone(user.id, slug, timezone);
  revalidatePath("/", "layout");
  return result;
}

export async function setDescriptionAction(
  slug: string,
  description: string
): Promise<StreakDisplay & { checkedInToday: boolean }> {
  if (!isValidSlug(slug)) throw new Error("Invalid streak");
  const user = await requireUser();
  await ensureUserProfile(user);
  const result = await setDescription(user.id, slug, description);
  revalidatePath("/", "layout");
  return result;
}

// Powers the inline "🔒 Check in" flow on /<handle>/<streak>. Only allows
// checking in if the authenticated account actually owns <handle>.
export async function loginAndCheckInAction(
  handle: string,
  slug: string,
  email: string,
  password: string
): Promise<{ ok: true; result: StreakDisplay } | { ok: false; error?: string }> {
  if (!isValidSlug(slug)) return { ok: false, error: "Invalid streak link." };
  const profile = await getProfileByHandle(handle);
  if (!profile) return { ok: false, error: "This streak link does not exist." };

  const login = await loginAction(email, password);
  if (!login.ok || !login.user) {
    return { ok: false, error: "Could not sign in. Check your email and password." };
  }
  if (login.user.id !== profile.userId) {
    return { ok: false, error: `This streak belongs to /${profile.handle}/.` };
  }

  const result = await checkIn(login.user.id, slug);
  revalidatePath("/", "layout");
  return { ok: true, result };
}

export async function undoTodayAction(slug: string) {
  if (!isValidSlug(slug)) throw new Error("Invalid streak");
  const user = await requireUser();
  const result = await undoToday(user.id, slug);
  revalidatePath("/", "layout");
  return result;
}

export async function setAllowUndoAction(slug: string, enabled: boolean) {
  if (!isValidSlug(slug) || typeof enabled !== "boolean") throw new Error("Invalid setting");
  const user = await requireUser();
  const result = await setAllowUndo(user.id, slug, enabled);
  revalidatePath("/", "layout");
  return result;
}
