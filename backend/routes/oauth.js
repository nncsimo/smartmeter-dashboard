const express = require('express');
const crypto = require('crypto');
const fetch = require('node-fetch');
const { generateToken } = require('../auth');
const { dbFunctions } = require('../database');

const router = express.Router();

// Short-lived in-memory stores
const pendingStates = new Map(); // state → true (CSRF prevention, 10 min TTL)
const pendingCodes = new Map();  // code → { token, user } (exchange codes, 60s TTL)

function storeWithTTL(map, key, value, ttlMs) {
  map.set(key, value);
  setTimeout(() => map.delete(key), ttlMs);
}

// GET /auth/nextcloud — start OAuth2 flow, redirect to Nextcloud login
router.get('/nextcloud', (req, res) => {
  const { NEXTCLOUD_URL, OAUTH_CLIENT_ID, OAUTH_REDIRECT_URI } = process.env;

  if (!NEXTCLOUD_URL || !OAUTH_CLIENT_ID || !OAUTH_REDIRECT_URI) {
    return res.status(503).json({ error: 'Nextcloud OAuth2 ist nicht konfiguriert' });
  }

  const state = crypto.randomBytes(16).toString('hex');
  storeWithTTL(pendingStates, state, true, 10 * 60 * 1000);

  const params = new URLSearchParams({
    response_type: 'code',
    client_id: OAUTH_CLIENT_ID,
    redirect_uri: OAUTH_REDIRECT_URI,
    state,
  });

  res.redirect(`${NEXTCLOUD_URL}/index.php/apps/oauth2/authorize?${params}`);
});

// GET /auth/nextcloud/callback — Nextcloud redirects here after login
router.get('/nextcloud/callback', async (req, res) => {
  const { NEXTCLOUD_URL, OAUTH_CLIENT_ID, OAUTH_CLIENT_SECRET, OAUTH_REDIRECT_URI } = process.env;
  const frontendUrl = process.env.FRONTEND_URL || 'https://smartmeter.example.com';
  const { code, state } = req.query;

  if (!state || !pendingStates.has(state)) {
    return res.redirect(`${frontendUrl}/?oauth_error=invalid_state`);
  }
  pendingStates.delete(state);

  if (!code) {
    return res.redirect(`${frontendUrl}/?oauth_error=no_code`);
  }

  try {
    // Exchange authorization code for access token
    const tokenRes = await fetch(`${NEXTCLOUD_URL}/index.php/apps/oauth2/api/v1/token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        code,
        redirect_uri: OAUTH_REDIRECT_URI,
        client_id: OAUTH_CLIENT_ID,
        client_secret: OAUTH_CLIENT_SECRET,
      }),
    });

    if (!tokenRes.ok) {
      console.error('OAuth: Token-Austausch fehlgeschlagen:', await tokenRes.text());
      return res.redirect(`${frontendUrl}/?oauth_error=token_failed`);
    }

    const tokenData = await tokenRes.json();
    const nextcloudUsername = tokenData.user_id;

    if (!nextcloudUsername) {
      return res.redirect(`${frontendUrl}/?oauth_error=no_user`);
    }

    // Look up the smartmeter user linked to this Nextcloud account
    const user = dbFunctions.getUserByNextcloudUsername.get(nextcloudUsername);

    if (!user) {
      console.log(`OAuth: Nextcloud-Benutzer "${nextcloudUsername}" hat keinen Smartmeter-Account`);
      return res.redirect(`${frontendUrl}/?oauth_error=not_authorized`);
    }

    dbFunctions.updateLastLogin.run(user.id);

    const jwtToken = generateToken(user);
    const userInfo = {
      id: user.id,
      username: user.username,
      role: user.role,
      apartment_id: user.apartment_id,
      name: user.name,
      email: user.email,
      must_change_password: user.must_change_password === 1,
    };

    // Store JWT under a short-lived one-time code — keeps JWT out of URLs and server logs
    const exchangeCode = crypto.randomBytes(24).toString('hex');
    storeWithTTL(pendingCodes, exchangeCode, { token: jwtToken, user: userInfo }, 60 * 1000);

    console.log(`OAuth: Login erfolgreich — "${nextcloudUsername}" → "${user.username}" (${user.role})`);
    res.redirect(`${frontendUrl}/?oauth_code=${exchangeCode}`);

  } catch (err) {
    console.error('OAuth: Callback-Fehler:', err);
    res.redirect(`${frontendUrl}/?oauth_error=server_error`);
  }
});

// POST /auth/nc-app — Nextcloud app auth bridge
// The Nextcloud PHP app generates an HMAC token signed with a shared secret.
// This endpoint validates it and issues a JWT, so no user interaction is needed.
//
// Required env var: NC_APP_SECRET (must match 'smartmeter_nc_app_secret' in Nextcloud config.php)
// Token expires after 60 seconds (clock-skew tolerance built in).
router.post('/nc-app', (req, res) => {
  const { username, token, timestamp } = req.body;

  if (!username || !token || !timestamp) {
    return res.status(400).json({ error: 'username, token and timestamp are required' });
  }

  const secret = process.env.NC_APP_SECRET;
  if (!secret) {
    console.error('NC_APP_SECRET is not configured');
    return res.status(503).json({ error: 'App auth is not configured on the server' });
  }

  // Reject tokens older than 60 seconds (prevent replay attacks)
  const age = Math.abs(Math.floor(Date.now() / 1000) - parseInt(timestamp, 10));
  if (age > 60) {
    return res.status(401).json({ error: 'Token expired' });
  }

  // Validate HMAC — must match what PageController.php generated
  const expected = crypto.createHmac('sha256', secret)
    .update(`${username}:${timestamp}`)
    .digest('hex');

  const valid = crypto.timingSafeEqual(
    Buffer.from(token, 'hex'),
    Buffer.from(expected, 'hex')
  );

  if (!valid) {
    return res.status(401).json({ error: 'Invalid token' });
  }

  const user = dbFunctions.getUserByNextcloudUsername.get(username);
  if (!user) {
    return res.status(403).json({ error: `No smartmeter account linked to Nextcloud user "${username}"` });
  }

  dbFunctions.updateLastLogin.run(user.id);

  const jwtToken = generateToken(user);
  const userInfo = {
    id: user.id,
    username: user.username,
    role: user.role,
    apartment_id: user.apartment_id,
    name: user.name,
    email: user.email,
    nextcloud_username: user.nextcloud_username,
    must_change_password: user.must_change_password === 1,
  };

  console.log(`NC-App auth: "${username}" → "${user.username}" (${user.role})`);
  res.json({ token: jwtToken, user: userInfo });
});

// POST /auth/nextcloud/exchange — frontend exchanges one-time code for JWT
router.post('/nextcloud/exchange', (req, res) => {
  const { code } = req.body;

  if (!code || !pendingCodes.has(code)) {
    return res.status(400).json({ error: 'Ungültiger oder abgelaufener Code' });
  }

  const { token, user } = pendingCodes.get(code);
  pendingCodes.delete(code);

  res.json({ success: true, token, user });
});

module.exports = router;
