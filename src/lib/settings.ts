import { database } from "./database";
import { generateTenDigitId, normalizeHandle, type AuthUser } from "./session";

export type UserProfile = {
  userId: string;
  handle: string;
  siteDescription: string;
};

type ProfileRow = {
  user_id: string;
  handle: string;
  site_description: string;
};

function toProfile(row: ProfileRow): UserProfile {
  return {
    userId: row.user_id,
    handle: row.handle,
    siteDescription: row.site_description,
  };
}

export async function getProfileByUserId(userId: string): Promise<UserProfile | null> {
  const [row] = await database()`
    select user_id, handle, site_description
    from public.profiles
    where user_id = ${userId}
  `;
  return row ? toProfile(row as ProfileRow) : null;
}

export async function getProfileByHandle(handle: string): Promise<UserProfile | null> {
  const normalized = normalizeHandle(handle);
  if (!normalized) return null;
  const [row] = await database()`
    select user_id, handle, site_description
    from public.profiles
    where handle = ${normalized}
  `;
  return row ? toProfile(row as ProfileRow) : null;
}

export async function ensureUserProfile(user: AuthUser): Promise<UserProfile> {
  const existing = await getProfileByUserId(user.id);
  if (existing) return existing;

  const isDesignatedOwner = Boolean(process.env.OWNER_USER_ID && user.id === process.env.OWNER_USER_ID);
  for (let attempt = 0; attempt < 25; attempt++) {
    const candidate = attempt === 0 && isDesignatedOwner ? "srihas" : generateTenDigitId();
    const [inserted] = await database()`
      insert into public.profiles (user_id, handle)
      values (${user.id}, ${candidate})
      on conflict do nothing
      returning user_id, handle, site_description
    `;
    if (inserted) return toProfile(inserted as ProfileRow);
    const race = await getProfileByUserId(user.id);
    if (race) return race;
  }

  throw new Error("Could not assign a unique user ID");
}

export async function setSiteDescription(userId: string, text: string) {
  await database()`
    update public.profiles
    set site_description = ${text}
    where user_id = ${userId}
  `;
}
