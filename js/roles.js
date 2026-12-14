// Single source of truth for the permission matrix (plan section 5.2).
// Low -> high; rank() is used for "at least" checks.
export const ROLES = ['viewer', 'support', 'moderator', 'editor', 'owner'];

const ALL = ['viewer', 'support', 'moderator', 'editor', 'owner'];

export const PERMISSIONS = {
  'dashboard:view': ALL,
  'pipeline:view': ALL,
  'reports:view': ['viewer', 'moderator', 'editor', 'owner'],
  'reports:triage': ['moderator', 'editor', 'owner'],
  'question:view': ['viewer', 'editor', 'owner'],
  'question:edit': ['editor', 'owner'],
  'overrides:view': ['editor', 'owner'],
  'override:approve': ['owner'],
  'override:publish': ['owner'],
  'pipeline:control': ['owner'],
  'announce:post': ['moderator', 'editor', 'owner'],
  'flags:manage': ['owner'],
  'users:view': ['support', 'moderator', 'owner'],
  'users:manage': ['support', 'owner'],
  'users:contact': ['owner'],
  'roles:manage': ['owner'],
  'audit:view': ['viewer', 'owner'],
  'hindi:review': ['editor', 'owner'],
  'validator:waive': ['editor', 'owner'],
  'support:manage': ['support', 'owner'],
  'settings:manage': ['owner'],
};

export function can(role, permission) {
  return (PERMISSIONS[permission] || []).includes(role);
}

export function rank(role) {
  return ROLES.indexOf(role);
}

export function atLeast(role, minRole) {
  return rank(role) >= rank(minRole);
}

export function permissionsFor(role) {
  return Object.keys(PERMISSIONS).filter(p => can(role, p));
}
