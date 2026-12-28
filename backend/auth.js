const jwt = require('jsonwebtoken');
const { dbFunctions } = require('./database');
const tokenBlacklist = new Set();

const JWT_SECRET = process.env.JWT_SECRET;
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '24h';

function blacklistToken(token) {
  tokenBlacklist.add(token);
  setTimeout(() => tokenBlacklist.delete(token), 24 * 60 * 60 * 1000);
}

function isTokenBlacklisted(token) {
  return tokenBlacklist.has(token);
}

function generateToken(user) {
  const payload = { 
    id: user.id, 
    username: user.username, 
    role: user.role,
    apartment_id: user.apartment_id 
  };
  
  return jwt.sign(payload, JWT_SECRET, { 
    expiresIn: JWT_EXPIRES_IN,
    issuer: 'smartmeter-api',
    audience: 'smartmeter-client'
  });
}

function authenticateToken(req, res, next) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    console.log('Zugriff verweigert: Kein Token vorhanden');
    return res.status(401).json({ 
      error: 'Zugriff verweigert. Kein Token vorhanden.' 
    });
  }

  if (isTokenBlacklisted(token)) {
    return res.status(401).json({ error: 'Token wurde widerrufen' });
  }

  jwt.verify(token, JWT_SECRET, (err, user) => {
    if (err) {
      if (err.name === 'TokenExpiredError') {
        console.log('Token abgelaufen');
        return res.status(403).json({ 
          error: 'Token abgelaufen. Bitte erneut anmelden.' 
        });
      }
      
      console.log('Ungültiger Token:', err.message);
      return res.status(403).json({ 
        error: 'Token ungültig oder abgelaufen' 
      });
    }
    
    req.user = user;
    next();
  });
}

function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) {
      console.log('Rollenprüfung fehlgeschlagen: Nicht authentifiziert');
      return res.status(401).json({ 
        error: 'Nicht authentifiziert' 
      });
    }
    
    if (!roles.includes(req.user.role)) {
      console.log(`Rollenprüfung fehlgeschlagen: Benutzer ${req.user.username} hat Rolle ${req.user.role}, benötigt aber ${roles.join(' oder ')}`);
      return res.status(403).json({ 
        error: 'Keine Berechtigung für diese Aktion',
        required_roles: roles,
        your_role: req.user.role
      });
    }
    
    next();
  };
}

function checkApartmentAccess(req, res, next) {
  const apartmentId = parseInt(req.params.apartmentId || req.params.id);
  
  if (req.user.role === 'admin') {
    return next();
  }
  
  if (req.user.role === 'owner' || req.user.role === 'tenant') {
    try {
      const userApartments = dbFunctions.getUserApartments.all(req.user.id);
      const apartmentIds = userApartments.map(apt => apt.id);
      
      if (apartmentIds.length === 0 && req.user.apartment_id) {
        apartmentIds.push(req.user.apartment_id);
      }
      
      if (apartmentIds.includes(apartmentId)) {
        return next();
      }
    } catch (error) {
      console.error('Fehler bei Wohnungszugriffsprüfung:', error);
      if (req.user.apartment_id === apartmentId) {
        return next();
      }
    }
  }
  
  return res.status(403).json({ 
    error: 'Keine Berechtigung',
    message: 'Sie haben keinen Zugriff auf diese Wohnung'
  });
}

function optionalAuth(req, res, next) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    req.user = null;
    next();
    return;
  }

  jwt.verify(token, JWT_SECRET, (err, user) => {
    if (err) {
      req.user = null;
    } else {
      req.user = user;
    }
    next();
  });
}

function verifyToken(token) {
  try {
    return jwt.verify(token, JWT_SECRET);
  } catch (error) {
    return null;
  }
}

function decodeToken(token) {
  try {
    return jwt.decode(token);
  } catch (error) {
    return null;
  }
}

module.exports = {
  generateToken,
  authenticateToken,
  requireRole,
  checkApartmentAccess,
  optionalAuth,
  verifyToken,
  decodeToken,
  blacklistToken,
  isTokenBlacklisted
};