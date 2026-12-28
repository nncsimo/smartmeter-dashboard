const rateLimit = require('express-rate-limit');

// Login Rate Limiter - verhindert Brute Force
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 Minuten
  max: 5,
  message: { error: 'Zu viele Login-Versuche. Bitte warten Sie 15 Minuten.' },
  standardHeaders: true,
  legacyHeaders: false,
});

// API Rate Limiter
const apiLimiter = rateLimit({
  windowMs: 1 * 60 * 1000, // 1 Minute
  max: 100,
  message: { error: 'Zu viele Anfragen. Bitte verlangsamen Sie.' },
  standardHeaders: true,
  legacyHeaders: false,
});

// NC-App-Anmeldung: jedes Öffnen der App ist eine Anmeldung, daher zählen nur Fehlversuche
const ncAuthLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  skipSuccessfulRequests: true,
  message: { error: 'Zu viele fehlgeschlagene Anmeldungen. Bitte warten Sie 15 Minuten.' },
  standardHeaders: true,
  legacyHeaders: false,
});

// Password Reset Rate Limiter
const passwordResetLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 Stunde
  max: 3,
  message: { error: 'Zu viele Password-Reset-Anfragen. Bitte warten Sie 1 Stunde.' },
  skipSuccessfulRequests: true,
});

// Data API Rate Limiter
const dataLimiter = rateLimit({
  windowMs: 1 * 60 * 1000, // 1 Minute
  max: 60,
  message: { error: 'Zu viele Datenübertragungen. Bitte verlangsamen Sie.' },
  standardHeaders: true,
  legacyHeaders: false,
});

module.exports = {
  loginLimiter,
  ncAuthLimiter,
  apiLimiter,
  passwordResetLimiter,
  dataLimiter
};