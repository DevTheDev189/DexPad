<script setup lang="ts">
import { watch, onUnmounted } from 'vue';
import type { SerialPortEntry, Profile } from '../types/keymap';
import type { PlatformLegendMode } from '../types/controllers';
import type { BluetoothDeviceInfo } from '../composables/useSerial';
import CosmicIcon from './CosmicIcon.vue';

const props = defineProps<{
  isOpen: boolean;
  ports?: SerialPortEntry[];
  selectedPort?: string;
  isConnected: boolean;
  activeProfile?: Profile;
  bluetoothDevices?: BluetoothDeviceInfo[];
  isScanningBt?: boolean;
  pairingMac?: string | null;
  debugLogs?: string[];
}>();

const emit = defineEmits<{
  (e: 'close'): void;
  (e: 'connect', portName: string): void;
  (e: 'disconnect'): void;
  (e: 'refresh-ports'): void;
  (e: 'sync-profile'): void;
  (e: 'select-controller', type: PlatformLegendMode): void;
  (e: 'start-bt-scan'): void;
  (e: 'stop-bt-scan'): void;
  (e: 'refresh-bt-devices'): void;
  (e: 'pair-bt', device: BluetoothDeviceInfo): void;
  (e: 'disconnect-bt'): void;
}>();

let btPollTimer: ReturnType<typeof setInterval> | null = null;

const stopPolling = () => {
  if (btPollTimer) {
    clearInterval(btPollTimer);
    btPollTimer = null;
  }
};

const startPolling = () => {
  stopPolling();
  if (!props.isConnected) return;
  emit('start-bt-scan');
  btPollTimer = setInterval(() => {
    if (props.isOpen && props.isConnected) {
      emit('refresh-bt-devices');
    }
  }, 2000);
};

watch(
  () => props.isOpen,
  (open) => {
    if (open) {
      emit('refresh-ports');
      if (props.isConnected) {
        startPolling();
      }
    } else {
      stopPolling();
      emit('stop-bt-scan');
    }
  },
  { immediate: true }
);

watch(
  () => props.isConnected,
  (connected) => {
    if (props.isOpen && connected) {
      startPolling();
    } else if (!connected) {
      stopPolling();
    }
  }
);

onUnmounted(() => {
  stopPolling();
  emit('stop-bt-scan');
});

const handleScan = () => {
  if (!props.isConnected) return;
  emit('start-bt-scan');
  emit('refresh-bt-devices');
};

const deviceIconName = (device: BluetoothDeviceInfo) => {
  if (device.controller_type === 'playstation' || device.controller_type === 'xbox' || device.controller_type === 'nintendo') {
    return device.controller_type;
  }
  if (device.controller_type === 'eightbitdo') {
    return 'gamepad';
  }
  return 'chip';
};

const handlePairOrDisconnect = (device: BluetoothDeviceInfo) => {
  if (!props.isConnected) return;
  if (device.connected) {
    emit('disconnect-bt');
    return;
  }
  emit('pair-bt', device);
  if (device.controller_type !== 'unknown') {
    emit('select-controller', device.controller_type);
  }
};

const handleConnectDongle = () => {
  if (props.ports && props.ports.length > 0) {
    const preferred = props.ports.find((p) => p.is_pico) || props.ports.find((p) => p.is_esp32) || props.ports[0];
    emit('connect', preferred.name);
  } else {
    emit('refresh-ports');
  }
};
</script>

<template>
  <div class="stage-panel-card glass-panel">
    <!-- Stage Panel Header -->
      <header class="modal-header">
        <div class="modal-title-group">
          <div class="title-glyph">
            <CosmicIcon name="radio" size="18" />
          </div>
          <div>
            <h2 class="modal-title">Bluetooth</h2>
            <p class="modal-subtitle">Controllers connected here are automatically saved to your dongle.</p>
          </div>
        </div>
        <button class="close-btn glass-btn" @click="emit('close')">
          <CosmicIcon name="close" size="14" />
        </button>
      </header>

      <!-- Modal Body -->
      <div class="modal-body custom-scroll">
        <!-- Dongle Hardware Status Card -->
        <section class="dongle-status-card">
          <div class="dongle-status-left">
            <span class="status-dot" :class="{ online: isConnected }"></span>
            <div>
              <div class="dongle-status-title">
                {{ isConnected ? 'Pico W Dongle Connected' : 'Dongle Disconnected' }}
              </div>
              <div class="dongle-status-sub">
                {{ isConnected ? (selectedPort || 'USB Serial Ready') : 'Plug in your Raspberry Pi Pico W dongle' }}
              </div>
            </div>
          </div>
          <div class="dongle-status-actions">
            <button
              v-if="!isConnected"
              class="glass-btn primary-action-btn"
              @click="handleConnectDongle"
            >
              <CosmicIcon name="link" size="12" />
              <span>Connect Dongle</span>
            </button>
            <button
              v-else
              class="glass-btn subtle-action-btn"
              @click="emit('disconnect')"
            >
              <CosmicIcon name="unlink" size="12" />
              <span>Disconnect</span>
            </button>
          </div>
        </section>

        <!-- Bluetooth Gamepads List -->
        <section class="gamepads-section">
          <div class="section-header">
            <h4 class="section-title">Pico Bluetooth Scan</h4>
            <button
              class="glass-btn scan-btn"
              :class="{ scanning: isScanningBt }"
              :disabled="!isConnected"
              @click="handleScan"
            >
              <CosmicIcon name="refresh" size="12" :class="{ spin: isScanningBt }" />
              <span>{{ isScanningBt ? 'Scanning...' : 'Rescan' }}</span>
            </button>
          </div>

          <div v-if="!isConnected" class="empty-bt-state">
            <p>Connect your Pico W dongle first to scan for nearby Bluetooth devices using the dongle's radio.</p>
          </div>

          <div v-else-if="!bluetoothDevices || bluetoothDevices.length === 0" class="empty-bt-state">
            <p>Scanning with Pico radio... Put your controller into Bluetooth pairing mode and it will appear here.</p>
          </div>

          <div v-else class="device-list custom-scroll">
            <div
              v-for="device in bluetoothDevices"
              :key="device.mac"
              class="device-card"
              :class="{ 'is-connected': device.connected }"
            >
              <div class="device-info">
                <div class="device-icon-badge">
                  <CosmicIcon :name="deviceIconName(device)" size="18" />
                </div>
                <div class="device-meta">
                  <div class="device-name-row">
                    <span class="device-name">{{ device.name }}</span>
                    <span
                      v-if="device.connected"
                      class="status-badge connected"
                    >
                      Connected
                    </span>
                    <span
                      v-else-if="device.paired"
                      class="status-badge saved"
                    >
                      Paired
                    </span>
                  </div>
                  <span class="device-mac">
                    {{ device.mac }} • {{ device.is_ble ? 'BLE' : 'Classic' }}{{ typeof device.rssi === 'number' ? ` • ${device.rssi} dBm` : '' }}
                  </span>
                </div>
              </div>

              <div class="device-actions">
                <button
                  class="glass-btn-primary connect-btn"
                  :disabled="pairingMac === device.mac"
                  @click="handlePairOrDisconnect(device)"
                >
                  {{ device.connected ? 'Disconnect' : pairingMac === device.mac ? 'Pairing...' : 'Pair' }}
                </button>
              </div>
            </div>
          </div>
        </section>

        <!-- Debug Log Section -->
        <section class="debug-log-section">
          <div class="section-header">
            <h4 class="section-title">Debug Log</h4>
          </div>
          <div class="debug-log-box custom-scroll">
            <div v-if="!debugLogs || debugLogs.length === 0" class="debug-log-empty">
              Waiting for serial events...
            </div>
            <div v-for="(entry, idx) in debugLogs" :key="idx" class="debug-log-line">
              {{ entry }}
            </div>
          </div>
        </section>
      </div>

      <!-- Modal Footer -->
      <footer class="modal-footer">
        <button class="glass-btn-primary done-btn" @click="emit('close')">
          Done
        </button>
      </footer>
  </div>
</template>

<style scoped>
.stage-panel-card {
  width: 100%;
  max-width: 780px;
  height: 100%;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  border-radius: 24px;
  background-color: var(--glass-surface);
  background-image: linear-gradient(
    135deg,
    rgba(var(--accent-custom-rgb, 125, 211, 252), calc(var(--glass-tint-val, 0.14) * 0.45)) 0%,
    transparent 80%
  );
  backdrop-filter: blur(var(--glass-blur-val, 28px)) saturate(190%);
  -webkit-backdrop-filter: blur(var(--glass-blur-val, 28px)) saturate(190%);
  border: 1px solid var(--glass-border);
  box-shadow: var(--shadow-glass);
}

.modal-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 20px 24px;
  border-bottom: 1px solid var(--glass-border-subtle);
}

.modal-title-group {
  display: flex;
  align-items: center;
  gap: 14px;
}

.title-glyph {
  width: 38px;
  height: 38px;
  flex-shrink: 0;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--selected-surface);
  border: 1.5px solid var(--accent-custom);
  color: var(--accent-text, var(--accent-custom));
  box-shadow: var(--selected-shadow);
}

.modal-title {
  font-size: 17px;
  font-weight: 700;
  color: var(--text-primary);
  margin: 0;
  line-height: 1.2;
}

.modal-subtitle {
  font-size: 12px;
  color: var(--text-muted);
  margin: 2px 0 0;
}

.close-btn {
  width: 32px;
  height: 32px;
  padding: 0;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
}

.modal-body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 20px 24px;
  display: flex;
  flex-direction: column;
  gap: 20px;
}

/* Dongle Status Card */
.dongle-status-card {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 16px;
  border-radius: 16px;
  background: var(--glass-surface-pill);
  border: 1px solid var(--glass-border-subtle);
}

.dongle-status-left {
  display: flex;
  align-items: center;
  gap: 12px;
}

.status-dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background: #ef4444;
  box-shadow: 0 0 8px rgba(239, 68, 68, 0.5);
  flex-shrink: 0;
}

.status-dot.online {
  background: #10b981;
  box-shadow: 0 0 10px rgba(16, 185, 129, 0.8);
  animation: pulse-dot 2s infinite ease-in-out;
}

@keyframes pulse-dot {
  0%, 100% {
    transform: scale(1);
    opacity: 1;
  }
  50% {
    transform: scale(1.15);
    opacity: 0.8;
  }
}

.dongle-status-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-primary);
}

.dongle-status-sub {
  font-size: 11px;
  color: var(--text-muted);
}

.primary-action-btn,
.subtle-action-btn {
  font-size: 11.5px;
  padding: 6px 12px;
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

/* Gamepads Section */
.gamepads-section {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.section-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.section-title {
  font-size: 13px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: var(--text-muted);
  margin: 0;
}

.scan-btn {
  font-size: 11.5px;
  padding: 6px 14px;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  border-radius: 9999px;
}

.spin {
  animation: spin-icon 1s linear infinite;
}

@keyframes spin-icon {
  from {
    transform: rotate(0deg);
  }
  to {
    transform: rotate(360deg);
  }
}

.device-list {
  display: block;
  max-height: 240px;
  overflow-y: auto;
  padding-right: 4px;
}

.empty-bt-state {
  padding: 18px 14px;
  border-radius: 14px;
  background: var(--glass-surface-pill);
  border: 1px solid var(--glass-border-subtle);
  text-align: center;
  font-size: 12.5px;
  color: var(--text-muted);
}

.debug-log-section {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.debug-log-box {
  max-height: 110px;
  overflow-y: auto;
  padding: 10px 14px;
  border-radius: 16px;
  background: var(--input-bg);
  border: 1px solid var(--glass-border-subtle);
  box-shadow: inset 0 1px 2px rgba(0, 0, 0, 0.06);
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 11px;
  line-height: 1.45;
  color: var(--text-secondary);
}

.debug-log-line {
  white-space: pre-wrap;
  word-break: break-all;
}

.device-card {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 14px;
  margin-bottom: 8px;
  flex-shrink: 0;
  border-radius: 9999px;
  background: var(--glass-surface-pill);
  border: 1px solid var(--glass-border-subtle);
  transition: all 0.2s ease;
}

.device-card:last-child {
  margin-bottom: 0;
}

.device-card.is-connected {
  border: 1.5px solid var(--accent-custom);
  background: var(--selected-surface);
  box-shadow: var(--selected-shadow);
}

.device-info {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
}

.device-icon-badge {
  width: 36px;
  height: 36px;
  border-radius: 50%;
  background: #000000;
  border: 1px solid rgba(255, 255, 255, 0.15);
  display: flex;
  align-items: center;
  justify-content: center;
  color: #ffffff;
  flex-shrink: 0;
}

.device-meta {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.device-name-row {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.device-name {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-primary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.status-badge {
  font-size: 10px;
  font-weight: 600;
  padding: 2px 9px;
  border-radius: 9999px;
}

.status-badge.connected {
  background: rgba(16, 185, 129, 0.18);
  color: #10b981;
  border: 1px solid rgba(16, 185, 129, 0.35);
}

.status-badge.saved {
  background: rgba(255, 255, 255, 0.08);
  color: var(--text-muted);
  border: 1px solid var(--glass-border-subtle);
}

.device-mac {
  font-size: 11px;
  font-family: monospace;
  color: var(--text-muted);
}

.device-actions {
  flex-shrink: 0;
}

.connect-btn,
.disconnect-btn {
  font-size: 12px;
  padding: 6px 14px;
  border-radius: 9999px;
}

.disconnect-btn {
  color: var(--text-secondary);
}

/* Modal Footer */
.modal-footer {
  padding: 14px 24px;
  border-top: 1px solid var(--glass-border-subtle);
  display: flex;
  justify-content: flex-end;
}

.done-btn {
  padding: 8px 24px;
  font-size: 13px;
  font-weight: 600;
  border-radius: 9999px;
}
</style>
