require('dotenv').config();
const Joi = require('joi');
const envSchema = Joi.object({
  PORT: Joi.number().default(3000),
  NODE_ENV: Joi.string().valid('development', 'production', 'test').default('development'),
  JWT_SECRET: Joi.string().min(32).required(),
  DATA_API_KEY: Joi.string().min(32).required(),
  FRONTEND_URL: Joi.string().uri().required(),
  EMAIL_HOST: Joi.string(),
  EMAIL_PORT: Joi.number(),
  EMAIL_USER: Joi.string(),
  EMAIL_PASS: Joi.string(),
  EMAIL_FROM: Joi.string().email(),
  NEXTCLOUD_URL: Joi.string().uri(),
  OAUTH_CLIENT_ID: Joi.string(),
  OAUTH_CLIENT_SECRET: Joi.string(),
  OAUTH_REDIRECT_URI: Joi.string().uri()
}).unknown();

const { error, value: envVars } = envSchema.validate(process.env);

if (error) {
  console.error('❌ Konfigurationsfehler:', error.message);
  console.error('\nBitte überprüfen Sie Ihre .env Datei!');
  process.exit(1);
}

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const { login, blacklistToken } = require('./auth');
const apiRoutes = require('./routes/api');
const dataRoutes = require('./routes/data');
const consumptionReportRoutes = require('./routes/consumptionReports');
const { startMonthlyReportJob } = require('./jobs/monthlyReports');
const passwordResetRoutes = require('./routes/passwordReset');
const messageRoutes = require('./routes/messages');
const oauthRoutes = require('./routes/oauth');
const { loginLimiter, apiLimiter, passwordResetLimiter, dataLimiter } = require('./middleware/rateLimiter');
// Allow both the standalone frontend and the Nextcloud server (native app)
const allowedOrigins = [
  process.env.FRONTEND_URL || 'https://smartmeter.example.com',
  process.env.NEXTCLOUD_URL || 'https://cloud.example.com',
].filter(Boolean);

const corsOptions = {
  origin: (origin, callback) => {
    // Allow requests with no origin (server-to-server, curl, etc.)
    if (!origin || allowedOrigins.includes(origin)) {
      callback(null, true);
    } else {
      callback(new Error(`CORS: origin ${origin} not allowed`));
    }
  },
  credentials: true,
  optionsSuccessStatus: 200,
  methods: ['GET', 'POST', 'PUT', 'DELETE'],
  allowedHeaders: ['Content-Type', 'Authorization'],
};

const app = express();
const PORT = process.env.PORT || 3000;
const NODE_ENV = process.env.NODE_ENV || 'development';

// ============================================================================
// TRUST PROXY (wichtig für Rate Limiting hinter Nginx)
// ============================================================================
app.set('trust proxy', 1);

// ============================================================================
// MIDDLEWARE
// ============================================================================

// Security Headers
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      scriptSrc: ["'self'"],
      imgSrc: ["'self'", "data:", "https:"],
      connectSrc: ["'self'"],
      fontSrc: ["'self'"],
      objectSrc: ["'none'"],
      mediaSrc: ["'self'"],
      frameSrc: ["'none'"],
    },
  },
  hsts: {
    maxAge: 31536000,
    includeSubDomains: true,
    preload: true
  }
}));

app.use(cors(corsOptions));

// Body Parser
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Request Logging (nur in Development)
if (NODE_ENV === 'development') {
  app.use((req, res, next) => {
    console.log(`${new Date().toISOString()} - ${req.method} ${req.path}`);
    next();
  });
}

// HTTPS Enforcement - nur mit Proxy Header
if (NODE_ENV === 'production') {
  app.use((req, res, next) => {
    const proto = req.header('x-forwarded-proto');
    const host = req.header('host');
    
    // Skip für localhost
    if (host && (host.includes('localhost') || host.includes('127.0.0.1'))) {
      return next();
    }
    
    // Nur umleiten wenn Proxy-Header vorhanden UND nicht https
    if (proto && proto !== 'https') {
      return res.redirect(`https://${host}${req.url}`);
    }
    
    next();
  });
}

// ============================================================================
// ROUTES
// ============================================================================

// Health Check Endpoint
app.get('/health', (req, res) => {
  res.json({ 
    status: 'ok',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    environment: NODE_ENV,
    version: '1.0.0'
  });
});

// Ping Endpoint
app.get('/ping', (req, res) => {
  res.send('pong');
});

// Login Endpoint
app.post('/auth/login', loginLimiter, async (req, res) => {
  try {
    const { username, password } = req.body;
    
    // Validierung
    if (!username || !password) {
      return res.status(400).json({ 
        error: 'Fehlende Daten',
        message: 'Benutzername und Passwort sind erforderlich' 
      });
    }
    
    // Login durchführen
    const result = login(username, password);
    
    if (!result.success) {
      return res.status(401).json({ 
        error: 'Login fehlgeschlagen',
        message: result.message 
      });
    }
    
    // Erfolgreicher Login
    res.json({
      success: true,
      token: result.token,
      user: result.user
    });
  } catch (error) {
    console.error('Login-Fehler:', error);
    res.status(500).json({ 
      error: 'Serverfehler',
      message: 'Ein Fehler ist beim Login aufgetreten'
    });
  }
});

// Logout Endpoint
app.post('/auth/logout', (req, res) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];
  if (token) {
    blacklistToken(token);
  }
  res.json({
    success: true,
    message: 'Erfolgreich abgemeldet'
  });
});

app.use('/api', apiLimiter);

// API Routes (geschützt durch JWT)
app.use('/api', apiRoutes);
app.use('/api', consumptionReportRoutes);
app.use('/api', messageRoutes);

// Rate Limiters DANACH anwenden
app.use('/auth', passwordResetRoutes);
app.use('/auth', oauthRoutes);

// Data Routes (geschützt durch API-Key) - OHNE Rate Limiter hier
app.use('/data', dataRoutes);

// ============================================================================
// ERROR HANDLING
// ============================================================================

// 404 Handler - Route nicht gefunden
app.use((req, res) => {
  res.status(404).json({ 
    error: 'Nicht gefunden',
    message: `Route ${req.method} ${req.path} existiert nicht`,
    available_routes: {
      auth: [
        'POST /auth/login',
        'POST /auth/logout'
      ],
      api: [
        'GET /api/apartments',
        'GET /api/readings/:apartmentId',
        'GET /api/readings/:apartmentId/current',
        'GET /api/consumption/:apartmentId',
        'GET /api/users',
        'GET /api/me'
      ],
      data: [
        'POST /data/readings',
        'POST /data/readings/batch',
        'GET /data/status'
      ],
      system: [
        'GET /health',
        'GET /ping'
      ]
    }
  });
});

// Globaler Error Handler
app.use((err, req, res, next) => {
  console.error('Unbehandelter Fehler:', err);
  
  // Spezielle Error-Behandlung
  if (err.name === 'UnauthorizedError') {
    return res.status(401).json({ 
      error: 'Nicht autorisiert',
      message: 'Ungültiger oder abgelaufener Token'
    });
  }
  
  if (err.name === 'ValidationError') {
    return res.status(400).json({ 
      error: 'Validierungsfehler',
      message: err.message 
    });
  }
  
  // Stack Trace nur in Development zeigen
  const errorResponse = {
    error: 'Interner Serverfehler',
    message: 'Ein unerwarteter Fehler ist aufgetreten'
  };
  
  if (NODE_ENV === 'development') {
    errorResponse.details = err.message;
    errorResponse.stack = err.stack;
  }
  
  res.status(500).json(errorResponse);
});

// ============================================================================
// SERVER START
// ============================================================================

// Graceful Shutdown Handler
let server;

function gracefulShutdown(signal) {
  console.log(`\n${signal} empfangen. Fahre Server herunter...`);
  
  if (server) {
    server.close(() => {
      console.log('Server erfolgreich heruntergefahren');
      process.exit(0);
    });
    
    // Erzwinge Shutdown nach 10 Sekunden
    setTimeout(() => {
      console.error('Erzwungenes Herunterfahren nach Timeout');
      process.exit(1);
    }, 10000);
  } else {
    process.exit(0);
  }
}

// Signal Handler registrieren
process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));

// Unhandled Promise Rejections
process.on('unhandledRejection', (reason, promise) => {
  console.error('Unhandled Rejection at:', promise, 'reason:', reason);
  // In Production sollte der Server hier heruntergefahren werden
  if (NODE_ENV === 'production') {
    gracefulShutdown('UNHANDLED_REJECTION');
  }
});

// Uncaught Exceptions
process.on('uncaughtException', (error) => {
  console.error('Uncaught Exception:', error);
  // In Production sollte der Server hier heruntergefahren werden
  if (NODE_ENV === 'production') {
    gracefulShutdown('UNCAUGHT_EXCEPTION');
  }
});

// Server starten
server = app.listen(PORT, () => {
  console.log('');
  console.log('='.repeat(70));
  console.log('  Smart Meter Backend Server');
  console.log('='.repeat(70));
  console.log('');
  console.log(`  Status:        ${NODE_ENV === 'production' ? '🟢 PRODUCTION' : '🟡 DEVELOPMENT'}`);
  console.log(`  Port:          ${PORT}`);
  console.log(`  URL:           http://localhost:${PORT}`);
  console.log(`  Umgebung:      ${NODE_ENV}`);
  console.log(`  Startzeit:     ${new Date().toLocaleString('de-DE')}`);
  console.log('');
  console.log('─'.repeat(70));
  console.log('  Verfügbare Endpunkte:');
  console.log('─'.repeat(70));
  console.log('');
  console.log('  System:');
  console.log('    GET    /health                          - Health Check');
  console.log('    GET    /ping                            - Ping');
  console.log('');
  console.log('  Authentifizierung:');
  console.log('    POST   /auth/login                      - Login');
  console.log('    POST   /auth/logout                     - Logout');
  console.log('');
  console.log('  API (JWT-geschützt):');
  console.log('    GET    /api/apartments                  - Wohnungen abrufen');
  console.log('    GET    /api/apartments/:id              - Wohnung abrufen');
  console.log('    GET    /api/readings/:apartmentId       - Zählerstände');
  console.log('    GET    /api/readings/:id/current        - Aktuelle Werte');
  console.log('    GET    /api/consumption/:id             - Tagesverbrauch');
  console.log('    GET    /api/consumption/:id/monthly     - Monatsverbrauch');
  console.log('    GET    /api/users                       - Benutzer (Admin)');
  console.log('    GET    /api/me                          - Eigener Account');
  console.log('    GET    /api/statistics                  - Statistiken');
  console.log('');
  console.log('  Daten (API-Key-geschützt):');
  console.log('    POST   /data/readings                   - Messwert senden');
  console.log('    POST   /data/readings/batch             - Batch-Upload');
  console.log('    GET    /data/status                     - Status');
  console.log('');
  console.log('='.repeat(70));
  console.log('');
  
  // Sicherheitshinweise in Production
  if (NODE_ENV === 'production') {
    console.log('  ⚠️  SICHERHEITSHINWEISE:');
    console.log('');
    if (process.env.JWT_SECRET === 'your-secret-key-change-in-production') {
      console.log('  ❌ JWT_SECRET noch nicht geändert! Bitte setzen Sie einen sicheren Wert.');
    }
    if (process.env.DATA_API_KEY === 'your-secure-api-key-here') {
      console.log('  ❌ DATA_API_KEY noch nicht geändert! Bitte setzen Sie einen sicheren Wert.');
    }
    if (!process.env.FRONTEND_URL) {
      console.log('  ⚠️  FRONTEND_URL nicht gesetzt. CORS erlaubt alle Origins.');
    }
    startMonthlyReportJob();
    console.log('');
    console.log('='.repeat(70));
    console.log('');
  }
  
  // Entwicklungshinweise
  if (NODE_ENV === 'development') {
    console.log('  💡 Entwicklungsmodus aktiv:');
    console.log('     - Detailliertes Logging aktiviert');
    console.log('     - Rate Limiting für localhost deaktiviert');
    console.log('     - Error Stack Traces sichtbar');
    console.log('     - Test-Endpoints verfügbar');
    console.log('');
    console.log('='.repeat(70));
    console.log('');
  }
});

// Server-Fehlerbehandlung
server.on('error', (error) => {
  if (error.code === 'EADDRINUSE') {
    console.error(`\n❌ Port ${PORT} ist bereits belegt. Bitte verwenden Sie einen anderen Port.`);
    console.error('   Sie können den Port in der .env Datei ändern.\n');
  } else {
    console.error('\n❌ Server-Fehler:', error.message, '\n');
  }
  process.exit(1);
});

module.exports = app;