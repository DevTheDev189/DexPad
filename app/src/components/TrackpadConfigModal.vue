<script setup lang="ts">
import { ref, computed } from 'vue';
import type { TrackpadConfig, ButtonBindingType } from '../types/keymap';
import { DEFAULT_TRACKPAD_CONFIG, MAC_KEY_OPTIONS } from '../types/keymap';
import CosmicIcon from './CosmicIcon.vue';
import GlassSlider from './GlassSlider.vue';

const props = defineProps<{
  config?: TrackpadConfig;
}>();

const emit = defineEmits<{
  (e: 'close'): void;
  (e: 'save', config: TrackpadConfig): void;
}>();

const current = props.config || DEFAULT_TRACKPAD_CONFIG;

// Reactive state
const enabled = ref<boolean>(current.enabled ?? true);
const sensitivity = ref<number>(current.sensitivity ?? 1.25);
const clickAction = ref<ButtonBindingType>(current.clickAction ?? 'mouse_button');
const clickCode = ref<string>(current.clickCode ?? 'MOUSE_LEFT');
const tapToClick = ref<boolean>(current.tapToClick ?? true);
const twoFingerScroll = ref<boolean>(current.twoFingerScroll ?? true);
const scrollSpeed = ref<number>(current.scrollSpeed ?? 1.0);

// Interactive visualizer state
const touchX = ref<number>(50); // percentage 0-100
const touchY = ref<number>(50); // percentage 0-100
const isTouching = ref<boolean>(false);
const isClicked = ref<boolean>(false);
const rippleKey = ref<number>(0);

const handlePointerMove = (e: PointerEvent) => {
  if (!enabled.value) return;
  const target = e.currentTarget as HTMLElement;
  const rect = target.getBoundingClientRect();
  const x = Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100));
  const y = Math.max(0, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100));
  touchX.value = Math.round(x * 10) / 10;
  touchY.value = Math.round(y * 10) / 10;
  isTouching.value = true;
};

const handlePointerDown = (e: PointerEvent) => {
  if (!enabled.value) return;
  (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  isTouching.value = true;
  isClicked.value = true;
  rippleKey.value++;
};

const handlePointerUp = (e: PointerEvent) => {
  try {
    (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
  } catch {}
  isClicked.value = false;
};

const handlePointerLeave = () => {
  isTouching.value = false;
  isClicked.value = false;
};

const resetToDefaults = () => {
  enabled.value = DEFAULT_TRACKPAD_CONFIG.enabled;
  sensitivity.value = DEFAULT_TRACKPAD_CONFIG.sensitivity;
  clickAction.value = DEFAULT_TRACKPAD_CONFIG.clickAction;
  clickCode.value = DEFAULT_TRACKPAD_CONFIG.clickCode ?? 'MOUSE_LEFT';
  tapToClick.value = DEFAULT_TRACKPAD_CONFIG.tapToClick;
  twoFingerScroll.value = DEFAULT_TRACKPAD_CONFIG.twoFingerScroll;
  scrollSpeed.value = DEFAULT_TRACKPAD_CONFIG.scrollSpeed;
};

const saveChanges = () => {
  emit('save', {
    enabled: enabled.value,
    sensitivity: Number(sensitivity.value),
    clickAction: clickAction.value,
    clickCode: clickAction.value === 'none' ? undefined : clickCode.value,
    tapToClick: tapToClick.value,
    twoFingerScroll: twoFingerScroll.value,
    scrollSpeed: Number(scrollSpeed.value),
  });
};

const speedRatingLabel = computed(() => {
  const s = sensitivity.value;
  if (s < 0.7) return 'Slow / Ultra-Precision';
  if (s < 1.1) return 'Smooth Standard';
  if (s < 1.6) return 'Fast / Recommended';
  if (s < 2.2) return 'Very Fast';
  return 'Hyper-Speed';
});
</script>

<template>
  <div class="modal-backdrop" @click.self="emit('close')">
    <div class="modal-card glass-panel-elevated" role="dialog" aria-modal="true">
      <!-- Modal Header -->
      <div class="modal-header">
        <div class="title-group">
          <div class="header-icon">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <rect x="2" y="4" width="20" height="16" rx="4" />
              <line x1="2" y1="14" x2="22" y2="14" />
              <line x1="12" y1="14" x2="12" y2="20" />
            </svg>
          </div>
          <div>
            <h3 class="modal-title">Trackpad Settings</h3>
            <p class="modal-subtitle">
              Live finger tracking, pointer speed, touch gestures, and click configuration.
            </p>
          </div>
        </div>
        <button class="close-btn" title="Close" @click="emit('close')">
          <CosmicIcon name="x" size="16" />
        </button>
      </div>

      <!-- Scrollable Modal Body -->
      <div class="modal-body custom-scroll">
        <!-- Master Enable / Disable Banner -->
        <div class="toggle-card" :class="{ 'is-disabled': !enabled }">
          <div class="toggle-info">
            <div class="toggle-title-row">
              <span class="toggle-title">Trackpad Functionality</span>
              <span class="status-pill" :class="{ active: enabled }">
                {{ enabled ? 'Active' : 'Disabled' }}
              </span>
            </div>
            <p class="toggle-desc">
              When enabled, the DualSense capacitive surface behaves as a precision mouse pointer.
            </p>
          </div>
          <label class="switch-toggle">
            <input v-model="enabled" type="checkbox" />
            <span class="slider round"></span>
          </label>
        </div>

        <!-- Interactive Visualizer Surface -->
        <div class="visualizer-section" :class="{ dimmed: !enabled }">
          <div class="visualizer-header">
            <div class="viz-label-group">
              <span class="section-label">INTERACTIVE TRACKPAD SURFACE</span>
              <span class="touch-coords" v-if="isTouching">
                X: {{ touchX }}% &bull; Y: {{ touchY }}%
              </span>
              <span class="touch-coords idle" v-else>
                Move cursor or finger across surface
              </span>
            </div>
            <span class="touch-badge" :class="{ active: isTouching, clicked: isClicked }">
              {{ isClicked ? 'Physical Click' : isTouching ? 'Tracking Finger' : 'Surface Idle' }}
            </span>
          </div>

          <div
            class="touchpad-stage"
            @pointermove="handlePointerMove"
            @pointerdown="handlePointerDown"
            @pointerup="handlePointerUp"
            @pointerleave="handlePointerLeave"
          >
            <!-- Top Lightbar Ambient Glow -->
            <div class="touchpad-lightbar"></div>

            <!-- Subtle Grid Markings for Spatial Orientation -->
            <div class="touchpad-grid">
              <div class="center-crosshair"></div>
            </div>

            <!-- Finger Indicator with Ripple -->
            <div
              v-show="isTouching"
              class="finger-dot"
              :class="{ clicking: isClicked }"
              :style="{ left: `${touchX}%`, top: `${touchY}%` }"
            >
              <div class="dot-core"></div>
              <div class="dot-radar"></div>
              <div :key="rippleKey" class="click-ripple" v-if="isClicked"></div>
            </div>

            <!-- Surface Instruction Watermark -->
            <div class="surface-hint">
              <span>DualSense Capacitive Surface</span>
              <span class="sub-hint">Click & drag to test sensitivity and click behavior</span>
            </div>
          </div>
        </div>

        <!-- Mouse Sensitivity & Speed Slider -->
        <div class="setting-section" :class="{ dimmed: !enabled }">
          <div class="slider-header">
            <div class="label-with-meta">
              <label class="section-label">POINTER SENSITIVITY (MOUSE SPEED)</label>
              <span class="speed-rating-pill">{{ speedRatingLabel }}</span>
            </div>
            <span class="value-tag">{{ Number(sensitivity).toFixed(2) }}x</span>
          </div>
          <GlassSlider
            v-model="sensitivity"
            :min="0.2"
            :max="3.0"
            :step="0.05"
            :disabled="!enabled"
          />
          <div class="range-scale-labels">
            <span>0.2x Precision</span>
            <span>1.25x Balanced</span>
            <span>3.0x Swift</span>
          </div>
        </div>

        <!-- Click Behavior Action -->
        <div class="setting-section" :class="{ dimmed: !enabled }">
          <label class="section-label">CLICK BEHAVIOR (ON TOUCHPAD PRESS)</label>
          <div class="action-grid">
            <button
              type="button"
              class="action-card"
              :class="{ active: clickAction === 'mouse_button' && clickCode === 'MOUSE_LEFT' }"
              :disabled="!enabled"
              @click="clickAction = 'mouse_button'; clickCode = 'MOUSE_LEFT'"
            >
              <CosmicIcon name="radio" size="14" />
              <div class="action-meta">
                <span class="action-name">Primary Left Click</span>
                <span class="action-detail">Standard selection & button click</span>
              </div>
            </button>

            <button
              type="button"
              class="action-card"
              :class="{ active: clickAction === 'mouse_button' && clickCode === 'MOUSE_RIGHT' }"
              :disabled="!enabled"
              @click="clickAction = 'mouse_button'; clickCode = 'MOUSE_RIGHT'"
            >
              <CosmicIcon name="radio" size="14" />
              <div class="action-meta">
                <span class="action-name">Secondary Right Click</span>
                <span class="action-detail">Contextual menu & secondary action</span>
              </div>
            </button>

            <button
              type="button"
              class="action-card"
              :class="{ active: clickAction === 'mouse_button' && clickCode === 'MOUSE_MIDDLE' }"
              :disabled="!enabled"
              @click="clickAction = 'mouse_button'; clickCode = 'MOUSE_MIDDLE'"
            >
              <CosmicIcon name="radio" size="14" />
              <div class="action-meta">
                <span class="action-name">Middle Mouse Click</span>
                <span class="action-detail">Pan / open in new tab</span>
              </div>
            </button>

            <button
              type="button"
              class="action-card"
              :class="{ active: clickAction === 'key' }"
              :disabled="!enabled"
              @click="clickAction = 'key'"
            >
              <CosmicIcon name="edit" size="14" />
              <div class="action-meta">
                <span class="action-name">Custom Key Code</span>
                <span class="action-detail">Map click to keyboard key</span>
              </div>
            </button>
          </div>

          <!-- Key Selection Dropdown if 'key' mode chosen -->
          <Transition name="apple-text">
            <div v-if="clickAction === 'key'" class="custom-key-picker">
              <label class="picker-label">Select Key</label>
              <select v-model="clickCode" class="cosmic-select" :disabled="!enabled">
                <option v-for="k in MAC_KEY_OPTIONS" :key="k.code" :value="k.code">
                  {{ k.label }} ({{ k.code }})
                </option>
              </select>
            </div>
          </Transition>
        </div>

        <!-- Gesture Controls -->
        <div class="setting-section" :class="{ dimmed: !enabled }">
          <label class="section-label">TOUCH GESTURES</label>
          <div class="gesture-row">
            <div class="gesture-info">
              <span class="gesture-title">Tap to Click</span>
              <span class="gesture-desc">Light tap on surface registers as a quick click without pressing down physically.</span>
            </div>
            <label class="switch-toggle small">
              <input v-model="tapToClick" type="checkbox" :disabled="!enabled" />
              <span class="slider round"></span>
            </label>
          </div>

          <div class="gesture-row">
            <div class="gesture-info">
              <span class="gesture-title">Two-Finger Scrolling</span>
              <span class="gesture-desc">Drag two fingers across surface to scroll vertically and horizontally.</span>
            </div>
            <label class="switch-toggle small">
              <input v-model="twoFingerScroll" type="checkbox" :disabled="!enabled" />
              <span class="slider round"></span>
            </label>
          </div>

          <!-- Scroll Speed -->
          <Transition name="apple-text">
            <div v-if="twoFingerScroll" class="sub-slider-box">
              <div class="slider-header">
                <span class="sub-label">Scroll Speed</span>
                <span class="value-tag">{{ Number(scrollSpeed).toFixed(1) }}x</span>
              </div>
              <GlassSlider
                v-model="scrollSpeed"
                :min="0.5"
                :max="2.5"
                :step="0.1"
                :disabled="!enabled"
              />
            </div>
          </Transition>
        </div>
      </div>

      <!-- Modal Footer -->
      <div class="modal-footer">
        <button class="btn-reset" @click="resetToDefaults">
          <CosmicIcon name="refresh" size="13" />
          <span>Reset Defaults</span>
        </button>

        <div class="action-buttons">
          <button class="btn-cancel" @click="emit('close')">Cancel</button>
          <button class="btn-save" @click="saveChanges">
            <CosmicIcon name="check" size="14" />
            <span>Apply Changes</span>
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.modal-backdrop {
  position: fixed;
  inset: 0;
  background: rgba(3, 7, 18, 0.22);
  backdrop-filter: blur(5px);
  -webkit-backdrop-filter: blur(5px);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
  padding: 24px;
}

.modal-card {
  width: 100%;
  max-width: 620px;
  max-height: 90vh;
  display: flex;
  flex-direction: column;
  background-color: var(--glass-surface-elevated);
  background-image: linear-gradient(
    135deg,
    rgba(var(--accent-custom-rgb, 125, 211, 252), calc(var(--glass-tint-val, 0.14) * 0.40)) 0%,
    rgba(var(--accent-custom-rgb, 125, 211, 252), calc(var(--glass-tint-val, 0.14) * 0.08)) 45%,
    transparent 85%
  );
  backdrop-filter: blur(var(--glass-blur-val, 28px)) saturate(190%);
  -webkit-backdrop-filter: blur(var(--glass-blur-val, 28px)) saturate(190%);
  border: 1px solid var(--glass-border);
  border-radius: 24px;
  box-shadow: 0 28px 60px rgba(0, 0, 0, 0.55);
  overflow: hidden;
}

.modal-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 20px 24px;
  border-bottom: 1px solid var(--glass-border-subtle);
}

.title-group {
  display: flex;
  align-items: center;
  gap: 14px;
}

.header-icon {
  width: 44px;
  height: 44px;
  border-radius: 12px;
  background: var(--glass-surface-pill);
  border: 1px solid var(--glass-border-subtle);
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--accent-custom);
  box-shadow: 0 4px 12px rgba(var(--accent-custom-rgb, 125, 211, 252), 0.15);
}

.modal-title {
  margin: 0;
  font-size: 17px;
  font-weight: 700;
  color: var(--text-primary);
  letter-spacing: -0.01em;
}

.modal-subtitle {
  margin: 2px 0 0;
  font-size: 12px;
  color: var(--text-secondary);
}

.close-btn {
  width: 32px;
  height: 32px;
  border-radius: 10px;
  border: 1px solid var(--glass-border-subtle);
  background: var(--glass-surface-pill);
  color: var(--text-secondary);
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: all 0.2s ease;
}

.close-btn:hover {
  background: var(--glass-surface-elevated);
  color: var(--text-primary);
  border-color: var(--glass-border);
}

.modal-body {
  padding: 18px 24px;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 15px;
}

/* Master Toggle Banner */
.toggle-card {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16px 20px;
  background: var(--glass-surface-pill);
  border: 1px solid var(--glass-border-subtle);
  border-radius: 16px;
  transition: all 0.25s ease;
}

.toggle-card.is-disabled {
  opacity: 0.75;
}

.toggle-title-row {
  display: flex;
  align-items: center;
  gap: 10px;
}

.toggle-title {
  font-size: 14px;
  font-weight: 700;
  color: var(--text-primary);
}

.status-pill {
  font-size: 10.5px;
  font-weight: 700;
  text-transform: uppercase;
  padding: 2px 8px;
  border-radius: 9999px;
  background: rgba(148, 163, 184, 0.2);
  color: var(--text-muted);
}

.status-pill.active {
  background: rgba(var(--accent-custom-rgb, 125, 211, 252), 0.22);
  color: var(--accent-text, var(--accent-custom));
  border: 1px solid rgba(var(--accent-custom-rgb, 125, 211, 252), 0.45);
}

.toggle-desc {
  margin: 4px 0 0;
  font-size: 11.5px;
  color: var(--text-secondary);
  line-height: 1.4;
}

/* Switch Toggle Component */
.switch-toggle {
  position: relative;
  display: inline-block;
  width: 48px;
  height: 26px;
  flex-shrink: 0;
}

.switch-toggle.small {
  width: 40px;
  height: 22px;
}

.switch-toggle input {
  opacity: 0;
  width: 0;
  height: 0;
}

.slider {
  position: absolute;
  cursor: pointer;
  inset: 0;
  background-color: var(--range-rail-bg, rgba(255, 255, 255, 0.16));
  border: 1px solid var(--glass-border-subtle);
  transition: 0.3s cubic-bezier(0.16, 1, 0.3, 1);
}

.slider:before {
  position: absolute;
  content: "";
  height: 18px;
  width: 18px;
  left: 3px;
  bottom: 3px;
  background-color: var(--text-secondary);
  transition: 0.3s cubic-bezier(0.16, 1, 0.3, 1);
}

.switch-toggle.small .slider:before {
  height: 14px;
  width: 14px;
  left: 3px;
  bottom: 3px;
}

input:checked + .slider {
  background-color: var(--accent-custom);
  border-color: var(--accent-custom);
  box-shadow: 0 2px 8px rgba(var(--accent-custom-rgb, 125, 211, 252), 0.35);
}

input:checked + .slider:before {
  transform: translateX(22px);
  background-color: #ffffff;
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.25);
}

.switch-toggle.small input:checked + .slider:before {
  transform: translateX(18px);
}

.slider.round {
  border-radius: 9999px;
}

.slider.round:before {
  border-radius: 50%;
}

/* Interactive Surface Visualizer */
.visualizer-section {
  display: flex;
  flex-direction: column;
  gap: 10px;
  transition: opacity 0.25s ease;
}

.visualizer-section.dimmed,
.setting-section.dimmed {
  opacity: 0.45;
  pointer-events: none;
}

.visualizer-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.viz-label-group {
  display: flex;
  align-items: baseline;
  gap: 10px;
}

.section-label {
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.06em;
  color: var(--text-muted);
}

.touch-coords {
  font-size: 11px;
  font-family: var(--font-mono, monospace);
  font-weight: 700;
  color: var(--accent-text, var(--accent-custom));
}

.touch-coords.idle {
  color: var(--text-muted);
  font-family: var(--font-sans);
  font-weight: 500;
}

.touch-badge {
  font-size: 10px;
  font-weight: 700;
  padding: 3px 10px;
  border-radius: 9999px;
  background: var(--glass-surface-pill);
  border: 1px solid var(--glass-border-subtle);
  color: var(--text-muted);
  transition: all 0.2s ease;
}

.touch-badge.active {
  background: rgba(var(--accent-custom-rgb, 125, 211, 252), 0.22);
  border-color: var(--accent-custom);
  color: var(--accent-text, var(--accent-custom));
}

.touch-badge.clicked {
  background: var(--accent-custom);
  color: var(--text-on-accent, #ffffff);
}

.touchpad-stage {
  position: relative;
  width: 100%;
  height: 152px;
  background-color: rgba(15, 23, 42, 0.75);
  background-image:
    radial-gradient(circle at 50% 20%, rgba(var(--accent-custom-rgb, 125, 211, 252), 0.12) 0%, transparent 75%),
    radial-gradient(rgba(255, 255, 255, 0.08) 1px, transparent 1px);
  background-size: 100% 100%, 16px 16px;
  border: 1.5px solid var(--glass-border);
  border-radius: 18px;
  overflow: hidden;
  cursor: crosshair;
  user-select: none;
  touch-action: none;
  box-shadow: inset 0 2px 10px rgba(0, 0, 0, 0.4), 0 8px 24px rgba(0, 0, 0, 0.2);
}

.theme-light .touchpad-stage {
  background-color: rgba(241, 245, 249, 0.90);
  background-image:
    radial-gradient(circle at 50% 20%, rgba(var(--accent-custom-rgb, 125, 211, 252), 0.20) 0%, transparent 75%),
    radial-gradient(rgba(15, 23, 42, 0.10) 1px, transparent 1px);
  background-size: 100% 100%, 16px 16px;
  box-shadow: inset 0 2px 6px rgba(0, 0, 0, 0.06), 0 8px 20px rgba(0, 0, 0, 0.05);
}

.touchpad-lightbar {
  position: absolute;
  top: 4px;
  left: 20%;
  right: 20%;
  height: 3px;
  border-radius: 9999px;
  background: var(--accent-custom);
  box-shadow: 0 0 10px rgba(var(--accent-custom-rgb, 125, 211, 252), 0.75);
  opacity: 0.90;
}

.touchpad-grid {
  position: absolute;
  inset: 0;
  pointer-events: none;
  display: flex;
  align-items: center;
  justify-content: center;
}

.center-crosshair {
  width: 14px;
  height: 14px;
  position: relative;
}

.center-crosshair:before,
.center-crosshair:after {
  content: "";
  position: absolute;
  background: rgba(255, 255, 255, 0.15);
}

.theme-light .center-crosshair:before,
.theme-light .center-crosshair:after {
  background: rgba(0, 0, 0, 0.12);
}

.center-crosshair:before {
  top: 6px;
  left: 0;
  right: 0;
  height: 1px;
}

.center-crosshair:after {
  left: 6px;
  top: 0;
  bottom: 0;
  width: 1px;
}

/* Finger Dot on Surface */
.finger-dot {
  position: absolute;
  transform: translate(-50%, -50%);
  pointer-events: none;
  width: 36px;
  height: 36px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.dot-core {
  width: 14px;
  height: 14px;
  border-radius: 50%;
  background: var(--accent-custom);
  box-shadow: 0 0 12px var(--accent-custom);
  transition: transform 0.15s ease;
}

.finger-dot.clicking .dot-core {
  transform: scale(1.4);
  background: #ffffff;
  box-shadow: 0 0 18px #ffffff;
}

.dot-radar {
  position: absolute;
  inset: 2px;
  border-radius: 50%;
  border: 1.5px solid var(--accent-custom);
  opacity: 0.6;
  animation: radarPulse 1.8s ease-out infinite;
}

.click-ripple {
  position: absolute;
  width: 60px;
  height: 60px;
  border-radius: 50%;
  border: 2px solid var(--accent-custom);
  animation: rippleExpand 0.4s ease-out forwards;
}

@keyframes radarPulse {
  0% { transform: scale(0.6); opacity: 0.9; }
  100% { transform: scale(1.6); opacity: 0; }
}

@keyframes rippleExpand {
  0% { transform: scale(0.3); opacity: 1; }
  100% { transform: scale(2.2); opacity: 0; }
}

.surface-hint {
  position: absolute;
  bottom: 12px;
  left: 0;
  right: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  pointer-events: none;
  font-size: 11px;
  font-weight: 600;
  color: var(--text-muted);
  opacity: 0.7;
}

.surface-hint .sub-hint {
  font-size: 10px;
  opacity: 0.8;
  margin-top: 1px;
}

/* Sensitivity Slider */
.setting-section {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.slider-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.label-with-meta {
  display: flex;
  align-items: center;
  gap: 8px;
}

.speed-rating-pill {
  font-size: 10.5px;
  font-weight: 700;
  padding: 2px 8px;
  border-radius: 9999px;
  background: var(--glass-surface-pill);
  border: 1px solid var(--glass-border-subtle);
  color: var(--accent-text, var(--accent-custom));
}

.value-tag {
  font-size: 13px;
  font-weight: 700;
  font-family: var(--font-mono, monospace);
  color: var(--text-primary);
}

.cosmic-range {
  -webkit-appearance: none;
  width: 100%;
  height: 6px;
  border-radius: 9999px;
  background: var(--range-rail-bg, rgba(255, 255, 255, 0.16));
  border: 1px solid var(--glass-border-subtle);
  outline: none;
}

.cosmic-range::-webkit-slider-thumb {
  -webkit-appearance: none;
  width: 18px;
  height: 18px;
  border-radius: 50%;
  background: var(--accent-custom);
  cursor: pointer;
  box-shadow: 0 0 10px rgba(var(--accent-custom-rgb, 125, 211, 252), 0.5);
  border: 2px solid #ffffff;
  transition: transform 0.15s ease;
}

.cosmic-range::-webkit-slider-thumb:hover {
  transform: scale(1.18);
}

.range-scale-labels {
  display: flex;
  justify-content: space-between;
  font-size: 10.5px;
  color: var(--text-muted);
}

/* Action Grid */
.action-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 10px;
}

.action-card {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  padding: 12px 14px;
  border-radius: 14px;
  background: var(--glass-surface-pill);
  border: 1px solid var(--glass-border-subtle);
  color: var(--text-secondary);
  cursor: pointer;
  text-align: left;
  transition: all 0.2s ease;
}

.action-card:hover:not(:disabled) {
  background: var(--glass-surface-elevated);
  color: var(--text-primary);
  border-color: var(--glass-border);
}

.action-card.active {
  background: var(--glass-surface-elevated);
  border-color: var(--accent-custom);
  color: var(--accent-text, var(--accent-custom));
  box-shadow: 0 2px 12px rgba(var(--accent-custom-rgb, 125, 211, 252), 0.2);
}

.action-meta {
  display: flex;
  flex-direction: column;
}

.action-name {
  font-size: 12.5px;
  font-weight: 700;
  color: var(--text-primary);
}

.action-card.active .action-name {
  color: var(--accent-text, var(--accent-custom));
}

.action-detail {
  font-size: 10.5px;
  color: var(--text-muted);
  margin-top: 2px;
}

.custom-key-picker {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 12px 14px;
  background: var(--glass-surface-pill);
  border: 1px solid var(--glass-border-subtle);
  border-radius: 12px;
}

.picker-label {
  font-size: 11px;
  font-weight: 600;
  color: var(--text-secondary);
}

.cosmic-select {
  padding: 8px 12px;
  background: var(--glass-surface-elevated);
  border: 1px solid var(--glass-border);
  border-radius: 10px;
  color: var(--text-primary);
  font-size: 12px;
  font-family: var(--font-sans);
  outline: none;
}

/* Gesture Controls */
.gesture-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 16px;
  background: var(--glass-surface-pill);
  border: 1px solid var(--glass-border-subtle);
  border-radius: 14px;
}

.gesture-info {
  display: flex;
  flex-direction: column;
}

.gesture-title {
  font-size: 13px;
  font-weight: 700;
  color: var(--text-primary);
}

.gesture-desc {
  font-size: 11px;
  color: var(--text-secondary);
  margin-top: 2px;
}

.sub-slider-box {
  padding: 10px 16px;
  background: var(--glass-surface-pill);
  border: 1px solid var(--glass-border-subtle);
  border-radius: 12px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.sub-label {
  font-size: 11.5px;
  font-weight: 600;
  color: var(--text-secondary);
}

/* Modal Footer */
.modal-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16px 24px;
  border-top: 1px solid var(--glass-border-subtle);
  background: var(--glass-surface-pill);
}

.btn-reset {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 8px 14px;
  border-radius: 10px;
  border: 1px solid var(--glass-border-subtle);
  background: transparent;
  color: var(--text-secondary);
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s ease;
}

.btn-reset:hover {
  background: var(--glass-surface-elevated);
  color: var(--text-primary);
}

.action-buttons {
  display: flex;
  align-items: center;
  gap: 10px;
}

.btn-cancel {
  padding: 8px 16px;
  border-radius: 10px;
  border: 1px solid var(--glass-border-subtle);
  background: transparent;
  color: var(--text-secondary);
  font-size: 12.5px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s ease;
}

.btn-cancel:hover {
  background: var(--glass-surface-elevated);
  color: var(--text-primary);
}

.btn-save {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 8px 18px;
  border-radius: 10px;
  border: none;
  background: var(--accent-custom);
  color: var(--text-on-accent, #ffffff);
  font-size: 12.5px;
  font-weight: 700;
  cursor: pointer;
  box-shadow: 0 4px 14px rgba(var(--accent-custom-rgb, 125, 211, 252), 0.35);
  transition: all 0.2s ease;
}

.btn-save:hover {
  filter: brightness(1.08);
  transform: translateY(-1px);
}

@keyframes fadeIn {
  from { opacity: 0; }
  to { opacity: 1; }
}

@keyframes scaleUp {
  from { opacity: 0; transform: scale(0.96) translateY(8px); }
  to { opacity: 1; transform: scale(1) translateY(0); }
}
</style>
