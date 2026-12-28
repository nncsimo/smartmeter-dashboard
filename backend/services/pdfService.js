const PDFDocument = require('pdfkit');
const { dbFunctions } = require('../database');

function generateConsumptionPDF(apartmentId, year, month) {
  return new Promise((resolve, reject) => {
    try {
      const doc = new PDFDocument({ margin: 50 });
      
      const chunks = [];
      doc.on('data', chunk => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);

      // Hole Daten
      const apartment = dbFunctions.getApartmentById.get(apartmentId);
      const startDate = new Date(year, month - 1, 1).toISOString();
      const endDate = new Date(year, month, 0, 23, 59, 59).toISOString();
      const readings = dbFunctions.getReadingsByApartmentAndDateRange.all(apartmentId, startDate, endDate);

      // Berechne Verbrauch
      const consumption = calculateConsumption(readings);
      const monthName = getMonthName(month);

      // PDF Header
      doc.fillColor('#667eea')
         .fontSize(24)
         .text('Verbrauchsbericht', 50, 50);
      
      doc.fillColor('#000')
         .fontSize(12)
         .text(`${apartment.name} - ${monthName} ${year}`, 50, 85);

      // Trennlinie
      doc.moveTo(50, 105)
         .lineTo(550, 105)
         .stroke();

      // Verbrauchsdaten
      let yPosition = 130;

      doc.fontSize(16)
         .text('Verbrauchsübersicht', 50, yPosition);
      
      yPosition += 30;

      // Wärme
      doc.fontSize(12)
         .fillColor('#f5576c')
         .text('Wärmeverbrauch', 50, yPosition);
      doc.fillColor('#000')
         .fontSize(20)
         .text(`${consumption.heat.toFixed(2)} kWh`, 300, yPosition);

      yPosition += 40;

      // Kaltwasser
      doc.fontSize(12)
         .fillColor('#00f2fe')
         .text('Kaltwasserverbrauch', 50, yPosition);
      doc.fillColor('#000')
         .fontSize(20)
         .text(`${consumption.water_cold.toFixed(2)} m³`, 300, yPosition);

      yPosition += 40;

      // Warmwasser
      doc.fontSize(12)
         .fillColor('#fee140')
         .text('Warmwasserverbrauch', 50, yPosition);
      doc.fillColor('#000')
         .fontSize(20)
         .text(`${consumption.water_hot.toFixed(2)} m³`, 300, yPosition);

      yPosition += 60;

      // Detailtabelle
      doc.fontSize(16)
         .text('Zählerstände', 50, yPosition);

      yPosition += 30;

      // Tabellenkopf
      doc.fontSize(10)
         .fillColor('#666');
      
      doc.text('Datum', 50, yPosition);
      doc.text('Zählertyp', 150, yPosition);
      doc.text('Stand', 300, yPosition);
      doc.text('Einheit', 400, yPosition);

      // Linie unter Kopf
      yPosition += 15;
      doc.moveTo(50, yPosition)
         .lineTo(550, yPosition)
         .stroke();

      yPosition += 10;

      // Tabellendaten
      doc.fillColor('#000');
      const limitedReadings = readings.slice(0, 20); // Max 20 Einträge

      limitedReadings.forEach(reading => {
        if (yPosition > 700) {
          doc.addPage();
          yPosition = 50;
        }

        const date = new Date(reading.timestamp).toLocaleDateString('de-DE');
        const typeLabel = getMeterTypeLabel(reading.meter_type);

        doc.fontSize(9)
           .text(date, 50, yPosition)
           .text(typeLabel, 150, yPosition)
           .text(reading.value.toFixed(2), 300, yPosition)
           .text(reading.unit, 400, yPosition);

        yPosition += 20;
      });

      // Footer
      doc.fontSize(8)
         .fillColor('#666')
         .text(
           [`Erstellt am ${new Date().toLocaleDateString('de-DE')}`, 'Smart Meter Dashboard', (process.env.BUILDING_NAME || '').trim()].filter(Boolean).join(' - '),
           50,
           750,
           { align: 'center', width: 500 }
         );

      doc.end();
    } catch (error) {
      reject(error);
    }
  });
}

function calculateConsumption(readings) {
  const consumption = { heat: 0, water_cold: 0, water_hot: 0 };

  ['heat', 'water_cold', 'water_hot'].forEach(type => {
    const typeReadings = readings.filter(r => r.meter_type === type);
    if (typeReadings.length >= 2) {
      typeReadings.sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));
      consumption[type] = typeReadings[typeReadings.length - 1].value - typeReadings[0].value;
    }
  });

  return consumption;
}

function getMonthName(month) {
  const months = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 
                  'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
  return months[month - 1];
}

function getMeterTypeLabel(type) {
  const labels = {
    heat: 'Wärme',
    water_cold: 'Kaltwasser',
    water_hot: 'Warmwasser'
  };
  return labels[type] || type;
}

module.exports = {
  generateConsumptionPDF
};