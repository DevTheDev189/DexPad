<script setup lang="ts">
import { computed } from 'vue';

const props = withDefaults(
  defineProps<{
    modelValue: number;
    min: number;
    max: number;
    step?: number;
    disabled?: boolean;
  }>(),
  {
    step: 1,
    disabled: false,
  }
);

const emit = defineEmits<{
  (e: 'update:modelValue', value: number): void;
}>();

const fillPercent = computed(() => {
  const span = props.max - props.min;
  if (span <= 0) return 0;
  return Math.max(0, Math.min(100, ((props.modelValue - props.min) / span) * 100));
});

const handleInput = (e: Event) => {
  const val = parseFloat((e.target as HTMLInputElement).value);
  if (!Number.isNaN(val)) {
    emit('update:modelValue', val);
  }
};
</script>

<template>
  <div class="glass-slider-wrap" :class="{ 'is-disabled': disabled }">
    <!-- Frosted Glass Capsule Rail -->
    <div class="glass-slider-rail">
      <div
        class="glass-slider-fill"
        :style="{ width: `${fillPercent}%` }"
      ></div>
    </div>

    <!-- Floating Tactile Glass Thumb -->
    <div
      class="glass-slider-thumb"
      :style="{ left: `${fillPercent}%` }"
    ></div>

    <!-- Native Accessible Range Input Overlay -->
    <input
      type="range"
      class="glass-slider-native"
      :min="min"
      :max="max"
      :step="step"
      :value="modelValue"
      :disabled="disabled"
      @input="handleInput"
    />
  </div>
</template>

<style scoped>
.glass-slider-wrap {
  position: relative;
  width: 100%;
  height: 24px;
  display: flex;
  align-items: center;
  user-select: none;
}

.glass-slider-wrap.is-disabled {
  opacity: 0.45;
  pointer-events: none;
}

.glass-slider-rail {
  position: relative;
  width: 100%;
  height: 10px;
  border-radius: 9999px;
  background: var(--range-rail-bg, rgba(255, 255, 255, 0.16));
  border: 1px solid var(--glass-border-subtle);
  box-shadow: inset 0 1px 2px rgba(0, 0, 0, 0.12);
  overflow: hidden;
  pointer-events: none;
}

.glass-slider-fill {
  height: 100%;
  border-radius: 9999px;
  background: var(--selected-surface);
  border-right: 1.5px solid var(--accent-custom);
  box-shadow: inset 0 1px 1px rgba(255, 255, 255, 0.36);
  transition: width 0.04s linear;
}

.glass-slider-thumb {
  position: absolute;
  top: 50%;
  width: 20px;
  height: 20px;
  border-radius: 50%;
  transform: translate(-50%, -50%);
  background: #ffffff;
  border: 2px solid var(--accent-custom);
  box-shadow:
    0 2px 6px rgba(0, 0, 0, 0.24),
    0 0 0 1px rgba(var(--accent-custom-rgb, 125, 211, 252), 0.25);
  pointer-events: none;
  transition: transform 0.15s cubic-bezier(0.16, 1, 0.3, 1), box-shadow 0.15s ease;
}

.glass-slider-wrap:hover .glass-slider-thumb,
.glass-slider-native:focus-visible ~ .glass-slider-thumb,
.glass-slider-wrap:active .glass-slider-thumb {
  transform: translate(-50%, -50%) scale(1.14);
  box-shadow:
    0 3px 10px rgba(0, 0, 0, 0.28),
    0 0 14px rgba(var(--accent-custom-rgb, 125, 211, 252), 0.60);
}

.glass-slider-native {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  margin: 0;
  opacity: 0;
  cursor: pointer;
  z-index: 2;
}

.glass-slider-native:focus-visible + .glass-slider-thumb,
.glass-slider-wrap:has(.glass-slider-native:focus-visible) .glass-slider-rail {
  outline: 2px solid var(--accent-custom);
  outline-offset: 3px;
}
</style>
