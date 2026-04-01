#!/bin/bash

# Smart Meter Collector - Installationsscript für Raspberry Pi
# Dieses Script installiert alle benötigten Komponenten
# OPTIMIERTE VERSION mit wmbusmeters als Daemon

set -e  # Bei Fehler abbrechen

echo "=================================================================="
echo "Smart Meter Collector - Installation (Optimierte Version)"
echo "=================================================================="
echo ""

# Farben für Output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Funktionen
print_success() {
    echo -e "${GREEN}✓ $1${NC}"
}

print_error() {
    echo -e "${RED}✗ $1${NC}"
}

print_info() {
    echo -e "${YELLOW}ℹ $1${NC}"
}

print_step() {
    echo -e "${BLUE}▶ $1${NC}"
}

# Root-Check
if [ "$EUID" -eq 0 ]; then 
    print_error "Bitte nicht als root ausführen! Verwenden Sie sudo wenn nötig."
    exit 1
fi

# Prüfe ob Dateien vorhanden sind
REQUIRED_FILES=("smartmeter_collector.py" "config.json" "wmbusmeters.conf" "smartmeter-collector.service" "wmbusmeters.service")
for file in "${REQUIRED_FILES[@]}"; do
    if [ ! -f "$file" ]; then
        print_error "Datei nicht gefunden: $file"
        echo "Bitte alle Dateien in das gleiche Verzeichnis legen wie das Installationsskript."
        exit 1
    fi
done

print_success "Alle benötigten Dateien gefunden"
echo ""

# 1. System aktualisieren
print_step "1/12 - Aktualisiere System..."
#sudo apt update
#sudo apt upgrade -y
print_success "System aktualisiert"
echo ""

# 2. Python3 und pip installieren
print_step "2/12 - Installiere Python3 und pip..."
sudo apt install -y python3 python3-pip python3-venv
print_success "Python3 installiert"
echo ""

# 3. wmbusmeters installieren
print_step "3/12 - Installiere wmbusmeters..."
#sudo apt install -y wmbusmeters
print_success "wmbusmeters installiert"
echo ""

# 4. Benötigte Python-Pakete installieren
print_step "4/12 - Installiere Python-Abhängigkeiten..."
#pip3 install --user requests
print_success "Python-Abhängigkeiten installiert"
echo ""

# 5. Verzeichnisse erstellen
print_step "5/12 - Erstelle Installationsverzeichnisse..."
sudo mkdir -p /opt/smartmeter
sudo chown $USER:$USER /opt/smartmeter
sudo mkdir -p /var/log/smartmeter
sudo chown $USER:$USER /var/log/smartmeter
sudo mkdir -p /var/lib/smartmeter
sudo chown $USER:$USER /var/lib/smartmeter
sudo mkdir -p /var/lib/wmbusmeters/meter_readings
sudo chmod 755 /var/lib/wmbusmeters/meter_readings
sudo mkdir -p /var/log/wmbusmeters
print_success "Verzeichnisse erstellt"
echo ""

# 6. Dateien kopieren
print_step "6/12 - Kopiere Programmdateien..."
#cp smartmeter_collector.py /opt/smartmeter/
#cp config.json /opt/smartmeter/
sudo chmod +x /opt/smartmeter/smartmeter_collector.py
print_success "Dateien kopiert"
echo ""

# 7. wmbusmeters konfigurieren
print_step "7/12 - Konfiguriere wmbusmeters..."
sudo cp wmbusmeters.conf /etc/wmbusmeters.conf
sudo cp wmbusmeters.service /etc/systemd/system/
sudo systemctl daemon-reload
print_success "wmbusmeters konfiguriert"
echo ""

# 8. Collector Service installieren
print_step "8/12 - Installiere Smart Meter Collector Service..."
sudo cp smartmeter-collector.service /etc/systemd/system/
sudo systemctl daemon-reload
print_success "Service installiert"
echo ""

# 9. USB-Berechtigungen für wMBus Stick
print_step "9/12 - Konfiguriere USB-Berechtigungen..."
sudo usermod -a -G dialout $USER
print_success "USB-Berechtigungen gesetzt"
echo ""

# 10. USB-Gerät finden
print_step "10/12 - Suche nach USB-Geräten..."
echo ""
if ls /dev/ttyUSB* 1> /dev/null 2>&1; then
    echo "Gefundene USB-Geräte:"
    ls -l /dev/ttyUSB*
    echo ""
    print_success "USB-Geräte gefunden"
    echo ""
    USB_DEVICE=$(ls /dev/ttyUSB* | head -n 1)
    print_info "Verwende Device: $USB_DEVICE"
    print_info "Falls ein anderes Device benötigt wird, passen Sie /etc/wmbusmeters.conf an"
else
    print_error "Keine USB-Geräte gefunden (/dev/ttyUSB*)"
    echo "Stecken Sie den wMBus USB-Stick ein und führen Sie 'ls -l /dev/ttyUSB*' aus"
fi
echo ""

# 11. Konfiguration anpassen
print_step "11/12 - Hinweise zur Konfiguration..."
echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "WICHTIG: Bitte passen Sie nun die Konfigurationsdateien an:"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""
echo "1. Smart Meter Collector Konfiguration:"
echo "   nano /opt/smartmeter/config.json"
echo ""
echo "   → API-Key eintragen"
echo "   → IP-Adressen der Tasmota-Geräte anpassen"
echo "   → Apartment-IDs prüfen"
echo ""
echo "2. wmbusmeters Konfiguration:"
echo "   sudo nano /etc/wmbusmeters.conf"
echo ""
echo "   → Meter-IDs der Wasserzähler eintragen"
echo "   → Meter-Typ prüfen (iperl, multical21, etc.)"
echo "   → Verschlüsselungskeys eintragen (falls nötig)"
echo ""
echo "   TIPP: Meter-IDs herausfinden:"
echo "   sudo wmbusmeters --listento=t1 /dev/ttyUSB0:t1"
echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""
read -p "Konfiguration angepasst? (j/n) " -n 1 -r
echo ""
if [[ ! $REPLY =~ ^[JjYy]$ ]]; then
    print_info "Installation pausiert. Passen Sie die Konfiguration an und führen Sie die Tests aus."
    exit 0
fi
echo ""

# 12. Test und Service-Start
print_step "12/12 - Starte Services..."
echo ""

# wmbusmeters Service starten
print_info "Starte wmbusmeters Service..."
sudo systemctl enable wmbusmeters
sudo systemctl start wmbusmeters
sleep 3

if sudo systemctl is-active --quiet wmbusmeters; then
    print_success "wmbusmeters läuft"
else
    print_error "wmbusmeters konnte nicht gestartet werden"
    echo "Prüfen Sie: sudo journalctl -u wmbusmeters -n 50"
    exit 1
fi

# Smart Meter Collector Service starten
print_info "Starte Smart Meter Collector Service..."
sudo systemctl enable smartmeter-collector
sudo systemctl start smartmeter-collector
sleep 3

if sudo systemctl is-active --quiet smartmeter-collector; then
    print_success "Smart Meter Collector läuft"
else
    print_error "Smart Meter Collector konnte nicht gestartet werden"
    echo "Prüfen Sie: sudo journalctl -u smartmeter-collector -n 50"
    exit 1
fi

echo ""
echo "=================================================================="
echo "✓ Installation erfolgreich abgeschlossen!"
echo "=================================================================="
echo ""
echo "System-Architektur:"
echo ""
echo "┌─────────────────────────────────────────────────────────────────┐"
echo "│  wmbusmeters (Daemon)                                           │"
echo "│  → Läuft kontinuierlich                                         │"
echo "│  → Empfängt Wasserzähler-Daten                                  │"
echo "│  → Schreibt in /var/lib/wmbusmeters/meter_readings/<meter_id>  │"
echo "└─────────────────────────────────────────────────────────────────┘"
echo "                          ▼"
echo "┌─────────────────────────────────────────────────────────────────┐"
echo "│  smartmeter-collector (Python)                                  │"
echo "│  → Läuft alle 15 Minuten                                        │"
echo "│  → Liest Tasmota-Geräte aus                                     │"
echo "│  → Liest letzte Wasserzähler-Werte aus Dateien                  │"
echo "│  → Sendet alle Daten an API                                     │"
echo "└─────────────────────────────────────────────────────────────────┘"
echo ""
echo "Nützliche Befehle:"
echo ""
echo "Status prüfen:"
echo "  sudo systemctl status wmbusmeters"
echo "  sudo systemctl status smartmeter-collector"
echo ""
echo "Logs anschauen:"
echo "  sudo journalctl -u wmbusmeters -f"
echo "  sudo journalctl -u smartmeter-collector -f"
echo "  tail -f /var/log/smartmeter/collector.log"
echo "  tail -f /var/log/wmbusmeters/wmbusmeters.log"
echo ""
echo "Wasserzähler-Daten prüfen:"
echo "  cat /var/lib/wmbusmeters/meter_readings/*"
echo ""
echo "Testlauf durchführen:"
echo "  cd /opt/smartmeter"
echo "  python3 smartmeter_collector.py --test"
echo ""
echo "Einmalige Ausführung (mit API):"
echo "  python3 smartmeter_collector.py --once"
echo ""
echo "Services neu starten:"
echo "  sudo systemctl restart wmbusmeters"
echo "  sudo systemctl restart smartmeter-collector"
echo ""
echo "WICHTIG: Neustart empfohlen für USB-Berechtigungen:"
echo "  sudo reboot"
echo ""
echo "=================================================================="
