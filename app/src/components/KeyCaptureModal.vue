<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from 'vue';
import type {
  ActivatorType,
  ButtonBinding,
  ControllerControlId,
  SubBinding,
} from '../types/keymap';
import { formatKeyCodeLabel, formatSubBindingSummary } from '../types/keymap';
import type { PlatformLegendMode } from '../types/controllers';
import CosmicIcon from './CosmicIcon.vue';
import ControllerButtonIcon from './ControllerButtonIcon.vue';
import GlassSlider from './GlassSlider.vue';

const props = withDefaults(
  defineProps<{
    controlId: ControllerControlId;
    platformMode?: PlatformLegendMode;
    currentBinding?: ButtonBinding;
  }>(),
  {
    platformMode: 'xbox',
  }
);

const emit = defineEmits<{
  (e: 'captured', binding: ButtonBinding): void;
  (e: 'close'): void;
}>();

const capturedLabel = ref('Press any key, mouse button, or scroll...');
const capturedBinding = ref<ButtonBinding | null>(null);
const selectedMediaCode = ref('');

// Tier 2 contextual controls
const scrollMode = ref<'once' | 'repeat'>('once');
const scrollRepeatMs = ref<number>(180);
const turboMode = ref<'hold' | 'turbo'>('hold');
const turboHz = ref<number>(10);
const comboMode = ref<boolean>(false);
const comboCodes = ref<string[]>([]);
const triggerThresholdPct = ref<number>(47); // 47% ~= 120 / 255

// Tier 3 progressive disclosure: Activators, Tap/Hold, Fn Shift Layer
const showAdvanced = ref<boolean>(false);
const activator = ref<ActivatorType>('normal');
const holdMs = ref<number>(260);
const holdBinding = ref<SubBinding | null>(null);
const shiftBinding = ref<SubBinding | null>(null);
const captureTarget = ref<'primary' | 'hold' | 'shift'>('primary');

const isTriggerControl = computed(() => props.controlId === 'l2' || props.controlId === 'r2');
const turboRepeatMs = computed(() => Math.round(1000 / turboHz.value));

const canApply = computed(() => {
  if (activator.value === 'fn_modifier') return true;
  if (capturedBinding.value && capturedBinding.value.type !== 'none') return true;
  if (shiftBinding.value && shiftBinding.value.type !== 'none') return true;
  return false;
});

const advancedSummaryBadge = computed(() => {
  const parts: string[] = [];
  if (activator.value === 'toggle') parts.push('Toggle');
  else if (activator.value === 'tap_hold') parts.push('Tap/Hold');
  else if (activator.value === 'fn_modifier') parts.push('Fn Key');
  if (shiftBinding.value && shiftBinding.value.type !== 'none' && activator.value !== 'fn_modifier') {
    parts.push('+Fn');
  }
  return parts.length > 0 ? parts.join(' · ') : 'Normal';
});

const syncComboBinding = () => {
  if (comboCodes.value.length === 0) {
    capturedBinding.value = null;
    capturedLabel.value = comboMode.value
      ? 'Press up to 4 keys to build a combo...'
      : 'Press any key, mouse button, or scroll...';
    return;
  }
  const codes = [...comboCodes.value];
  capturedLabel.value = codes.map(formatKeyCodeLabel).join(' + ');
  capturedBinding.value = {
    type: 'key',
    code: codes[0],
    codes: codes.length > 1 ? codes : undefined,
    repeat_ms: turboMode.value === 'hold' ? 0 : turboRepeatMs.value,
  };
};

const setComboMode = (enabled: boolean) => {
  comboMode.value = enabled;
  if (!enabled && comboCodes.value.length > 1) {
    comboCodes.value = [comboCodes.value[0]];
    syncComboBinding();
  } else if (enabled && capturedBinding.value?.type !== 'key') {
    comboCodes.value = [];
    syncComboBinding();
  }
};

const removeComboKey = (idx: number) => {
  comboCodes.value.splice(idx, 1);
  syncComboBinding();
};

const clearComboKeys = () => {
  comboCodes.value = [];
  syncComboBinding();
};

const initFromCurrentBinding = () => {
  const b = props.currentBinding;
  if (!b) return;

  if (isTriggerControl.value && b.threshold && b.threshold > 0) {
    triggerThresholdPct.value = Math.max(15, Math.min(95, Math.round((b.threshold / 255) * 100)));
  }

  activator.value = b.activator || 'normal';
  holdMs.value = b.hold_ms && b.hold_ms >= 150 ? Math.min(600, b.hold_ms) : 260;
  holdBinding.value = b.hold_binding && b.hold_binding.type !== 'none' ? { ...b.hold_binding } : null;
  shiftBinding.value = b.shift_binding && b.shift_binding.type !== 'none' ? { ...b.shift_binding } : null;

  if (activator.value !== 'normal' || shiftBinding.value) {
    showAdvanced.value = true;
  }

  if (b.type === 'none') return;
  if (b.type === 'mouse_scroll') {
    const dir = (b.delta ?? 0) >= 0 ? 1 : -1;
    capturedLabel.value = dir > 0 ? 'Mouse Scroll Up' : 'Mouse Scroll Down';
    const rpt = b.repeat_ms ?? 0;
    scrollMode.value = rpt === 0 ? 'once' : 'repeat';
    scrollRepeatMs.value = rpt > 0 ? Math.max(50, Math.min(500, rpt)) : 180;
    capturedBinding.value = { ...b, delta: dir, repeat_ms: rpt };
  } else if (b.type === 'key' && (b.code || (b.codes && b.codes.length > 0))) {
    const list = b.codes && b.codes.length > 0 ? [...b.codes] : b.code ? [b.code] : [];
    comboCodes.value = list.slice(0, 4);
    comboMode.value = comboCodes.value.length > 1;
    const rpt = b.repeat_ms ?? 0;
    turboMode.value = rpt > 0 ? 'turbo' : 'hold';
    if (rpt > 0) {
      turboHz.value = Math.max(2, Math.min(25, Math.round(1000 / rpt)));
    }
    syncComboBinding();
  } else if (b.type === 'mouse_button' && b.code) {
    capturedLabel.value = `Mouse: ${b.code.replace(/^MOUSE_/, '')}`;
    const rpt = b.repeat_ms ?? 0;
    turboMode.value = rpt > 0 ? 'turbo' : 'hold';
    if (rpt > 0) {
      turboHz.value = Math.max(2, Math.min(25, Math.round(1000 / rpt)));
    }
    capturedBinding.value = { ...b, repeat_ms: rpt };
  } else if (b.type === 'consumer_control' && b.code) {
    selectedMediaCode.value = b.code;
    capturedLabel.value = `Media: ${b.code.replace(/^MEDIA_/, '').replace(/_/g, ' ')}`;
    capturedBinding.value = { ...b };
  }
};

const MEDIA_ACTIONS = [
  { label: 'Volume Up', code: 'MEDIA_VOLUME_UP' },
  { label: 'Volume Down', code: 'MEDIA_VOLUME_DOWN' },
  { label: 'Mute Audio', code: 'MEDIA_MUTE' },
  { label: 'Play / Pause', code: 'MEDIA_PLAY_PAUSE' },
  { label: 'Next Track', code: 'MEDIA_NEXT_TRACK' },
  { label: 'Previous Track', code: 'MEDIA_PREV_TRACK' },
  { label: 'Brightness Up', code: 'MEDIA_BRIGHTNESS_UP' },
  { label: 'Brightness Down', code: 'MEDIA_BRIGHTNESS_DOWN' },
];

const platformDisplayName = computed(() => {
  if (props.platformMode === 'playstation') return 'PlayStation';
  if (props.platformMode === 'nintendo') return 'Nintendo';
  return 'Xbox';
});

const formattedControlName = computed(() => {
  const id = props.controlId;
  const p = props.platformMode;
  if (p === 'playstation') {
    switch (id) {
      case 'a': return 'Cross';
      case 'b': return 'Circle';
      case 'x': return 'Square';
      case 'y': return 'Triangle';
      case 'l1': return 'L1 Shoulder';
      case 'r1': return 'R1 Shoulder';
      case 'l2': return 'L2 Trigger';
      case 'r2': return 'R2 Trigger';
      case 'l3': return 'L3 Stick Click';
      case 'r3': return 'R3 Stick Click';
      case 'options': return 'Create / Share';
      case 'menu': return 'Options';
      case 'home': return 'PS Home';
      case 'touchpad': return 'Touchpad';
      case 'dpad_up': return 'D-Pad Up';
      case 'dpad_down': return 'D-Pad Down';
      case 'dpad_left': return 'D-Pad Left';
      case 'dpad_right': return 'D-Pad Right';
      default: return id.toUpperCase().replace('_', ' ');
    }
  } else if (p === 'nintendo') {
    switch (id) {
      case 'a': return 'A Button (Right)';
      case 'b': return 'B Button (Bottom)';
      case 'x': return 'X Button (Top)';
      case 'y': return 'Y Button (Left)';
      case 'l1': return 'L Shoulder';
      case 'r1': return 'R Shoulder';
      case 'l2': return 'ZL Trigger';
      case 'r2': return 'ZR Trigger';
      case 'l3': return 'Left Stick Click';
      case 'r3': return 'Right Stick Click';
      case 'options': return 'Minus (−)';
      case 'menu': return 'Plus (+)';
      case 'home': return 'Home';
      case 'dpad_up': return 'D-Pad Up';
      case 'dpad_down': return 'D-Pad Down';
      case 'dpad_left': return 'D-Pad Left';
      case 'dpad_right': return 'D-Pad Right';
      default: return id.toUpperCase().replace('_', ' ');
    }
  } else {
    switch (id) {
      case 'a': return 'A Button';
      case 'b': return 'B Button';
      case 'x': return 'X Button';
      case 'y': return 'Y Button';
      case 'l1': return 'LB (Left Bumper)';
      case 'r1': return 'RB (Right Bumper)';
      case 'l2': return 'LT (Left Trigger)';
      case 'r2': return 'RT (Right Trigger)';
      case 'l3': return 'LS (Left Stick Click)';
      case 'r3': return 'RS (Right Stick Click)';
      case 'options': return 'View Button';
      case 'menu': return 'Menu Button';
      case 'home': return 'Xbox Guide';
      case 'dpad_up': return 'D-Pad Up';
      case 'dpad_down': return 'D-Pad Down';
      case 'dpad_left': return 'D-Pad Left';
      case 'dpad_right': return 'D-Pad Right';
      default: return id.toUpperCase().replace('_', ' ');
    }
  }
});

const applySubCapture = (sub: SubBinding) => {
  if (captureTarget.value === 'hold') {
    holdBinding.value = sub;
    captureTarget.value = 'primary';
    return true;
  }
  if (captureTarget.value === 'shift') {
    shiftBinding.value = sub;
    captureTarget.value = 'primary';
    return true;
  }
  return false;
};

const handleMediaSelect = (e: Event) => {
  const code = (e.target as HTMLSelectElement).value;
  selectedMediaCode.value = code;
  const item = MEDIA_ACTIONS.find((m) => m.code === code);
  if (!item) return;

  if (applySubCapture({ type: 'consumer_control', code: item.code })) return;

  comboCodes.value = [];
  capturedLabel.value = `Media: ${item.label}`;
  capturedBinding.value = {
    type: 'consumer_control',
    code: item.code,
  };
};

const mapKeyboardEventToCode = (e: KeyboardEvent): string => {
  if (e.code === 'Space') return 'KEY_SPACE';
  if (e.code === 'Enter') return 'KEY_RETURN';
  if (e.code === 'Escape') return 'KEY_ESC';
  if (e.code === 'Tab') return 'KEY_TAB';
  if (e.code === 'Backspace') return 'KEY_BACKSPACE';
  if (e.code === 'MetaLeft' || e.code === 'MetaRight') return 'KEY_LEFT_GUI';
  if (e.code === 'AltLeft' || e.code === 'AltRight') return 'KEY_LEFT_ALT';
  if (e.code === 'ControlLeft' || e.code === 'ControlRight') return 'KEY_LEFT_CTRL';
  if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') return 'KEY_LEFT_SHIFT';
  if (e.code.startsWith('Key')) return e.code.replace('Key', '').toLowerCase();
  if (e.code.startsWith('Digit')) return e.code.replace('Digit', '');
  if (e.code.startsWith('F') && !isNaN(Number(e.code.substring(1)))) return `KEY_${e.code}`;
  if (e.code === 'ArrowUp') return 'KEY_UP_ARROW';
  if (e.code === 'ArrowDown') return 'KEY_DOWN_ARROW';
  if (e.code === 'ArrowLeft') return 'KEY_LEFT_ARROW';
  if (e.code === 'ArrowRight') return 'KEY_RIGHT_ARROW';
  return e.key.toLowerCase();
};

const handleKeyDown = (e: KeyboardEvent) => {
  if ((e.target as HTMLElement)?.tagName === 'SELECT') return;

  e.preventDefault();
  e.stopPropagation();

  if (e.key === 'Escape' && captureTarget.value !== 'primary') {
    captureTarget.value = 'primary';
    return;
  }
  if (e.key === 'Escape' && !capturedBinding.value) {
    emit('close');
    return;
  }

  const codeStr = mapKeyboardEventToCode(e);
  if (applySubCapture({ type: 'key', code: codeStr })) return;

  selectedMediaCode.value = '';
  if (comboMode.value) {
    if (!comboCodes.value.includes(codeStr) && comboCodes.value.length < 4) {
      comboCodes.value.push(codeStr);
    }
    syncComboBinding();
  } else {
    comboCodes.value = [codeStr];
    syncComboBinding();
  }
};

const isInteractiveUiTarget = (target: HTMLElement): boolean =>
  Boolean(
    target.closest('.modal-actions') ||
    target.closest('.close-btn') ||
    target.closest('.media-dropdown-row') ||
    target.closest('.scroll-config-panel') ||
    target.closest('.capture-mode-bar') ||
    target.closest('.combo-chips-wrap') ||
    target.closest('.advanced-toggle-btn') ||
    target.closest('.advanced-drawer')
  );

const handleMouseDown = (e: MouseEvent) => {
  const target = e.target as HTMLElement;
  if (isInteractiveUiTarget(target)) return;

  e.preventDefault();
  let codeStr = 'MOUSE_LEFT';
  let label = 'Left Click';
  if (e.button === 1) {
    codeStr = 'MOUSE_MIDDLE';
    label = 'Middle Click';
  } else if (e.button === 2) {
    codeStr = 'MOUSE_RIGHT';
    label = 'Right Click';
  }

  if (applySubCapture({ type: 'mouse_button', code: codeStr })) return;

  selectedMediaCode.value = '';
  comboCodes.value = [];
  capturedLabel.value = `Mouse: ${label}`;
  capturedBinding.value = {
    type: 'mouse_button',
    code: codeStr,
    repeat_ms: turboMode.value === 'hold' ? 0 : turboRepeatMs.value,
  };
};

const handleWheel = (e: WheelEvent) => {
  const target = e.target as HTMLElement;
  if (isInteractiveUiTarget(target)) return;
  if (e.deltaY === 0) return;

  e.preventDefault();
  const delta = e.deltaY < 0 ? 1 : -1;
  if (applySubCapture({ type: 'mouse_scroll', delta })) return;

  selectedMediaCode.value = '';
  comboCodes.value = [];
  capturedLabel.value = delta > 0 ? 'Mouse Scroll Up' : 'Mouse Scroll Down';
  capturedBinding.value = {
    type: 'mouse_scroll',
    delta,
    repeat_ms: scrollMode.value === 'once' ? 0 : scrollRepeatMs.value,
  };
};

const setScrollMode = (mode: 'once' | 'repeat') => {
  scrollMode.value = mode;
  if (capturedBinding.value?.type === 'mouse_scroll') {
    capturedBinding.value = {
      ...capturedBinding.value,
      repeat_ms: mode === 'once' ? 0 : scrollRepeatMs.value,
    };
  }
};

const handleRepeatSliderChange = (val: number) => {
  scrollRepeatMs.value = val;
  if (capturedBinding.value?.type === 'mouse_scroll' && scrollMode.value === 'repeat') {
    capturedBinding.value = {
      ...capturedBinding.value,
      repeat_ms: val,
    };
  }
};

const setTurboMode = (mode: 'hold' | 'turbo') => {
  turboMode.value = mode;
  if (capturedBinding.value && (capturedBinding.value.type === 'key' || capturedBinding.value.type === 'mouse_button')) {
    capturedBinding.value = {
      ...capturedBinding.value,
      repeat_ms: mode === 'hold' ? 0 : turboRepeatMs.value,
    };
  }
};

const handleTurboSliderChange = (val: number) => {
  turboHz.value = val;
  if (
    capturedBinding.value &&
    (capturedBinding.value.type === 'key' || capturedBinding.value.type === 'mouse_button') &&
    turboMode.value === 'turbo'
  ) {
    capturedBinding.value = {
      ...capturedBinding.value,
      repeat_ms: Math.round(1000 / val),
    };
  }
};

const confirmBinding = () => {
  if (!canApply.value) return;

  const base: ButtonBinding =
    activator.value === 'fn_modifier'
      ? { type: 'none', activator: 'fn_modifier' }
      : capturedBinding.value
        ? { ...capturedBinding.value }
        : { type: 'none' };

  if (base.type === 'mouse_scroll') {
    base.repeat_ms = scrollMode.value === 'once' ? 0 : scrollRepeatMs.value;
  } else if (base.type === 'key' || base.type === 'mouse_button') {
    base.repeat_ms = turboMode.value === 'hold' ? 0 : turboRepeatMs.value;
  }

  if (isTriggerControl.value) {
    base.threshold = Math.round((triggerThresholdPct.value / 100) * 255);
  }

  base.activator = activator.value;
  if (activator.value === 'tap_hold') {
    base.hold_ms = holdMs.value;
    if (holdBinding.value && holdBinding.value.type !== 'none') {
      base.hold_binding = { ...holdBinding.value };
    }
  } else {
    delete base.hold_ms;
    delete base.hold_binding;
  }

  if (activator.value !== 'fn_modifier' && shiftBinding.value && shiftBinding.value.type !== 'none') {
    base.shift_binding = { ...shiftBinding.value };
  } else {
    delete base.shift_binding;
  }

  emit('captured', base);
};

onMounted(() => {
  initFromCurrentBinding();
  window.addEventListener('keydown', handleKeyDown);
  window.addEventListener('mousedown', handleMouseDown);
  window.addEventListener('wheel', handleWheel, { passive: false });
});

onUnmounted(() => {
  window.removeEventListener('keydown', handleKeyDown);
  window.removeEventListener('mousedown', handleMouseDown);
  window.removeEventListener('wheel', handleWheel);
});
</script>

<template>
  <div class="capture-backdrop" @click.self="emit('close')">
    <div class="capture-card glass-panel-elevated">
      <!-- Modal Header -->
      <div class="modal-header">
        <div class="modal-title-row">
          <div class="platform-icon-box">
            <ControllerButtonIcon :control-id="controlId" :platform-mode="platformMode" size="28" />
          </div>
          <div class="header-titles">
            <h3 class="modal-title">
              Mapping for <span class="control-name-highlight">{{ formattedControlName }}</span>
            </h3>
            <span class="platform-subtag">{{ platformDisplayName }} Profile Binding</span>
          </div>
        </div>
        <button class="close-btn" @click="emit('close')" aria-label="Close">
          <CosmicIcon name="close" size="14" />
        </button>
      </div>

      <!-- Tier 1: Capture Mode + Primary Input Box -->
      <template v-if="activator !== 'fn_modifier'">
        <div class="capture-mode-bar">
          <span class="media-label">Capture Mode</span>
          <div class="scroll-mode-pill">
            <button
              type="button"
              class="scroll-mode-btn"
              :class="{ active: !comboMode }"
              @click="setComboMode(false)"
            >
              Single Input
            </button>
            <button
              type="button"
              class="scroll-mode-btn"
              :class="{ active: comboMode }"
              @click="setComboMode(true)"
            >
              Key Combo (Max 4)
            </button>
          </div>
        </div>

        <div
          class="capture-visual-box"
          :class="{ 'is-listening': captureTarget === 'primary' }"
          @click="captureTarget = 'primary'"
        >
          <div
            v-if="capturedBinding?.type === 'key' && comboCodes.length > 0"
            class="combo-chips-wrap"
          >
            <template v-for="(c, idx) in comboCodes" :key="c + idx">
              <span v-if="idx > 0" class="combo-plus">+</span>
              <span class="keycap-chip">
                <span>{{ formatKeyCodeLabel(c) }}</span>
                <button
                  v-if="comboMode"
                  type="button"
                  class="chip-remove-btn"
                  title="Remove key"
                  @click.stop="removeComboKey(idx)"
                >
                  ×
                </button>
              </span>
            </template>
            <button
              v-if="comboMode && comboCodes.length > 0"
              type="button"
              class="combo-clear-link"
              @click.stop="clearComboKeys"
            >
              Clear
            </button>
          </div>
          <div v-else class="input-display-badge" :class="{ assigned: !!capturedBinding }">
            {{ capturedLabel }}
          </div>
          <p class="hint-text">
            <template v-if="captureTarget === 'hold'">
              Listening for <strong>Hold Action</strong> — press a key, mouse button, or scroll
            </template>
            <template v-else-if="captureTarget === 'shift'">
              Listening for <strong>Fn Layer Action</strong> — press a key, mouse button, or scroll
            </template>
            <template v-else>
              {{ comboMode ? 'Press keys one by one or together (e.g. Shift + X + Y)' : 'Press any keyboard key, mouse button, or scroll wheel' }}
            </template>
          </p>
        </div>

        <!-- Tier 2: Contextual Controls (Scroll Rate / Turbo / Trigger Pull) -->
        <div v-if="capturedBinding?.type === 'mouse_scroll'" class="scroll-config-panel">
          <div class="scroll-header-row">
            <span class="media-label">Scroll Input Rate</span>
            <div class="scroll-mode-pill">
              <button
                type="button"
                class="scroll-mode-btn"
                :class="{ active: scrollMode === 'once' }"
                @click="setScrollMode('once')"
              >
                Once on Press
              </button>
              <button
                type="button"
                class="scroll-mode-btn"
                :class="{ active: scrollMode === 'repeat' }"
                @click="setScrollMode('repeat')"
              >
                Repeat Held
              </button>
            </div>
          </div>

          <div v-if="scrollMode === 'repeat'" class="scroll-slider-row">
            <div class="scroll-slider-meta">
              <span class="scroll-slider-hint">Interval (50ms fast – 500ms slow)</span>
              <span class="scroll-ms-badge">{{ scrollRepeatMs }} ms</span>
            </div>
            <GlassSlider
              :model-value="scrollRepeatMs"
              :min="50"
              :max="500"
              :step="10"
              @update:model-value="handleRepeatSliderChange"
            />
          </div>
          <p v-else class="scroll-once-hint">
            Sends a single scroll step when pressed — ideal for hotbar &amp; menu selection.
          </p>
        </div>

        <div
          v-else-if="capturedBinding?.type === 'key' || capturedBinding?.type === 'mouse_button'"
          class="scroll-config-panel"
        >
          <div class="scroll-header-row">
            <span class="media-label">Turbo / Autoclicker</span>
            <div class="scroll-mode-pill">
              <button
                type="button"
                class="scroll-mode-btn"
                :class="{ active: turboMode === 'hold' }"
                @click="setTurboMode('hold')"
              >
                Normal Hold
              </button>
              <button
                type="button"
                class="scroll-mode-btn"
                :class="{ active: turboMode === 'turbo' }"
                @click="setTurboMode('turbo')"
              >
                Turbo / Autoclick
              </button>
            </div>
          </div>

          <div v-if="turboMode === 'turbo'" class="scroll-slider-row">
            <div class="scroll-slider-meta">
              <span class="scroll-slider-hint">Click Frequency (2 – 25 clicks/sec)</span>
              <span class="scroll-ms-badge">{{ turboHz }} / sec ({{ turboRepeatMs }} ms)</span>
            </div>
            <GlassSlider
              :model-value="turboHz"
              :min="2"
              :max="25"
              :step="1"
              @update:model-value="handleTurboSliderChange"
            />
          </div>
          <p v-else class="scroll-once-hint">
            Standard hold behavior — stays pressed while you hold the controller button.
          </p>
        </div>

        <!-- Contextual Analog Trigger Threshold (L2 / R2) -->
        <div v-if="isTriggerControl" class="scroll-config-panel">
          <div class="scroll-slider-row">
            <div class="scroll-slider-meta">
              <span class="media-label">Trigger Pull Threshold</span>
              <span class="scroll-ms-badge">{{ triggerThresholdPct }}%</span>
            </div>
            <GlassSlider
              :model-value="triggerThresholdPct"
              :min="15"
              :max="95"
              :step="5"
              @update:model-value="triggerThresholdPct = $event"
            />
          </div>
          <p class="scroll-once-hint">
            Lower % fires on a hairline tap; higher % requires a deeper trigger pull.
          </p>
        </div>

        <!-- Compact Media Controls Dropdown -->
        <div class="media-dropdown-row">
          <label for="media-select" class="media-label">
            <span>Media Controls</span>
          </label>
          <select
            id="media-select"
            class="media-select"
            :value="selectedMediaCode"
            @change="handleMediaSelect"
          >
            <option value="">Select shortcut (Volume, Play/Pause, Brightness)...</option>
            <option v-for="item in MEDIA_ACTIONS" :key="item.code" :value="item.code">
              {{ item.label }}
            </option>
          </select>
        </div>
      </template>

      <div v-else class="fn-modifier-banner">
        <span class="fn-banner-title">Fn Layer Modifier Active</span>
        <p class="scroll-once-hint">
          Holding this button temporarily switches other buttons to their optional <strong>Fn Layer</strong> bindings.
        </p>
      </div>

      <!-- Tier 3: Collapsed Advanced Drawer -->
      <button
        type="button"
        class="advanced-toggle-btn"
        :class="{ expanded: showAdvanced }"
        @click="showAdvanced = !showAdvanced"
      >
        <span class="adv-toggle-left">
          <CosmicIcon :name="showAdvanced ? 'chevron-down' : 'chevron-right'" size="12" />
          <span>Advanced: Toggle, Tap/Hold &amp; Fn Layer</span>
        </span>
        <span class="adv-status-badge">{{ advancedSummaryBadge }}</span>
      </button>

      <div v-if="showAdvanced" class="advanced-drawer">
        <!-- Activator Type Selector -->
        <div class="adv-section">
          <span class="media-label">Button Behavior</span>
          <div class="activator-grid">
            <button
              type="button"
              class="activator-btn"
              :class="{ active: activator === 'normal' }"
              @click="activator = 'normal'; captureTarget = 'primary'"
            >
              Normal
            </button>
            <button
              type="button"
              class="activator-btn"
              :class="{ active: activator === 'toggle' }"
              @click="activator = 'toggle'; captureTarget = 'primary'"
            >
              Toggle
            </button>
            <button
              type="button"
              class="activator-btn"
              :class="{ active: activator === 'tap_hold' }"
              @click="activator = 'tap_hold'"
            >
              Tap / Hold
            </button>
            <button
              type="button"
              class="activator-btn"
              :class="{ active: activator === 'fn_modifier' }"
              @click="activator = 'fn_modifier'; captureTarget = 'primary'"
            >
              Fn Key
            </button>
          </div>
          <p v-if="activator === 'toggle'" class="scroll-once-hint">
            Press once to latch held; press again to release (great for crouch, sprint, or auto-mine).
          </p>
        </div>

        <!-- Tap vs. Hold Sub-Binding -->
        <div v-if="activator === 'tap_hold'" class="adv-section adv-subsection">
          <div class="scroll-slider-meta">
            <span class="media-label">Hold Action (after {{ holdMs }} ms)</span>
            <span class="scroll-ms-badge">{{ holdMs }} ms</span>
          </div>
          <GlassSlider
            :model-value="holdMs"
            :min="150"
            :max="600"
            :step="20"
            @update:model-value="holdMs = $event"
          />
          <div class="sub-capture-row">
            <span class="sub-binding-pill" :class="{ unmapped: !holdBinding }">
              {{ holdBinding ? formatSubBindingSummary(holdBinding) : 'No Hold Action' }}
            </span>
            <div class="sub-capture-actions">
              <button
                type="button"
                class="sub-cap-btn"
                :class="{ listening: captureTarget === 'hold' }"
                @click="captureTarget = captureTarget === 'hold' ? 'primary' : 'hold'"
              >
                {{ captureTarget === 'hold' ? 'Listening...' : 'Capture Hold' }}
              </button>
              <button
                v-if="holdBinding"
                type="button"
                class="sub-clear-btn"
                title="Clear Hold Action"
                @click="holdBinding = null"
              >
                ×
              </button>
            </div>
          </div>
        </div>

        <!-- Optional Fn Layer (Shift) Action -->
        <div v-if="activator !== 'fn_modifier'" class="adv-section adv-subsection">
          <div class="scroll-slider-meta">
            <span class="media-label">When Fn Key Is Held (Layer 2)</span>
          </div>
          <div class="sub-capture-row">
            <span class="sub-binding-pill" :class="{ unmapped: !shiftBinding }">
              {{ shiftBinding ? formatSubBindingSummary(shiftBinding) : 'Same as Normal' }}
            </span>
            <div class="sub-capture-actions">
              <button
                type="button"
                class="sub-cap-btn"
                :class="{ listening: captureTarget === 'shift' }"
                @click="captureTarget = captureTarget === 'shift' ? 'primary' : 'shift'"
              >
                {{ captureTarget === 'shift' ? 'Listening...' : 'Capture Fn' }}
              </button>
              <button
                v-if="shiftBinding"
                type="button"
                class="sub-clear-btn"
                title="Clear Fn Layer Action"
                @click="shiftBinding = null"
              >
                ×
              </button>
            </div>
          </div>
        </div>
      </div>

      <!-- Cancel & Apply -->
      <div class="modal-actions">
        <button class="btn-cancel" @click="emit('close')">
          Cancel
        </button>
        <button
          class="btn-apply"
          :disabled="!canApply"
          @click="confirmBinding"
        >
          <CosmicIcon name="check" size="13" />
          <span>Apply</span>
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.capture-backdrop {
  position: fixed;
  inset: 0;
  background: rgba(3, 7, 18, 0.24);
  backdrop-filter: blur(5px);
  -webkit-backdrop-filter: blur(5px);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
  animation: fadeIn 0.18s cubic-bezier(0.16, 1, 0.3, 1);
  padding: 20px;
}

.capture-card {
  width: 100%;
  max-width: 460px;
  max-height: 88vh;
  overflow-y: auto;
  padding: 22px 24px;
  border-radius: 20px;
  display: flex;
  flex-direction: column;
  gap: 14px;
  background-color: var(--glass-surface-elevated);
  background-image: linear-gradient(
    135deg,
    rgba(var(--accent-custom-rgb, 125, 211, 252), calc(var(--glass-tint-val, 0.14) * 0.45)) 0%,
    transparent 80%
  );
  border: 1px solid var(--glass-border);
  box-shadow: var(--shadow-glass-elevated);
}

.modal-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.modal-title-row {
  display: flex;
  align-items: center;
  gap: 12px;
}

.platform-icon-box {
  width: 42px;
  height: 42px;
  border-radius: 12px;
  background: rgba(var(--accent-custom-rgb, 125, 211, 252), 0.16);
  border: 1px solid var(--accent-custom);
  color: var(--accent-custom);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  box-shadow: 0 4px 14px rgba(var(--accent-custom-rgb, 125, 211, 252), 0.28);
}

.header-titles {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.modal-title {
  font-size: 14.5px;
  font-weight: 700;
  color: var(--text-primary);
  line-height: 1.25;
}

.control-name-highlight {
  color: var(--accent-custom);
}

.platform-subtag {
  font-size: 11px;
  color: var(--text-muted);
}

.close-btn {
  background: transparent;
  border: none;
  color: var(--text-muted);
  cursor: pointer;
  padding: 6px;
  border-radius: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.2s ease;
}

.close-btn:hover {
  color: var(--text-primary);
  background: var(--btn-bg);
}

.capture-mode-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.capture-visual-box {
  min-height: 92px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  border-radius: 14px;
  background: var(--glass-surface-pill);
  border: 1px solid var(--glass-border);
  box-shadow: inset 0 2px 6px rgba(0, 0, 0, 0.14);
  padding: 14px;
  gap: 8px;
  transition: border-color 0.2s ease;
}

.capture-visual-box.is-listening {
  border-color: rgba(var(--accent-custom-rgb, 125, 211, 252), 0.55);
}

.combo-chips-wrap {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 6px;
}

.combo-plus {
  font-family: var(--font-mono);
  font-size: 12px;
  font-weight: 700;
  color: var(--text-muted);
}

.keycap-chip {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-family: var(--font-mono);
  font-size: 12.5px;
  font-weight: 700;
  color: var(--accent-text, var(--accent-custom));
  background: var(--glass-surface-elevated);
  border: 1px solid var(--accent-custom);
  border-bottom-width: 2.5px;
  padding: 5px 10px;
  border-radius: 8px;
  box-shadow: 0 2px 8px rgba(var(--accent-custom-rgb, 125, 211, 252), 0.22);
}

.chip-remove-btn {
  border: none;
  background: transparent;
  color: var(--text-muted);
  font-size: 13px;
  line-height: 1;
  cursor: pointer;
  padding: 0 2px;
  transition: color 0.15s ease;
}

.chip-remove-btn:hover {
  color: #ef4444;
}

.combo-clear-link {
  border: none;
  background: transparent;
  color: var(--text-muted);
  font-size: 11px;
  font-weight: 600;
  cursor: pointer;
  padding: 3px 6px;
  border-radius: 6px;
  transition: all 0.15s ease;
}

.combo-clear-link:hover {
  color: #ef4444;
  background: rgba(239, 68, 68, 0.1);
}

.input-display-badge {
  font-family: var(--font-mono);
  font-size: 13.5px;
  font-weight: 700;
  color: var(--text-primary);
  background: var(--glass-surface-elevated);
  border: 1px solid var(--glass-border-subtle);
  padding: 7px 16px;
  border-radius: 9px;
  text-align: center;
  max-width: 90%;
  transition: all 0.2s ease;
}

.input-display-badge.assigned {
  border-color: var(--accent-custom);
  box-shadow: 0 0 16px rgba(var(--accent-custom-rgb, 125, 211, 252), 0.35);
  color: var(--accent-custom);
}

.hint-text {
  font-size: 11px;
  color: var(--text-muted);
  text-align: center;
}

/* Media Dropdown */
.media-dropdown-row {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.media-label {
  font-size: 11px;
  font-weight: 700;
  color: var(--text-secondary);
  letter-spacing: 0.02em;
}

.media-select {
  width: 100%;
  padding: 8px 12px;
  border-radius: 10px;
  background: var(--input-bg);
  color: var(--text-primary);
  border: 1px solid var(--glass-border-subtle);
  font-size: 12px;
  font-family: var(--font-sans);
  outline: none;
  cursor: pointer;
  transition: all 0.2s ease;
}

.media-select:focus,
.media-select:hover {
  border-color: var(--accent-custom);
  box-shadow: 0 0 12px rgba(var(--accent-custom-rgb, 125, 211, 252), 0.25);
}

.media-select option {
  background: var(--bg-sky-deep, #0c1220);
  color: var(--text-primary, #ffffff);
}

/* Contextual Panels (Scroll / Turbo / Trigger Threshold) */
.scroll-config-panel,
.fn-modifier-banner {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 12px 14px;
  border-radius: 14px;
  background: var(--glass-surface-pill);
  border: 1px solid var(--glass-border-subtle);
}

.fn-banner-title {
  font-size: 12.5px;
  font-weight: 700;
  color: var(--accent-text, var(--accent-custom));
}

.scroll-header-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.scroll-mode-pill {
  display: inline-flex;
  padding: 3px;
  border-radius: 10px;
  background: var(--glass-surface);
  border: 1px solid var(--glass-border-subtle);
  gap: 2px;
}

.scroll-mode-btn {
  padding: 5px 10px;
  border-radius: 7px;
  border: 1px solid transparent;
  background: transparent;
  color: var(--text-secondary);
  font-family: var(--font-sans);
  font-size: 11px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s ease;
}

.scroll-mode-btn:hover {
  color: var(--text-primary);
}

.scroll-mode-btn.active {
  background: var(--glass-surface-elevated);
  border-color: var(--accent-custom);
  color: var(--accent-text, var(--accent-custom));
  box-shadow: 0 2px 8px rgba(var(--accent-custom-rgb, 125, 211, 252), 0.25);
  font-weight: 700;
}

.scroll-slider-row {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.scroll-slider-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.scroll-slider-hint,
.scroll-once-hint {
  font-size: 11px;
  color: var(--text-muted);
  line-height: 1.35;
}

.scroll-ms-badge {
  font-family: var(--font-mono);
  font-size: 11px;
  font-weight: 700;
  color: var(--accent-text, var(--accent-custom));
  background: rgba(var(--accent-custom-rgb, 125, 211, 252), 0.14);
  border: 1px solid rgba(var(--accent-custom-rgb, 125, 211, 252), 0.35);
  padding: 2px 8px;
  border-radius: 9999px;
}

/* Tier 3: Advanced Toggle & Drawer */
.advanced-toggle-btn {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
  padding: 9px 12px;
  border-radius: 12px;
  background: var(--glass-surface-pill);
  border: 1px solid var(--glass-border-subtle);
  color: var(--text-secondary);
  font-family: var(--font-sans);
  font-size: 11.5px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s ease;
}

.advanced-toggle-btn:hover,
.advanced-toggle-btn.expanded {
  border-color: var(--glass-border);
  color: var(--text-primary);
}

.adv-toggle-left {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.adv-status-badge {
  font-family: var(--font-mono);
  font-size: 10.5px;
  font-weight: 700;
  padding: 2px 8px;
  border-radius: 9999px;
  background: var(--glass-surface);
  border: 1px solid var(--glass-border-subtle);
  color: var(--accent-text, var(--accent-custom));
}

.advanced-drawer {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 12px 14px;
  border-radius: 14px;
  background: var(--glass-surface-pill);
  border: 1px solid var(--glass-border-subtle);
}

.adv-section {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.adv-subsection {
  padding-top: 10px;
  border-top: 1px solid var(--glass-border-subtle);
}

.activator-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 6px;
}

.activator-btn {
  padding: 6px 6px;
  border-radius: 9px;
  border: 1px solid var(--glass-border-subtle);
  background: var(--glass-surface);
  color: var(--text-secondary);
  font-family: var(--font-sans);
  font-size: 11px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s ease;
}

.activator-btn:hover {
  color: var(--text-primary);
  border-color: var(--glass-border);
}

.activator-btn.active {
  background: var(--glass-surface-elevated);
  border-color: var(--accent-custom);
  color: var(--accent-text, var(--accent-custom));
  font-weight: 700;
}

.sub-capture-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.sub-binding-pill {
  font-family: var(--font-mono);
  font-size: 11px;
  font-weight: 700;
  color: var(--accent-text, var(--accent-custom));
  background: var(--glass-surface);
  border: 1px solid var(--glass-border);
  padding: 4px 10px;
  border-radius: 9999px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.sub-binding-pill.unmapped {
  color: var(--text-muted);
  font-weight: 500;
  border-color: var(--glass-border-subtle);
}

.sub-capture-actions {
  display: flex;
  align-items: center;
  gap: 4px;
  flex-shrink: 0;
}

.sub-cap-btn {
  padding: 5px 10px;
  border-radius: 9999px;
  border: 1px solid var(--btn-border);
  background: var(--btn-bg);
  color: var(--text-primary);
  font-size: 11px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s ease;
}

.sub-cap-btn:hover,
.sub-cap-btn.listening {
  border-color: var(--accent-custom);
  color: var(--accent-custom);
}

.sub-clear-btn {
  width: 22px;
  height: 22px;
  border-radius: 50%;
  border: none;
  background: transparent;
  color: var(--text-muted);
  cursor: pointer;
  font-size: 14px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.sub-clear-btn:hover {
  background: rgba(239, 68, 68, 0.12);
  color: #ef4444;
}

/* Modal Actions */
.modal-actions {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 10px;
  border-top: 1px solid var(--glass-border-subtle);
  padding-top: 14px;
}

.btn-cancel {
  padding: 8px 16px;
  border-radius: 9px;
  font-size: 12px;
  font-weight: 600;
  font-family: var(--font-sans);
  background: var(--btn-bg);
  border: 1px solid var(--glass-border-subtle);
  color: var(--text-secondary);
  cursor: pointer;
  transition: all 0.2s ease;
}

.btn-cancel:hover {
  background: var(--glass-surface-elevated);
  border-color: var(--glass-border);
  color: var(--text-primary);
  transform: translateY(-1px);
}

.btn-apply {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 8px 18px;
  border-radius: 9px;
  font-size: 12px;
  font-weight: 700;
  font-family: var(--font-sans);
  background: linear-gradient(
    135deg,
    rgba(var(--accent-custom-rgb, 125, 211, 252), 0.95) 0%,
    rgba(var(--accent-custom-rgb, 125, 211, 252), 0.75) 100%
  );
  border: 1px solid rgba(255, 255, 255, 0.4);
  color: var(--text-on-accent);
  cursor: pointer;
  box-shadow: 0 4px 14px rgba(var(--accent-custom-rgb, 125, 211, 252), 0.35);
  transition: all 0.2s cubic-bezier(0.16, 1, 0.3, 1);
}

.btn-apply:hover:not(:disabled) {
  filter: brightness(1.08);
  box-shadow: 0 6px 20px rgba(var(--accent-custom-rgb, 125, 211, 252), 0.48);
  transform: translateY(-1px);
}

.btn-apply:disabled {
  opacity: 0.45;
  cursor: not-allowed;
  filter: grayscale(0.5);
  box-shadow: none;
}

@keyframes fadeIn {
  from { opacity: 0; transform: scale(0.97); }
  to { opacity: 1; transform: scale(1); }
}
</style>
