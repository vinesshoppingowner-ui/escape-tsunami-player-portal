import { base44 } from '@/api/base44Client';

const ROLE_KEY = 'et_admin_role';
const SESSION_FLAG = 'et_role_checked';
let memoryRole = null;
let memoryRoleChecked = false;

export function getAdminRole() {
  try {
    return localStorage.getItem(ROLE_KEY) || memoryRole;
  } catch {
    return memoryRole;
  }
}

export function setAdminRole(role) {
  memoryRole = role;
  try { localStorage.setItem(ROLE_KEY, role); } catch {}
  // Also persist to user profile so it's shared across devices
  try {
    base44.auth.updateMe({ data: { admin_role: role } }).catch(() => {});
  } catch {}
}

export function hasRoleChecked() {
  if (memoryRoleChecked) return true;
  try {
    return sessionStorage.getItem(SESSION_FLAG) === '1';
  } catch {
    return memoryRoleChecked;
  }
}

export function markRoleChecked() {
  memoryRoleChecked = true;
  try {
    sessionStorage.setItem(SESSION_FLAG, '1');
  } catch {}
}