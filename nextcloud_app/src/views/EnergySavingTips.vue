<template>
    <div class="est">
        <div class="est__header">
            <h1 class="est__title">Energiespartipps</h1>
            <p class="est__intro">
                Mit diesen Tipps können Sie Ihren Energie- und Wasserverbrauch gezielt senken –
                gut für das Klima und für Ihre Nebenkosten.
            </p>
        </div>

        <div v-for="cat in categories" :key="cat.key" class="est__category">
            <div class="est__cat-header">
                <span class="est__cat-dot" :style="{ background: cat.color }" />
                <h2 class="est__cat-title">{{ cat.title }}</h2>
            </div>
            <div class="est__tips">
                <div v-for="tip in cat.tips" :key="tip.id" class="est__tip">
                    <button
                        class="est__tip-btn"
                        :class="{ 'est__tip-btn--open': openSet.has(tip.id) }"
                        :aria-expanded="openSet.has(tip.id)"
                        @click="toggle(tip.id)"
                    >
                        <span class="est__tip-title">{{ tip.title }}</span>
                        <ChevronDownIcon class="est__tip-chevron" :size="18" />
                    </button>
                    <div v-if="openSet.has(tip.id)" class="est__tip-body">
                        <p class="est__tip-text">{{ tip.body }}</p>
                        <p v-if="tip.savings" class="est__tip-savings">{{ tip.savings }}</p>
                    </div>
                </div>
            </div>
        </div>

        <div class="est__ref">
            <strong>Unabhängige Beratung:</strong>
            Die
            <a href="https://www.verbraucherzentrale-energieberatung.de/" target="_blank" rel="noopener noreferrer">Verbraucherzentrale Energieberatung</a>
            bietet kostenlose und neutrale Beratung zum Energiesparen –
            telefonisch, vor Ort und online.
        </div>
    </div>
</template>

<script setup>
import { ref } from 'vue'
import ChevronDownIcon from 'vue-material-design-icons/ChevronDown.vue'

const openSet = ref(new Set())

function toggle(id) {
    const s = new Set(openSet.value)
    s.has(id) ? s.delete(id) : s.add(id)
    openSet.value = s
}

const categories = [
    {
        key: 'heat',
        title: 'Heizung',
        color: '#e05c2c',
        tips: [
            {
                id: 'h1',
                title: 'Nachtabsenkung nutzen',
                body: 'Wer in den Nachtstunden die Heizanlage auf vollen Touren laufen lässt, verschwendet nicht nur Energie und Geld, sondern schadet auch seiner Gesundheit. Schlafexperten empfehlen Schlafzimmertemperaturen zwischen 16 und 18 °C. Eine automatische Nachtabsenkung lässt sich an modernen Thermostaten einfach programmieren – oder durch manuelles Abdrehen der Ventile vor dem Schlafengehen erreichen.',
                savings: 'Faustregel: Jedes Grad weniger Raumtemperatur spart rund 6 % Heizenergie.',
            },
            {
                id: 'h2',
                title: 'Richtiges Lüften spart Geld',
                body: 'Wer bei aufgedrehten Heizkörpern das Fenster stets einen Spaltbreit zum Lüften geöffnet hält, vergeudet kostbare Energie und kühlt dabei die Wände aus. Effizienter ist Stoßlüften: mehrmals täglich für 5–10 Minuten alle Fenster weit öffnen. So wird die Luft vollständig ausgetauscht, ohne die Wände auszukühlen. Anschließend Fenster schließen, die Heizung regelt sich selbst.',
                savings: null,
            },
            {
                id: 'h3',
                title: 'Die richtige Raumtemperatur wählen',
                body: 'Wohnzimmer und Küche benötigen ca. 20 °C, Badezimmer ca. 22 °C. In selten genutzten Räumen wie Gästezimmer oder Flur genügen 15–16 °C – vorausgesetzt, die Türen bleiben geschlossen. So lässt sich die Heizenergie gezielt dort einsetzen, wo sie wirklich gebraucht wird. Räume, die über Nacht kühler bleiben, verlieren weniger Energie.',
                savings: 'Jedes eingesparte Grad bedeutet rund 6 % weniger Heizkosten.',
            },
            {
                id: 'h4',
                title: 'Bei längerer Abwesenheit: Frostschutz reicht',
                body: 'Wer seine Wohnung für mehrere Tage verlässt, braucht nicht zu heizen. Mauerwerk und Möbel halten ohne künstliche Wärme problemlos aus, solange die Temperatur nicht unter den Gefrierpunkt fällt. Thermostatventile auf Stufe 1 (ca. 12 °C) stellen – das schützt vor Frost und Rohrschäden und spart gleichzeitig erheblich Energie.',
                savings: null,
            },
            {
                id: 'h5',
                title: 'Heizkörper regelmäßig entlüften',
                body: 'Wer seinen Heizkörper regelmäßig entlüftet, sorgt dafür, dass sich keine Luftbläschen ansammeln. Sogenannte Luftpolster behindern die Wärmeübertragung erheblich: Der Heizkörper bleibt oben kalt, obwohl er auf voller Stufe läuft. Das Entlüften dauert wenige Minuten – einfach den Entlüftungsschlüssel drehen, bis nur noch Wasser austritt. Am besten zu Beginn der Heizsaison durchführen.',
                savings: null,
            },
            {
                id: 'h6',
                title: 'Keine Möbel vor den Heizkörpern',
                body: 'Sofas, Vorhänge oder Regale direkt vor dem Heizkörper blockieren die Wärmeabgabe in den Raum. Die Wärme staut sich hinter dem Möbelstück, der Heizkörper muss länger und heißer laufen als nötig. Ein Abstand von mindestens 30 cm zum Heizkörper sorgt für eine gleichmäßige Wärmeverteilung im Raum.',
                savings: null,
            },
            {
                id: 'h7',
                title: 'Wäsche nicht auf der Heizung trocknen',
                body: 'Trocknen Sie feuchte Wäsche nie direkt auf dem Heizkörper. Die erzeugte Wärme kann dann nicht mehr in den Raum gelangen. Zudem steigt die Luftfeuchtigkeit stark an, was das Schimmelrisiko erhöht. Besser: Wäscheständer aufstellen, Fenster öffnen und kurz stoßlüften.',
                savings: null,
            },
        ],
    },
    {
        key: 'water_hot',
        title: 'Warmwasser',
        color: '#e0952c',
        tips: [
            {
                id: 'w1',
                title: 'Duschen statt Baden',
                body: 'Ein Vollbad verbraucht im Schnitt 150–180 Liter Wasser, das zum größten Teil erwärmt werden muss. Eine fünfminütige Dusche benötigt hingegen nur rund 50–65 Liter. Neben dem Wasserverbrauch ist auch die benötigte Energie zur Erwärmung ein wesentlicher Kostenfaktor auf der Heizkostenabrechnung.',
                savings: 'Wer täglich badet und auf Duschen umstellt, spart im Jahr mehrere Hundert Liter Warmwasser.',
            },
            {
                id: 'w2',
                title: 'Beim Kochen Wasser sparen',
                body: 'Beim Kochen lässt sich mit einfachen Mitteln Energie und Wasser sparen: Immer einen Deckel auf den Topf legen – das verkürzt die Kochzeit erheblich und reduziert den Energieverbrauch. Nudelwasser im Wasserkocher vorheizen und nur so viel erhitzen, wie wirklich benötigt wird. Beim Wasserkocher selbst: nie mehr Wasser einfüllen als nötig.',
                savings: null,
            },
            {
                id: 'w3',
                title: 'Tropfende Armaturen sofort reparieren lassen',
                body: 'Ein undichter Wasserhahn klingt harmlos, ist aber kostspielig: Verliert eine defekte Armatur in der Sekunde einen Tropfen, sind das rund 2.500 Liter Wasser im Jahr – davon oft ein erheblicher Teil Warmwasser. Defekte Armaturen sollten umgehend dem Vermieter gemeldet und durch eine Fachkraft repariert werden.',
                savings: null,
            },
        ],
    },
    {
        key: 'water_cold',
        title: 'Kaltwasser',
        color: '#2c82c9',
        tips: [
            {
                id: 'c1',
                title: 'Regenwasser für Pflanzen nutzen',
                body: 'Trinkwasser ist ein kostbares und regional begrenztes Gut. Beim Gießen von Pflanzen auf Balkon oder im Garten lässt sich problemlos auf gesammeltes Regenwasser zurückgreifen. Eine einfache Regentonne ist günstig in der Anschaffung und amortisiert sich schnell über die eingesparten Wasserkosten.',
                savings: null,
            },
            {
                id: 'c2',
                title: 'Wasser beim Zähneputzen abdrehen',
                body: 'Wer den Wasserhahn beim Zähneputzen laufen lässt, verbraucht in zwei Minuten bis zu 12 Liter Wasser. Wer ihn zwischendurch abdreht, spart pro Person und Jahr mehrere Tausend Liter Trinkwasser. Dasselbe gilt beim Einschäumen der Hände, Rasieren oder Geschirrspülen von Hand.',
                savings: null,
            },
            {
                id: 'c3',
                title: 'Geschirrspüler und Waschmaschine vollständig befüllen',
                body: 'Moderne Geschirrspüler und Waschmaschinen sind sehr effizient – aber nur, wenn sie vollständig befüllt werden. Ein halb leerer Geschirrspüler verbraucht genauso viel Wasser wie ein voller. Das Eco-Programm wählen: Es dauert länger, spart aber deutlich mehr Energie als Kurzprogramme.',
                savings: null,
            },
        ],
    },
]
</script>

<style scoped>
.est {
    max-width: 720px;
    margin: 0 auto;
    padding: 24px 16px 48px;
}

.est__header {
    margin-bottom: 32px;
}

.est__title {
    font-size: 1.5em;
    font-weight: 700;
    margin: 0 0 8px;
    color: var(--color-main-text);
}

.est__intro {
    color: var(--color-text-maxcontrast);
    margin: 0;
    line-height: 1.6;
}

.est__category {
    margin-bottom: 28px;
}

.est__cat-header {
    display: flex;
    align-items: center;
    gap: 10px;
    margin-bottom: 10px;
}

.est__cat-dot {
    width: 10px;
    height: 10px;
    border-radius: 50%;
    flex-shrink: 0;
}

.est__cat-title {
    font-size: 0.85em;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    color: var(--color-text-maxcontrast);
    margin: 0;
}

.est__tips {
    display: flex;
    flex-direction: column;
    gap: 6px;
}

.est__tip {
    background: var(--color-main-background);
    border: 1px solid var(--color-border);
    border-radius: var(--border-radius-large);
    overflow: hidden;
}

.est__tip-btn {
    width: 100%;
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 14px 16px;
    background: none;
    border: none;
    cursor: pointer;
    text-align: left;
    color: var(--color-main-text);
    font-size: 0.9em;
    font-weight: 600;
    line-height: 1.4;
}

.est__tip-btn:hover {
    background: var(--color-background-hover);
}

.est__tip-title {
    flex: 1;
}

.est__tip-chevron {
    flex-shrink: 0;
    color: var(--color-text-maxcontrast);
    transition: transform 0.18s ease;
}

.est__tip-btn--open .est__tip-chevron {
    transform: rotate(180deg);
}

.est__tip-body {
    padding: 0 16px 16px;
    border-top: 1px solid var(--color-border);
}

.est__tip-text {
    margin: 12px 0 0;
    font-size: 0.88em;
    line-height: 1.6;
    color: var(--color-main-text);
}

.est__tip-savings {
    margin: 10px 0 0;
    padding: 8px 12px;
    background: var(--color-background-dark);
    border-radius: var(--border-radius);
    font-size: 0.82em;
    color: var(--color-text-maxcontrast);
    font-style: italic;
}

.est__ref {
    margin-top: 32px;
    padding: 16px 20px;
    background: var(--color-main-background);
    border: 1px solid var(--color-border);
    border-radius: var(--border-radius-large);
    font-size: 0.88em;
    line-height: 1.6;
    color: var(--color-main-text);
}

.est__ref a {
    color: var(--color-primary-element);
    text-decoration: underline;
}
</style>
