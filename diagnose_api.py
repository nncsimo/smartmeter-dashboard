#!/usr/bin/env python3
"""
API-Diagnose-Script für Smart Meter Collector
Prüft die API-Verbindung und Authentifizierung
"""

import json
import requests
import sys

print("=" * 70)
print("Smart Meter API - Diagnose")
print("=" * 70)
print()

# Lade Konfiguration
try:
    with open('/opt/smartmeter/config.json', 'r') as f:
        config = json.load(f)
    print("✓ Konfiguration geladen")
except FileNotFoundError:
    print("✗ config.json nicht gefunden in /opt/smartmeter/")
    sys.exit(1)
except json.JSONDecodeError as e:
    print(f"✗ Fehler beim Parsen der config.json: {e}")
    sys.exit(1)

print()
print("-" * 70)
print("Konfigurierte Werte:")
print("-" * 70)

api_url = config.get('api_url', 'FEHLT!')
api_key = config.get('api_key', 'FEHLT!')

print(f"API URL: {api_url}")
print(f"API Key: {api_key[:20]}...{api_key[-10:] if len(api_key) > 30 else api_key}")
print()

# Prüfe ob API-Key noch der Default-Wert ist
if api_key == "ihr-sicherer-api-key-fuer-sensor-daten":
    print("⚠⚠⚠ WARNUNG ⚠⚠⚠")
    print("Der API-Key ist noch der DEFAULT-WERT!")
    print("Sie müssen einen echten API-Key in config.json eintragen!")
    print()
    print("Bearbeiten Sie die Datei:")
    print("  nano /opt/smartmeter/config.json")
    print()
    print("Und ändern Sie die Zeile:")
    print('  "api_key": "ihr-sicherer-api-key-fuer-sensor-daten"')
    print("zu Ihrem echten API-Key:")
    print('  "api_key": "IHR_ECHTER_API_KEY_HIER"')
    print()
    sys.exit(1)

print("-" * 70)
print("Test 1: Internet-Verbindung")
print("-" * 70)

try:
    # Extrahiere Host aus URL
    from urllib.parse import urlparse
    parsed_url = urlparse(api_url)
    host = parsed_url.netloc
    
    print(f"Teste Verbindung zu {host}...")
    response = requests.get(f"https://{host}", timeout=5)
    print(f"✓ Server {host} ist erreichbar (Status: {response.status_code})")
except requests.exceptions.ConnectionError:
    print(f"✗ Kann Server {host} nicht erreichen")
    print("  Prüfen Sie Ihre Internet-Verbindung")
    sys.exit(1)
except Exception as e:
    print(f"⚠ Warnung: {e}")

print()
print("-" * 70)
print("Test 2: API-Endpunkt mit Test-Daten")
print("-" * 70)

# Test-Payload
test_payload = {
    "readings": [
        {
            "apartment_id": 1,
            "meter_type": "heat",
            "value": 100.0,
            "unit": "kWh",
            "timestamp": "2024-11-16T20:00:00Z"
        }
    ]
}

print("Sende Test-Request an API...")
print(f"URL: {api_url}")
print(f"Payload: {json.dumps(test_payload, indent=2)}")
print()

try:
    response = requests.post(
        api_url,
        json=test_payload,
        headers={
            'Content-Type': 'application/json',
            'X-API-Key': api_key
        },
        timeout=10
    )
    
    print(f"HTTP Status Code: {response.status_code}")
    print()
    
    if response.status_code == 200:
        print("✓✓✓ API-AUTHENTIFIZIERUNG ERFOLGREICH! ✓✓✓")
        print()
        try:
            result = response.json()
            print("API-Antwort:")
            print(json.dumps(result, indent=2))
        except:
            print("Response Body:")
            print(response.text)
    
    elif response.status_code == 401:
        print("✗✗✗ 401 UNAUTHORIZED - API-KEY UNGÜLTIG! ✗✗✗")
        print()
        print("Mögliche Ursachen:")
        print("  1. API-Key ist falsch")
        print("  2. API-Key ist abgelaufen")
        print("  3. API-Key hat nicht die richtigen Berechtigungen")
        print()
        print("Response Body:")
        print(response.text)
        print()
        print("Was zu tun ist:")
        print("  1. Prüfen Sie den API-Key auf dem Server/in der Dokumentation")
        print("  2. Tragen Sie den korrekten Key in /opt/smartmeter/config.json ein")
        print("  3. Stellen Sie sicher, dass der Key für diesen Endpunkt berechtigt ist")
        
    elif response.status_code == 403:
        print("✗✗✗ 403 FORBIDDEN - ZUGRIFF VERWEIGERT! ✗✗✗")
        print()
        print("Der API-Key ist gültig, aber hat keine Berechtigung für diese Aktion")
        print("Response Body:")
        print(response.text)
        
    elif response.status_code == 404:
        print("✗✗✗ 404 NOT FOUND - ENDPUNKT EXISTIERT NICHT! ✗✗✗")
        print()
        print(f"Die URL {api_url} existiert nicht auf dem Server")
        print("Prüfen Sie die API-URL in der config.json")
        
    elif response.status_code >= 500:
        print(f"✗✗✗ {response.status_code} SERVER ERROR ✗✗✗")
        print()
        print("Der Server hat einen Fehler. Das ist nicht Ihr Problem.")
        print("Response Body:")
        print(response.text)
        
    else:
        print(f"⚠ Unerwarteter Status Code: {response.status_code}")
        print("Response Body:")
        print(response.text)
    
except requests.exceptions.Timeout:
    print("✗ Timeout - Server antwortet nicht rechtzeitig")
    
except requests.exceptions.ConnectionError as e:
    print(f"✗ Verbindungsfehler: {e}")
    
except Exception as e:
    print(f"✗ Fehler: {e}")
    import traceback
    traceback.print_exc()

print()
print("=" * 70)
print("Diagnose abgeschlossen")
print("=" * 70)
