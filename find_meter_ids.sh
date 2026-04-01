#!/bin/bash

# Script zum Finden und Anzeigen von Wasserzähler Meter-IDs
# Stoppt wmbusmeters Service temporär und lauscht auf Telegramme

set -e

echo "=================================================================="
echo "Wasserzähler Meter-ID Finder"
echo "=================================================================="
echo ""

# Farben
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

print_info() {
    echo -e "${YELLOW}ℹ $1${NC}"
}

print_success() {
    echo -e "${GREEN}✓ $1${NC}"
}

print_error() {
    echo -e "${RED}✗ $1${NC}"
}

# Root check
if [ "$EUID" -ne 0 ]; then 
    print_error "Bitte als root ausführen: sudo $0"
    exit 1
fi

# Prüfe ob wmbusmeters installiert ist
if ! command -v wmbusmeters &> /dev/null; then
    print_error "wmbusmeters ist nicht installiert!"
    echo "Installieren mit: sudo apt install wmbusmeters"
    exit 1
fi

# Finde USB-Device
DEVICE=""
if [ -e /dev/ttyACM0 ]; then
    DEVICE="/dev/ttyACM0:iu891a"
elif [ -e /dev/ttyUSB1 ]; then
    DEVICE="/dev/ttyUSB1"
else
    print_error "Kein USB-Device gefunden (/dev/ttyUSB*)"
    echo "Verfügbare Geräte:"
    ls -l /dev/tty* | grep USB || echo "Keine gefunden"
    exit 1
fi

print_success "USB-Device gefunden: $DEVICE"
echo ""

# Stoppe wmbusmeters Service falls er läuft
if systemctl is-active --quiet wmbusmeters; then
    print_info "Stoppe wmbusmeters Service..."
    systemctl stop wmbusmeters
    RESTART_SERVICE=true
else
    RESTART_SERVICE=false
fi

echo ""
echo "=================================================================="
echo "Lausche auf Wasserzähler-Telegramme..."
echo "=================================================================="
echo ""
print_info "WICHTIG: Wasserzähler senden nur alle 1-4 Stunden!"
print_info "Dieses Script kann lange laufen. Drücken Sie Ctrl+C zum Beenden."
echo ""
print_info "Gefundene Meter werden hier angezeigt:"
echo ""

# Temporäre Datei für Ergebnisse
TEMP_FILE=$(mktemp)

# Cleanup-Funktion
cleanup() {
    echo ""
    echo ""
    echo "=================================================================="
    echo "Zusammenfassung der gefundenen Meter:"
    echo "=================================================================="
    echo ""
    
    if [ -s "$TEMP_FILE" ]; then
        cat "$TEMP_FILE"
        echo ""
        print_success "Meter-IDs gespeichert in: $TEMP_FILE"
        echo ""
        echo "Kopieren Sie diese IDs in:"
        echo "  - /etc/wmbusmeters.conf"
        echo "  - /opt/smartmeter/config.json"
    else
        print_info "Keine Meter gefunden"
        rm "$TEMP_FILE"
    fi
    
    echo ""
    
    # Service wieder starten
    if [ "$RESTART_SERVICE" = true ]; then
        print_info "Starte wmbusmeters Service..."
        systemctl start wmbusmeters
        print_success "Service gestartet"
    fi
    
    echo ""
    echo "=================================================================="
    exit 0
}

# Trap für Ctrl+C
trap cleanup INT TERM

# Starte wmbusmeters im Listen-Modus
wmbusmeters --listento=t1 "$DEVICE:t1" 2>&1 | while IFS= read -r line; do
    # Zeige alle Zeilen
    echo "$line"
    
    # Extrahiere Meter-Informationen
    if echo "$line" | grep -q "telegram from"; then
        METER_ID=$(echo "$line" | grep -oP '(?<=telegram from )[0-9A-Fa-f]+')
        if [ ! -z "$METER_ID" ]; then
            echo -e "${GREEN}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
            echo -e "${GREEN}✓ Meter gefunden: $METER_ID${NC}"
            echo -e "${GREEN}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
            echo ""
            
            # Speichere in temp-Datei
            if ! grep -q "$METER_ID" "$TEMP_FILE"; then
                echo "" >> "$TEMP_FILE"
                echo "Meter ID: $METER_ID" >> "$TEMP_FILE"
                echo "Zeitstempel: $(date)" >> "$TEMP_FILE"
                echo "" >> "$TEMP_FILE"
                echo "wmbusmeters.conf Eintrag:" >> "$TEMP_FILE"
                echo "name=Meter_$METER_ID" >> "$TEMP_FILE"
                echo "meter_id=$METER_ID" >> "$TEMP_FILE"
                echo "type=auto" >> "$TEMP_FILE"
                echo "key=00000000000000000000000000000000" >> "$TEMP_FILE"
                echo "" >> "$TEMP_FILE"
                echo "config.json Eintrag:" >> "$TEMP_FILE"
                echo "{" >> "$TEMP_FILE"
                echo "  \"meter_id\": \"$METER_ID\"," >> "$TEMP_FILE"
                echo "  \"apartment_id\": 1," >> "$TEMP_FILE"
                echo "  \"type\": \"cold\"," >> "$TEMP_FILE"
                echo "  \"name\": \"Wasserzähler $METER_ID\"" >> "$TEMP_FILE"
                echo "}" >> "$TEMP_FILE"
                echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━" >> "$TEMP_FILE"
            fi
        fi
    fi
done

# Falls das Script normal endet (was selten passieren sollte)
cleanup

