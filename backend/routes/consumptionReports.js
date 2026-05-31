const express = require('express');
const router = express.Router();
const { dbFunctions } = require('../database');
const { authenticateToken, requireRole, checkApartmentAccess } = require('../auth');
const { generateMonthlyReport } = require('../services/reportService');
const { sendConsumptionReport, sendTestEmail, isUserAllowedToReceiveReports } = require('../services/emailService');

/**
 * GET /api/reports/preview/:apartmentId/:year/:month
 * Vorschau eines Monatsberichts
 */
router.get('/reports/preview/:apartmentId/:year/:month', 
  authenticateToken, 
  checkApartmentAccess,
  (req, res) => {
    try {
      const apartmentId = parseInt(req.params.apartmentId);
      const year = parseInt(req.params.year);
      const month = parseInt(req.params.month);

      const report = generateMonthlyReport(apartmentId, year, month);

      if (!report) {
        return res.status(404).json({ 
          error: 'Keine Daten verfügbar',
          message: 'Für diesen Monat liegen keine Verbrauchsdaten vor'
        });
      }

      const apartment = dbFunctions.getApartmentById.get(apartmentId);

      res.json({
        apartment,
        report
      });
    } catch (error) {
      console.error('Fehler beim Generieren der Vorschau:', error);
      res.status(500).json({ error: 'Serverfehler' });
    }
  }
);

/**
 * POST /api/reports/send/:apartmentId/:year/:month
 * Bericht manuell versenden
 */
router.post('/reports/send/:apartmentId/:year/:month',
  authenticateToken,
  requireRole('admin', 'owner'),
  async (req, res) => {
    try {
      const apartmentId = parseInt(req.params.apartmentId);
      const year = parseInt(req.params.year);
      const month = parseInt(req.params.month);

      const report = generateMonthlyReport(apartmentId, year, month);

      if (!report) {
        return res.status(404).json({ 
          error: 'Keine Daten verfügbar',
          message: `Für ${month}/${year} liegen keine Verbrauchsdaten vor`
        });
      }

      const apartment = dbFunctions.getApartmentById.get(apartmentId);
      
      // Alle Benutzer für diese Wohnung
      const allUsers = dbFunctions.getAllUsers.all()
        .filter(u => u.apartment_id === apartmentId);
      
      console.log('Alle Benutzer für Wohnung:', allUsers);
      
      // Finde Benutzer mit aktivierten Berichten (Allowlist während Testphase berücksichtigen)
      const users = allUsers.filter(u => {
        // Empfänger braucht entweder eine DB-Adresse oder einen NC-Account
        // (E-Mail wird in sendConsumptionReport bevorzugt aus Nextcloud aufgelöst).
        const hasRecipient = !!u.email || !!u.nextcloud_username;
        const reportsEnabled = u.receive_consumption_reports === 1;
        const allowed = isUserAllowedToReceiveReports(u);

        console.log(`User ${u.username}: recipient=${hasRecipient}, reports=${u.receive_consumption_reports}, allowlist=${allowed}`);

        return hasRecipient && reportsEnabled && allowed;
      });

      if (users.length === 0) {
        return res.status(400).json({
          error: 'Keine Empfänger',
          message: 'Keine Benutzer mit aktivierten Berichten für diese Wohnung gefunden',
          debug: {
            apartment_id: apartmentId,
            users_in_apartment: allUsers.length,
            users_with_reports: users.length,
            all_users_details: allUsers.map(u => ({
              username: u.username,
              email: u.email,
              receive_consumption_reports: u.receive_consumption_reports
            }))
          }
        });
      }

      const results = [];
      for (const user of users) {
        console.log(`Sende Bericht an ${user.email}...`);
        const result = await sendConsumptionReport(user, apartment, report);
        results.push({ 
          user: user.username, 
          email: user.email,
          ...result 
        });
      }

      res.json({
        message: 'Berichte versendet',
        sent_to: users.length,
        results
      });
    } catch (error) {
      console.error('Fehler beim Versenden:', error);
      res.status(500).json({ 
        error: 'Serverfehler',
        message: error.message
      });
    }
  }
);

/**
 * POST /api/reports/send-all/:year/:month
 * Alle Berichte für einen Monat versenden
 */
router.post('/reports/send-all/:year/:month',
  authenticateToken,
  requireRole('admin'),
  async (req, res) => {
    try {
      const year = parseInt(req.params.year);
      const month = parseInt(req.params.month);

      const apartments = dbFunctions.getAllApartments.all();
      const allResults = [];

      for (const apartment of apartments) {
        const report = generateMonthlyReport(apartment.id, year, month);
        
        if (!report) {
          allResults.push({
            apartment: apartment.name,
            status: 'skipped',
            reason: 'Keine Daten verfügbar'
          });
          continue;
        }

        const users = dbFunctions.getAllUsers.all()
          .filter(u =>
            u.apartment_id === apartment.id &&
            (u.email || u.nextcloud_username) &&
            u.receive_consumption_reports === 1 &&
            isUserAllowedToReceiveReports(u)
          );

        if (users.length === 0) {
          allResults.push({
            apartment: apartment.name,
            status: 'skipped',
            reason: 'Keine Empfänger'
          });
          continue;
        }

        for (const user of users) {
          const result = await sendConsumptionReport(user, apartment, report);
          allResults.push({
            apartment: apartment.name,
            user: user.username,
            ...result
          });
        }
      }

      res.json({
        message: 'Massenversand abgeschlossen',
        results: allResults
      });
    } catch (error) {
      console.error('Fehler beim Massenversand:', error);
      res.status(500).json({ error: 'Serverfehler' });
    }
  }
);

/**
 * POST /api/reports/test-email
 * Test-E-Mail versenden
 */
router.post('/reports/test-email',
  authenticateToken,
  requireRole('admin'),
  async (req, res) => {
    try {
      const { email } = req.body;
      
      if (!email) {
        return res.status(400).json({ error: 'E-Mail-Adresse erforderlich' });
      }

      await sendTestEmail(email);
      
      res.json({ 
        success: true,
        message: `Test-E-Mail wurde an ${email} gesendet`
      });
    } catch (error) {
      console.error('Fehler beim Test-E-Mail-Versand:', error);
      res.status(500).json({ 
        error: 'E-Mail-Versand fehlgeschlagen',
        message: error.message
      });
    }
  }
);

module.exports = router;