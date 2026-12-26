<script setup lang="ts">
import { ref, computed, watch, onMounted, onUnmounted } from 'vue';
import type {
  ActivatorType,
  ButtonBinding,
  ControllerControlId,
  LightbarConfig,
  StickConfig,
  StickCurve,
  StickMode,
  SubBinding,
  TrackpadConfig,
} from '../types/keymap';
import {
  DEFAULT_LIGHTBAR_CONFIG,
  DEFAULT_TRACKPAD_CONFIG,
  formatKeyCodeLabel,
  formatSubBindingSummary,
} from '../types/keymap';
import type { PlatformLegendMode } from '../types/controllers';
import CosmicIcon from './CosmicIcon.vue';
import ControllerButtonIcon from './ControllerButtonIcon.vue';
import GlassSlider from './GlassSlider.vue';

const props = withDefaults(
  defineProps<{
    controlId: ControllerControlId;
    platformMode?: PlatformLegendMode;
    binding?: ButtonBinding;
    stickConfig?: StickConfig;
    clickBinding?: ButtonBinding;
    trackpadConfig?: TrackpadConfig;
    lightbarConfig?: LightbarConfig;
    themeAccent?: string;
    disabled?: boolean;
  }>(),
  {
    platformMode: 'playstation',
  }
);

const emit = defineEmits<{
  (e: 'back'): void;
  (e: 'select-control', id: ControllerControlId): void;
  (e: 'update-binding', id: ControllerControlId, binding: ButtonBinding): void;
  (e: 'clear-control', id: ControllerControlId): void;
  (e: 'update-stick', stick: 'left' | 'right', config: StickConfig): void;
  (e: 'update-trackpad', config: TrackpadConfig): void;
  (e: 'update-lightbar', config: LightbarConfig): void;
}>();

const isStick = computed(() => props.controlId === 'left_stick' || props.controlId === 'right_stick');
const isTouchpad = computed(() => props.controlId === 'touchpad');
const isLightbar = computed(() => props.controlId === 'lightbar');
const isTrigger = computed(() => props.controlId === 'l2' || props.controlId === 'r2');

const controlTitle = computed(() => {
  const id = props.controlId;
  if (id === 'touchpad') return 'Touchpad';
  if (id === 'lightbar') return 'PS5 Lightbar';
  if (id === 'left_stick') return 'Left Analog Stick';
  if (id === 'right_stick') return 'Right Analog Stick';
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
      default: return id.replace('_', ' ').toUpperCase();
    }
  }
  if (p === 'nintendo') {
    switch (id) {
      case 'l1': return 'L Shoulder';
      case 'r1': return 'R Shoulder';
      case 'l2': return 'ZL Trigger';
      case 'r2': return 'ZR Trigger';
      case 'options': return 'Minus (−)';
      case 'menu': return 'Plus (+)';
      default: return id.replace('_', ' ').toUpperCase();
    }
  }
  switch (id) {
    case 'l1': return 'LB Bumper';
    case 'r1': return 'RB Bumper';
    case 'l2': return 'LT Trigger';
    case 'r2': return 'RT Trigger';
    case 'l3': return 'LS Click';
    case 'r3': return 'RS Click';
    case 'options': return 'View';
    case 'menu': return 'Menu';
    default: return id.replace('_', ' ').toUpperCase();
  }
});

// ============================================================================
// STICK STATE (Live-Synced)
// ============================================================================
const stickDirTarget = ref<'up' | 'down' | 'left' | 'right' | null>(null);

const localStick = computed<StickConfig>(() => ({
  mode: props.stickConfig?.mode || 'digital_keys',
  deadzone: props.stickConfig?.deadzone ?? 150,
  sensitivity: props.stickConfig?.sensitivity ?? 1.2,
  curve: props.stickConfig?.curve || 'exponential',
  invert_y: props.stickConfig?.invert_y ?? false,
  up: props.stickConfig?.up || 'w',
  down: props.stickConfig?.down || 's',
  left: props.stickConfig?.left || 'a',
  right: props.stickConfig?.right || 'd',
}));

const stickModeOptions: { id: StickMode; label: string }[] = [
  { id: 'digital_keys', label: 'Keys' },
  { id: 'mouse', label: 'Mouse' },
  { id: 'none', label: 'Off' },
];

const stickCurveOptions: { id: StickCurve; label: string }[] = [
  { id: 'linear', label: 'Linear' },
  { id: 'exponential', label: 'Exp' },
  { id: 'aggressive', label: 'Fast' },
];

const activatorOptions: { id: ActivatorType; label: string }[] = [
  { id: 'normal', label: 'Normal' },
  { id: 'toggle', label: 'Toggle' },
  { id: 'tap_hold', label: 'Tap/Hold' },
  { id: 'fn_modifier', label: 'Fn Key' },
];

const patchStick = (patch: Partial<StickConfig>) => {
  const side = props.controlId === 'left_stick' ? 'left' : 'right';
  emit('update-stick', side, { ...localStick.value, ...patch });
};

const stickClickId = computed<'l3' | 'r3'>(() =>
  props.controlId === 'left_stick' ? 'l3' : 'r3'
);

const stickClickSummary = computed(() => {
  const b = props.clickBinding;
  if (!b || b.type === 'none') return 'Unmapped';
  return formatSubBindingSummary(b);
});

// ============================================================================
// TOUCHPAD STATE (Live-Synced)
// ============================================================================
const localTrackpad = computed<TrackpadConfig>(() => ({
  ...DEFAULT_TRACKPAD_CONFIG,
  ...(props.trackpadConfig || {}),
}));

const patchTrackpad = (patch: Partial<TrackpadConfig>) => {
  emit('update-trackpad', { ...localTrackpad.value, ...patch });
};

// ============================================================================
// PS5 LIGHTBAR STATE (Per-Game, Live-Synced)
// ============================================================================
const LIGHTBAR_PRESETS = [
  { name: 'Ice Blue', hex: '#7dd3fc' },
  { name: 'PlayStation', hex: '#0070d1' },
  { name: 'Cyan', hex: '#06b6d4' },
  { name: 'Violet', hex: '#a855f7' },
  { name: 'Blossom Pink', hex: '#f472b6' },
  { name: 'Emerald', hex: '#10b981' },
  { name: 'Amber', hex: '#f59e0b' },
  { name: 'Crimson', hex: '#f43f5e' },
  { name: 'White', hex: '#ffffff' },
  { name: 'Off', hex: '#000000' },
];

const localLightbar = computed<LightbarConfig>(() => ({
  ...DEFAULT_LIGHTBAR_CONFIG,
  ...(props.lightbarConfig || {}),
}));

const effectiveLightbarPreview = computed(() =>
  localLightbar.value.matchTheme ? props.themeAccent || '#7dd3fc' : localLightbar.value.color
);

const patchLightbar = (patch: Partial<LightbarConfig>) => {
  emit('update-lightbar', { ...localLightbar.value, ...patch });
};

// ============================================================================
// BUTTON / TRIGGER / D-PAD BINDING STATE
// ============================================================================
const comboMode = ref(false);
const comboCodes = ref<string[]>([]);
const scrollMode = ref<'once' | 'repeat'>('once');
const scrollRepeatMs = ref(180);
const turboMode = ref<'hold' | 'turbo'>('hold');
const turboHz = ref(10);
const triggerThresholdPct = ref(47);
const showAdvanced = ref(false);
const activator = ref<ActivatorType>('normal');
const holdMs = ref(260);
const holdBinding = ref<SubBinding | null>(null);
const shiftBinding = ref<SubBinding | null>(null);
const captureTarget = ref<'primary' | 'hold' | 'shift'>('primary');
const selectedMediaCode = ref('');
const currentBinding = ref<ButtonBinding>({ type: 'none' });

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

const syncLocalFromProps = () => {
  stickDirTarget.value = null;
  captureTarget.value = 'primary';

  if (isStick.value || isTouchpad.value) return;

  const b = props.binding || { type: 'none' };
  currentBinding.value = { ...b };
  selectedMediaCode.value = b.type === 'consumer_control' && b.code ? b.code : '';

  if (isTrigger.value && b.threshold && b.threshold > 0) {
    triggerThresholdPct.value = Math.max(15, Math.min(95, Math.round((b.threshold / 255) * 100)));
  } else {
    triggerThresholdPct.value = 47;
  }

  activator.value = b.activator || 'normal';
  holdMs.value = b.hold_ms && b.hold_ms >= 150 ? Math.min(600, b.hold_ms) : 260;
  holdBinding.value = b.hold_binding && b.hold_binding.type !== 'none' ? { ...b.hold_binding } : null;
  shiftBinding.value = b.shift_binding && b.shift_binding.type !== 'none' ? { ...b.shift_binding } : null;
  showAdvanced.value = activator.value !== 'normal' || Boolean(shiftBinding.value);

  if (b.type === 'key' && (b.code || (b.codes && b.codes.length > 0))) {
    const list = b.codes && b.codes.length > 0 ? [...b.codes] : b.code ? [b.code] : [];
    comboCodes.value = list.slice(0, 4);
    comboMode.value = comboCodes.value.length > 1;
  } else {
    comboCodes.value = [];
    comboMode.value = false;
  }

  if (b.type === 'mouse_scroll') {
    const rpt = b.repeat_ms ?? 0;
    scrollMode.value = rpt === 0 ? 'once' : 'repeat';
    scrollRepeatMs.value = rpt > 0 ? Math.max(50, Math.min(500, rpt)) : 180;
  } else if (b.type === 'key' || b.type === 'mouse_button') {
    const rpt = b.repeat_ms ?? 0;
    turboMode.value = rpt > 0 ? 'turbo' : 'hold';
    turboHz.value = rpt > 0 ? Math.max(2, Math.min(25, Math.round(1000 / rpt))) : 10;
  } else {
    scrollMode.value = 'once';
    turboMode.value = 'hold';
  }
};

watch(() => [props.controlId, props.binding], syncLocalFromProps, { immediate: true, deep: true });

const turboRepeatMs = computed(() => Math.round(1000 / turboHz.value));

const advancedBadge = computed(() => {
  const parts: string[] = [];
  if (activator.value === 'toggle') parts.push('Toggle');
  else if (activator.value === 'tap_hold') parts.push('Tap/Hold');
  else if (activator.value === 'fn_modifier') parts.push('Fn Key');
  if (shiftBinding.value && activator.value !== 'fn_modifier') parts.push('+Fn');
  return parts.length > 0 ? parts.join(' · ') : 'Normal';
});

const commitButtonBinding = () => {
  if (isStick.value || isTouchpad.value) return;

  const out: ButtonBinding =
    activator.value === 'fn_modifier'
      ? { type: 'none', activator: 'fn_modifier' }
      : { ...currentBinding.value };

  if (out.type === 'mouse_scroll') {
    out.repeat_ms = scrollMode.value === 'once' ? 0 : scrollRepeatMs.value;
  } else if (out.type === 'key' || out.type === 'mouse_button') {
    out.repeat_ms = turboMode.value === 'hold' ? 0 : turboRepeatMs.value;
  }

  if (isTrigger.value) {
    out.threshold = Math.round((triggerThresholdPct.value / 100) * 255);
  }

  out.activator = activator.value;
  if (activator.value === 'tap_hold') {
    out.hold_ms = holdMs.value;
    if (holdBinding.value && holdBinding.value.type !== 'none') {
      out.hold_binding = { ...holdBinding.value };
    } else {
      delete out.hold_binding;
    }
  } else {
    delete out.hold_ms;
    delete out.hold_binding;
  }

  if (activator.value !== 'fn_modifier' && shiftBinding.value && shiftBinding.value.type !== 'none') {
    out.shift_binding = { ...shiftBinding.value };
  } else {
    delete out.shift_binding;
  }

  emit('update-binding', props.controlId, out);
};

const syncComboAndCommit = () => {
  if (comboCodes.value.length === 0) {
    currentBinding.value = { type: 'none' };
  } else {
    const codes = [...comboCodes.value];
    currentBinding.value = {
      type: 'key',
      code: codes[0],
      codes: codes.length > 1 ? codes : undefined,
      repeat_ms: turboMode.value === 'hold' ? 0 : turboRepeatMs.value,
    };
  }
  commitButtonBinding();
};

const setComboMode = (enabled: boolean) => {
  comboMode.value = enabled;
  if (!enabled && comboCodes.value.length > 1) {
    comboCodes.value = [comboCodes.value[0]];
    syncComboAndCommit();
  } else if (enabled && currentBinding.value.type !== 'key') {
    comboCodes.value = [];
    currentBinding.value = { type: 'none' };
  }
};

const removeComboKey = (idx: number) => {
  comboCodes.value.splice(idx, 1);
  syncComboAndCommit();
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

const applySubCapture = (sub: SubBinding): boolean => {
  if (captureTarget.value === 'hold') {
    holdBinding.value = sub;
    captureTarget.value = 'primary';
    commitButtonBinding();
    return true;
  }
  if (captureTarget.value === 'shift') {
    shiftBinding.value = sub;
    captureTarget.value = 'primary';
    commitButtonBinding();
    return true;
  }
  return false;
};

const applyMouseBinding = (code: 'MOUSE_LEFT' | 'MOUSE_RIGHT' | 'MOUSE_MIDDLE') => {
  if (applySubCapture({ type: 'mouse_button', code })) return;
  selectedMediaCode.value = '';
  comboCodes.value = [];
  currentBinding.value = {
    type: 'mouse_button',
    code,
    repeat_ms: turboMode.value === 'hold' ? 0 : turboRepeatMs.value,
  };
  commitButtonBinding();
};

const applyScrollBinding = (delta: 1 | -1) => {
  if (applySubCapture({ type: 'mouse_scroll', delta })) return;
  selectedMediaCode.value = '';
  comboCodes.value = [];
  currentBinding.value = {
    type: 'mouse_scroll',
    delta,
    repeat_ms: scrollMode.value === 'once' ? 0 : scrollRepeatMs.value,
  };
  commitButtonBinding();
};

const handleMediaSelect = (e: Event) => {
  const code = (e.target as HTMLSelectElement).value;
  selectedMediaCode.value = code;
  if (!code) return;
  if (applySubCapture({ type: 'consumer_control', code })) return;
  comboCodes.value = [];
  currentBinding.value = { type: 'consumer_control', code };
  commitButtonBinding();
};

const handlePadMouseDown = (e: MouseEvent) => {
  if ((e.target as HTMLElement).closest('button')) return;
  e.preventDefault();
  const code = e.button === 1 ? 'MOUSE_MIDDLE' : e.button === 2 ? 'MOUSE_RIGHT' : 'MOUSE_LEFT';
  applyMouseBinding(code);
};

const handlePadWheel = (e: WheelEvent) => {
  if (e.deltaY === 0) return;
  e.preventDefault();
  applyScrollBinding(e.deltaY < 0 ? 1 : -1);
};

const handleKeyDown = (e: KeyboardEvent) => {
  if (props.disabled) return;
  const tag = (e.target as HTMLElement)?.tagName;
  if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;

  if (e.key === 'Escape') {
    if (stickDirTarget.value) {
      e.preventDefault();
      e.stopPropagation();
      stickDirTarget.value = null;
      return;
    }
    if (captureTarget.value !== 'primary') {
      e.preventDefault();
      e.stopPropagation();
      captureTarget.value = 'primary';
      return;
    }
    return; // Let App.vue Esc handler return to All Controls
  }

  // Interactive Analog Stick Direction Capture
  if (isStick.value && stickDirTarget.value) {
    e.preventDefault();
    e.stopPropagation();
    const codeStr = mapKeyboardEventToCode(e);
    patchStick({ [stickDirTarget.value]: codeStr });
    stickDirTarget.value = null;
    return;
  }

  if (isStick.value || isTouchpad.value || isLightbar.value || activator.value === 'fn_modifier') return;

  e.preventDefault();
  e.stopPropagation();

  const codeStr = mapKeyboardEventToCode(e);
  if (applySubCapture({ type: 'key', code: codeStr })) return;

  selectedMediaCode.value = '';
  if (comboMode.value) {
    if (!comboCodes.value.includes(codeStr) && comboCodes.value.length < 4) {
      comboCodes.value.push(codeStr);
    }
    syncComboAndCommit();
  } else {
    comboCodes.value = [codeStr];
    syncComboAndCommit();
  }
};

onMounted(() => {
  window.addEventListener('keydown', handleKeyDown);
});

onUnmounted(() => {
  window.removeEventListener('keydown', handleKeyDown);
});
</script>

<template>
  <div class="inspector-card glass-panel">
    <!-- Unified Header -->
    <header class="inspector-header">
      <button type="button" class="back-pill-btn" @click="emit('back')">
        <CosmicIcon name="chevron-down" size="13" class="back-arrow-left" />
        <span>All Controls</span>
      </button>

      <Transition name="inspector-swap" mode="out-in" :duration="{ enter: 320, leave: 260 }">
        <div :key="controlId" class="header-control-meta">
          <ControllerButtonIcon :control-id="controlId" :platform-mode="platformMode" size="20" />
          <span class="header-control-title">{{ controlTitle }}</span>
        </div>
      </Transition>

      <button
        type="button"
        class="clear-header-btn"
        title="Reset / Clear Control"
        @click="emit('clear-control', controlId)"
      >
        <CosmicIcon name="x" size="12" />
      </button>
    </header>

    <!-- Scrollable Flat Settings Body -->
    <div class="inspector-body custom-scroll">
      <Transition name="inspector-swap" mode="out-in" :duration="{ enter: 320, leave: 260 }">
        <div :key="controlId" class="inspector-swap-content">
          <!-- ================================================================
               1. ANALOG STICK INSPECTOR (With Interactive Keycap Diamond)
               ================================================================ -->
      <template v-if="isStick">
        <div class="flat-row">
          <div class="row-label-col">
            <span class="row-title">Stick Mode</span>
            <span class="row-sub">Keys, mouse aim, or off</span>
          </div>
          <div class="segmented-pill">
            <button
              v-for="m in stickModeOptions"
              :key="m.id"
              type="button"
              class="seg-btn"
              :class="{ active: localStick.mode === m.id }"
              @click="patchStick({ mode: m.id })"
            >
              {{ m.label }}
            </button>
          </div>
        </div>

        <!-- Clickable Directional Keycap Diamond -->
        <div v-if="localStick.mode === 'digital_keys'" class="flat-block">
          <div class="row-label-col">
            <span class="row-title">Directional Bindings</span>
            <span class="row-sub">
              {{ stickDirTarget ? `Press any key for ${stickDirTarget.toUpperCase()}...` : 'Click a direction tile, then press a key' }}
            </span>
          </div>
          <div class="stick-diamond">
            <button
              type="button"
              class="dir-keycap dir-up"
              :class="{ listening: stickDirTarget === 'up' }"
              @click="stickDirTarget = stickDirTarget === 'up' ? null : 'up'"
            >
              <span class="dir-arrow">↑</span>
              <span class="dir-code">{{ stickDirTarget === 'up' ? '...' : formatKeyCodeLabel(localStick.up || 'w') }}</span>
            </button>
            <div class="dir-middle-row">
              <button
                type="button"
                class="dir-keycap"
                :class="{ listening: stickDirTarget === 'left' }"
                @click="stickDirTarget = stickDirTarget === 'left' ? null : 'left'"
              >
                <span class="dir-arrow">←</span>
                <span class="dir-code">{{ stickDirTarget === 'left' ? '...' : formatKeyCodeLabel(localStick.left || 'a') }}</span>
              </button>
              <div class="dir-center-hub">
                <ControllerButtonIcon :control-id="controlId" :platform-mode="platformMode" size="22" />
              </div>
              <button
                type="button"
                class="dir-keycap"
                :class="{ listening: stickDirTarget === 'right' }"
                @click="stickDirTarget = stickDirTarget === 'right' ? null : 'right'"
              >
                <span class="dir-arrow">→</span>
                <span class="dir-code">{{ stickDirTarget === 'right' ? '...' : formatKeyCodeLabel(localStick.right || 'd') }}</span>
              </button>
            </div>
            <button
              type="button"
              class="dir-keycap dir-down"
              :class="{ listening: stickDirTarget === 'down' }"
              @click="stickDirTarget = stickDirTarget === 'down' ? null : 'down'"
            >
              <span class="dir-arrow">↓</span>
              <span class="dir-code">{{ stickDirTarget === 'down' ? '...' : formatKeyCodeLabel(localStick.down || 's') }}</span>
            </button>
          </div>
        </div>

        <!-- Mouse Mode Tuning -->
        <template v-if="localStick.mode === 'mouse'">
          <div class="flat-block">
            <div class="slider-meta-row">
              <span class="row-title">Pointer Sensitivity</span>
              <span class="value-pill">{{ (localStick.sensitivity ?? 1.2).toFixed(1) }}x</span>
            </div>
            <GlassSlider
              :model-value="localStick.sensitivity ?? 1.2"
              :min="0.2"
              :max="4.0"
              :step="0.1"
              @update:model-value="patchStick({ sensitivity: $event })"
            />
          </div>

          <div class="flat-row">
            <span class="row-title">Response Curve</span>
            <div class="segmented-pill">
              <button
                v-for="c in stickCurveOptions"
                :key="c.id"
                type="button"
                class="seg-btn"
                :class="{ active: localStick.curve === c.id }"
                @click="patchStick({ curve: c.id })"
              >
                {{ c.label }}
              </button>
            </div>
          </div>

          <div class="flat-row">
            <div class="row-label-col">
              <span class="row-title">Invert Y-Axis</span>
              <span class="row-sub">Flip vertical camera look</span>
            </div>
            <button
              type="button"
              class="mac-switch"
              :class="{ on: localStick.invert_y }"
              @click="patchStick({ invert_y: !localStick.invert_y })"
            >
              <span class="switch-knob"></span>
            </button>
          </div>
        </template>

        <!-- Deadzone -->
        <div v-if="localStick.mode !== 'none'" class="flat-block">
          <div class="slider-meta-row">
            <span class="row-title">Center Deadzone</span>
            <span class="value-pill">{{ localStick.deadzone }}</span>
          </div>
          <GlassSlider
            :model-value="localStick.deadzone"
            :min="10"
            :max="400"
            :step="5"
            @update:model-value="patchStick({ deadzone: $event })"
          />
        </div>

        <!-- Integrated Stick Click (L3 / R3) -->
        <div class="flat-row">
          <div class="row-label-col">
            <span class="row-title">Stick Click ({{ stickClickId.toUpperCase() }})</span>
            <span class="row-sub">Current: {{ stickClickSummary }}</span>
          </div>
          <button
            type="button"
            class="inline-action-btn"
            @click="emit('select-control', stickClickId)"
          >
            <span>Configure</span>
            <CosmicIcon name="chevron-right" size="12" />
          </button>
        </div>
      </template>

      <!-- ================================================================
           2. TOUCHPAD INSPECTOR
           ================================================================ -->
      <template v-else-if="isTouchpad">
        <div class="flat-row">
          <div class="row-label-col">
            <span class="row-title">Touchpad Pointer</span>
            <span class="row-sub">Move cursor with 1 finger</span>
          </div>
          <button
            type="button"
            class="mac-switch"
            :class="{ on: localTrackpad.enabled }"
            @click="patchTrackpad({ enabled: !localTrackpad.enabled })"
          >
            <span class="switch-knob"></span>
          </button>
        </div>

        <template v-if="localTrackpad.enabled">
          <div class="flat-block">
            <div class="slider-meta-row">
              <span class="row-title">Pointer Sensitivity</span>
              <span class="value-pill">{{ localTrackpad.sensitivity.toFixed(2) }}x</span>
            </div>
            <GlassSlider
              :model-value="localTrackpad.sensitivity"
              :min="0.3"
              :max="3.0"
              :step="0.05"
              @update:model-value="patchTrackpad({ sensitivity: $event })"
            />
          </div>

          <div class="flat-row">
            <div class="row-label-col">
              <span class="row-title">Tap to Click</span>
              <span class="row-sub">Quick single-finger tap sends Left Click</span>
            </div>
            <button
              type="button"
              class="mac-switch"
              :class="{ on: localTrackpad.tapToClick }"
              @click="patchTrackpad({ tapToClick: !localTrackpad.tapToClick })"
            >
              <span class="switch-knob"></span>
            </button>
          </div>

          <div class="flat-row">
            <div class="row-label-col">
              <span class="row-title">Two-Finger Scroll</span>
              <span class="row-sub">Swipe vertically with two fingers</span>
            </div>
            <button
              type="button"
              class="mac-switch"
              :class="{ on: localTrackpad.twoFingerScroll }"
              @click="patchTrackpad({ twoFingerScroll: !localTrackpad.twoFingerScroll })"
            >
              <span class="switch-knob"></span>
            </button>
          </div>

          <div v-if="localTrackpad.twoFingerScroll" class="flat-block">
            <div class="slider-meta-row">
              <span class="row-title">Scroll Speed</span>
              <span class="value-pill">{{ localTrackpad.scrollSpeed.toFixed(1) }}x</span>
            </div>
            <GlassSlider
              :model-value="localTrackpad.scrollSpeed"
              :min="0.3"
              :max="3.0"
              :step="0.1"
              @update:model-value="patchTrackpad({ scrollSpeed: $event })"
            />
          </div>

          <div class="flat-row">
            <div class="row-label-col">
              <span class="row-title">Physical Click</span>
              <span class="row-sub">When pressing the pad down</span>
            </div>
            <select
              class="flat-select"
              :value="localTrackpad.clickAction === 'none' ? 'none' : (localTrackpad.clickCode || 'MOUSE_LEFT')"
              @change="(e) => {
                const val = (e.target as HTMLSelectElement).value;
                if (val === 'none') patchTrackpad({ clickAction: 'none', clickCode: undefined });
                else if (val.startsWith('MOUSE_')) patchTrackpad({ clickAction: 'mouse_button', clickCode: val });
                else patchTrackpad({ clickAction: 'key', clickCode: val });
              }"
            >
              <option value="MOUSE_LEFT">Left Click</option>
              <option value="MOUSE_RIGHT">Right Click</option>
              <option value="MOUSE_MIDDLE">Middle Click</option>
              <option value="KEY_SPACE">Space</option>
              <option value="KEY_RETURN">Enter</option>
              <option value="KEY_TAB">Tab</option>
              <option value="none">Disabled</option>
            </select>
          </div>
        </template>
      </template>

      <!-- ================================================================
           2.5. PS5 LIGHTBAR INSPECTOR (Per-Game DualSense LED)
           ================================================================ -->
      <template v-else-if="isLightbar">
        <div class="flat-row">
          <div class="row-label-col">
            <span class="row-title">Match App Theme</span>
            <span class="row-sub">Follow your active theme accent color</span>
          </div>
          <button
            type="button"
            class="mac-switch"
            :class="{ on: localLightbar.matchTheme }"
            @click="patchLightbar({ matchTheme: !localLightbar.matchTheme })"
          >
            <span class="switch-knob"></span>
          </button>
        </div>

        <div class="flat-block">
          <div class="slider-meta-row">
            <span class="row-title">Game Lightbar Color</span>
            <span class="value-pill">{{ effectiveLightbarPreview.toUpperCase() }}</span>
          </div>
          <div class="lightbar-swatch-grid">
            <button
              v-for="preset in LIGHTBAR_PRESETS"
              :key="preset.hex"
              type="button"
              class="quick-pill lightbar-swatch-btn"
              :class="{
                active:
                  !localLightbar.matchTheme &&
                  localLightbar.color.toLowerCase() === preset.hex.toLowerCase(),
              }"
              @click="patchLightbar({ matchTheme: false, color: preset.hex })"
            >
              <span
                class="lightbar-dot"
                :style="{
                  backgroundColor: preset.hex,
                  boxShadow: preset.hex === '#000000' ? 'none' : `0 0 8px ${preset.hex}`,
                }"
              ></span>
              <span>{{ preset.name }}</span>
            </button>

            <label class="quick-pill lightbar-swatch-btn custom-color-label" title="Pick custom lightbar color">
              <input
                type="color"
                class="native-color-chip"
                :value="effectiveLightbarPreview"
                @input="patchLightbar({ matchTheme: false, color: ($event.target as HTMLInputElement).value })"
              />
              <span>Custom</span>
            </label>
          </div>
        </div>
      </template>

      <!-- ================================================================
           3. BUTTON / TRIGGER / D-PAD / SYSTEM INSPECTOR
           ================================================================ -->
      <template v-else>
        <template v-if="activator !== 'fn_modifier'">
          <!-- Capture Mode Row -->
          <div class="flat-row">
            <span class="row-title">Capture Mode</span>
            <div class="segmented-pill">
              <button
                type="button"
                class="seg-btn"
                :class="{ active: !comboMode }"
                @click="setComboMode(false)"
              >
                Single Input
              </button>
              <button
                type="button"
                class="seg-btn"
                :class="{ active: comboMode }"
                @click="setComboMode(true)"
              >
                Key Combo (4)
              </button>
            </div>
          </div>

          <!-- Recessed Capture Pad -->
          <div class="flat-block">
            <div
              class="capture-pad"
              :class="{ listening: captureTarget !== 'primary' || currentBinding.type !== 'none' }"
              @mousedown="handlePadMouseDown"
              @wheel="handlePadWheel"
              @contextmenu.prevent
            >
              <div
                v-if="currentBinding.type === 'key' && comboCodes.length > 0"
                class="combo-chips-wrap"
              >
                <template v-for="(c, idx) in comboCodes" :key="c + idx">
                  <span v-if="idx > 0" class="combo-plus">+</span>
                  <span class="keycap-chip">
                    <span>{{ formatKeyCodeLabel(c) }}</span>
                    <button
                      v-if="comboMode"
                      type="button"
                      class="chip-x-btn"
                      @click.stop="removeComboKey(idx)"
                    >
                      ×
                    </button>
                  </span>
                </template>
              </div>
              <div v-else class="captured-pill" :class="{ unmapped: currentBinding.type === 'none' }">
                {{ formatSubBindingSummary(currentBinding) }}
              </div>

              <p class="pad-hint">
                <template v-if="captureTarget === 'hold'">
                  Listening for <strong>Hold Action</strong> — press key, or click/scroll here
                </template>
                <template v-else-if="captureTarget === 'shift'">
                  Listening for <strong>Fn Layer Action</strong> — press key, or click/scroll here
                </template>
                <template v-else>
                  {{ comboMode ? 'Press keys in order (e.g. Shift + X + Y)' : 'Press any key · Click or scroll inside this pad' }}
                </template>
              </p>
            </div>

            <!-- Quick Mouse / Scroll Pills -->
            <div class="quick-mouse-row">
              <button type="button" class="quick-pill" @click="applyMouseBinding('MOUSE_LEFT')">L-Click</button>
              <button type="button" class="quick-pill" @click="applyMouseBinding('MOUSE_RIGHT')">R-Click</button>
              <button type="button" class="quick-pill" @click="applyMouseBinding('MOUSE_MIDDLE')">M-Click</button>
              <button type="button" class="quick-pill" @click="applyScrollBinding(1)">Scroll ↑</button>
              <button type="button" class="quick-pill" @click="applyScrollBinding(-1)">Scroll ↓</button>
            </div>
          </div>

          <!-- Contextual Tier 2: Scroll Rate -->
          <template v-if="currentBinding.type === 'mouse_scroll'">
            <div class="flat-row">
              <span class="row-title">Scroll Input Rate</span>
              <div class="segmented-pill">
                <button
                  type="button"
                  class="seg-btn"
                  :class="{ active: scrollMode === 'once' }"
                  @click="scrollMode = 'once'; commitButtonBinding()"
                >
                  Once on Press
                </button>
                <button
                  type="button"
                  class="seg-btn"
                  :class="{ active: scrollMode === 'repeat' }"
                  @click="scrollMode = 'repeat'; commitButtonBinding()"
                >
                  Repeat Held
                </button>
              </div>
            </div>

            <div v-if="scrollMode === 'repeat'" class="flat-block">
              <div class="slider-meta-row">
                <span class="row-sub">Interval (50ms fast – 500ms slow)</span>
                <span class="value-pill">{{ scrollRepeatMs }} ms</span>
              </div>
              <GlassSlider
                :model-value="scrollRepeatMs"
                :min="50"
                :max="500"
                :step="10"
                @update:model-value="scrollRepeatMs = $event; commitButtonBinding()"
              />
            </div>
          </template>

          <!-- Contextual Tier 2: Turbo / Autoclicker -->
          <template v-else-if="currentBinding.type === 'key' || currentBinding.type === 'mouse_button'">
            <div class="flat-row">
              <span class="row-title">Turbo / Autoclicker</span>
              <div class="segmented-pill">
                <button
                  type="button"
                  class="seg-btn"
                  :class="{ active: turboMode === 'hold' }"
                  @click="turboMode = 'hold'; commitButtonBinding()"
                >
                  Normal Hold
                </button>
                <button
                  type="button"
                  class="seg-btn"
                  :class="{ active: turboMode === 'turbo' }"
                  @click="turboMode = 'turbo'; commitButtonBinding()"
                >
                  Turbo
                </button>
              </div>
            </div>

            <div v-if="turboMode === 'turbo'" class="flat-block">
              <div class="slider-meta-row">
                <span class="row-sub">Click Frequency (2 – 25 / sec)</span>
                <span class="value-pill">{{ turboHz }} / sec ({{ turboRepeatMs }} ms)</span>
              </div>
              <GlassSlider
                :model-value="turboHz"
                :min="2"
                :max="25"
                :step="1"
                @update:model-value="turboHz = $event; commitButtonBinding()"
              />
            </div>
          </template>

          <!-- Contextual Tier 2: Trigger Pull Threshold (L2 / R2) -->
          <div v-if="isTrigger" class="flat-block">
            <div class="slider-meta-row">
              <span class="row-title">Trigger Pull Threshold</span>
              <span class="value-pill">{{ triggerThresholdPct }}%</span>
            </div>
            <GlassSlider
              :model-value="triggerThresholdPct"
              :min="15"
              :max="95"
              :step="5"
              @update:model-value="triggerThresholdPct = $event; commitButtonBinding()"
            />
          </div>

          <!-- Media Shortcut -->
          <div class="flat-row">
            <span class="row-title">Media Shortcut</span>
            <select
              class="flat-select"
              :value="selectedMediaCode"
              @change="handleMediaSelect"
            >
              <option value="">None / Custom...</option>
              <option v-for="item in MEDIA_ACTIONS" :key="item.code" :value="item.code">
                {{ item.label }}
              </option>
            </select>
          </div>
        </template>

        <div v-else class="flat-block">
          <span class="row-title">Fn Layer Modifier Active</span>
          <span class="row-sub">
            Holding this button temporarily activates Layer 2 (Fn) bindings across your controller.
          </span>
        </div>

        <!-- Tier 3: Flat Collapsible Advanced Disclosure -->
        <button
          type="button"
          class="flat-disclosure-btn"
          @click="showAdvanced = !showAdvanced"
        >
          <span class="disclosure-left">
            <CosmicIcon :name="showAdvanced ? 'chevron-down' : 'chevron-right'" size="12" />
            <span>Advanced: Toggle, Tap/Hold &amp; Fn Layer</span>
          </span>
          <span class="value-pill">{{ advancedBadge }}</span>
        </button>

        <template v-if="showAdvanced">
          <div class="flat-block">
            <span class="row-title">Button Behavior</span>
            <div class="segmented-pill full-w">
              <button
                v-for="act in activatorOptions"
                :key="act.id"
                type="button"
                class="seg-btn"
                :class="{ active: activator === act.id }"
                @click="activator = act.id; captureTarget = 'primary'; commitButtonBinding()"
              >
                {{ act.label }}
              </button>
            </div>
          </div>

          <div v-if="activator === 'tap_hold'" class="flat-block">
            <div class="slider-meta-row">
              <span class="row-title">Hold Action (after {{ holdMs }} ms)</span>
              <span class="value-pill">{{ holdMs }} ms</span>
            </div>
            <GlassSlider
              :model-value="holdMs"
              :min="150"
              :max="600"
              :step="20"
              @update:model-value="holdMs = $event; commitButtonBinding()"
            />
            <div class="sub-action-row">
              <span class="sub-pill" :class="{ unmapped: !holdBinding }">
                {{ holdBinding ? formatSubBindingSummary(holdBinding) : 'No Hold Action' }}
              </span>
              <div class="sub-btns">
                <button
                  type="button"
                  class="inline-action-btn"
                  :class="{ listening: captureTarget === 'hold' }"
                  @click="captureTarget = captureTarget === 'hold' ? 'primary' : 'hold'"
                >
                  {{ captureTarget === 'hold' ? 'Listening...' : 'Capture Hold' }}
                </button>
                <button
                  v-if="holdBinding"
                  type="button"
                  class="clear-header-btn"
                  @click="holdBinding = null; commitButtonBinding()"
                >
                  ×
                </button>
              </div>
            </div>
          </div>

          <div v-if="activator !== 'fn_modifier'" class="flat-row">
            <div class="row-label-col">
              <span class="row-title">When Fn Held (Layer 2)</span>
              <span class="row-sub">{{ shiftBinding ? formatSubBindingSummary(shiftBinding) : 'Same as Normal' }}</span>
            </div>
            <div class="sub-btns">
              <button
                type="button"
                class="inline-action-btn"
                :class="{ listening: captureTarget === 'shift' }"
                @click="captureTarget = captureTarget === 'shift' ? 'primary' : 'shift'"
              >
                {{ captureTarget === 'shift' ? 'Listening...' : 'Capture Fn' }}
              </button>
              <button
                v-if="shiftBinding"
                type="button"
                class="clear-header-btn"
                @click="shiftBinding = null; commitButtonBinding()"
              >
                ×
              </button>
            </div>
          </div>
        </template>
      </template>
        </div>
      </Transition>
    </div>
  </div>
</template>

<style scoped>
.inspector-card {
  display: flex;
  flex-direction: column;
  height: 100%;
  border-radius: 24px;
  background-color: var(--glass-surface);
  background-image: linear-gradient(
    135deg,
    rgba(var(--accent-custom-rgb, 125, 211, 252), calc(var(--glass-tint-val, 0.14) * 0.50)) 0%,
    rgba(var(--accent-custom-rgb, 125, 211, 252), calc(var(--glass-tint-val, 0.14) * 0.12)) 40%,
    transparent 85%
  );
  backdrop-filter: blur(var(--glass-blur-val, 28px)) saturate(190%);
  -webkit-backdrop-filter: blur(var(--glass-blur-val, 28px)) saturate(190%);
  border: 1px solid var(--glass-border);
  overflow: hidden;
}

.inspector-header {
  display: grid;
  grid-template-columns: 1fr auto 1fr;
  align-items: center;
  gap: 10px;
  padding: 14px 18px;
  border-bottom: 1px solid var(--glass-border-subtle);
  flex-shrink: 0;
}

.back-pill-btn {
  justify-self: start;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 6px 12px;
  border-radius: 9999px;
  background: var(--glass-surface-pill);
  border: 1px solid var(--glass-border-subtle);
  color: var(--text-primary);
  font-size: 11.5px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s ease;
}

.back-pill-btn:hover {
  border-color: var(--accent-custom);
  color: var(--accent-text, var(--accent-custom));
}

.back-arrow-left {
  transform: rotate(90deg);
}

.header-control-meta {
  justify-self: center;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.header-control-title {
  font-size: 13.5px;
  font-weight: 700;
  color: var(--text-primary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.clear-header-btn {
  justify-self: end;
  width: 28px;
  height: 28px;
  border-radius: 50%;
  border: none;
  background: transparent;
  color: var(--text-muted);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: all 0.18s ease;
  flex-shrink: 0;
}

.clear-header-btn:hover {
  background: rgba(239, 68, 68, 0.14);
  color: #ef4444;
}

.inspector-body {
  flex: 1;
  overflow-y: auto;
  padding: 4px 18px 18px 18px;
  display: flex;
  flex-direction: column;
}

.inspector-swap-content {
  display: flex;
  flex-direction: column;
}

/* Explicit keyframes with blur(0px) endpoints so Chromium always interpolates */
.inspector-swap-leave-active {
  animation: inspectorBlurOut 0.26s cubic-bezier(0.4, 0, 1, 1) forwards;
}

.inspector-swap-enter-active {
  animation: inspectorBlurIn 0.32s cubic-bezier(0.16, 1, 0.3, 1) forwards;
}

@keyframes inspectorBlurOut {
  0% {
    filter: blur(0px);
    opacity: 1;
    transform: scale(1);
  }
  100% {
    filter: blur(14px);
    opacity: 0;
    transform: scale(0.98);
  }
}

@keyframes inspectorBlurIn {
  0% {
    filter: blur(14px);
    opacity: 0;
    transform: scale(1.02);
  }
  100% {
    filter: blur(0px);
    opacity: 1;
    transform: scale(1);
  }
}

/* Flat macOS-style hairline rows */
.flat-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 13px 0;
  border-bottom: 1px solid var(--glass-border-subtle);
}

.flat-block {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 13px 0;
  border-bottom: 1px solid var(--glass-border-subtle);
}

.row-label-col {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.row-title {
  font-size: 12.5px;
  font-weight: 600;
  color: var(--text-primary);
}

.row-sub {
  font-size: 11px;
  color: var(--text-muted);
}

.slider-meta-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.value-pill {
  font-family: var(--font-mono);
  font-size: 11px;
  font-weight: 700;
  color: var(--accent-text, var(--accent-custom));
  background: rgba(var(--accent-custom-rgb, 125, 211, 252), 0.14);
  border: 1px solid rgba(var(--accent-custom-rgb, 125, 211, 252), 0.32);
  padding: 2px 9px;
  border-radius: 9999px;
  flex-shrink: 0;
}

/* Segmented Controls */
.segmented-pill {
  display: inline-flex;
  padding: 3px;
  border-radius: 9999px;
  background: var(--glass-surface-pill);
  border: 1px solid var(--glass-border-subtle);
  gap: 3px;
  flex-shrink: 0;
}

.segmented-pill.full-w {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  width: 100%;
}

.seg-btn {
  padding: 5px 12px;
  border-radius: 9999px;
  border: 1px solid transparent;
  background: transparent;
  color: var(--text-secondary);
  font-size: 11px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.18s ease;
}

.seg-btn:hover {
  color: var(--text-primary);
}

.seg-btn.active {
  background: var(--selected-surface);
  border-color: var(--accent-custom);
  color: var(--accent-text, var(--accent-custom));
  font-weight: 700;
  box-shadow: var(--selected-shadow);
}

/* macOS Toggle Switch */
.mac-switch {
  position: relative;
  width: 40px;
  height: 22px;
  border-radius: 9999px;
  border: 1px solid var(--glass-border);
  background: var(--range-rail-bg, rgba(148, 163, 184, 0.25));
  cursor: pointer;
  transition: all 0.22s ease;
  flex-shrink: 0;
}

.mac-switch.on {
  background: var(--selected-surface);
  border-color: var(--accent-custom);
  box-shadow: var(--selected-shadow);
}

.switch-knob {
  position: absolute;
  top: 2px;
  left: 2px;
  width: 16px;
  height: 16px;
  border-radius: 50%;
  background: #ffffff;
  border: 1.5px solid transparent;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.28);
  transition: transform 0.22s cubic-bezier(0.22, 1, 0.36, 1), border-color 0.2s ease;
}

.mac-switch.on .switch-knob {
  transform: translateX(18px);
  border-color: var(--accent-custom);
}

/* Interactive Stick Diamond */
.stick-diamond {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 6px 0;
}

.dir-middle-row {
  display: flex;
  align-items: center;
  gap: 10px;
}

.dir-center-hub {
  width: 40px;
  height: 40px;
  border-radius: 50%;
  background: var(--glass-surface-pill);
  border: 1px solid var(--glass-border-subtle);
  display: flex;
  align-items: center;
  justify-content: center;
}

.dir-keycap {
  min-width: 78px;
  padding: 7px 14px;
  border-radius: 9999px;
  background: var(--glass-surface-pill);
  border: 1px solid var(--glass-border);
  color: var(--text-primary);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  cursor: pointer;
  transition: all 0.18s ease;
}

.dir-keycap:hover {
  border-color: var(--accent-custom);
  box-shadow: 0 0 12px -1px rgba(var(--accent-custom-rgb, 125, 211, 252), 0.28);
}

.dir-keycap.listening {
  border-color: var(--accent-custom);
  background: var(--selected-surface);
  box-shadow: var(--selected-shadow);
}

.dir-arrow {
  font-size: 11px;
  color: var(--text-muted);
}

.dir-code {
  font-family: var(--font-mono);
  font-size: 11.5px;
  font-weight: 700;
  color: var(--accent-text, var(--accent-custom));
}

/* Capture Pad */
.capture-pad {
  min-height: 82px;
  border-radius: 22px;
  background: var(--glass-surface-pill);
  border: 1px solid var(--glass-border);
  box-shadow: inset 0 2px 6px rgba(0, 0, 0, 0.12);
  padding: 12px 16px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 7px;
  cursor: crosshair;
  transition: all 0.2s ease;
}

.capture-pad.listening {
  border-color: var(--accent-custom);
  box-shadow: var(--selected-shadow), inset 0 2px 6px rgba(0, 0, 0, 0.12);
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
  font-size: 12px;
  font-weight: 700;
  color: var(--accent-text, var(--accent-custom));
  background: var(--selected-surface);
  border: 1.5px solid var(--accent-custom);
  box-shadow: var(--selected-shadow);
  padding: 4px 12px;
  border-radius: 9999px;
}

.chip-x-btn {
  border: none;
  background: transparent;
  color: var(--text-muted);
  font-size: 13px;
  line-height: 1;
  cursor: pointer;
  padding: 0 2px;
}

.chip-x-btn:hover {
  color: #ef4444;
}

.captured-pill {
  font-family: var(--font-mono);
  font-size: 13px;
  font-weight: 700;
  color: var(--accent-text, var(--accent-custom));
  background: var(--selected-surface);
  border: 1.5px solid var(--accent-custom);
  box-shadow: var(--selected-shadow);
  padding: 6px 18px;
  border-radius: 9999px;
}

.captured-pill.unmapped {
  color: var(--text-muted);
  background: transparent;
  border-color: var(--glass-border-subtle);
  box-shadow: none;
  font-weight: 500;
}

.pad-hint {
  font-size: 10.5px;
  color: var(--text-muted);
  text-align: center;
}

.quick-mouse-row {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  justify-content: center;
}

.quick-pill {
  padding: 4px 10px;
  border-radius: 9999px;
  border: 1px solid var(--glass-border-subtle);
  background: var(--glass-surface-pill);
  color: var(--text-secondary);
  font-size: 10.5px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.18s ease;
}

.quick-pill:hover,
.quick-pill.active {
  background: var(--selected-surface);
  border-color: var(--accent-custom);
  color: var(--accent-text, var(--accent-custom));
  box-shadow: var(--selected-shadow);
}

.lightbar-swatch-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 7px;
}

.lightbar-swatch-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 5px 11px;
}

.lightbar-dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  border: 1px solid rgba(255, 255, 255, 0.5);
  flex-shrink: 0;
}

.custom-color-label {
  cursor: pointer;
}

.native-color-chip {
  width: 14px;
  height: 14px;
  padding: 0;
  border: none;
  border-radius: 50%;
  background: none;
  cursor: pointer;
}

.flat-select {
  padding: 6px 14px;
  border-radius: 9999px;
  background: var(--input-bg);
  color: var(--text-primary);
  border: 1px solid var(--glass-border-subtle);
  font-size: 11.5px;
  font-family: var(--font-sans);
  outline: none;
  cursor: pointer;
}

.flat-select:focus,
.flat-select:hover {
  border-color: var(--accent-custom);
}

.flat-select option {
  background: var(--bg-sky-deep, #0c1220);
  color: var(--text-primary, #ffffff);
}

.flat-disclosure-btn {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
  padding: 13px 0;
  border: none;
  border-bottom: 1px solid var(--glass-border-subtle);
  background: transparent;
  color: var(--text-secondary);
  font-family: var(--font-sans);
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  transition: color 0.18s ease;
}

.flat-disclosure-btn:hover {
  color: var(--text-primary);
}

.disclosure-left {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.inline-action-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 5px 11px;
  border-radius: 9999px;
  border: 1px solid var(--btn-border);
  background: var(--btn-bg);
  color: var(--text-primary);
  font-size: 11px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.18s ease;
  flex-shrink: 0;
}

.inline-action-btn:hover,
.inline-action-btn.listening {
  background: var(--selected-surface);
  border-color: var(--accent-custom);
  color: var(--accent-text, var(--accent-custom));
  box-shadow: var(--selected-shadow);
}

.sub-action-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.sub-pill {
  font-family: var(--font-mono);
  font-size: 11px;
  font-weight: 700;
  color: var(--accent-text, var(--accent-custom));
  background: var(--glass-surface-pill);
  border: 1px solid var(--glass-border);
  padding: 4px 10px;
  border-radius: 9999px;
}

.sub-pill.unmapped {
  color: var(--text-muted);
  border-color: var(--glass-border-subtle);
  font-weight: 500;
}

.sub-btns {
  display: flex;
  align-items: center;
  gap: 4px;
}
</style>
