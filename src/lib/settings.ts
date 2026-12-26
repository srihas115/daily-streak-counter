import { database } from "./database";

export async function getAppSettings() {
  const [row] = await database()`select site_description from app_settings where id = 1`;
  return { siteDescription: row.site_description as string };
}

export async function setSiteDescription(text: string) {
  await database()`update app_settings set site_description = ${text} where id = 1`;
}
