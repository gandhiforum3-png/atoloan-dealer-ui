// A dealership's users have one role each (auth plan step 5a). Each role can do
// everything the one below it can:
//   staff    dashboard, soft pulls, applications and credit reports
//   manager  + bank network, rate sheets, the QR code
//   owner    + billing and the dealership's users
// dealer-hub checks every request (403); this only keeps people off pages they can't use.
export const ROLES = ['owner', 'manager', 'staff']

export const ROLE_LABELS = { owner: 'Owner', manager: 'Manager', staff: 'Staff' }

export const ROLE_HINTS = {
  owner: 'Everything, including billing and managing users.',
  manager: 'Credit pulls, applications, the bank network, rate sheets and the QR code.',
  staff: 'Credit pulls and applications only.',
}

const RANK = { staff: 1, manager: 2, owner: 3 }

// An unknown or missing role gets the least access
export function hasRole(user, minimum) {
  return (RANK[user?.role] ?? RANK.staff) >= RANK[minimum]
}

export function roleLabel(role) {
  return ROLE_LABELS[role] ?? ROLE_LABELS.staff
}
