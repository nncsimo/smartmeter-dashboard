const Database = require('better-sqlite3');
const path = require('path');

const db = new Database(path.join(__dirname, 'smartmeter.db'));

console.log('Starte Migration: receive_consumption_reports Feld hinzufügen...');

try {
  // Prüfen ob Spalte bereits existiert
  const columns = db.prepare("PRAGMA table_info(users)").all();
  const hasColumn = columns.some(col => col.name === 'receive_consumption_reports');
  
  if (hasColumn) {
    console.log('✓ Spalte receive_consumption_reports existiert bereits');
  } else {
    console.log('Füge Spalte receive_consumption_reports hinzu...');
    db.prepare('ALTER TABLE users ADD COLUMN receive_consumption_reports INTEGER DEFAULT 1').run();
    console.log('✓ Spalte hinzugefügt');
  }
  
  // Alle Benutzer standardmäßig auf "empfangen" setzen
  const result = db.prepare('UPDATE users SET receive_consumption_reports = 1 WHERE receive_consumption_reports IS NULL').run();
  if (result.changes > 0) {
    console.log(`✓ ${result.changes} Benutzer auf Empfang von Verbrauchsinformationen gesetzt`);
  }
  
  console.log('Migration abgeschlossen!');
  
} catch (error) {
  console.error('Fehler bei Migration:', error);
  process.exit(1);
}

db.close();