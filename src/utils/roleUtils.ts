/**
 * Zentrale Rollen-Hilfsfunktionen für „1. Bundeswiega“
 *
 * WICHTIG:
 * - Supabase Auth setzt `user.role` und `app_metadata.role` intern auf `'authenticated'` / `'anon'`.
 *   Diese internen Session-Rollen werden explizit ignoriert, damit normale Nutzer niemals
 *   versehentlich Sonderrechte erhalten.
 * - Gastspieler (`is_guest = true`, `isGuest = true`, fehlender Account) erhalten niemals
 *   Test- oder Admin-Zugriff.
 */

const SUPABASE_INTERNAL_ROLES = new Set(['authenticated', 'anon', 'service_role']);

export const isExplicitGuestObject = (userOrProfile: any): boolean => {
  if (!userOrProfile || typeof userOrProfile !== 'object') return false;
  return userOrProfile.is_guest === true || userOrProfile.isGuest === true;
};

/**
 * Normalisiert die App-Rolle eines Benutzers oder Profil-Objekts (getrimmt, lowercase).
 * Gibt bei Gästen, null/undefined oder fehlender App-Rolle '' zurück.
 */
export const normalizeUserRole = (userOrProfile: any): string => {
  if (!userOrProfile) return '';

  if (typeof userOrProfile === 'string') {
    const clean = userOrProfile.trim().toLowerCase();
    return SUPABASE_INTERNAL_ROLES.has(clean) ? '' : clean;
  }

  if (typeof userOrProfile !== 'object') return '';

  if (isExplicitGuestObject(userOrProfile)) {
    return '';
  }

  const candidates = [
    userOrProfile.appRole,
    userOrProfile.app_role,
    userOrProfile.profileRole,
    userOrProfile.profile?.role,
    userOrProfile.role,
    userOrProfile.user_metadata?.role,
    userOrProfile.metadata?.role
  ];

  const validRoles: string[] = [];
  for (const candidate of candidates) {
    if (typeof candidate !== 'string') continue;
    const clean = candidate.trim().toLowerCase();
    if (!clean || SUPABASE_INTERNAL_ROLES.has(clean)) continue;
    validRoles.push(clean);
  }

  if (validRoles.length === 0) return '';

  // Falls z. B. user_metadata.role noch auf 'user' steht, aber profiles.role auf 'admin' oder 'test'
  // hochgestuft wurde (oder umgekehrt), gewinnt die explizite Spezialrolle vor 'user'.
  const privileged = validRoles.find(r => r !== 'user');
  return privileged || validRoles[0];
};

/**
 * Prüft zentral, ob ein Benutzer oder Profil exakt die Rolle `"test"` besitzt.
 * - Case-insensitiv (`"test"`, `"TEST"`, `" Test "`).
 * - Strikt `false` für normale Nutzer (`"user"`), Admins (`"admin"`),
 *   Gäste (`is_guest = true` / `isGuest = true`) sowie `null`/`undefined`.
 */
export const isTestRoleUser = (userOrProfile: any): boolean => {
  if (!userOrProfile || isExplicitGuestObject(userOrProfile)) return false;
  return normalizeUserRole(userOrProfile) === 'test';
};

/**
 * Prüft zentral, ob ein Benutzer oder Profil ein echter Administrator (`"admin"`) ist.
 */
export const isAdminRoleUser = (userOrProfile: any): boolean => {
  if (!userOrProfile || isExplicitGuestObject(userOrProfile)) return false;
  return normalizeUserRole(userOrProfile) === 'admin';
};
