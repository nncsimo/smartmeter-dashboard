import { useState, useEffect } from 'react';
import { Flame, Droplets, BarChart3, Home, LogOut, Settings, Calendar, TrendingUp, Mail} from 'lucide-react';
import UserSettings from './UserSettings';
import ConsumptionChart from './ConsumptionChart';
import MonthlyComparison from './MonthlyComparison'; 
import { useTheme } from '../contexts/ThemeContext';
import DarkModeToggle from './DarkModeToggle';
import ExportButtons from './ExportButtons';
import Inbox from './Inbox';
import ConsumptionForecast from './ConsumptionForecast';
import PropTypes from 'prop-types'; 

Dashboard.propTypes = {
  user: PropTypes.shape({
    id: PropTypes.number.isRequired,
    username: PropTypes.string.isRequired,
    role: PropTypes.oneOf(['admin', 'owner', 'tenant']).isRequired,
    apartment_id: PropTypes.number,
    must_change_password: PropTypes.bool
  }).isRequired,
  token: PropTypes.string.isRequired,
  onLogout: PropTypes.func.isRequired,
  apiUrl: PropTypes.string
};

export default function Dashboard({ user, token, onLogout, apiUrl }) {
	const { theme } = useTheme();
  const [apartments, setApartments] = useState([]);
  const [selectedApartment, setSelectedApartment] = useState(null);
  const [currentReadings, setCurrentReadings] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showSettings, setShowSettings] = useState(false);
  const [currentUser, setCurrentUser] = useState(user);
  const [monthlyComparison, setMonthlyComparison] = useState(null);
  const [showInbox, setShowInbox] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [userApartments, setUserApartments] = useState([]);

  useEffect(() => {
    fetchApartments();
    fetchUnreadCount();
	if (user.role === 'owner') {
    fetchUserApartments();
  }
  }, []);

  useEffect(() => {
    if (selectedApartment) {
      fetchCurrentReadings();
      fetchMonthlyComparison();
    }
  }, [selectedApartment]);

  const fetchApartments = async () => {
    try {
      const response = await fetch(`${apiUrl}/api/apartments`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await response.json();
      setApartments(data);
      if (data.length > 0) {
        setSelectedApartment(data[0].id);
      }
      setLoading(false);
    } catch (error) {
      console.error('Fehler beim Laden der Wohnungen:', error);
      setLoading(false);
    }
  };
  
  const fetchUserApartments = async () => {
  const response = await fetch(`${apiUrl}/api/users/${user.id}/apartments`, {
    headers: { 'Authorization': `Bearer ${token}` }
  });
  const apartments = await response.json();
  setUserApartments(apartments);
};

  const fetchUnreadCount = async () => {
    try {
      const response = await fetch(`${apiUrl}/api/messages/unread-count`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await response.json();
      setUnreadCount(data.count);
    } catch (error) {
      console.error('Fehler:', error);
    }
  };

  const fetchMonthlyComparison = async () => {
    try {
      const response = await fetch(`${apiUrl}/api/consumption/${selectedApartment}/monthly-comparison`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await response.json();
      setMonthlyComparison(data);
    } catch (error) {
      console.error('Fehler beim Laden der Monatsvergleiche:', error);
    }
  };

  const fetchCurrentReadings = async () => {
    try {
      const response = await fetch(`${apiUrl}/api/readings/${selectedApartment}/current`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await response.json();
      setCurrentReadings(data);
    } catch (error) {
      console.error('Fehler beim Laden der aktuellen Werte:', error);
    }
  };
  
  const formatDate = (dateString) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit' });
  };

  if (loading) {
    return <div style={{ color: 'white', textAlign: 'center', padding: '40px' }}>Lädt...</div>;
  }

  const currentApartment = apartments.find(apt => apt.id === selectedApartment);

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
              onClick={() => setShowInbox(true)}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                padding: '10px 20px',
                background: unreadCount > 0 ? '#f56565' : '#667eea',
                color: 'white',
                border: 'none',
                borderRadius: '8px',
                cursor: 'pointer',
                fontWeight: '500',
                position: 'relative'
              }}
            >
              <Mail size={18} />
              Postfach
              {unreadCount > 0 && (
                <span style={{
                  position: 'absolute',
                  top: '-8px',
                  right: '-8px',
                  background: 'white',
                  color: '#f56565',
                  borderRadius: '50%',
                  width: '24px',
                  height: '24px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '12px',
                  fontWeight: '700'
                }}>
                  {unreadCount}
                </span>
              )}
            </button>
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

        {/* Wohnungsauswahl */}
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
		{user.role === 'owner' && userApartments.length > 1 && (
		  <select 
			value={selectedApartment}
			onChange={(e) => setSelectedApartment(parseInt(e.target.value))}
		  >
			<option value="">Alle Wohnungen</option>
			{userApartments.map(apt => (
			  <option key={apt.id} value={apt.id}>
				Wohnung {apt.number}
			  </option>
			))}
		  </select>
		)}

        {/* Aktuelle Werte */}
        {currentReadings && (
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
            gap: '20px',
            marginBottom: '24px'
          }}>
            {/* Wärme */}
            <div style={{
              background: 'linear-gradient(135deg, #f093fb 0%, #f5576c 100%)',
              borderRadius: '16px',
              padding: '24px',
              color: 'white',
              boxShadow: '0 4px 20px rgba(0,0,0,0.15)'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', marginBottom: '12px' }}>
                <Flame size={24} style={{ marginRight: '12px' }} />
                <h3 style={{ fontSize: '18px', fontWeight: '600' }}>Wärme</h3>
              </div>
              <p style={{ fontSize: '32px', fontWeight: '700' }}>
                {currentReadings.heat ? `${currentReadings.heat.value.toFixed(2)} ${currentReadings.heat.unit}` : 'N/A'}
              </p>
              <p style={{ fontSize: '14px', opacity: 0.9, marginTop: '8px' }}>
                {currentReadings.heat && new Date(currentReadings.heat.timestamp).toLocaleString('de-DE')}
              </p>
            </div>

            {/* Kaltwasser - Einzelne Zähler anzeigen wenn vorhanden */}
            {currentReadings.meters && currentReadings.meters.filter(m => m.meter_type === 'water_cold' && m.value !== null).length > 1 ? (
              // Mehrere Kaltwasserzähler - einzeln anzeigen
              currentReadings.meters
                .filter(m => m.meter_type === 'water_cold' && m.value !== null)
                .map((meter, index) => {
                  const colors = [
                    'linear-gradient(135deg, #4facfe 0%, #00f2fe 100%)',
                    'linear-gradient(135deg, #0099cc 0%, #4facfe 100%)',
                    'linear-gradient(135deg, #006699 0%, #0099cc 100%)'
                  ];
                  return (
                    <div key={meter.meter_id || index} style={{
                      background: colors[index % colors.length],
                      borderRadius: '16px',
                      padding: '24px',
                      color: 'white',
                      boxShadow: '0 4px 20px rgba(0,0,0,0.15)'
                    }}>
                      <div style={{ display: 'flex', alignItems: 'center', marginBottom: '12px' }}>
                        <Droplets size={24} style={{ marginRight: '12px' }} />
                        <h3 style={{ fontSize: '18px', fontWeight: '600' }}>
                          {meter.meter_name || `Kaltwasser ${meter.subtype || ''}`}
                        </h3>
                      </div>
                      <p style={{ fontSize: '32px', fontWeight: '700' }}>
                        {`${meter.value.toFixed(2)} ${meter.unit || 'm³'}`}
                      </p>
                      <p style={{ fontSize: '14px', opacity: 0.9, marginTop: '8px' }}>
                        {meter.timestamp && new Date(meter.timestamp).toLocaleString('de-DE')}
                      </p>
                    </div>
                  );
                })
            ) : (
              // Ein Kaltwasserzähler oder aggregiert
              <div style={{
                background: 'linear-gradient(135deg, #4facfe 0%, #00f2fe 100%)',
                borderRadius: '16px',
                padding: '24px',
                color: 'white',
                boxShadow: '0 4px 20px rgba(0,0,0,0.15)'
              }}>
                <div style={{ display: 'flex', alignItems: 'center', marginBottom: '12px' }}>
                  <Droplets size={24} style={{ marginRight: '12px' }} />
                  <h3 style={{ fontSize: '18px', fontWeight: '600' }}>Kaltwasser</h3>
                </div>
                <p style={{ fontSize: '32px', fontWeight: '700' }}>
                  {currentReadings.water_cold ? `${currentReadings.water_cold.value.toFixed(2)} ${currentReadings.water_cold.unit}` : 'N/A'}
                </p>
                <p style={{ fontSize: '14px', opacity: 0.9, marginTop: '8px' }}>
                  {currentReadings.water_cold && new Date(currentReadings.water_cold.timestamp).toLocaleString('de-DE')}
                </p>
              </div>
            )}

            {/* Warmwasser - Einzelne Zähler anzeigen wenn vorhanden */}
            {currentReadings.meters && currentReadings.meters.filter(m => m.meter_type === 'water_hot' && m.value !== null).length > 1 ? (
              // Mehrere Warmwasserzähler - einzeln anzeigen
              currentReadings.meters
                .filter(m => m.meter_type === 'water_hot' && m.value !== null)
                .map((meter, index) => {
                  const colors = [
                    'linear-gradient(135deg, #fa709a 0%, #fee140 100%)',
                    'linear-gradient(135deg, #f5a623 0%, #fa709a 100%)',
                    'linear-gradient(135deg, #e67e22 0%, #f5a623 100%)'
                  ];
                  return (
                    <div key={meter.meter_id || index} style={{
                      background: colors[index % colors.length],
                      borderRadius: '16px',
                      padding: '24px',
                      color: 'white',
                      boxShadow: '0 4px 20px rgba(0,0,0,0.15)'
                    }}>
                      <div style={{ display: 'flex', alignItems: 'center', marginBottom: '12px' }}>
                        <Droplets size={24} style={{ marginRight: '12px' }} />
                        <h3 style={{ fontSize: '18px', fontWeight: '600' }}>
                          {meter.meter_name || `Warmwasser ${meter.subtype || ''}`}
                        </h3>
                      </div>
                      <p style={{ fontSize: '32px', fontWeight: '700' }}>
                        {`${meter.value.toFixed(2)} ${meter.unit || 'm³'}`}
                      </p>
                      <p style={{ fontSize: '14px', opacity: 0.9, marginTop: '8px' }}>
                        {meter.timestamp && new Date(meter.timestamp).toLocaleString('de-DE')}
                      </p>
                    </div>
                  );
                })
            ) : (
              // Ein Warmwasserzähler oder aggregiert
              <div style={{
                background: 'linear-gradient(135deg, #fa709a 0%, #fee140 100%)',
                borderRadius: '16px',
                padding: '24px',
                color: 'white',
                boxShadow: '0 4px 20px rgba(0,0,0,0.15)'
              }}>
                <div style={{ display: 'flex', alignItems: 'center', marginBottom: '12px' }}>
                  <Droplets size={24} style={{ marginRight: '12px' }} />
                  <h3 style={{ fontSize: '18px', fontWeight: '600' }}>Warmwasser</h3>
                </div>
                <p style={{ fontSize: '32px', fontWeight: '700' }}>
                  {currentReadings.water_hot ? `${currentReadings.water_hot.value.toFixed(2)} ${currentReadings.water_hot.unit}` : 'N/A'}
                </p>
                <p style={{ fontSize: '14px', opacity: 0.9, marginTop: '8px' }}>
                  {currentReadings.water_hot && new Date(currentReadings.water_hot.timestamp).toLocaleString('de-DE')}
                </p>
              </div>
            )}
          </div>
        )}

        {/* Monatsvergleich */}
        {selectedApartment && monthlyComparison && (
          <MonthlyComparison comparison={monthlyComparison} />
        )}

        {/* Verbrauchsprognose */}
        {selectedApartment && (
          <ConsumptionForecast
            apartmentId={selectedApartment}
            token={token}
            apiUrl={apiUrl}
          />
        )}

        {/* Export-Buttons */}
        {selectedApartment && (
          <ExportButtons
            apartmentId={selectedApartment}
            token={token}
            apiUrl={apiUrl}
          />
        )}	

        {/* Verbrauchsdiagramm */}
        {selectedApartment && (
          <ConsumptionChart 
            apartmentId={selectedApartment}
            token={token}
            apiUrl={apiUrl}
          />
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

      {showInbox && (
        <Inbox
          user={currentUser}
          token={token}
          apiUrl={apiUrl}
          onClose={() => {
            setShowInbox(false);
            fetchUnreadCount();
          }}
		/>
	  )}
    </div>
</div>
  );
}