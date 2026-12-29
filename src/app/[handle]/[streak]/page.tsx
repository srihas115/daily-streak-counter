import { notFound } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { isValidSlug } from "@/lib/session";
import { getProfileByHandle } from "@/lib/settings";
import { getStreakDisplay } from "@/lib/streaks";
import CheckInButton from "./CheckInButton";

export default async function UserStreakPage({
  params,
}: {
  params: Promise<{ handle: string; streak: string }>;
}) {
  const { handle: rawHandle, streak: rawStreak } = await params;
  const handleParam = decodeURIComponent(rawHandle);
  const slug = decodeURIComponent(rawStreak).toLowerCase();
  if (!isValidSlug(slug)) notFound();

  const [profile, user] = await Promise.all([
    getProfileByHandle(handleParam),
    getCurrentUser(),
  ]);
  if (!profile) notFound();

  const display = await getStreakDisplay(profile.userId, slug);
  const isOwner = Boolean(user && user.id === profile.userId);

  return (
    <CheckInButton
      handle={profile.handle}
      slug={slug}
      authenticated={isOwner}
      signedInAsOther={Boolean(user && !isOwner)}
      initialAllowUndo={isOwner && display.allowUndo}
      initialCanUndo={isOwner && display.canUndo}
      initialCount={display.count}
      initialLongest={display.longest}
      initialNextMilestone={display.nextMilestone}
      initialLongestStartDate={display.longestStartDate}
      initialLongestEndDate={display.longestEndDate}
      initialLongestOngoing={display.longestOngoing}
      initialCheckedInToday={display.checkedInToday}
      initialTimezone={display.timezone}
      initialDescription={display.description}
    />
  );
}
