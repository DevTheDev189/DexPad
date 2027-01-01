import { ref, onMounted, onUnmounted } from 'vue';
import type { SerialPortEntry, InputTelemetry, Profile } from '../types/keymap';
import type { PlatformLegendMode } from '../types/controllers';

export type DongleConnectionStatus = 'disconnected' | 'searching' | 'ready';

export interface PicoBootloaderDevice {
  mount_path: string;
  volume_name: string;
  board_id: string;
  model: string;
  is_pico_2: boolean;
}

export interface BluetoothDeviceInfo {
  mac: string;
  name: string;
  controller_type: PlatformLegendMode | 'unknown';
  connected: boolean;
  paired: boolean;
  is_gamepad: boolean;
  is_ble?: boolean;
  addr_type?: number;
  rssi?: number;
}

// Check if running inside Tauri window
const isTauri = typeof window !== 'undefined' && ('__TAURI_INTERNALS__' in window || '__TAURI__' in window);

export function useSerial() {
  const ports = ref<SerialPortEntry[]>([]);
  const selectedPort = ref<string>('');
  const isConnected = ref(false);
  const controllerConnected = ref(false);
  const connectionStatus = ref<DongleConnectionStatus>('disconnected');
  const dongleFw = ref('2.0.0');
  const dongleDevice = ref('dexpad-bridge');
  const detectedControllerType = ref<PlatformLegendMode>('playstation');
  const detectedControllerName = ref<string>('DualSense Wireless Controller');
  const picoBootloaderDevice = ref<PicoBootloaderDevice | null>(null);
  const isFlashingPico = ref(false);
  const isSavingProfile = ref(false);
  const flashStatusMessage = ref<string | null>(null);
  const flashError = ref<string | null>(null);
  const bluetoothDevices = ref<BluetoothDeviceInfo[]>([]);
  const isScanningBluetooth = ref(false);
  const pairingMac = ref<string | null>(null);
  const isStreamingTelemetry = ref(false);
  const telemetryData = ref<InputTelemetry | null>(null);
  const lastAckMessage = ref<string>('');
  const connectionError = ref<string | null>(null);
  const debugLogs = ref<string[]>([]);

  const pushDebugLog = (msg: string) => {
    const ts = new Date().toLocaleTimeString();
    debugLogs.value = [...debugLogs.value.slice(-39), `[${ts}] ${msg}`];
  };

  // Tauri unlisten functions
  let unlistenTelemetry: (() => void) | null = null;
  let unlistenAck: (() => void) | null = null;
  let unlistenProfile: (() => void) | null = null;
  let unlistenHeartbeat: (() => void) | null = null;
  let unlistenDisconnect: (() => void) | null = null;
  let unlistenBtDevices: (() => void) | null = null;
  let unlistenBtStatus: (() => void) | null = null;
  let autoConnectTimer: any = null;
  let isAutoConnecting = false;

  // Scan serial ports
  const refreshPorts = async () => {
    if (!isTauri) {
      ports.value = [];
      return;
    }

    try {
      const { invoke } = await import('@tauri-apps/api/core');
      const list = await invoke<SerialPortEntry[]>('get_ports');
      ports.value = list;

      if (selectedPort.value && !list.some((p) => p.name === selectedPort.value)) {
        selectedPort.value = '';
      }

      const preferred = list.find((p) => p.is_pico) || list.find((p) => p.is_esp32);
      if (preferred && !selectedPort.value) {
        selectedPort.value = preferred.name;
      } else if (list.length > 0 && !selectedPort.value) {
        selectedPort.value = list[0].name;
      }
    } catch (e: any) {
      console.warn('Failed to enumerate ports:', e);
    }
  };

  // Attempt auto connect (guarded against overlapping background sweeps)
  const attemptAutoConnect = async () => {
    if (!isTauri || isConnected.value || isAutoConnecting) return;

    isAutoConnecting = true;
    try {
      const { invoke } = await import('@tauri-apps/api/core');
      const connectedName = await invoke<string | null>('auto_connect_dongle');
      if (connectedName) {
        isConnected.value = true;
        selectedPort.value = connectedName;
        connectionStatus.value = 'searching';
        connectionError.value = null;
        setTimeout(() => {
          invoke('send_raw_command', { command: '{"cmd":"PING"}' }).catch(() => {});
        }, 150);
      }
    } catch {
      // Ignored during passive background scan
    } finally {
      isAutoConnecting = false;
    }
  };

  // Connect to selected port
  const connect = async (portName?: string) => {
    const target = portName || selectedPort.value;
    if (!target) return;

    connectionError.value = null;

    if (!isTauri) {
      connectionError.value = 'Serial hardware requires the DexPad desktop app.';
      return;
    }

    try {
      const { invoke } = await import('@tauri-apps/api/core');
      await invoke('connect_port', {
        portName: target,
        baudRate: 115200,
      });
      isConnected.value = true;
      selectedPort.value = target;
      connectionStatus.value = 'searching';
      setTimeout(() => {
        invoke('send_raw_command', { command: '{"cmd":"PING"}' }).catch(() => {});
      }, 150);
    } catch (e: any) {
      connectionError.value = typeof e === 'string' ? e : e.message || 'Connection failed';
      isConnected.value = false;
      controllerConnected.value = false;
      connectionStatus.value = 'disconnected';
    }
  };

  // Disconnect
  const disconnect = async () => {
    if (!isTauri) {
      isConnected.value = false;
      controllerConnected.value = false;
      connectionStatus.value = 'disconnected';
      return;
    }

    try {
      const { invoke } = await import('@tauri-apps/api/core');
      await invoke('disconnect_port');
      isConnected.value = false;
      controllerConnected.value = false;
      connectionStatus.value = 'disconnected';
    } catch (e: any) {
      console.warn('Disconnect error:', e);
      isConnected.value = false;
      controllerConnected.value = false;
      connectionStatus.value = 'disconnected';
    }
  };

  // Send profile to dongle flash (with automatic drop recovery & COM sweep retry)
  const sendProfileToDevice = async (
    profile: Profile,
    lightbarRgb?: { r: number; g: number; b: number }
  ) => {
    if (!isTauri) {
      connectionError.value = 'Serial hardware requires the DexPad desktop app.';
      return false;
    }

    isSavingProfile.value = true;
    try {
      const { invoke } = await import('@tauri-apps/api/core');

      // If disconnected or stale before write, sweep COM ports first
      if (!isConnected.value) {
        await attemptAutoConnect();
      } else {
        const alive = await invoke<boolean>('verify_connection').catch(() => true);
        if (!alive) {
          isConnected.value = false;
          controllerConnected.value = false;
          connectionStatus.value = 'disconnected';
          selectedPort.value = '';
          await attemptAutoConnect();
        }
      }

      const payload = {
        slot: profile.slot,
        name: profile.name,
        output_mode: profile.outputMode ?? 'keymap',
        xinput_layout: profile.xinputLayout ?? 'xbox',
        sticks: profile.sticks,
        trackpad: profile.trackpad,
        lightbar: lightbarRgb,
        buttons: profile.buttons,
      };

      try {
        await invoke('send_profile', payload);
      } catch (firstErr) {
        // Recover cleanly if Windows dropped the USB CDC port mid-save
        const alive = await invoke<boolean>('verify_connection').catch(() => false);
        if (!alive) {
          isConnected.value = false;
          controllerConnected.value = false;
          connectionStatus.value = 'disconnected';
          selectedPort.value = '';
        }
        await attemptAutoConnect();
        if (!isConnected.value) throw firstErr;
        await invoke('send_profile', payload);
      }

      lastAckMessage.value = `Profile "${profile.name}" written to Slot ${profile.slot + 1}`;
      return true;
    } catch (e: any) {
      connectionError.value = `Failed to save profile: ${e}`;
      try {
        const { invoke } = await import('@tauri-apps/api/core');
        const alive = await invoke<boolean>('verify_connection');
        if (!alive) {
          isConnected.value = false;
          controllerConnected.value = false;
          connectionStatus.value = 'disconnected';
          selectedPort.value = '';
          refreshPorts();
        }
      } catch {
        // ignore
      }
      return false;
    } finally {
      isSavingProfile.value = false;
    }
  };

  // Switch active slot on dongle
  const switchDeviceSlot = async (slot: number) => {
    if (!isTauri) return;

    try {
      const { invoke } = await import('@tauri-apps/api/core');
      await invoke('switch_slot', { slot });
    } catch (e: any) {
      console.warn('Failed to switch slot:', e);
    }
  };

  // Toggle input telemetry stream
  const toggleTelemetryStream = async (enable?: boolean) => {
    const targetState = enable !== undefined ? enable : !isStreamingTelemetry.value;
    isStreamingTelemetry.value = targetState;

    if (!isTauri) return;

    try {
      const { invoke } = await import('@tauri-apps/api/core');
      await invoke('set_input_stream', { enabled: targetState });
    } catch (e: any) {
      console.warn('Failed to toggle input stream:', e);
    }
  };

  const rebootToBootloader = async () => {
    if (!isTauri) return false;
    try {
      const { invoke } = await import('@tauri-apps/api/core');
      await invoke('reboot_to_bootloader');
      return true;
    } catch (e: any) {
      console.warn('Failed to reboot to bootloader:', e);
      return false;
    }
  };

  // Pico Bootloader scan
  const checkPicoBootloader = async (): Promise<PicoBootloaderDevice | null> => {
    if (!isTauri) return null;
    try {
      const { invoke } = await import('@tauri-apps/api/core');
      const device = await invoke<PicoBootloaderDevice | null>('detect_pico_bootloader');
      picoBootloaderDevice.value = device;
      return device;
    } catch (e) {
      console.warn('Failed to scan for Pico bootloaders:', e);
      return null;
    }
  };

  // Flash firmware to mounted Pico bootloader
  const flashPico = async (mountPath: string, target?: string): Promise<boolean> => {
    if (!isTauri) {
      flashError.value = 'Flashing firmware requires the DexPad desktop app.';
      return false;
    }

    isFlashingPico.value = true;
    flashStatusMessage.value = 'Writing DexPad UF2 firmware to Pico volume...';
    flashError.value = null;

    try {
      const { invoke } = await import('@tauri-apps/api/core');
      const result = await invoke<string>('flash_pico_firmware', {
        mountPath,
        target,
      });
      flashStatusMessage.value = result;
      picoBootloaderDevice.value = null;

      // Auto reconnect after reboot
      setTimeout(() => {
        refreshPorts();
        attemptAutoConnect();
      }, 2500);
      return true;
    } catch (e: any) {
      flashError.value = typeof e === 'string' ? e : e.message || 'Flashing failed';
      return false;
    } finally {
      isFlashingPico.value = false;
    }
  };

  const updateControllerFromPayload = (payload: any) => {
    if (!payload) return;
    if (payload.status === 'OK' || isConnected.value) {
      connectionStatus.value = 'ready';
    }
    if (payload.controller_connected !== undefined) {
      controllerConnected.value = Boolean(payload.controller_connected);
    }
    if (payload.fw) dongleFw.value = payload.fw;
    if (payload.device) dongleDevice.value = payload.device;

    if (payload.controller_type) {
      const raw = String(payload.controller_type).toLowerCase();
      if (raw.includes('playstation') || raw.includes('dualsense') || raw.includes('dualshock') || raw.includes('sony')) {
        detectedControllerType.value = 'playstation';
      } else if (raw.includes('xbox') || raw.includes('microsoft')) {
        detectedControllerType.value = 'xbox';
      } else if (raw.includes('switch') || raw.includes('nintendo') || raw.includes('joycon')) {
        detectedControllerType.value = 'nintendo';
      } else if (raw.includes('8bitdo')) {
        detectedControllerType.value = 'eightbitdo';
      }
    }

    if (payload.controller_name && typeof payload.controller_name === 'string') {
      detectedControllerName.value = payload.controller_name;
    }
  };

  // Pico Radio Bluetooth Scan / Pair / Disconnect (via CDC Serial, NOT computer Bluetooth)
  const startPicoBluetoothScan = async () => {
    if (!isTauri || !isConnected.value) {
      pushDebugLog(`BT_SCAN_START skipped (isTauri=${isTauri}, isConnected=${isConnected.value})`);
      return;
    }
    isScanningBluetooth.value = true;
    pushDebugLog('TX -> BT_SCAN_START');
    try {
      const { invoke } = await import('@tauri-apps/api/core');
      await invoke('send_raw_command', { command: '{"cmd":"BT_SCAN_START"}' });
    } catch (e: any) {
      pushDebugLog(`TX BT_SCAN_START err: ${e}`);
      isScanningBluetooth.value = false;
    }
  };

  const stopPicoBluetoothScan = async () => {
    isScanningBluetooth.value = false;
    if (!isTauri || !isConnected.value) return;
    pushDebugLog('TX -> BT_SCAN_STOP');
    try {
      const { invoke } = await import('@tauri-apps/api/core');
      await invoke('send_raw_command', { command: '{"cmd":"BT_SCAN_STOP"}' });
    } catch {
      // Ignore if disconnected
    }
  };

  const refreshPicoBluetoothDevices = async () => {
    if (!isTauri || !isConnected.value) return;
    try {
      const { invoke } = await import('@tauri-apps/api/core');
      await invoke('send_raw_command', { command: '{"cmd":"BT_GET_DEVICES"}' });
      const cached = await invoke<any>('get_bt_devices');
      if (cached && Array.isArray(cached.devices)) {
        bluetoothDevices.value = cached.devices;
        if (typeof cached.scanning === 'boolean') {
          isScanningBluetooth.value = cached.scanning;
        }
        pushDebugLog(`POLL get_bt_devices -> ${cached.devices.length} devices`);
      }
      const st = await invoke<any>('get_bt_status');
      if (st) {
        controllerConnected.value = Boolean(st.connected);
        if (!st.pairing) {
          pairingMac.value = null;
        }
        if (st.controller_type && st.controller_type !== 'unknown') {
          detectedControllerType.value = st.controller_type as PlatformLegendMode;
        }
        if (st.name) {
          detectedControllerName.value = st.name;
        }
      }
    } catch (e: any) {
      pushDebugLog(`TX BT_GET_DEVICES err: ${e}`);
    }
  };

  const pairBluetoothDevice = async (device: BluetoothDeviceInfo) => {
    if (!isTauri || !isConnected.value) return;
    pairingMac.value = device.mac;
    try {
      const { invoke } = await import('@tauri-apps/api/core');
      await invoke('send_raw_command', {
        command: JSON.stringify({
          cmd: 'BT_PAIR',
          mac: device.mac,
          is_ble: Boolean(device.is_ble),
          addr_type: device.addr_type ?? 0,
        }),
      });
    } catch (e) {
      console.warn('Failed to initiate Pico Bluetooth pairing:', e);
      pairingMac.value = null;
    }
  };

  const disconnectBluetoothDevice = async () => {
    if (!isTauri || !isConnected.value) return;
    try {
      const { invoke } = await import('@tauri-apps/api/core');
      await invoke('send_raw_command', { command: '{"cmd":"BT_DISCONNECT"}' });
    } catch (e) {
      console.warn('Failed to disconnect Bluetooth controller:', e);
    }
  };

  const sendLightbarColor = async (r: number, g: number, b: number) => {
    if (!isTauri || !isConnected.value) return;
    try {
      const { invoke } = await import('@tauri-apps/api/core');
      const command = JSON.stringify({
        cmd: 'SET_LIGHTBAR',
        r: Math.max(0, Math.min(255, Math.round(r))),
        g: Math.max(0, Math.min(255, Math.round(g))),
        b: Math.max(0, Math.min(255, Math.round(b))),
      });
      await invoke('send_raw_command', { command });
    } catch (e) {
      console.warn('Failed to set PS5 lightbar color:', e);
    }
  };

  const sendOutputMode = async (mode: 'keymap' | 'xinput', layout: 'xbox' | 'playstation' | 'switch') => {
    if (!isTauri || !isConnected.value) return;
    try {
      const { invoke } = await import('@tauri-apps/api/core');
      const command = JSON.stringify({
        cmd: 'SET_OUTPUT_MODE',
        mode,
        layout,
      });
      await invoke('send_raw_command', { command });
    } catch (e) {
      console.warn('Failed to set output mode:', e);
    }
  };

  // Event Listeners setup
  const setupEventListeners = async () => {
    if (!isTauri) return;

    try {
      const { listen } = await import('@tauri-apps/api/event');

      unlistenTelemetry = await listen<InputTelemetry>('serial-telemetry', (event) => {
        telemetryData.value = event.payload;
      });

      unlistenAck = await listen<any>('serial-ack', (event) => {
        if (event.payload.msg) {
          lastAckMessage.value = event.payload.msg;
        }
        updateControllerFromPayload(event.payload);
      });

      unlistenHeartbeat = await listen<any>('serial-heartbeat', (event) => {
        updateControllerFromPayload(event.payload);
      });

      unlistenProfile = await listen<any>('serial-profile-data', (event) => {
        if (event.payload) {
          lastAckMessage.value = `Profile received: ${event.payload.name || ''}`;
        }
      });

      unlistenDisconnect = await listen<string>('serial-disconnected', (event) => {
        isConnected.value = false;
        controllerConnected.value = false;
        connectionStatus.value = 'disconnected';
        isScanningBluetooth.value = false;
        pairingMac.value = null;
        bluetoothDevices.value = [];
        connectionError.value = event.payload;
      });

      unlistenBtDevices = await listen<any>('serial-bt-devices', (event) => {
        const count = Array.isArray(event.payload?.devices) ? event.payload.devices.length : 0;
        pushDebugLog(`RX serial-bt-devices (${count} devices, scanning=${event.payload?.scanning})`);
        if (event.payload && Array.isArray(event.payload.devices)) {
          bluetoothDevices.value = event.payload.devices;
        }
        if (typeof event.payload?.scanning === 'boolean') {
          isScanningBluetooth.value = event.payload.scanning;
        }
      });

      unlistenBtStatus = await listen<any>('serial-bt-status', (event) => {
        const payload = event.payload || {};
        pushDebugLog(`RX serial-bt-status connected=${payload.connected} mac=${payload.mac || ''}`);
        controllerConnected.value = Boolean(payload.connected);
        if (!payload.pairing) {
          pairingMac.value = null;
        }
        if (payload.controller_type && payload.controller_type !== 'unknown') {
          detectedControllerType.value = payload.controller_type as PlatformLegendMode;
        }
        if (payload.name) {
          detectedControllerName.value = payload.name;
        }
      });
    } catch (e: any) {
      console.warn('Could not attach Tauri event listeners:', e);
    }
  };

  onMounted(async () => {
    await setupEventListeners();
    refreshPorts();
    attemptAutoConnect();
    checkPicoBootloader();

    // Continuously verify active connection health OR sweep COM ports when disconnected
    autoConnectTimer = setInterval(async () => {
      if (isConnected.value) {
        try {
          const { invoke } = await import('@tauri-apps/api/core');
          const alive = await invoke<boolean>('verify_connection');
          if (!alive) {
            isConnected.value = false;
            controllerConnected.value = false;
            connectionStatus.value = 'disconnected';
            selectedPort.value = '';
            isScanningBluetooth.value = false;
            pairingMac.value = null;
            bluetoothDevices.value = [];
          }
        } catch {
          // ignore transient check failure
        }
      }
      if (!isConnected.value) {
        refreshPorts();
        attemptAutoConnect();
        checkPicoBootloader();
      }
    }, 2000);
  });

  onUnmounted(() => {
    if (autoConnectTimer) clearInterval(autoConnectTimer);
    if (unlistenTelemetry) unlistenTelemetry();
    if (unlistenAck) unlistenAck();
    if (unlistenHeartbeat) unlistenHeartbeat();
    if (unlistenProfile) unlistenProfile();
    if (unlistenDisconnect) unlistenDisconnect();
    if (unlistenBtDevices) unlistenBtDevices();
    if (unlistenBtStatus) unlistenBtStatus();
  });

  return {
    ports,
    selectedPort,
    isConnected,
    controllerConnected,
    connectionStatus,
    dongleFw,
    dongleDevice,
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
    isStreamingTelemetry,
    telemetryData,
    lastAckMessage,
    connectionError,
    debugLogs,
    refreshPorts,
    connect,
    disconnect,
    sendProfileToDevice,
    switchDeviceSlot,
    toggleTelemetryStream,
    rebootToBootloader,
    checkPicoBootloader,
    flashPico,
    startPicoBluetoothScan,
    stopPicoBluetoothScan,
    refreshPicoBluetoothDevices,
    pairBluetoothDevice,
    disconnectBluetoothDevice,
    sendLightbarColor,
    sendOutputMode,
  };
}
