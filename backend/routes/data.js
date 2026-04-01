const express = require('express');
const router = express.Router();
const { dbFunctions } = require('../database');
const { dataLimiter } = require('../middleware/rateLimiter');

// API-Key Authentifizierung
function authenticateApiKey(req, res, next) {
  const apiKey = req.headers['x-api-key'] || req.query.api_key;
  const validApiKey = process.env.DATA_API_KEY;

  if (!apiKey || apiKey !== validApiKey) {
    return res.status(401).json({ 
      error: 'Unauthorized',
      message: 'Ungültiger oder fehlender API-Key' 
    });
  }

  next();
}

/**
 * POST /data/readings/batch
 * Batch-Upload von Messwerten mit serial_number
 * 
 * Erwartet Array von Readings:
 * [
 *   {
 *     "serial_number": "10000003",
 *     "value": 3.55,
 *     "timestamp": "2025-12-20T17:22:59Z"
 *   }
 * ]
 */
router.post('/readings/batch', authenticateApiKey, (req, res) => {
  try {
    const readings = req.body;

    if (!Array.isArray(readings)) {
      return res.status(400).json({
        error: 'Invalid format',
        message: 'Request body muss ein Array sein'
      });
    }

    let successCount = 0;
    let errorCount = 0;
    const errors = [];

    readings.forEach((reading, index) => {
      try {
        const { serial_number, value, timestamp } = reading;

        // Validierung
        if (!serial_number || value === undefined || !timestamp) {
          errors.push({
            index,
            error: 'Fehlende Pflichtfelder',
            reading
          });
          errorCount++;
          return;
        }

        // Hole Zähler anhand der Seriennummer
        const meter = dbFunctions.getMeterBySerialNumber.get(serial_number);

        if (!meter) {
          errors.push({
            index,
            error: `Unbekannte Seriennummer: ${serial_number}`,
            reading
          });
          errorCount++;
          return;
        }

        // Speichere Reading mit meter_id
        dbFunctions.insertReadingWithMeterId.run(
          meter.id,
          meter.apartment_id,
          meter.meter_type,
          parseFloat(value),
          meter.unit,
          timestamp
        );

        successCount++;
      } catch (error) {
        errors.push({
          index,
          error: error.message,
          reading
        });
        errorCount++;
      }
    });

    console.log(`Batch-Upload: ${successCount} erfolgreich, ${errorCount} Fehler`);

    res.json({
      success: true,
      message: `${successCount} Messwerte gespeichert`,
      total: readings.length,
      successful: successCount,
      failed: errorCount,
      errors: errors.length > 0 ? errors : undefined
    });

  } catch (error) {
    console.error('Fehler beim Batch-Upload:', error);
    res.status(500).json({
      error: 'Server error',
      message: 'Fehler beim Verarbeiten der Messwerte'
    });
  }
});

/**
 * POST /data/readings
 * Einzelner Messwert mit serial_number
 */
router.post('/readings', authenticateApiKey, (req, res) => {
  try {
    const { serial_number, value, timestamp } = req.body;

    if (!serial_number || value === undefined || !timestamp) {
      return res.status(400).json({
        error: 'Invalid data',
        message: 'serial_number, value und timestamp sind erforderlich'
      });
    }

    // Hole Zähler
    const meter = dbFunctions.getMeterBySerialNumber.get(serial_number);

    if (!meter) {
      return res.status(404).json({
        error: 'Meter not found',
        message: `Zähler mit Seriennummer ${serial_number} nicht gefunden`
      });
    }

    // Speichere Reading
    dbFunctions.insertReadingWithMeterId.run(
      meter.id,
      meter.apartment_id,
      meter.meter_type,
      parseFloat(value),
      meter.unit,
      timestamp
    );

    console.log(`Messwert gespeichert: ${meter.name} (${serial_number}) = ${value} ${meter.unit}`);

    res.json({
      success: true,
      message: 'Messwert gespeichert',
      meter: {
        id: meter.id,
        name: meter.name,
        serial_number: meter.serial_number
      }
    });

  } catch (error) {
    console.error('Fehler beim Speichern:', error);
    res.status(500).json({
      error: 'Server error',
      message: 'Fehler beim Speichern des Messwerts'
    });
  }
});

/**
 * GET /data/status
 * Status-Endpoint für Monitoring
 */
router.get('/status', authenticateApiKey, (req, res) => {
  try {
    const meters = dbFunctions.getAllMeters.all();
    
    res.json({
      status: 'ok',
      timestamp: new Date().toISOString(),
      meters: {
        total: meters.length,
        by_type: meters.reduce((acc, m) => {
          acc[m.meter_type] = (acc[m.meter_type] || 0) + 1;
          return acc;
        }, {})
      }
    });
  } catch (error) {
    console.error('Status-Fehler:', error);
    res.status(500).json({
      error: 'Server error',
      message: error.message
    });
  }
});

/**
 * LEGACY: Backwards compatibility für alte Raspberry Pi Version
 * POST /data/readings/batch mit apartment_id + meter_type
 * 
 * Dieser Endpoint sollte deprecated werden, sobald alle Raspis aktualisiert sind
 */
router.post('/readings/batch/legacy', authenticateApiKey, (req, res) => {
  try {
    const readings = req.body;

    if (!Array.isArray(readings)) {
      return res.status(400).json({
        error: 'Invalid format',
        message: 'Request body muss ein Array sein'
      });
    }

    let successCount = 0;
    let errorCount = 0;

    readings.forEach(reading => {
      try {
        const { apartment_id, meter_type, value, unit, timestamp } = reading;

        // Alte Methode: Speichere ohne meter_id
        dbFunctions.insertReading.run(
          apartment_id,
          meter_type,
          parseFloat(value),
          unit,
          timestamp
        );

        successCount++;
      } catch (error) {
        console.error('Legacy-Upload Fehler:', error);
        errorCount++;
      }
    });

    res.json({
      success: true,
      message: `${successCount} Messwerte gespeichert (Legacy-Modus)`,
      warning: 'Bitte aktualisieren Sie auf serial_number basierte API',
      successful: successCount,
      failed: errorCount
    });

  } catch (error) {
    console.error('Fehler beim Legacy Batch-Upload:', error);
    res.status(500).json({
      error: 'Server error',
      message: 'Fehler beim Verarbeiten der Messwerte'
    });
  }
});

module.exports = router;