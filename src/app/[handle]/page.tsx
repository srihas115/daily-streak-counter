import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { isValidSlug } from "@/lib/session";
import { ensureUserProfile } from "@/lib/settings";

export default async function HandleOrLegacyStreakPage({
  params,
  searchParams,
}: {
  params: Promise<{ handle: string }>;
  searchParams: Promise<{ key?: string }>;
}) {
  const [{ handle }, { key }, user] = await Promise.all([
    params,
    searchParams,
    getCurrentUser(),
  ]);
  const segment = decodeURIComponent(handle).toLowerCase();
  const suffix = key ? `?key=${encodeURIComponent(key)}` : "";

  if (!user) notFound();

  const profile = await ensureUserProfile(user);
  if (segment === profile.handle) {
    redirect(`/${suffix}`);
  }
  if (!isValidSlug(segment)) notFound();
  redirect(`/${encodeURIComponent(profile.handle)}/${encodeURIComponent(segment)}${suffix}`);
}
