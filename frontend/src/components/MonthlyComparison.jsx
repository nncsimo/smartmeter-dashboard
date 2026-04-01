import { TrendingUp, TrendingDown, Minus } from 'lucide-react';
import { useTheme } from '../contexts/ThemeContext';

export default function MonthlyComparison({ comparison }) {
  const { theme } = useTheme();

  if (!comparison || !comparison.current) {
    return (
      <div style={{ 
        marginBottom: '24px',
        padding: '20px',
        background: theme.bg.secondary,
        borderRadius: '12px',
        textAlign: 'center',
        color: theme.text.secondary
      }}>
        <p>Keine Verbrauchsdaten für den letzten abgeschlossenen Monat verfügbar.</p>
        <p style={{ fontSize: '14px', marginTop: '8px' }}>
          Der aktuelle Monat wird erst nach Abschluss verglichen.
        </p>
      </div>
    );
  }

  const getChangeIcon = (change) => {
    if (!change) return <Minus size={16} />;
    const value = parseFloat(change);
    if (value > 0) return <TrendingUp size={16} />;
    if (value < 0) return <TrendingDown size={16} />;
    return <Minus size={16} />;
  };

  const getChangeColor = (change) => {
    if (!change) return theme.text.secondary;
    const value = parseFloat(change);
    if (value > 0) return '#f56565'; // Rot = mehr Verbrauch
    if (value < 0) return '#48bb78'; // Grün = weniger Verbrauch
    return theme.text.secondary;
  };

  const formatMonth = (monthStr) => {
    const months = ['Jan', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez'];
    const [year, month] = monthStr.split('-');
    return `${months[parseInt(month) - 1]} ${year}`;
  };

  const ComparisonItem = ({ label, current, previous, previousLabel, change, unit }) => (
    <div style={{
      background: theme.bg.secondary,
      borderRadius: '12px',
      padding: '16px',
      boxShadow: theme.shadow
    }}>
      <div style={{ 
        fontSize: '12px', 
        color: theme.text.secondary, 
        marginBottom: '8px',
        fontWeight: '600'
      }}>
        {label}
      </div>
      
      <div style={{ 
        fontSize: '24px', 
        fontWeight: '700', 
        color: theme.text.primary,
        marginBottom: '8px'
      }}>
        {current.toFixed(2)} {unit}
      </div>

      {previous !== null && change && (
        <div style={{ 
          display: 'flex', 
          alignItems: 'center', 
          gap: '8px',
          fontSize: '14px'
        }}>
          <div style={{ 
            display: 'flex', 
            alignItems: 'center', 
            gap: '4px',
            color: getChangeColor(change),
            fontWeight: '600'
          }}>
            {getChangeIcon(change)}
            {change > 0 ? '+' : ''}{change}%
          </div>
          <div style={{ color: theme.text.secondary }}>
            vs. {previousLabel}
          </div>
        </div>
      )}

      {previous !== null && (
        <div style={{ 
          fontSize: '12px', 
          color: theme.text.secondary,
          marginTop: '4px'
        }}>
          {previousLabel}: {previous.toFixed(2)} {unit}
        </div>
      )}
    </div>
  );

  return (
    <div style={{ marginBottom: '24px' }}>
      <h3 style={{
        fontSize: '18px',
        fontWeight: '600',
        color: theme.text.primary,
        marginBottom: '16px'
      }}>
        Verbrauch letzter Monat ({formatMonth(comparison.current.month)})
      </h3>

      {/* Vormonatsvergleich */}
      {comparison.previous && (
        <div style={{ marginBottom: '20px' }}>
          <h4 style={{
            fontSize: '14px',
            fontWeight: '600',
            color: theme.text.tertiary,
            marginBottom: '12px'
          }}>
            Vergleich mit Vormonat
          </h4>
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
            gap: '12px'
          }}>
            <ComparisonItem
              label="Wärme"
              current={comparison.current.heat}
              previous={comparison.previous.heat}
              previousLabel={formatMonth(comparison.previous.month)}
              change={comparison.previous.changes.heat}
              unit="kWh"
            />
            <ComparisonItem
              label="Kaltwasser"
              current={comparison.current.water_cold}
              previous={comparison.previous.water_cold}
              previousLabel={formatMonth(comparison.previous.month)}
              change={comparison.previous.changes.water_cold}
              unit="m³"
            />
            <ComparisonItem
              label="Warmwasser"
              current={comparison.current.water_hot}
              previous={comparison.previous.water_hot}
              previousLabel={formatMonth(comparison.previous.month)}
              change={comparison.previous.changes.water_hot}
              unit="m³"
            />
          </div>
        </div>
      )}

      {/* Vorjahresvergleich */}
      {comparison.lastYear && (
        <div>
          <h4 style={{
            fontSize: '14px',
            fontWeight: '600',
            color: theme.text.tertiary,
            marginBottom: '12px'
          }}>
            Vergleich mit Vorjahr
          </h4>
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
            gap: '12px'
          }}>
            <ComparisonItem
              label="Wärme"
              current={comparison.current.heat}
              previous={comparison.lastYear.heat}
              previousLabel={formatMonth(comparison.lastYear.month)}
              change={comparison.lastYear.changes.heat}
              unit="kWh"
            />
            <ComparisonItem
              label="Kaltwasser"
              current={comparison.current.water_cold}
              previous={comparison.lastYear.water_cold}
              previousLabel={formatMonth(comparison.lastYear.month)}
              change={comparison.lastYear.changes.water_cold}
              unit="m³"
            />
            <ComparisonItem
              label="Warmwasser"
              current={comparison.current.water_hot}
              previous={comparison.lastYear.water_hot}
              previousLabel={formatMonth(comparison.lastYear.month)}
              change={comparison.lastYear.changes.water_hot}
              unit="m³"
            />
          </div>
        </div>
      )}

      {!comparison.previous && !comparison.lastYear && (
        <div style={{
          padding: '20px',
          textAlign: 'center',
          color: theme.text.secondary,
          background: theme.bg.secondary,
          borderRadius: '12px'
        }}>
          Keine Vergleichsdaten verfügbar
        </div>
      )}
    </div>
  );
}