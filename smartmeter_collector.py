#!/usr/bin/env python3
"""
Smart Meter Collector - Version mit serial_number Support
Sendet Messwerte mit serial_number zur eindeutigen Zähler-Identifikation
"""
import requests, json, time, logging, os, subprocess, sys
from datetime import datetime, timezone

CONFIG = {
    'api_url': 'https://smartmeter.example.com/data/readings/batch',
    'api_key': 'YOUR_API_KEY_HERE',
    'tasmota_devices': [
        {
            'name': 'Wärme Wohnung 3',
            'ip': '192.168.1.102',
            'serial_number': 'TASMOTA_102',  # NEU
            'apartment_id': 3,
            'meter_type': 'heat',
            'unit': 'kWh'
        },
        {
            'name': 'Wärme Wohnung 2',
            'ip': '192.168.1.101',
            'serial_number': 'TASMOTA_101',  # NEU
            'apartment_id': 2,
            'meter_type': 'heat',
            'unit': 'kWh'
        }
    ],
    'wmbus_meters': [
        {'meter_id': '10000001', 'serial_number': '10000001', 'apartment_id': 2, 'type': 'water_cold', 'name': 'WaMa Wohnung 2'},
        {'meter_id': '10000002', 'serial_number': '10000002', 'apartment_id': 3, 'type': 'water_cold', 'name': 'WaMa Wohnung 3'},
        {'meter_id': '10000003', 'serial_number': '10000003', 'apartment_id': 2, 'type': 'water_cold', 'name': 'Kaltwasser Wohnung 2'},
        {'meter_id': '10000004', 'serial_number': '10000004', 'apartment_id': 2, 'type': 'water_hot', 'name': 'Warmwasser Wohnung 2'},
        {'meter_id': '10000005', 'serial_number': '10000005', 'apartment_id': 3, 'type': 'water_hot', 'name': 'Warmwasser Wohnung 3'},
        {'meter_id': '10000006', 'serial_number': '10000006', 'apartment_id': 3, 'type': 'water_cold', 'name': 'Kaltwasser Wohnung 3'}
    ],
    'wmbus_timeout': 400,
    'wmbus_readings_dir': '/var/log/wmbusmeters/meter_readings',
    'interval_minutes': 720,
    'retry_minutes': 5,
    'log_file': '/var/log/smartmeter/collector.log',
    'cache_file': '/var/lib/smartmeter/water_cache.json',
    'daily_log_file': '/var/lib/smartmeter/daily_log.jsonl'
}

def setup_log():
    os.makedirs(os.path.dirname(CONFIG['log_file']), exist_ok=True)
    logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(message)s',
                       handlers=[logging.FileHandler(CONFIG['log_file']), logging.StreamHandler()])
    return logging.getLogger()

def load_cache():
    if os.path.exists(CONFIG['cache_file']):
        try:
            with open(CONFIG['cache_file']) as f:
                return json.load(f)
        except: 
            pass
    return {}

def save_cache(cache):
    os.makedirs(os.path.dirname(CONFIG['cache_file']), exist_ok=True)
    with open(CONFIG['cache_file'], 'w') as f:
        json.dump(cache, f)

def read_tasmota(device):
    """
    Liest Tasmota-Gerät aus und gibt Reading mit serial_number zurück
    """
    try:
        r = requests.get(f"http://{device['ip']}/cm?cmnd=Status%208", timeout=10)
        data = r.json().get('StatusSNS', {})
        
        val = None
        if 'WAERME' in data: 
            val = data['WAERME'].get('w_total')
        elif 'SML' in data: 
            val = data['SML'].get('Total_in') or data['SML'].get('Energy_total')
        elif 'ENERGY' in data: 
            val = data['ENERGY'].get('Total')
        
        if val:
            log.info(f"✓ {device['name']}: {val} {device['unit']}")
            
            # NEU: Verwende serial_number statt apartment_id + meter_type
            return {
                'serial_number': device.get('serial_number', f"TASMOTA_{device['ip'].split('.')[-1]}"),
                'value': float(val),
                'timestamp': datetime.now(timezone.utc).isoformat()
            }
    except Exception as e:
        log.error(f"✗ {device['name']}: {e}")
    return None

def read_water_meters():
    """
    Liest wMBus Wasserzähler aus und gibt Readings mit serial_number zurück

    Hinweis: wmbusmeters läuft als permanenter Service und schreibt
    kontinuierlich neue Telegramme in die Meter-Dateien.
    """
    log.info("💧 Lese Wasserzähler...")

    # Lese Meter-Dateien
    readings = []
    cache = load_cache()
    updated_count = 0

    for meter in CONFIG['wmbus_meters']:
        meter_file = os.path.join(CONFIG['wmbus_readings_dir'], meter['meter_id'])

        if not os.path.exists(meter_file):
            # Nutze Cache
            if meter['meter_id'] in cache:
                readings.append(cache[meter['meter_id']])
                log.info(f"↻ Cache: {meter['name']}")
            continue

        try:
            # Prüfe ob Datei während wmbusmeters-Lauf aktualisiert wurde
            file_mtime = os.path.getmtime(meter_file)

            # Lese letzte Zeile
            with open(meter_file) as f:
                lines = [l.strip() for l in f if l.strip()]

            if not lines:
                if meter['meter_id'] in cache:
                    readings.append(cache[meter['meter_id']])
                    log.info(f"↻ Cache (leer): {meter['name']}")
                continue

            # Parse letzte Zeile
            data = json.loads(lines[-1])
            val = data.get('total_m3') or data.get('volume_m3') or data.get('total')

            if val is not None:
                reading = {
                    'serial_number': meter.get('serial_number', meter['meter_id']),
                    'value': float(val),
                    'timestamp': data.get('timestamp', datetime.now(timezone.utc).isoformat())
                }

                # Prüfe ob sich der Wert geändert hat
                if meter['meter_id'] in cache:
                    old_value = cache[meter['meter_id']].get('value')
                    old_timestamp = cache[meter['meter_id']].get('timestamp')

                    if old_value != reading['value'] or old_timestamp != reading['timestamp']:
                        log.info(f"✓ {meter['name']}: {val} m³ (aktualisiert)")
                        updated_count += 1
                    else:
                        log.info(f"↻ {meter['name']}: {val} m³ (unverändert)")
                else:
                    log.info(f"✓ {meter['name']}: {val} m³ (neu)")
                    updated_count += 1

                readings.append(reading)
                cache[meter['meter_id']] = reading

        except Exception as e:
            log.error(f"✗ {meter.get('name', meter['meter_id'])}: {e}")
            if meter['meter_id'] in cache:
                readings.append(cache[meter['meter_id']])
                log.info(f"↻ Cache (Fehler): {meter['name']}")

    if updated_count > 0:
        log.info(f"🔄 {updated_count} Wasserzähler mit neuen Werten")

    if readings:
        save_cache(cache)

    return readings

def send_to_api(readings):
    """
    Sendet Readings an die API (neues Format mit serial_number)
    """
    if not readings:
        log.warning("⚠ Keine Messwerte zum Senden")
        return True
    
    try:
        log.info(f"📤 Sende {len(readings)} Messwerte...")
        
        # NEU: API erwartet direkt ein Array von Readings
        r = requests.post(
            CONFIG['api_url'], 
            json=readings,  # Direkt das Array senden
            headers={
                'Content-Type': 'application/json', 
                'X-API-Key': CONFIG['api_key']
            },
            timeout=30
        )
        
        # Debug-Output
        log.debug(f"Request: {json.dumps(readings, indent=2)}")
        log.debug(f"Response Status: {r.status_code}")
        log.debug(f"Response Body: {r.text}")
        
        r.raise_for_status()
        result = r.json()
        
        if result.get('success'):
            successful = result.get('successful', 0)
            failed = result.get('failed', 0)
            log.info(f"✓ Erfolgreich: {successful} Werte, Fehler: {failed}")
            
            # Zeige Fehler-Details falls vorhanden
            if failed > 0 and 'errors' in result:
                for error in result['errors'][:3]:  # Zeige max. 3 Fehler
                    log.error(f"  ⚠ {error.get('error')}: {error.get('reading', {}).get('serial_number')}")
            
            return True
        else:
            log.error(f"✗ API-Fehler: {result}")
            return False
            
    except requests.exceptions.HTTPError as e:
        log.error(f"✗ HTTP-Fehler: {e}")
        log.error(f"  Response: {e.response.text if hasattr(e, 'response') else 'N/A'}")
        return False
    except Exception as e:
        log.error(f"✗ Senden fehlgeschlagen: {e}")
        return False

def collect_all():
    """
    Sammelt alle Messwerte von Tasmota und wMBus
    """
    log.info("="*60)
    log.info("🔄 Sammle Daten...")
    
    readings = []
    
    # Tasmota
    for device in CONFIG['tasmota_devices']:
        r = read_tasmota(device)
        if r: 
            readings.append(r)
    
    # Wasserzähler
    readings.extend(read_water_meters())
    
    log.info(f"✓ {len(readings)} Messwerte gesammelt")
    log.info("="*60)
    return readings

def append_daily_log(readings):
    """Append one snapshot per day to the local daily log (JSON Lines)."""
    if not readings:
        return
    today = datetime.now(timezone.utc).strftime('%Y-%m-%d')
    log_file = CONFIG['daily_log_file']
    os.makedirs(os.path.dirname(log_file), exist_ok=True)

    # Check if today is already logged by reading the last line
    if os.path.exists(log_file):
        try:
            with open(log_file, 'rb') as f:
                # Seek to last line efficiently
                f.seek(0, 2)
                size = f.tell()
                if size > 0:
                    f.seek(max(0, size - 256), 0)
                    last_line = f.read().decode().strip().split('\n')[-1]
                    if json.loads(last_line).get('date') == today:
                        log.info(f"📓 Tageslog bereits vorhanden für {today}")
                        return
        except Exception:
            pass  # On any parse error, just append

    entry = {'date': today, 'readings': readings}
    with open(log_file, 'a') as f:
        f.write(json.dumps(entry, ensure_ascii=False) + '\n')
    log.info(f"📓 Tageslog gespeichert: {len(readings)} Werte für {today}")


def verify_config():
    """
    Prüft ob alle Geräte eine serial_number haben
    """
    issues = []
    
    # Prüfe Tasmota
    for device in CONFIG['tasmota_devices']:
        if 'serial_number' not in device:
            issues.append(f"Tasmota '{device['name']}' hat keine serial_number")
    
    # Prüfe wMBus
    for meter in CONFIG['wmbus_meters']:
        if 'serial_number' not in meter:
            issues.append(f"wMBus '{meter.get('name', meter['meter_id'])}' hat keine serial_number")
    
    return issues

def main():
    import argparse
    parser = argparse.ArgumentParser()
    parser.add_argument('--config', default='/opt/smartmeter/config.json')
    parser.add_argument('--test', action='store_true', help='Testmodus ohne API')
    parser.add_argument('--once', action='store_true', help='Einmalig ausführen')
    parser.add_argument('--verify', action='store_true', help='Config prüfen')
    parser.add_argument('--debug', action='store_true', help='Debug-Modus')
    args = parser.parse_args()
    
    # Lade Config
    try:
        with open(args.config) as f:
            loaded_config = json.load(f)
            CONFIG.update(loaded_config)
        print(f"✓ Config geladen: {args.config}")
    except Exception as e:
        print(f"⚠ Config-Fehler: {e}")
        print("  Nutze Default-Config")
    
    global log
    log = setup_log()
    
    if args.debug:
        log.setLevel(logging.DEBUG)
    
    # Verify Config
    if args.verify:
        log.info("🔍 Prüfe Konfiguration...")
        issues = verify_config()
        
        if issues:
            log.error("❌ Konfigurationsprobleme gefunden:")
            for issue in issues:
                log.error(f"  - {issue}")
            log.error("\nBitte config.json aktualisieren!")
            return 1
        else:
            log.info("✓ Konfiguration OK")
            log.info(f"  - {len(CONFIG['tasmota_devices'])} Tasmota-Geräte")
            log.info(f"  - {len(CONFIG['wmbus_meters'])} wMBus-Zähler")
            return 0
    
    # Testmodus
    if args.test:
        log.info("🧪 TESTMODUS")
        
        # Prüfe Config
        issues = verify_config()
        if issues:
            log.warning("⚠ Konfigurationsprobleme:")
            for issue in issues:
                log.warning(f"  - {issue}")
        
        readings = collect_all()
        print("\n" + "="*60)
        print("Gesammelte Daten (neues Format mit serial_number):")
        print("="*60)
        print(json.dumps(readings, indent=2, ensure_ascii=False))
        print("\n" + "="*60)
        print(f"Gesamt: {len(readings)} Messwerte")
        print("="*60)
        return 0
    
    # Einmalig
    if args.once:
        log.info("🔄 Einmaliger Durchlauf...")
        readings = collect_all()
        append_daily_log(readings)
        success = send_to_api(readings)
        return 0 if success else 1
    
    # Kontinuierlich
    log.info("🚀 Collector gestartet")
    log.info(f"⏱  Intervall: {CONFIG['interval_minutes']} min")
    log.info(f"📡 API: {CONFIG['api_url']}")
    
    # Prüfe Config einmalig
    issues = verify_config()
    if issues:
        log.warning("⚠ Konfigurationsprobleme gefunden:")
        for issue in issues:
            log.warning(f"  - {issue}")
        log.warning("  Script läuft weiter, aber einige Zähler haben möglicherweise Probleme")
    
    retrying = False
    while True:
        sent = False
        try:
            readings = collect_all()
            sent = send_to_api(readings)
            # Bei wiederholten Fehlversuchen nicht jedes Mal ins Tageslog schreiben
            if sent or not retrying:
                append_daily_log(readings)
        except KeyboardInterrupt:
            log.info("\n👋 Beendet durch Benutzer")
            break
        except Exception as e:
            log.error(f"❌ Fehler: {e}", exc_info=True)
        
        # Nach einem Fehler (z.B. WLAN nach einem Neustart noch nicht bereit) bald
        # erneut versuchen statt das ganze Intervall abzuwarten
        retrying = not sent
        wait = CONFIG['interval_minutes']
        if retrying:
            wait = min(wait, CONFIG['retry_minutes'])
        log.info(f"⏸  Warte {wait} min...\n")
        time.sleep(wait * 60)

if __name__ == '__main__':
    sys.exit(main())
