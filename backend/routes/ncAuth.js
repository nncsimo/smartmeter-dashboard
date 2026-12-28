// POST /auth/nc-app — Anmeldung über die Nextcloud-App (einziger Login-Weg).
//
// Die Nextcloud-App (PageController.php) signiert bei jedem Öffnen ein Payload
//   base64url(JSON { uid, name, email, groups, ts })
// mit HMAC-SHA256 und dem gemeinsamen Geheimnis NC_APP_SECRET.
// Hier wird die Signatur geprüft, das Konto angelegt bzw. aktualisiert
// (Name, E-Mail, Rolle, Wohnungen aus den Nextcloud-Gruppen) und ein JWT ausgegeben.
const express = require('express');
const { dbFunctions, db } = require('../database');
const { generateToken } = require('../auth');
const { deriveAccess, hmac, safeEqualHex, isPlaceholderEmail } = require('../services/ncDirectory');

const router = express.Router();
const MAX_AGE_SECONDS = 60;

const syncUser = db.transaction((p, access) => {
  const tenantApartment = access.role === 'tenant' ? (access.apartments[0] ?? null) : null;
  const email = isPlaceholderEmail(p.email) ? null : p.email.trim();
  const name = (p.name || '').trim() || p.uid;

  let user = dbFunctions.getUserByNextcloudUsername.get(p.uid);
  if (!user) {
    // Benutzername = Nextcloud-UID; bei Kollision mit einem Altkonto Suffix anhängen
    let username = p.uid;
    for (let i = 2; dbFunctions.getUserByUsername.get(username); i++) username = `${p.uid}-${i}`;
    const r = dbFunctions.createNcUser.run(username, access.role, tenantApartment, name, email, p.uid);
    user = dbFunctions.getUserById.get(r.lastInsertRowid);
    console.log(`NC-App auth: Konto angelegt für "${p.uid}" (${access.role})`);
  }

  dbFunctions.syncNcUser.run(name, email ?? user.email, access.role, tenantApartment, user.id);
  dbFunctions.clearUserApartments.run(user.id);
  if (access.role !== 'admin') {
    for (const aptId of access.apartments) dbFunctions.addUserApartment.run(user.id, aptId);
  }
  // Nur Mieter erhalten Verbrauchsberichte per E-Mail
  if (access.role !== 'tenant' && user.receive_consumption_reports === 1) {
    dbFunctions.updateUserPreferences.run(0, user.id);
  }
  dbFunctions.updateLastLogin.run(user.id);
  return dbFunctions.getUserByNextcloudUsername.get(p.uid);
});

router.post('/nc-app', (req, res) => {
  const { payload, token } = req.body || {};

  if (typeof payload !== 'string' || typeof token !== 'string' || payload.length > 8192) {
    return res.status(400).json({ error: 'Ungültige Anmeldedaten. Bitte Seite neu laden.' });
  }
  if (!process.env.NC_APP_SECRET) {
    console.error('NC_APP_SECRET is not configured');
    return res.status(503).json({ error: 'App auth is not configured on the server' });
  }
  if (!safeEqualHex(token, hmac(payload))) {
    return res.status(401).json({ error: 'Invalid token' });
  }

  let p;
  try {
    p = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
  } catch (_) {
    return res.status(400).json({ error: 'Ungültige Anmeldedaten' });
  }
  if (!p || typeof p.uid !== 'string' || !p.uid || !Number.isInteger(p.ts)) {
    return res.status(400).json({ error: 'Ungültige Anmeldedaten' });
  }
  if (Math.abs(Math.floor(Date.now() / 1000) - p.ts) > MAX_AGE_SECONDS) {
    return res.status(401).json({ error: 'Token expired' });
  }

  const access = deriveAccess(p.groups);
  if (!access.role || (access.role !== 'admin' && access.apartments.length === 0)) {
    console.log(`NC-App auth: kein Zugang für "${p.uid}" (Gruppen ohne Smartmeter-Wohnung)`);
    return res.status(403).json({
      error: 'Für Ihr Konto ist keine Wohnung mit Verbrauchsdaten freigeschaltet.',
    });
  }

  let user;
  try {
    user = syncUser(p, access);
  } catch (err) {
    console.error('NC-App auth: Fehler beim Abgleich:', err);
    return res.status(500).json({ error: 'Serverfehler' });
  }

  const jwtToken = generateToken(user);
  console.log(`NC-App auth: "${p.uid}" → ${user.role}, Wohnungen [${access.apartments.join(',')}]`);
  res.json({
    token: jwtToken,
    user: {
      id: user.id,
      username: user.username,
      role: user.role,
      apartment_id: user.apartment_id,
      apartments: user.role === 'admin' ? [] : access.apartments,
      name: user.name,
      email: user.email,
      nextcloud_username: user.nextcloud_username,
      receive_consumption_reports: user.receive_consumption_reports,
    },
  });
});

module.exports = router;
