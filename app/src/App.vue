<script setup lang="ts">
import { ref, computed, watch, onMounted, onUnmounted } from 'vue';
import type { ControllerControlId, ButtonBinding, StickConfig, TrackpadConfig, LightbarConfig } from './types/keymap';
import { DEFAULT_LIGHTBAR_CONFIG } from './types/keymap';
import type { PlatformLegendMode, ChassisFinish } from './types/controllers';
import AmbientBackground from './components/AmbientBackground.vue';
import ProfilePillBar from './components/ProfilePillBar.vue';
import PS5ControllerView from './components/PS5ControllerView.vue';
import MappingTable from './components/MappingTable.vue';
import ControlInspector from './components/ControlInspector.vue';
import GameLibraryModal from './components/GameLibraryModal.vue';
import HardwareBridgeModal from './components/HardwareBridgeModal.vue';
import AppearanceSettingsModal from './components/AppearanceSettingsModal.vue';
import PicoFlasherModal from './components/PicoFlasherModal.vue';
import CosmicIcon from './components/CosmicIcon.vue';
import StartupSplash from './components/StartupSplash.vue';
import type { DiscoveredGame } from './services/gameDiscoveryService';
import { useProfiles } from './composables/useProfiles';
import { useSerial } from './composables/useSerial';
import { useTheme, hexToRgbTuple } from './composables/useTheme';

type StageMode = 'controller' | 'library' | 'bluetooth' | 'style';

const platformMode = ref<PlatformLegendMode>('playstation');
const chassisFinish = ref<ChassisFinish>('sky_blue');
const stageMode = ref<StageMode>('controller');
const rightPaneMode = ref<'table' | 'inspector'>('table');
const rightPaneDir = ref<'forward' | 'back'>('forward');
const isReturningToStage = ref(false);
let returnStageTimer: ReturnType<typeof setTimeout> | null = null;
const isPicoFlasherModalOpen = ref(false);
const showStartupSplash = ref(true);
const dismissedBootloaderPath = ref<string | null>(null);

const { applyThemeToDOM, config: themeConfig } = useTheme();

watch(stageMode, (next, prev) => {
  if (prev !== 'controller' && next === 'controller') {
    isReturningToStage.value = true;
    if (returnStageTimer) clearTimeout(returnStageTimer);
    returnStageTimer = setTimeout(() => {
      isReturningToStage.value = false;
    }, 920);
  } else if (next !== 'controller') {
    isReturningToStage.value = false;
    if (returnStageTimer) clearTimeout(returnStageTimer);
  }
});

const toggleStage = (mode: Exclude<StageMode, 'controller'>) => {
  stageMode.value = stageMode.value === mode ? 'controller' : mode;
};

const openInspector = (id: ControllerControlId) => {
  const normalizedId: ControllerControlId = id === 'dpad' ? 'dpad_up' : id;
  selectedControl.value = normalizedId;
  if (rightPaneMode.value !== 'inspector') {
    rightPaneDir.value = 'forward';
    rightPaneMode.value = 'inspector';
  }
};

const closeInspector = () => {
  if (rightPaneMode.value !== 'table') {
    rightPaneDir.value = 'back';
    rightPaneMode.value = 'table';
  }
};

const handleGlobalKeydown = (e: KeyboardEvent) => {
  if (e.key !== 'Escape') return;
  if (isPicoFlasherModalOpen.value) {
    handleCloseFlasher();
  } else if (stageMode.value !== 'controller') {
    stageMode.value = 'controller';
  } else if (rightPaneMode.value === 'inspector') {
    closeInspector();
  }
};

onMounted(() => {
  applyThemeToDOM();
  window.addEventListener('keydown', handleGlobalKeydown);
});

onUnmounted(() => {
  window.removeEventListener('keydown', handleGlobalKeydown);
});

// Query parameter initialization for testing and automated showcase renders
if (typeof window !== 'undefined') {
  const urlParams = new URLSearchParams(window.location.search);
  const qFinish = urlParams.get('finish') as ChassisFinish | null;
  if (qFinish && ['sky_blue', 'obsidian', 'galaxy', 'arctic', 'cyberpunk'].includes(qFinish)) {
    chassisFinish.value = qFinish;
  }
}

const {
  profiles,
  activeSlot,
  activeProfile,
  selectedControl,
  isDirty,
  selectSlot,
  addGameProfile,
  removeProfile,
  updateButtonBinding,
  updateStickConfig,
  updateTrackpadConfig,
  updateLightbarConfig,
  updateOutputMode,
  updateXInputLayout,
  resetProfileToDefault,
  markClean,
} = useProfiles();

if (typeof window !== 'undefined') {
  const urlParams = new URLSearchParams(window.location.search);
  const qControl = urlParams.get('control') as ControllerControlId | null;
  if (qControl) {
    selectedControl.value = qControl;
  }
}

const {
  ports,
  selectedPort,
  isConnected,
  connectionStatus,
  detectedControllerType,
  detectedControllerName,
  picoBootloaderDevice,
  isFlashingPico,
  isSavingProfile,
  flashStatusMessage,
  flashError,
  bluetoothDevices,
  isScanningBluetooth,
  pairingMac,
  telemetryData,
  debugLogs,
  refreshPorts,
  connect,
  disconnect,
  sendProfileToDevice,
  switchDeviceSlot,
  flashPico,
  startPicoBluetoothScan,
  stopPicoBluetoothScan,
  refreshPicoBluetoothDevices,
  pairBluetoothDevice,
  disconnectBluetoothDevice,
  sendLightbarColor,
  sendOutputMode,
} = useSerial();

// Active per-game PS5 lightbar color (falls back to theme accent when matchTheme is enabled)
const activeLightbarHex = computed(() => {
  const lb = activeProfile.value.lightbar;
  if (!lb || lb.matchTheme) {
    return themeConfig.value.accentColor;
  }
  return lb.color || themeConfig.value.accentColor;
});

const activeOutputMode = computed(() => activeProfile.value.outputMode ?? 'keymap');
const activeXInputLayout = computed(() => activeProfile.value.xinputLayout ?? 'xbox');

const handleSetOutputMode = (mode: 'keymap' | 'xinput') => {
  updateOutputMode(mode);
  if (isConnected.value) {
    sendOutputMode(mode, activeXInputLayout.value);
  }
  showToast(mode === 'xinput' ? 'Switched to Controller Passthrough' : 'Switched to Keymap (KBM)');
};

const handleSetXInputLayout = (layout: 'xbox' | 'playstation' | 'switch') => {
  updateXInputLayout(layout);
  if (isConnected.value) {
    sendOutputMode('xinput', layout);
  }
  const label = layout === 'xbox' ? 'Xbox' : layout === 'playstation' ? 'PlayStation' : 'Switch';
  showToast(`Controller Layout: ${label}`);
};

watch(
  [activeOutputMode, activeXInputLayout, activeSlot, isConnected],
  ([mode, layout, , connected]) => {
    if (connected) {
      sendOutputMode(mode, layout);
    }
  }
);

// Sync PS5 DualSense lightbar color whenever per-game color, slot, or dongle/controller updates
watch(
  [activeLightbarHex, activeSlot, isConnected, connectionStatus, detectedControllerType],
  ([hex, , connected, status]) => {
    if (connected || status === 'ready') {
      const { r, g, b } = hexToRgbTuple(hex);
      sendLightbarColor(r, g, b);
    }
  },
  { immediate: true }
);

// Auto-detect controller type and sync 2D visual & platform legends
watch(detectedControllerType, (newType) => {
  if (newType && platformMode.value !== newType) {
    platformMode.value = newType;
    showToast(`Detected: ${detectedControllerName.value} (${newType.toUpperCase()})`);
  }
});

// Auto-prompt when a blank or BOOTSEL Raspberry Pi Pico is connected
watch(picoBootloaderDevice, (newDevice) => {
  if (newDevice && newDevice.mount_path !== dismissedBootloaderPath.value) {
    isPicoFlasherModalOpen.value = true;
  }
});

const handleCloseFlasher = () => {
  if (picoBootloaderDevice.value) {
    dismissedBootloaderPath.value = picoBootloaderDevice.value.mount_path;
  }
  isPicoFlasherModalOpen.value = false;
};

const handleFlashPico = async (target?: string) => {
  if (!picoBootloaderDevice.value) return;
  const ok = await flashPico(picoBootloaderDevice.value.mount_path, target);
  if (ok) {
    showToast('DexPad Firmware Flashed! Board is rebooting...');
  }
};

// Toast
const toastMessage = ref<string | null>(null);
let toastTimer: any = null;

const showToast = (msg: string) => {
  toastMessage.value = msg;
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toastMessage.value = null;
  }, 3500);
};

// Handlers
const handleSelectControl = (id: ControllerControlId) => {
  const normalizedId: ControllerControlId = id === 'dpad' ? 'dpad_up' : id;
  selectedControl.value = normalizedId;
};

const handleConfigureControl = (id: ControllerControlId) => {
  openInspector(id);
};

const handleSelectProfile = (slot: number) => {
  selectSlot(slot);
  switchDeviceSlot(slot);
  showToast(`Active Profile: "${profiles.value[slot]?.name || 'Profile'}"`);
};

const handleAddGameFromDatabase = (game: DiscoveredGame) => {
  const newSlot = addGameProfile({
    name: game.name,
    gameTitle: game.name,
    steamAppId: game.steamAppId,
    coverUrl: game.coverUrl,
    genre: game.genre,
    description: game.description,
    defaultProfile: game.defaultProfile,
  });
  switchDeviceSlot(newSlot);
  showToast(`Added "${game.name}" to Library`);
};

const handleAddCustomGame = (name: string) => {
  const newSlot = addGameProfile({
    name,
    gameTitle: name,
    genre: 'Custom',
    description: 'Blank controller mapping ready for custom configuration.',
  });
  switchDeviceSlot(newSlot);
  showToast(`Created Custom Profile: "${name}"`);
};

const handleRemoveProfile = (slot: number) => {
  const name = profiles.value[slot]?.name || 'Profile';
  removeProfile(slot);
  showToast(`Removed "${name}" from Library`);
};

const resettingProfileSlot = ref<number | null>(null);

const handleResetProfile = async (slot: number) => {
  if (resettingProfileSlot.value !== null) return;
  resettingProfileSlot.value = slot;
  try {
    const res = await resetProfileToDefault(slot);
    if (!res) return;
    if (res.source === 'coded') {
      showToast(`Reset "${res.name}" to built-in default`);
    } else if (res.source === 'steam') {
      showToast(`Reset "${res.name}" to Steam community default`);
    } else {
      showToast(`Reset all controls for "${res.name}"`);
    }
  } finally {
    resettingProfileSlot.value = null;
  }
};

const handleSaveToDevice = async () => {
  const rgb = hexToRgbTuple(activeLightbarHex.value);
  const success = await sendProfileToDevice(activeProfile.value, rgb);
  if (success) {
    markClean();
    showToast(`Saved "${activeProfile.value.name}" to Dongle Flash!`);
  } else {
    showToast('Failed to save to dongle — check connection');
  }
};

const handleClearBinding = (id: ControllerControlId) => {
  if (id === 'left_stick') {
    updateStickConfig('left', { ...activeProfile.value.sticks.left, mode: 'none' });
    showToast('Disabled Left Stick');
  } else if (id === 'right_stick') {
    updateStickConfig('right', { ...activeProfile.value.sticks.right, mode: 'none' });
    showToast('Disabled Right Stick');
  } else if (id === 'touchpad') {
    const base = activeProfile.value.trackpad ?? {
      enabled: false,
      sensitivity: 1.25,
      clickAction: 'mouse_button',
      clickCode: 'MOUSE_LEFT',
      tapToClick: true,
      twoFingerScroll: true,
      scrollSpeed: 1.0,
    };
    updateTrackpadConfig({ ...base, enabled: false });
    showToast('Disabled Touchpad');
  } else if (id === 'lightbar') {
    updateLightbarConfig({ ...DEFAULT_LIGHTBAR_CONFIG });
    showToast('Reset Lightbar to Match Theme');
  } else if (id === 'dpad') {
    updateButtonBinding('dpad_up', { type: 'none' });
    updateButtonBinding('dpad_down', { type: 'none' });
    updateButtonBinding('dpad_left', { type: 'none' });
    updateButtonBinding('dpad_right', { type: 'none' });
    showToast('Cleared D-Pad bindings');
  } else {
    updateButtonBinding(id, { type: 'none' });
    showToast(`Cleared binding for ${id.toUpperCase()}`);
  }
};

const handleInspectorUpdateBinding = (id: ControllerControlId, binding: ButtonBinding) => {
  updateButtonBinding(id, binding);
};

const handleInspectorUpdateStick = (stick: 'left' | 'right', config: StickConfig) => {
  updateStickConfig(stick, config);
};

const handleInspectorUpdateTrackpad = (config: TrackpadConfig) => {
  updateTrackpadConfig(config);
};

const handleInspectorUpdateLightbar = (config: LightbarConfig) => {
  updateLightbarConfig(config);
};
</script>

<template>
  <div class="app-root">
    <!-- Steam Big Picture / Netflix-style Startup Splash -->
    <StartupSplash v-if="showStartupSplash" @done="showStartupSplash = false" />

    <!-- Galaxy Space Background -->
    <AmbientBackground />

    <!-- Application Shell -->
    <div class="app-shell">
      <!-- Top Pill Bar with Left-aligned Active Game Profile Button -->
      <ProfilePillBar
        :active-profile="activeProfile"
        :profiles="profiles"
        :active-slot="activeSlot"
        :is-dirty="isDirty"
        :is-saving="isSavingProfile"
        :is-connected="isConnected || connectionStatus === 'ready'"
        :bootloader-device="picoBootloaderDevice"
        :active-stage="stageMode"
        @open-library="toggleStage('library')"
        @save-to-dongle="handleSaveToDevice"
        @open-appearance="toggleStage('style')"
        @open-hardware="toggleStage('bluetooth')"
        @open-flasher="isPicoFlasherModalOpen = true"
      />

      <!-- Main Spatial Workspace Stage -->
      <main class="main-split-stage">
        <div
          class="split-workspace"
          :class="{
            'is-parted': stageMode !== 'controller',
            'is-returning': isReturningToStage && stageMode === 'controller',
          }"
        >
          <!-- Left Side: Interactive 2D Controller Render with Hotspots -->
          <section class="left-pane">
            <PS5ControllerView
              :selected-control="selectedControl"
              :buttons="activeProfile.buttons"
              :left-stick="activeProfile.sticks.left"
              :right-stick="activeProfile.sticks.right"
              :telemetry="telemetryData"
              :platform-mode="platformMode"
              :chassis-finish="chassisFinish"
              @select-control="handleSelectControl"
              @configure-control="handleConfigureControl"
              @update:platform-mode="platformMode = $event"
            />
          </section>

          <!-- Right Side: Output Mode Bar + Spatial Slide between All Controls & Single Control Inspector -->
          <section class="right-pane">
            <div class="output-mode-bar glass-panel-subtle">
              <div class="mode-segmented">
                <button
                  class="mode-seg-btn"
                  :class="{ 'is-active': activeOutputMode === 'keymap' }"
                  @click="handleSetOutputMode('keymap')"
                >
                  Keymap (KBM)
                </button>
                <button
                  class="mode-seg-btn"
                  :class="{ 'is-active': activeOutputMode === 'xinput' }"
                  @click="handleSetOutputMode('xinput')"
                >
                  Controller Passthrough
                </button>
              </div>
              <div v-if="activeOutputMode === 'xinput'" class="layout-segmented">
                <button
                  class="layout-seg-btn"
                  :class="{ 'is-active': activeXInputLayout === 'xbox' }"
                  @click="handleSetXInputLayout('xbox')"
                >
                  <CosmicIcon name="xbox" size="12" />
                  <span>Xbox</span>
                </button>
                <button
                  class="layout-seg-btn"
                  :class="{ 'is-active': activeXInputLayout === 'playstation' }"
                  @click="handleSetXInputLayout('playstation')"
                >
                  <CosmicIcon name="playstation" size="12" />
                  <span>PlayStation</span>
                </button>
                <button
                  class="layout-seg-btn"
                  :class="{ 'is-active': activeXInputLayout === 'switch' }"
                  @click="handleSetXInputLayout('switch')"
                >
                  <CosmicIcon name="nintendo" size="12" />
                  <span>Switch</span>
                </button>
              </div>
            </div>
            <div v-if="activeOutputMode === 'xinput'" class="passthrough-hint">
              Input mapping is paused while Controller Passthrough is active. Your saved Keymap bindings are preserved when you switch back.
            </div>
            <div class="mapping-pane-wrap" :class="{ 'is-disabled': activeOutputMode === 'xinput' }">
            <Transition
              :name="rightPaneDir === 'forward' ? 'pane-forward' : 'pane-back'"
              mode="out-in"
              :duration="{ enter: 520, leave: 480 }"
            >
              <MappingTable
                v-if="rightPaneMode === 'table' || !selectedControl"
                key="table"
                :platform-mode="platformMode"
                :selected-control="selectedControl"
                :buttons="activeProfile.buttons"
                :left-stick="activeProfile.sticks.left"
                :right-stick="activeProfile.sticks.right"
                :trackpad-config="activeProfile.trackpad"
                :lightbar-config="activeProfile.lightbar"
                :theme-accent="themeConfig.accentColor"
                :is-resetting="resettingProfileSlot === activeSlot"
                @select-control="openInspector"
                @rebind="openInspector"
                @clear-binding="handleClearBinding"
                @configure-stick="openInspector"
                @configure-dpad="openInspector('dpad_up')"
                @configure-trackpad="openInspector('touchpad')"
                @reset-default="handleResetProfile(activeSlot)"
              />
              <ControlInspector
                v-else-if="selectedControl"
                key="inspector"
                :control-id="selectedControl"
                :platform-mode="platformMode"
                :disabled="stageMode !== 'controller'"
                :binding="activeProfile.buttons[selectedControl]"
                :stick-config="
                  selectedControl === 'left_stick'
                    ? activeProfile.sticks.left
                    : selectedControl === 'right_stick'
                      ? activeProfile.sticks.right
                      : undefined
                "
                :click-binding="
                  selectedControl === 'left_stick'
                    ? activeProfile.buttons.l3
                    : selectedControl === 'right_stick'
                      ? activeProfile.buttons.r3
                      : undefined
                "
                :trackpad-config="activeProfile.trackpad"
                :lightbar-config="activeProfile.lightbar"
                :theme-accent="themeConfig.accentColor"
                @back="closeInspector"
                @select-control="openInspector"
                @update-binding="handleInspectorUpdateBinding"
                @clear-control="handleClearBinding"
                @update-stick="handleInspectorUpdateStick"
                @update-trackpad="handleInspectorUpdateTrackpad"
                @update-lightbar="handleInspectorUpdateLightbar"
              />
            </Transition>
            </div>
          </section>
        </div>

        <!-- Stage Overlay Panels (Drop Down from Top when Left/Right Panes Part) -->
        <Transition name="stage-drop" mode="out-in" :duration="{ enter: 820, leave: 620 }">
          <div
            v-if="stageMode !== 'controller'"
            :key="stageMode"
            class="stage-overlay-wrap"
            @click.self="stageMode = 'controller'"
          >
            <GameLibraryModal
              v-if="stageMode === 'library'"
              :is-open="true"
              :profiles="profiles"
              :active-slot="activeSlot"
              :resetting-slot="resettingProfileSlot"
              @close="stageMode = 'controller'"
              @select-profile="handleSelectProfile"
              @add-game="handleAddGameFromDatabase"
              @add-custom-game="handleAddCustomGame"
              @remove-profile="handleRemoveProfile"
              @reset-profile="handleResetProfile"
            />

            <HardwareBridgeModal
              v-else-if="stageMode === 'bluetooth'"
              :is-open="true"
              :ports="ports"
              :selected-port="selectedPort"
              :is-connected="isConnected || connectionStatus === 'ready'"
              :active-profile="activeProfile"
              :bluetooth-devices="bluetoothDevices"
              :is-scanning-bt="isScanningBluetooth"
              :pairing-mac="pairingMac"
              :debug-logs="debugLogs"
              @close="stageMode = 'controller'"
              @connect="connect($event)"
              @disconnect="disconnect"
              @refresh-ports="refreshPorts"
              @sync-profile="handleSaveToDevice"
              @select-controller="platformMode = $event as PlatformLegendMode"
              @start-bt-scan="startPicoBluetoothScan"
              @stop-bt-scan="stopPicoBluetoothScan"
              @refresh-bt-devices="refreshPicoBluetoothDevices"
              @pair-bt="pairBluetoothDevice($event)"
              @disconnect-bt="disconnectBluetoothDevice"
            />

            <AppearanceSettingsModal
              v-else-if="stageMode === 'style'"
              :is-open="true"
              @close="stageMode = 'controller'"
            />
          </div>
        </Transition>
      </main>
    </div>

    <!-- Blank / BOOTSEL Pico Flasher Modal (System Recovery Prompt) -->
    <PicoFlasherModal
      :is-open="isPicoFlasherModalOpen"
      :device="picoBootloaderDevice"
      :is-flashing="isFlashingPico"
      :flash-status="flashStatusMessage"
      :flash-error="flashError"
      @close="handleCloseFlasher"
      @flash="handleFlashPico"
    />

    <!-- Floating Toast Notification -->
    <div v-if="toastMessage" class="toast-pill">
      <CosmicIcon name="sparkles" size="14" class="toast-icon" />
      <span>{{ toastMessage }}</span>
    </div>
  </div>
</template>

<style scoped>
.app-root {
  position: relative;
  width: 100vw;
  height: 100vh;
  overflow: hidden;
  background-color: transparent;
  color: var(--text-primary);
  font-family: var(--font-sans);
}

.app-shell {
  position: relative;
  z-index: 10;
  display: flex;
  flex-direction: column;
  width: 100%;
  height: 100%;
}

/* Two-column split main workspace & stage overlay container */
.main-split-stage {
  position: relative;
  flex: 1;
  padding: 8px 28px 24px 28px;
  min-height: 0;
  overflow: hidden;
}

.split-workspace {
  width: 100%;
  height: 100%;
  display: grid;
  grid-template-columns: 1.12fr 1fr;
  gap: 20px;
  min-height: 0;
}

.left-pane,
.right-pane {
  position: relative;
  height: 100%;
  min-height: 0;
  /* Keep outer pane free of filter/opacity/will-change so child glass cards keep live backdrop blur */
  transition: transform 0.64s cubic-bezier(0.16, 1, 0.3, 1);
}

.split-workspace.is-parted .left-pane {
  transform: translateX(calc(-100% - 80px));
  transition: transform 0.62s cubic-bezier(0.32, 0.72, 0, 1);
  pointer-events: none;
}

.split-workspace.is-parted .right-pane {
  transform: translateX(calc(100% + 80px));
  transition: transform 0.62s cubic-bezier(0.32, 0.72, 0, 1);
  pointer-events: none;
}

.split-workspace.is-returning .left-pane,
.split-workspace.is-returning .right-pane {
  transition: transform 0.62s cubic-bezier(0.16, 1, 0.3, 1) 0.20s;
}

/* Outgoing card blurs only right at the end as it leaves frame; incoming contents stay crisp */
.split-workspace.is-parted :deep(.ps5-showcase-panel > *),
.split-workspace.is-parted :deep(.mapping-table-card > *),
.split-workspace.is-parted :deep(.inspector-card > *) {
  animation: cardContentBlurOut 0.62s cubic-bezier(0.4, 0, 0.2, 1) forwards;
}

/* Right Pane Forward/Back Spatial Slide */
.right-pane {
  overflow: hidden;
  border-radius: 24px;
}

.pane-forward-enter-active,
.pane-back-enter-active {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  transition: transform 0.52s cubic-bezier(0.16, 1, 0.3, 1);
}

.pane-forward-leave-active,
.pane-back-leave-active {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  transition: transform 0.48s cubic-bezier(0.32, 0.72, 0, 1);
  pointer-events: none;
}

.pane-forward-enter-from,
.pane-forward-leave-to,
.pane-back-enter-from,
.pane-back-leave-to {
  transform: translateX(calc(100% + 40px));
}

.right-pane :deep(.pane-forward-leave-active > *),
.right-pane :deep(.pane-back-leave-active > *) {
  animation: cardContentBlurOut 0.48s cubic-bezier(0.4, 0, 0.2, 1) forwards;
}

/* Stage Overlay Drop-Down (Library / Bluetooth / Style) */
.stage-overlay-wrap {
  position: absolute;
  inset: 8px 28px 24px 28px;
  display: flex;
  align-items: stretch;
  justify-content: center;
  z-index: 20;
}

.stage-drop-enter-active {
  transition: transform 0.62s cubic-bezier(0.16, 1, 0.3, 1) 0.20s;
}

.stage-drop-leave-active {
  transition: transform 0.62s cubic-bezier(0.32, 0.72, 0, 1);
  pointer-events: none;
}

.stage-drop-enter-from,
.stage-drop-leave-to {
  transform: translateY(calc(-100% - 64px));
}

.stage-drop-leave-active :deep(.stage-panel-card > *) {
  animation: cardContentBlurOut 0.62s cubic-bezier(0.4, 0, 0.2, 1) forwards;
}

/* Blur outgoing contents only at the very end so glass backdrop & incoming cards stay sharp */
@keyframes cardContentBlurOut {
  0%, 72% {
    filter: blur(0px);
    opacity: 1;
  }
  100% {
    filter: blur(9px);
    opacity: 0.35;
  }
}

/* Port Flyout Drawer */
.port-flyout {
  position: absolute;
  bottom: 40px;
  left: 28px;
  width: 280px;
  background: rgba(18, 14, 30, 0.95);
  border: 1px solid rgba(255, 255, 255, 0.12);
  border-radius: 12px;
  box-shadow: 0 16px 40px rgba(0, 0, 0, 0.7), 0 0 20px rgba(168, 85, 247, 0.2);
  backdrop-filter: blur(24px);
  padding: 10px;
  z-index: 100;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.flyout-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-bottom: 6px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
  font-size: 11px;
  font-weight: 700;
  color: #c084fc;
  text-transform: uppercase;
  letter-spacing: 0.05em;
}

.icon-btn-tiny {
  background: transparent;
  border: none;
  color: #94a3b8;
  cursor: pointer;
  display: flex;
}
.icon-btn-tiny:hover {
  color: #ffffff;
}

.flyout-list {
  display: flex;
  flex-direction: column;
  gap: 4px;
  max-height: 160px;
  overflow-y: auto;
}

.flyout-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 6px 10px;
  border-radius: 6px;
  font-size: 11px;
  font-family: ui-monospace, monospace;
  cursor: pointer;
  color: #cbd5e1;
  background: rgba(255, 255, 255, 0.03);
}

.flyout-item:hover {
  background: rgba(168, 85, 247, 0.2);
  color: #ffffff;
}

.flyout-item.active {
  background: rgba(168, 85, 247, 0.3);
  border: 1px solid #c084fc;
  color: #ffffff;
}

.tag-chip {
  font-size: 9px;
  color: #c084fc;
  text-transform: uppercase;
}

.empty-hint {
  padding: 8px;
  font-size: 11px;
  color: #64748b;
  text-align: center;
}

.disconnect-btn {
  margin-top: 4px;
  padding: 6px;
  background: rgba(239, 68, 68, 0.15);
  border: 1px solid rgba(239, 68, 68, 0.3);
  color: #fca5a5;
  border-radius: 6px;
  font-size: 11px;
  font-weight: 600;
  cursor: pointer;
}
.disconnect-btn:hover {
  background: rgba(239, 68, 68, 0.25);
}

.output-mode-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 6px 8px;
  margin-bottom: 10px;
  border-radius: 14px;
  background: var(--glass-surface);
  border: 1px solid var(--glass-border);
  flex-shrink: 0;
}

.mode-segmented,
.layout-segmented {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  background: rgba(0, 0, 0, 0.18);
  padding: 3px;
  border-radius: 10px;
}

.mode-seg-btn,
.layout-seg-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  border: none;
  background: transparent;
  color: var(--text-secondary);
  font-size: 11px;
  font-weight: 600;
  padding: 5px 11px;
  border-radius: 7px;
  cursor: pointer;
  transition: all 0.18s ease;
}

.mode-seg-btn:hover,
.layout-seg-btn:hover {
  color: var(--text-primary);
}

.mode-seg-btn.is-active,
.layout-seg-btn.is-active {
  background: var(--accent-custom, #7dd3fc);
  color: #0b1120;
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.25);
}

.passthrough-hint {
  font-size: 11px;
  color: var(--text-secondary);
  padding: 2px 10px 8px;
  flex-shrink: 0;
}

.mapping-pane-wrap {
  display: flex;
  flex-direction: column;
  flex: 1;
  min-height: 0;
  transition: opacity 0.22s ease, filter 0.22s ease;
}

.mapping-pane-wrap.is-disabled {
  opacity: 0.42;
  filter: grayscale(0.5);
  pointer-events: none;
  user-select: none;
}

/* Toast */
.toast-pill {
  position: fixed;
  bottom: 24px;
  left: 50%;
  transform: translateX(-50%);
  background: var(--glass-surface-elevated);
  border: 1px solid var(--accent-custom);
  box-shadow: 0 12px 36px rgba(0, 0, 0, 0.25), 0 0 20px rgba(var(--accent-custom-rgb, 125, 211, 252), 0.35);
  backdrop-filter: blur(20px);
  -webkit-backdrop-filter: blur(20px);
  padding: 8px 18px;
  border-radius: 9999px;
  font-size: 12px;
  font-weight: 600;
  color: var(--text-primary);
  display: flex;
  align-items: center;
  gap: 8px;
  z-index: 2000;
  animation: slideUp 0.22s cubic-bezier(0.16, 1, 0.3, 1);
}

.toast-icon {
  color: var(--accent-sky);
}

@keyframes slideUp {
  from {
    opacity: 0;
    transform: translate(-50%, 15px);
  }
  to {
    opacity: 1;
    transform: translate(-50%, 0);
  }
}
</style>
