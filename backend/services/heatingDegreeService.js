// Gradtagszahlen für Deutschland (Durchschnittswerte)
// Quelle: VDI 3807, Bezugstemperatur 15°C
const HEATING_DEGREE_DAYS = {
  1: 450,   // Januar
  2: 400,   // Februar
  3: 350,   // März
  4: 240,   // April
  5: 120,   // Mai
  6: 30,    // Juni
  7: 10,    // Juli
  8: 15,    // August
  9: 90,    // September
  10: 210,  // Oktober
  11: 330,  // November
  12: 420   // Dezember
};

// Gesamtgradtagszahl pro Jahr
const TOTAL_ANNUAL_GTZ = Object.values(HEATING_DEGREE_DAYS).reduce((a, b) => a + b, 0);

/**
 * Berechnet die Gradtagszahl für einen Monat
 */
function getHeatingDegreeDays(month) {
  return HEATING_DEGREE_DAYS[month] || 0;
}

/**
 * Berechnet die Jahresgradtagszahl
 */
function getAnnualHeatingDegreeDays() {
  return TOTAL_ANNUAL_GTZ;
}

/**
 * Berechnet den Anteil eines Monats am Jahresverbrauch
 * basierend auf Gradtagszahlen
 */
function getMonthlyHeatingFactor(month) {
  return HEATING_DEGREE_DAYS[month] / TOTAL_ANNUAL_GTZ;
}

/**
 * Berechnet erwarteten Monatsverbrauch basierend auf Jahresprognose
 */
function getExpectedMonthlyConsumption(annualConsumption, month) {
  const factor = getMonthlyHeatingFactor(month);
  return annualConsumption * factor;
}

/**
 * Berechnet Jahresprognose basierend auf einem Monatsverbrauch
 */
function projectAnnualFromMonth(monthlyConsumption, month) {
  const factor = getMonthlyHeatingFactor(month);
  if (factor === 0) return 0;
  return monthlyConsumption / factor;
}

/**
 * Berechnet Prognose basierend auf bisherigen Verbrauchsdaten
 */
function calculateYearlyForecast(monthlyData) {
  // monthlyData = [{ month: 1, heat: 450, water_cold: 3.2, water_hot: 1.5 }, ...]
  
  if (!monthlyData || monthlyData.length === 0) {
    return null;
  }

  const currentMonth = new Date().getMonth() + 1;
  const currentYear = new Date().getFullYear();

  // Berechne durchschnittlichen Wärmeverbrauch pro Gradtagszahl
  let totalHeat = 0;
  let totalGTZ = 0;

  monthlyData.forEach(data => {
    totalHeat += data.heat;
    totalGTZ += HEATING_DEGREE_DAYS[data.month];
  });

  if (totalGTZ === 0) {
    return null;
  }

  // kWh pro Gradtagszahl
  const heatPerGTZ = totalHeat / totalGTZ;

  // Hochrechnung auf Jahresverbrauch Wärme
  const projectedAnnualHeat = heatPerGTZ * TOTAL_ANNUAL_GTZ;

  // Wasser: Einfacher Durchschnitt * 12
  const avgWaterCold = monthlyData.reduce((sum, d) => sum + d.water_cold, 0) / monthlyData.length;
  const avgWaterHot = monthlyData.reduce((sum, d) => sum + d.water_hot, 0) / monthlyData.length;
  
  const projectedAnnualWaterCold = avgWaterCold * 12;
  const projectedAnnualWaterHot = avgWaterHot * 12;

  // Monatsprognosen für restliche Monate
  const monthlyForecasts = [];
  
  for (let month = currentMonth; month <= 12; month++) {
    const expectedHeat = heatPerGTZ * HEATING_DEGREE_DAYS[month];
    
    monthlyForecasts.push({
      month,
      monthName: getMonthName(month),
      heat: expectedHeat,
      water_cold: avgWaterCold,
      water_hot: avgWaterHot,
      gtz: HEATING_DEGREE_DAYS[month]
    });
  }

  // Bereits verbrauchte Mengen
  const consumedHeat = monthlyData.reduce((sum, d) => sum + d.heat, 0);
  const consumedWaterCold = monthlyData.reduce((sum, d) => sum + d.water_cold, 0);
  const consumedWaterHot = monthlyData.reduce((sum, d) => sum + d.water_hot, 0);

  // Verbleibende Menge
  const remainingHeat = projectedAnnualHeat - consumedHeat;
  const remainingWaterCold = projectedAnnualWaterCold - consumedWaterCold;
  const remainingWaterHot = projectedAnnualWaterHot - consumedWaterHot;

  return {
    year: currentYear,
    currentMonth,
    dataPointsUsed: monthlyData.length,
    heatPerGTZ,
    
    consumed: {
      heat: consumedHeat,
      water_cold: consumedWaterCold,
      water_hot: consumedWaterHot
    },
    
    projected: {
      heat: projectedAnnualHeat,
      water_cold: projectedAnnualWaterCold,
      water_hot: projectedAnnualWaterHot
    },
    
    remaining: {
      heat: remainingHeat,
      water_cold: remainingWaterCold,
      water_hot: remainingWaterHot
    },
    
    monthlyForecasts,
    
    confidence: calculateConfidence(monthlyData.length)
  };
}

/**
 * Berechnet Konfidenz-Level basierend auf Datenmenge
 */
function calculateConfidence(dataPoints) {
  if (dataPoints >= 6) return 'high';
  if (dataPoints >= 3) return 'medium';
  return 'low';
}

/**
 * Hilfsfunktion für Monatsnamen
 */
function getMonthName(month) {
  const names = [
    'Januar', 'Februar', 'März', 'April', 'Mai', 'Juni',
    'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'
  ];
  return names[month - 1];
}

module.exports = {
  getHeatingDegreeDays,
  getAnnualHeatingDegreeDays,
  getMonthlyHeatingFactor,
  getExpectedMonthlyConsumption,
  projectAnnualFromMonth,
  calculateYearlyForecast,
  HEATING_DEGREE_DAYS
};