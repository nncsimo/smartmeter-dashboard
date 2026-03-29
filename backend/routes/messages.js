const express = require('express');
const router = express.Router();
const { dbFunctions } = require('../database');
const { authenticateToken } = require('../auth');

/**
 * GET /api/messages
 * Alle Nachrichten des aktuellen Benutzers
 */
router.get('/messages', authenticateToken, (req, res) => {
  try {
    const limit = parseInt(req.query.limit) || 50;
    const messages = dbFunctions.getUserMessages.all(req.user.id, limit);
    
    res.json(messages);
  } catch (error) {
    console.error('Fehler beim Abrufen der Nachrichten:', error);
    res.status(500).json({ error: 'Serverfehler' });
  }
});

/**
 * GET /api/messages/unread-count
 * Anzahl ungelesener Nachrichten
 */
router.get('/messages/unread-count', authenticateToken, (req, res) => {
  try {
    const result = dbFunctions.getUnreadMessageCount.get(req.user.id);
    res.json({ count: result.count });
  } catch (error) {
    console.error('Fehler beim Abrufen der ungelesenen Nachrichten:', error);
    res.status(500).json({ error: 'Serverfehler' });
  }
});

/**
 * GET /api/messages/:id
 * Einzelne Nachricht abrufen
 */
router.get('/messages/:id', authenticateToken, (req, res) => {
  try {
    const messageId = parseInt(req.params.id);
    const message = dbFunctions.getMessageById.get(messageId, req.user.id);
    
    if (!message) {
      return res.status(404).json({ error: 'Nachricht nicht gefunden' });
    }
    
    res.json(message);
  } catch (error) {
    console.error('Fehler beim Abrufen der Nachricht:', error);
    res.status(500).json({ error: 'Serverfehler' });
  }
});

/**
 * PUT /api/messages/:id/read
 * Nachricht als gelesen markieren
 */
router.put('/messages/:id/read', authenticateToken, (req, res) => {
  try {
    const messageId = parseInt(req.params.id);
    dbFunctions.markMessageAsRead.run(messageId, req.user.id);
    
    res.json({ success: true });
  } catch (error) {
    console.error('Fehler beim Markieren der Nachricht:', error);
    res.status(500).json({ error: 'Serverfehler' });
  }
});

/**
 * PUT /api/messages/mark-all-read
 * Alle Nachrichten als gelesen markieren
 */
router.put('/messages/mark-all-read', authenticateToken, (req, res) => {
  try {
    dbFunctions.markAllMessagesAsRead.run(req.user.id);
    
    res.json({ success: true });
  } catch (error) {
    console.error('Fehler beim Markieren aller Nachrichten:', error);
    res.status(500).json({ error: 'Serverfehler' });
  }
});

/**
 * DELETE /api/messages/:id
 * Nachricht löschen
 */
router.delete('/messages/:id', authenticateToken, (req, res) => {
  try {
    const messageId = parseInt(req.params.id);
    dbFunctions.deleteMessage.run(messageId, req.user.id);
    
    res.json({ success: true });
  } catch (error) {
    console.error('Fehler beim Löschen der Nachricht:', error);
    res.status(500).json({ error: 'Serverfehler' });
  }
});

module.exports = router;