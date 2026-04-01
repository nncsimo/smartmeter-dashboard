const cron = require('node-cron');
const { dbFunctions } = require('../database');
const { generateMonthlyReport } = require('../services/reportService');
const { sendConsumptionReport } = require('../services/emailService');

function startMonthlyReportJob() {
  // Jeden Monat am 1. um 08:00 Uhr
  cron.schedule('0 8 1 * *', async () => {
    console.log('Starte monatlichen Berichtsversand...');
    
    const now = new Date();
    const lastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const year = lastMonth.getFullYear();
    const month = lastMonth.getMonth() + 1;

    const apartments = dbFunctions.getAllApartments.all();

    for (const apartment of apartments) {
      try {
        const report = generateMonthlyReport(apartment.id, year, month);
        
        if (!report) {
          console.log(`Keine Daten für ${apartment.name}`);
          continue;
        }

        const users = dbFunctions.getAllUsers.all()
          .filter(u => 
            u.apartment_id === apartment.id && 
            u.email && 
            u.receive_consumption_reports === 1
          );

        for (const user of users) {
          await sendConsumptionReport(user, apartment, report);
          // Warte 2 Sekunden zwischen E-Mails
          await new Promise(resolve => setTimeout(resolve, 2000));
        }
      } catch (error) {
        console.error(`Fehler bei ${apartment.name}:`, error);
      }
    }

    console.log('Monatlicher Berichtsversand abgeschlossen');
  });

  console.log('Monatlicher Berichts-Job gestartet (jeden 1. des Monats um 08:00 Uhr)');
}

module.exports = { startMonthlyReportJob };