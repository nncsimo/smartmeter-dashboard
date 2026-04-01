const { dbFunctions } = require('../database');

function generateMonthlyTestData() {
  const apartmentId = 1;
  const readings = [];
  
  // Startdatum: vor 2 Jahren
  const startDate = new Date();
  startDate.setFullYear(startDate.getFullYear() - 2);
  startDate.setDate(1);
  startDate.setHours(0, 0, 0, 0);
  
  // Startwerte
  let heatValue = 5000; // Start bei 5000 kWh
  let waterColdValue = 100; // Start bei 100 m³
  let waterHotValue = 50; // Start bei 50 m³
  
  const currentDate = new Date();
  let date = new Date(startDate);
  
  while (date <= currentDate) {
    const month = date.getMonth() + 1;
    const year = date.getFullYear();
    const isWinterMonth = month >= 11 || month <= 3; // Nov-März
    
    // Monatlicher Verbrauch (realistisch schwankend)
    const heatConsumption = isWinterMonth 
      ? 150 + Math.random() * 100  // Winter: 150-250 kWh
      : 30 + Math.random() * 40;   // Sommer: 30-70 kWh
    
    const waterColdConsumption = 2.5 + Math.random() * 1.5; // 2.5-4 m³
    const waterHotConsumption = 1.2 + Math.random() * 0.8;  // 1.2-2 m³
    
    // Monatserster
    const firstDay = new Date(year, month - 1, 1, 8, 0, 0);
    readings.push({
      apartment_id: apartmentId,
      meter_type: 'heat',
      value: heatValue,
      unit: 'kWh',
      timestamp: firstDay.toISOString()
    });
    readings.push({
      apartment_id: apartmentId,
      meter_type: 'water_cold',
      value: waterColdValue,
      unit: 'm³',
      timestamp: firstDay.toISOString()
    });
    readings.push({
      apartment_id: apartmentId,
      meter_type: 'water_hot',
      value: waterHotValue,
      unit: 'm³',
      timestamp: firstDay.toISOString()
    });
    
    // Mitte des Monats (optional, für bessere Daten)
    const midMonth = new Date(year, month - 1, 15, 14, 0, 0);
    readings.push({
      apartment_id: apartmentId,
      meter_type: 'heat',
      value: heatValue + (heatConsumption * 0.5),
      unit: 'kWh',
      timestamp: midMonth.toISOString()
    });
    readings.push({
      apartment_id: apartmentId,
      meter_type: 'water_cold',
      value: waterColdValue + (waterColdConsumption * 0.5),
      unit: 'm³',
      timestamp: midMonth.toISOString()
    });
    readings.push({
      apartment_id: apartmentId,
      meter_type: 'water_hot',
      value: waterHotValue + (waterHotConsumption * 0.5),
      unit: 'm³',
      timestamp: midMonth.toISOString()
    });
    
    // Monatsende
    const daysInMonth = new Date(year, month, 0).getDate();
    const lastDay = new Date(year, month - 1, daysInMonth, 23, 30, 0);
    
    heatValue += heatConsumption;
    waterColdValue += waterColdConsumption;
    waterHotValue += waterHotConsumption;
    
    readings.push({
      apartment_id: apartmentId,
      meter_type: 'heat',
      value: heatValue,
      unit: 'kWh',
      timestamp: lastDay.toISOString()
    });
    readings.push({
      apartment_id: apartmentId,
      meter_type: 'water_cold',
      value: waterColdValue,
      unit: 'm³',
      timestamp: lastDay.toISOString()
    });
    readings.push({
      apartment_id: apartmentId,
      meter_type: 'water_hot',
      value: waterHotValue,
      unit: 'm³',
      timestamp: lastDay.toISOString()
    });
    
    // Nächster Monat
    date.setMonth(date.getMonth() + 1);
  }
  
  return readings;
}

// Daten generieren und einfügen
console.log('Generiere Testdaten für Wohnung 1...');
const readings = generateMonthlyTestData();

console.log(`Generiert: ${readings.length} Messwerte`);
console.log('Füge Daten in Datenbank ein...');

let inserted = 0;
let errors = 0;

readings.forEach((reading, index) => {
  try {
    dbFunctions.insertReading.run(
      reading.apartment_id,
      reading.meter_type,
      reading.value,
      reading.unit,
      reading.timestamp
    );
    inserted++;
    
    if ((index + 1) % 10 === 0) {
      process.stdout.write(`\rFortschritt: ${index + 1}/${readings.length}`);
    }
  } catch (error) {
    errors++;
    console.error(`\nFehler bei Eintrag ${index + 1}:`, error.message);
  }
});

console.log(`\n\nAbgeschlossen!`);
console.log(`Erfolgreich: ${inserted}`);
console.log(`Fehler: ${errors}`);

// Zeige Zusammenfassung
const stats = dbFunctions.getReadingsCountByApartment.get(1);
console.log(`\nWohnung 1 hat jetzt ${stats.count} Messwerte in der Datenbank.`);

// Zeige ersten und letzten Wert
const allReadings = dbFunctions.getReadingsByApartment.all(1, 1000);
const heatReadings = allReadings.filter(r => r.meter_type === 'heat');
if (heatReadings.length > 0) {
  heatReadings.sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));
  console.log(`\nErster Wärmewert: ${heatReadings[0].value} kWh am ${heatReadings[0].timestamp}`);
  console.log(`Letzter Wärmewert: ${heatReadings[heatReadings.length - 1].value} kWh am ${heatReadings[heatReadings.length - 1].timestamp}`);
}