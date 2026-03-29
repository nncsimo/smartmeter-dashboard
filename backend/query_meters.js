#!/usr/bin/env node
/**
 * Script zum Abfragen aller Zähler und Messwerte
 * Ausführen mit: node query_meters.js
 */

const Database = require('better-sqlite3');
const path = require('path');

const dbPath = path.join(__dirname, 'smartmeter.db');
const db = new Database(dbPath);

console.log('\n' + '='.repeat(80));
console.log('SMARTMETER DATENBANK ÜBERSICHT');
console.log('='.repeat(80));

// Alle Zähler
console.log('\n📊 ALLE ZÄHLER:');
console.log('-'.repeat(80));
const meters = db.prepare(`
  SELECT
    m.id,
    m.apartment_id,
    a.name as apartment_name,
    m.name,
    m.serial_number,
    m.meter_type,
    m.subtype,
    m.initial_value,
    m.unit
  FROM meters m
  LEFT JOIN apartments a ON m.apartment_id = a.id
  ORDER BY m.apartment_id, m.meter_type, m.subtype
`).all();

console.table(meters);

// Statistiken pro Zähler
console.log('\n📈 MESSWERT-STATISTIKEN PRO ZÄHLER:');
console.log('-'.repeat(80));
const stats = db.prepare(`
  SELECT
    m.id as meter_id,
    m.name as meter_name,
    m.serial_number,
    m.meter_type,
    m.initial_value,
    m.unit,
    COUNT(mr.id) as anzahl_messwerte,
    MIN(mr.value) as min_raw,
    MAX(mr.value) as max_raw,
    (MIN(mr.value) + COALESCE(m.initial_value, 0)) as min_mit_offset,
    (MAX(mr.value) + COALESCE(m.initial_value, 0)) as max_mit_offset,
    (MAX(mr.value) - MIN(mr.value)) as verbrauch_raw,
    MIN(mr.timestamp) as erster_messwert,
    MAX(mr.timestamp) as letzter_messwert
  FROM meters m
  LEFT JOIN meter_readings mr ON m.id = mr.meter_id
  GROUP BY m.id
  ORDER BY m.meter_type, m.name
`).all();

console.table(stats);

// Letzte 10 Messwerte pro Zähler
console.log('\n📝 LETZTE 10 MESSWERTE PRO ZÄHLER:');
console.log('-'.repeat(80));

meters.forEach(meter => {
  console.log(`\n🔹 ${meter.name} (SN: ${meter.serial_number}) - ${meter.meter_type}${meter.subtype ? '/' + meter.subtype : ''}`);
  console.log(`   Initial: ${meter.initial_value || 0} ${meter.unit}`);

  const readings = db.prepare(`
    SELECT
      mr.id,
      mr.value as raw_value,
      (mr.value + COALESCE(?, 0)) as wert_mit_offset,
      mr.timestamp,
      mr.created_at
    FROM meter_readings mr
    WHERE mr.meter_id = ?
    ORDER BY mr.timestamp DESC
    LIMIT 10
  `).all(meter.initial_value, meter.id);

  if (readings.length === 0) {
    console.log('   ❌ Keine Messwerte vorhanden');
  } else {
    console.table(readings.map(r => ({
      raw: r.raw_value?.toFixed(4),
      'mit offset': r.wert_mit_offset?.toFixed(4),
      timestamp: r.timestamp,
      created: r.created_at
    })));
  }
});

// Prüfe auf Probleme
console.log('\n⚠️  MÖGLICHE PROBLEME:');
console.log('-'.repeat(80));

// Zähler ohne Messwerte
const metersWithoutReadings = db.prepare(`
  SELECT m.name, m.serial_number, m.meter_type
  FROM meters m
  LEFT JOIN meter_readings mr ON m.id = mr.meter_id
  WHERE mr.id IS NULL
`).all();

if (metersWithoutReadings.length > 0) {
  console.log('\n❌ Zähler OHNE Messwerte:');
  console.table(metersWithoutReadings);
} else {
  console.log('✅ Alle Zähler haben Messwerte');
}

// Messwerte ohne Zähler-Zuordnung (Legacy)
const orphanReadings = db.prepare(`
  SELECT COUNT(*) as anzahl, meter_type
  FROM meter_readings
  WHERE meter_id IS NULL
  GROUP BY meter_type
`).all();

if (orphanReadings.length > 0) {
  console.log('\n⚠️  Messwerte OHNE meter_id (Legacy-Daten):');
  console.table(orphanReadings);
}

// Negative Verbrauchswerte (können auf Probleme hindeuten)
const negativeConsumption = db.prepare(`
  WITH consumption AS (
    SELECT
      m.name,
      m.serial_number,
      DATE(mr.timestamp) as date,
      MAX(mr.value) - MIN(mr.value) as daily_consumption
    FROM meter_readings mr
    JOIN meters m ON mr.meter_id = m.id
    GROUP BY m.id, DATE(mr.timestamp)
  )
  SELECT * FROM consumption WHERE daily_consumption < 0
`).all();

if (negativeConsumption.length > 0) {
  console.log('\n❌ Negative Tagesverbräuche (Zähler rückwärts?):');
  console.table(negativeConsumption);
} else {
  console.log('✅ Keine negativen Verbräuche gefunden');
}

console.log('\n' + '='.repeat(80));
console.log('Abfrage abgeschlossen');
console.log('='.repeat(80) + '\n');

db.close();
