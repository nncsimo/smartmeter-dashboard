<template>
    <div class="legal">
        <div class="legal__tabs" role="tablist">
            <button
                v-for="tab in tabs"
                :key="tab.id"
                class="legal__tab"
                :class="{ 'legal__tab--active': activeTab === tab.id }"
                role="tab"
                :aria-selected="activeTab === tab.id"
                @click="activeTab = tab.id"
            >
                {{ tab.label }}
            </button>
        </div>

        <div class="legal__content">
            <!-- ── Impressum ─────────────────────────────────────────────── -->
            <template v-if="activeTab === 'impressum'">
                <h1 class="legal__heading">Impressum</h1>
                <p class="legal__note">
                    Angaben gemäß § 5 DDG.
                </p>
                <p v-if="!legalComplete" class="legal__note">
                    Die Angaben des Betreibers sind unvollständig. Bitte ergänzen Sie
                    „smartmeter_legal“ in der config.php von Nextcloud.
                </p>

                <h2 class="legal__subheading">Anbieter</h2>
                <p>
                    {{ legal.name }}<br>
                    <template v-if="legal.representative">vertreten durch {{ legal.representative }}<br></template>
                    {{ legal.street }}<br>
                    {{ legal.city }}
                </p>
                <p>
                    <template v-if="legal.phone">Telefon: {{ legal.phone }}<br></template>
                    E-Mail: {{ legal.email }}
                </p>

                <h2 class="legal__subheading">Verantwortlich für den Inhalt</h2>
                <p>
                    {{ legal.representative || legal.name }}<br>
                    {{ legal.street }}<br>
                    {{ legal.city }}
                </p>

                <h2 class="legal__subheading">Haftungshinweis</h2>
                <p>
                    Trotz sorgfältiger inhaltlicher Kontrolle übernehmen wir keine Haftung für die
                    Inhalte externer Links. Für den Inhalt der verlinkten Seiten sind ausschließlich
                    deren Betreiber verantwortlich.
                </p>
                <p>
                    Die auf dieser Plattform dargestellten Verbrauchsdaten werden aus den Fernablesedaten
                    der installierten Messtechnik berechnet. Sie dienen der unterjährigen Information
                    gemäß § 6b Heizkostenverordnung (HKVO) und stellen keine verbindliche
                    Abrechnungsgrundlage dar. Maßgeblich ist ausschließlich die jährliche Heizkostenabrechnung.
                </p>

                <h2 class="legal__subheading">Urheberrecht</h2>
                <p>
                    Die durch den Betreiber erstellten Inhalte und Werke auf diesen Seiten unterliegen
                    dem deutschen Urheberrecht. Die Vervielfältigung, Bearbeitung, Verbreitung und jede
                    Art der Verwertung außerhalb der Grenzen des Urheberrechts bedürfen der schriftlichen
                    Zustimmung des jeweiligen Autors bzw. Erstellers.
                </p>
            </template>

            <!-- ── Datenschutz ──────────────────────────────────────────── -->
            <template v-if="activeTab === 'datenschutz'">
                <h1 class="legal__heading">Datenschutzhinweise</h1>
                <p class="legal__note">
                    Stand: {{ currentYear }}. Diese Hinweise beziehen sich ausschließlich auf die
                    Smartmeter-App und nicht auf weitere Dienste der Nextcloud-Instanz.
                </p>

                <h2 class="legal__subheading">I. Verantwortlicher</h2>
                <p>
                    Verantwortlich für die Datenverarbeitung im Sinne der Datenschutz-Grundverordnung
                    (DSGVO) ist der Betreiber dieser Nextcloud-Instanz:
                </p>
                <p>
                    {{ legal.name }}<br>
                    <template v-if="legal.representative">vertreten durch {{ legal.representative }}<br></template>
                    {{ legal.street }}<br>
                    {{ legal.city }}<br>
                    E-Mail: {{ legal.email }}
                </p>

                <h2 class="legal__subheading">II. Welche Daten werden verarbeitet?</h2>
                <p>
                    Diese App verarbeitet ausschließlich die folgenden Datenkategorien:
                </p>
                <ul class="legal__list">
                    <li>
                        <strong>Nextcloud-Zugangsdaten</strong> (Benutzername, Anzeigename): werden
                        ausschließlich durch Nextcloud selbst verwaltet und dienen der Zugriffskontrolle.
                        Die App speichert keine eigenen Passwörter.
                    </li>
                    <li>
                        <strong>Verbrauchsdaten</strong>: Messwerte der installierten Wärme-, Warmwasser-
                        und Kaltwasserzähler (Einheiten, kWh, m³), Ablesedaten sowie daraus berechnete
                        monatliche Verbräuche.
                    </li>
                    <li>
                        <strong>Zählermetadaten</strong>: Zählertyp, interne Zähler-ID und zugeordnete
                        Nutzeinheit.
                    </li>
                </ul>
                <p>
                    Es werden keine Nutzungsprofile erstellt, keine Cookies durch die App selbst gesetzt
                    und keine Daten an Dritte weitergegeben. Alle Daten verbleiben auf dem Server des
                    Betreibers.
                </p>

                <h2 class="legal__subheading">III. Zweck und Rechtsgrundlage der Verarbeitung</h2>
                <p>
                    Die Verarbeitungszwecke und die jeweiligen Rechtsgrundlagen sind:
                </p>
                <ul class="legal__list">
                    <li>
                        <strong>Erfüllung der gesetzlichen Informationspflichten</strong> nach § 6b
                        Heizkostenverordnung (HKVO): unterjährige Bereitstellung von Verbrauchsinformationen
                        für Nutzer von Wohn- und Gewerbeeinheiten.
                        Rechtsgrundlage: Art. 6 Abs. 1 lit. c DSGVO.
                    </li>
                    <li>
                        <strong>Durchführung des Mietverhältnisses</strong> und Erfüllung
                        nebenkostenrechtlicher Pflichten.
                        Rechtsgrundlage: Art. 6 Abs. 1 lit. b DSGVO.
                    </li>
                    <li>
                        <strong>Berechtigtes Interesse</strong> an der transparenten Information der
                        Nutzer über ihren Energieverbrauch zur Förderung ressourcenschonenden Verhaltens.
                        Rechtsgrundlage: Art. 6 Abs. 1 lit. f DSGVO.
                    </li>
                </ul>

                <h2 class="legal__subheading">IV. Speicherdauer</h2>
                <p>
                    Verbrauchsdaten werden so lange gespeichert, wie dies zur Erfüllung der gesetzlichen
                    Aufbewahrungspflichten erforderlich ist, mindestens jedoch für den Zeitraum des
                    bestehenden Miet- oder Nutzungsverhältnisses zuzüglich der gesetzlich
                    vorgeschriebenen Aufbewahrungsfristen (in der Regel 10 Jahre gemäß § 147 AO).
                </p>

                <h2 class="legal__subheading">V. Ihre Rechte als betroffene Person</h2>
                <p>
                    Sie haben gegenüber dem Verantwortlichen folgende Rechte hinsichtlich der Sie
                    betreffenden personenbezogenen Daten:
                </p>
                <ul class="legal__list">
                    <li><strong>Auskunftsrecht</strong> (Art. 15 DSGVO)</li>
                    <li><strong>Recht auf Berichtigung</strong> unrichtiger Daten (Art. 16 DSGVO)</li>
                    <li>
                        <strong>Recht auf Löschung</strong>, soweit keine gesetzlichen
                        Aufbewahrungspflichten entgegenstehen (Art. 17 DSGVO)
                    </li>
                    <li><strong>Recht auf Einschränkung der Verarbeitung</strong> (Art. 18 DSGVO)</li>
                    <li><strong>Recht auf Datenübertragbarkeit</strong> (Art. 20 DSGVO)</li>
                    <li>
                        <strong>Widerspruchsrecht</strong> gegen die Verarbeitung auf Basis berechtigter
                        Interessen (Art. 21 DSGVO)
                    </li>
                </ul>
                <p>
                    Zur Ausübung Ihrer Rechte wenden Sie sich bitte an den oben genannten Verantwortlichen.
                    Sie haben außerdem das Recht, sich bei der zuständigen Datenschutzaufsichtsbehörde
                    über die Verarbeitung Ihrer personenbezogenen Daten zu beschweren.
                </p>

                <h2 class="legal__subheading">VI. Keine automatisierte Entscheidungsfindung</h2>
                <p>
                    Es findet keine automatisierte Entscheidungsfindung einschließlich Profiling im
                    Sinne von Art. 22 DSGVO statt.
                </p>

                <h2 class="legal__subheading">VII. Technische Sicherheit</h2>
                <p>
                    Die Plattform ist auf einem selbst betriebenen Server gehostet. Der Zugriff auf
                    die App ist ausschließlich über ein authentifiziertes Nextcloud-Konto möglich.
                    Die Kommunikation zwischen Client und Server sollte durch TLS/HTTPS abgesichert
                    sein. Es werden keine externen Dienste, Tracking-Skripte oder Content-Delivery-
                    Netzwerke eingebunden.
                </p>
            </template>

            <!-- ── Nutzungsbedingungen ──────────────────────────────────── -->
            <template v-if="activeTab === 'nutzung'">
                <h1 class="legal__heading">Nutzungsbedingungen</h1>
                <p class="legal__note">
                    Stand: {{ currentYear }}
                </p>

                <h2 class="legal__subheading">1. Geltungsbereich</h2>
                <p>
                    Diese Nutzungsbedingungen gelten für die Smartmeter-App (nachfolgend „App"),
                    die als Nextcloud-Applikation durch den Betreiber der Liegenschaft
                    (nachfolgend „Betreiber") bereitgestellt wird. Die App dient der unterjährigen
                    Bereitstellung von Verbrauchsinformationen gemäß § 6b der Heizkostenverordnung
                    (HKVO).
                </p>

                <h2 class="legal__subheading">2. Zugang und Authentifizierung</h2>
                <p>
                    Der Zugang zur App erfolgt ausschließlich über ein bestehendes Nextcloud-Benutzerkonto.
                    Es ist keine gesonderte Registrierung erforderlich. Der Betreiber richtet die
                    Zugangsberechtigung entsprechend dem Miet- oder Nutzungsverhältnis ein.
                    Zugangsdaten sind vertraulich zu behandeln und dürfen nicht an Dritte
                    weitergegeben werden.
                </p>

                <h2 class="legal__subheading">3. Art und Umfang der bereitgestellten Informationen</h2>
                <p>
                    Die App stellt Ihnen folgende Informationen zur Verfügung:
                </p>
                <ul class="legal__list">
                    <li>Unterjährige Verbrauchsinformationen (uVI) für Wärme, Warmwasser und
                        Kaltwasser gemäß § 6b HKVO</li>
                    <li>Monatliche und jahresbezogene Verbrauchsübersichten</li>
                    <li>Vergleichswerte auf Basis der DIN 94680 (Gradtagszahlen) als
                        Orientierungsgröße</li>
                    <li>Historische Verbrauchsdaten im Rahmen der gespeicherten Messwerte</li>
                </ul>
                <p>
                    Die Daten werden aus den Fernablesewerten der installierten Messtechnik
                    berechnet und können von den für die Abrechnung verwendeten Werten geringfügig
                    abweichen.
                </p>

                <h2 class="legal__subheading">4. Hinweis zur Verbindlichkeit der Daten</h2>
                <p>
                    Die in der App dargestellten Verbrauchswerte dienen ausschließlich der
                    vorläufigen Information und Orientierung. Sie sind nicht verbindlich und ersetzen
                    nicht die jährliche Heizkostenabrechnung. Verlässliche und rechtlich maßgebliche
                    Verbrauchsdaten entnehmen Sie bitte der jährlichen Betriebskostenabrechnung
                    Ihres Vermieters bzw. der Hausverwaltung.
                </p>

                <h2 class="legal__subheading">5. Verfügbarkeit und Haftung</h2>
                <p>
                    Der Betreiber bemüht sich, die App möglichst fehlerfrei und kontinuierlich
                    bereitzustellen. Ein Anspruch auf ununterbrochene Verfügbarkeit besteht nicht.
                    Wartungsarbeiten, technische Störungen oder fehlende Fernablesedaten können dazu
                    führen, dass Informationen vorübergehend nicht oder unvollständig verfügbar sind.
                </p>
                <p>
                    Eine Haftung für die Richtigkeit, Vollständigkeit oder Aktualität der
                    dargestellten Verbrauchsdaten ist ausgeschlossen, soweit der Betreiber nicht
                    vorsätzlich oder grob fahrlässig gehandelt hat. Dies gilt insbesondere für
                    Abweichungen, die durch Messtoleranzen, Übertragungsfehler oder fehlerhafte
                    Zählerwerte entstehen.
                </p>

                <h2 class="legal__subheading">6. Beendigung des Zugangs</h2>
                <p>
                    Der Zugang zur App endet automatisch mit Beendigung des Miet- oder
                    Nutzungsverhältnisses und der damit verbundenen Löschung des Nextcloud-Kontos.
                    Der Betreiber ist berechtigt, den Zugang bei Verstößen gegen diese
                    Nutzungsbedingungen oder bei Beendigung des Vertragsverhältnisses mit dem
                    Gebäudeeigentümer zu sperren. Die gesetzlichen Informationspflichten aus der
                    HKVO bleiben davon unberührt.
                </p>

                <h2 class="legal__subheading">7. Änderungen dieser Nutzungsbedingungen</h2>
                <p>
                    Der Betreiber behält sich vor, diese Nutzungsbedingungen bei wesentlichen
                    Änderungen der rechtlichen oder technischen Grundlagen anzupassen. Über
                    wesentliche Änderungen werden die Nutzer informiert.
                </p>

                <h2 class="legal__subheading">8. Anwendbares Recht und Gerichtsstand</h2>
                <p>
                    Es gilt das Recht der Bundesrepublik Deutschland. Gerichtsstand ist, soweit
                    gesetzlich zulässig, der Sitz des Betreibers.
                </p>
            </template>
        </div>
    </div>
</template>

<script setup>
import { inject, ref } from 'vue'

const currentYear = new Date().getFullYear()

const tabs = [
    { id: 'impressum',   label: 'Impressum' },
    { id: 'datenschutz', label: 'Datenschutz' },
    { id: 'nutzung',     label: 'Nutzungsbedingungen' },
]

const activeTab = ref('impressum')

const legal = inject('legal', {})
const legalComplete = ['name', 'street', 'city', 'email'].every((key) => legal[key])
</script>

<style scoped>
.legal {
    max-width: 720px;
    margin: 0 auto;
    padding: 24px 16px 48px;
}

.legal__tabs {
    display: flex;
    gap: 4px;
    margin-bottom: 24px;
    border-bottom: 2px solid var(--color-border);
    padding-bottom: 0;
}

.legal__tab {
    padding: 8px 16px;
    background: none;
    border: none;
    border-bottom: 2px solid transparent;
    margin-bottom: -2px;
    cursor: pointer;
    font-size: 0.88em;
    font-weight: 600;
    color: var(--color-text-maxcontrast);
    border-radius: var(--border-radius) var(--border-radius) 0 0;
    transition: color 0.15s, border-color 0.15s;
}

.legal__tab:hover {
    color: var(--color-main-text);
    background: var(--color-background-hover);
}

.legal__tab--active {
    color: var(--color-primary-element);
    border-bottom-color: var(--color-primary-element);
}

.legal__content {
    color: var(--color-main-text);
    line-height: 1.7;
}

.legal__heading {
    font-size: 1.4em;
    font-weight: 700;
    margin: 0 0 8px;
}

.legal__note {
    background: var(--color-background-dark);
    border-left: 3px solid var(--color-border-dark);
    padding: 10px 14px;
    margin: 0 0 24px;
    font-size: 0.85em;
    color: var(--color-text-maxcontrast);
    border-radius: 0 var(--border-radius) var(--border-radius) 0;
}

.legal__subheading {
    font-size: 1em;
    font-weight: 700;
    margin: 24px 0 8px;
    color: var(--color-main-text);
}

.legal__content p {
    margin: 0 0 12px;
    font-size: 0.9em;
}

.legal__list {
    margin: 0 0 12px 0;
    padding-left: 20px;
    font-size: 0.9em;
}

.legal__list li {
    margin-bottom: 6px;
    line-height: 1.6;
}
</style>
