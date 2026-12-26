export function authConfigured() {
  return Boolean(process.env.NEON_AUTH_BASE_URL && process.env.OWNER_USER_ID);
}

export function isOwner(user?: { id: string; emailVerified: boolean } | null) {
  return Boolean(user?.emailVerified && user.id === process.env.OWNER_USER_ID);
}
