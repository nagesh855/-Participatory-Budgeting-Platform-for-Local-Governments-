/**
 * System Permission Matrix
 * Defines granular role capabilities and endpoint access controls across the platform.
 * Roles: 'citizen', 'official', 'admin'
 */

export const ROLES = {
  CITIZEN: 'citizen',
  OFFICIAL: 'official',
  ADMIN: 'admin'
};

export const PERMISSION_MATRIX = {
  // Authentication & Self-Service
  'auth:register': ['citizen'],
  'auth:login': ['citizen', 'official', 'admin'],
  'auth:refresh': ['citizen', 'official', 'admin'],
  'auth:logout': ['citizen', 'official', 'admin'],
  'auth:me': ['citizen', 'official', 'admin'],
  'auth:changePassword': ['citizen', 'official', 'admin'],
  'auth:forgotPassword': ['citizen', 'official', 'admin'],
  'auth:resetPassword': ['citizen', 'official', 'admin'],
  'user:updateProfile': ['citizen', 'official', 'admin'],

  // Proposals
  'proposals:create': ['citizen'],
  'proposals:read_public': ['citizen', 'official', 'admin'],
  'proposals:update_own': ['citizen'],
  'proposals:delete_own': ['citizen'],
  'proposals:review': ['official', 'admin'],
  'proposals:shortlist': ['official', 'admin'],
  'proposals:ai_analyze': ['citizen', 'official', 'admin'],

  // Budget Cycles
  'cycles:create': ['admin'],
  'cycles:update': ['admin'],
  'cycles:read': ['citizen', 'official', 'admin'],
  'cycles:delete': ['admin'],
  'cycles:change_phase': ['admin', 'official'],

  // Voting & Ballots
  'voting:view_ballot': ['citizen', 'official', 'admin'],
  'voting:cast': ['citizen'], // Must also pass requireVerifiedResident
  'voting:tally': ['official', 'admin'],

  // Residency Verification
  'residency:submit': ['citizen'],
  'residency:review': ['official', 'admin'],
  'residency:list': ['official', 'admin'],

  // Fund Allocations & Expenses
  'allocations:create': ['official', 'admin'],
  'allocations:read': ['citizen', 'official', 'admin'],
  'expenses:create': ['official', 'admin'],
  'expenses:read': ['citizen', 'official', 'admin'],

  // Project Milestones & Progress Updates
  'milestones:manage': ['official', 'admin'],
  'progress:post': ['official', 'admin'],
  'progress:read': ['citizen', 'official', 'admin'],

  // Comments & Moderation
  'comments:create': ['citizen', 'official', 'admin'],
  'comments:report': ['citizen', 'official', 'admin'],
  'comments:moderate': ['official', 'admin'],

  // Announcements & Notifications
  'announcements:create': ['official', 'admin'],
  'announcements:read': ['citizen', 'official', 'admin'],
  'notifications:read_own': ['citizen', 'official', 'admin'],

  // Audit Logs & System Governance
  'audit:read': ['admin'],
  'users:list': ['official', 'admin'],
  'users:change_role': ['admin'],
  'users:suspend': ['admin'],
  'system:settings': ['admin']
};

/**
 * Check if a role possesses a given permission
 * @param {string} role
 * @param {string} permission
 * @returns {boolean}
 */
export const hasPermission = (role, permission) => {
  const allowedRoles = PERMISSION_MATRIX[permission];
  if (!allowedRoles) return false;
  return allowedRoles.includes(role);
};

/**
 * Get all permissions granted to a given role
 * @param {string} role
 * @returns {string[]}
 */
export const getRolePermissions = (role) => {
  return Object.entries(PERMISSION_MATRIX)
    .filter(([_, roles]) => roles.includes(role))
    .map(([permission]) => permission);
};
