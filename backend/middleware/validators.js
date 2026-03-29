const { body, param, validationResult } = require('express-validator');
const validator = require('validator');

const validate = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ 
      error: 'Validierungsfehler',
      details: errors.array() 
    });
  }
  next();
};

const loginValidator = [
  body('username')
    .trim()
    .isLength({ min: 3, max: 50 })
    .withMessage('Username muss 3-50 Zeichen lang sein')
    .matches(/^[a-zA-Z0-9_-]+$/)
    .withMessage('Username enthält ungültige Zeichen'),
  body('password')
    .isLength({ min: 6 })
    .withMessage('Passwort muss mindestens 6 Zeichen lang sein'),
  validate
];

const emailValidator = [
  body('email')
    .trim()
    .isEmail()
    .withMessage('Ungültige E-Mail-Adresse')
    .normalizeEmail(),
  validate
];

const meterReadingValidator = [
  body('meterType')
    .isIn(['heat', 'water_cold', 'water_hot'])
    .withMessage('Ungültiger Zählertyp'),
  body('value')
    .isFloat({ min: 0 })
    .withMessage('Wert muss eine positive Zahl sein'),
  body('apartmentId')
    .isInt({ min: 1 })
    .withMessage('Ungültige Wohnungs-ID'),
  validate
];

const userIdValidator = [
  param('userId')
    .isInt({ min: 1 })
    .withMessage('Ungültige Benutzer-ID'),
  validate
];

module.exports = {
  loginValidator,
  emailValidator,
  meterReadingValidator,
  userIdValidator,
  validate
};