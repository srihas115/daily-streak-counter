import { cookies } from "next/headers";
import { authConfigured, isOwner, sessionCookieOptions } from "./session";

const name = "dsc_neon";
export async function authRequest(path: string, body?: object) {
  const store = await cookies();
  const session = store.get(name)?.value;
  const headers = new Headers({ "Content-Type": "application/json",
    Origin: process.env.APP_ORIGIN || "http://localhost:3000" });
  if (session && path !== "sign-in/email" && /^[\w.-]+=[^;\s]+$/.test(session)) {
    headers.set("Cookie", session);
  }
  return fetch(process.env.NEON_AUTH_BASE_URL + "/" + path, {
    method: body ? "POST" : "GET", headers, cache: "no-store",
    body: body ? JSON.stringify(body) : undefined,
  });
}

export async function saveSession(response: Response) {
  const token = response.headers.getSetCookie().map(v => v.split(";")[0])
    .find(pair => /session[_-]token=.+/i.test(pair));
  if (!token) return false;
  (await cookies()).set(name, token, { ...sessionCookieOptions(), maxAge: 7 * 86400 });
  return true;
}

export async function hasSessionCookie() {
  return (await cookies()).has(name);
}

export async function clearSession() {
  (await cookies()).set(name, "", { ...sessionCookieOptions(), maxAge: 0 });
}

export async function isAuthenticated() {
  if (!authConfigured() || !(await cookies()).has(name)) return false;
  const response = await authRequest("get-session");
  return response.ok && isOwner((await response.json())?.user);
}

export async function requireAuthenticated() {
  if (!(await isAuthenticated())) throw new Error("Not authenticated");
}
