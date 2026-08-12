const nodemailer = require('nodemailer');
const fetch = require('node-fetch');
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

// ── Allowlist (Testphase) ────────────────────────────────────────────────────
// Wenn EMAIL_REPORT_ALLOWED_USERS gesetzt ist, dürfen nur die dort genannten
// nextcloud_usernames Verbrauchsberichte empfangen — unabhängig vom Opt-in-Flag.
// Leer/nicht gesetzt = keine Einschränkung (Live-Betrieb).
function getAllowedReportUsers() {
  const raw = process.env.EMAIL_REPORT_ALLOWED_USERS;
  if (!raw || !raw.trim()) return null;
  return new Set(raw.split(',').map(s => s.trim()).filter(Boolean));
}

function isUserAllowedToReceiveReports(user) {
  const allowed = getAllowedReportUsers();
  if (!allowed) return true;
  return user.nextcloud_username && allowed.has(user.nextcloud_username);
}

// ── Nextcloud E-Mail-Lookup ──────────────────────────────────────────────────

function isPlaceholderEmail(email) {
  if (!email || email.trim() === '') return true;
  return email.endsWith('@example.com');
}

async function getNextcloudUser(ncUsername) {
  const ncUrl   = process.env.NEXTCLOUD_URL;
  const ncUser  = process.env.NEXTCLOUD_ADMIN_USER;
  const ncPass  = process.env.NEXTCLOUD_ADMIN_PASS;
  if (!ncUrl || !ncUser || !ncPass || !ncUsername) return null;

  try {
    const url = `${ncUrl}/ocs/v1.php/cloud/users/${encodeURIComponent(ncUsername)}?format=json`;
    const res = await fetch(url, {
      headers: {
        'Authorization': 'Basic ' + Buffer.from(`${ncUser}:${ncPass}`).toString('base64'),
        'OCS-APIRequest': 'true',
      },
      timeout: 5000,
    });
    if (!res.ok) return null;
    const data = await res.json();
    return data?.ocs?.data || null;
  } catch (err) {
    console.error(`NC-Lookup für ${ncUsername} fehlgeschlagen:`, err.message);
    return null;
  }
}

async function getNextcloudEmail(ncUsername) {
  return (await getNextcloudUser(ncUsername))?.email || null;
}

async function getNextcloudDisplayName(ncUsername) {
  const dn = (await getNextcloudUser(ncUsername))?.displayname;
  return (dn && dn.trim()) ? dn.trim() : null;
}

async function getEffectiveEmail(user) {
  // Die in Nextcloud hinterlegte E-Mail-Adresse ist maßgeblich.
  if (user.nextcloud_username) {
    const ncEmail = await getNextcloudEmail(user.nextcloud_username);
    if (ncEmail) {
      console.log(`NC-E-Mail für ${user.username}: ${ncEmail}`);
      return ncEmail;
    }
    console.warn(`Keine NC-E-Mail für ${user.username} (${user.nextcloud_username}) – fällt auf DB-Adresse zurück`);
  }
  // Fallback: lokale DB-Adresse, sofern kein Platzhalter.
  if (!isPlaceholderEmail(user.email)) return user.email;
  return null;
}

// ── Hilfsfunktionen ──────────────────────────────────────────────────────────

const CT_DELTA_T = 58.15;
const APP_SETTINGS_URL = process.env.APP_SETTINGS_URL
  || 'https://cloud.example.com/apps/smartmeter_dashboard/#/settings';

const DEGREE_DAYS = {
  '01': 170, '02': 150, '03': 130, '04': 80,
  '05': 40,  '06': 40,  '07': 40,  '08': 40,
  '09': 30,  '10': 80,  '11': 120, '12': 160,
};
const GT_TOTAL = 1080;

function daysInMonth(monthStr) {
  const [year, month] = monthStr.split('-').map(Number);
  return new Date(year, month, 0).getDate();
}

function dinHeatRef(monthStr, floorAreaM2) {
  if (!floorAreaM2) return null;
  const mm = monthStr.slice(5, 7);
  return 80 * floorAreaM2 * (DEGREE_DAYS[mm] ?? 0) / GT_TOTAL;
}

function dinWaterHotRef(monthStr, floorAreaM2) {
  if (!floorAreaM2) return null;
  const annualKwh = floorAreaM2 <= 80 ? 1110 : 1221;
  return annualKwh * daysInMonth(monthStr) / 365;
}

function pctChange(current, reference, hasReferenceData = true) {
  if (!hasReferenceData || reference == null) return null;
  if (reference === 0 && current === 0) return { pct: 0, diff: 0, noPercent: false };
  if (reference === 0 && current !== 0) return { pct: null, diff: current, noPercent: true };
  return { pct: (current - reference) / reference * 100, diff: current - reference, noPercent: false };
}

function fmtPct(pct) {
  if (pct === null) return '';
  return `${Math.abs(pct).toFixed(0)} % ${pct <= 0 ? 'weniger' : 'mehr'}`;
}

function deDec(n, digits)  { return n.toFixed(digits).replace('.', ','); }
function fmtHeat(kwh)      { return `${deDec(kwh, 1)} kWh`; }
function fmtWater(m3)      { return `${deDec(m3, 3)} m³`; }
function fmtWaterKwh(m3)   { return `${deDec(m3 * CT_DELTA_T, 1)} kWh`; }

// ── HTML-Template ────────────────────────────────────────────────────────────

function buildHtml(user, apartment, report, effectiveEmail, displayName) {
  const { currentMonth, previousMonth, previousYear } = report;
  const floorArea = apartment.floor_area_m2 ?? null;

  const heatYoY     = previousYear  ? pctChange(currentMonth.heat,     previousYear.heat,     previousYear.hasHeat)      : null;
  const waterHotYoY = previousYear  ? pctChange(currentMonth.waterHot, previousYear.waterHot,  previousYear.hasWaterHot)  : null;
  const heatMoM     = previousMonth ? pctChange(currentMonth.heat,     previousMonth.heat,     previousMonth.hasHeat)     : null;
  const waterHotMoM = previousMonth ? pctChange(currentMonth.waterHot, previousMonth.waterHot, previousMonth.hasWaterHot) : null;

  const dinHeat     = dinHeatRef(currentMonth.monthStr, floorArea);
  const dinWaterHot = dinWaterHotRef(currentMonth.monthStr, floorArea);

  const [curYear, curMon] = currentMonth.monthStr.split('-').map(Number);
  const nextMonthName = new Date(curYear, curMon + 1, 1)
    .toLocaleDateString('de-DE', { month: 'long' });

  // Vorjahresmonat-Label – auch wenn (noch) keine Werte vorliegen.
  const prevYearLabel = new Date(curYear - 1, curMon - 1)
    .toLocaleDateString('de-DE', { month: 'long', year: 'numeric' });
  const NO_DATA = 'keine Messwerte';

  const NAV   = '#0d1b35';
  const GREEN = '#3dd68c';
  const GRAY  = '#8fa3b8';
  const WHITE = '#ffffff';

  function pctBadge(comp, labelSuffix) {
    if (!comp) return '';
    if (comp.noPercent) {
      return `<span style="color:#ff6b6b;font-size:14px;font-weight:600;">&nbsp;neu ggü. ${labelSuffix}</span>`;
    }
    const color = comp.pct <= 0 ? GREEN : '#ff6b6b';
    return `<span style="color:${color};font-size:14px;font-weight:600;">&nbsp;= ${fmtPct(comp.pct)} als im ${labelSuffix}</span>`;
  }

  function sectionBlock(title, rows, avgText) {
    const rowsHtml = rows.map((r, i) => {
      const isMain = i === 0;
      const valueColor  = r.na ? GRAY : WHITE;
      const valueWeight = r.na ? '400' : '700';
      return `
        <tr>
          <td style="padding:${isMain ? '20px 28px 6px' : '14px 28px 6px'};">
            <div style="font-size:12px;color:${GRAY};margin-bottom:4px;">${r.label}</div>
            <div style="font-size:${isMain ? '22px' : '16px'};font-weight:${valueWeight};color:${valueColor};">
              ${r.value}
              ${r.sub ? `<span style="font-size:${isMain ? '14px' : '12px'};font-weight:400;color:${GRAY};">&nbsp;&nbsp;${r.sub}</span>` : ''}
              ${r.badge || ''}
            </div>
          </td>
        </tr>`;
    }).join('');

    const avgRow = avgText
      ? `<tr><td style="padding:16px 28px 24px;"><div style="font-size:13px;color:${GRAY};line-height:1.5;">${avgText}</div></td></tr>`
      : `<tr><td style="padding-bottom:24px;"></td></tr>`;

    return `
      <table width="100%" cellpadding="0" cellspacing="0"
             style="background:${NAV};border-radius:6px;margin-bottom:16px;">
        <tr>
          <td style="padding:22px 28px 4px;">
            <div style="font-size:20px;font-weight:700;color:${GREEN};">${title}</div>
          </td>
        </tr>
        ${rowsHtml}
        ${avgRow}
      </table>`;
  }

  const heatRows = [
    {
      label: currentMonth.monthName,
      value: fmtHeat(currentMonth.heat),
      badge: pctBadge(heatYoY, prevYearLabel),
    },
  ];
  if (previousMonth) {
    heatRows.push({
      label: previousMonth.monthName,
      value: fmtHeat(previousMonth.heat),
      badge: pctBadge(heatMoM, 'Vormonat'),
    });
  }
  heatRows.push(previousYear
    ? { label: prevYearLabel, value: fmtHeat(previousYear.heat) }
    : { label: prevYearLabel, value: NO_DATA, na: true });
  const heatAvg = dinHeat
    ? `In vergleichbaren Wohnungen liegt der durchschnittliche monatliche Verbrauch bei <strong style="color:${WHITE};">${fmtHeat(dinHeat)}</strong>.`
    : null;

  const waterRows = [
    {
      label: currentMonth.monthName,
      value: fmtWater(currentMonth.waterHot),
      sub: `(${fmtWaterKwh(currentMonth.waterHot)})`,
      badge: pctBadge(waterHotYoY, prevYearLabel),
    },
  ];
  if (previousMonth) {
    waterRows.push({
      label: previousMonth.monthName,
      value: fmtWater(previousMonth.waterHot),
      sub: `(${fmtWaterKwh(previousMonth.waterHot)})`,
      badge: pctBadge(waterHotMoM, 'Vormonat'),
    });
  }
  waterRows.push(previousYear
    ? {
        label: prevYearLabel,
        value: fmtWater(previousYear.waterHot),
        sub: `(${fmtWaterKwh(previousYear.waterHot)})`,
      }
    : { label: prevYearLabel, value: NO_DATA, na: true });
  const waterAvg = dinWaterHot
    ? `In vergleichbaren Wohnungen liegt der durchschnittliche monatliche Verbrauch bei <strong style="color:${WHITE};">${fmtWater(dinWaterHot / CT_DELTA_T)}&nbsp;&nbsp;(${fmtHeat(dinWaterHot)})</strong>.`
    : null;

  const coldRows = [
    { label: currentMonth.monthName, value: fmtWater(currentMonth.waterCold) },
  ];
  if (previousMonth) {
    coldRows.push({ label: previousMonth.monthName, value: fmtWater(previousMonth.waterCold) });
  }
  coldRows.push(previousYear
    ? { label: prevYearLabel, value: fmtWater(previousYear.waterCold) }
    : { label: prevYearLabel, value: NO_DATA, na: true });

  return `<!DOCTYPE html>
<html lang="de">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#f4f6f9;font-family:Arial,Helvetica,sans-serif;color:#1a2e4a;">
<table width="100%" cellpadding="0" cellspacing="0" style="background:#f4f6f9;">
  <tr>
    <td align="center" style="padding:32px 16px;">
      <table width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;">

        <tr>
          <td style="padding:0 0 24px 0;">
            <p style="margin:0 0 14px;font-size:15px;line-height:1.6;">
              Guten Tag ${displayName || user.name || user.username},
            </p>
            <p style="margin:0 0 14px;font-size:15px;line-height:1.6;">
              wir machen Ihre Verbräuche transparent! Heute erhalten Sie Ihre Verbrauchsinformation
              für die Wohnung <strong>${apartment.name}</strong> für den Monat <strong>${currentMonth.monthName}</strong>.
            </p>
            <p style="margin:0;font-size:15px;line-height:1.6;">
              Hier sehen Sie Ihre individuellen Verbräuche auf einen Blick.
            </p>
          </td>
        </tr>

        <tr>
          <td style="padding:0 0 24px 0;">
            <table width="100%" cellpadding="0" cellspacing="0"
                   style="background:#eef1f6;border-radius:6px;">
              <tr>
                <td style="padding:20px 24px;">
                  <div style="font-size:18px;font-weight:700;color:#1a2e4a;margin-bottom:14px;">
                    Ihre aktuellen Verbräuche in Zahlen
                  </div>
                  <div style="font-size:13px;color:#5a7080;line-height:1.8;">
                    <strong>Liegenschaft:</strong>&nbsp;${apartment.name}<br>
                    ${floorArea ? `<strong>Wohnfläche:</strong>&nbsp;${floorArea}&nbsp;m²<br>` : ''}
                    <strong>Berichtsmonat:</strong>&nbsp;${currentMonth.monthName}
                  </div>
                </td>
              </tr>
            </table>
          </td>
        </tr>

        <tr>
          <td>
            ${sectionBlock('Heizung', heatRows, heatAvg)}
            ${sectionBlock('Warmwasser', waterRows, waterAvg)}
            ${sectionBlock('Kaltwasser', coldRows, null)}
          </td>
        </tr>

        <tr>
          <td style="padding:24px 0 8px;">
            <p style="margin:0 0 10px;font-size:13px;line-height:1.6;">
              Hierbei handelt es sich um eine Verbrauchsindikation. Die tatsächlichen Verbräuche
              auf Ihrer jährlichen Verbrauchsabrechnung können von den dargestellten Werten abweichen.
            </p>
            <p style="margin:0 0 16px;font-size:11px;line-height:1.5;color:#8a9bb0;">
              Warmwassermengen in m³ werden informativ in kWh umgerechnet
              (1,163&nbsp;kWh/K·m³ × 50&nbsp;K = 58,15&nbsp;kWh/m³).
              Durchschnittswerte basieren auf DIN 4108-6 / DIN 94680.
            </p>
            <p style="margin:0;font-size:14px;font-weight:600;">
              Ihre nächste Verbrauchsinformation erhalten Sie im ${nextMonthName}.
            </p>
          </td>
        </tr>

        <tr>
          <td style="padding:20px 0 0;border-top:1px solid #d0dae6;">
            <p style="margin:0 0 8px;font-size:11px;color:#8a9bb0;line-height:1.5;">
              Diese E-Mail wurde automatisch generiert. Sie möchten keine
              Verbrauchsberichte mehr erhalten?
              <a href="${APP_SETTINGS_URL}" style="color:#1a2e4a;text-decoration:underline;">E-Mail-Empfang in den Einstellungen verwalten</a>.
            </p>
          </td>
        </tr>

      </table>
    </td>
  </tr>
</table>
</body>
</html>`;
}

function buildPlain(user, apartment, report, displayName) {
  const { currentMonth, previousMonth, previousYear } = report;
  const heatYoY     = previousYear  ? pctChange(currentMonth.heat,     previousYear.heat,     previousYear.hasHeat)      : null;
  const heatMoM     = previousMonth ? pctChange(currentMonth.heat,     previousMonth.heat,     previousMonth.hasHeat)     : null;
  const waterHotMoM = previousMonth ? pctChange(currentMonth.waterHot, previousMonth.waterHot, previousMonth.hasWaterHot) : null;

  function pctSuffix(comp, labelSuffix) {
    if (!comp) return '';
    if (comp.noPercent) return `  (neu ggü. ${labelSuffix})`;
    return `  (${fmtPct(comp.pct)} als im ${labelSuffix})`;
  }

  const [curYear, curMon] = currentMonth.monthStr.split('-').map(Number);
  const prevYearLabel = new Date(curYear - 1, curMon - 1)
    .toLocaleDateString('de-DE', { month: 'long', year: 'numeric' });
  const NO_DATA = 'keine Messwerte';

  let text = `Verbrauchsinformation ${currentMonth.monthName} – ${apartment.name}\n\n`;
  text += `Guten Tag ${displayName || user.name || user.username},\n\n`;
  text += `Heizung: ${fmtHeat(currentMonth.heat)}${pctSuffix(heatYoY, 'Vorjahr')}\n`;
  if (previousMonth) text += `  Vormonat: ${fmtHeat(previousMonth.heat)}${pctSuffix(heatMoM, 'Vormonat')}\n`;
  text += `  ${prevYearLabel}: ${previousYear ? fmtHeat(previousYear.heat) : NO_DATA}\n`;
  text += `\nWarmwasser: ${fmtWater(currentMonth.waterHot)}  (${fmtWaterKwh(currentMonth.waterHot)})\n`;
  if (previousMonth) text += `  Vormonat: ${fmtWater(previousMonth.waterHot)}${pctSuffix(waterHotMoM, 'Vormonat')}\n`;
  text += `  ${prevYearLabel}: ${previousYear ? `${fmtWater(previousYear.waterHot)}  (${fmtWaterKwh(previousYear.waterHot)})` : NO_DATA}\n`;
  text += `\nKaltwasser: ${fmtWater(currentMonth.waterCold)}\n`;
  if (previousMonth) text += `  Vormonat: ${fmtWater(previousMonth.waterCold)}\n`;
  text += `  ${prevYearLabel}: ${previousYear ? fmtWater(previousYear.waterCold) : NO_DATA}\n`;
  text += `\n---\nE-Mail-Empfang verwalten: ${APP_SETTINGS_URL}\n`;
  return text;
}

// ── Haupt-Exportfunktionen ───────────────────────────────────────────────────

async function sendConsumptionReport(user, apartment, report) {
  const effectiveEmail = await getEffectiveEmail(user);
  // Anrede mit dem in Nextcloud hinterlegten Anzeigenamen, Fallback auf DB-Namen.
  const displayName = (user.nextcloud_username
    ? await getNextcloudDisplayName(user.nextcloud_username)
    : null) || user.name || user.username;

  const htmlContent  = buildHtml(user, apartment, report, effectiveEmail, displayName);
  const plainContent = buildPlain(user, apartment, report, displayName);
  const subject = `Verbrauchsinformation ${report.currentMonth.monthName} – ${apartment.name}`;

  try {
    dbFunctions.insertMessage.run(user.id, apartment.id, subject, 'consumption_report', plainContent, htmlContent);
  } catch (err) {
    console.error('Fehler beim Speichern der Nachricht:', err);
  }

  if (!user.receive_consumption_reports || !effectiveEmail) {
    console.log(`Kein E-Mail-Versand für ${user.username} (kein Empfänger oder deaktiviert)`);
    return { success: true, emailSkipped: true };
  }

  if (!isUserAllowedToReceiveReports(user)) {
    console.log(`Kein E-Mail-Versand für ${user.username} — Allowlist EMAIL_REPORT_ALLOWED_USERS aktiv`);
    return { success: true, emailSkipped: true, reason: 'allowlist' };
  }

  try {
    await transporter.sendMail({
      from: `"Smartmeter Musterhaus" <${process.env.SMTP_USER}>`,
      to: effectiveEmail,
      subject,
      text: plainContent,
      html: htmlContent,
    });
    console.log(`Verbrauchsbericht gesendet an ${effectiveEmail} (${user.username})`);
    return { success: true };
  } catch (err) {
    console.error('Fehler beim E-Mail-Versand:', err);
    return { success: false, error: err.message };
  }
}

async function sendTestEmail(to) {
  try {
    await transporter.sendMail({
      from: `"Smartmeter Musterhaus" <${process.env.SMTP_USER}>`,
      to,
      subject: 'Test-E-Mail – Smartmeter System',
      html: '<h2 style="font-family:Arial,sans-serif;color:#1a2e4a;">Test erfolgreich!</h2><p style="font-family:Arial,sans-serif;">Die E-Mail-Konfiguration funktioniert korrekt.</p>',
    });
    return { success: true };
  } catch (err) {
    console.error('Test-E-Mail Fehler:', err);
    return { success: false, error: err.message };
  }
}

module.exports = { sendConsumptionReport, sendTestEmail, getEffectiveEmail, isUserAllowedToReceiveReports };
