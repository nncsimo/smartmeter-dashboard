#!/bin/bash

# Smart Meter Deployment Script für Linux-Server
# Dieses Script automatisiert das Deployment auf Ihrem Server

set -e  # Beenden bei Fehler

echo "=================================="
echo "Smart Meter Deployment Script"
echo "=================================="
echo ""

# Konfiguration
PROJECT_DIR="/var/www/smartmeter"
BACKEND_DIR="$PROJECT_DIR/backend"
FRONTEND_DIR="$PROJECT_DIR/frontend"
BACKUP_DIR="/backup/smartmeter"

# Farben für Output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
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

# 1. Backup der Datenbank erstellen
echo "1. Erstelle Backup der Datenbank..."
if [ -f "$BACKEND_DIR/smartmeter.db" ]; then
    mkdir -p $BACKUP_DIR
    BACKUP_FILE="$BACKUP_DIR/smartmeter_$(date +%Y%m%d_%H%M%S).db"
    cp "$BACKEND_DIR/smartmeter.db" "$BACKUP_FILE"
    print_success "Backup erstellt: $BACKUP_FILE"
else
    print_info "Keine Datenbank zum Sichern vorhanden (erste Installation)"
fi
echo ""

# 2. Backend Dependencies installieren
echo "2. Installiere Backend Dependencies..."
cd $BACKEND_DIR
npm install --production
print_success "Backend Dependencies installiert"
echo ""

# 3. Frontend bauen
echo "3. Baue Frontend..."
cd $FRONTEND_DIR
npm install
npm run build
print_success "Frontend gebaut"
echo ""

# 4. Berechtigungen setzen
echo "4. Setze Berechtigungen..."
sudo chown -R www-data:www-data $PROJECT_DIR
sudo chmod -R 755 $PROJECT_DIR
print_success "Berechtigungen gesetzt"
echo ""

# 5. Service neu starten
echo "5. Starte Backend Service neu..."
sudo systemctl restart smartmeter
sudo systemctl status smartmeter --no-pager
print_success "Backend Service neu gestartet"
echo ""

# 6. Nginx neu laden
echo "6. Lade Nginx Konfiguration neu..."
sudo nginx -t && sudo systemctl reload nginx
print_success "Nginx neu geladen"
echo ""

# 7. Deployment-Info
echo "=================================="
echo "Deployment abgeschlossen!"
echo "=================================="
echo ""
echo "URLs:"
echo "  - Frontend: https://smartmeter.example.com"
echo "  - API: https://smartmeter.example.com/api"
echo ""
echo "Status-Befehle:"
echo "  - Backend Status: sudo systemctl status smartmeter"
echo "  - Backend Logs: sudo journalctl -u smartmeter -f"
echo "  - Nginx Logs: sudo tail -f /var/log/nginx/smartmeter_*.log"
echo ""
echo "Backup gespeichert in: $BACKUP_DIR"
echo ""