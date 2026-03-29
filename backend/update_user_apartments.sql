-- Neue Tabelle für User-Apartment-Zuordnung (Many-to-Many)
CREATE TABLE IF NOT EXISTS user_apartments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  apartment_id INTEGER NOT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (apartment_id) REFERENCES apartments(id) ON DELETE CASCADE,
  UNIQUE(user_id, apartment_id)
);

-- Migriere bestehende Daten: Alle User mit apartment_id bekommen Zuordnung
INSERT INTO user_apartments (user_id, apartment_id)
SELECT id, apartment_id 
FROM users 
WHERE apartment_id IS NOT NULL;

-- Optional: apartment_id in users kann bleiben für Kompatibilität
-- ODER entfernen: ALTER TABLE users DROP COLUMN apartment_id;
