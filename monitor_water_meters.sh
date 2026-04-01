#!/bin/bash
#
# Überwacht eingehende Wasserzähler-Telegramme
#

echo "════════════════════════════════════════════════════════════════"
echo "🌊 Wasserzähler-Monitor"
echo "════════════════════════════════════════════════════════════════"
echo

# Zeige wmbusmeters Service Status
echo "📡 wmbusmeters Service:"
systemctl is-active wmbusmeters >/dev/null 2>&1
if [ $? -eq 0 ]; then
    uptime=$(systemctl show wmbusmeters -p ActiveEnterTimestamp --value | xargs -I {} date -d {} +%s)
    now=$(date +%s)
    up_hours=$(( ($now - $uptime) / 3600 ))
    up_mins=$(( (($now - $uptime) % 3600) / 60 ))
    echo "   ✓ Läuft seit ${up_hours}h ${up_mins}min"
else
    echo "   ✗ Nicht aktiv!"
fi
echo

# Zeige smartmeter-collector Status
echo "📊 Collector Service:"
systemctl is-active smartmeter-collector >/dev/null 2>&1
if [ $? -eq 0 ]; then
    next_run=$(journalctl -u smartmeter-collector -n 50 --no-pager | grep "Warte.*min" | tail -1 | grep -oP '\d+ min' | grep -oP '\d+')
    if [ -n "$next_run" ]; then
        last_start=$(journalctl -u smartmeter-collector -n 50 --no-pager | grep "Sammle Daten" | tail -1 | awk '{print $1, $2}' | xargs -I {} date -d {} +%s 2>/dev/null)
        if [ -n "$last_start" ]; then
            now=$(date +%s)
            elapsed_min=$(( ($now - $last_start) / 60 ))
            remaining_min=$(( $next_run - $elapsed_min ))
            echo "   ✓ Nächster Lauf in ca. ${remaining_min} Minuten"
        fi
    fi
else
    echo "   ✗ Nicht aktiv!"
fi
echo

# Zeige Status aller Wasserzähler
echo "💧 Wasserzähler-Status:"
echo "────────────────────────────────────────────────────────────────"
echo

for f in /var/log/wmbusmeters/meter_readings/*; do
    id=$(basename "$f")

    # Hole Namen aus wmbusmeters config
    name=$(grep -l "\"id\":\"$id\"" /etc/wmbusmeters.d/* 2>/dev/null | xargs grep "^name=" 2>/dev/null | cut -d= -f2)
    [ -z "$name" ] && name="Unbekannt"

    # Lese letzte Zeile
    if [ -f "$f" ]; then
        last_time=$(stat -c '%y' "$f" | cut -d. -f1)
        age_sec=$(( $(date +%s) - $(stat -c %Y "$f") ))
        age_min=$(( $age_sec / 60 ))
        age_hours=$(( $age_sec / 3600 ))

        # Format age
        if [ $age_hours -gt 24 ]; then
            age_str="vor $(( $age_hours / 24 ))d $(( $age_hours % 24 ))h"
            age_icon="⚠️ "
        elif [ $age_hours -gt 0 ]; then
            age_str="vor ${age_hours}h $(( $age_min % 60 ))min"
            age_icon="⏱️  "
        else
            age_str="vor ${age_min}min"
            age_icon="✅ "
        fi

        # Lese Wert
        value=$(tail -1 "$f" | jq -r '.total_m3 // .volume_m3 // .total // "N/A"' 2>/dev/null)
        timestamp=$(tail -1 "$f" | jq -r '.timestamp // "N/A"' 2>/dev/null)

        echo "${age_icon}${name}"
        echo "   ID: ${id}"
        echo "   Wert: ${value} m³"
        echo "   Timestamp: ${timestamp}"
        echo "   Letztes Telegram: ${age_str}"
        echo
    fi
done

echo "════════════════════════════════════════════════════════════════"
echo "💡 Tipp: Führe 'journalctl -u wmbusmeters -f' aus um live"
echo "   eingehende Telegramme zu sehen"
echo "════════════════════════════════════════════════════════════════"
