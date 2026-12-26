<script setup lang="ts">
import { computed } from 'vue';
import type { PicoBootloaderDevice } from '../composables/useSerial';
import CosmicIcon from './CosmicIcon.vue';

const props = defineProps<{
  isOpen: boolean;
  device: PicoBootloaderDevice | null;
  isFlashing: boolean;
  flashStatus: string | null;
  flashError: string | null;
}>();

const emit = defineEmits<{
  (e: 'close'): void;
  (e: 'flash', target?: string): void;
}>();

const boardTitle = computed(() => {
  if (!props.device) return 'Raspberry Pi Pico';
  return props.device.model || (props.device.is_pico_2 ? 'Raspberry Pi Pico 2 W' : 'Raspberry Pi Pico W');
});

const isSuccess = computed(() => {
  return props.flashStatus && props.flashStatus.toLowerCase().includes('success');
});

const handleFlash = () => {
  if (props.isFlashing || isSuccess.value) return;
  const target = props.device?.is_pico_2 ? 'rp2350' : 'rp2040';
  emit('flash', target);
};
</script>

<template>
  <Transition name="apple-modal">
    <div v-if="isOpen && device" class="modal-backdrop" @click="emit('close')">
    <div class="modal-card glass-panel-elevated" @click.stop>
      <!-- Modal Header -->
      <header class="modal-header">
        <div class="modal-title-group">
          <div class="title-glyph">
            <CosmicIcon name="sparkles" size="18" />
          </div>
          <div>
            <h3 class="modal-title">Hardware Flasher</h3>
            <p class="modal-subtitle">Pico detected in BOOTSEL mode</p>
          </div>
        </div>
        <button class="close-btn" title="Dismiss" @click="emit('close')">
          <CosmicIcon name="x" size="15" />
        </button>
      </header>

      <!-- Body -->
      <div class="modal-body">
        <!-- Hardware Detection Card -->
        <div class="device-banner">
          <div class="device-icon-wrap">
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="pico-svg">
              <rect x="4" y="3" width="16" height="18" rx="2" />
              <rect x="8" y="7" width="8" height="6" rx="1" />
              <circle cx="8" cy="17" r="1" />
              <circle cx="16" cy="17" r="1" />
              <path d="M9 3v2" />
              <path d="M15 3v2" />
            </svg>
          </div>

          <div class="device-info">
            <div class="device-row">
              <span class="device-name">{{ boardTitle }}</span>
              <span class="chip-badge">{{ device.is_pico_2 ? 'RP2350' : 'RP2040' }}</span>
            </div>
            <div class="device-details">
              <span>Drive <strong class="mono">{{ device.mount_path }}</strong></span>
            </div>
          </div>
        </div>

        <!-- Concise Description -->
        <p class="flasher-note">
          Install the DexPad bridge firmware to enable low-latency controller mapping and auto-reboot into dongle mode.
        </p>

        <!-- Flashing Status / Progress -->
        <div v-if="isFlashing" class="progress-container">
          <div class="progress-bar-wrap">
            <div class="progress-shimmer"></div>
          </div>
          <span class="status-text">{{ flashStatus || 'Writing DexPad firmware...' }}</span>
        </div>

        <!-- Success Message -->
        <div v-else-if="isSuccess" class="success-banner">
          <CosmicIcon name="check" size="15" class="success-icon" />
          <span>{{ flashStatus }}</span>
        </div>

        <!-- Error Message -->
        <div v-else-if="flashError" class="error-banner">
          <span>{{ flashError }}</span>
        </div>
      </div>

      <!-- Footer Actions -->
      <footer class="modal-footer">
        <button class="btn-secondary" @click="emit('close')">
          {{ isSuccess ? 'Done' : 'Later' }}
        </button>

        <button
          v-if="!isSuccess"
          class="btn-primary"
          :disabled="isFlashing"
          @click="handleFlash"
        >
          <CosmicIcon v-if="!isFlashing" name="sparkles" size="14" />
          <span>{{ isFlashing ? 'Flashing...' : 'Install Firmware' }}</span>
        </button>
      </footer>
    </div>
    </div>
  </Transition>
</template>

<style scoped>
.modal-backdrop {
  position: fixed;
  inset: 0;
  z-index: 1000;
  background-color: rgba(5, 7, 13, 0.26);
  backdrop-filter: blur(5px);
  -webkit-backdrop-filter: blur(5px);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
}

.modal-card {
  width: 100%;
  max-width: 440px;
  background-color: var(--glass-surface-elevated);
  border: 1px solid var(--glass-border);
  border-radius: 22px;
  box-shadow: var(--shadow-glass-elevated);
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.modal-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 18px 22px 14px 22px;
  border-bottom: 1px solid var(--glass-border-subtle);
}

.modal-title-group {
  display: flex;
  align-items: center;
  gap: 12px;
}

.title-glyph {
  width: 36px;
  height: 36px;
  border-radius: 10px;
  background: rgba(var(--accent-custom-rgb, 125, 211, 252), 0.16);
  border: 1px solid rgba(var(--accent-custom-rgb, 125, 211, 252), 0.30);
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--accent-text, var(--accent-custom));
}

.modal-title {
  margin: 0;
  font-size: 16px;
  font-weight: 700;
  letter-spacing: -0.01em;
  color: var(--text-primary);
}

.modal-subtitle {
  margin: 2px 0 0 0;
  font-size: 12px;
  color: var(--text-secondary);
}

.close-btn {
  width: 30px;
  height: 30px;
  border-radius: 50%;
  background: var(--glass-surface-pill);
  border: 1px solid var(--glass-border-subtle);
  color: var(--text-secondary);
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.15s ease;
}

.close-btn:hover {
  background: var(--glass-surface-elevated);
  color: var(--text-primary);
}

.modal-body {
  padding: 18px 22px;
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.device-banner {
  display: flex;
  align-items: center;
  gap: 12px;
  background: var(--glass-surface-pill);
  border: 1px solid var(--glass-border-subtle);
  padding: 12px 14px;
  border-radius: 14px;
}

.device-icon-wrap {
  width: 40px;
  height: 40px;
  border-radius: 10px;
  background: rgba(var(--accent-custom-rgb, 125, 211, 252), 0.14);
  border: 1px solid rgba(var(--accent-custom-rgb, 125, 211, 252), 0.28);
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--accent-text, var(--accent-custom));
  flex-shrink: 0;
}

.device-info {
  display: flex;
  flex-direction: column;
  gap: 3px;
  flex: 1;
  min-width: 0;
}

.device-row {
  display: flex;
  align-items: center;
  gap: 8px;
}

.device-name {
  font-weight: 700;
  font-size: 13.5px;
  color: var(--text-primary);
}

.chip-badge {
  background: rgba(var(--accent-custom-rgb, 125, 211, 252), 0.18);
  border: 1px solid rgba(var(--accent-custom-rgb, 125, 211, 252), 0.35);
  color: var(--accent-text, var(--accent-custom));
  font-size: 10.5px;
  font-weight: 700;
  padding: 1px 7px;
  border-radius: 9999px;
}

.device-details {
  font-size: 11.5px;
  color: var(--text-secondary);
}

.mono {
  font-family: var(--font-mono, monospace);
  color: var(--text-primary);
}

.flasher-note {
  margin: 0;
  font-size: 12.5px;
  line-height: 1.5;
  color: var(--text-secondary);
}

/* Progress Bar */
.progress-container {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 12px;
  background: rgba(var(--accent-custom-rgb, 125, 211, 252), 0.08);
  border: 1px solid rgba(var(--accent-custom-rgb, 125, 211, 252), 0.2);
  border-radius: 12px;
}

.progress-bar-wrap {
  width: 100%;
  height: 6px;
  background: rgba(255, 255, 255, 0.1);
  border-radius: 9999px;
  overflow: hidden;
  position: relative;
}

.progress-shimmer {
  width: 100%;
  height: 100%;
  background: linear-gradient(90deg, var(--accent-custom), var(--accent-skew-1), var(--accent-custom));
  background-size: 200% 100%;
  animation: shimmer 1.5s infinite linear;
}

@keyframes shimmer {
  0% { background-position: 200% 0; }
  100% { background-position: -200% 0; }
}

.status-text {
  font-size: 0.8rem;
  color: var(--accent-custom);
  font-weight: 500;
  text-align: center;
}

.success-banner {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px 14px;
  background: rgba(34, 197, 94, 0.12);
  border: 1px solid rgba(34, 197, 94, 0.28);
  border-radius: 12px;
  color: #4ade80;
  font-size: 0.84rem;
  font-weight: 500;
}

.success-icon {
  flex-shrink: 0;
}

.error-banner {
  padding: 12px 14px;
  background: rgba(239, 68, 68, 0.12);
  border: 1px solid rgba(239, 68, 68, 0.28);
  border-radius: 12px;
  color: #f87171;
  font-size: 0.84rem;
}

.modal-footer {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 10px;
  padding: 14px 22px;
  border-top: 1px solid var(--glass-border-subtle);
  background: var(--glass-surface-pill);
}

.btn-secondary {
  background: var(--btn-bg);
  border: 1px solid var(--btn-border);
  color: var(--text-primary);
  padding: 8px 16px;
  border-radius: 10px;
  font-size: 12.5px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.15s ease;
}

.btn-secondary:hover {
  background: var(--glass-surface-elevated);
}

.btn-primary {
  display: flex;
  align-items: center;
  gap: 8px;
  background: var(--accent-custom);
  border: 1px solid rgba(255, 255, 255, 0.25);
  color: var(--text-on-accent, #ffffff);
  padding: 8px 18px;
  border-radius: 10px;
  font-size: 12.5px;
  font-weight: 700;
  cursor: pointer;
  box-shadow: 0 4px 12px rgba(var(--accent-custom-rgb, 125, 211, 252), 0.35);
  transition: all 0.15s ease;
}

.btn-primary:hover:not(:disabled) {
  filter: brightness(1.06);
  transform: translateY(-1px);
  box-shadow: 0 6px 16px rgba(var(--accent-custom-rgb, 125, 211, 252), 0.45);
}

.btn-primary:disabled {
  opacity: 0.6;
  cursor: not-allowed;
  transform: none;
}
</style>
