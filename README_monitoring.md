# 🌊 Wasserzähler Monitoring

## Verfügbare Monitoring-Tools

### 1. Status-Übersicht (einmalig)
Zeigt den aktuellen Status aller Wasserzähler:
```bash
/opt/smartmeter/monitor_water_meters.sh
```

**Zeigt:**
- wmbusmeters Service-Status
- Collector Service-Status & nächster Lauf
- Alle Wasserzähler mit letztem Wert und Alter

---

### 2. Live Telegram-Monitor (kontinuierlich)
Zeigt **sofort** wenn ein neues Telegram ankommt:
```bash
/opt/smartmeter/watch_telegrams.sh
```

**Zeigt:**
- Aktuellen Status aller Zähler
- Live-Benachrichtigung bei jedem neuen Telegram
- Timestamp, Zähler-ID und neuer Wert

**Hinweis:** Benötigt `inotify-tools`. Installation falls nötig:
```bash
sudo apt install inotify-tools
```

---

### 3. wmbusmeters System-Logs (kontinuierlich)
Zeigt die internen wmbusmeters-Logs:
```bash
sudo journalctl -u wmbusmeters -f
```

**Zeigt:**
- Empfangene Telegramme mit RSSI (Signalstärke)
- Telegram-Details (DLL, Verschlüsselung, etc.)
- Fehler beim Empfang

**Filter für bestimmten Zähler:**
```bash
sudo journalctl -u wmbusmeters -f | grep "10000001"
```

---

### 4. Collector-Logs (kontinuierlich)
Zeigt die Collector-Aktivitäten:
```bash
sudo journalctl -u smartmeter-collector -f
```

**Zeigt:**
- Wann der Collector läuft (Intervall: `interval_minutes` in `config.json`)
- Welche Werte ausgelesen werden
- Ob Werte neu/aktualisiert/unverändert sind
- API-Upload-Status

---

## Typische Monitoring-Szenarien

### Scenario 1: Prüfen ob System läuft
```bash
/opt/smartmeter/monitor_water_meters.sh
```

### Scenario 2: Warten auf nächstes Telegram
```bash
# Terminal 1: Live-Monitor für Dateien
/opt/smartmeter/watch_telegrams.sh

# Terminal 2 (parallel): wmbusmeters-Logs
sudo journalctl -u wmbusmeters -f
```

### Scenario 3: Debugging bei fehlenden Werten
```bash
# 1. Prüfe wmbusmeters-Logs auf Empfangsprobleme
sudo journalctl -u wmbusmeters -n 100

# 2. Prüfe RSSI-Werte (Signalstärke)
sudo journalctl -u wmbusmeters -n 100 | grep "RSSI"
# Gut: RSSI > -90
# Schlecht: RSSI < -100

# 3. Prüfe ob Dateien beschrieben werden
ls -lh /var/log/wmbusmeters/meter_readings/
stat /var/log/wmbusmeters/meter_readings/10000001
```

### Scenario 4: Prüfen ob Collector Werte sendet
```bash
sudo journalctl -u smartmeter-collector -n 50 | grep "Erfolgreich"
```

---

## Wasserzähler-Sendeintervalle

Die Maddalena evo868 Wasserzähler senden ihre Telegramme **nicht** regelmäßig, sondern:
- Typisch: Alle **2-5 Stunden**
- Zufällige Zeiten (nicht vorhersagbar)
- Unabhängig voneinander

Das bedeutet:
- ✅ wmbusmeters läuft **permanent** und empfängt jedes Telegram sofort
- ✅ Collector liest im eingestellten Intervall die aktuellsten Werte
- ⚠️ Zwischen Telegrammen können mehrere Stunden liegen

---

## Troubleshooting

### Problem: Keine neuen Telegramme seit Stunden
**Lösung:** Normal! Wasserzähler senden sporadisch. Warten Sie bis zu 5 Stunden.

### Problem: wmbusmeters Service läuft nicht
```bash
sudo systemctl status wmbusmeters
sudo systemctl start wmbusmeters
```

### Problem: Collector zeigt alte Werte
```bash
# Prüfe ob Meter-Dateien aktuell sind
/opt/smartmeter/monitor_water_meters.sh

# Wenn Dateien alt sind: Warte auf nächstes Telegram
# Wenn Dateien aktuell sind: Collector-Logs prüfen
sudo journalctl -u smartmeter-collector -n 50
```

### Problem: RSSI zu niedrig (schlechter Empfang)
```bash
# Prüfe Signalstärke
sudo journalctl -u wmbusmeters | grep RSSI | tail -20

# Wenn RSSI < -100: Dongle näher an Zählern platzieren
# Wenn RSSI > -90: Empfang ist gut
```

---

## Service-Befehle

```bash
# Status anzeigen
sudo systemctl status wmbusmeters
sudo systemctl status smartmeter-collector

# Neu starten
sudo systemctl restart wmbusmeters
sudo systemctl restart smartmeter-collector

# Logs ansehen
sudo journalctl -u wmbusmeters -n 100
sudo journalctl -u smartmeter-collector -n 100
```

---

## Konfiguration

- **wmbusmeters Config:** `/etc/wmbusmeters.conf` + `/etc/wmbusmeters.d/`
- **Collector Config:** `/opt/smartmeter/config.json`
- **Collector Interval:** `interval_minutes` in `config.json`, danach `sudo systemctl restart smartmeter-collector`
- **Meter-Dateien:** `/var/log/wmbusmeters/meter_readings/`
- **Cache:** `/var/lib/smartmeter/water_cache.json`
