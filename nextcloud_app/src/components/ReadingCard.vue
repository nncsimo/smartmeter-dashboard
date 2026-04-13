<template>
    <div class="reading-card" :class="`reading-card--${typeClass}`">
        <div class="reading-card__icon">
            <component :is="icon" :size="28" />
        </div>
        <div class="reading-card__body">
            <div class="reading-card__label">{{ label }}</div>
            <div class="reading-card__value">
                {{ formattedValue }}
                <span class="reading-card__unit">{{ unit }}</span>
            </div>
            <div class="reading-card__time">{{ formattedTime }}</div>
        </div>
    </div>
</template>

<script setup>
import { computed } from 'vue'
import FireIcon from 'vue-material-design-icons/Fire.vue'
import WaterIcon from 'vue-material-design-icons/Water.vue'
import WaterPumpIcon from 'vue-material-design-icons/WaterPump.vue'

const props = defineProps({
    reading: {
        type: Object,
        required: true,
    },
})

const typeMap = {
    heat:      { label: 'Wärme',       unit: 'kWh',  icon: FireIcon,      cls: 'heat' },
    coldwater: { label: 'Kaltwasser',  unit: 'm³',   icon: WaterIcon,     cls: 'cold' },
    hotwater:  { label: 'Warmwasser',  unit: 'm³',   icon: WaterPumpIcon, cls: 'hot' },
}

const meta = computed(() => typeMap[props.reading.meter_type] ?? { label: props.reading.meter_type, unit: '', icon: WaterIcon, cls: 'default' })
const label = computed(() => meta.value.label)
const unit = computed(() => meta.value.unit)
const icon = computed(() => meta.value.icon)
const typeClass = computed(() => meta.value.cls)

const formattedValue = computed(() => {
    const v = props.reading.value ?? 0
    return unit.value === 'kWh' ? v.toFixed(1) : v.toFixed(3)
})

const formattedTime = computed(() => {
    if (!props.reading.timestamp) return ''
    return new Date(props.reading.timestamp).toLocaleString('de-DE', {
        day: '2-digit', month: '2-digit', year: 'numeric',
        hour: '2-digit', minute: '2-digit',
    })
})
</script>

<style scoped>
.reading-card {
    display: flex;
    align-items: center;
    gap: 16px;
    padding: 16px 20px;
    background: var(--color-main-background);
    border: 1px solid var(--color-border);
    border-radius: var(--border-radius-large);
    border-left: 4px solid var(--color-border);
}

.reading-card--heat   { border-left-color: #e05c2c; }
.reading-card--cold   { border-left-color: #2c82c9; }
.reading-card--hot    { border-left-color: #e0952c; }

.reading-card__icon {
    opacity: 0.7;
}

.reading-card--heat .reading-card__icon   { color: #e05c2c; }
.reading-card--cold .reading-card__icon   { color: #2c82c9; }
.reading-card--hot  .reading-card__icon   { color: #e0952c; }

.reading-card__label {
    font-size: 0.8em;
    color: var(--color-text-maxcontrast);
    text-transform: uppercase;
    letter-spacing: 0.05em;
}

.reading-card__value {
    font-size: 1.5em;
    font-weight: 600;
    line-height: 1.2;
}

.reading-card__unit {
    font-size: 0.6em;
    font-weight: 400;
    color: var(--color-text-maxcontrast);
    margin-left: 2px;
}

.reading-card__time {
    font-size: 0.75em;
    color: var(--color-text-maxcontrast);
    margin-top: 2px;
}
</style>
