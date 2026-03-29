import { Download, FileText, Table } from 'lucide-react';
import { useState } from 'react';
import { useTheme } from '../contexts/ThemeContext';

export default function ExportButtons({ apartmentId, token, apiUrl }) {
  const { theme } = useTheme();
  const [loading, setLoading] = useState({ pdf: false, csv: false });
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());
  const [selectedMonth, setSelectedMonth] = useState(new Date().getMonth()); // 0-11

  const months = [
    'Januar', 'Februar', 'März', 'April', 'Mai', 'Juni',
    'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'
  ];

  const handleExport = async (type) => {
    setLoading({ ...loading, [type]: true });

    try {
      const month = selectedMonth + 1; // API erwartet 1-12
      const url = `${apiUrl}/api/export/${type}/${apartmentId}/${selectedYear}/${month}`;
      
      const response = await fetch(url, {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });

      if (!response.ok) {
        throw new Error('Export fehlgeschlagen');
      }

      const blob = await response.blob();
      const downloadUrl = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = downloadUrl;
      
      // Filename aus Content-Disposition Header
      const contentDisposition = response.headers.get('Content-Disposition');
      const filenameMatch = contentDisposition?.match(/filename="(.+)"/);
      a.download = filenameMatch ? filenameMatch[1] : `export.${type}`;
      
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(downloadUrl);
      document.body.removeChild(a);

    } catch (error) {
      console.error('Export-Fehler:', error);
      alert('Export fehlgeschlagen. Bitte versuchen Sie es erneut.');
    } finally {
      setLoading({ ...loading, [type]: false });
    }
  };

  return (
    <div style={{
      background: theme.bg.secondary,
      borderRadius: '16px',
      padding: '24px',
      boxShadow: theme.shadow,
      marginBottom: '24px'
    }}>
      <h3 style={{
        fontSize: '18px',
        fontWeight: '600',
        color: theme.text.primary,
        marginBottom: '16px',
        display: 'flex',
        alignItems: 'center',
        gap: '8px'
      }}>
        <Download size={20} />
        Daten exportieren
      </h3>

      <div style={{
        display: 'flex',
        gap: '12px',
        marginBottom: '16px',
        flexWrap: 'wrap'
      }}>
        <select
          value={selectedYear}
          onChange={(e) => setSelectedYear(parseInt(e.target.value))}
          style={{
            padding: '10px 16px',
            border: `2px solid ${theme.border.primary}`,
            borderRadius: '8px',
            fontSize: '14px',
            background: theme.bg.card,
            color: theme.text.primary,
            cursor: 'pointer'
          }}
        >
          {Array.from({ length: 5 }, (_, i) => new Date().getFullYear() - i).map(year => (
            <option key={year} value={year}>{year}</option>
          ))}
        </select>

        <select
          value={selectedMonth}
          onChange={(e) => setSelectedMonth(parseInt(e.target.value))}
          style={{
            padding: '10px 16px',
            border: `2px solid ${theme.border.primary}`,
            borderRadius: '8px',
            fontSize: '14px',
            background: theme.bg.card,
            color: theme.text.primary,
            cursor: 'pointer'
          }}
        >
          {months.map((month, index) => (
            <option key={index} value={index}>{month}</option>
          ))}
        </select>
      </div>

      <div style={{
        display: 'flex',
        gap: '12px',
        flexWrap: 'wrap'
      }}>
        <button
          onClick={() => handleExport('pdf')}
          disabled={loading.pdf}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            padding: '12px 24px',
            background: loading.pdf ? '#a0aec0' : '#f56565',
            color: 'white',
            border: 'none',
            borderRadius: '8px',
            fontSize: '14px',
            fontWeight: '600',
            cursor: loading.pdf ? 'not-allowed' : 'pointer',
            transition: 'transform 0.2s'
          }}
          onMouseEnter={(e) => !loading.pdf && (e.target.style.transform = 'translateY(-2px)')}
          onMouseLeave={(e) => e.target.style.transform = 'translateY(0)'}
        >
          <FileText size={18} />
          {loading.pdf ? 'Erstelle PDF...' : 'PDF exportieren'}
        </button>

        <button
          onClick={() => handleExport('csv')}
          disabled={loading.csv}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            padding: '12px 24px',
            background: loading.csv ? '#a0aec0' : '#48bb78',
            color: 'white',
            border: 'none',
            borderRadius: '8px',
            fontSize: '14px',
            fontWeight: '600',
            cursor: loading.csv ? 'not-allowed' : 'pointer',
            transition: 'transform 0.2s'
          }}
          onMouseEnter={(e) => !loading.csv && (e.target.style.transform = 'translateY(-2px)')}
          onMouseLeave={(e) => e.target.style.transform = 'translateY(0)'}
        >
          <Table size={18} />
          {loading.csv ? 'Erstelle CSV...' : 'CSV exportieren'}
        </button>
      </div>

      <p style={{
        fontSize: '12px',
        color: theme.text.secondary,
        marginTop: '12px'
      }}>
        Exportieren Sie Ihre Verbrauchsdaten als PDF-Bericht oder CSV-Datei für Excel.
      </p>
    </div>
  );
}