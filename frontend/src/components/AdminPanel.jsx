import { useState, useEffect } from 'react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { Users, Home, Activity, LogOut, Settings, Database, Mail, Sliders, Edit2, Trash2, Plus, CheckCircle, AlertCircle, X, Flame, Droplets } from 'lucide-react';
import UserSettings from './UserSettings';
import ConsumptionChart from './ConsumptionChart';
import ConsumptionReportManager from './ConsumptionReportManager';
import MeterManagement from './MeterManagement';
import { useTheme } from '../contexts/ThemeContext';
import DarkModeToggle from './DarkModeToggle';

export default function AdminPanel({ user, token, onLogout, apiUrl }) {
  const { theme } = useTheme();
  const [apartments, setApartments] = useState([]);
  const [users, setUsers] = useState([]);
  const [recentReadings, setRecentReadings] = useState([]);
  const [allCurrentReadings, setAllCurrentReadings] = useState({});
  const [selectedApartment, setSelectedApartment] = useState(null);
  const [selectedApartments, setSelectedApartments] = useState([]);
  const [activeTab, setActiveTab] = useState('overview');
  const [showSettings, setShowSettings] = useState(false);
  const [currentUser, setCurrentUser] = useState(user);
  const [editingUser, setEditingUser] = useState(null);
  const [showUserModal, setShowUserModal] = useState(false);

  useEffect(() => {
    fetchData();
  }, []);

  useEffect(() => {
    if (apartments.length > 0 && !selectedApartment) {
      setSelectedApartment(apartments[0].id);
    }
  }, [apartments]);

  const fetchData = async () => {
    try {
      const [apartmentsRes, usersRes, readingsRes] = await Promise.all([
        fetch(`${apiUrl}/api/apartments`, { headers: { 'Authorization': `Bearer ${token}` } }),
        fetch(`${apiUrl}/api/users`, { headers: { 'Authorization': `Bearer ${token}` } }),
        fetch(`${apiUrl}/api/readings?limit=50`, { headers: { 'Authorization': `Bearer ${token}` } })
      ]);

      // WICHTIG: Prüfe auf 401/403
      if (apartmentsRes.status === 401 || apartmentsRes.status === 403 ||
          usersRes.status === 401 || usersRes.status === 403 ||
          readingsRes.status === 401 || readingsRes.status === 403) {
        console.error('Token ungültig - automatischer Logout');
        onLogout();
        return;
      }

      const apartmentsData = await apartmentsRes.json();
      const usersData = await usersRes.json();
      const readingsData = await readingsRes.json();

      setApartments(apartmentsData);
      setUsers(usersData);
      setRecentReadings(readingsData);

      // Hole aktuelle Zählerstände für alle Wohnungen
      const currentReadingsPromises = apartmentsData.map(apt =>
        fetch(`${apiUrl}/api/readings/${apt.id}/current`, {
          headers: { 'Authorization': `Bearer ${token}` }
        }).then(res => res.ok ? res.json() : null)
      );
      const currentReadingsResults = await Promise.all(currentReadingsPromises);

      const readingsMap = {};
      apartmentsData.forEach((apt, index) => {
        if (currentReadingsResults[index]) {
          readingsMap[apt.id] = {
            ...currentReadingsResults[index],
            apartmentName: apt.name
          };
        }
      });
      setAllCurrentReadings(readingsMap);
    } catch (error) {
      console.error('Fehler beim Laden der Daten:', error);
    }
  };

  const formatDate = (dateString) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit' });
  };

  const formatDateTime = (dateString) => {
    const date = new Date(dateString);
    return date.toLocaleString('de-DE');
  };

  const getMeterTypeLabel = (type) => {
    const labels = {
      heat: 'Wärme',
      water_cold: 'Kaltwasser',
      water_hot: 'Warmwasser'
    };
    return labels[type] || type;
  };

  const getRoleLabel = (role) => {
    const labels = {
      admin: 'Administrator',
      owner: 'Eigentümer',
      tenant: 'Mieter'
    };
    return labels[role] || role;
  };

  // Beim Laden eines Users - Wohnungen laden
  const loadUserApartments = async (userId) => {
    try {
      const response = await fetch(`${apiUrl}/api/users/${userId}/apartments`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      
      if (response.ok) {
        const userApartments = await response.json();
        setSelectedApartments(userApartments.map(apt => apt.id));
      } else {
        // Fallback: Wenn keine Zuordnungen, nutze apartment_id
        const user = users.find(u => u.id === userId);
        if (user && user.apartment_id) {
          setSelectedApartments([user.apartment_id]);
        } else {
          setSelectedApartments([]);
        }
      }
    } catch (error) {
      console.error('Fehler beim Laden der Wohnungen:', error);
      setSelectedApartments([]);
    }
  };

  // User bearbeiten
  const handleEditUser = (user) => {
    setEditingUser(user);
    loadUserApartments(user.id);
    setShowUserModal(true);
  };

  // User speichern
  const handleSaveUser = async () => {
    try {
      if (!editingUser) return;

      // Update User (hier müssten Sie Ihre bestehende Update-Logik einfügen)
      // const response = await fetch(`${apiUrl}/api/users/${editingUser.id}`, {
      //   method: 'PUT',
      //   headers: {
      //     'Authorization': `Bearer ${token}`,
      //     'Content-Type': 'application/json'
      //   },
      //   body: JSON.stringify(editingUser)
      // });

      // Speichere Wohnungs-Zuordnungen
      if (editingUser.role === 'owner' || editingUser.role === 'tenant') {
        const apartmentResponse = await fetch(
          `${apiUrl}/api/users/${editingUser.id}/apartments`,
          {
            method: 'PUT',
            headers: {
              'Authorization': `Bearer ${token}`,
              'Content-Type': 'application/json'
            },
            body: JSON.stringify({ apartment_ids: selectedApartments })
          }
        );
        
        if (!apartmentResponse.ok) {
          throw new Error('Fehler beim Speichern der Wohnungen');
        }
      }

      // Refresh data
      await fetchData();
      setShowUserModal(false);
      setEditingUser(null);
      alert('Benutzer erfolgreich aktualisiert!');
      
    } catch (error) {
      console.error('Fehler beim Speichern:', error);
      alert('Fehler beim Speichern: ' + error.message);
    }
  };

  return (
    <div style={{ minHeight: '100vh', padding: '20px', background: theme.bg.primary }}>
      <div style={{ maxWidth: '1400px', margin: '0 auto' }}>
        {/* Header */}
        <div style={{
          background: theme.bg.secondary,
          borderRadius: '16px',
          padding: '24px',
          marginBottom: '24px',
          boxShadow: theme.shadow,
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '16px'
        }}>
          <div>
            <h1 style={{ fontSize: '28px', fontWeight: '700', color: theme.text.primary, marginBottom: '4px' }}>
              Smart Meter Dashboard
            </h1>
            <p style={{ color: theme.text.secondary, fontSize: '14px' }}>
              Willkommen, {currentUser.name}
            </p>
          </div>
          <div style={{ display: 'flex', gap: '12px' }}>
            <DarkModeToggle />
            <button
              onClick={() => setShowSettings(true)}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                padding: '10px 20px',
                background: '#667eea',
                color: 'white',
                border: 'none',
                borderRadius: '8px',
                cursor: 'pointer',
                fontWeight: '500'
              }}
            >
              <Settings size={18} />
              Einstellungen
            </button>
            <button
              onClick={onLogout}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                padding: '10px 20px',
                background: '#f56565',
                color: 'white',
                border: 'none',
                borderRadius: '8px',
                cursor: 'pointer',
                fontWeight: '500'
              }}
            >
              <LogOut size={18} />
              Abmelden
            </button>
          </div>
        </div>

        {/* Tabs */}
        <div style={{
          background: theme.bg.secondary,
          borderRadius: '16px',
          padding: '16px',
          marginBottom: '24px',
          boxShadow: theme.shadow,
          display: 'flex',
          gap: '12px',
          flexWrap: 'wrap'
        }}>
          {[
            { id: 'overview', label: 'Übersicht', icon: Activity },
            { id: 'apartments', label: 'Wohnungen', icon: Home },
            { id: 'users', label: 'Benutzer', icon: Users },
            { id: 'meters', label: 'Zähler', icon: Sliders },
            { id: 'readings', label: 'Messwerte', icon: Database },
            { id: 'reports', label: 'Berichte', icon: Mail }
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                padding: '12px 24px',
                background: activeTab === tab.id ? 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)' : theme.bg.card,
                color: activeTab === tab.id ? 'white' : theme.text.secondary,
                border: 'none',
                borderRadius: '8px',
                cursor: 'pointer',
                fontWeight: '600',
                fontSize: '14px',
                transition: 'all 0.2s'
              }}
            >
              <tab.icon size={18} />
              {tab.label}
            </button>
          ))}
        </div>

        {/* Übersicht Tab */}
        {activeTab === 'overview' && (
          <>
            {/* Statistik Cards */}
            <div style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))',
              gap: '20px',
              marginBottom: '24px'
            }}>
              <div style={{
                background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                borderRadius: '16px',
                padding: '24px',
                color: 'white',
                boxShadow: '0 4px 20px rgba(0,0,0,0.15)'
              }}>
                <div style={{ display: 'flex', alignItems: 'center', marginBottom: '12px' }}>
                  <Home size={24} style={{ marginRight: '12px' }} />
                  <h3 style={{ fontSize: '16px', fontWeight: '600' }}>Wohnungen</h3>
                </div>
                <p style={{ fontSize: '36px', fontWeight: '700' }}>{apartments.length}</p>
                <p style={{ fontSize: '14px', opacity: 0.9, marginTop: '8px' }}>Aktive Einheiten</p>
              </div>

              <div style={{
                background: 'linear-gradient(135deg, #f093fb 0%, #f5576c 100%)',
                borderRadius: '16px',
                padding: '24px',
                color: 'white',
                boxShadow: '0 4px 20px rgba(0,0,0,0.15)'
              }}>
                <div style={{ display: 'flex', alignItems: 'center', marginBottom: '12px' }}>
                  <Users size={24} style={{ marginRight: '12px' }} />
                  <h3 style={{ fontSize: '16px', fontWeight: '600' }}>Benutzer</h3>
                </div>
                <p style={{ fontSize: '36px', fontWeight: '700' }}>{users.length}</p>
                <p style={{ fontSize: '14px', opacity: 0.9, marginTop: '8px' }}>Registrierte Nutzer</p>
              </div>

              <div style={{
                background: 'linear-gradient(135deg, #4facfe 0%, #00f2fe 100%)',
                borderRadius: '16px',
                padding: '24px',
                color: 'white',
                boxShadow: '0 4px 20px rgba(0,0,0,0.15)'
              }}>
                <div style={{ display: 'flex', alignItems: 'center', marginBottom: '12px' }}>
                  <Database size={24} style={{ marginRight: '12px' }} />
                  <h3 style={{ fontSize: '16px', fontWeight: '600' }}>Messwerte</h3>
                </div>
                <p style={{ fontSize: '36px', fontWeight: '700' }}>{recentReadings.length}</p>
                <p style={{ fontSize: '14px', opacity: 0.9, marginTop: '8px' }}>Letzte 50 Einträge</p>
              </div>
            </div>

            {/* Aktuelle Zählerstände aller Wohnungen */}
            {Object.keys(allCurrentReadings).length > 0 && (
              <div style={{
                background: theme.bg.secondary,
                borderRadius: '16px',
                padding: '24px',
                marginBottom: '24px',
                boxShadow: theme.shadow
              }}>
                <h2 style={{
                  fontSize: '20px',
                  fontWeight: '700',
                  color: theme.text.primary,
                  marginBottom: '20px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px'
                }}>
                  <Activity size={22} />
                  Aktuelle Zählerstände aller Wohnungen
                </h2>

                <div style={{ overflowX: 'auto' }}>
                  <table style={{
                    width: '100%',
                    borderCollapse: 'collapse',
                    fontSize: '14px'
                  }}>
                    <thead>
                      <tr style={{ borderBottom: `2px solid ${theme.border.primary}` }}>
                        <th style={{ textAlign: 'left', padding: '12px 8px', color: theme.text.secondary }}>Wohnung</th>
                        <th style={{ textAlign: 'left', padding: '12px 8px', color: theme.text.secondary }}>Zähler</th>
                        <th style={{ textAlign: 'right', padding: '12px 8px', color: theme.text.secondary }}>Wert</th>
                        <th style={{ textAlign: 'right', padding: '12px 8px', color: theme.text.secondary }}>Raw</th>
                        <th style={{ textAlign: 'right', padding: '12px 8px', color: theme.text.secondary }}>Initial</th>
                        <th style={{ textAlign: 'left', padding: '12px 8px', color: theme.text.secondary }}>Zeitstempel</th>
                      </tr>
                    </thead>
                    <tbody>
                      {Object.entries(allCurrentReadings).flatMap(([aptId, readings]) => {
                        const meters = readings.meters || [];
                        return meters.filter(m => m.value !== null).map((meter, idx) => (
                          <tr key={`${aptId}-${meter.meter_id || idx}`} style={{
                            borderBottom: `1px solid ${theme.border.primary}`,
                            background: idx % 2 === 0 ? 'transparent' : theme.bg.tertiary
                          }}>
                            <td style={{ padding: '10px 8px', color: theme.text.primary }}>
                              {idx === 0 ? readings.apartmentName : ''}
                            </td>
                            <td style={{ padding: '10px 8px', color: theme.text.primary }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                {meter.meter_type === 'heat' && <Flame size={16} color="#f5576c" />}
                                {meter.meter_type === 'water_cold' && <Droplets size={16} color="#00f2fe" />}
                                {meter.meter_type === 'water_hot' && <Droplets size={16} color="#fee140" />}
                                <span>{meter.meter_name || getMeterTypeLabel(meter.meter_type)}</span>
                                {meter.subtype && (
                                  <span style={{ fontSize: '11px', color: theme.text.secondary }}>
                                    ({meter.subtype})
                                  </span>
                                )}
                              </div>
                            </td>
                            <td style={{ padding: '10px 8px', textAlign: 'right', fontWeight: '600', color: theme.text.primary }}>
                              {meter.value?.toFixed(3)} {meter.unit}
                            </td>
                            <td style={{ padding: '10px 8px', textAlign: 'right', color: theme.text.secondary }}>
                              {meter.raw_value?.toFixed(3)}
                            </td>
                            <td style={{ padding: '10px 8px', textAlign: 'right', color: theme.text.secondary }}>
                              {meter.initial_value?.toFixed(3) || '0'}
                            </td>
                            <td style={{ padding: '10px 8px', color: theme.text.secondary }}>
                              {meter.timestamp ? formatDateTime(meter.timestamp) : '-'}
                            </td>
                          </tr>
                        ));
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* Wohnungsauswahl für Diagramm */}
            {apartments.length > 1 && (
              <div style={{
                background: theme.bg.secondary,
                borderRadius: '16px',
                padding: '20px',
                marginBottom: '24px',
                boxShadow: theme.shadow
              }}>
                <label style={{ display: 'block', marginBottom: '12px', fontWeight: '600', color: theme.text.tertiary }}>
                  <Home size={18} style={{ display: 'inline', marginRight: '8px', verticalAlign: 'middle' }} />
                  Wohnung auswählen:
                </label>
                <select
                  value={selectedApartment}
                  onChange={(e) => setSelectedApartment(parseInt(e.target.value))}
                  style={{
                    padding: '12px',
                    border: `2px solid ${theme.border.primary}`,
                    borderRadius: '8px',
                    fontSize: '16px',
                    width: '100%',
                    maxWidth: '300px',
                    cursor: 'pointer',
                    background: theme.bg.card,
                    color: theme.text.primary
                  }}
                >
                  {apartments.map(apt => (
                    <option key={apt.id} value={apt.id}>
                      {apt.name} - {apt.description}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Verbrauchsdiagramm */}
            {selectedApartment && (
              <ConsumptionChart 
                apartmentId={selectedApartment}
                token={token}
                apiUrl={apiUrl}
              />
            )}
          </>
        )}

        {/* Wohnungen Tab */}
        {activeTab === 'apartments' && (
          <div style={{
            background: theme.bg.secondary,
            borderRadius: '16px',
            padding: '24px',
            boxShadow: theme.shadow
          }}>
            <h2 style={{ fontSize: '22px', fontWeight: '700', color: theme.text.primary, marginBottom: '20px' }}>
              Verwaltete Wohnungen
            </h2>
            <div style={{ display: 'grid', gap: '16px' }}>
              {apartments.map(apt => (
                <div key={apt.id} style={{
                  padding: '20px',
                  border: `2px solid ${theme.border.primary}`,
                  borderRadius: '12px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '16px',
                  background: theme.bg.card
                }}>
                  <div style={{
                    width: '48px',
                    height: '48px',
                    background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                    borderRadius: '12px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: 'white',
                    fontSize: '20px',
                    fontWeight: '700'
                  }}>
                    {apt.id}
                  </div>
                  <div style={{ flex: 1 }}>
                    <h3 style={{ fontSize: '18px', fontWeight: '600', color: theme.text.primary, marginBottom: '4px' }}>
                      {apt.name}
                    </h3>
                    <p style={{ color: theme.text.secondary, fontSize: '14px' }}>{apt.description}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Benutzer Tab */}
        {activeTab === 'users' && (
          <div style={{
            background: theme.bg.secondary,
            borderRadius: '16px',
            padding: '24px',
            boxShadow: theme.shadow
          }}>
            <h2 style={{ fontSize: '22px', fontWeight: '700', color: theme.text.primary, marginBottom: '20px' }}>
              Systembenutzer
            </h2>
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                <thead>
                  <tr style={{ borderBottom: `2px solid ${theme.border.primary}` }}>
                    <th style={{ padding: '12px', textAlign: 'left', color: theme.text.secondary, fontWeight: '600' }}>Benutzername</th>
                    <th style={{ padding: '12px', textAlign: 'left', color: theme.text.secondary, fontWeight: '600' }}>Name</th>
                    <th style={{ padding: '12px', textAlign: 'left', color: theme.text.secondary, fontWeight: '600' }}>Rolle</th>
                    <th style={{ padding: '12px', textAlign: 'left', color: theme.text.secondary, fontWeight: '600' }}>Wohnung(en)</th>
                    <th style={{ padding: '12px', textAlign: 'left', color: theme.text.secondary, fontWeight: '600' }}>Erstellt</th>
                    <th style={{ padding: '12px', textAlign: 'center', color: theme.text.secondary, fontWeight: '600' }}>Aktionen</th>
                  </tr>
                </thead>
                <tbody>
                  {users.map(u => (
                    <tr key={u.id} style={{ borderBottom: `1px solid ${theme.border.secondary}` }}>
                      <td style={{ padding: '16px', color: theme.text.primary }}>{u.username}</td>
                      <td style={{ padding: '16px', color: theme.text.primary }}>{u.name}</td>
                      <td style={{ padding: '16px' }}>
                        <span style={{
                          padding: '4px 12px',
                          background: u.role === 'admin' ? '#667eea' : u.role === 'owner' ? '#f5576c' : '#4facfe',
                          color: 'white',
                          borderRadius: '6px',
                          fontSize: '12px',
                          fontWeight: '600'
                        }}>
                          {getRoleLabel(u.role)}
                        </span>
                      </td>
                      <td style={{ padding: '16px', color: theme.text.secondary }}>
                        {u.apartment_id ? apartments.find(a => a.id === u.apartment_id)?.name : '-'}
                      </td>
                      <td style={{ padding: '16px', color: theme.text.secondary, fontSize: '14px' }}>
                        {new Date(u.created_at).toLocaleDateString('de-DE')}
                      </td>
                      <td style={{ padding: '16px', textAlign: 'center' }}>
                        <button
                          onClick={() => handleEditUser(u)}
                          style={{
                            padding: '8px 16px',
                            background: '#667eea',
                            color: 'white',
                            border: 'none',
                            borderRadius: '6px',
                            cursor: 'pointer',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '6px',
                            fontSize: '14px',
                            fontWeight: '600'
                          }}
                        >
                          <Edit2 size={14} />
                          Bearbeiten
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Zähler Tab */}
        {activeTab === 'meters' && (
          <MeterManagement
            token={token}
            apiUrl={apiUrl}
          />
        )}

        {/* Messwerte Tab */}
        {activeTab === 'readings' && (
          <div style={{
            background: theme.bg.secondary,
            borderRadius: '16px',
            padding: '24px',
            boxShadow: theme.shadow
          }}>
            <h2 style={{ fontSize: '22px', fontWeight: '700', color: theme.text.primary, marginBottom: '20px' }}>
              Letzte Messwerte
            </h2>
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                <thead>
                  <tr style={{ borderBottom: `2px solid ${theme.border.primary}` }}>
                    <th style={{ padding: '12px', textAlign: 'left', color: theme.text.secondary, fontWeight: '600' }}>Zeitstempel</th>
                    <th style={{ padding: '12px', textAlign: 'left', color: theme.text.secondary, fontWeight: '600' }}>Wohnung</th>
                    <th style={{ padding: '12px', textAlign: 'left', color: theme.text.secondary, fontWeight: '600' }}>Typ</th>
                    <th style={{ padding: '12px', textAlign: 'right', color: theme.text.secondary, fontWeight: '600' }}>Wert</th>
                  </tr>
                </thead>
                <tbody>
                  {recentReadings.map(reading => (
                    <tr key={reading.id} style={{ borderBottom: `1px solid ${theme.border.secondary}` }}>
                      <td style={{ padding: '16px', color: theme.text.secondary, fontSize: '14px' }}>
                        {formatDateTime(reading.timestamp)}
                      </td>
                      <td style={{ padding: '16px', color: theme.text.primary, fontWeight: '500' }}>
                        {reading.apartment_name}
                      </td>
                      <td style={{ padding: '16px' }}>
                        <span style={{
                          padding: '4px 12px',
                          background: reading.meter_type === 'heat' ? '#f5576c' : 
                                     reading.meter_type === 'water_cold' ? '#00f2fe' : '#fee140',
                          color: 'white',
                          borderRadius: '6px',
                          fontSize: '12px',
                          fontWeight: '600'
                        }}>
                          {getMeterTypeLabel(reading.meter_type)}
                        </span>
                      </td>
                      <td style={{ padding: '16px', textAlign: 'right', color: theme.text.primary, fontWeight: '600' }}>
                        {reading.value.toFixed(2)} {reading.unit}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Berichte Tab */}
        {activeTab === 'reports' && (
          <div>
            {/* Test E-Mail */}
            <div style={{
              background: theme.bg.secondary,
              borderRadius: '16px',
              padding: '24px',
              marginBottom: '24px',
              boxShadow: theme.shadow
            }}>
              <h2 style={{ fontSize: '22px', fontWeight: '700', color: theme.text.primary, marginBottom: '20px' }}>
                Test E-Mail versenden
              </h2>
              <div style={{ display: 'flex', gap: '12px', alignItems: 'flex-end', flexWrap: 'wrap' }}>
                <div style={{ flex: 1, minWidth: '250px' }}>
                  <label style={{ display: 'block', marginBottom: '8px', fontWeight: '600', color: theme.text.secondary }}>
                    E-Mail-Adresse
                  </label>
                  <input
                    type="email"
                    placeholder="test@example.com"
                    id="testEmail"
                    style={{
                      width: '100%',
                      padding: '12px',
                      border: `2px solid ${theme.border.primary}`,
                      borderRadius: '8px',
                      fontSize: '16px',
                      background: theme.bg.card,
                      color: theme.text.primary
                    }}
                  />
                </div>
                <button
                  onClick={async () => {
                    const email = document.getElementById('testEmail').value;
                    if (!email) {
                      alert('Bitte E-Mail-Adresse eingeben');
                      return;
                    }
                    try {
                      const response = await fetch(`${apiUrl}/api/reports/test-email`, {
                        method: 'POST',
                        headers: {
                          'Content-Type': 'application/json',
                          'Authorization': `Bearer ${token}`
                        },
                        body: JSON.stringify({ email })
                      });
                      const data = await response.json();
                      if (response.ok) {
                        alert('Test-E-Mail wurde versendet!');
                      } else {
                        alert('Fehler: ' + data.message);
                      }
                    } catch (error) {
                      alert('Fehler beim Versand: ' + error.message);
                    }
                  }}
                  style={{
                    padding: '12px 24px',
                    background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                    color: 'white',
                    border: 'none',
                    borderRadius: '8px',
                    cursor: 'pointer',
                    fontWeight: '600',
                    whiteSpace: 'nowrap'
                  }}
                >
                  Test senden
                </button>
              </div>
            </div>

            {/* Manueller Berichtsversand */}
            <div style={{
              background: theme.bg.secondary,
              borderRadius: '16px',
              padding: '24px',
              boxShadow: theme.shadow
            }}>
              <h2 style={{ fontSize: '22px', fontWeight: '700', color: theme.text.primary, marginBottom: '20px' }}>
                Verbrauchsbericht manuell versenden
              </h2>
              <div style={{ 
                display: 'grid', 
                gap: '12px', 
                gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))'
              }}>
                <div>
                  <label style={{ display: 'block', marginBottom: '8px', fontWeight: '600', color: theme.text.secondary }}>
                    Wohnung
                  </label>
                  <select id="reportApartment" style={{
                    width: '100%',
                    padding: '12px',
                    border: `2px solid ${theme.border.primary}`,
                    borderRadius: '8px',
                    fontSize: '16px',
                    background: theme.bg.card,
                    color: theme.text.primary
                  }}>
                    {apartments.map(apt => (
                      <option key={apt.id} value={apt.id}>{apt.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label style={{ display: 'block', marginBottom: '8px', fontWeight: '600', color: theme.text.secondary }}>
                    Jahr
                  </label>
                  <input
                    type="number"
                    id="reportYear"
                    defaultValue={new Date().getFullYear()}
                    style={{
                      width: '100%',
                      padding: '12px',
                      border: `2px solid ${theme.border.primary}`,
                      borderRadius: '8px',
                      fontSize: '16px',
                      background: theme.bg.card,
                      color: theme.text.primary
                    }}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', marginBottom: '8px', fontWeight: '600', color: theme.text.secondary }}>
                    Monat
                  </label>
                  <input
                    type="number"
                    id="reportMonth"
                    min="1"
                    max="12"
                    defaultValue={new Date().getMonth() + 1}
                    style={{
                      width: '100%',
                      padding: '12px',
                      border: `2px solid ${theme.border.primary}`,
                      borderRadius: '8px',
                      fontSize: '16px',
                      background: theme.bg.card,
                      color: theme.text.primary
                    }}
                  />
                </div>
                <div style={{ display: 'flex', alignItems: 'flex-end' }}>
                  <button
                    onClick={async () => {
                      const aptId = document.getElementById('reportApartment').value;
                      const year = document.getElementById('reportYear').value;
                      const month = document.getElementById('reportMonth').value;
                      
                      if (confirm(`Bericht für ${year}-${month} versenden?`)) {
                        try {
                          const response = await fetch(`${apiUrl}/api/reports/send/${aptId}/${year}/${month}`, {
                            method: 'POST',
                            headers: {
                              'Authorization': `Bearer ${token}`
                            }
                          });
                          const data = await response.json();
                          if (response.ok) {
                            alert('Bericht wurde versendet!');
                          } else {
                            alert('Fehler: ' + data.message);
                          }
                        } catch (error) {
                          alert('Fehler: ' + error.message);
                        }
                      }
                    }}
                    style={{
                      width: '100%',
                      padding: '12px 24px',
                      background: '#48bb78',
                      color: 'white',
                      border: 'none',
                      borderRadius: '8px',
                      cursor: 'pointer',
                      fontWeight: '600'
                    }}
                  >
                    Senden
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* User Edit Modal */}
        {showUserModal && editingUser && (
          <div style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            background: 'rgba(0,0,0,0.7)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1000,
            padding: '20px'
          }}>
            <div style={{
              background: theme.bg.secondary,
              borderRadius: '16px',
              padding: '32px',
              maxWidth: '600px',
              width: '100%',
              maxHeight: '90vh',
              overflow: 'auto',
              boxShadow: '0 20px 60px rgba(0,0,0,0.3)'
            }}>
              <div style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: '24px'
              }}>
                <h3 style={{
                  fontSize: '24px',
                  fontWeight: '700',
                  color: theme.text.primary,
                  margin: 0
                }}>
                  Benutzer bearbeiten
                </h3>
                <button
                  onClick={() => {
                    setShowUserModal(false);
                    setEditingUser(null);
                  }}
                  style={{
                    background: 'none',
                    border: 'none',
                    cursor: 'pointer',
                    color: theme.text.secondary,
                    padding: '8px'
                  }}
                >
                  <X size={24} />
                </button>
              </div>

              {/* Username */}
              <div style={{ marginBottom: '20px' }}>
                <label style={{
                  display: 'block',
                  marginBottom: '8px',
                  fontWeight: '600',
                  color: theme.text.secondary
                }}>
                  Benutzername
                </label>
                <input
                  type="text"
                  value={editingUser.username}
                  onChange={(e) => setEditingUser({...editingUser, username: e.target.value})}
                  style={{
                    width: '100%',
                    padding: '12px',
                    border: `2px solid ${theme.border.primary}`,
                    borderRadius: '8px',
                    fontSize: '16px',
                    background: theme.bg.card,
                    color: theme.text.primary
                  }}
                />
              </div>

              {/* Name */}
              <div style={{ marginBottom: '20px' }}>
                <label style={{
                  display: 'block',
                  marginBottom: '8px',
                  fontWeight: '600',
                  color: theme.text.secondary
                }}>
                  Name
                </label>
                <input
                  type="text"
                  value={editingUser.name || ''}
                  onChange={(e) => setEditingUser({...editingUser, name: e.target.value})}
                  style={{
                    width: '100%',
                    padding: '12px',
                    border: `2px solid ${theme.border.primary}`,
                    borderRadius: '8px',
                    fontSize: '16px',
                    background: theme.bg.card,
                    color: theme.text.primary
                  }}
                />
              </div>

              {/* Email */}
              <div style={{ marginBottom: '20px' }}>
                <label style={{
                  display: 'block',
                  marginBottom: '8px',
                  fontWeight: '600',
                  color: theme.text.secondary
                }}>
                  E-Mail
                </label>
                <input
                  type="email"
                  value={editingUser.email || ''}
                  onChange={(e) => setEditingUser({...editingUser, email: e.target.value})}
                  style={{
                    width: '100%',
                    padding: '12px',
                    border: `2px solid ${theme.border.primary}`,
                    borderRadius: '8px',
                    fontSize: '16px',
                    background: theme.bg.card,
                    color: theme.text.primary
                  }}
                />
              </div>

              {/* Role */}
              <div style={{ marginBottom: '20px' }}>
                <label style={{
                  display: 'block',
                  marginBottom: '8px',
                  fontWeight: '600',
                  color: theme.text.secondary
                }}>
                  Rolle
                </label>
                <select
                  value={editingUser.role}
                  onChange={(e) => setEditingUser({...editingUser, role: e.target.value})}
                  style={{
                    width: '100%',
                    padding: '12px',
                    border: `2px solid ${theme.border.primary}`,
                    borderRadius: '8px',
                    fontSize: '16px',
                    background: theme.bg.card,
                    color: theme.text.primary,
                    cursor: 'pointer'
                  }}
                >
                  <option value="admin">Administrator</option>
                  <option value="owner">Eigentümer</option>
                  <option value="tenant">Mieter</option>
                </select>
              </div>

              {/* ========== WOHNUNGS-ZUORDNUNG (NEU) ========== */}
              {(editingUser.role === 'owner' || editingUser.role === 'tenant') && (
                <div style={{
                  marginTop: '20px',
                  padding: '16px',
                  background: theme.bg.tertiary,
                  borderRadius: '8px',
                  border: `2px solid ${theme.border.primary}`
                }}>
                  <h4 style={{
                    margin: '0 0 12px 0',
                    fontSize: '16px',
                    fontWeight: '600',
                    color: theme.text.primary
                  }}>
                    Zugeordnete Wohnungen
                  </h4>
                  
                  <div style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '8px'
                  }}>
                    {apartments.map(apt => (
                      <label
                        key={apt.id}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '10px',
                          padding: '10px',
                          background: selectedApartments.includes(apt.id) 
                            ? 'rgba(102, 126, 234, 0.1)' 
                            : theme.bg.card,
                          borderRadius: '6px',
                          border: `2px solid ${
                            selectedApartments.includes(apt.id) 
                              ? '#667eea' 
                              : theme.border.secondary
                          }`,
                          cursor: 'pointer',
                          transition: 'all 0.2s'
                        }}
                        onMouseEnter={(e) => {
                          if (!selectedApartments.includes(apt.id)) {
                            e.currentTarget.style.borderColor = theme.border.primary;
                          }
                        }}
                        onMouseLeave={(e) => {
                          if (!selectedApartments.includes(apt.id)) {
                            e.currentTarget.style.borderColor = theme.border.secondary;
                          }
                        }}
                      >
                        <input
                          type="checkbox"
                          checked={selectedApartments.includes(apt.id)}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setSelectedApartments([...selectedApartments, apt.id]);
                            } else {
                              setSelectedApartments(selectedApartments.filter(id => id !== apt.id));
                            }
                          }}
                          style={{
                            width: '18px',
                            height: '18px',
                            cursor: 'pointer',
                            accentColor: '#667eea'
                          }}
                        />
                        <div style={{ flex: 1 }}>
                          <div style={{
                            fontWeight: '600',
                            color: theme.text.primary,
                            marginBottom: '2px'
                          }}>
                            {apt.name}
                          </div>
                          <div style={{
                            fontSize: '12px',
                            color: theme.text.secondary
                          }}>
                            {apt.description}
                          </div>
                        </div>
                        {selectedApartments.includes(apt.id) && (
                          <CheckCircle size={20} color="#667eea" />
                        )}
                      </label>
                    ))}
                  </div>
                  
                  {selectedApartments.length === 0 && (
                    <div style={{
                      marginTop: '12px',
                      padding: '12px',
                      background: 'rgba(245, 101, 101, 0.1)',
                      borderRadius: '6px',
                      color: '#f56565',
                      fontSize: '14px',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px'
                    }}>
                      <AlertCircle size={16} />
                      Bitte mindestens eine Wohnung zuordnen
                    </div>
                  )}
                  
                  {selectedApartments.length > 0 && (
                    <div style={{
                      marginTop: '12px',
                      padding: '10px',
                      background: 'rgba(72, 187, 120, 0.1)',
                      borderRadius: '6px',
                      color: '#48bb78',
                      fontSize: '13px',
                      fontWeight: '500'
                    }}>
                      ✓ {selectedApartments.length} Wohnung{selectedApartments.length > 1 ? 'en' : ''} ausgewählt
                    </div>
                  )}
                </div>
              )}

              {/* Buttons */}
              <div style={{
                display: 'flex',
                gap: '12px',
                marginTop: '24px'
              }}>
                <button
                  onClick={handleSaveUser}
                  disabled={(editingUser.role === 'owner' || editingUser.role === 'tenant') && selectedApartments.length === 0}
                  style={{
                    flex: 1,
                    padding: '14px 24px',
                    background: ((editingUser.role === 'owner' || editingUser.role === 'tenant') && selectedApartments.length === 0)
                      ? theme.border.secondary
                      : 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                    color: 'white',
                    border: 'none',
                    borderRadius: '8px',
                    cursor: ((editingUser.role === 'owner' || editingUser.role === 'tenant') && selectedApartments.length === 0)
                      ? 'not-allowed'
                      : 'pointer',
                    fontWeight: '600',
                    fontSize: '16px'
                  }}
                >
                  Speichern
                </button>
                <button
                  onClick={() => {
                    setShowUserModal(false);
                    setEditingUser(null);
                  }}
                  style={{
                    flex: 1,
                    padding: '14px 24px',
                    background: theme.bg.card,
                    color: theme.text.primary,
                    border: `2px solid ${theme.border.primary}`,
                    borderRadius: '8px',
                    cursor: 'pointer',
                    fontWeight: '600',
                    fontSize: '16px'
                  }}
                >
                  Abbrechen
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Settings Modal */}
        {showSettings && (
          <UserSettings
            user={currentUser}
            token={token}
            onClose={() => setShowSettings(false)}
            onUpdate={(updatedUser) => {
              setCurrentUser(updatedUser);
              localStorage.setItem('user', JSON.stringify(updatedUser));
            }}
            apiUrl={apiUrl}
          />
        )}
      </div>
    </div>
  );
}