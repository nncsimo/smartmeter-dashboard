const Database = require('better-sqlite3');
const path = require('path');

// Migrations-Script um must_change_password Feld hinzuzufügen
const db = new Database(path.join(__dirname, 'smartmeter.db'));

console.log('Starte Migration: must_change_password Feld hinzufügen...');

try {
  // Prüfen ob Spalte bereits existiert
  const columns = db.prepare("PRAGMA table_info(users)").all();
  const hasColumn = columns.some(col => col.name === 'must_change_password');
  
  if (hasColumn) {
    console.log('✓ Spalte must_change_password existiert bereits');
  } else {
    console.log('Füge Spalte must_change_password hinzu...');
    db.prepare('ALTER TABLE users ADD COLUMN must_change_password INTEGER DEFAULT 1').run();
    console.log('✓ Spalte hinzugefügt');
  }
  
  // Alle existierenden Benutzer müssen Passwort ändern
  const result = db.prepare('UPDATE users SET must_change_password = 1').run();
  console.log(`✓ ${result.changes} Benutzer markiert für Passwortänderung`);
  
  console.log('Migration abgeschlossen!');
  
} catch (error) {
  console.error('Fehler bei Migration:', error);
  process.exit(1);
}

db.close();