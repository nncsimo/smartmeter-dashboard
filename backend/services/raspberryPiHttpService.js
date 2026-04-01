// Expliziter absoluter Pfad
const dotenv = require('dotenv');
const path = require('path');

// Lade .env aus dem Backend-Verzeichnis
dotenv.config({ path: path.join(__dirname, '..', '.env') });

const fetch = require('node-fetch');

// Prüfe ob Variablen geladen wurden
console.log('📝 Checking .env variables:');
console.log('   PI_HOST:', process.env.PI_HOST || '❌ MISSING');
console.log('   PI_PORT:', process.env.PI_PORT || '❌ MISSING');
console.log('   PI_CONFIG_API_KEY:', process.env.PI_CONFIG_API_KEY ? '✅ SET' : '❌ MISSING');

const API_URL = process.env.PI_USE_HTTPS === 'true' 
  ? `https://${process.env.PI_HOST}:${process.env.PI_PORT || 5000}`
  : `http://${process.env.PI_HOST}:${process.env.PI_PORT || 5000}`;
  
const API_KEY = process.env.PI_CONFIG_API_KEY;

if (!API_KEY || !process.env.PI_HOST) {
  console.error('❌ Raspberry Pi Konfiguration fehlt!');
  console.error('   Prüfe: /var/www/smartmeter/backend/.env');
} else {
  console.log('✅ Raspberry Pi Service konfiguriert:', API_URL);
}


async function apiRequest(endpoint, method = 'GET', body = null) {
  const options = {
    method,
    headers: {
      'x-api-key': API_KEY,
      'Content-Type': 'application/json'
    }
  };

  if (body) {
    options.body = JSON.stringify(body);
  }

  try {
    const response = await fetch(`${API_URL}${endpoint}`, options);
    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || `HTTP ${response.status}`);
    }

    return data;
  } catch (error) {
    console.error(`API Request Error (${endpoint}):`, error.message);
    throw error;
  }
}

async function getSmartmeterConfig() {
  const config = await apiRequest('/api/config');
  
  // Strukturiere Antwort wie erwartet
  return {
    tasmota_devices: config.tasmota_devices || [],
    wmbus_meters: config.wmbus_meters || []
  };
}

async function addTasmotaMeter(meterData) {
  return await apiRequest('/api/meters/tasmota', 'POST', meterData);
}

async function removeTasmotaMeter(ip) {
  return await apiRequest(`/api/meters/tasmota/${encodeURIComponent(ip)}`, 'DELETE');
}

async function updateTasmotaMeter(ip, meterData) {
  return await apiRequest(`/api/meters/tasmota/${encodeURIComponent(ip)}`, 'PUT', meterData);
}

async function addWMBusMeter(meterData) {
  return await apiRequest('/api/meters/wmbus', 'POST', meterData);
}

async function removeWMBusMeter(meterId) {
  return await apiRequest(`/api/meters/wmbus/${encodeURIComponent(meterId)}`, 'DELETE');
}

async function listWMBusMeters() {
  return await apiRequest('/api/meters/wmbus');
}

async function testConnection() {
  try {
    const result = await apiRequest('/health');
    return { 
      success: true, 
      message: 'Verbindung erfolgreich',
      ...result 
    };
  } catch (error) {
    return { 
      success: false, 
      message: error.message 
    };
  }
}

module.exports = {
  getSmartmeterConfig,
  addTasmotaMeter,
  removeTasmotaMeter,
  updateTasmotaMeter,
  addWMBusMeter,
  removeWMBusMeter,
  listWMBusMeters,
  testConnection
};