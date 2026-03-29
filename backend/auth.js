const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const { dbFunctions } = require('./database');
const tokenBlacklist = new Set();

const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key-change-in-production';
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

function login(username, password) {
  try {
    const user = dbFunctions.getUserByUsername.get(username);
    
    if (!user) {
      console.log(`Login-Versuch fehlgeschlagen: Benutzer "${username}" nicht gefunden`);
      return { 
        success: false, 
        message: 'Benutzername oder Passwort ungültig' 
      };
    }

    const isPasswordValid = bcrypt.compareSync(password, user.password);
    
    if (!isPasswordValid) {
      console.log(`Login-Versuch fehlgeschlagen: Falsches Passwort für Benutzer "${username}"`);
      return { 
        success: false, 
        message: 'Benutzername oder Passwort ungültig' 
      };
    }

    try {
      dbFunctions.updateLastLogin.run(user.id);
    } catch (error) {
      console.error('Fehler beim Aktualisieren des letzten Logins:', error);
    }

    const token = generateToken(user);
    
    console.log(`Login erfolgreich: Benutzer "${username}" (${user.role})`);
    
    return {
      success: true,
      token,
      user: {
        id: user.id,
        username: user.username,
        role: user.role,
        apartment_id: user.apartment_id,
        name: user.name,
        email: user.email,
        must_change_password: user.must_change_password === 1
      }
    };
  } catch (error) {
    console.error('Fehler bei Login-Funktion:', error);
    return {
      success: false,
      message: 'Ein Fehler ist aufgetreten'
    };
  }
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

function hashPassword(password) {
  return bcrypt.hashSync(password, 10);
}

function comparePassword(password, hash) {
  return bcrypt.compareSync(password, hash);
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

function validatePassword(password) {
  const minLength = 8;
  const hasUpperCase = /[A-Z]/.test(password);
  const hasLowerCase = /[a-z]/.test(password);
  const hasNumbers = /\d/.test(password);
  const hasSpecialChar = /[!@#$%^&*(),.?":{}|<>]/.test(password);

  if (password.length < minLength) {
    return { valid: false, message: 'Passwort muss mindestens 8 Zeichen lang sein' };
  }
  if (!hasUpperCase) {
    return { valid: false, message: 'Passwort muss mindestens einen Großbuchstaben enthalten' };
  }
  if (!hasLowerCase) {
    return { valid: false, message: 'Passwort muss mindestens einen Kleinbuchstaben enthalten' };
  }
  if (!hasNumbers) {
    return { valid: false, message: 'Passwort muss mindestens eine Zahl enthalten' };
  }
  if (!hasSpecialChar) {
    return { valid: false, message: 'Passwort muss mindestens ein Sonderzeichen enthalten' };
  }

  return { valid: true };
}

module.exports = {
  login,
  generateToken,
  authenticateToken,
  requireRole,
  checkApartmentAccess,
  optionalAuth,
  hashPassword,
  comparePassword,
  verifyToken,
  decodeToken,
  validatePassword,
  blacklistToken,
  isTokenBlacklisted
};