import { useState, useEffect } from 'react';
import { TrendingUp, Calendar, Zap, AlertCircle, CheckCircle } from 'lucide-react';
import { useTheme } from '../contexts/ThemeContext';

export default function ConsumptionForecast({ apartmentId, token, apiUrl }) {
  const { theme } = useTheme();
  const [forecast, setForecast] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (apartmentId) {
      fetchForecast();
    }
  }, [apartmentId]);

  const fetchForecast = async () => {
    setLoading(true);
    setError(null);

    try {
      const response = await fetch(`${apiUrl}/api/forecast/${apartmentId}`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || 'Fehler beim Laden der Prognose');
      }

      if (!data.success) {
        setError(data.message);
        setForecast(null);
      } else {
        setForecast(data.forecast);
      }
    } catch (error) {
      console.error('Fehler beim Laden der Prognose:', error);
      setError(error.message);
    } finally {
      setLoading(false);
    }
  };

  const getConfidenceColor = (confidence) => {
    if (confidence === 'high') return '#48bb78';
    if (confidence === 'medium') return '#ed8936';
    return '#f56565';
  };

  const getConfidenceLabel = (confidence) => {
    if (confidence === 'high') return 'Hohe Genauigkeit';
    if (confidence === 'medium') return 'Mittlere Genauigkeit';
    return 'Niedrige Genauigkeit';
  };

  const formatNumber = (num) => {
    return num.toFixed(2);
  };

  if (loading) {
    return (
      <div style={{
        background: theme.bg.secondary,
        borderRadius: '16px',
        padding: '24px',
        boxShadow: theme.shadow,
        marginBottom: '24px',
        textAlign: 'center',
        color: theme.text.secondary
      }}>
        Lade Prognose...
      </div>
    );
  }

  if (error) {
    return (
      <div style={{
        background: theme.bg.secondary,
        borderRadius: '16px',
        padding: '24px',
        boxShadow: theme.shadow,
        marginBottom: '24px'
      }}>
        <div style={{
          display: 'flex',
          alignItems: 'center',
          gap: '12px',
          color: '#f56565'
        }}>
          <AlertCircle size={24} />
          <div>
            <h4 style={{ margin: 0, fontSize: '16px', fontWeight: '600' }}>
              Prognose nicht verfügbar
            </h4>
            <p style={{ margin: '4px 0 0 0', fontSize: '14px' }}>
              {error}
            </p>
          </div>
        </div>
      </div>
    );
  }

  if (!forecast) {
    return null;
  }

  const progressPercentage = (forecast.consumed.heat / forecast.projected.heat * 100).toFixed(1);

  return (
    <div style={{
      background: theme.bg.secondary,
      borderRadius: '16px',
      padding: '24px',
      boxShadow: theme.shadow,
      marginBottom: '24px'
    }}>
      <div style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: '20px'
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
          <TrendingUp size={20} />
          Verbrauchsprognose {forecast.year}
        </h3>

        <div style={{
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
          padding: '6px 12px',
          background: theme.bg.card,
          borderRadius: '8px',
          fontSize: '12px',
          color: getConfidenceColor(forecast.confidence)
        }}>
          {forecast.confidence === 'high' ? <CheckCircle size={16} /> : <AlertCircle size={16} />}
          {getConfidenceLabel(forecast.confidence)}
          <span style={{ color: theme.text.secondary }}>
            ({forecast.dataPointsUsed} Monate)
          </span>
        </div>
      </div>

      {/* Jahresübersicht */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))',
        gap: '16px',
        marginBottom: '24px'
      }}>
        {/* Wärme */}
        <div style={{
          background: theme.bg.card,
          borderRadius: '12px',
          padding: '20px',
          border: `2px solid #f5576c`
        }}>
          <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            marginBottom: '12px'
          }}>
            <Zap size={20} color="#f5576c" />
            <h4 style={{
              margin: 0,
              fontSize: '14px',
              fontWeight: '600',
              color: theme.text.secondary
            }}>
              Wärme
            </h4>
          </div>

          <div style={{ marginBottom: '12px' }}>
            <div style={{
              fontSize: '28px',
              fontWeight: '700',
              color: theme.text.primary
            }}>
              {formatNumber(forecast.projected.heat)} kWh
            </div>
            <div style={{
              fontSize: '12px',
              color: theme.text.secondary
            }}>
              Jahresprognose
            </div>
          </div>

          <div style={{
            display: 'flex',
            justifyContent: 'space-between',
            fontSize: '14px',
            marginBottom: '8px'
          }}>
            <span style={{ color: theme.text.secondary }}>Verbraucht:</span>
            <span style={{ color: theme.text.primary, fontWeight: '600' }}>
              {formatNumber(forecast.consumed.heat)} kWh
            </span>
          </div>

          <div style={{
            display: 'flex',
            justifyContent: 'space-between',
            fontSize: '14px',
            marginBottom: '12px'
          }}>
            <span style={{ color: theme.text.secondary }}>Verbleibend:</span>
            <span style={{ color: '#f5576c', fontWeight: '600' }}>
              {formatNumber(forecast.remaining.heat)} kWh
            </span>
          </div>

          {/* Fortschrittsbalken */}
          <div style={{
            width: '100%',
            height: '8px',
            background: theme.bg.tertiary,
            borderRadius: '4px',
            overflow: 'hidden'
          }}>
            <div style={{
              width: `${Math.min(progressPercentage, 100)}%`,
              height: '100%',
              background: progressPercentage > 100 ? '#f56565' : '#f5576c',
              transition: 'width 0.3s ease'
            }} />
          </div>
          <div style={{
            fontSize: '12px',
            color: theme.text.secondary,
            marginTop: '4px',
            textAlign: 'right'
          }}>
            {progressPercentage}% des Jahres
          </div>
        </div>

        {/* Kaltwasser */}
        <div style={{
          background: theme.bg.card,
          borderRadius: '12px',
          padding: '20px',
          border: `2px solid #00f2fe`
        }}>
          <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            marginBottom: '12px'
          }}>
            <Calendar size={20} color="#00f2fe" />
            <h4 style={{
              margin: 0,
              fontSize: '14px',
              fontWeight: '600',
              color: theme.text.secondary
            }}>
              Kaltwasser
            </h4>
          </div>

          <div style={{ marginBottom: '12px' }}>
            <div style={{
              fontSize: '28px',
              fontWeight: '700',
              color: theme.text.primary
            }}>
              {formatNumber(forecast.projected.water_cold)} m³
            </div>
            <div style={{
              fontSize: '12px',
              color: theme.text.secondary
            }}>
              Jahresprognose
            </div>
          </div>

          <div style={{
            display: 'flex',
            justifyContent: 'space-between',
            fontSize: '14px',
            marginBottom: '8px'
          }}>
            <span style={{ color: theme.text.secondary }}>Verbraucht:</span>
            <span style={{ color: theme.text.primary, fontWeight: '600' }}>
              {formatNumber(forecast.consumed.water_cold)} m³
            </span>
          </div>

          <div style={{
            display: 'flex',
            justifyContent: 'space-between',
            fontSize: '14px'
          }}>
            <span style={{ color: theme.text.secondary }}>Verbleibend:</span>
            <span style={{ color: '#00f2fe', fontWeight: '600' }}>
              {formatNumber(forecast.remaining.water_cold)} m³
            </span>
          </div>
        </div>

        {/* Warmwasser */}
        <div style={{
          background: theme.bg.card,
          borderRadius: '12px',
          padding: '20px',
          border: `2px solid #fee140`
        }}>
          <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            marginBottom: '12px'
          }}>
            <Calendar size={20} color="#fee140" />
            <h4 style={{
              margin: 0,
              fontSize: '14px',
              fontWeight: '600',
              color: theme.text.secondary
            }}>
              Warmwasser
            </h4>
          </div>

          <div style={{ marginBottom: '12px' }}>
            <div style={{
              fontSize: '28px',
              fontWeight: '700',
              color: theme.text.primary
            }}>
              {formatNumber(forecast.projected.water_hot)} m³
            </div>
            <div style={{
              fontSize: '12px',
              color: theme.text.secondary
            }}>
              Jahresprognose
            </div>
          </div>

          <div style={{
            display: 'flex',
            justifyContent: 'space-between',
            fontSize: '14px',
            marginBottom: '8px'
          }}>
            <span style={{ color: theme.text.secondary }}>Verbraucht:</span>
            <span style={{ color: theme.text.primary, fontWeight: '600' }}>
              {formatNumber(forecast.consumed.water_hot)} m³
            </span>
          </div>

          <div style={{
            display: 'flex',
            justifyContent: 'space-between',
            fontSize: '14px'
          }}>
            <span style={{ color: theme.text.secondary }}>Verbleibend:</span>
            <span style={{ color: '#fee140', fontWeight: '600' }}>
              {formatNumber(forecast.remaining.water_hot)} m³
            </span>
          </div>
        </div>
      </div>

      {/* Monatsprognosen */}
      {forecast.monthlyForecasts && forecast.monthlyForecasts.length > 0 && (
        <div>
          <h4 style={{
            fontSize: '16px',
            fontWeight: '600',
            color: theme.text.primary,
            marginBottom: '12px'
          }}>
            Prognose für kommende Monate
          </h4>

          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))',
            gap: '12px'
          }}>
            {forecast.monthlyForecasts.map(month => (
              <div
                key={month.month}
                style={{
                  background: theme.bg.card,
                  borderRadius: '8px',
                  padding: '12px',
                  border: `1px solid ${theme.border.primary}`
                }}
              >
                <div style={{
                  fontSize: '12px',
                  fontWeight: '600',
                  color: theme.text.secondary,
                  marginBottom: '8px'
                }}>
                  {month.monthName}
                </div>
                <div style={{
                  fontSize: '18px',
                  fontWeight: '700',
                  color: '#f5576c',
                  marginBottom: '4px'
                }}>
                  {formatNumber(month.heat)} kWh
                </div>
                <div style={{
                  fontSize: '11px',
                  color: theme.text.tertiary
                }}>
                  GTZ: {month.gtz}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Hinweis */}
      <div style={{
        marginTop: '20px',
        padding: '12px',
        background: theme.bg.card,
        borderRadius: '8px',
        fontSize: '12px',
        color: theme.text.secondary,
        lineHeight: '1.5'
      }}>
        <strong>Hinweis:</strong> Die Prognose basiert auf Gradtagszahlen (GTZ) und bisherigen Verbrauchsdaten. 
        Tatsächlicher Verbrauch kann durch Wetter, Nutzerverhalten und andere Faktoren abweichen.
        {forecast.dataPointsUsed < 3 && ' Für genauere Prognosen werden mehr Daten benötigt.'}
      </div>
    </div>
  );
}