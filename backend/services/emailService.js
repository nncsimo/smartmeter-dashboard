const nodemailer = require('nodemailer');
const { dbFunctions } = require('../database');

const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: parseInt(process.env.SMTP_PORT),
  secure: process.env.SMTP_PORT === '465',
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASSWORD
  }
});

async function sendConsumptionReport(user, apartment, reportData) {
  const { currentMonth, previousMonth, previousYear } = reportData;
  
  // Prozentuale Veränderungen berechnen
  const changeFromPreviousMonth = previousMonth.heat 
    ? ((currentMonth.heat - previousMonth.heat) / previousMonth.heat * 100).toFixed(1)
    : null;
  
  const changeFromPreviousYear = previousYear.heat
    ? ((currentMonth.heat - previousYear.heat) / previousYear.heat * 100).toFixed(1)
    : null;

  const htmlContent = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <style>
    body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
    .container { max-width: 600px; margin: 0 auto; padding: 20px; }
    .header { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 30px; text-align: center; border-radius: 10px 10px 0 0; }
    .content { background: #f9f9f9; padding: 30px; border-radius: 0 0 10px 10px; }
    .metric { background: white; padding: 20px; margin: 15px 0; border-radius: 8px; border-left: 4px solid #667eea; }
    .metric-title { font-size: 14px; color: #666; margin-bottom: 5px; }
    .metric-value { font-size: 28px; font-weight: bold; color: #1a202c; }
    .comparison { display: flex; justify-content: space-between; margin-top: 20px; }
    .comparison-item { flex: 1; text-align: center; padding: 15px; background: white; margin: 0 5px; border-radius: 8px; }
    .positive { color: #48bb78; }
    .negative { color: #f56565; }
    .footer { text-align: center; margin-top: 30px; font-size: 12px; color: #666; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>Monatliche Verbrauchsinformation</h1>
      <p>${apartment.name} - ${currentMonth.monthName}</p>
    </div>
    
    <div class="content">
      <p>Sehr geehrte/r ${user.name},</p>
      <p>hier ist Ihre Verbrauchsinformation für ${currentMonth.monthName}:</p>
      
      <div class="metric">
        <div class="metric-title">Wärmeverbrauch ${currentMonth.monthName}</div>
        <div class="metric-value">${currentMonth.heat.toFixed(2)} kWh</div>
      </div>

      <div class="metric">
        <div class="metric-title">Kaltwasserverbrauch ${currentMonth.monthName}</div>
        <div class="metric-value">${currentMonth.waterCold.toFixed(2)} m³</div>
      </div>

      <div class="metric">
        <div class="metric-title">Warmwasserverbrauch ${currentMonth.monthName}</div>
        <div class="metric-value">${currentMonth.waterHot.toFixed(2)} m³</div>
      </div>

      ${changeFromPreviousMonth !== null || changeFromPreviousYear !== null ? `
      <h3 style="margin-top: 30px;">Vergleich Wärmeverbrauch</h3>
      <div class="comparison">
        ${changeFromPreviousMonth !== null ? `
        <div class="comparison-item">
          <div style="font-size: 12px; color: #666;">Vormonat</div>
          <div style="font-size: 24px; font-weight: bold;" class="${parseFloat(changeFromPreviousMonth) > 0 ? 'negative' : 'positive'}">
            ${changeFromPreviousMonth > 0 ? '+' : ''}${changeFromPreviousMonth}%
          </div>
          <div style="font-size: 14px; color: #666; margin-top: 5px;">
            ${previousMonth.heat.toFixed(2)} kWh
          </div>
        </div>
        ` : ''}
        
        ${changeFromPreviousYear !== null ? `
        <div class="comparison-item">
          <div style="font-size: 12px; color: #666;">Vorjahr (gleicher Monat)</div>
          <div style="font-size: 24px; font-weight: bold;" class="${parseFloat(changeFromPreviousYear) > 0 ? 'negative' : 'positive'}">
            ${changeFromPreviousYear > 0 ? '+' : ''}${changeFromPreviousYear}%
          </div>
          <div style="font-size: 14px; color: #666; margin-top: 5px;">
            ${previousYear.heat.toFixed(2)} kWh
          </div>
        </div>
        ` : ''}
      </div>
      ` : ''}

      <div class="footer">
        <p>Diese E-Mail wurde automatisch generiert.</p>
        <p>Sie können diese Berichte in Ihren Einstellungen deaktivieren.</p>
        <p>Musterhaus Verwaltung</p>
      </div>
    </div>
  </div>
</body>
</html>
  `;

  // Einfacher Text-Content für die Datenbank
  const plainContent = `
Verbrauchsinformation ${currentMonth.monthName}

Wärmeverbrauch: ${currentMonth.heat.toFixed(2)} kWh
Kaltwasserverbrauch: ${currentMonth.waterCold.toFixed(2)} m³
Warmwasserverbrauch: ${currentMonth.waterHot.toFixed(2)} m³

${previousMonth ? `Vergleich mit Vormonat (${previousMonth.monthName}):
Wärme: ${changeFromPreviousMonth > 0 ? '+' : ''}${changeFromPreviousMonth}% (${previousMonth.heat.toFixed(2)} kWh)` : ''}

${previousYear ? `Vergleich mit Vorjahr (${previousYear.monthName}):
Wärme: ${changeFromPreviousYear > 0 ? '+' : ''}${changeFromPreviousYear}% (${previousYear.heat.toFixed(2)} kWh)` : ''}
  `.trim();

  const subject = `Verbrauchsinformation ${currentMonth.monthName} - ${apartment.name}`;

  // Speichere Nachricht in der Datenbank
  try {
    dbFunctions.insertMessage.run(
      user.id,
      apartment.id,
      subject,
      'consumption_report',
      plainContent,
      htmlContent
    );
    console.log(`Verbrauchsbericht in Postfach gespeichert für User ${user.id}`);
  } catch (error) {
    console.error('Fehler beim Speichern der Nachricht:', error);
  }

  // Sende E-Mail (nur wenn aktiviert)
  if (user.receive_consumption_reports) {
    const mailOptions = {
      from: `"Smart Meter System" <${process.env.SMTP_USER}>`,
      to: user.email,
      subject: subject,
      html: htmlContent
    };

    try {
      await transporter.sendMail(mailOptions);
      console.log(`Verbrauchsbericht gesendet an ${user.email}`);
      return { success: true };
    } catch (error) {
      console.error('Fehler beim E-Mail-Versand:', error);
      return { success: false, error: error.message };
    }
  }

  return { success: true, emailSkipped: true };
}

// Test-Funktion
async function sendTestEmail(to) {
  const mailOptions = {
    from: `"Smart Meter System" <${process.env.SMTP_USER}>`,
    to: to,
    subject: 'Test E-Mail - Smart Meter System',
    html: '<h1>Test erfolgreich!</h1><p>Die E-Mail-Konfiguration funktioniert.</p>'
  };

  try {
    await transporter.sendMail(mailOptions);
    return { success: true };
  } catch (error) {
    console.error('Test-E-Mail Fehler:', error);
    return { success: false, error: error.message };
  }
}

module.exports = {
  sendConsumptionReport,
  sendTestEmail
};