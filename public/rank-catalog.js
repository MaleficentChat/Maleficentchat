/* Maleficent Chat canonical rank catalog.
 * This catalog defines display identity and safe legacy normalization.
 * It intentionally does NOT replace authorization checks by itself.
 * Keep user-tier eligibility separate from staff authority.
 */
(function (root) {
  'use strict';

  const ranks = [
    { id: 'USER', label: 'User', kind: 'user', icon: '👤', tier: 0 },
    { id: 'VIP', label: 'VIP', kind: 'user', icon: '👑', tier: 1 },
    { id: 'VERIFIED', label: 'Verified', kind: 'user', icon: '☑️', tier: 2 },
    { id: 'PREMIUM', label: 'Premium', kind: 'user', icon: '💎', tier: 3 },
    { id: 'EMERALD', label: 'Emerald', kind: 'exclusive-user', icon: '💚', tier: 4 },
    { id: 'MOD', label: 'Mod', kind: 'staff', icon: '🛡️', authority: 10 },
    { id: 'ADMIN', label: 'Admin', kind: 'staff', icon: '⚔️', authority: 20 },
    { id: 'SUPER_ADMIN', label: 'Super Admin', kind: 'staff', icon: '🔱', authority: 30 },
    { id: 'ELITE', label: 'Elite', kind: 'senior-staff', icon: '🔥', authority: 40 },
    { id: 'GUARDIAN', label: 'Guardian', kind: 'senior-staff', icon: '🪽', authority: 50 },
    { id: 'COOWNER', label: 'CoOwner', kind: 'leadership', icon: '👑', authority: 60 },
    { id: 'OWNER', label: 'Owner', kind: 'leadership', icon: '👑', authority: 70 },
    { id: 'DEVELOPER', label: 'Developer', kind: 'system', icon: '⚙️', authority: 80 }
  ];

  const aliases = {
    MEMBER: 'USER', USER: 'USER',
    VIP: 'VIP', SVIP: 'VIP', SUPER_VIP: 'VIP',
    VERIFIED: 'VERIFIED',
    PREMIUM: 'PREMIUM',
    ROYAL: 'EMERALD', EMERALD: 'EMERALD',
    MODERATOR: 'MOD', MOD: 'MOD',
    ADMIN: 'ADMIN',
    SUPERADMIN: 'SUPER_ADMIN', SUPER_ADMIN: 'SUPER_ADMIN',
    COMMISSOR: 'ELITE', CHIEF_COMMISSOR: 'ELITE', ELITE: 'ELITE',
    INSTRUCTOR: 'GUARDIAN', GUARDIAN: 'GUARDIAN',
    COOWNER: 'COOWNER', CO_OWNER: 'COOWNER',
    OWNER: 'OWNER',
    DEVELOPER: 'DEVELOPER'
  };

  const byId = Object.freeze(Object.fromEntries(ranks.map(rank => [rank.id, Object.freeze(rank)])));

  function normalize(value) {
    const key = String(value == null ? '' : value).trim().toUpperCase().replace(/[\\s-]+/g, '_');
    return aliases[key] || 'USER';
  }

  function get(value) {
    return byId[normalize(value)];
  }

  function label(value) {
    return get(value).label;
  }

  function icon(value) {
    return get(value).icon;
  }

  function isStaff(value) {
    return ['staff', 'senior-staff', 'leadership', 'system'].includes(get(value).kind);
  }

  const catalog = Object.freeze({
    ranks: Object.freeze(ranks.map(rank => Object.freeze(rank))),
    byId,
    aliases: Object.freeze(aliases),
    normalize,
    get,
    label,
    icon,
    isStaff
  });

  root.MCRankCatalog = catalog;
  if (typeof module !== 'undefined' && module.exports) module.exports = catalog;
})(typeof window !== 'undefined' ? window : globalThis);
