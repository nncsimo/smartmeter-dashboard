#!/bin/bash

# Umfassendes Test-Script für Smart Meter System
# Prüft alle Komponenten und gibt detaillierte Diagnose-Informationen

echo "=================================================================="
echo "Smart Meter System - Diagnose und Test"
echo "=================================================================="
echo ""

# Farben
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

print_header() {
    echo ""
    echo -e "${BLUE}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
    echo -e "${BLUE}$1${NC}"
    echo -e "${BLUE}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
}

print_test() {
    echo -e "${YELLOW}▶ $1${NC}"
}

print_success() {
    echo -e "${GREEN}✓ $1${NC}"
}

print_error() {
    echo -e "${RED}✗ $1${NC}"
}

print_info() {
    echo -e "  $1"
}

# Test-Zähler
TESTS_PASSED=0
TESTS_FAILED=0

# ============================================================================
# TEST 1: System-Voraussetzungen
# ============================================================================
print_header "TEST 1: System-Voraussetzungen"

print_test "Python3 installiert?"
if command -v python3 &> /dev/null; then
    VERSION=$(python3 --version)
    print_success "Python3 gefunden: $VERSION"
    ((TESTS_PASSED++))
else
    print_error "Python3 nicht gefunden"
    ((TESTS_FAILED++))
fi

print_test "pip3 installiert?"
if command -v pip3 &> /dev/null; then
    print_success "pip3 gefunden"
    ((TESTS_PASSED++))
else
    print_error "pip3 nicht gefunden"
    ((TESTS_FAILED++))
fi

print_test "requests-Modul installiert?"
if python3 -c "import requests" 2>/dev/null; then
    print_success "requests-Modul gefunden"
    ((TESTS_PASSED++))
else
    print_error "requests-Modul fehlt"
    print_info "Installieren mit: pip3 install --user requests"
    ((TESTS_FAILED++))
fi

print_test "wmbusmeters installiert?"
if command -v wmbusmeters &> /dev/null; then
    VERSION=$(wmbusmeters --version 2>&1 | head -n1)
    print_success "wmbusmeters gefunden: $VERSION"
    ((TESTS_PASSED++))
else
    print_error "wmbusmeters nicht gefunden"
    print_info "Installieren mit: sudo apt install wmbusmeters"
    ((TESTS_FAILED++))
fi

# ============================================================================
# TEST 2: Verzeichnisse und Dateien
# ============================================================================
print_header "TEST 2: Verzeichnisse und Dateien"

print_test "Installationsverzeichnis /opt/smartmeter"
if [ -d "/opt/smartmeter" ]; then
    print_success "Verzeichnis existiert"
    ((TESTS_PASSED++))
else
    print_error "Verzeichnis fehlt"
    ((TESTS_FAILED++))
fi

print_test "Python-Script /opt/smartmeter/smartmeter_collector.py"
if [ -f "/opt/smartmeter/smartmeter_collector.py" ]; then
    if [ -x "/opt/smartmeter/smartmeter_collector.py" ]; then
        print_success "Script existiert und ist ausführbar"
        ((TESTS_PASSED++))
    else
        print_error "Script existiert, aber ist nicht ausführbar"
        print_info "Fixen mit: chmod +x /opt/smartmeter/smartmeter_collector.py"
        ((TESTS_FAILED++))
    fi
else
    print_error "Script fehlt"
    ((TESTS_FAILED++))
fi

print_test "Konfigurationsdatei /opt/smartmeter/config.json"
if [ -f "/opt/smartmeter/config.json" ]; then
    if python3 -m json.tool /opt/smartmeter/config.json > /dev/null 2>&1; then
        print_success "Config existiert und ist valides JSON"
        ((TESTS_PASSED++))
    else
        print_error "Config existiert, aber ist kein valides JSON"
        ((TESTS_FAILED++))
    fi
else
    print_error "Config fehlt"
    ((TESTS_FAILED++))
fi

print_test "wmbusmeters Config /etc/wmbusmeters.conf"
if [ -f "/etc/wmbusmeters.conf" ]; then
    print_success "Config existiert"
    ((TESTS_PASSED++))
else
    print_error "Config fehlt"
    ((TESTS_FAILED++))
fi

print_test "Log-Verzeichnis /var/log/smartmeter"
if [ -d "/var/log/smartmeter" ]; then
    if [ -w "/var/log/smartmeter" ]; then
        print_success "Log-Verzeichnis existiert und ist beschreibbar"
        ((TESTS_PASSED++))
    else
        print_error "Log-Verzeichnis nicht beschreibbar"
        print_info "Fixen mit: sudo chown $USER:$USER /var/log/smartmeter"
        ((TESTS_FAILED++))
    fi
else
    print_error "Log-Verzeichnis fehlt"
    ((TESTS_FAILED++))
fi

print_test "wMBus Readings-Verzeichnis /var/lib/wmbusmeters/meter_readings"
if [ -d "/var/lib/wmbusmeters/meter_readings" ]; then
    print_success "Readings-Verzeichnis existiert"
    FILE_COUNT=$(ls -1 /var/lib/wmbusmeters/meter_readings/ 2>/dev/null | wc -l)
    print_info "Enthält $FILE_COUNT Meter-Dateien"
    ((TESTS_PASSED++))
else
    print_error "Readings-Verzeichnis fehlt"
    ((TESTS_FAILED++))
fi

# ============================================================================
# TEST 3: USB-Device
# ============================================================================
print_header "TEST 3: USB-Device für wMBus"

print_test "USB-Device vorhanden?"
if ls /dev/ttyUSB* 1> /dev/null 2>&1; then
    print_success "USB-Devices gefunden:"
    for dev in /dev/ttyUSB*; do
        print_info "$dev"
    done
    ((TESTS_PASSED++))
else
    print_error "Keine USB-Devices gefunden"
    print_info "wMBus USB-Stick einstecken und mit 'ls -l /dev/ttyUSB*' prüfen"
    ((TESTS_FAILED++))
fi

print_test "Benutzer in dialout-Gruppe?"
if groups $USER | grep -q dialout; then
    print_success "Benutzer $USER ist in dialout-Gruppe"
    ((TESTS_PASSED++))
else
    print_error "Benutzer $USER ist NICHT in dialout-Gruppe"
    print_info "Fixen mit: sudo usermod -a -G dialout $USER"
    print_info "Danach neu einloggen oder System neustarten"
    ((TESTS_FAILED++))
fi

# ============================================================================
# TEST 4: Systemd Services
# ============================================================================
print_header "TEST 4: Systemd Services"

print_test "wmbusmeters Service installiert?"
if systemctl list-unit-files | grep -q wmbusmeters.service; then
    print_success "Service installiert"
    ((TESTS_PASSED++))
else
    print_error "Service nicht installiert"
    ((TESTS_FAILED++))
fi

print_test "wmbusmeters Service aktiv?"
if sudo systemctl is-active --quiet wmbusmeters; then
    print_success "Service läuft"
    UPTIME=$(sudo systemctl show wmbusmeters --property=ActiveEnterTimestamp --value)
    print_info "Läuft seit: $UPTIME"
    ((TESTS_PASSED++))
else
    print_error "Service läuft NICHT"
    print_info "Starten mit: sudo systemctl start wmbusmeters"
    print_info "Status prüfen: sudo systemctl status wmbusmeters"
    ((TESTS_FAILED++))
fi

print_test "smartmeter-collector Service installiert?"
if systemctl list-unit-files | grep -q smartmeter-collector.service; then
    print_success "Service installiert"
    ((TESTS_PASSED++))
else
    print_error "Service nicht installiert"
    ((TESTS_FAILED++))
fi

print_test "smartmeter-collector Service aktiv?"
if sudo systemctl is-active --quiet smartmeter-collector; then
    print_success "Service läuft"
    UPTIME=$(sudo systemctl show smartmeter-collector --property=ActiveEnterTimestamp --value)
    print_info "Läuft seit: $UPTIME"
    ((TESTS_PASSED++))
else
    print_error "Service läuft NICHT"
    print_info "Starten mit: sudo systemctl start smartmeter-collector"
    print_info "Status prüfen: sudo systemctl status smartmeter-collector"
    ((TESTS_FAILED++))
fi

# ============================================================================
# TEST 5: Netzwerk
# ============================================================================
print_header "TEST 5: Netzwerk-Verbindung"

print_test "Internet-Verbindung?"
if ping -c 1 -W 2 8.8.8.8 > /dev/null 2>&1; then
    print_success "Internet erreichbar"
    ((TESTS_PASSED++))
else
    print_error "Kein Internet"
    print_info "Netzwerk-Verbindung prüfen"
    ((TESTS_FAILED++))
fi

print_test "API-Server erreichbar?"
if [ -f "/opt/smartmeter/config.json" ]; then
    API_URL=$(python3 -c "import json; print(json.load(open('/opt/smartmeter/config.json'))['api_url'])" 2>/dev/null)
    API_HOST=$(echo "$API_URL" | sed -E 's|https?://([^/]+).*|\1|')
    
    if ping -c 1 -W 2 "$API_HOST" > /dev/null 2>&1; then
        print_success "API-Server $API_HOST erreichbar"
        ((TESTS_PASSED++))
    else
        print_error "API-Server $API_HOST NICHT erreichbar"
        ((TESTS_FAILED++))
    fi
else
    print_error "Kann API-URL nicht aus config.json lesen"
    ((TESTS_FAILED++))
fi

# ============================================================================
# TEST 6: Tasmota-Geräte
# ============================================================================
print_header "TEST 6: Tasmota-Geräte"

if [ -f "/opt/smartmeter/config.json" ]; then
    TASMOTA_COUNT=$(python3 -c "import json; print(len(json.load(open('/opt/smartmeter/config.json'))['tasmota_devices']))" 2>/dev/null)
    print_info "Konfiguriert: $TASMOTA_COUNT Tasmota-Geräte"
    echo ""
    
    python3 - <<EOF
import json
import requests

try:
    with open('/opt/smartmeter/config.json', 'r') as f:
        config = json.load(f)
    
    for i, device in enumerate(config['tasmota_devices'], 1):
        name = device['name']
        ip = device['ip']
        print(f"▶ Teste {name} ({ip})...")
        
        try:
            response = requests.get(f"http://{ip}/cm?cmnd=Status%208", timeout=5)
            if response.status_code == 200:
                data = response.json()
                if 'StatusSNS' in data:
                    print(f"✓ {name} antwortet korrekt")
                else:
                    print(f"✗ {name} antwortet, aber StatusSNS fehlt")
            else:
                print(f"✗ {name} HTTP-Status: {response.status_code}")
        except requests.exceptions.Timeout:
            print(f"✗ {name} Timeout")
        except requests.exceptions.ConnectionError:
            print(f"✗ {name} Verbindungsfehler")
        except Exception as e:
            print(f"✗ {name} Fehler: {e}")
        print()
except Exception as e:
    print(f"Fehler beim Testen der Tasmota-Geräte: {e}")
EOF
else
    print_error "Kann config.json nicht lesen"
fi

# ============================================================================
# TEST 7: Wasserzähler-Daten
# ============================================================================
print_header "TEST 7: Wasserzähler-Daten"

if [ -d "/var/lib/wmbusmeters/meter_readings" ]; then
    FILE_COUNT=$(ls -1 /var/lib/wmbusmeters/meter_readings/ 2>/dev/null | wc -l)
    
    if [ $FILE_COUNT -gt 0 ]; then
        print_success "Meter-Dateien vorhanden: $FILE_COUNT"
        echo ""
        
        for file in /var/lib/wmbusmeters/meter_readings/*; do
            METER_ID=$(basename "$file")
            LINE_COUNT=$(wc -l < "$file")
            LAST_LINE=$(tail -n 1 "$file" 2>/dev/null)
            
            print_info "Meter $METER_ID:"
            print_info "  Einträge: $LINE_COUNT"
            
            if [ ! -z "$LAST_LINE" ]; then
                TIMESTAMP=$(echo "$LAST_LINE" | python3 -c "import json,sys; data=json.load(sys.stdin); print(data.get('timestamp', 'N/A'))" 2>/dev/null)
                VALUE=$(echo "$LAST_LINE" | python3 -c "import json,sys; data=json.load(sys.stdin); print(data.get('total_m3', data.get('volume_m3', 'N/A')))" 2>/dev/null)
                print_info "  Letzter Wert: $VALUE m³"
                print_info "  Zeitstempel: $TIMESTAMP"
            fi
            echo ""
        done
        ((TESTS_PASSED++))
    else
        print_error "Keine Meter-Daten vorhanden"
        print_info "wmbusmeters muss erst Telegramme empfangen (kann Stunden dauern)"
        ((TESTS_FAILED++))
    fi
else
    print_error "Readings-Verzeichnis nicht gefunden"
    ((TESTS_FAILED++))
fi

# ============================================================================
# ZUSAMMENFASSUNG
# ============================================================================
print_header "ZUSAMMENFASSUNG"

TOTAL=$((TESTS_PASSED + TESTS_FAILED))
echo ""
echo "Tests durchgeführt: $TOTAL"
echo -e "${GREEN}Tests erfolgreich: $TESTS_PASSED${NC}"
echo -e "${RED}Tests fehlgeschlagen: $TESTS_FAILED${NC}"
echo ""

if [ $TESTS_FAILED -eq 0 ]; then
    echo -e "${GREEN}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
    echo -e "${GREEN}✓ ALLE TESTS BESTANDEN!${NC}"
    echo -e "${GREEN}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
    echo ""
    echo "System ist einsatzbereit!"
else
    echo -e "${RED}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
    echo -e "${RED}⚠ EINIGE TESTS FEHLGESCHLAGEN!${NC}"
    echo -e "${RED}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
    echo ""
    echo "Bitte beheben Sie die Fehler und führen Sie die Tests erneut aus."
fi

echo ""
echo "Weitere nützliche Befehle:"
echo "  - Logs anschauen: tail -f /var/log/smartmeter/collector.log"
echo "  - Service-Status: sudo systemctl status smartmeter-collector"
echo "  - Testlauf: cd /opt/smartmeter && python3 smartmeter_collector.py --test"
echo ""
echo "=================================================================="
