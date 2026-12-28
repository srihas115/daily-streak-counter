import { getCurrentUser } from "@/lib/auth";
import { ensureUserProfile } from "@/lib/settings";
import { listUserStreaks } from "@/lib/streaks";
import HomeView from "./HomeView";

export default async function Home() {
  const user = await getCurrentUser();
  if (!user) {
    return (
      <HomeView
        authenticated={false}
        handle=""
        siteDescription=""
        streaks={[]}
      />
    );
  }

  const [profile, streaks] = await Promise.all([
    ensureUserProfile(user),
    listUserStreaks(user.id),
  ]);

  return (
    <HomeView
      authenticated={true}
      handle={profile.handle}
      siteDescription={profile.siteDescription}
      streaks={streaks}
    />
  );
}
