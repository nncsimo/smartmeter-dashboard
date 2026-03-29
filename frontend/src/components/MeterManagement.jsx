import { useState, useEffect } from 'react';
import { Plus, Trash2, Edit2, Wifi, Droplets, Flame, AlertCircle, CheckCircle, RefreshCw } from 'lucide-react';
import { useTheme } from '../contexts/ThemeContext';

export default function MeterManagement({ token, apiUrl }) {
  const { theme } = useTheme();
  const [meters, setMeters] = useState({ tasmota_devices: [], wmbus_meters: [], config_wmbus_meters: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);
  const [showAddTasmota, setShowAddTasmota] = useState(false);
  const [showAddWMBus, setShowAddWMBus] = useState(false);
  const [connectionStatus, setConnectionStatus] = useState(null);

  // Form States
  const [tasmotaForm, setTasmotaForm] = useState({
    name: '',
    ip: '',
    apartment_id: '',
    meter_type: 'heat',
    unit: 'kWh'
  });

  const [wmbusForm, setWMBusForm] = useState({
    id: '',
    name: '',
    key: 'NOKEY',
    driver: 'izar',
    apartment_id: '',
    type: 'water_cold'
  });

  useEffect(() => {
    fetchMeters();
    testConnection();
  }, []);

  const fetchMeters = async () => {
    setLoading(true);
    setError(null);
    
    try {
      const response = await fetch(`${apiUrl}/api/meters`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Fehler beim Laden');
      }

      setMeters(data);
    } catch (error) {
      setError(error.message);
    } finally {
      setLoading(false);
    }
  };

  const testConnection = async () => {
    try {
      const response = await fetch(`${apiUrl}/api/meters/connection-test`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });

      const data = await response.json();
      setConnectionStatus(data);
    } catch (error) {
      setConnectionStatus({ success: false, message: error.message });
    }
  };

  const handleAddTasmota = async (e) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    try {
      const response = await fetch(`${apiUrl}/api/meters/tasmota`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(tasmotaForm)
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Fehler beim Hinzufügen');
      }

      setSuccess('Wärmezähler erfolgreich hinzugefügt');
      setShowAddTasmota(false);
      setTasmotaForm({ name: '', ip: '', apartment_id: '', meter_type: 'heat', unit: 'kWh' });
      fetchMeters();
      
      setTimeout(() => setSuccess(null), 5000);
    } catch (error) {
      setError(error.message);
      setTimeout(() => setError(null), 5000);
    }
  };

  const handleDeleteTasmota = async (ip) => {
    if (!confirm('Wärmezähler wirklich entfernen?')) return;

    try {
      const response = await fetch(`${apiUrl}/api/meters/tasmota/${encodeURIComponent(ip)}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Fehler beim Entfernen');
      }

      setSuccess('Wärmezähler erfolgreich entfernt');
      fetchMeters();
      setTimeout(() => setSuccess(null), 5000);
    } catch (error) {
      setError(error.message);
      setTimeout(() => setError(null), 5000);
    }
  };

  const handleAddWMBus = async (e) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    try {
      const response = await fetch(`${apiUrl}/api/meters/wmbus`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(wmbusForm)
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Fehler beim Hinzufügen');
      }

      setSuccess('Wasserzähler erfolgreich hinzugefügt');
      setShowAddWMBus(false);
      setWMBusForm({ id: '', name: '', key: 'NOKEY', driver: 'izar', apartment_id: '', type: 'water_cold' });
      fetchMeters();
      setTimeout(() => setSuccess(null), 5000);
    } catch (error) {
      setError(error.message);
      setTimeout(() => setError(null), 5000);
    }
  };

  const handleDeleteWMBus = async (id) => {
    if (!confirm('Wasserzähler wirklich entfernen?')) return;

    try {
      const response = await fetch(`${apiUrl}/api/meters/wmbus/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Fehler beim Entfernen');
      }

      setSuccess('Wasserzähler erfolgreich entfernt');
      fetchMeters();
      setTimeout(() => setSuccess(null), 5000);
    } catch (error) {
      setError(error.message);
      setTimeout(() => setError(null), 5000);
    }
  };

  const inputStyle = {
    width: '100%',
    padding: '10px',
    background: theme.bg.card,
    border: `2px solid ${theme.border.primary}`,
    borderRadius: '8px',
    color: theme.text.primary,
    fontSize: '14px'
  };

  const buttonStyle = {
    padding: '10px 20px',
    background: '#667eea',
    color: 'white',
    border: 'none',
    borderRadius: '8px',
    fontSize: '14px',
    fontWeight: '600',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    gap: '8px'
  };

  if (loading) {
    return (
      <div style={{ 
        textAlign: 'center', 
        padding: '40px', 
        color: theme.text.secondary 
      }}>
        Lade Zähler...
      </div>
    );
  }

  return (
    <div style={{ padding: '24px' }}>
      <div style={{ 
        display: 'flex', 
        justifyContent: 'space-between', 
        alignItems: 'center',
        marginBottom: '24px',
        flexWrap: 'wrap',
        gap: '16px'
      }}>
        <h2 style={{ 
          fontSize: '24px', 
          fontWeight: '700', 
          color: theme.text.primary, 
          margin: 0 
        }}>
          Zählerverwaltung
        </h2>

        <div style={{ display: 'flex', gap: '12px', alignItems: 'center', flexWrap: 'wrap' }}>
          {connectionStatus && (
            <div style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              padding: '8px 16px',
              background: connectionStatus.success ? '#c6f6d5' : '#fed7d7',
              color: connectionStatus.success ? '#22543d' : '#c53030',
              borderRadius: '8px',
              fontSize: '14px'
            }}>
              {connectionStatus.success ? <CheckCircle size={16} /> : <AlertCircle size={16} />}
              {connectionStatus.success ? `Raspberry Pi verbunden` : 'Verbindung fehlgeschlagen'}
            </div>
          )}
         
		  <button onClick={fetchMeters} style={buttonStyle}>
            <RefreshCw size={16} />
            Aktualisieren
          </button>
        </div>
      </div>

      {error && (
        <div style={{
          padding: '16px',
          background: '#fed7d7',
          color: '#c53030',
          borderRadius: '8px',
          marginBottom: '16px',
          display: 'flex',
          alignItems: 'center',
          gap: '12px'
        }}>
          <AlertCircle size={20} />
          {error}
        </div>
      )}

      {success && (
        <div style={{
          padding: '16px',
          background: '#c6f6d5',
          color: '#22543d',
          borderRadius: '8px',
          marginBottom: '16px',
          display: 'flex',
          alignItems: 'center',
          gap: '12px'
        }}>
          <CheckCircle size={20} />
          {success}
        </div>
      )}

      {/* Wärmezähler (Tasmota) */}
      <div style={{
        background: theme.bg.secondary,
        borderRadius: '16px',
        padding: '24px',
        marginBottom: '24px',
        boxShadow: theme.shadow
      }}>
        <div style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: '20px',
          flexWrap: 'wrap',
          gap: '12px'
        }}>
          <h3 style={{
            fontSize: '18px',
            fontWeight: '600',
            color: theme.text.primary,
            margin: 0,
            display: 'flex',
            alignItems: 'center',
            gap: '8px'
          }}>
            <Flame size={20} color="#f5576c" />
            Wärmezähler (Tasmota)
          </h3>

          <button 
            onClick={() => setShowAddTasmota(!showAddTasmota)}
            style={buttonStyle}
          >
            <Plus size={16} />
            Hinzufügen
          </button>
        </div>

        {showAddTasmota && (
          <form onSubmit={handleAddTasmota} style={{
            background: theme.bg.card,
            padding: '20px',
            borderRadius: '12px',
            marginBottom: '20px'
          }}>
            <div style={{ 
              display: 'grid', 
              gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', 
              gap: '16px' 
            }}>
              <div>
                <label style={{ 
                  display: 'block', 
                  marginBottom: '8px', 
                  fontSize: '14px', 
                  color: theme.text.secondary 
                }}>
                  Name *
                </label>
                <input
                  type="text"
                  required
                  value={tasmotaForm.name}
                  onChange={(e) => setTasmotaForm({ ...tasmotaForm, name: e.target.value })}
                  placeholder="z.B. Wärmezähler Wohnung 1"
                  style={inputStyle}
                />
              </div>

              <div>
                <label style={{ 
                  display: 'block', 
                  marginBottom: '8px', 
                  fontSize: '14px', 
                  color: theme.text.secondary 
                }}>
                  IP-Adresse *
                </label>
                <input
                  type="text"
                  required
                  value={tasmotaForm.ip}
                  onChange={(e) => setTasmotaForm({ ...tasmotaForm, ip: e.target.value })}
                  placeholder="192.168.1.100"
                  pattern="^(?:[0-9]{1,3}\.){3}[0-9]{1,3}$"
                  style={inputStyle}
                />
              </div>

              <div>
                <label style={{ 
                  display: 'block', 
                  marginBottom: '8px', 
                  fontSize: '14px', 
                  color: theme.text.secondary 
                }}>
                  Wohnungs-ID *
                </label>
                <input
                  type="number"
                  required
                  min="1"
                  value={tasmotaForm.apartment_id}
                  onChange={(e) => setTasmotaForm({ ...tasmotaForm, apartment_id: e.target.value })}
                  placeholder="1"
                  style={inputStyle}
                />
              </div>

              <div>
                <label style={{ 
                  display: 'block', 
                  marginBottom: '8px', 
                  fontSize: '14px', 
                  color: theme.text.secondary 
                }}>
                  Zählertyp *
                </label>
                <select
                  value={tasmotaForm.meter_type}
                  onChange={(e) => setTasmotaForm({ ...tasmotaForm, meter_type: e.target.value })}
                  style={inputStyle}
                >
                  <option value="heat">Wärme</option>
                </select>
              </div>

              <div>
                <label style={{ 
                  display: 'block', 
                  marginBottom: '8px', 
                  fontSize: '14px', 
                  color: theme.text.secondary 
                }}>
                  Einheit *
                </label>
                <select
                  value={tasmotaForm.unit}
                  onChange={(e) => setTasmotaForm({ ...tasmotaForm, unit: e.target.value })}
                  style={inputStyle}
                >
                  <option value="kWh">kWh</option>
                  <option value="MWh">MWh</option>
                </select>
              </div>
            </div>

            <div style={{ display: 'flex', gap: '12px', marginTop: '16px' }}>
              <button type="submit" style={buttonStyle}>
                <Plus size={16} />
                Hinzufügen
              </button>
              <button 
                type="button"
                onClick={() => setShowAddTasmota(false)}
                style={{
                  ...buttonStyle,
                  background: theme.bg.tertiary,
                  color: theme.text.primary
                }}
              >
                Abbrechen
              </button>
            </div>
          </form>
        )}

        {/* Tasmota Geräte Liste */}
        <div style={{ display: 'grid', gap: '12px' }}>
          {meters.tasmota_devices.length === 0 ? (
            <div style={{
              padding: '40px',
              textAlign: 'center',
              color: theme.text.secondary,
              fontSize: '14px'
            }}>
              Keine Wärmezähler konfiguriert
            </div>
          ) : (
            meters.tasmota_devices.map((device, index) => (
              <div
                key={index}
                style={{
                  background: theme.bg.card,
                  padding: '16px',
                  borderRadius: '12px',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  border: `2px solid ${theme.border.primary}`,
                  flexWrap: 'wrap',
                  gap: '12px'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '16px', flex: 1, minWidth: '250px' }}>
                  <div style={{
                    width: '48px',
                    height: '48px',
                    borderRadius: '12px',
                    background: 'linear-gradient(135deg, #f5576c 0%, #f093fb 100%)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0
                  }}>
                    <Flame size={24} color="white" />
                  </div>

                  <div style={{ flex: 1 }}>
                    <h4 style={{
                      fontSize: '16px',
                      fontWeight: '600',
                      color: theme.text.primary,
                      margin: '0 0 4px 0'
                    }}>
                      {device.name}
                    </h4>
                    <div style={{
                      fontSize: '14px',
                      color: theme.text.secondary,
                      display: 'flex',
                      flexWrap: 'wrap',
                      gap: '16px'
                    }}>
                      <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                        <Wifi size={14} />
                        {device.ip}
                      </span>
                      <span>Wohnung {device.apartment_id}</span>
                      <span>{device.unit}</span>
                    </div>
                  </div>
                </div>

                <button
                  onClick={() => handleDeleteTasmota(device.ip)}
                  style={{
                    padding: '8px 12px',
                    background: '#fed7d7',
                    color: '#c53030',
                    border: 'none',
                    borderRadius: '8px',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '4px',
                    fontSize: '14px',
                    fontWeight: '500'
                  }}
                  title="Löschen"
                >
                  <Trash2 size={16} />
                  Löschen
                </button>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Wasserzähler (WMBus) */}
      <div style={{
        background: theme.bg.secondary,
        borderRadius: '16px',
        padding: '24px',
        boxShadow: theme.shadow
      }}>
        <div style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: '20px',
          flexWrap: 'wrap',
          gap: '12px'
        }}>
          <h3 style={{
            fontSize: '18px',
            fontWeight: '600',
            color: theme.text.primary,
            margin: 0,
            display: 'flex',
            alignItems: 'center',
            gap: '8px'
          }}>
            <Droplets size={20} color="#00f2fe" />
            Wasserzähler (WMBus)
          </h3>

          <button 
            onClick={() => setShowAddWMBus(!showAddWMBus)}
            style={buttonStyle}
          >
            <Plus size={16} />
            Hinzufügen
          </button>
        </div>

        {showAddWMBus && (
          <form onSubmit={handleAddWMBus} style={{
            background: theme.bg.card,
            padding: '20px',
            borderRadius: '12px',
            marginBottom: '20px'
          }}>
            <div style={{ 
              display: 'grid', 
              gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', 
              gap: '16px' 
            }}>
              <div>
                <label style={{ 
                  display: 'block', 
                  marginBottom: '8px', 
                  fontSize: '14px', 
                  color: theme.text.secondary 
                }}>
                  Meter ID *
                </label>
                <input
                  type="text"
                  required
                  value={wmbusForm.id}
                  onChange={(e) => setWMBusForm({ ...wmbusForm, id: e.target.value })}
                  placeholder="12345678"
                  pattern="[0-9]{8}"
                  style={inputStyle}
                />
                <div style={{ fontSize: '12px', color: theme.text.tertiary, marginTop: '4px' }}>
                  8-stellige Nummer
                </div>
              </div>

              <div>
                <label style={{ 
                  display: 'block', 
                  marginBottom: '8px', 
                  fontSize: '14px', 
                  color: theme.text.secondary 
                }}>
                  Name *
                </label>
                <input
                  type="text"
                  required
                  value={wmbusForm.name}
                  onChange={(e) => setWMBusForm({ ...wmbusForm, name: e.target.value })}
                  placeholder="z.B. Kaltwasser Wohnung 1"
                  style={inputStyle}
                />
              </div>

              <div>
                <label style={{ 
                  display: 'block', 
                  marginBottom: '8px', 
                  fontSize: '14px', 
                  color: theme.text.secondary 
                }}>
                  Schlüssel
                </label>
                <input
                  type="text"
                  value={wmbusForm.key}
                  onChange={(e) => setWMBusForm({ ...wmbusForm, key: e.target.value })}
                  placeholder="NOKEY oder AES-128 Key"
                  style={inputStyle}
                />
                <div style={{ fontSize: '12px', color: theme.text.tertiary, marginTop: '4px' }}>
                  Standard: NOKEY
                </div>
              </div>

              <div>
                <label style={{ 
                  display: 'block', 
                  marginBottom: '8px', 
                  fontSize: '14px', 
                  color: theme.text.secondary 
                }}>
                  Treiber *
                </label>
                <select
                  value={wmbusForm.driver}
                  onChange={(e) => setWMBusForm({ ...wmbusForm, driver: e.target.value })}
                  style={inputStyle}
                >
                  <option value="izar">izar (Sagemcom)</option>
                  <option value="apator162">apator162</option>
                  <option value="multical21">multical21 (Kamstrup)</option>
                  <option value="iperl">iperl (Sensus)</option>
                  <option value="supercom587">supercom587 (Sontex)</option>
                  <option value="ev868">ev868 (Elster)</option>
                </select>
              </div>

              <div>
                <label style={{ 
                  display: 'block', 
                  marginBottom: '8px', 
                  fontSize: '14px', 
                  color: theme.text.secondary 
                }}>
                  Wohnungs-ID *
                </label>
                <input
                  type="number"
                  required
                  min="1"
                  value={wmbusForm.apartment_id}
                  onChange={(e) => setWMBusForm({ ...wmbusForm, apartment_id: e.target.value })}
                  placeholder="1"
                  style={inputStyle}
                />
              </div>

              <div>
                <label style={{ 
                  display: 'block', 
                  marginBottom: '8px', 
                  fontSize: '14px', 
                  color: theme.text.secondary 
                }}>
                  Typ *
                </label>
                <select
                  value={wmbusForm.type}
                  onChange={(e) => setWMBusForm({ ...wmbusForm, type: e.target.value })}
                  style={inputStyle}
                >
                  <option value="water_cold">Kaltwasser</option>
                  <option value="water_hot">Warmwasser</option>
                </select>
              </div>
            </div>

            <div style={{ display: 'flex', gap: '12px', marginTop: '16px' }}>
              <button type="submit" style={buttonStyle}>
                <Plus size={16} />
                Hinzufügen
              </button>
              <button 
                type="button"
                onClick={() => setShowAddWMBus(false)}
                style={{
                  ...buttonStyle,
                  background: theme.bg.tertiary,
                  color: theme.text.primary
                }}
              >
                Abbrechen
              </button>
            </div>
          </form>
        )}

        {/* WMBus Meter Liste */}
        <div style={{ display: 'grid', gap: '12px' }}>
          {meters.config_wmbus_meters.length === 0 ? (
            <div style={{
              padding: '40px',
              textAlign: 'center',
              color: theme.text.secondary,
              fontSize: '14px'
            }}>
              Keine Wasserzähler konfiguriert
            </div>
          ) : (
            meters.config_wmbus_meters.map((meter, index) => (
              <div
                key={index}
                style={{
                  background: theme.bg.card,
                  padding: '16px',
                  borderRadius: '12px',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  border: `2px solid ${theme.border.primary}`,
                  flexWrap: 'wrap',
                  gap: '12px'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '16px', flex: 1, minWidth: '250px' }}>
                  <div style={{
                    width: '48px',
                    height: '48px',
                    borderRadius: '12px',
                    background: meter.type === 'water_cold' 
                      ? 'linear-gradient(135deg, #00f2fe 0%, #4facfe 100%)'
                      : 'linear-gradient(135deg, #fee140 0%, #fa709a 100%)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0
                  }}>
                    <Droplets size={24} color="white" />
                  </div>

                  <div style={{ flex: 1 }}>
                    <h4 style={{
                      fontSize: '16px',
                      fontWeight: '600',
                      color: theme.text.primary,
                      margin: '0 0 4px 0'
                    }}>
                      {meter.name}
                    </h4>
                    <div style={{
                      fontSize: '14px',
                      color: theme.text.secondary,
                      display: 'flex',
                      flexWrap: 'wrap',
                      gap: '16px'
                    }}>
                      <span>ID: {meter.meter_id}</span>
                      <span>Wohnung {meter.apartment_id}</span>
                      <span>{meter.type === 'water_cold' ? 'Kaltwasser' : 'Warmwasser'}</span>
                    </div>
                  </div>
                </div>

                <button
                  onClick={() => handleDeleteWMBus(meter.meter_id)}
                  style={{
                    padding: '8px 12px',
                    background: '#fed7d7',
                    color: '#c53030',
                    border: 'none',
                    borderRadius: '8px',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '4px',
                    fontSize: '14px',
                    fontWeight: '500'
                  }}
                  title="Löschen"
                >
                  <Trash2 size={16} />
                  Löschen
                </button>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Hinweis */}
      <div style={{
        marginTop: '24px',
        padding: '16px',
        background: theme.bg.card,
        borderRadius: '12px',
        fontSize: '14px',
        color: theme.text.secondary,
        lineHeight: '1.6'
      }}>
        <strong style={{ color: theme.text.primary }}>💡 Hinweis:</strong>
        <ul style={{ marginTop: '8px', marginBottom: 0, paddingLeft: '20px' }}>
          <li>Änderungen werden direkt auf dem Raspberry Pi gespeichert</li>
          <li>Services werden automatisch neu gestartet</li>
          <li>Die Verbindung erfolgt über Tailscale VPN</li>
          <li>WMBus-Treiber müssen zum Zählermodell passen</li>
          <li>Bei Problemen: Verbindungsstatus prüfen und Raspberry Pi API-Logs checken</li>
        </ul>
      </div>
    </div>
  );
}