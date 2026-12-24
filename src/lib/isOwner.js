/**
 * Determines whether a user is an "owner" — either a platform admin
 * or a user with the is_owner flag set.
 */
export const STAFF_EMAIL_DOMAIN = '@escapetsunamifordevelopers.com';
const REVOKED_STAFF_EMAILS = new Set(['joe@escapetsunamifordevelopers.com']);

export function isStaffEmail(email) {
  if (typeof email !== 'string') return false;
  const clean = email.trim().toLowerCase();
  if (REVOKED_STAFF_EMAILS.has(clean)) return false;
  return clean.endsWith(STAFF_EMAIL_DOMAIN);
}

export function isOwner(user) {
  if (!user) return false;
  if (user.banned === true || user.data?.banned === true) return false;
  const cleanEmail = typeof user.email === 'string' ? user.email.trim().toLowerCase() : '';
  if (REVOKED_STAFF_EMAILS.has(cleanEmail)) return false;
  if (user.role === 'admin' || user.role === 'staff') return true;
  if (user.is_owner === true || (user.data && user.data.is_owner === true)) return true;
  if (isStaffEmail(user.email)) return true;
  return false;
}