// Nextcloud ist die einzige Benutzerverwaltung.
// Rolle und Wohnungen werden aus den Nextcloud-Gruppen abgeleitet:
//   NC_GROUP_ADMIN       (Standard: admin)          → Rolle admin, sieht alles
//   NC_GROUP_TENANT      (Standard: Mietende)       → Rolle tenant
//   NC_GROUP_OWNER       (Standard: WEG-Angehörige) → Rolle owner
//   NC_GROUP_APARTMENTS  (Standard: OG:2,EG:3)      → Gruppe → Wohnungs-ID
// Shared Secret mit der Nextcloud-App: NC_APP_SECRET = 'smartmeter_nc_app_secret' in config.php.
const crypto = require('crypto');
const fetch = require('node-fetch');

function groupConfig() {
  const apartments = {};
  for (const part of (process.env.NC_GROUP_APARTMENTS || 'OG:2,EG:3').split(',')) {
    const [gid, id] = part.split(':').map((s) => (s || '').trim());
    if (gid && /^\d+$/.test(id)) apartments[gid] = parseInt(id, 10);
  }
  return {
    admin: process.env.NC_GROUP_ADMIN || 'admin',
    tenant: process.env.NC_GROUP_TENANT || 'Mietende',
    owner: process.env.NC_GROUP_OWNER || 'WEG-Angehörige',
    apartments,
  };
}

/** Alle Gruppen, die für das Smartmeter relevant sind. */
function relevantGroups() {
  const c = groupConfig();
  return [c.admin, c.tenant, c.owner, ...Object.keys(c.apartments)];
}

/**
 * Leitet Rolle und Wohnungen aus den Gruppen-IDs ab.
 * Admin hat Vorrang, dann Mieter, dann Eigentümer. Ohne passende Gruppe: role = null.
 */
function deriveAccess(groups) {
  const c = groupConfig();
  const g = new Set(Array.isArray(groups) ? groups : []);
  let role = null;
  if (g.has(c.admin)) role = 'admin';
  else if (g.has(c.tenant)) role = 'tenant';
  else if (g.has(c.owner)) role = 'owner';
  const apartments = [...new Set(
    Object.entries(c.apartments).filter(([gid]) => g.has(gid)).map(([, id]) => id)
  )].sort((a, b) => a - b);
  return { role, apartments };
}

function hmac(data) {
  return crypto.createHmac('sha256', process.env.NC_APP_SECRET || '').update(data).digest('hex');
}

/** Konstantzeit-Vergleich zweier Hex-Signaturen; false bei ungültigem Format. */
function safeEqualHex(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  if (!/^[0-9a-f]{64}$/i.test(a) || !/^[0-9a-f]{64}$/i.test(b)) return false;
  return crypto.timingSafeEqual(Buffer.from(a, 'hex'), Buffer.from(b, 'hex'));
}

/**
 * Holt die aktuellen Mitglieder der relevanten Gruppen von der Nextcloud-App
 * (signierte Anfrage, kein Admin-Passwort nötig).
 * Rückgabe: { uid: { uid, name, email, enabled, groups } } oder null bei Fehler.
 */
async function fetchMembers() {
  const base = (process.env.NEXTCLOUD_URL || 'https://cloud.example.com').trim().replace(/\/+$/, '');
  if (!process.env.NC_APP_SECRET) {
    console.error('NC-Verzeichnis: NC_APP_SECRET fehlt');
    return null;
  }
  const ts = Math.floor(Date.now() / 1000);
  const groups = relevantGroups().join(',');
  const sig = hmac(`members:${ts}:${groups}`);
  const url = `${base}/index.php/apps/smartmeter_dashboard/api/members?ts=${ts}&groups=${encodeURIComponent(groups)}&sig=${sig}`;
  try {
    const res = await fetch(url, { timeout: 10000, headers: { Accept: 'application/json' } });
    if (!res.ok) {
      console.error(`NC-Verzeichnis: HTTP ${res.status}`);
      return null;
    }
    const data = await res.json();
    return data && typeof data.members === 'object' ? data.members : null;
  } catch (err) {
    console.error('NC-Verzeichnis nicht erreichbar:', err.code || err.type || 'Fehler');
    return null;
  }
}

function isPlaceholderEmail(email) {
  return !email || !email.trim() || email.trim().endsWith('@example.com');
}

/**
 * Empfänger der Verbrauchsberichte für eine Wohnung:
 * Rolle tenant (laut aktuellen Nextcloud-Gruppen), Konto aktiv, Wohnung passt,
 * Empfang aktiviert, E-Mail vorhanden. Name und E-Mail kommen aus Nextcloud.
 * Ist Nextcloud nicht erreichbar, wird auf den zuletzt gespeicherten Stand
 * zurückgegriffen (Rolle tenant + apartment_id in der lokalen DB).
 */
async function getReportRecipients(dbUsers, apartmentId, isAllowed = () => true) {
  const candidates = dbUsers.filter((u) => u.receive_consumption_reports === 1 && isAllowed(u));
  const members = await fetchMembers();

  if (!members) {
    console.warn('Berichtsempfänger: Nextcloud nicht erreichbar – verwende gespeicherten Stand');
    return candidates.filter((u) =>
      u.role === 'tenant' && u.apartment_id === apartmentId && !isPlaceholderEmail(u.email));
  }

  const result = [];
  for (const u of candidates) {
    const m = u.nextcloud_username ? members[u.nextcloud_username] : null;
    if (!m || !m.enabled) continue;
    const { role, apartments } = deriveAccess(m.groups);
    if (role !== 'tenant' || !apartments.includes(apartmentId)) continue;
    const email = isPlaceholderEmail(m.email) ? null : m.email.trim();
    if (!email) continue;
    result.push({ ...u, email, name: (m.name || '').trim() || u.name });
  }
  return result;
}

module.exports = {
  groupConfig,
  relevantGroups,
  deriveAccess,
  hmac,
  safeEqualHex,
  fetchMembers,
  isPlaceholderEmail,
  getReportRecipients,
};
