const express = require('express');
const router = express.Router();
const crypto = require('crypto');
const { dbFunctions } = require('../database');
const { hashPassword } = require('../auth');
const nodemailer = require('nodemailer');
const { loginValidator, emailValidator, meterReadingValidator } = require('../middleware/validators');

// In-Memory Token Store (für Production sollte das in der DB sein)
const resetTokens = new Map();

// E-Mail Transporter
const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: parseInt(process.env.SMTP_PORT),
  secure: process.env.SMTP_PORT === '465',
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASSWORD
  }
});

/**
 * POST /auth/forgot-password
 * Passwort-Reset anfordern
 */
router.post('/forgot-password', emailValidator, async (req, res) => {
  try {
    const { email } = req.body;
    
    if (!email) {
      return res.status(400).json({ 
        error: 'E-Mail-Adresse erforderlich' 
      });
    }
    
    // Suche Benutzer mit dieser E-Mail
    const users = dbFunctions.getAllUsers.all();
    const user = users.find(u => u.email && u.email.toLowerCase() === email.toLowerCase());
    
    // Aus Sicherheitsgründen immer "Erfolg" zurückgeben, auch wenn E-Mail nicht existiert
    if (!user) {
      console.log(`Passwort-Reset für nicht existierende E-Mail angefordert: ${email}`);
      return res.json({ 
        success: true,
        message: 'Falls ein Account mit dieser E-Mail existiert, wurde ein Reset-Link versendet.'
      });
    }
    
    // Generiere Reset-Token
    const token = crypto.randomBytes(32).toString('hex');
    const expires = Date.now() + 3600000; // 1 Stunde
    
    resetTokens.set(token, {
      userId: user.id,
      email: user.email,
      expires: expires
    });
    
    // Sende E-Mail
    const resetUrl = `${process.env.FRONTEND_URL || 'http://localhost:5173'}/reset-password?token=${token}`;
    
    const mailOptions = {
      from: `"Smart Meter System" <${process.env.SMTP_USER}>`,
      to: user.email,
      subject: 'Passwort zurücksetzen - Smart Meter Dashboard',
      html: `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <style>
    body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
    .container { max-width: 600px; margin: 0 auto; padding: 20px; }
    .header { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 30px; text-align: center; border-radius: 10px 10px 0 0; }
    .content { background: #f9f9f9; padding: 30px; border-radius: 0 0 10px 10px; }
    .button { display: inline-block; padding: 15px 30px; background: #667eea; color: white; text-decoration: none; border-radius: 8px; font-weight: bold; margin: 20px 0; }
    .warning { background: #fff3cd; border-left: 4px solid #ffc107; padding: 15px; margin: 20px 0; }
    .footer { text-align: center; margin-top: 30px; font-size: 12px; color: #666; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>Passwort zurücksetzen</h1>
    </div>
    
    <div class="content">
      <p>Hallo ${user.name},</p>
      
      <p>Sie haben eine Anfrage zum Zurücksetzen Ihres Passworts gestellt.</p>
      
      <p>Klicken Sie auf den folgenden Button, um ein neues Passwort festzulegen:</p>
      
      <div style="text-align: center;">
        <a href="${resetUrl}" class="button">Passwort zurücksetzen</a>
      </div>
      
      <p>Oder kopieren Sie diesen Link in Ihren Browser:</p>
      <p style="word-break: break-all; background: #fff; padding: 10px; border-radius: 5px; font-size: 12px;">
        ${resetUrl}
      </p>
      
      <div class="warning">
        <strong>Wichtig:</strong> Dieser Link ist nur 1 Stunde gültig.
      </div>
      
      <p style="margin-top: 30px; font-size: 14px; color: #666;">
        Falls Sie diese Anfrage nicht gestellt haben, ignorieren Sie diese E-Mail. 
        Ihr Passwort bleibt unverändert.
      </p>
      
      <div class="footer">
        <p>Smart Meter Dashboard - Musterhaus</p>
        <p>Diese E-Mail wurde automatisch generiert.</p>
      </div>
    </div>
  </div>
</body>
</html>
      `
    };
    
    await transporter.sendMail(mailOptions);
    
    console.log(`Passwort-Reset-Link an ${user.email} gesendet`);
    
    res.json({ 
      success: true,
      message: 'Falls ein Account mit dieser E-Mail existiert, wurde ein Reset-Link versendet.'
    });
    
  } catch (error) {
    console.error('Fehler bei Passwort-Reset-Anfrage:', error);
    res.status(500).json({ 
      error: 'Serverfehler',
      message: 'Passwort-Reset konnte nicht durchgeführt werden'
    });
  }
});

/**
 * POST /auth/reset-password
 * Passwort mit Token zurücksetzen
 */
router.post('/reset-password', async (req, res) => {
  try {
    const { token, newPassword } = req.body;
    
    if (!token || !newPassword) {
      return res.status(400).json({ 
        error: 'Token und neues Passwort erforderlich' 
      });
    }
    
    // Validiere Token
    const resetData = resetTokens.get(token);
    
    if (!resetData) {
      return res.status(400).json({ 
        error: 'Ungültiger oder abgelaufener Reset-Link',
        message: 'Bitte fordern Sie einen neuen Reset-Link an.'
      });
    }
    
    if (Date.now() > resetData.expires) {
      resetTokens.delete(token);
      return res.status(400).json({ 
        error: 'Reset-Link abgelaufen',
        message: 'Der Link ist nur 1 Stunde gültig. Bitte fordern Sie einen neuen an.'
      });
    }
    
    // Passwort-Validierung
    if (newPassword.length < 6) {
      return res.status(400).json({ 
        error: 'Passwort zu kurz',
        message: 'Das Passwort muss mindestens 6 Zeichen lang sein.'
      });
    }
    
    // Setze neues Passwort
    const hashedPassword = hashPassword(newPassword);
    dbFunctions.updateUserPassword.run(hashedPassword, resetData.userId);
    
    // Lösche Token
    resetTokens.delete(token);
    
    console.log(`Passwort erfolgreich zurückgesetzt für User ID ${resetData.userId}`);
    
    res.json({ 
      success: true,
      message: 'Passwort erfolgreich zurückgesetzt. Sie können sich jetzt anmelden.'
    });
    
  } catch (error) {
    console.error('Fehler beim Passwort-Reset:', error);
    res.status(500).json({ 
      error: 'Serverfehler',
      message: 'Passwort konnte nicht zurückgesetzt werden'
    });
  }
});

/**
 * GET /auth/verify-reset-token
 * Prüfe ob Token gültig ist
 */
router.get('/verify-reset-token', (req, res) => {
  try {
    const token = req.query.token;
    
    if (!token) {
      return res.status(400).json({ valid: false });
    }
    
    const resetData = resetTokens.get(token);
    
    if (!resetData || Date.now() > resetData.expires) {
      return res.json({ valid: false });
    }
    
    res.json({ valid: true });
    
  } catch (error) {
    console.error('Fehler bei Token-Verifizierung:', error);
    res.json({ valid: false });
  }
});

// Cleanup alter Tokens (läuft alle 10 Minuten)
setInterval(() => {
  const now = Date.now();
  for (const [token, data] of resetTokens.entries()) {
    if (now > data.expires) {
      resetTokens.delete(token);
    }
  }
}, 600000);

module.exports = router;