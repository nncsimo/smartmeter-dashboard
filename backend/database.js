const Database = require('better-sqlite3');
const bcrypt = require('bcryptjs');
const path = require('path');

const db = new Database(path.join(__dirname, 'smartmeter.db'));

db.pragma('foreign_keys = ON');

// ============================================================================
// TABELLEN-SCHEMA
// ============================================================================
db.exec(`
  CREATE TABLE IF NOT EXISTS apartments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    description TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT UNIQUE NOT NULL,
    password TEXT NOT NULL,
    role TEXT NOT NULL CHECK(role IN ('admin', 'owner', 'tenant')),
    apartment_id INTEGER,
    name TEXT NOT NULL,
    email TEXT,
    must_change_password INTEGER DEFAULT 1,
    receive_consumption_reports INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    last_login DATETIME,
    FOREIGN KEY (apartment_id) REFERENCES apartments(id)
  );

  -- NEU: meters-Tabelle für individuelle Zähler mit Seriennummer
  CREATE TABLE IF NOT EXISTS meters (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    apartment_id INTEGER NOT NULL,
    meter_type TEXT NOT NULL CHECK(meter_type IN ('heat', 'water_cold', 'water_hot')),
    subtype TEXT,
    serial_number TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    location TEXT,
    initial_value REAL DEFAULT 0,
    unit TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (apartment_id) REFERENCES apartments(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS meter_readings (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    meter_id INTEGER,
    apartment_id INTEGER NOT NULL,
    meter_type TEXT NOT NULL CHECK(meter_type IN ('heat', 'water_cold', 'water_hot')),
    value REAL NOT NULL,
    unit TEXT NOT NULL,
    timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (meter_id) REFERENCES meters(id) ON DELETE SET NULL,
    FOREIGN KEY (apartment_id) REFERENCES apartments(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS user_apartments (
    user_id INTEGER NOT NULL,
    apartment_id INTEGER NOT NULL,
    PRIMARY KEY (user_id, apartment_id),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (apartment_id) REFERENCES apartments(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    apartment_id INTEGER,
    subject TEXT NOT NULL,
    message_type TEXT NOT NULL CHECK(message_type IN ('consumption_report', 'system', 'announcement')),
    content TEXT NOT NULL,
    html_content TEXT,
    is_read INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (apartment_id) REFERENCES apartments(id) ON DELETE SET NULL
  );

  -- Indizes
  CREATE INDEX IF NOT EXISTS idx_readings_apartment ON meter_readings(apartment_id);
  CREATE INDEX IF NOT EXISTS idx_readings_timestamp ON meter_readings(timestamp);
  CREATE INDEX IF NOT EXISTS idx_readings_type ON meter_readings(meter_type);
  CREATE INDEX IF NOT EXISTS idx_readings_apt_type ON meter_readings(apartment_id, meter_type);
  CREATE INDEX IF NOT EXISTS idx_readings_meter_id ON meter_readings(meter_id);
  CREATE INDEX IF NOT EXISTS idx_users_apartment ON users(apartment_id);
  CREATE INDEX IF NOT EXISTS idx_messages_user ON messages(user_id);
  CREATE INDEX IF NOT EXISTS idx_messages_created ON messages(created_at);
  CREATE INDEX IF NOT EXISTS idx_meters_serial ON meters(serial_number);
  CREATE INDEX IF NOT EXISTS idx_meters_apartment ON meters(apartment_id);
`);

// ============================================================================
// MIGRATION: meter_id-Spalte hinzufügen falls sie fehlt
// ============================================================================
try {
  const columns = db.prepare("PRAGMA table_info(meter_readings)").all();
  const hasMeterId = columns.some(col => col.name === 'meter_id');

  if (!hasMeterId) {
    console.log('Migration: Füge meter_id Spalte zu meter_readings hinzu...');
    db.exec('ALTER TABLE meter_readings ADD COLUMN meter_id INTEGER REFERENCES meters(id) ON DELETE SET NULL');
    console.log('Migration erfolgreich!');
  }
} catch (e) {
  // Spalte existiert bereits oder Fehler - ignorieren
}

// ============================================================================
// MIGRATION: nextcloud_username-Spalte hinzufügen falls sie fehlt
// ============================================================================
try {
  const userColumns = db.prepare("PRAGMA table_info(users)").all();
  const hasNextcloudUsername = userColumns.some(col => col.name === 'nextcloud_username');

  if (!hasNextcloudUsername) {
    console.log('Migration: Füge nextcloud_username Spalte zu users hinzu...');
    db.exec('ALTER TABLE users ADD COLUMN nextcloud_username TEXT');
    db.exec('CREATE UNIQUE INDEX IF NOT EXISTS idx_users_nextcloud_username ON users(nextcloud_username)');
    console.log('Migration erfolgreich!');
  }
} catch (e) {
  // Spalte existiert bereits oder Fehler - ignorieren
}

// ============================================================================
// INITIALDATEN
// ============================================================================
function initializeData() {
  const apartmentCount = db.prepare('SELECT COUNT(*) as count FROM apartments').get();
  
  if (apartmentCount.count === 0) {
    console.log('Erstelle Initialdaten...');
    
    const insertInitialData = db.transaction(() => {
      const insertApartment = db.prepare('INSERT INTO apartments (name, description) VALUES (?, ?)');
      insertApartment.run('Wohnung 1', 'Erdgeschoss');
      insertApartment.run('Wohnung 2', '1. Obergeschoss');
      insertApartment.run('Wohnung 3', '2. Obergeschoss');

      const adminPassword = bcrypt.hashSync('admin123', 10);
      const ownerPassword = bcrypt.hashSync('owner123', 10);
      const tenant1Password = bcrypt.hashSync('tenant1', 10);
      const tenant2Password = bcrypt.hashSync('tenant2', 10);
      const tenant3Password = bcrypt.hashSync('tenant3', 10);

      const insertUser = db.prepare(
        'INSERT INTO users (username, password, role, apartment_id, name, email) VALUES (?, ?, ?, ?, ?, ?)'
      );

      insertUser.run('admin', adminPassword, 'admin', null, 'Administrator', 'admin@example.com');
      insertUser.run('owner', ownerPassword, 'owner', null, 'Eigentümer', 'owner@example.com');
      insertUser.run('mieter1', tenant1Password, 'tenant', 1, 'Mieter Wohnung 1', 'mieter1@example.com');
      insertUser.run('mieter2', tenant2Password, 'tenant', 2, 'Mieter Wohnung 2', 'mieter2@example.com');
      insertUser.run('mieter3', tenant3Password, 'tenant', 3, 'Mieter Wohnung 3', 'mieter3@example.com');
    });

    insertInitialData();
    
    console.log('');
    console.log('='.repeat(60));
    console.log('Initialdaten wurden erfolgreich angelegt!');
    console.log('='.repeat(60));
    console.log('');
    console.log('Standard-Zugangsdaten:');
    console.log('  Admin:       admin    / admin123');
    console.log('  Eigentümer:  owner    / owner123');
    console.log('  Mieter 1:    mieter1  / tenant1');
    console.log('  Mieter 2:    mieter2  / tenant2');
    console.log('  Mieter 3:    mieter3  / tenant3');
    console.log('');
    console.log('WICHTIG: Ändern Sie diese Passwörter nach dem ersten Login!');
    console.log('='.repeat(60));
    console.log('');
  }
}

initializeData();

// ============================================================================
// PREPARED STATEMENTS - USER & APARTMENTS
// ============================================================================

const getUserByUsername = db.prepare('SELECT * FROM users WHERE username = ?');
const getUserByNextcloudUsername = db.prepare('SELECT * FROM users WHERE nextcloud_username = ?');
const setUserNextcloudUsername = db.prepare('UPDATE users SET nextcloud_username = ? WHERE id = ?');
const getUserById = db.prepare('SELECT id, username, role, apartment_id, name, email, must_change_password, receive_consumption_reports, nextcloud_username, created_at, last_login FROM users WHERE id = ?');
const getAllUsers = db.prepare('SELECT id, username, role, apartment_id, name, email, must_change_password, receive_consumption_reports, nextcloud_username, created_at, last_login FROM users ORDER BY created_at DESC');
const updateLastLogin = db.prepare('UPDATE users SET last_login = CURRENT_TIMESTAMP WHERE id = ?');
const createUser = db.prepare('INSERT INTO users (username, password, role, apartment_id, name, email, receive_consumption_reports) VALUES (?, ?, ?, ?, ?, ?, 0)');
const updateUser = db.prepare('UPDATE users SET name = ?, email = ?, role = ?, apartment_id = ?, receive_consumption_reports = ? WHERE id = ?');
const updateUserPassword = db.prepare('UPDATE users SET password = ?, must_change_password = 0 WHERE id = ?');
const deleteUser = db.prepare('DELETE FROM users WHERE id = ?');
const updateUserPreferences = db.prepare('UPDATE users SET receive_consumption_reports = ? WHERE id = ?');
// Konten aus Nextcloud: kein lokales Passwort ('!' ist kein gültiger bcrypt-Hash)
const createNcUser = db.prepare("INSERT INTO users (username, password, role, apartment_id, name, email, must_change_password, receive_consumption_reports, nextcloud_username) VALUES (?, '!', ?, ?, ?, ?, 0, 0, ?)");
const syncNcUser = db.prepare('UPDATE users SET name = ?, email = ?, role = ?, apartment_id = ?, must_change_password = 0 WHERE id = ?');

// Migration: add floor_area_m2 if not yet present
try { db.exec('ALTER TABLE apartments ADD COLUMN floor_area_m2 INTEGER') } catch (_) {}

const getAllApartments = db.prepare('SELECT * FROM apartments ORDER BY id');
const getApartmentById = db.prepare('SELECT * FROM apartments WHERE id = ?');
const createApartment = db.prepare('INSERT INTO apartments (name, description) VALUES (?, ?)');
const updateApartment = db.prepare('UPDATE apartments SET name = ?, description = ?, floor_area_m2 = ? WHERE id = ?');
const deleteApartment = db.prepare('DELETE FROM apartments WHERE id = ?');

// User-Apartments Zuordnung
const getUserApartments = db.prepare(`
  SELECT a.* 
  FROM apartments a
  INNER JOIN user_apartments ua ON a.id = ua.apartment_id
  WHERE ua.user_id = ?
  ORDER BY a.name
`);
const addUserApartment = db.prepare('INSERT OR IGNORE INTO user_apartments (user_id, apartment_id) VALUES (?, ?)');
const removeUserApartment = db.prepare('DELETE FROM user_apartments WHERE user_id = ? AND apartment_id = ?');
const clearUserApartments = db.prepare('DELETE FROM user_apartments WHERE user_id = ?');
const userHasApartmentAccess = db.prepare('SELECT COUNT(*) as count FROM user_apartments WHERE user_id = ? AND apartment_id = ?');

// ============================================================================
// PREPARED STATEMENTS - METERS (NEU)
// ============================================================================

const getAllMeters = db.prepare(`
  SELECT 
    m.*,
    a.name as apartment_name
  FROM meters m
  JOIN apartments a ON m.apartment_id = a.id
  ORDER BY a.id, m.meter_type, m.subtype
`);

const getMeterById = db.prepare(`
  SELECT 
    m.*,
    a.name as apartment_name
  FROM meters m
  JOIN apartments a ON m.apartment_id = a.id
  WHERE m.id = ?
`);

const getMeterBySerialNumber = db.prepare(`
  SELECT * FROM meters WHERE serial_number = ?
`);

const getMetersByApartment = db.prepare(`
  SELECT * FROM meters WHERE apartment_id = ? ORDER BY meter_type, subtype
`);

const createMeter = db.prepare(`
  INSERT INTO meters (
    apartment_id,
    meter_type,
    subtype,
    serial_number,
    name,
    location,
    initial_value,
    unit
  ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
`);

const updateMeter = db.prepare(`
  UPDATE meters 
  SET 
    apartment_id = ?,
    meter_type = ?,
    subtype = ?,
    serial_number = ?,
    name = ?,
    location = ?,
    initial_value = ?,
    unit = ?
  WHERE id = ?
`);

const deleteMeter = db.prepare('DELETE FROM meters WHERE id = ?');

// ============================================================================
// PREPARED STATEMENTS - METER READINGS
// ============================================================================

// Legacy: ohne meter_id (für Abwärtskompatibilität)
const insertReading = db.prepare('INSERT INTO meter_readings (apartment_id, meter_type, value, unit, timestamp) VALUES (?, ?, ?, ?, ?)');

// NEU: mit meter_id
const insertReadingWithMeterId = db.prepare(`
  INSERT INTO meter_readings (
    meter_id,
    apartment_id,
    meter_type,
    value,
    unit,
    timestamp,
    created_at
  ) VALUES (?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
`);

const getReadingsByApartment = db.prepare('SELECT * FROM meter_readings WHERE apartment_id = ? ORDER BY timestamp DESC LIMIT ?');
const getReadingsByApartmentAndDateRange = db.prepare('SELECT * FROM meter_readings WHERE apartment_id = ? AND timestamp >= ? AND timestamp <= ? ORDER BY timestamp ASC');

// Readings mit meter_id und initial_value für korrekte Verbrauchsberechnung
const getReadingsByApartmentAndDateRangeWithMeterId = db.prepare(`
  SELECT
    mr.id,
    mr.meter_id,
    mr.apartment_id,
    mr.meter_type,
    m.name as meter_name,
    m.subtype,
    m.initial_value,
    mr.value as raw_value,
    (mr.value + COALESCE(m.initial_value, 0)) as value,
    mr.unit,
    mr.timestamp,
    mr.created_at
  FROM meter_readings mr
  JOIN meters m ON mr.meter_id = m.id
  WHERE m.apartment_id = ?
    AND mr.timestamp >= ?
    AND mr.timestamp <= ?
    AND mr.meter_id IS NOT NULL
  ORDER BY mr.timestamp ASC
`);

const getAllReadings = db.prepare('SELECT mr.*, a.name as apartment_name FROM meter_readings mr JOIN apartments a ON mr.apartment_id = a.id ORDER BY mr.timestamp DESC LIMIT ?');
const getAllReadingsWithDateRange = db.prepare('SELECT mr.*, a.name as apartment_name FROM meter_readings mr JOIN apartments a ON mr.apartment_id = a.id WHERE mr.timestamp >= ? AND mr.timestamp <= ? ORDER BY mr.timestamp DESC LIMIT ?');
const getLatestReadingByType = db.prepare('SELECT * FROM meter_readings WHERE apartment_id = ? AND meter_type = ? ORDER BY timestamp DESC LIMIT 1');
const getTotalReadingsCount = db.prepare('SELECT COUNT(*) as count FROM meter_readings');
const getReadingsCountByApartment = db.prepare('SELECT COUNT(*) as count FROM meter_readings WHERE apartment_id = ?');
const deleteReadingById = db.prepare('DELETE FROM meter_readings WHERE id = ?');
const deleteReadingsByApartment = db.prepare('DELETE FROM meter_readings WHERE apartment_id = ?');

// Readings nach Meter-ID
const getReadingsByMeter = db.prepare(`
  SELECT 
    mr.id,
    mr.meter_id,
    mr.apartment_id,
    mr.meter_type,
    m.name as meter_name,
    m.subtype,
    m.initial_value,
    mr.value as raw_value,
    (mr.value + COALESCE(m.initial_value, 0)) as value,
    mr.unit,
    mr.timestamp,
    mr.created_at
  FROM meter_readings mr
  JOIN meters m ON mr.meter_id = m.id
  WHERE mr.meter_id = ?
  ORDER BY mr.timestamp DESC
  LIMIT ?
`);

// Aktuelle Zählerstände mit Offset
const getCurrentReadingsWithOffset = db.prepare(`
  SELECT 
    m.id as meter_id,
    m.apartment_id,
    m.meter_type,
    m.subtype,
    m.name as meter_name,
    m.serial_number,
    m.initial_value,
    mr.value as raw_value,
    (mr.value + COALESCE(m.initial_value, 0)) as value,
    mr.unit,
    mr.timestamp,
    mr.created_at
  FROM meters m
  LEFT JOIN (
    SELECT 
      meter_id,
      apartment_id,
      meter_type,
      value,
      unit,
      timestamp,
      created_at,
      ROW_NUMBER() OVER (PARTITION BY meter_id ORDER BY timestamp DESC) as rn
    FROM meter_readings
    WHERE meter_id IS NOT NULL
  ) mr ON m.id = mr.meter_id AND mr.rn = 1
  WHERE m.apartment_id = ?
  ORDER BY m.meter_type, m.subtype
`);

// Aktuelle Readings (Legacy ohne meter_id)
const getCurrentReadings = db.prepare(`
  SELECT 
    mr.id,
    mr.apartment_id,
    mr.meter_type,
    mr.value,
    mr.unit,
    mr.timestamp,
    mr.created_at
  FROM meter_readings mr
  INNER JOIN (
    SELECT apartment_id, meter_type, MAX(timestamp) as max_ts
    FROM meter_readings
    GROUP BY apartment_id, meter_type
  ) latest ON mr.apartment_id = latest.apartment_id 
    AND mr.meter_type = latest.meter_type 
    AND mr.timestamp = latest.max_ts
  WHERE mr.apartment_id = ?
  ORDER BY mr.meter_type
`);

const getLatestReadings = db.prepare(`
  SELECT 
    mr.*,
    a.name as apartment_name
  FROM meter_readings mr
  JOIN apartments a ON mr.apartment_id = a.id
  ORDER BY mr.timestamp DESC
  LIMIT ?
`);

// ============================================================================
// CONSUMPTION DATA
// ============================================================================

const getDailyConsumption = db.prepare(`
  SELECT DATE(timestamp) as date, meter_type, 
    MAX(value) - MIN(value) as consumption, 
    MIN(value) as min_value, 
    MAX(value) as max_value, 
    COUNT(*) as reading_count 
  FROM meter_readings 
  WHERE apartment_id = ? AND timestamp >= ? AND timestamp <= ? 
  GROUP BY DATE(timestamp), meter_type 
  ORDER BY date ASC
`);

const getMonthlyConsumption = db.prepare(`
  SELECT strftime('%Y-%m', timestamp) as month, meter_type, 
    MAX(value) - MIN(value) as consumption, 
    MIN(value) as min_value, 
    MAX(value) as max_value, 
    COUNT(*) as reading_count 
  FROM meter_readings 
  WHERE apartment_id = ? AND timestamp >= ? AND timestamp <= ? 
  GROUP BY strftime('%Y-%m', timestamp), meter_type 
  ORDER BY month ASC
`);

const getWeeklyConsumption = db.prepare(`
  WITH weekly_data AS (
    SELECT 
      strftime('%Y-W%W', timestamp) as week,
      strftime('%Y-%m-%d', timestamp, 'weekday 0', '-6 days') as week_start,
      meter_type,
      MIN(value) as min_value,
      MAX(value) as max_value
    FROM meter_readings
    WHERE apartment_id = ?
      AND timestamp >= ?
      AND timestamp <= ?
    GROUP BY strftime('%Y-W%W', timestamp), meter_type
  )
  SELECT 
    week,
    week_start as date,
    meter_type,
    max_value - min_value as consumption,
    min_value,
    max_value
  FROM weekly_data
  WHERE (max_value - min_value) > 0
  ORDER BY week ASC
`);

const getMonthlyConsumptionImproved = db.prepare(`
  WITH monthly_data AS (
    SELECT
      strftime('%Y-%m', timestamp) as month,
      meter_type,
      MIN(value) as min_value,
      MAX(value) as max_value
    FROM meter_readings
    WHERE apartment_id = ?
      AND timestamp >= ?
      AND timestamp <= ?
    GROUP BY strftime('%Y-%m', timestamp), meter_type
  )
  SELECT
    month,
    meter_type,
    max_value - min_value as consumption,
    min_value,
    max_value
  FROM monthly_data
  WHERE (max_value - min_value) > 0
  ORDER BY month ASC
`);

// Verbesserte Verbrauchsabfragen mit meter_id (für korrekte Berechnung bei mehreren Zählern)
const getDailyConsumptionByMeter = db.prepare(`
  WITH daily_meter_data AS (
    SELECT
      DATE(mr.timestamp) as date,
      mr.meter_id,
      m.meter_type,
      MIN(mr.value) as min_value,
      MAX(mr.value) as max_value
    FROM meter_readings mr
    JOIN meters m ON mr.meter_id = m.id
    WHERE m.apartment_id = ?
      AND mr.timestamp >= ?
      AND mr.timestamp <= ?
      AND mr.meter_id IS NOT NULL
    GROUP BY DATE(mr.timestamp), mr.meter_id
  )
  SELECT
    date,
    meter_type,
    SUM(CASE WHEN max_value - min_value >= 0 THEN max_value - min_value ELSE 0 END) as consumption,
    SUM(min_value) as min_value,
    SUM(max_value) as max_value,
    COUNT(*) as meter_count
  FROM daily_meter_data
  GROUP BY date, meter_type
  ORDER BY date ASC
`);

// Verbrauchsabfragen mit Subtypen (für getrennte Anzeige von z.B. Waschmaschine)
const getDailyConsumptionBySubtype = db.prepare(`
  WITH daily_meter_data AS (
    SELECT
      DATE(mr.timestamp) as date,
      mr.meter_id,
      m.meter_type,
      COALESCE(m.subtype, 'main') as subtype,
      m.name as meter_name,
      MIN(mr.value) as min_value,
      MAX(mr.value) as max_value
    FROM meter_readings mr
    JOIN meters m ON mr.meter_id = m.id
    WHERE m.apartment_id = ?
      AND mr.timestamp >= ?
      AND mr.timestamp <= ?
      AND mr.meter_id IS NOT NULL
    GROUP BY DATE(mr.timestamp), mr.meter_id
  )
  SELECT
    date,
    meter_type,
    subtype,
    meter_name,
    CASE WHEN max_value - min_value >= 0 THEN max_value - min_value ELSE 0 END as consumption,
    min_value,
    max_value
  FROM daily_meter_data
  ORDER BY date ASC, meter_type, subtype
`);

const getWeeklyConsumptionByMeter = db.prepare(`
  WITH weekly_meter_data AS (
    SELECT
      strftime('%Y-W%W', mr.timestamp) as week,
      strftime('%Y-%m-%d', mr.timestamp, 'weekday 0', '-6 days') as week_start,
      mr.meter_id,
      m.meter_type,
      MIN(mr.value) as min_value,
      MAX(mr.value) as max_value
    FROM meter_readings mr
    JOIN meters m ON mr.meter_id = m.id
    WHERE m.apartment_id = ?
      AND mr.timestamp >= ?
      AND mr.timestamp <= ?
      AND mr.meter_id IS NOT NULL
    GROUP BY strftime('%Y-W%W', mr.timestamp), mr.meter_id
  )
  SELECT
    week,
    MIN(week_start) as date,
    meter_type,
    SUM(CASE WHEN max_value - min_value >= 0 THEN max_value - min_value ELSE 0 END) as consumption,
    SUM(min_value) as min_value,
    SUM(max_value) as max_value,
    COUNT(*) as meter_count
  FROM weekly_meter_data
  GROUP BY week, meter_type
  ORDER BY week ASC
`);

const getWeeklyConsumptionBySubtype = db.prepare(`
  WITH weekly_meter_data AS (
    SELECT
      strftime('%Y-W%W', mr.timestamp) as week,
      strftime('%Y-%m-%d', mr.timestamp, 'weekday 0', '-6 days') as week_start,
      mr.meter_id,
      m.meter_type,
      COALESCE(m.subtype, 'main') as subtype,
      m.name as meter_name,
      MIN(mr.value) as min_value,
      MAX(mr.value) as max_value
    FROM meter_readings mr
    JOIN meters m ON mr.meter_id = m.id
    WHERE m.apartment_id = ?
      AND mr.timestamp >= ?
      AND mr.timestamp <= ?
      AND mr.meter_id IS NOT NULL
    GROUP BY strftime('%Y-W%W', mr.timestamp), mr.meter_id
  )
  SELECT
    week,
    MIN(week_start) as date,
    meter_type,
    subtype,
    meter_name,
    CASE WHEN max_value - min_value >= 0 THEN max_value - min_value ELSE 0 END as consumption,
    min_value,
    max_value
  FROM weekly_meter_data
  ORDER BY week ASC, meter_type, subtype
`);

const getMonthlyConsumptionByMeter = db.prepare(`
  WITH monthly_meter_data AS (
    SELECT
      strftime('%Y-%m', mr.timestamp) as month,
      mr.meter_id,
      m.meter_type,
      MIN(mr.value) as min_value,
      MAX(mr.value) as max_value
    FROM meter_readings mr
    JOIN meters m ON mr.meter_id = m.id
    WHERE m.apartment_id = ?
      AND mr.timestamp >= ?
      AND mr.timestamp <= ?
      AND mr.meter_id IS NOT NULL
    GROUP BY strftime('%Y-%m', mr.timestamp), mr.meter_id
  )
  SELECT
    month,
    meter_type,
    SUM(CASE WHEN max_value - min_value >= 0 THEN max_value - min_value ELSE 0 END) as consumption,
    SUM(min_value) as min_value,
    SUM(max_value) as max_value,
    COUNT(*) as meter_count
  FROM monthly_meter_data
  GROUP BY month, meter_type
  ORDER BY month ASC
`);

const getMonthlyConsumptionPerMeter = db.prepare(`
  SELECT
    strftime('%Y-%m', mr.timestamp) as month,
    mr.meter_id,
    m.name as meter_name,
    m.meter_type,
    CASE WHEN MAX(mr.value) - MIN(mr.value) >= 0 THEN MAX(mr.value) - MIN(mr.value) ELSE 0 END as consumption,
    MIN(mr.value) as min_value,
    MAX(mr.value) as max_value
  FROM meter_readings mr
  JOIN meters m ON mr.meter_id = m.id
  WHERE m.apartment_id = ?
    AND mr.timestamp >= ?
    AND mr.timestamp <= ?
    AND mr.meter_id IS NOT NULL
  GROUP BY strftime('%Y-%m', mr.timestamp), mr.meter_id
  ORDER BY month ASC, m.meter_type ASC, m.name ASC
`);

const getMonthlyConsumptionBySubtype = db.prepare(`
  WITH monthly_meter_data AS (
    SELECT
      strftime('%Y-%m', mr.timestamp) as month,
      mr.meter_id,
      m.meter_type,
      COALESCE(m.subtype, 'main') as subtype,
      m.name as meter_name,
      MIN(mr.value) as min_value,
      MAX(mr.value) as max_value
    FROM meter_readings mr
    JOIN meters m ON mr.meter_id = m.id
    WHERE m.apartment_id = ?
      AND mr.timestamp >= ?
      AND mr.timestamp <= ?
      AND mr.meter_id IS NOT NULL
    GROUP BY strftime('%Y-%m', mr.timestamp), mr.meter_id
  )
  SELECT
    month as date,
    meter_type,
    subtype,
    meter_name,
    CASE WHEN max_value - min_value >= 0 THEN max_value - min_value ELSE 0 END as consumption,
    min_value,
    max_value
  FROM monthly_meter_data
  ORDER BY month ASC, meter_type, subtype
`);

const getConsumptionData = db.prepare(`
  SELECT 
    DATE(timestamp) as date,
    meter_type,
    MAX(value) - MIN(value) as consumption
  FROM meter_readings
  WHERE apartment_id = ?
    AND timestamp >= datetime('now', ?)
  GROUP BY DATE(timestamp), meter_type
  ORDER BY date ASC
`);

const getConsumptionDataWithOffset = db.prepare(`
  SELECT 
    DATE(mr.timestamp) as date,
    m.meter_type,
    m.subtype,
    m.name as meter_name,
    SUM(mr.value) as daily_value,
    m.initial_value
  FROM meter_readings mr
  JOIN meters m ON mr.meter_id = m.id
  WHERE m.apartment_id = ?
    AND mr.timestamp >= datetime('now', ?)
    AND mr.meter_id IS NOT NULL
  GROUP BY DATE(mr.timestamp), m.id
  ORDER BY date ASC
`);

// ============================================================================
// STATISTICS
// ============================================================================

const getApartmentStatistics = db.prepare(`
  SELECT a.id, a.name, a.description, 
    COUNT(DISTINCT mr.meter_type) as meter_types_count, 
    COUNT(mr.id) as total_readings, 
    MAX(mr.timestamp) as last_reading 
  FROM apartments a 
  LEFT JOIN meter_readings mr ON a.id = mr.apartment_id 
  GROUP BY a.id
`);

const getSystemStatistics = db.prepare(`
  SELECT 
    (SELECT COUNT(*) FROM apartments) as total_apartments, 
    (SELECT COUNT(*) FROM users) as total_users, 
    (SELECT COUNT(*) FROM meter_readings) as total_readings, 
    (SELECT MAX(timestamp) FROM meter_readings) as last_reading_time
`);

// ============================================================================
// MESSAGES
// ============================================================================

const insertMessage = db.prepare(`
  INSERT INTO messages (user_id, apartment_id, subject, message_type, content, html_content) 
  VALUES (?, ?, ?, ?, ?, ?)
`);

const getUserMessages = db.prepare(`
  SELECT * FROM messages 
  WHERE user_id = ? 
  ORDER BY created_at DESC 
  LIMIT ?
`);

const getUnreadMessageCount = db.prepare(`
  SELECT COUNT(*) as count 
  FROM messages 
  WHERE user_id = ? AND is_read = 0
`);

const markMessageAsRead = db.prepare(`
  UPDATE messages 
  SET is_read = 1 
  WHERE id = ? AND user_id = ?
`);

const markAllMessagesAsRead = db.prepare(`
  UPDATE messages 
  SET is_read = 1 
  WHERE user_id = ?
`);

const deleteMessage = db.prepare(`
  DELETE FROM messages 
  WHERE id = ? AND user_id = ?
`);

const getMessageById = db.prepare(`
  SELECT * FROM messages 
  WHERE id = ? AND user_id = ?
`);

// ============================================================================
// UTILITIES
// ============================================================================

const dbUtils = {
  insertReadingsBatch: (readings) => {
    const insertBatch = db.transaction((items) => {
      const results = [];
      const errors = [];
      
      for (let i = 0; i < items.length; i++) {
        try {
          const reading = items[i];
          const result = insertReading.run(
            reading.apartment_id,
            reading.meter_type,
            reading.value,
            reading.unit,
            reading.timestamp || new Date().toISOString()
          );
          results.push({ index: i, id: result.lastInsertRowid });
        } catch (error) {
          errors.push({ index: i, error: error.message });
        }
      }
      
      return { results, errors };
    });
    
    return insertBatch(readings);
  },
  
  createBackup: (backupPath) => {
    const backup = db.backup(backupPath);
    return new Promise((resolve, reject) => {
      backup.step(-1);
      if (backup.remaining === 0) {
        backup.close();
        resolve();
      } else {
        reject(new Error('Backup fehlgeschlagen'));
      }
    });
  },
  
  getDatabaseInfo: () => {
    const info = {
      path: db.name,
      inTransaction: db.inTransaction,
      readonly: db.readonly,
      memory: db.memory,
      tables: []
    };
    
    const tables = db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all();
    const allowedTables = ['apartments', 'users', 'meter_readings', 'messages', 'meters', 'user_apartments'];
    
    tables.forEach(table => {
      if (!allowedTables.includes(table.name)) {
        return;
      }
      
      const count = db.prepare(`SELECT COUNT(*) as count FROM ${table.name}`).get();
      info.tables.push({
        name: table.name,
        rows: count.count
      });
    });
    
    return info;
  }
};

// ============================================================================
// EXPORT
// ============================================================================

module.exports = {
  db,
  dbFunctions: {
    // Users
    getUserByUsername,
    getUserByNextcloudUsername,
    setUserNextcloudUsername,
    getUserById,
    getAllUsers,
    createUser,
    updateUser,
    deleteUser,
    updateLastLogin,
    updateUserPassword,
    updateUserPreferences,
    createNcUser,
    syncNcUser,
    
    // Apartments
    getAllApartments,
    getApartmentById,
    createApartment,
    updateApartment,
    deleteApartment,
    
    // User-Apartments
    getUserApartments,
    addUserApartment,
    removeUserApartment,
    clearUserApartments,
    userHasApartmentAccess,
    
    // Meters (NEU)
    getAllMeters,
    getMeterById,
    getMeterBySerialNumber,
    getMetersByApartment,
    createMeter,
    updateMeter,
    deleteMeter,
    
    // Readings
    insertReading,
    insertReadingWithMeterId,
    getReadingsByApartment,
    getReadingsByApartmentAndDateRange,
    getReadingsByApartmentAndDateRangeWithMeterId,
    getAllReadings,
    getAllReadingsWithDateRange,
    getLatestReadingByType,
    getLatestReadings,
    getCurrentReadings,
    getCurrentReadingsWithOffset,
    getReadingsByMeter,
    getTotalReadingsCount,
    getReadingsCountByApartment,
    deleteReadingById,
    deleteReadingsByApartment,
    
    // Consumption
    getDailyConsumption,
    getMonthlyConsumption,
    getWeeklyConsumption,
    getMonthlyConsumptionImproved,
    getConsumptionData,
    getConsumptionDataWithOffset,
    // Verbesserte Verbrauchsabfragen mit meter_id
    getDailyConsumptionByMeter,
    getWeeklyConsumptionByMeter,
    getMonthlyConsumptionByMeter,
    getMonthlyConsumptionPerMeter,
    // Verbrauchsabfragen mit Subtypen (für getrennte Anzeige)
    getDailyConsumptionBySubtype,
    getWeeklyConsumptionBySubtype,
    getMonthlyConsumptionBySubtype,
    
    // Statistics
    getApartmentStatistics,
    getSystemStatistics,
    
    // Messages
    insertMessage,
    getUserMessages,
    getUnreadMessageCount,
    markMessageAsRead,
    markAllMessagesAsRead,
    deleteMessage,
    getMessageById
  },
  dbUtils
};