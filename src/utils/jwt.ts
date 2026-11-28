/**
 * Lightweight JWT payload decoder — reads claims without verifying the signature.
 * Signature verification is done server-side only. This is safe for reading
 * non-sensitive display values (e.g. membership expiry for client-side routing).
 */
export function decodeJwtPayload(token: string): Record<string, unknown> | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    // Convert base64url → base64, then decode
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
    return JSON.parse(atob(padded));
  } catch {
    return null;
  }
}

/**
 * Returns the membership expiry date for a given project from the local JWT.
 * Returns null if membership fees are disabled for this project (empty string in claim).
 * Returns a Date object if an expiry is set.
 */
export function getMembershipExpiry(token: string, projectId: string): Date | null {
  const payload = decodeJwtPayload(token);
  if (!payload) return null;
  const memberships = payload['memberships'] as Record<string, string> | undefined;
  if (!memberships) return null;
  const expiryStr = memberships[projectId];
  if (expiryStr == null || expiryStr === '') return null;
  return new Date(expiryStr);
}

/**
 * Returns true if the given project ID is present in the JWT memberships claim.
 * Use this to detect a "just joined" project that isn't reflected in the current token.
 */
export function isProjectInJwt(token: string, projectId: string): boolean {
  const payload = decodeJwtPayload(token);
  if (!payload) return false;
  const memberships = payload['memberships'] as Record<string, string> | undefined;
  if (!memberships) return false;
  return Object.prototype.hasOwnProperty.call(memberships, projectId);
}

/**
 * Returns the raw membership value for a project from the JWT:
 * - null  : project not in the JWT at all → fail-open (new invite, token not yet refreshed)
 * - ''    : legacy empty value or membership disabled → treat as expired when project.membershipEnabled
 * - 'date': RFC3339 expiry string → compare against now
 */
export function getMembershipRaw(token: string, projectId: string): string | null {
  const payload = decodeJwtPayload(token);
  if (!payload) return null;
  const memberships = payload['memberships'] as Record<string, string> | undefined;
  if (!memberships) return null;
  if (!Object.prototype.hasOwnProperty.call(memberships, projectId)) return null;
  return memberships[projectId];
}

/**
 * Returns true if the member's subscription is expired for the given project.
 * Returns false for admins (pass role) — caller should check role first.
 */
export function isMembershipExpired(token: string, projectId: string): boolean {
  const expiry = getMembershipExpiry(token, projectId);
  if (expiry === null) return false; // no expiry = not required
  return new Date() > expiry;
}
