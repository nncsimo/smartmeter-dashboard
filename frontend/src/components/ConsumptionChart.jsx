import { useState, useEffect } from 'react';
import { LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, ComposedChart, Area } from 'recharts';
import { TrendingUp, BarChart3, LineChart as LineChartIcon, Flame, Droplets, Cloud, Eye, EyeOff, Layers } from 'lucide-react';
import { useTheme } from '../contexts/ThemeContext';

export default function ConsumptionChart({ apartmentId, token, apiUrl }) {
  const { theme } = useTheme();
  const [consumptionData, setConsumptionData] = useState([]);
  const [subtypeData, setSubtypeData] = useState([]);
  const [availableMeters, setAvailableMeters] = useState([]);
  const [dateRange, setDateRange] = useState('30');
  const [chartType, setChartType] = useState('bar');
  const [showStacked, setShowStacked] = useState(true);
  const [period, setPeriod] = useState('daily');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (apartmentId) {
      fetchConsumptionData();
    }
  }, [apartmentId, dateRange]);

  const fetchConsumptionData = async () => {
    if (!apartmentId) {
      setConsumptionData([]);
      setSubtypeData([]);
      setAvailableMeters([]);
      return;
    }
    setLoading(true);
    try {
      const days = parseInt(dateRange);

      const response = await fetch(
        `${apiUrl}/api/consumption/${apartmentId}/chart?days=${days}`,
        { headers: { 'Authorization': `Bearer ${token}` } }
      );

      if (!response.ok) {
        console.error('Fehler beim Laden der Verbrauchsdaten');
        setConsumptionData([]);
        setSubtypeData([]);
        setAvailableMeters([]);
        return;
      }

      const result = await response.json();
      console.log('Chart-Daten geladen:', result);
      setConsumptionData(result.data || []);
      setSubtypeData(result.subtypeData || []);
      setAvailableMeters(result.availableMeters || []);
      setPeriod(result.period || 'daily');
    } catch (error) {
      console.error('Fehler beim Laden der Verbrauchsdaten:', error);
      setConsumptionData([]);
      setSubtypeData([]);
      setAvailableMeters([]);
    } finally {
      setLoading(false);
    }
  };

  const formatDate = (dateString) => {
    if (dateString && dateString.match(/^\d{4}-\d{2}$/)) {
      const [year, month] = dateString.split('-');
      const months = ['Jan', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez'];
      return `${months[parseInt(month) - 1]} ${year}`;
    }
    
    const date = new Date(dateString);
    
    if (period === 'weekly') {
      const weekNumber = getWeekNumber(date);
      return `KW ${weekNumber}`;
    }
    
    return date.toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit' });
  };

  const getWeekNumber = (date) => {
    const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
    const dayNum = d.getUTCDay() || 7;
    d.setUTCDate(d.getUTCDate() + 4 - dayNum);
    const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
    return Math.ceil((((d - yearStart) / 86400000) + 1) / 7);
  };

  const getPeriodLabel = () => {
    switch(period) {
      case 'monthly': return 'Monatlicher';
      case 'weekly': return 'Wöchentlicher';
      case 'daily': return 'Täglicher';
      default: return '';
    }
  };

  const DataComponent = chartType === 'line' ? Line : Bar;
  const ChartComponent = chartType === 'line' ? LineChart : BarChart;

  const chartContainerStyle = {
    background: theme.bg.secondary,
    borderRadius: '16px',
    padding: '24px',
    boxShadow: theme.shadow,
    marginBottom: '24px'
  };

  return (
    <>
      {/* Controls */}
      <div style={chartContainerStyle}>
        <div style={{ 
          display: 'flex', 
          justifyContent: 'space-between', 
          alignItems: 'center', 
          flexWrap: 'wrap', 
          gap: '12px' 
        }}>
          <h2 style={{ 
            fontSize: '22px', 
            fontWeight: '700', 
            color: theme.text.primary,
            display: 'flex', 
            alignItems: 'center', 
            gap: '8px',
            margin: 0
          }}>
            <TrendingUp size={24} />
            {getPeriodLabel()} Verbrauch
          </h2>
          
          <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
            {/* Chart Type Toggle */}
            <div style={{ 
              display: 'flex', 
              background: theme.bg.tertiary,
              borderRadius: '8px', 
              padding: '4px' 
            }}>
              <button
                onClick={() => setChartType('line')}
                style={{
                  padding: '8px 16px',
                  background: chartType === 'line' ? '#667eea' : 'transparent',
                  color: chartType === 'line' ? 'white' : theme.text.tertiary,
                  border: 'none',
                  borderRadius: '6px',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  fontWeight: '600',
                  fontSize: '14px',
                  transition: 'all 0.2s'
                }}
              >
                <LineChartIcon size={16} />
                Linie
              </button>
              <button
                onClick={() => setChartType('bar')}
                style={{
                  padding: '8px 16px',
                  background: chartType === 'bar' ? '#667eea' : 'transparent',
                  color: chartType === 'bar' ? 'white' : theme.text.tertiary,
                  border: 'none',
                  borderRadius: '6px',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  fontWeight: '600',
                  fontSize: '14px',
                  transition: 'all 0.2s'
                }}
              >
                <BarChart3 size={16} />
                Balken
              </button>
            </div>

            {/* Stacked Toggle (nur bei Balkendiagramm) */}
            {chartType === 'bar' && availableMeters.length > 0 && (
              <button
                onClick={() => setShowStacked(!showStacked)}
                style={{
                  padding: '8px 16px',
                  background: showStacked ? '#667eea' : theme.bg.tertiary,
                  color: showStacked ? 'white' : theme.text.tertiary,
                  border: 'none',
                  borderRadius: '8px',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  fontWeight: '600',
                  fontSize: '14px',
                  transition: 'all 0.2s'
                }}
                title="Gestapelte Balken zeigen einzelne Zähler"
              >
                <Layers size={16} />
                Gestapelt
              </button>
            )}

            {/* Date Range Select */}
            <select
              value={dateRange}
              onChange={(e) => setDateRange(e.target.value)}
              style={{
                padding: '10px 16px',
                border: `2px solid ${theme.border.primary}`,
                borderRadius: '8px',
                fontSize: '14px',
                cursor: 'pointer',
                fontWeight: '500',
                background: theme.bg.card,
                color: theme.text.primary
              }}
            >
              <option value="7">Letzte 7 Tage</option>
              <option value="14">Letzte 14 Tage</option>
              <option value="30">Letzte 30 Tage</option>
              <option value="90">Letzte 3 Monate</option>
              <option value="180">Letzte 6 Monate</option>
              <option value="365">Letztes Jahr</option>
              <option value="730">Letzte 2 Jahre</option>
            </select>
          </div>
        </div>
      </div>

      {loading && (
        <div style={{ 
          ...chartContainerStyle,
          textAlign: 'center', 
          padding: '40px', 
          color: theme.text.secondary
        }}>
          Lade Daten...
        </div>
      )}

      {!loading && consumptionData.length > 0 ? (
        <>
          {/* Wärme Chart */}
          <div style={chartContainerStyle}>
            <h3 style={{
              fontSize: '18px',
              fontWeight: '600',
              color: theme.text.primary,
              marginBottom: '16px',
              display: 'flex',
              alignItems: 'center',
              gap: '8px'
            }}>
              <Flame size={20} color="#f5576c" />
              Wärmeverbrauch
            </h3>
            <ResponsiveContainer width="100%" height={350}>
              <ChartComponent data={consumptionData}>
                <CartesianGrid strokeDasharray="3 3" stroke={theme.chart.grid} />
                <XAxis 
                  dataKey="date" 
                  tickFormatter={formatDate}
                  stroke={theme.chart.text}
                  style={{ fontSize: '12px' }}
                />
                <YAxis 
                  stroke={theme.chart.text}
                  style={{ fontSize: '12px' }}
                  label={{ 
                    value: 'kWh', 
                    angle: -90, 
                    position: 'insideLeft',
                    style: { fill: theme.chart.text }
                  }}
                />
                <Tooltip 
                  labelFormatter={formatDate}
                  contentStyle={{
                    background: theme.bg.card,
                    border: `2px solid ${theme.border.primary}`,
                    borderRadius: '8px',
                    padding: '10px',
                    color: theme.text.primary
                  }}
                />
                <Legend 
                  wrapperStyle={{ paddingTop: '20px' }}
                />
                <DataComponent 
                  type={chartType === 'line' ? 'monotone' : undefined}
                  dataKey="heat" 
                  stroke="#f5576c"
                  fill="#f5576c"
                  strokeWidth={3}
                  name="Wärme (kWh)" 
                  dot={chartType === 'line' ? { r: 4 } : undefined}
                  activeDot={chartType === 'line' ? { r: 6 } : undefined}
                />
              </ChartComponent>
            </ResponsiveContainer>
          </div>

          {/* Wasser Chart */}
          <div style={chartContainerStyle}>
            <h3 style={{
              fontSize: '18px',
              fontWeight: '600',
              color: theme.text.primary,
              marginBottom: '16px',
              display: 'flex',
              alignItems: 'center',
              gap: '8px'
            }}>
              <Droplets size={20} color="#00f2fe" />
              Wasserverbrauch
              {showStacked && chartType === 'bar' && subtypeData.length > 0 && (
                <span style={{ fontSize: '12px', color: theme.text.secondary, fontWeight: 'normal' }}>
                  (Gestapelt nach Zähler)
                </span>
              )}
            </h3>
            <ResponsiveContainer width="100%" height={350}>
              {showStacked && chartType === 'bar' && subtypeData.length > 0 ? (
                <BarChart data={subtypeData}>
                  <CartesianGrid strokeDasharray="3 3" stroke={theme.chart.grid} />
                  <XAxis
                    dataKey="date"
                    tickFormatter={formatDate}
                    stroke={theme.chart.text}
                    style={{ fontSize: '12px' }}
                  />
                  <YAxis
                    stroke={theme.chart.text}
                    style={{ fontSize: '12px' }}
                    label={{
                      value: 'm³',
                      angle: -90,
                      position: 'insideLeft',
                      style: { fill: theme.chart.text }
                    }}
                  />
                  <Tooltip
                    labelFormatter={formatDate}
                    contentStyle={{
                      background: theme.bg.card,
                      border: `2px solid ${theme.border.primary}`,
                      borderRadius: '8px',
                      padding: '10px',
                      color: theme.text.primary
                    }}
                    formatter={(value, name) => {
                      const meter = availableMeters.find(m => m.key === name);
                      const displayName = meter ? meter.name : name;
                      return [value.toFixed(3) + ' m³', displayName];
                    }}
                  />
                  <Legend
                    wrapperStyle={{ paddingTop: '20px' }}
                    formatter={(value) => {
                      const meter = availableMeters.find(m => m.key === value);
                      return meter ? meter.name : value;
                    }}
                  />
                  {/* Kaltwasser-Zähler gestapelt */}
                  {availableMeters
                    .filter(m => m.key.startsWith('water_cold'))
                    .map((meter, index) => {
                      const colors = ['#00f2fe', '#0099cc', '#006699', '#003366'];
                      return (
                        <Bar
                          key={meter.key}
                          dataKey={meter.key}
                          stackId="cold"
                          fill={colors[index % colors.length]}
                          name={meter.key}
                        />
                      );
                    })}
                  {/* Warmwasser-Zähler gestapelt */}
                  {availableMeters
                    .filter(m => m.key.startsWith('water_hot'))
                    .map((meter, index) => {
                      const colors = ['#fee140', '#f5a623', '#e67e22', '#d35400'];
                      return (
                        <Bar
                          key={meter.key}
                          dataKey={meter.key}
                          stackId="hot"
                          fill={colors[index % colors.length]}
                          name={meter.key}
                        />
                      );
                    })}
                </BarChart>
              ) : (
              <ChartComponent data={consumptionData}>
                <CartesianGrid strokeDasharray="3 3" stroke={theme.chart.grid} />
                <XAxis
                  dataKey="date"
                  tickFormatter={formatDate}
                  stroke={theme.chart.text}
                  style={{ fontSize: '12px' }}
                />
                <YAxis
                  stroke={theme.chart.text}
                  style={{ fontSize: '12px' }}
                  label={{
                    value: 'm³',
                    angle: -90,
                    position: 'insideLeft',
                    style: { fill: theme.chart.text }
                  }}
                />
                <Tooltip
                  labelFormatter={formatDate}
                  contentStyle={{
                    background: theme.bg.card,
                    border: `2px solid ${theme.border.primary}`,
                    borderRadius: '8px',
                    padding: '10px',
                    color: theme.text.primary
                  }}
                />
                <Legend
                  wrapperStyle={{ paddingTop: '20px' }}
                />
                <DataComponent
                  type={chartType === 'line' ? 'monotone' : undefined}
                  dataKey="water_cold"
                  stroke="#00f2fe"
                  fill="#00f2fe"
                  strokeWidth={3}
                  name="Kaltwasser (m³)"
                  dot={chartType === 'line' ? { r: 4 } : undefined}
                  activeDot={chartType === 'line' ? { r: 6 } : undefined}
                />
                <DataComponent
                  type={chartType === 'line' ? 'monotone' : undefined}
                  dataKey="water_hot"
                  stroke="#fee140"
                  fill="#fee140"
                  strokeWidth={3}
                  name="Warmwasser (m³)"
                  dot={chartType === 'line' ? { r: 4 } : undefined}
                  activeDot={chartType === 'line' ? { r: 6 } : undefined}
                />
              </ChartComponent>
              )}
            </ResponsiveContainer>
          </div>
        </>
      ) : !loading && (
        <div style={{ 
          ...chartContainerStyle,
          textAlign: 'center', 
          padding: '40px', 
          color: theme.text.secondary
        }}>
          Keine Verbrauchsdaten für den ausgewählten Zeitraum verfügbar.
        </div>
      )}
    </>
  );
}