// Single source of truth for the case lifecycle.
// Every status-changing route imports this instead of hardcoding logic,
// so the rules only exist in one place.

const TRANSITIONS = {
  New: {
    'Assigned': ['Manager'],
  },
  Assigned: {
    'In Progress': ['Agent'],
  },
  'In Progress': {
    'Submitted': ['Agent'],
  },
  Submitted: {
    'Cleared': ['Manager'],
    'Discrepant': ['Manager'],
  },
  Cleared: {},
  Discrepant: {},
};

/**
 * @param {string} fromStatus current status of the case
 * @param {string} toStatus  requested next status
 * @param {string} role      role of the user attempting the change
 * @returns {{ ok: boolean, reason?: string }}
 */
function canTransition(fromStatus, toStatus, role) {
  const allowedNext = TRANSITIONS[fromStatus];
  if (!allowedNext) {
    return { ok: false, reason: `Unknown current status "${fromStatus}"` };
  }
  const allowedRoles = allowedNext[toStatus];
  if (!allowedRoles) {
    return { ok: false, reason: `Cannot move a case from "${fromStatus}" to "${toStatus}"` };
  }
  if (!allowedRoles.includes(role)) {
    return { ok: false, reason: `Role "${role}" is not allowed to make this transition` };
  }
  return { ok: true };
}

module.exports = { TRANSITIONS, canTransition };
