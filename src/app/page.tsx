import { isAuthenticated } from "@/lib/auth";
import { getAppSettings } from "@/lib/settings";
import { listAllStreaks } from "@/lib/streaks";
import HomeView from "./HomeView";

export default async function Home() {
  const authenticated = await isAuthenticated();
  const [settings, streaks] = await Promise.all([
    getAppSettings(),
    authenticated ? listAllStreaks() : [],
  ]);

  return (
    <HomeView
      authenticated={authenticated}
      siteDescription={settings.siteDescription}
      streaks={streaks}
    />
  );
}
