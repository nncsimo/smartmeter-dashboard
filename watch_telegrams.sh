#!/bin/bash
#
# Zeigt live eingehende Wasserzähler-Telegramme
#

echo "════════════════════════════════════════════════════════════════"
echo "📡 Live-Monitor für Wasserzähler-Telegramme"
echo "════════════════════════════════════════════════════════════════"
echo "Drücke Ctrl+C zum Beenden"
echo

# Zeige Initial-Status
echo "📊 Aktuelle Werte:"
for f in /var/log/wmbusmeters/meter_readings/*; do
    id=$(basename "$f")
    value=$(tail -1 "$f" | jq -r '.total_m3 // .volume_m3 // .total // "N/A"' 2>/dev/null)
    age_min=$(( ($(date +%s) - $(stat -c %Y "$f")) / 60 ))
    echo "   $id: ${value} m³ (vor ${age_min}min)"
done
echo
echo "════════════════════════════════════════════════════════════════"
echo "⏳ Warte auf neue Telegramme..."
echo

# Überwache Datei-Änderungen
inotifywait -m -e modify /var/log/wmbusmeters/meter_readings/* 2>/dev/null | while read path action file; do
    timestamp=$(date '+%Y-%m-%d %H:%M:%S')
    value=$(tail -1 "$path/$file" | jq -r '.total_m3 // .volume_m3 // .total // "N/A"' 2>/dev/null)
    telegram_time=$(tail -1 "$path/$file" | jq -r '.timestamp // "N/A"' 2>/dev/null)

    echo "🆕 [$timestamp] NEUES TELEGRAM!"
    echo "   Zähler: $file"
    echo "   Wert: ${value} m³"
    echo "   Telegram-Zeit: ${telegram_time}"
    echo
done
