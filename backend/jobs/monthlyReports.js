const cron = require('node-cron');
const { dbFunctions } = require('../database');
const { generateMonthlyReport } = require('../services/reportService');
const { sendConsumptionReport, isUserAllowedToReceiveReports } = require('../services/emailService');

// Frühestes Datum für den automatischen Versand (inklusiv)
const SEND_START_DATE = new Date('2026-06-01');

function startMonthlyReportJob() {
  // Jeden Monat am 1. um 08:00 Uhr
  cron.schedule('0 8 1 * *', async () => {
    const now = new Date();

    if (now < SEND_START_DATE) {
      console.log(`Monatlicher Berichtsversand übersprungen – Startdatum ${SEND_START_DATE.toISOString().slice(0, 10)} noch nicht erreicht.`);
      return;
    }

    console.log('Starte monatlichen Berichtsversand...');

    const lastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const year  = lastMonth.getFullYear();
    const month = lastMonth.getMonth() + 1;

    const apartments = dbFunctions.getAllApartments.all();

    for (const apartment of apartments) {
      try {
        const report = generateMonthlyReport(apartment.id, year, month);

        if (!report) {
          console.log(`Keine Daten für ${apartment.name}`);
          continue;
        }

        // Nutzer mit aktiviertem Empfang und Wohnungszuordnung —
        // E-Mail-Adresse wird in sendConsumptionReport dynamisch per NC-Lookup aufgelöst
        const users = dbFunctions.getAllUsers.all().filter(u =>
          u.apartment_id === apartment.id &&
          u.receive_consumption_reports === 1 &&
          (u.email || u.nextcloud_username) &&
          isUserAllowedToReceiveReports(u)
        );

        for (const user of users) {
          await sendConsumptionReport(user, apartment, report);
          await new Promise(resolve => setTimeout(resolve, 2000));
        }
      } catch (error) {
        console.error(`Fehler bei ${apartment.name}:`, error);
      }
    }

    console.log('Monatlicher Berichtsversand abgeschlossen');
  });

  console.log(`Monatlicher Berichts-Job gestartet (jeden 1. des Monats um 08:00 Uhr, aktiv ab ${SEND_START_DATE.toISOString().slice(0, 10)})`);
}

module.exports = { startMonthlyReportJob };
