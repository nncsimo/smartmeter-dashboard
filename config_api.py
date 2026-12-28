#!/usr/bin/env python3
from flask import Flask, request, jsonify
import hmac
import json
import subprocess
import os
import re
import tempfile

app = Flask(__name__)

# API Key aus Umgebungsvariable
API_KEY = os.getenv('CONFIG_API_KEY', '')
if len(API_KEY) < 32:
    raise SystemExit('CONFIG_API_KEY must be set to a random value of at least 32 characters')

# Pfade
CONFIG_PATH = '/opt/smartmeter/config.json'
WMBUS_DIR = '/etc/wmbusmeters.d'

def validate_api_key():
    """API-Key validieren"""
    api_key = request.headers.get('x-api-key')
    return bool(api_key) and hmac.compare_digest(api_key.encode(), API_KEY.encode())

def valid_meter_id(meter_id):
    """Zähler-ID prüfen: Sie wird Teil eines Dateipfads, der mit sudo bearbeitet wird"""
    return isinstance(meter_id, str) and re.fullmatch(r'[0-9]{8}', meter_id) is not None

def valid_wmbus_fields(name, key, driver):
    """Zeilenumbrüche o. Ä. würden zusätzliche Einstellungen in die Zählerdatei schreiben"""
    return (
        all(isinstance(v, str) for v in (name, key, driver))
        and name.strip() != '' and name.isprintable()
        and re.fullmatch(r'NOKEY|[0-9A-Fa-f]{32}', key) is not None
        and re.fullmatch(r'[A-Za-z0-9_]+', driver) is not None
    )

@app.route('/health', methods=['GET'])
def health():
    """Health Check"""
    try:
        hostname = subprocess.check_output(['hostname']).decode().strip()
    except:
        hostname = 'unknown'
    
    return jsonify({
        'status': 'ok',
        'service': 'smartmeter-config-api',
        'hostname': hostname
    })

@app.route('/api/config', methods=['GET'])
def get_config():
    """Config.json abrufen"""
    if not validate_api_key():
        return jsonify({'error': 'Unauthorized'}), 401
    
    try:
        with open(CONFIG_PATH, 'r') as f:
            config = json.load(f)
        return jsonify(config)
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/api/config', methods=['PUT'])
def update_config():
    """Config.json aktualisieren"""
    if not validate_api_key():
        return jsonify({'error': 'Unauthorized'}), 401
    
    try:
        config = request.json
        
        # Backup erstellen
        subprocess.run(['cp', CONFIG_PATH, f'{CONFIG_PATH}.backup'])
        
        # Neue Config schreiben
        with open(CONFIG_PATH, 'w') as f:
            json.dump(config, f, indent=2)
        
        # Service neu starten
        subprocess.run(['sudo', 'systemctl', 'restart', 'smartmeter-collector'])
        
        return jsonify({
            'success': True,
            'message': 'Konfiguration aktualisiert'
        })
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/api/meters/tasmota', methods=['POST'])
def add_tasmota():
    """Tasmota-Gerät hinzufügen"""
    if not validate_api_key():
        return jsonify({'error': 'Unauthorized'}), 401
    
    try:
        data = request.json
        
        # Config laden
        with open(CONFIG_PATH, 'r') as f:
            config = json.load(f)
        
        # Validierung
        if not all(k in data for k in ['name', 'ip', 'apartment_id', 'meter_type', 'unit']):
            return jsonify({'error': 'Fehlende Pflichtfelder'}), 400
        
        # Prüfe ob IP bereits existiert
        if any(d['ip'] == data['ip'] for d in config.get('tasmota_devices', [])):
            return jsonify({'error': 'IP bereits vorhanden'}), 400
        
        # Hinzufügen
        if 'tasmota_devices' not in config:
            config['tasmota_devices'] = []
        
        config['tasmota_devices'].append({
            'name': data['name'],
            'ip': data['ip'],
            'apartment_id': int(data['apartment_id']),
            'meter_type': data['meter_type'],
            'unit': data['unit']
        })
        
        # Speichern
        with open(CONFIG_PATH, 'w') as f:
            json.dump(config, f, indent=2)
        
        subprocess.run(['sudo', 'systemctl', 'restart', 'smartmeter-collector'])
        
        return jsonify({
            'success': True,
            'message': 'Tasmota-Gerät hinzugefügt'
        })
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/api/meters/tasmota/<path:ip>', methods=['DELETE'])
def delete_tasmota(ip):
    """Tasmota-Gerät entfernen"""
    if not validate_api_key():
        return jsonify({'error': 'Unauthorized'}), 401
    
    try:
        with open(CONFIG_PATH, 'r') as f:
            config = json.load(f)
        
        initial_len = len(config.get('tasmota_devices', []))
        config['tasmota_devices'] = [
            d for d in config.get('tasmota_devices', []) 
            if d['ip'] != ip
        ]
        
        if len(config['tasmota_devices']) == initial_len:
            return jsonify({'error': 'Gerät nicht gefunden'}), 404
        
        with open(CONFIG_PATH, 'w') as f:
            json.dump(config, f, indent=2)
        
        subprocess.run(['sudo', 'systemctl', 'restart', 'smartmeter-collector'])
        
        return jsonify({
            'success': True,
            'message': 'Tasmota-Gerät entfernt'
        })
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/api/meters/tasmota/<path:ip>', methods=['PUT'])
def update_tasmota(ip):
    """Tasmota-Gerät aktualisieren"""
    if not validate_api_key():
        return jsonify({'error': 'Unauthorized'}), 401
    
    try:
        data = request.json
        
        with open(CONFIG_PATH, 'r') as f:
            config = json.load(f)
        
        # Finde Gerät
        device = None
        for d in config.get('tasmota_devices', []):
            if d['ip'] == ip:
                device = d
                break
        
        if not device:
            return jsonify({'error': 'Gerät nicht gefunden'}), 404
        
        # Update
        if 'name' in data:
            device['name'] = data['name']
        if 'apartment_id' in data:
            device['apartment_id'] = int(data['apartment_id'])
        if 'meter_type' in data:
            device['meter_type'] = data['meter_type']
        if 'unit' in data:
            device['unit'] = data['unit']
        
        with open(CONFIG_PATH, 'w') as f:
            json.dump(config, f, indent=2)
        
        subprocess.run(['sudo', 'systemctl', 'restart', 'smartmeter-collector'])
        
        return jsonify({
            'success': True,
            'message': 'Tasmota-Gerät aktualisiert'
        })
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/api/meters/wmbus', methods=['POST'])
def add_wmbus():
    """WMBus-Meter hinzufügen"""
    if not validate_api_key():
        return jsonify({'error': 'Unauthorized'}), 401
    
    try:
        data = request.json
        
        # Validierung
        if not all(k in data for k in ['id', 'name', 'driver', 'apartment_id', 'type']):
            return jsonify({'error': 'Fehlende Pflichtfelder'}), 400
        
        meter_id = str(data['id'])
        key = data.get('key') or 'NOKEY'
        if not valid_meter_id(meter_id):
            return jsonify({'error': 'Ungültige Meter-ID (8 Ziffern erwartet)'}), 400
        if not valid_wmbus_fields(data['name'], key, data['driver']):
            return jsonify({'error': 'Ungültiger Name, Schlüssel oder Treiber'}), 400
        apartment_id = int(data['apartment_id'])

        meter_file = f'{WMBUS_DIR}/{meter_id}'
        
        # Prüfe ob bereits existiert
        result = subprocess.run(['sudo', 'test', '-f', meter_file], capture_output=True)
        if result.returncode == 0:
            return jsonify({'error': 'Meter-ID bereits vorhanden'}), 400
        
        # Meter-Konfiguration erstellen
        meter_config = f"""name={data['name']}
id={meter_id}
key={key}
driver={data['driver']}"""
        
        # Schreibe in temporäre Datei
        tmp_fd, tmp_path = tempfile.mkstemp(suffix='.meter', prefix='wmbus_', dir='/tmp')
        
        try:
            # Schreibe Config in temp file
            with os.fdopen(tmp_fd, 'w') as tmp_file:
                tmp_file.write(meter_config)
            
            # Verschiebe mit sudo
            result = subprocess.run(
                ['sudo', 'mv', tmp_path, meter_file],
                capture_output=True,
                text=True
            )
            
            if result.returncode != 0:
                raise Exception(f'mv failed: {result.stderr}')
            
            # Berechtigungen setzen
            subprocess.run(['sudo', 'chmod', '644', meter_file], check=True)
            subprocess.run(['sudo', 'chown', 'root:root', meter_file], check=True)
            
        except Exception as e:
            # Cleanup bei Fehler
            if os.path.exists(tmp_path):
                os.remove(tmp_path)
            raise Exception(f'Fehler beim Erstellen der Meter-Datei: {str(e)}')
        
        # Config.json aktualisieren
        with open(CONFIG_PATH, 'r') as f:
            config = json.load(f)
        
        if 'wmbus_meters' not in config:
            config['wmbus_meters'] = []
        
        config['wmbus_meters'].append({
            'meter_id': meter_id,
            'apartment_id': apartment_id,
            'type': data['type'],
            'name': data['name']
        })
        
        with open(CONFIG_PATH, 'w') as f:
            json.dump(config, f, indent=2)
        
        # Services neu starten
        subprocess.run(['sudo', 'systemctl', 'restart', 'smartmeter-collector'])
        
        return jsonify({
            'success': True,
            'message': 'WMBus-Meter hinzugefügt'
        })
        
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/api/meters/wmbus/<path:meter_id>', methods=['DELETE'])
def delete_wmbus(meter_id):
    """WMBus-Meter entfernen"""
    if not validate_api_key():
        return jsonify({'error': 'Unauthorized'}), 401
    
    if not valid_meter_id(meter_id):
        return jsonify({'error': 'Ungültige Meter-ID (8 Ziffern erwartet)'}), 400

    try:
        meter_file = f'{WMBUS_DIR}/{meter_id}'
        
        # Datei löschen
        result = subprocess.run(['sudo', 'test', '-f', meter_file], capture_output=True)
        if result.returncode == 0:
            subprocess.run(['sudo', 'rm', '-f', meter_file])
        
        # Aus config.json entfernen
        with open(CONFIG_PATH, 'r') as f:
            config = json.load(f)
        
        if 'wmbus_meters' in config:
            config['wmbus_meters'] = [
                m for m in config['wmbus_meters'] 
                if m['meter_id'] != meter_id
            ]
        
        with open(CONFIG_PATH, 'w') as f:
            json.dump(config, f, indent=2)
        
        # Services neu starten
        subprocess.run(['sudo', 'systemctl', 'restart', 'smartmeter-collector'])
        
        return jsonify({
            'success': True,
            'message': 'WMBus-Meter entfernt'
        })
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/api/meters/wmbus', methods=['GET'])
def list_wmbus():
    """Alle WMBus-Meter auflisten"""
    if not validate_api_key():
        return jsonify({'error': 'Unauthorized'}), 401
    
    try:
        meters = []
        
        if os.path.exists(WMBUS_DIR):
            for filename in os.listdir(WMBUS_DIR):
                if filename == 'wmbusmeters.conf':
                    continue
                
                filepath = os.path.join(WMBUS_DIR, filename)
                if os.path.isfile(filepath):
                    try:
                        with open(filepath, 'r') as f:
                            meter_config = {}
                            for line in f:
                                if '=' in line:
                                    key, value = line.strip().split('=', 1)
                                    meter_config[key] = value
                            meter_config['id'] = filename
                            meters.append(meter_config)
                    except:
                        pass
        
        return jsonify(meters)
    except Exception as e:
        return jsonify({'error': str(e)}), 500

if __name__ == '__main__':
    print('=' * 60)
    print('Smartmeter Configuration API')
    print('=' * 60)
    print(f'Config Path: {CONFIG_PATH}')
    print(f'WMBus Dir: {WMBUS_DIR}')
    print('Listening on http://0.0.0.0:5000')
    print('=' * 60)
    
    app.run(host='0.0.0.0', port=5000, debug=False)
