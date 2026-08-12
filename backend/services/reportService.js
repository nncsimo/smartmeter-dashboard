const { dbFunctions } = require('../database');

function getMonthName(monthString) {
  const months = {
    '01': 'Januar', '02': 'Februar', '03': 'März', '04': 'April',
    '05': 'Mai', '06': 'Juni', '07': 'Juli', '08': 'August',
    '09': 'September', '10': 'Oktober', '11': 'November', '12': 'Dezember'
  };
  const [year, month] = monthString.split('-');
  return `${months[month]} ${year}`;
}

function calculateMonthlyConsumption(apartmentId, year, month) {
  // Format: YYYY-MM
  const monthStr = `${year}-${month.toString().padStart(2, '0')}`;
  
  // Start und Ende des Monats
  const startDate = new Date(year, month - 1, 1).toISOString();
  const endDate = new Date(year, month, 0, 23, 59, 59).toISOString();
  
  const readings = dbFunctions.getReadingsByApartmentAndDateRange.all(
    apartmentId,
    startDate,
    endDate
  );

  if (readings.length === 0) {
    return null;
  }

  // Verbrauch pro Typ berechnen
  const consumption = {
    monthStr,
    monthName: getMonthName(monthStr),
    heat: 0,
    waterCold: 0,
    waterHot: 0,
    // Kennzeichnet, ob für den Typ tatsächlich Messwerte vorlagen (vs. echter Nullverbrauch)
    hasHeat: false,
    hasWaterCold: false,
    hasWaterHot: false
  };

  ['heat', 'water_cold', 'water_hot'].forEach(meterType => {
    const typeReadings = readings.filter(r => r.meter_type === meterType);
    if (typeReadings.length >= 2) {
      // Sortiere nach Timestamp
      typeReadings.sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));
      const firstReading = typeReadings[0].value;
      const lastReading = typeReadings[typeReadings.length - 1].value;

      const diff = lastReading - firstReading;

      if (meterType === 'heat') {
        consumption.heat = diff;
        consumption.hasHeat = true;
      } else if (meterType === 'water_cold') {
        consumption.waterCold = diff;
        consumption.hasWaterCold = true;
      } else if (meterType === 'water_hot') {
        consumption.waterHot = diff;
        consumption.hasWaterHot = true;
      }
    }
  });

  return consumption;
}

function generateMonthlyReport(apartmentId, year, month) {
  const currentMonth = calculateMonthlyConsumption(apartmentId, year, month);
  
  if (!currentMonth) {
    return null;
  }

  // Vormonat
  let prevYear = year;
  let prevMonth = month - 1;
  if (prevMonth === 0) {
    prevMonth = 12;
    prevYear = year - 1;
  }
  const previousMonth = calculateMonthlyConsumption(apartmentId, prevYear, prevMonth);

  // Vorjahr (gleicher Monat)
  const previousYear = calculateMonthlyConsumption(apartmentId, year - 1, month);

  return {
    currentMonth,
    previousMonth,
    previousYear
  };
}

module.exports = {
  generateMonthlyReport,
  calculateMonthlyConsumption
};