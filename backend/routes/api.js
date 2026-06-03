const express = require('express');
const router = express.Router();
const { db, dbFunctions, dbUtils } = require('../database');
const { authenticateToken, requireRole, checkApartmentAccess, hashPassword } = require('../auth');
const { generateConsumptionPDF } = require('../services/pdfService');
const { loginValidator, emailValidator, meterReadingValidator } = require('../middleware/validators');
const { calculateYearlyForecast } = require('../services/heatingDegreeService');
const raspberryPiService = require('../services/raspberryPiHttpService');

// ============================================================================
// WOHNUNGEN
// ============================================================================

/**
 * GET /api/apartments
 * Alle Wohnungen abrufen
 * Mieter sehen nur ihre eigene Wohnung, Admin und Owner sehen alle
 */
router.get('/apartments', authenticateToken, (req, res) => {
  try {
    const apartments = dbFunctions.getAllApartments.all();
    
    // Mieter sehen nur ihre eigene Wohnung
    if (req.user.role === 'tenant') {
      const userApartment = apartments.filter(apt => apt.id === req.user.apartment_id);
      return res.json(userApartment);
    }
    
    // Admin und Owner sehen alle Wohnungen
    res.json(apartments);
  } catch (error) {
    console.error('Fehler beim Abrufen der Wohnungen:', error);
    res.status(500).json({ error: 'Serverfehler beim Abrufen der Wohnungen' });
  }
});

/**
 * GET /api/my-apartments
 * Wohnungen, auf die der eingeloggte Nutzer Zugriff hat.
 * Admin: alle; Owner/Mieter: zugeordnete (user_apartments), Fallback apartment_id.
 * Spiegelt die Logik von checkApartmentAccess (auth.js) wider.
 */
router.get('/my-apartments', authenticateToken, (req, res) => {
  try {
    const all = dbFunctions.getAllApartments.all();

    if (req.user.role === 'admin') {
      return res.json(all);
    }

    const joined = dbFunctions.getUserApartments.all(req.user.id);
    let ids = joined.map(a => a.id);
    if (ids.length === 0 && req.user.apartment_id) {
      ids = [req.user.apartment_id];
    }

    res.json(all.filter(a => ids.includes(a.id)));
  } catch (error) {
    console.error('Fehler beim Abrufen der eigenen Wohnungen:', error);
    res.status(500).json({ error: 'Serverfehler' });
  }
});

/**
 * GET /api/apartments/:id
 * Einzelne Wohnung abrufen
 */
router.get('/apartments/:id', authenticateToken, (req, res) => {
  try {
    const apartmentId = parseInt(req.params.id);
    
    // Zugriffskontrolle
    if (req.user.role === 'tenant' && req.user.apartment_id !== apartmentId) {
      return res.status(403).json({ error: 'Keine Berechtigung für diese Wohnung' });
    }
    
    const apartment = dbFunctions.getApartmentById.get(apartmentId);
    
    if (!apartment) {
      return res.status(404).json({ error: 'Wohnung nicht gefunden' });
    }
    
    res.json(apartment);
  } catch (error) {
    console.error('Fehler beim Abrufen der Wohnung:', error);
    res.status(500).json({ error: 'Serverfehler' });
  }
});

/**
 * PUT /api/apartments/:id
 * Wohnung aktualisieren (nur Admin)
 */
router.put('/apartments/:id', authenticateToken, requireRole('admin'), (req, res) => {
  try {
    const apartmentId = parseInt(req.params.id);
    const apartment = dbFunctions.getApartmentById.get(apartmentId);
    if (!apartment) return res.status(404).json({ error: 'Wohnung nicht gefunden' });

    const name         = req.body.name         !== undefined ? req.body.name         : apartment.name;
    const description  = req.body.description  !== undefined ? req.body.description  : apartment.description;
    const floorAreaM2  = req.body.floor_area_m2 !== undefined ? req.body.floor_area_m2 : apartment.floor_area_m2;

    dbFunctions.updateApartment.run(name, description, floorAreaM2, apartmentId);
    res.json(dbFunctions.getApartmentById.get(apartmentId));
  } catch (error) {
    console.error('Fehler beim Aktualisieren der Wohnung:', error);
    res.status(500).json({ error: 'Serverfehler', message: error.message });
  }
});

/**
 * GET /api/apartments/:id/statistics
 * Statistiken für eine Wohnung
 */
router.get('/apartments/:id/statistics', authenticateToken, checkApartmentAccess, (req, res) => {
  try {
    const apartmentId = parseInt(req.params.id);
    const stats = dbFunctions.getApartmentStatistics.all().find(s => s.id === apartmentId);
    
    if (!stats) {
      return res.status(404).json({ error: 'Wohnung nicht gefunden' });
    }
    
    res.json(stats);
  } catch (error) {
    console.error('Fehler beim Abrufen der Statistiken:', error);
    res.status(500).json({ error: 'Serverfehler' });
  }
});
// ============================================================================
// USER-APARTMENT MANAGEMENT (NEU)
// ============================================================================

router.get('/users/:userId/apartments', authenticateToken, requireRole('admin'), (req, res) => {
  try {
    const userId = parseInt(req.params.userId);
    const apartments = dbFunctions.getUserApartments.all(userId);
    res.json(apartments);
  } catch (error) {
    console.error('Fehler beim Abrufen der User-Wohnungen:', error);
    res.status(500).json({ error: 'Serverfehler' });
  }
});

router.post('/users/:userId/apartments', authenticateToken, requireRole('admin'), (req, res) => {
  try {
    const userId = parseInt(req.params.userId);
    const { apartment_id } = req.body;
    
    if (!apartment_id) {
      return res.status(400).json({ error: 'apartment_id erforderlich' });
    }
    
    dbFunctions.addUserApartment.run(userId, apartment_id);
    res.json({ 
      success: true, 
      message: 'Wohnung erfolgreich zugeordnet' 
    });
  } catch (error) {
    console.error('Fehler beim Zuordnen der Wohnung:', error);
    res.status(500).json({ error: 'Serverfehler' });
  }
});

router.delete('/users/:userId/apartments/:apartmentId', authenticateToken, requireRole('admin'), (req, res) => {
  try {
    const userId = parseInt(req.params.userId);
    const apartmentId = parseInt(req.params.apartmentId);
    
    dbFunctions.removeUserApartment.run(userId, apartmentId);
    res.json({ 
      success: true, 
      message: 'Wohnung erfolgreich entfernt' 
    });
  } catch (error) {
    console.error('Fehler beim Entfernen der Wohnung:', error);
    res.status(500).json({ error: 'Serverfehler' });
  }
});

router.put('/users/:userId/apartments', authenticateToken, requireRole('admin'), (req, res) => {
  try {
    const userId = parseInt(req.params.userId);
    const { apartment_ids } = req.body;
    
    if (!Array.isArray(apartment_ids)) {
      return res.status(400).json({ error: 'apartment_ids muss ein Array sein' });
    }
    
    // Lösche alle bestehenden Zuordnungen
    dbFunctions.clearUserApartments.run(userId);
    
    // Füge neue Zuordnungen hinzu
    for (const apartmentId of apartment_ids) {
      dbFunctions.addUserApartment.run(userId, apartmentId);
    }
    
    res.json({ 
      success: true, 
      message: 'Wohnungen erfolgreich aktualisiert',
      count: apartment_ids.length
    });
  } catch (error) {
    console.error('Fehler beim Aktualisieren der Wohnungen:', error);
    res.status(500).json({ error: 'Serverfehler', message: error.message });
  }
});


// ============================================================================
// ZÄHLERSTÄNDE
// ============================================================================

/**
 * GET /api/readings/:apartmentId
 * Zählerstände für eine Wohnung abrufen
 */
router.get('/readings/:apartmentId', authenticateToken, checkApartmentAccess, (req, res) => {
  try {
    const apartmentId = parseInt(req.params.apartmentId);
    const limit = parseInt(req.query.limit) || 100;
    const startDate = req.query.start_date;
    const endDate = req.query.end_date;
    const meterType = req.query.meter_type;
    
    let readings;
    
    // Wenn Datumsbereich angegeben
    if (startDate && endDate) {
      readings = dbFunctions.getReadingsByApartmentAndDateRange.all(
        apartmentId,
        startDate,
        endDate
      );
      
      // Optional nach Zählertyp filtern
      if (meterType) {
        readings = readings.filter(r => r.meter_type === meterType);
      }
    } else {
      readings = dbFunctions.getReadingsByApartment.all(apartmentId, limit);
      
      // Optional nach Zählertyp filtern
      if (meterType) {
        readings = readings.filter(r => r.meter_type === meterType);
      }
    }
    
    res.json(readings);
  } catch (error) {
    console.error('Fehler beim Abrufen der Zählerstände:', error);
    res.status(500).json({ error: 'Serverfehler beim Abrufen der Zählerstände' });
  }
});

/**
 * GET /api/readings/:apartmentId/current
 * Aktuelle Zählerstände für eine Wohnung (neueste Werte pro Zählertyp)
 * Berücksichtigt initial_value aus der meters-Tabelle für korrekte absolute Werte
 */
router.get('/readings/:apartmentId/current', authenticateToken, checkApartmentAccess, (req, res) => {
  try {
    const apartmentId = parseInt(req.params.apartmentId);
    
    // Versuche zuerst die neue Methode mit meter_id und initial_value
    const metersWithReadings = dbFunctions.getCurrentReadingsWithOffset.all(apartmentId);
    
    if (metersWithReadings && metersWithReadings.length > 0) {
      // Gruppiere nach meter_type für Abwärtskompatibilität
      const result = {
        heat: null,
        water_cold: null,
        water_hot: null,
        apartment_id: apartmentId,
        // Detaillierte Zähler-Informationen
        meters: metersWithReadings
      };
      
      // Für jedes meter_type die Werte summieren (für Legacy-Kompatibilität)
      metersWithReadings.forEach(meter => {
        if (meter.value !== null) {
          const existing = result[meter.meter_type];
          // Falls mehrere Zähler desselben Typs, summiere die Werte
          if (!existing) {
            result[meter.meter_type] = {
              id: meter.meter_id,
              apartment_id: meter.apartment_id,
              meter_type: meter.meter_type,
              value: meter.value,
              raw_value: meter.raw_value,
              initial_value: meter.initial_value,
              unit: meter.unit,
              timestamp: meter.timestamp,
              meter_name: meter.meter_name,
              serial_number: meter.serial_number,
              subtype: meter.subtype,
              meter_count: 1
            };
          } else {
            // Summiere Werte von mehreren Zählern desselben Typs
            existing.value += meter.value;
            existing.raw_value += meter.raw_value;
            existing.initial_value += (meter.initial_value || 0);
            existing.meter_count += 1;
            // Aktualisiere Timestamp falls dieser neuer ist
            if (new Date(meter.timestamp) > new Date(existing.timestamp)) {
              existing.timestamp = meter.timestamp;
            }
            // Setze meter_name auf "Summe" wenn mehrere Zähler
            existing.meter_name = `${existing.meter_count} Zähler (Summe)`;
            existing.serial_number = null;
            existing.subtype = null;
          }
        }
      });
      
      return res.json(result);
    }
    
    // Fallback: Legacy-Methode ohne meter_id (für alte Daten)
    const heat = dbFunctions.getLatestReadingByType.get(apartmentId, 'heat');
    const waterCold = dbFunctions.getLatestReadingByType.get(apartmentId, 'water_cold');
    const waterHot = dbFunctions.getLatestReadingByType.get(apartmentId, 'water_hot');
    
    res.json({
      heat: heat || null,
      water_cold: waterCold || null,
      water_hot: waterHot || null,
      apartment_id: apartmentId
    });
  } catch (error) {
    console.error('Fehler beim Abrufen der aktuellen Zählerstände:', error);
    res.status(500).json({ error: 'Serverfehler' });
  }
});

/**
 * GET /api/consumption/:apartmentId
 * Täglicher Verbrauch für eine Wohnung
 */
router.get('/consumption/:apartmentId', authenticateToken, checkApartmentAccess, (req, res) => {
  try {
    const apartmentId = parseInt(req.params.apartmentId);
    const startDate = req.query.start_date || new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
    const endDate = req.query.end_date || new Date().toISOString();

    // Versuche zuerst die neue Methode mit meter_id (korrekt bei mehreren Zählern)
    let consumption = dbFunctions.getDailyConsumptionByMeter.all(
      apartmentId,
      startDate,
      endDate
    );

    // Fallback auf Legacy-Methode wenn keine Daten mit meter_id
    if (!consumption || consumption.length === 0) {
      consumption = dbFunctions.getDailyConsumption.all(
        apartmentId,
        startDate,
        endDate
      );
    }

    res.json(consumption);
  } catch (error) {
    console.error('Fehler beim Abrufen des Verbrauchs:', error);
    res.status(500).json({ error: 'Serverfehler' });
  }
});

/**
 * GET /api/consumption/:apartmentId/monthly
 * Monatlicher Verbrauch für eine Wohnung
 */
router.get('/consumption/:apartmentId/monthly', authenticateToken, checkApartmentAccess, (req, res) => {
  try {
    const apartmentId = parseInt(req.params.apartmentId);
    const startDate = req.query.start_date || new Date(Date.now() - 365 * 24 * 60 * 60 * 1000).toISOString();
    const endDate = req.query.end_date || new Date().toISOString();

    // Versuche zuerst die neue Methode mit meter_id (korrekt bei mehreren Zählern)
    let consumption = dbFunctions.getMonthlyConsumptionByMeter.all(
      apartmentId,
      startDate,
      endDate
    );

    // Fallback auf Legacy-Methode wenn keine Daten mit meter_id
    if (!consumption || consumption.length === 0) {
      consumption = dbFunctions.getMonthlyConsumption.all(
        apartmentId,
        startDate,
        endDate
      );
    }

    res.json(consumption);
  } catch (error) {
    console.error('Fehler beim Abrufen des monatlichen Verbrauchs:', error);
    res.status(500).json({ error: 'Serverfehler' });
  }
});

/**
 * GET /api/consumption/:apartmentId/monthly-per-meter
 * Monatlicher Verbrauch pro einzelnem Zähler (für separate Darstellung)
 */
router.get('/consumption/:apartmentId/monthly-per-meter', authenticateToken, checkApartmentAccess, (req, res) => {
  try {
    const apartmentId = parseInt(req.params.apartmentId);
    const startDate = req.query.start_date || new Date(Date.now() - 365 * 24 * 60 * 60 * 1000).toISOString();
    const endDate = req.query.end_date || new Date().toISOString();

    const consumption = dbFunctions.getMonthlyConsumptionPerMeter.all(apartmentId, startDate, endDate);
    res.json(consumption);
  } catch (error) {
    console.error('Fehler beim Abrufen des Verbrauchs pro Zähler:', error);
    res.status(500).json({ error: 'Serverfehler' });
  }
});

/**
 * GET /api/consumption/:apartmentId/chart
 * Verbrauchsdaten optimiert für Charts mit Subtype-Unterstützung
 */
router.get('/consumption/:apartmentId/chart', authenticateToken, checkApartmentAccess, (req, res) => {
  try {
    const apartmentId = parseInt(req.params.apartmentId);
    const days = parseInt(req.query.days) || 30;

    const endDate = new Date();
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days);

    let consumption;
    let subtypeData;
    let period;

    // Hilfsfunktionen: Hole Daten mit Subtypen für gestapelte Balken
    const getDailySubtypeData = () => {
      let data = dbFunctions.getDailyConsumptionBySubtype.all(
        apartmentId,
        startDate.toISOString(),
        endDate.toISOString()
      );
      return data || [];
    };

    const getWeeklySubtypeData = () => {
      let data = dbFunctions.getWeeklyConsumptionBySubtype.all(
        apartmentId,
        startDate.toISOString(),
        endDate.toISOString()
      );
      return data || [];
    };

    const getMonthlySubtypeData = () => {
      let data = dbFunctions.getMonthlyConsumptionBySubtype.all(
        apartmentId,
        startDate.toISOString(),
        endDate.toISOString()
      );
      return data || [];
    };

    // Hilfsfunktion: Aggregierte Daten (Fallback)
    const getDailyData = () => {
      let data = dbFunctions.getDailyConsumptionByMeter.all(
        apartmentId,
        startDate.toISOString(),
        endDate.toISOString()
      );
      if (!data || data.length === 0) {
        data = dbFunctions.getDailyConsumption.all(
          apartmentId,
          startDate.toISOString(),
          endDate.toISOString()
        );
      }
      return data || [];
    };

    const getMonthlyData = () => {
      let data = dbFunctions.getMonthlyConsumptionByMeter.all(
        apartmentId,
        startDate.toISOString(),
        endDate.toISOString()
      );
      if (!data || data.length === 0) {
        data = dbFunctions.getMonthlyConsumptionImproved.all(
          apartmentId,
          startDate.toISOString(),
          endDate.toISOString()
        );
      }
      return data || [];
    };

    // Bei mehr als 180 Tagen: Monatliche Aggregation
    if (days > 180) {
      consumption = getMonthlyData();
      subtypeData = getMonthlySubtypeData();

      consumption = consumption.map(item => ({
        ...item,
        date: item.month,
        displayDate: item.month
      }));
      period = 'monthly';
    }
    // Bei 61-180 Tagen: Wöchentliche Aggregation
    else if (days > 60) {
      subtypeData = getWeeklySubtypeData();

      // Aggregiere auch nach meter_type für Gesamtwerte
      const dailyData = getDailyData();
      const weeklyData = {};
      dailyData.forEach(item => {
        const date = new Date(item.date);
        const monday = new Date(date);
        monday.setDate(date.getDate() - (date.getDay() || 7) + 1);
        const weekKey = monday.toISOString().split('T')[0];

        if (!weeklyData[weekKey]) {
          weeklyData[weekKey] = { date: weekKey };
        }

        if (!weeklyData[weekKey][item.meter_type]) {
          weeklyData[weekKey][item.meter_type] = 0;
        }
        weeklyData[weekKey][item.meter_type] += item.consumption;
      });

      consumption = Object.values(weeklyData);
      period = 'weekly';
    }
    // Bei bis zu 60 Tagen: Tägliche Daten
    else {
      consumption = getDailyData();
      subtypeData = getDailySubtypeData();
      period = 'daily';
    }
    
    // Gruppiere nach Datum (falls noch nicht gruppiert)
    const groupedData = {};
    consumption.forEach(item => {
      const dateKey = item.date;
      if (!groupedData[dateKey]) {
        groupedData[dateKey] = { date: dateKey };
      }
      if (item.meter_type) {
        groupedData[dateKey][item.meter_type] = parseFloat((item.consumption || 0).toFixed(2));
      } else {
        // Bereits gruppierte Daten
        Object.keys(item).forEach(key => {
          if (key !== 'date') {
            groupedData[dateKey][key] = parseFloat((item[key] || 0).toFixed(2));
          }
        });
      }
    });

    // Gruppiere Subtype-Daten für gestapelte Balken
    const subtypeGroupedData = {};
    const meterKeys = new Set();

    if (subtypeData && subtypeData.length > 0) {
      subtypeData.forEach(item => {
        const dateKey = item.date;
        if (!subtypeGroupedData[dateKey]) {
          subtypeGroupedData[dateKey] = { date: dateKey };
        }

        // Erstelle einen eindeutigen Key für jeden Zähler (z.B. "water_cold_waschmaschine")
        const subtype = item.subtype || 'main';
        const meterKey = `${item.meter_type}_${subtype}`;
        meterKeys.add(meterKey);

        subtypeGroupedData[dateKey][meterKey] = parseFloat((item.consumption || 0).toFixed(3));

        // Speichere auch Metadaten für die Legende
        if (!subtypeGroupedData[dateKey]._meta) {
          subtypeGroupedData[dateKey]._meta = {};
        }
        subtypeGroupedData[dateKey]._meta[meterKey] = {
          meter_type: item.meter_type,
          subtype: subtype,
          meter_name: item.meter_name
        };
      });
    }

    const resultData = Object.values(groupedData);
    const subtypeResultData = Object.values(subtypeGroupedData);

    // Extrahiere alle verfügbaren Zähler-Keys für das Frontend
    const availableMeters = Array.from(meterKeys).map(key => {
      const [meterType, ...subtypeParts] = key.split('_');
      const subtype = subtypeParts.join('_');
      // Finde einen passenden Namen aus den Daten
      let meterName = key;
      for (const item of subtypeData) {
        if (item.meter_type === meterType && (item.subtype || 'main') === subtype) {
          meterName = item.meter_name || key;
          break;
        }
      }
      return {
        key: key,
        meter_type: meterType,
        subtype: subtype,
        name: meterName
      };
    });

    console.log(`Chart-Daten für Wohnung ${apartmentId}, ${days} Tage, ${period}: ${resultData.length} Einträge, ${subtypeResultData.length} Subtype-Einträge`);

    res.json({
      data: resultData,
      subtypeData: subtypeResultData,
      availableMeters: availableMeters,
      period: period,
      count: resultData.length,
      days: days
    });
  } catch (error) {
    console.error('Fehler beim Abrufen der Chart-Daten:', error);
    res.status(500).json({ 
      error: 'Serverfehler',
      message: error.message 
    });
  }
});
/**
 * GET /api/readings
 * Alle Zählerstände abrufen (nur für Admin und Owner)
 */
router.get('/readings', authenticateToken, requireRole('admin', 'owner'), (req, res) => {
  try {
    const limit = parseInt(req.query.limit) || 100;
    const startDate = req.query.start_date;
    const endDate = req.query.end_date;
    
    let readings;
    
    if (startDate && endDate) {
      readings = dbFunctions.getAllReadingsWithDateRange.all(startDate, endDate, limit);
    } else {
      readings = dbFunctions.getAllReadings.all(limit);
    }
    
    res.json(readings);
  } catch (error) {
    console.error('Fehler beim Abrufen aller Zählerstände:', error);
    res.status(500).json({ error: 'Serverfehler' });
  }
});

/**
 * GET /api/admin/readings
 * Paginierte Zählerstände für die Admin-Tabelle, mit Filter (Wohnung, Zählertyp)
 * und Sortierung. Nur Admin.
 *
 * Query: apartment_id, meter_type, sort (timestamp|apartment|meter_type|value|id),
 *        order (asc|desc), limit (max 500), offset
 * Antwort: { readings, total, limit, offset }
 */
router.get('/admin/readings', authenticateToken, requireRole('admin'), (req, res) => {
  try {
    // Whitelist gegen SQL-Injection — Spaltennamen dürfen nicht aus Nutzereingabe stammen
    const SORTABLE = {
      timestamp: 'mr.timestamp',
      apartment: 'a.name',
      meter_type: 'mr.meter_type',
      value: 'mr.value',
      meter_reading: 'meter_reading',
      id: 'mr.id',
    };
    const sortCol = SORTABLE[req.query.sort] || 'mr.timestamp';
    const order = String(req.query.order).toLowerCase() === 'asc' ? 'ASC' : 'DESC';

    const limit = Math.min(Math.max(parseInt(req.query.limit) || 50, 1), 500);
    const offset = Math.max(parseInt(req.query.offset) || 0, 0);

    const filters = [];
    const vals = [];
    if (req.query.apartment_id) {
      filters.push('mr.apartment_id = ?');
      vals.push(parseInt(req.query.apartment_id));
    }
    if (req.query.meter_type) {
      filters.push('mr.meter_type = ?');
      vals.push(req.query.meter_type);
    }
    const where = filters.length ? `WHERE ${filters.join(' AND ')}` : '';

    const total = db.prepare(`SELECT COUNT(*) AS c FROM meter_readings mr ${where}`).get(...vals).c;

    const readings = db.prepare(`
      SELECT mr.id, mr.apartment_id, a.name AS apartment_name,
             mr.meter_type, mr.value, mr.unit, mr.timestamp,
             m.initial_value,
             (mr.value + COALESCE(m.initial_value, 0)) AS meter_reading
      FROM meter_readings mr
      JOIN apartments a ON mr.apartment_id = a.id
      LEFT JOIN meters m ON mr.meter_id = m.id
      ${where}
      ORDER BY ${sortCol} ${order}, mr.id ${order}
      LIMIT ? OFFSET ?
    `).all(...vals, limit, offset);

    res.json({ readings, total, limit, offset });
  } catch (error) {
    console.error('Fehler beim Abrufen der Zählerstände (Admin):', error);
    res.status(500).json({ error: 'Serverfehler' });
  }
});

/**
 * GET /api/forecast/:apartmentId
 * Verbrauchsprognose für das Jahr
 */
router.get('/forecast/:apartmentId', authenticateToken, checkApartmentAccess, (req, res) => {
  try {
    const apartmentId = parseInt(req.params.apartmentId);
    const currentYear = new Date().getFullYear();

    // Hole Monatsdaten für das aktuelle Jahr
    const monthlyData = [];
    
    for (let month = 1; month <= 12; month++) {
      const startDate = new Date(currentYear, month - 1, 1).toISOString();
      const endDate = new Date(currentYear, month, 0, 23, 59, 59).toISOString();
      
      const readings = dbFunctions.getReadingsByApartmentAndDateRange.all(
        apartmentId,
        startDate,
        endDate
      );

      if (readings.length >= 2) {
        const consumption = {
          month,
          heat: 0,
          water_cold: 0,
          water_hot: 0
        };

        ['heat', 'water_cold', 'water_hot'].forEach(type => {
          const typeReadings = readings.filter(r => r.meter_type === type);
          if (typeReadings.length >= 2) {
            typeReadings.sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));
            consumption[type] = typeReadings[typeReadings.length - 1].value - typeReadings[0].value;
          }
        });

        // Nur hinzufügen wenn Monat bereits abgeschlossen ist oder aktueller Monat
        const now = new Date();
        if (month < now.getMonth() + 1 || (month === now.getMonth() + 1 && now.getDate() >= 15)) {
          monthlyData.push(consumption);
        }
      }
    }

    if (monthlyData.length === 0) {
      return res.json({
        success: false,
        message: 'Nicht genügend Daten für eine Prognose vorhanden',
        minDataPoints: 2
      });
    }

    const forecast = calculateYearlyForecast(monthlyData);

    if (!forecast) {
      return res.json({
        success: false,
        message: 'Prognose konnte nicht berechnet werden'
      });
    }

    res.json({
      success: true,
      forecast
    });

  } catch (error) {
    console.error('Fehler bei Prognose-Berechnung:', error);
    res.status(500).json({ error: 'Serverfehler' });
  }
});

// ============================================================================
// METER MANAGEMENT (NEU)
// ============================================================================

/**
 * GET /api/meters
 * Alle Zähler abrufen
 */
router.get('/meters', authenticateToken, (req, res) => {
  try {
    const meters = dbFunctions.getAllMeters.all();
    
    // Filter nach Berechtigung
    if (req.user.role === 'tenant' || req.user.role === 'owner') {
      const userApartments = dbFunctions.getUserApartments.all(req.user.id);
      const apartmentIds = userApartments.map(apt => apt.id);
      
      if (apartmentIds.length === 0 && req.user.apartment_id) {
        apartmentIds.push(req.user.apartment_id);
      }
      
      const filteredMeters = meters.filter(m => apartmentIds.includes(m.apartment_id));
      return res.json(filteredMeters);
    }
    
    // Admin sieht alles
    res.json(meters);
  } catch (error) {
    console.error('Fehler beim Abrufen der Zähler:', error);
    res.status(500).json({ error: 'Serverfehler' });
  }
});

/**
 * GET /api/meters/:id
 * Einzelnen Zähler abrufen
 */
router.get('/meters/:id', authenticateToken, (req, res) => {
  try {
    const meterId = parseInt(req.params.id);
    const meter = dbFunctions.getMeterById.get(meterId);
    
    if (!meter) {
      return res.status(404).json({ error: 'Zähler nicht gefunden' });
    }
    
    // Zugriffskontrolle
    if (req.user.role !== 'admin') {
      const userApartments = dbFunctions.getUserApartments.all(req.user.id);
      const apartmentIds = userApartments.map(apt => apt.id);
      
      if (apartmentIds.length === 0 && req.user.apartment_id) {
        apartmentIds.push(req.user.apartment_id);
      }
      
      if (!apartmentIds.includes(meter.apartment_id)) {
        return res.status(403).json({ error: 'Keine Berechtigung' });
      }
    }
    
    res.json(meter);
  } catch (error) {
    console.error('Fehler beim Abrufen des Zählers:', error);
    res.status(500).json({ error: 'Serverfehler' });
  }
});

/**
 * GET /api/apartments/:id/meters
 * Alle Zähler einer Wohnung
 */
router.get('/apartments/:id/meters', authenticateToken, checkApartmentAccess, (req, res) => {
  try {
    const apartmentId = parseInt(req.params.id);
    const meters = dbFunctions.getMetersByApartment.all(apartmentId);
    res.json(meters);
  } catch (error) {
    console.error('Fehler beim Abrufen der Zähler:', error);
    res.status(500).json({ error: 'Serverfehler' });
  }
});

/**
 * POST /api/meters
 * Neuen Zähler erstellen (nur Admin)
 */
router.post('/meters', authenticateToken, requireRole('admin'), (req, res) => {
  try {
    const {
      apartment_id,
      meter_type,
      subtype,
      serial_number,
      name,
      location,
      initial_value,
      unit
    } = req.body;
    
    const result = dbFunctions.createMeter.run(
      apartment_id,
      meter_type,
      subtype || 'apartment',
      serial_number,
      name,
      location,
      initial_value || 0,
      unit
    );
    
    res.json({
      success: true,
      message: 'Zähler erstellt',
      meter_id: result.lastInsertRowid
    });
  } catch (error) {
    console.error('Fehler beim Erstellen des Zählers:', error);
    res.status(500).json({ error: 'Serverfehler', message: error.message });
  }
});

/**
 * PUT /api/meters/:id
 * Zähler aktualisieren (nur Admin)
 */
router.put('/meters/:id', authenticateToken, requireRole('admin'), (req, res) => {
  try {
    const meterId = parseInt(req.params.id);
    const {
      apartment_id,
      meter_type,
      subtype,
      serial_number,
      name,
      location,
      initial_value,
      unit
    } = req.body;
    
    dbFunctions.updateMeter.run(
      apartment_id,
      meter_type,
      subtype,
      serial_number,
      name,
      location,
      initial_value,
      unit,
      meterId
    );
    
    res.json({
      success: true,
      message: 'Zähler aktualisiert'
    });
  } catch (error) {
    console.error('Fehler beim Aktualisieren:', error);
    res.status(500).json({ error: 'Serverfehler', message: error.message });
  }
});

/**
 * DELETE /api/meters/:id
 * Zähler löschen (nur Admin)
 */
router.delete('/meters/:id', authenticateToken, requireRole('admin'), (req, res) => {
  try {
    const meterId = parseInt(req.params.id);
    dbFunctions.deleteMeter.run(meterId);
    
    res.json({
      success: true,
      message: 'Zähler gelöscht'
    });
  } catch (error) {
    console.error('Fehler beim Löschen:', error);
    res.status(500).json({ error: 'Serverfehler', message: error.message });
  }
});

/**
 * GET /api/meters/:id/readings
 * Readings eines Zählers
 */
router.get('/meters/:id/readings', authenticateToken, (req, res) => {
  try {
    const meterId = parseInt(req.params.id);
    const limit = parseInt(req.query.limit) || 100;
    
    // Prüfe Zugriff
    const meter = dbFunctions.getMeterById.get(meterId);
    if (!meter) {
      return res.status(404).json({ error: 'Zähler nicht gefunden' });
    }
    
    if (req.user.role !== 'admin') {
      const userApartments = dbFunctions.getUserApartments.all(req.user.id);
      const apartmentIds = userApartments.map(apt => apt.id);
      
      if (apartmentIds.length === 0 && req.user.apartment_id) {
        apartmentIds.push(req.user.apartment_id);
      }
      
      if (!apartmentIds.includes(meter.apartment_id)) {
        return res.status(403).json({ error: 'Keine Berechtigung' });
      }
    }
    
    const readings = dbFunctions.getReadingsByMeter.all(meterId, limit);
    res.json(readings);
  } catch (error) {
    console.error('Fehler beim Abrufen der Readings:', error);
    res.status(500).json({ error: 'Serverfehler' });
  }
});
// ============================================================================
// ZAEHLER
// ============================================================================
/**
 * GET /api/meters
 * Alle konfigurierten Zähler abrufen
 */
router.get('/meters', authenticateToken, requireRole('admin'), async (req, res) => {
  try {
    const config = await raspberryPiService.getSmartmeterConfig();
    const wmbus = await raspberryPiService.listWMBusMeters();
    
    res.json({
      success: true,
      tasmota_devices: config.tasmota_devices || [],
      wmbus_meters: wmbus,
      config_wmbus_meters: config.wmbus_meters || []
    });
  } catch (error) {
    console.error('Fehler beim Abrufen der Meter:', error);
    res.status(500).json({ 
      error: 'Konnte Meter nicht abrufen', 
      message: error.message 
    });
  }
});

/**
 * POST /api/meters/tasmota
 * Neuen Wärmezähler (Tasmota) hinzufügen
 */
router.post('/meters/tasmota', authenticateToken, requireRole('admin'), async (req, res) => {
  try {
    const result = await raspberryPiService.addTasmotaMeter(req.body);
    res.json(result);
  } catch (error) {
    console.error('Fehler beim Hinzufügen des Tasmota-Geräts:', error);
    res.status(400).json({ error: error.message });
  }
});

/**
 * PUT /api/meters/tasmota/:ip
 * Wärmezähler aktualisieren
 */
router.put('/meters/tasmota/:ip', authenticateToken, requireRole('admin'), async (req, res) => {
  try {
    const result = await raspberryPiService.updateTasmotaMeter(req.params.ip, req.body);
    res.json(result);
  } catch (error) {
    console.error('Fehler beim Aktualisieren des Tasmota-Geräts:', error);
    res.status(400).json({ error: error.message });
  }
});

/**
 * DELETE /api/meters/tasmota/:ip
 * Wärmezähler entfernen
 */
router.delete('/meters/tasmota/:ip', authenticateToken, requireRole('admin'), async (req, res) => {
  try {
    const result = await raspberryPiService.removeTasmotaMeter(req.params.ip);
    res.json(result);
  } catch (error) {
    console.error('Fehler beim Entfernen des Tasmota-Geräts:', error);
    res.status(400).json({ error: error.message });
  }
});

/**
 * POST /api/meters/wmbus
 * Neuen Wasserzähler (WMBus) hinzufügen
 */
router.post('/meters/wmbus', authenticateToken, requireRole('admin'), async (req, res) => {
  try {
    const result = await raspberryPiService.addWMBusMeter(req.body);
    res.json(result);
  } catch (error) {
    console.error('Fehler beim Hinzufügen des WMBus-Meters:', error);
    res.status(400).json({ error: error.message });
  }
});

/**
 * DELETE /api/meters/wmbus/:id
 * Wasserzähler entfernen
 */
router.delete('/meters/wmbus/:id', authenticateToken, requireRole('admin'), async (req, res) => {
  try {
    const result = await raspberryPiService.removeWMBusMeter(req.params.id);
    res.json(result);
  } catch (error) {
    console.error('Fehler beim Entfernen des WMBus-Meters:', error);
    res.status(400).json({ error: error.message });
  }
});

/**
 * GET /api/meters/connection-test
 * Verbindung zum Raspberry Pi testen
 */
router.get('/meters/connection-test', authenticateToken, requireRole('admin'), async (req, res) => {
  try {
    const result = await raspberryPiService.testConnection();
    res.json(result);
  } catch (error) {
    res.status(500).json({ 
      success: false, 
      message: error.message 
    });
  }
});
// ============================================================================
// BENUTZER
// ============================================================================

/**
 * GET /api/users
 * Alle Benutzer abrufen (nur für Admin)
 */
router.get('/users', authenticateToken, requireRole('admin'), (req, res) => {
  try {
    const users = dbFunctions.getAllUsers.all();
    res.json(users);
  } catch (error) {
    console.error('Fehler beim Abrufen der Benutzer:', error);
    res.status(500).json({ error: 'Serverfehler' });
  }
});

/**
 * GET /api/users/:id
 * Einzelnen Benutzer abrufen (Admin oder eigener Account)
 */
router.get('/users/:id', authenticateToken, (req, res) => {
  try {
    const userId = parseInt(req.params.id);
    
    // Nur Admin oder der Benutzer selbst darf zugreifen
    if (req.user.role !== 'admin' && req.user.id !== userId) {
      return res.status(403).json({ error: 'Keine Berechtigung' });
    }
    
    const user = dbFunctions.getUserById.get(userId);
    
    if (!user) {
      return res.status(404).json({ error: 'Benutzer nicht gefunden' });
    }
    
    res.json(user);
  } catch (error) {
    console.error('Fehler beim Abrufen des Benutzers:', error);
    res.status(500).json({ error: 'Serverfehler' });
  }
});

/**
 * GET /api/me
 * Aktuellen Benutzer abrufen
 */
router.get('/me', authenticateToken, (req, res) => {
  try {
    const user = dbFunctions.getUserById.get(req.user.id);
    
    if (!user) {
      return res.status(404).json({ error: 'Benutzer nicht gefunden' });
    }
    
    res.json(user);
  } catch (error) {
    console.error('Fehler beim Abrufen des Benutzers:', error);
    res.status(500).json({ error: 'Serverfehler' });
  }
});

/**
 * POST /api/users
 * Neuen Benutzer erstellen (nur Admin)
 */
router.post('/users', authenticateToken, requireRole('admin'), (req, res) => {
  try {
    const { username, password, role, apartment_id, name, email } = req.body;
    
    // Validierung
    if (!username || !password || !role || !name) {
      return res.status(400).json({ 
        error: 'Fehlende Pflichtfelder: username, password, role, name' 
      });
    }
    
    // Rolle validieren
    const validRoles = ['admin', 'owner', 'tenant'];
    if (!validRoles.includes(role)) {
      return res.status(400).json({ 
        error: 'Ungültige Rolle. Erlaubt sind: admin, owner, tenant' 
      });
    }
    
    // Passwort hashen
    const hashedPassword = hashPassword(password);
    
    // Benutzer erstellen
    const result = dbFunctions.createUser.run(
      username,
      hashedPassword,
      role,
      apartment_id || null,
      name,
      email || null
    );
    
    const newUser = dbFunctions.getUserById.get(result.lastInsertRowid);
    
    res.status(201).json(newUser);
  } catch (error) {
    if (error.message.includes('UNIQUE constraint failed')) {
      return res.status(409).json({ error: 'Benutzername existiert bereits' });
    }
    console.error('Fehler beim Erstellen des Benutzers:', error);
    res.status(500).json({ error: 'Serverfehler' });
  }
});

/**
 * PUT /api/users/:id
 * Benutzer aktualisieren (Admin oder eigener Account)
 */
router.put('/users/:id', authenticateToken, (req, res) => {
  try {
    const userId = parseInt(req.params.id);
    const { name, email, role, apartment_id, receive_consumption_reports } = req.body;
    
    // Nur Admin oder der Benutzer selbst darf aktualisieren
    if (req.user.role !== 'admin' && req.user.id !== userId) {
      return res.status(403).json({ error: 'Keine Berechtigung' });
    }
    
    // Nicht-Admins dürfen ihre Rolle nicht ändern
    if (req.user.role !== 'admin' && role) {
      return res.status(403).json({ 
        error: 'Sie können Ihre eigene Rolle nicht ändern' 
      });
    }
    
    const existingUser = dbFunctions.getUserById.get(userId);
    
    if (!existingUser) {
      return res.status(404).json({ error: 'Benutzer nicht gefunden' });
    }
    
    // Bereite die Werte vor
    const updateName = name !== undefined ? name : existingUser.name;
    const updateEmail = email !== undefined ? email : existingUser.email;
    const updateRole = (req.user.role === 'admin' && role !== undefined) ? role : existingUser.role;
    const updateApartmentId = apartment_id !== undefined ? apartment_id : existingUser.apartment_id;
    const updateReports = receive_consumption_reports !== undefined 
      ? (receive_consumption_reports ? 1 : 0) 
      : existingUser.receive_consumption_reports;
    
    // dbFunctions DB zugriff
    dbFunctions.updateUser.run(
    updateName,
    updateEmail,
    updateRole,
    updateApartmentId,
    updateReports,
    userId
    );
    
    const updatedUser = dbFunctions.getUserById.get(userId);
    
    console.log(`Benutzer ${updatedUser.username} aktualisiert`);
    
    res.json(updatedUser);
  } catch (error) {
    console.error('Fehler beim Aktualisieren des Benutzers:', error);
    res.status(500).json({ 
      error: 'Serverfehler',
      message: error.message 
    });
  }
});

/**
 * PUT /api/users/:id/password
 * Passwort ändern (Admin oder eigener Account)
 */
router.put('/users/:id/password', authenticateToken, (req, res) => {
  try {
    const userId = parseInt(req.params.id);
    const { old_password, new_password } = req.body;
    
    // Nur Admin oder der Benutzer selbst darf Passwort ändern
    if (req.user.role !== 'admin' && req.user.id !== userId) {
      return res.status(403).json({ error: 'Keine Berechtigung' });
    }
    
    if (!new_password) {
      return res.status(400).json({ error: 'Neues Passwort erforderlich' });
    }
    
    // Wenn nicht Admin, altes Passwort prüfen
    if (req.user.role !== 'admin') {
      if (!old_password) {
        return res.status(400).json({ error: 'Altes Passwort erforderlich' });
      }
      
      const user = dbFunctions.getUserByUsername.get(req.user.username);
      const bcrypt = require('bcryptjs');
      
      if (!bcrypt.compareSync(old_password, user.password)) {
        return res.status(401).json({ error: 'Altes Passwort ist falsch' });
      }
    }
    
    // Neues Passwort hashen und speichern
    const hashedPassword = hashPassword(new_password);
    dbFunctions.updateUserPassword.run(hashedPassword, userId);
    
    res.json({ message: 'Passwort erfolgreich geändert' });
  } catch (error) {
    console.error('Fehler beim Ändern des Passworts:', error);
    res.status(500).json({ error: 'Serverfehler' });
  }
});

/**
 * DELETE /api/users/:id
 * Benutzer löschen (nur Admin)
 */
router.delete('/users/:id', authenticateToken, requireRole('admin'), (req, res) => {
  try {
    const userId = parseInt(req.params.id);
    
    // Verhindere dass Admin sich selbst löscht
    if (req.user.id === userId) {
      return res.status(400).json({ 
        error: 'Sie können Ihren eigenen Account nicht löschen' 
      });
    }
    
    const user = dbFunctions.getUserById.get(userId);
    
    if (!user) {
      return res.status(404).json({ error: 'Benutzer nicht gefunden' });
    }
    
    dbFunctions.deleteUser.run(userId);
    
    res.json({ message: 'Benutzer erfolgreich gelöscht' });
  } catch (error) {
    console.error('Fehler beim Löschen des Benutzers:', error);
    res.status(500).json({ error: 'Serverfehler' });
  }
});

// ============================================================================
// SYSTEM & STATISTIKEN
// ============================================================================
/**
 * GET /api/export/pdf/:apartmentId/:year/:month
 * PDF-Export für Verbrauchsbericht
 */
router.get('/export/pdf/:apartmentId/:year/:month', authenticateToken, checkApartmentAccess, async (req, res) => {
  try {
    const apartmentId = parseInt(req.params.apartmentId);
    const year = parseInt(req.params.year);
    const month = parseInt(req.params.month);

    const apartment = dbFunctions.getApartmentById.get(apartmentId);
    
    if (!apartment) {
      return res.status(404).json({ error: 'Wohnung nicht gefunden' });
    }

    const pdfBuffer = await generateConsumptionPDF(apartmentId, year, month);
    
    const filename = `Verbrauchsbericht_${apartment.name.replace(/\s+/g, '_')}_${year}-${month.toString().padStart(2, '0')}.pdf`;

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('Content-Length', pdfBuffer.length);
    
    res.send(pdfBuffer);
    
    console.log(`PDF generiert: ${filename}`);
  } catch (error) {
    console.error('Fehler beim PDF-Export:', error);
    res.status(500).json({ error: 'PDF konnte nicht erstellt werden' });
  }
});

/**
 * GET /api/export/csv/:apartmentId/:year/:month
 * CSV-Export für Rohdaten
 */
router.get('/export/csv/:apartmentId/:year/:month', authenticateToken, checkApartmentAccess, async (req, res) => {
  try {
    const apartmentId = parseInt(req.params.apartmentId);
    const year = parseInt(req.params.year);
    const month = parseInt(req.params.month);

    const apartment = dbFunctions.getApartmentById.get(apartmentId);
    
    if (!apartment) {
      return res.status(404).json({ error: 'Wohnung nicht gefunden' });
    }

    const startDate = new Date(year, month - 1, 1).toISOString();
    const endDate = new Date(year, month, 0, 23, 59, 59).toISOString();
    const readings = dbFunctions.getReadingsByApartmentAndDateRange.all(apartmentId, startDate, endDate);

    // CSV Header
    let csv = 'Datum;Uhrzeit;Zählertyp;Wert;Einheit\n';

    // CSV Daten
    readings.forEach(reading => {
      const date = new Date(reading.timestamp);
      const dateStr = date.toLocaleDateString('de-DE');
      const timeStr = date.toLocaleTimeString('de-DE');
      const typeLabel = getMeterTypeLabel(reading.meter_type);
      
      csv += `${dateStr};${timeStr};${typeLabel};${reading.value};${reading.unit}\n`;
    });

    const filename = `Verbrauchsdaten_${apartment.name.replace(/\s+/g, '_')}_${year}-${month.toString().padStart(2, '0')}.csv`;

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    
    // UTF-8 BOM für Excel
    res.write('\ufeff');
    res.send(csv);
    
    console.log(`CSV generiert: ${filename}`);
  } catch (error) {
    console.error('Fehler beim CSV-Export:', error);
    res.status(500).json({ error: 'CSV konnte nicht erstellt werden' });
  }
});

function getMeterTypeLabel(type) {
  const labels = {
    heat: 'Wärme',
    water_cold: 'Kaltwasser',
    water_hot: 'Warmwasser'
  };
  return labels[type] || type;
}

/**
 * GET /api/statistics
 * System-Statistiken (nur Admin und Owner)
 */
router.get('/statistics', authenticateToken, requireRole('admin', 'owner'), (req, res) => {
  try {
    const systemStats = dbFunctions.getSystemStatistics.get();
    const apartmentStats = dbFunctions.getApartmentStatistics.all();
    
    res.json({
      system: systemStats,
      apartments: apartmentStats
    });
  } catch (error) {
    console.error('Fehler beim Abrufen der Statistiken:', error);
    res.status(500).json({ error: 'Serverfehler' });
  }
});

/**
 * GET /api/consumption/:apartmentId/monthly-comparison
 * Vergleich letzter abgeschlossener Monat mit Vormonat und Vorjahr
 */
router.get('/consumption/:apartmentId/monthly-comparison', authenticateToken, checkApartmentAccess, (req, res) => {
  try {
    const apartmentId = parseInt(req.params.apartmentId);
    
    const now = new Date();
    
    // Letzter abgeschlossener Monat (immer der Vormonat)
    let lastCompletedMonth = now.getMonth(); // 0-11
    let lastCompletedYear = now.getFullYear();
    
    if (lastCompletedMonth === 0) {
      lastCompletedMonth = 12;
      lastCompletedYear = lastCompletedYear - 1;
    }
    
    // Aktueller (= letzter abgeschlossener) Monat
    const current = getMonthConsumption(apartmentId, lastCompletedYear, lastCompletedMonth);
    
    // Vormonat (= 2 Monate zurück)
    let prevMonth = lastCompletedMonth - 1;
    let prevYear = lastCompletedYear;
    if (prevMonth === 0) {
      prevMonth = 12;
      prevYear = lastCompletedYear - 1;
    }
    const previous = getMonthConsumption(apartmentId, prevYear, prevMonth);
    
    // Vorjahr (gleicher Monat wie "current")
    const lastYear = getMonthConsumption(apartmentId, lastCompletedYear - 1, lastCompletedMonth);
    
    // Wenn keine Daten für den letzten abgeschlossenen Monat, return null
    if (!current) {
      return res.json({
        message: 'Keine Daten für den letzten abgeschlossenen Monat verfügbar',
        current: null,
        previous: null,
        lastYear: null
      });
    }
    
    // Berechne prozentuale Änderungen
    const comparison = {
      current: {
        month: `${lastCompletedYear}-${lastCompletedMonth.toString().padStart(2, '0')}`,
        heat: current.heat,
        water_cold: current.water_cold,
        water_hot: current.water_hot
      },
      previous: previous ? {
        month: `${prevYear}-${prevMonth.toString().padStart(2, '0')}`,
        heat: previous.heat,
        water_cold: previous.water_cold,
        water_hot: previous.water_hot,
        changes: {
          heat: calculatePercentageChange(current.heat, previous.heat),
          water_cold: calculatePercentageChange(current.water_cold, previous.water_cold),
          water_hot: calculatePercentageChange(current.water_hot, previous.water_hot)
        }
      } : null,
      lastYear: lastYear ? {
        month: `${lastCompletedYear - 1}-${lastCompletedMonth.toString().padStart(2, '0')}`,
        heat: lastYear.heat,
        water_cold: lastYear.water_cold,
        water_hot: lastYear.water_hot,
        changes: {
          heat: calculatePercentageChange(current.heat, lastYear.heat),
          water_cold: calculatePercentageChange(current.water_cold, lastYear.water_cold),
          water_hot: calculatePercentageChange(current.water_hot, lastYear.water_hot)
        }
      } : null
    };
    
    res.json(comparison);
  } catch (error) {
    console.error('Fehler beim Abrufen des Monatsvergleichs:', error);
    res.status(500).json({ error: 'Serverfehler' });
  }
});

function getMonthConsumption(apartmentId, year, month) {
  const startDate = new Date(year, month - 1, 1).toISOString();
  const endDate = new Date(year, month, 0, 23, 59, 59).toISOString();

  // Gleiche Methode wie der Chart: MAX-MIN pro Zähler, dann summiert
  const rows = dbFunctions.getMonthlyConsumptionByMeter.all(apartmentId, startDate, endDate);

  if (rows && rows.length > 0) {
    const consumption = { heat: 0, water_cold: 0, water_hot: 0 };
    rows.forEach(r => {
      if (consumption[r.meter_type] !== undefined) {
        consumption[r.meter_type] += r.consumption;
      }
    });
    return consumption;
  }

  // Fallback: Legacy-Methode (für alte Daten ohne meter_id)
  const readings = dbFunctions.getReadingsByApartmentAndDateRange.all(
    apartmentId,
    startDate,
    endDate
  );

  if (readings.length === 0) {
    return null;
  }

  const consumption = { heat: 0, water_cold: 0, water_hot: 0 };
  ['heat', 'water_cold', 'water_hot'].forEach(meterType => {
    const typeReadings = readings.filter(r => r.meter_type === meterType);
    if (typeReadings.length >= 2) {
      typeReadings.sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));
      consumption[meterType] = typeReadings[typeReadings.length - 1].value - typeReadings[0].value;
    }
  });

  return consumption;
}

function calculatePercentageChange(current, previous) {
  if (!previous || previous === 0) return null;
  return ((current - previous) / previous * 100).toFixed(1);
}

/**
 * GET /api/database/info
 * Datenbank-Informationen (nur Admin)
 */
router.get('/database/info', authenticateToken, requireRole('admin'), (req, res) => {
  try {
    const info = dbUtils.getDatabaseInfo();
    res.json(info);
  } catch (error) {
    console.error('Fehler beim Abrufen der Datenbank-Info:', error);
    res.status(500).json({ error: 'Serverfehler' });
  }
});

// ============================================================================
// ZÄHLER-VERWALTUNG (METERS)
// ============================================================================

/**
 * GET /api/meters
 * Alle Zähler abrufen (nur Admin)
 */
router.get('/meters', authenticateToken, requireRole('admin'), (req, res) => {
  try {
    const meters = dbFunctions.getAllMeters.all();
    res.json(meters);
  } catch (error) {
    console.error('Fehler beim Abrufen der Zähler:', error);
    res.status(500).json({ error: 'Serverfehler' });
  }
});

/**
 * GET /api/meters/:id
 * Einzelnen Zähler abrufen (nur Admin)
 */
router.get('/meters/:id', authenticateToken, requireRole('admin'), (req, res) => {
  try {
    const meterId = parseInt(req.params.id);
    const meter = dbFunctions.getMeterById.get(meterId);
    
    if (!meter) {
      return res.status(404).json({ error: 'Zähler nicht gefunden' });
    }
    
    res.json(meter);
  } catch (error) {
    console.error('Fehler beim Abrufen des Zählers:', error);
    res.status(500).json({ error: 'Serverfehler' });
  }
});

/**
 * GET /api/apartments/:id/meters
 * Alle Zähler einer Wohnung abrufen
 */
router.get('/apartments/:id/meters', authenticateToken, checkApartmentAccess, (req, res) => {
  try {
    const apartmentId = parseInt(req.params.id);
    const meters = dbFunctions.getMetersByApartment.all(apartmentId);
    res.json(meters);
  } catch (error) {
    console.error('Fehler beim Abrufen der Wohnungs-Zähler:', error);
    res.status(500).json({ error: 'Serverfehler' });
  }
});

/**
 * POST /api/meters
 * Neuen Zähler anlegen (nur Admin)
 */
router.post('/meters', authenticateToken, requireRole('admin'), (req, res) => {
  try {
    const { 
      apartment_id, 
      meter_type, 
      subtype, 
      serial_number, 
      name, 
      location, 
      initial_value, 
      unit 
    } = req.body;
    
    // Validierung
    if (!apartment_id || !meter_type || !serial_number || !name || !unit) {
      return res.status(400).json({ 
        error: 'Fehlende Pflichtfelder',
        required: ['apartment_id', 'meter_type', 'serial_number', 'name', 'unit']
      });
    }
    
    // Prüfe ob Seriennummer bereits existiert
    const existing = dbFunctions.getMeterBySerialNumber.get(serial_number);
    if (existing) {
      return res.status(409).json({ 
        error: 'Seriennummer bereits vergeben',
        existing_meter: existing.name
      });
    }
    
    const result = dbFunctions.createMeter.run(
      apartment_id,
      meter_type,
      subtype || null,
      serial_number,
      name,
      location || null,
      initial_value || 0,
      unit
    );
    
    const newMeter = dbFunctions.getMeterById.get(result.lastInsertRowid);
    
    console.log(`Neuer Zähler angelegt: ${name} (${serial_number})`);
    
    res.status(201).json({
      success: true,
      message: 'Zähler erfolgreich angelegt',
      meter: newMeter
    });
  } catch (error) {
    console.error('Fehler beim Anlegen des Zählers:', error);
    res.status(500).json({ error: 'Serverfehler', message: error.message });
  }
});

/**
 * PUT /api/meters/:id
 * Zähler aktualisieren (nur Admin)
 */
router.put('/meters/:id', authenticateToken, requireRole('admin'), (req, res) => {
  try {
    const meterId = parseInt(req.params.id);
    const { 
      apartment_id, 
      meter_type, 
      subtype, 
      serial_number, 
      name, 
      location, 
      initial_value, 
      unit 
    } = req.body;
    
    // Prüfe ob Zähler existiert
    const existing = dbFunctions.getMeterById.get(meterId);
    if (!existing) {
      return res.status(404).json({ error: 'Zähler nicht gefunden' });
    }
    
    // Prüfe ob neue Seriennummer bereits vergeben ist (an anderen Zähler)
    if (serial_number && serial_number !== existing.serial_number) {
      const duplicate = dbFunctions.getMeterBySerialNumber.get(serial_number);
      if (duplicate && duplicate.id !== meterId) {
        return res.status(409).json({ 
          error: 'Seriennummer bereits vergeben',
          existing_meter: duplicate.name
        });
      }
    }
    
    dbFunctions.updateMeter.run(
      apartment_id || existing.apartment_id,
      meter_type || existing.meter_type,
      subtype !== undefined ? subtype : existing.subtype,
      serial_number || existing.serial_number,
      name || existing.name,
      location !== undefined ? location : existing.location,
      initial_value !== undefined ? initial_value : existing.initial_value,
      unit || existing.unit,
      meterId
    );
    
    const updatedMeter = dbFunctions.getMeterById.get(meterId);
    
    console.log(`Zähler aktualisiert: ${updatedMeter.name} (${updatedMeter.serial_number})`);
    
    res.json({
      success: true,
      message: 'Zähler erfolgreich aktualisiert',
      meter: updatedMeter
    });
  } catch (error) {
    console.error('Fehler beim Aktualisieren des Zählers:', error);
    res.status(500).json({ error: 'Serverfehler', message: error.message });
  }
});

/**
 * DELETE /api/meters/:id
 * Zähler löschen (nur Admin)
 */
router.delete('/meters/:id', authenticateToken, requireRole('admin'), (req, res) => {
  try {
    const meterId = parseInt(req.params.id);
    
    // Prüfe ob Zähler existiert
    const existing = dbFunctions.getMeterById.get(meterId);
    if (!existing) {
      return res.status(404).json({ error: 'Zähler nicht gefunden' });
    }
    
    dbFunctions.deleteMeter.run(meterId);
    
    console.log(`Zähler gelöscht: ${existing.name} (${existing.serial_number})`);
    
    res.json({
      success: true,
      message: 'Zähler erfolgreich gelöscht',
      deleted_meter: existing.name
    });
  } catch (error) {
    console.error('Fehler beim Löschen des Zählers:', error);
    res.status(500).json({ error: 'Serverfehler', message: error.message });
  }
});

/**
 * GET /api/meters/:id/readings
 * Readings eines bestimmten Zählers abrufen
 */
router.get('/meters/:id/readings', authenticateToken, (req, res) => {
  try {
    const meterId = parseInt(req.params.id);
    const limit = parseInt(req.query.limit) || 100;
    
    // Prüfe ob Zähler existiert
    const meter = dbFunctions.getMeterById.get(meterId);
    if (!meter) {
      return res.status(404).json({ error: 'Zähler nicht gefunden' });
    }
    
    // Zugriffskontrolle
    if (req.user.role === 'tenant' && req.user.apartment_id !== meter.apartment_id) {
      return res.status(403).json({ error: 'Keine Berechtigung für diesen Zähler' });
    }
    
    const readings = dbFunctions.getReadingsByMeter.all(meterId, limit);
    
    res.json({
      meter: {
        id: meter.id,
        name: meter.name,
        serial_number: meter.serial_number,
        meter_type: meter.meter_type,
        initial_value: meter.initial_value
      },
      readings: readings
    });
  } catch (error) {
    console.error('Fehler beim Abrufen der Zähler-Readings:', error);
    res.status(500).json({ error: 'Serverfehler' });
  }
});

/**
 * GET /api/readings/:apartmentId/current-detailed
 * Aktuelle Zählerstände mit Meter-Details (initial_value berücksichtigt)
 */
router.get('/readings/:apartmentId/current-detailed', authenticateToken, checkApartmentAccess, (req, res) => {
  try {
    const apartmentId = parseInt(req.params.apartmentId);
    const readings = dbFunctions.getCurrentReadingsWithOffset.all(apartmentId);
    
    res.json({
      apartment_id: apartmentId,
      readings: readings
    });
  } catch (error) {
    console.error('Fehler beim Abrufen der detaillierten Zählerstände:', error);
    res.status(500).json({ error: 'Serverfehler' });
  }
});

module.exports = router;