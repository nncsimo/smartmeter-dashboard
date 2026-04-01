import { useState, useEffect } from 'react';
import { Mail, MailOpen, Trash2, X, CheckCheck } from 'lucide-react';
import { useTheme } from '../contexts/ThemeContext';

export default function Inbox({ user, token, apiUrl, onClose }) {
  const { theme } = useTheme();
  const [messages, setMessages] = useState([]);
  const [selectedMessage, setSelectedMessage] = useState(null);
  const [loading, setLoading] = useState(true);
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    fetchMessages();
    fetchUnreadCount();
  }, []);

  const fetchMessages = async () => {
    try {
      const response = await fetch(`${apiUrl}/api/messages?limit=50`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await response.json();
      setMessages(data);
    } catch (error) {
      console.error('Fehler beim Laden der Nachrichten:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchUnreadCount = async () => {
    try {
      const response = await fetch(`${apiUrl}/api/messages/unread-count`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await response.json();
      setUnreadCount(data.count);
    } catch (error) {
      console.error('Fehler beim Laden der ungelesenen Nachrichten:', error);
    }
  };

  const handleSelectMessage = async (message) => {
    setSelectedMessage(message);
    
    if (message.is_read === 0) {
      try {
        await fetch(`${apiUrl}/api/messages/${message.id}/read`, {
          method: 'PUT',
          headers: { 'Authorization': `Bearer ${token}` }
        });
        
        setMessages(messages.map(m => 
          m.id === message.id ? { ...m, is_read: 1 } : m
        ));
        setUnreadCount(Math.max(0, unreadCount - 1));
      } catch (error) {
        console.error('Fehler beim Markieren:', error);
      }
    }
  };

  const handleDelete = async (messageId) => {
    if (!confirm('Nachricht wirklich löschen?')) return;
    
    try {
      await fetch(`${apiUrl}/api/messages/${messageId}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      
      setMessages(messages.filter(m => m.id !== messageId));
      if (selectedMessage?.id === messageId) {
        setSelectedMessage(null);
      }
    } catch (error) {
      console.error('Fehler beim Löschen:', error);
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await fetch(`${apiUrl}/api/messages/mark-all-read`, {
        method: 'PUT',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      
      setMessages(messages.map(m => ({ ...m, is_read: 1 })));
      setUnreadCount(0);
    } catch (error) {
      console.error('Fehler:', error);
    }
  };

  const formatDate = (dateString) => {
    const date = new Date(dateString);
    return date.toLocaleString('de-DE', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const getTypeLabel = (type) => {
    const labels = {
      consumption_report: 'Verbrauchsbericht',
      system: 'System',
      announcement: 'Ankündigung'
    };
    return labels[type] || type;
  };

  return (
    <div style={{
      position: 'fixed',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      background: 'rgba(0,0,0,0.5)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      zIndex: 1000,
      padding: '20px'
    }}>
      <div style={{
        background: theme.bg.secondary,
        borderRadius: '16px',
        maxWidth: '1200px',
        width: '100%',
        maxHeight: '90vh',
        display: 'flex',
        flexDirection: 'column',
        boxShadow: theme.shadow,
        overflow: 'hidden'
      }}>
        {/* Header */}
        <div style={{
          padding: '24px',
          borderBottom: `2px solid ${theme.border.primary}`,
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center'
        }}>
          <div>
            <h2 style={{
              fontSize: '24px',
              fontWeight: '700',
              color: theme.text.primary,
              margin: 0,
              display: 'flex',
              alignItems: 'center',
              gap: '12px'
            }}>
              <Mail size={24} />
              Postfach
              {unreadCount > 0 && (
                <span style={{
                  background: '#f56565',
                  color: 'white',
                  borderRadius: '12px',
                  padding: '4px 12px',
                  fontSize: '14px',
                  fontWeight: '600'
                }}>
                  {unreadCount}
                </span>
              )}
            </h2>
          </div>
          <div style={{ display: 'flex', gap: '12px' }}>
            {unreadCount > 0 && (
              <button
                onClick={handleMarkAllRead}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  padding: '8px 16px',
                  background: '#48bb78',
                  color: 'white',
                  border: 'none',
                  borderRadius: '8px',
                  cursor: 'pointer',
                  fontSize: '14px',
                  fontWeight: '600'
                }}
              >
                <CheckCheck size={18} />
                Alle gelesen
              </button>
            )}
            <button
              onClick={onClose}
              style={{
                background: 'none',
                border: 'none',
                cursor: 'pointer',
                padding: '8px',
                borderRadius: '8px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}
            >
              <X size={24} color={theme.text.secondary} />
            </button>
          </div>
        </div>

        {/* Content */}
        <div style={{
          display: 'flex',
          flex: 1,
          overflow: 'hidden'
        }}>
          {/* Message List */}
          <div style={{
            width: '400px',
            borderRight: `2px solid ${theme.border.primary}`,
            overflowY: 'auto',
            background: theme.bg.tertiary
          }}>
            {loading ? (
              <div style={{ padding: '20px', textAlign: 'center', color: theme.text.secondary }}>
                Lade Nachrichten...
              </div>
            ) : messages.length === 0 ? (
              <div style={{ padding: '20px', textAlign: 'center', color: theme.text.secondary }}>
                Keine Nachrichten vorhanden
              </div>
            ) : (
              messages.map(message => (
                <div
                  key={message.id}
                  onClick={() => handleSelectMessage(message)}
                  style={{
                    padding: '16px',
                    borderBottom: `1px solid ${theme.border.primary}`,
                    cursor: 'pointer',
                    background: selectedMessage?.id === message.id ? theme.bg.secondary : 'transparent',
                    fontWeight: message.is_read === 0 ? '700' : '400'
                  }}
                  onMouseEnter={(e) => e.currentTarget.style.background = theme.bg.secondary}
                  onMouseLeave={(e) => e.currentTarget.style.background = selectedMessage?.id === message.id ? theme.bg.secondary : 'transparent'}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
                    {message.is_read === 0 ? (
                      <Mail size={18} color="#667eea" />
                    ) : (
                      <MailOpen size={18} color={theme.text.secondary} />
                    )}
                    <span style={{
                      fontSize: '12px',
                      color: theme.text.secondary,
                      background: theme.bg.card,
                      padding: '2px 8px',
                      borderRadius: '4px'
                    }}>
                      {getTypeLabel(message.message_type)}
                    </span>
                  </div>
                  <div style={{
                    fontSize: '14px',
                    color: theme.text.primary,
                    marginBottom: '4px'
                  }}>
                    {message.subject}
                  </div>
                  <div style={{ fontSize: '12px', color: theme.text.secondary }}>
                    {formatDate(message.created_at)}
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Message Detail */}
          <div style={{
            flex: 1,
            padding: '24px',
            overflowY: 'auto',
            background: theme.bg.secondary
          }}>
            {selectedMessage ? (
              <>
                <div style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'flex-start',
                  marginBottom: '24px'
                }}>
                  <div>
                    <h3 style={{
                      fontSize: '20px',
                      fontWeight: '600',
                      color: theme.text.primary,
                      marginBottom: '8px'
                    }}>
                      {selectedMessage.subject}
                    </h3>
                    <div style={{ fontSize: '14px', color: theme.text.secondary }}>
                      {formatDate(selectedMessage.created_at)}
                    </div>
                  </div>
                  <button
                    onClick={() => handleDelete(selectedMessage.id)}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px',
                      padding: '8px 16px',
                      background: '#f56565',
                      color: 'white',
                      border: 'none',
                      borderRadius: '8px',
                      cursor: 'pointer',
                      fontSize: '14px'
                    }}
                  >
                    <Trash2 size={16} />
                    Löschen
                  </button>
                </div>

                {selectedMessage.html_content ? (
                  <iframe
                    srcDoc={selectedMessage.html_content}
                    style={{
                      width: '100%',
                      minHeight: '500px',
                      border: 'none',
                      borderRadius: '8px',
                      background: 'white'
                    }}
                  />
                ) : (
                  <div style={{
                    whiteSpace: 'pre-wrap',
                    fontSize: '14px',
                    lineHeight: '1.6',
                    color: theme.text.primary,
                    background: theme.bg.card,
                    padding: '20px',
                    borderRadius: '8px'
                  }}>
                    {selectedMessage.content}
                  </div>
                )}
              </>
            ) : (
              <div style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                height: '100%',
                color: theme.text.secondary
              }}>
                Wählen Sie eine Nachricht aus
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}