import { useState } from 'react';
import { Mail, Send, Users, Calendar, CheckCircle, XCircle, Loader } from 'lucide-react';

export default function ConsumptionReportManager({ token, apiUrl }) {
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());
  const [selectedMonth, setSelectedMonth] = useState(new Date().getMonth() + 1);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);

  const months = [
    'Januar', 'Februar', 'März', 'April', 'Mai', 'Juni',
    'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'
  ];

  const years = [];
  for (let i = new Date().getFullYear(); i >= new Date().getFullYear() - 3; i--) {
    years.push(i);
  }

  const handleSendToAll = async () => {
    if (!confirm(`Möchten Sie wirklich Verbrauchsinformationen für ${months[selectedMonth - 1]} ${selectedYear} an alle Mieter senden?`)) {
      return;
    }

    setLoading(true);
    setResult(null);

    try {
      const response = await fetch(`${apiUrl}/api/consumption-report/send-all`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          year: selectedYear,
          month: selectedMonth
        })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Fehler beim Versenden');
      }

      setResult(data);
    } catch (error) {
      setResult({
        success: false,
        error: error.message
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{
      background: 'rgba(255,255,255,0.95)',
      borderRadius: '16px',
      padding: '24px',
      boxShadow: '0 4px 20px rgba(0,0,0,0.1)'
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '20px' }}>
        <Mail size={24} color="#667eea" />
        <h2 style={{ fontSize: '22px', fontWeight: '700', color: '#1a202c', margin: 0 }}>
          Verbrauchsinformationen versenden
        </h2>
      </div>

      <div style={{
        background: '#edf2f7',
        padding: '16px',
        borderRadius: '8px',
        marginBottom: '24px',
        fontSize: '14px',
        color: '#4a5568'
      }}>
        <strong>§6a Heizkostenverordnung:</strong> Versenden Sie monatliche Verbrauchsinformationen an alle Mieter per E-Mail.
      </div>

      {/* Zeitraum auswählen */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: '1fr 1fr',
        gap: '16px',
        marginBottom: '24px'
      }}>
        <div>
          <label style={{
            display: 'block',
            marginBottom: '8px',
            fontSize: '14px',
            fontWeight: '600',
            color: '#4a5568'
          }}>
            Monat
          </label>
          <select
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(parseInt(e.target.value))}
            style={{
              width: '100%',
              padding: '12px',
              border: '2px solid #e2e8f0',
              borderRadius: '8px',
              fontSize: '16px',
              cursor: 'pointer'
            }}
          >
            {months.map((month, index) => (
              <option key={index} value={index + 1}>
                {month}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label style={{
            display: 'block',
            marginBottom: '8px',
            fontSize: '14px',
            fontWeight: '600',
            color: '#4a5568'
          }}>
            Jahr
          </label>
          <select
            value={selectedYear}
            onChange={(e) => setSelectedYear(parseInt(e.target.value))}
            style={{
              width: '100%',
              padding: '12px',
              border: '2px solid #e2e8f0',
              borderRadius: '8px',
              fontSize: '16px',
              cursor: 'pointer'
            }}
          >
            {years.map(year => (
              <option key={year} value={year}>
                {year}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Versenden Button */}
      <button
        onClick={handleSendToAll}
        disabled={loading}
        style={{
          width: '100%',
          padding: '16px',
          background: loading ? '#a0aec0' : 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
          color: 'white',
          border: 'none',
          borderRadius: '8px',
          fontSize: '16px',
          fontWeight: '600',
          cursor: loading ? 'not-allowed' : 'pointer',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '8px'
        }}
      >
        {loading ? (
          <>
            <Loader size={20} className="spinner" />
            Wird versendet...
          </>
        ) : (
          <>
            <Send size={20} />
            An alle Mieter senden
          </>
        )}
      </button>

      {/* Ergebnis */}
      {result && (
        <div style={{
          marginTop: '24px',
          padding: '20px',
          background: result.success ? '#c6f6d5' : '#fed7d7',
          borderRadius: '8px',
          border: `2px solid ${result.success ? '#48bb78' : '#f56565'}`
        }}>
          {result.success ? (
            <>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px' }}>
                <CheckCircle size={24} color="#2f855a" />
                <h3 style={{ fontSize: '18px', fontWeight: '600', color: '#2f855a', margin: 0 }}>
                  Erfolgreich versendet!
                </h3>
              </div>
              <p style={{ color: '#2f855a', marginBottom: '16px' }}>
                {result.message}
              </p>
              
              {result.summary && (
                <div style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(3, 1fr)',
                  gap: '12px',
                  marginTop: '12px'
                }}>
                  <div style={{
                    background: 'white',
                    padding: '12px',
                    borderRadius: '6px',
                    textAlign: 'center'
                  }}>
                    <div style={{ fontSize: '24px', fontWeight: '700', color: '#667eea' }}>
                      {result.summary.total}
                    </div>
                    <div style={{ fontSize: '12px', color: '#718096' }}>Gesamt</div>
                  </div>
                  <div style={{
                    background: 'white',
                    padding: '12px',
                    borderRadius: '6px',
                    textAlign: 'center'
                  }}>
                    <div style={{ fontSize: '24px', fontWeight: '700', color: '#48bb78' }}>
                      {result.summary.successful}
                    </div>
                    <div style={{ fontSize: '12px', color: '#718096' }}>Erfolgreich</div>
                  </div>
                  <div style={{
                    background: 'white',
                    padding: '12px',
                    borderRadius: '6px',
                    textAlign: 'center'
                  }}>
                    <div style={{ fontSize: '24px', fontWeight: '700', color: '#f56565' }}>
                      {result.summary.failed}
                    </div>
                    <div style={{ fontSize: '12px', color: '#718096' }}>Fehlgeschlagen</div>
                  </div>
                </div>
              )}

              {/* Details */}
              {result.results && result.results.length > 0 && (
                <details style={{ marginTop: '16px' }}>
                  <summary style={{
                    cursor: 'pointer',
                    fontWeight: '600',
                    color: '#2f855a',
                    padding: '8px',
                    background: 'rgba(255,255,255,0.5)',
                    borderRadius: '4px'
                  }}>
                    Details anzeigen
                  </summary>
                  <div style={{
                    marginTop: '12px',
                    maxHeight: '200px',
                    overflowY: 'auto'
                  }}>
                    {result.results.map((item, index) => (
                      <div key={index} style={{
                        padding: '8px',
                        background: 'white',
                        marginBottom: '4px',
                        borderRadius: '4px',
                        fontSize: '13px',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '8px'
                      }}>
                        {item.success ? (
                          <CheckCircle size={16} color="#48bb78" />
                        ) : (
                          <XCircle size={16} color="#f56565" />
                        )}
                        <span style={{ flex: 1 }}>
                          {item.tenant} ({item.email})
                        </span>
                        {!item.success && (
                          <span style={{ color: '#f56565', fontSize: '12px' }}>
                            {item.error}
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                </details>
              )}
            </>
          ) : (
            <>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px' }}>
                <XCircle size={24} color="#c53030" />
                <h3 style={{ fontSize: '18px', fontWeight: '600', color: '#c53030', margin: 0 }}>
                  Fehler beim Versenden
                </h3>
              </div>
              <p style={{ color: '#c53030' }}>
                {result.error || 'Ein unbekannter Fehler ist aufgetreten'}
              </p>
            </>
          )}
        </div>
      )}

      <style jsx>{`
        @keyframes spin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
        .spinner {
          animation: spin 1s linear infinite;
        }
      `}</style>
    </div>
  );
}