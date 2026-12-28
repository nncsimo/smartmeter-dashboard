#!/usr/bin/env node
/**
 * Messlücke Feb/Mär 2025 für Kaltwasser und Warmwasser schließen.
 *
 * Vorgehen (identisch zur manuellen Wärmeverbrauchs-Korrektur):
 *   1. Letzter Messwert vor der Lücke (≤ 2025-02-16) → Basis
 *   2. Vorhandene Feb-Werte (1.–16.2.) → linearer Anstieg → Schätzung für 28.2.
 *   3. Ersten Messwert auf/nach 2025-03-31 übernehmen wir unverändert.
 *   4. Wir fügen einen synthetischen Wert für 2025-02-28 23:59:00 ein.
 *      → Februar-Verbrauch = geschätzter 28.2.-Wert  – Wert zum Monatsanfang Feb
 *      → März-Verbrauch   = Wert 31.3.               – geschätzter 28.2.-Wert
 *
 * Aufruf (auf dem Server im backend/-Verzeichnis):
 *   node scripts/fix_water_gap_feb_mar_2025.js          # Dry-run
 *   node scripts/fix_water_gap_feb_mar_2025.js --commit  # Schreibt in die DB
 */

const { db, dbFunctions } = require('../database');

const DRY_RUN = !process.argv.includes('--commit');

const GAP_START   = '2025-02-17T00:00:00';
const GAP_END     = '2025-03-31T23:59:59';
const FEB_END_TS  = '2025-02-28T23:59:00';
const WATER_TYPES = ['water_cold', 'water_hot'];

// ---------------------------------------------------------------------------
// Hilfsfunktionen
// ---------------------------------------------------------------------------

function getReadingsForMeterInRange(meterId, from, to) {
  return db.prepare(`
    SELECT mr.id, mr.value, mr.timestamp
    FROM meter_readings mr
    WHERE mr.meter_id = ?
      AND mr.timestamp >= ?
      AND mr.timestamp <= ?
    ORDER BY mr.timestamp ASC
  `).all(meterId, from, to);
}

function getLastReadingBefore(meterId, before) {
  return db.prepare(`
    SELECT mr.id, mr.value, mr.timestamp
    FROM meter_readings mr
    WHERE mr.meter_id = ?
      AND mr.timestamp < ?
    ORDER BY mr.timestamp DESC
    LIMIT 1
  `).get(meterId, before);
}

function getFirstReadingOnOrAfter(meterId, from) {
  return db.prepare(`
    SELECT mr.id, mr.value, mr.timestamp
    FROM meter_readings mr
    WHERE mr.meter_id = ?
      AND mr.timestamp >= ?
    ORDER BY mr.timestamp ASC
    LIMIT 1
  `).get(meterId, from);
}

function alreadyHasReadingAt(meterId, ts) {
  const row = db.prepare(`
    SELECT id FROM meter_readings
    WHERE meter_id = ? AND timestamp = ?
    LIMIT 1
  `).get(meterId, ts);
  return !!row;
}

/**
 * Lineare Schätzung: Wert zum Zeitpunkt `targetTs`
 * basierend auf zwei bekannten Punkten (t1, v1) und (t2, v2).
 */
function linearInterpolate(t1, v1, t2, v2, targetTs) {
  const ms1    = new Date(t1).getTime();
  const ms2    = new Date(t2).getTime();
  const msT    = new Date(targetTs).getTime();
  if (ms2 === ms1) return v1;
  const fraction = (msT - ms1) / (ms2 - ms1);
  return v1 + fraction * (v2 - v1);
}

// ---------------------------------------------------------------------------
// Hauptlogik
// ---------------------------------------------------------------------------

const meters = db.prepare(`
  SELECT m.*, a.name as apartment_name
  FROM meters m
  JOIN apartments a ON m.apartment_id = a.id
  WHERE m.meter_type IN ('water_cold', 'water_hot')
  ORDER BY a.id, m.meter_type
`).all();

if (meters.length === 0) {
  console.log('Keine Kaltwasser- oder Warmwasser-Zähler gefunden.');
  process.exit(0);
}

console.log(DRY_RUN
  ? '=== DRY-RUN (keine Änderungen) – mit --commit ausführen zum Schreiben ==='
  : '=== COMMIT-MODUS – Schreibe in die Datenbank ==='
);
console.log();

let totalInserted = 0;
let totalSkipped  = 0;

for (const meter of meters) {
  const label = `${meter.apartment_name} | ${meter.meter_type} | ${meter.name} (ID ${meter.id})`;
  console.log(`--- ${label} ---`);

  // 1. Letzter Wert vor der Lücke
  const before = getLastReadingBefore(meter.id, GAP_START);
  if (!before) {
    console.log('  Kein Wert vor der Lücke gefunden – übersprungen.\n');
    totalSkipped++;
    continue;
  }

  // 2. Erster Wert nach der Lücke (31.3. oder später)
  const after = getFirstReadingOnOrAfter(meter.id, GAP_END.replace('23:59:59', '00:00:00'));
  if (!after) {
    console.log('  Kein Wert nach der Lücke gefunden – übersprungen.\n');
    totalSkipped++;
    continue;
  }

  // 3. Alle vorhandenen Feb-Werte vor Lückenbeginn (um den Anstieg zu bestimmen)
  const febReadings = getReadingsForMeterInRange(
    meter.id,
    '2025-02-01T00:00:00',
    GAP_START
  );

  let estimatedFebEnd;

  if (febReadings.length >= 2) {
    // Lineare Extrapolation aus den Feb-Werten
    const first = febReadings[0];
    const last  = febReadings[febReadings.length - 1];
    estimatedFebEnd = linearInterpolate(
      first.timestamp, first.value,
      last.timestamp,  last.value,
      FEB_END_TS
    );
    console.log(`  Feb-Werte vorhanden: ${febReadings.length} Messungen (${first.timestamp} – ${last.timestamp})`);
    console.log(`  Lineare Extrapolation → ${FEB_END_TS}: ${estimatedFebEnd.toFixed(4)} ${meter.unit}`);
  } else if (febReadings.length === 1) {
    // Nur ein Feb-Wert: Rate aus letztem Jan-Wert ableiten
    const jan = getLastReadingBefore(meter.id, '2025-02-01T00:00:00');
    if (jan) {
      estimatedFebEnd = linearInterpolate(
        jan.timestamp, jan.value,
        febReadings[0].timestamp, febReadings[0].value,
        FEB_END_TS
      );
      console.log(`  Nur 1 Feb-Wert – Rate aus Jan-Wert (${jan.timestamp}) extrapoliert`);
      console.log(`  → ${FEB_END_TS}: ${estimatedFebEnd.toFixed(4)} ${meter.unit}`);
    } else {
      // Letzten bekannten Wert vor der Lücke linear zu März extrapolieren
      estimatedFebEnd = linearInterpolate(
        before.timestamp, before.value,
        after.timestamp,  after.value,
        FEB_END_TS
      );
      console.log(`  Kein Jan-Wert – proportionale Interpolation zwischen Lücke`);
      console.log(`  → ${FEB_END_TS}: ${estimatedFebEnd.toFixed(4)} ${meter.unit}`);
    }
  } else {
    // Keine Feb-Werte: proportionale Interpolation zwischen letztem Wert vor Lücke und 31.3.
    estimatedFebEnd = linearInterpolate(
      before.timestamp, before.value,
      after.timestamp,  after.value,
      FEB_END_TS
    );
    console.log(`  Keine Feb-Werte vor der Lücke – proportionale Interpolation`);
    console.log(`  Basis: ${before.timestamp} = ${before.value} ${meter.unit}`);
    console.log(`  Ziel:  ${after.timestamp}  = ${after.value}  ${meter.unit}`);
    console.log(`  → ${FEB_END_TS}: ${estimatedFebEnd.toFixed(4)} ${meter.unit}`);
  }

  // Plausibilitätsprüfung
  if (estimatedFebEnd <= before.value) {
    console.log(`  WARNUNG: Schätzwert (${estimatedFebEnd.toFixed(4)}) ≤ Wert vor Lücke (${before.value}) – setze auf Wert vor Lücke.`);
    estimatedFebEnd = before.value;
  }
  if (estimatedFebEnd > after.value) {
    console.log(`  WARNUNG: Schätzwert (${estimatedFebEnd.toFixed(4)}) > Wert nach Lücke (${after.value}) – setze auf Mittelwert.`);
    estimatedFebEnd = (before.value + after.value) / 2;
  }

  const febConsumption = estimatedFebEnd - (febReadings.length > 0 ? febReadings[0].value : before.value);
  const marConsumption = after.value - estimatedFebEnd;
  console.log(`  → Verbrauch Februar (geschätzt): ${febConsumption.toFixed(4)} ${meter.unit}`);
  console.log(`  → Verbrauch März    (Rest):      ${marConsumption.toFixed(4)} ${meter.unit}`);

  // 4. Synthetischen Feb-28-Wert einfügen (falls nicht schon vorhanden)
  if (alreadyHasReadingAt(meter.id, FEB_END_TS)) {
    console.log(`  Eintrag für ${FEB_END_TS} existiert bereits – übersprungen.`);
    totalSkipped++;
  } else if (DRY_RUN) {
    console.log(`  [DRY-RUN] Würde einfügen: meter_id=${meter.id}, value=${estimatedFebEnd.toFixed(4)}, timestamp=${FEB_END_TS}`);
    totalInserted++;
  } else {
    dbFunctions.insertReadingWithMeterId.run(
      meter.id,
      meter.apartment_id,
      meter.meter_type,
      estimatedFebEnd,
      meter.unit,
      FEB_END_TS
    );
    console.log(`  Eingefügt: value=${estimatedFebEnd.toFixed(4)} ${meter.unit} @ ${FEB_END_TS}`);
    totalInserted++;
  }

  console.log();
}

console.log('='.repeat(60));
console.log(`Eingefügt/würde einfügen: ${totalInserted}  |  Übersprungen: ${totalSkipped}`);
if (DRY_RUN && totalInserted > 0) {
  console.log('→ Mit --commit ausführen, um die Werte zu schreiben.');
}
