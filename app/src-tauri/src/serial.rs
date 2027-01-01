use crate::models::{ButtonBinding, LightbarRgb, OutgoingCommand, SerialPortEntry, SticksConfig, TrackpadConfig};
use serialport::{SerialPort, SerialPortType};
use std::collections::HashMap;
use std::fs::OpenOptions;
use std::io::{Read, Write};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};
use std::thread;
use std::time::{Duration, SystemTime, UNIX_EPOCH};
use tauri::{AppHandle, Emitter};

fn debug_log(msg: &str) {
    let ms = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis())
        .unwrap_or(0);
    let line = format!("[{}] {}", ms, msg);
    eprintln!("{}", line);
    if let Ok(mut f) = OpenOptions::new()
        .create(true)
        .append(true)
        .open(r"c:\Users\dwinslow\Documents\Dexter_Controller_Project\scratch\dexpad_debug.log")
    {
        let _ = writeln!(f, "{}", line);
    }
}

pub struct SerialManager {
    port_name: Option<String>,
    writer: Option<Arc<Mutex<Box<dyn SerialPort>>>>,
    is_connected: Arc<AtomicBool>,
    pub latest_bt_devices: Arc<Mutex<Option<serde_json::Value>>>,
    pub latest_bt_status: Arc<Mutex<Option<serde_json::Value>>>,
}

impl SerialManager {
    pub fn new() -> Self {
        Self {
            port_name: None,
            writer: None,
            is_connected: Arc::new(AtomicBool::new(false)),
            latest_bt_devices: Arc::new(Mutex::new(None)),
            latest_bt_status: Arc::new(Mutex::new(None)),
        }
    }

    pub fn is_connected(&self) -> bool {
        self.is_connected.load(Ordering::SeqCst)
    }

    pub fn current_port(&self) -> Option<String> {
        self.port_name.clone()
    }

    pub fn disconnect(&mut self) {
        self.is_connected.store(false, Ordering::SeqCst);
        self.writer = None;
        self.port_name = None;
        if let Ok(mut g) = self.latest_bt_devices.lock() {
            *g = None;
        }
        if let Ok(mut g) = self.latest_bt_status.lock() {
            *g = None;
        }
    }

    pub fn connect(
        &mut self,
        app_handle: AppHandle,
        port_name: String,
        baud_rate: u32,
    ) -> Result<(), String> {
        // Disconnect if previously connected
        self.disconnect();
        debug_log(&format!("connect() opening {} at {} baud", port_name, baud_rate));

        let mut port = serialport::new(&port_name, baud_rate)
            .timeout(Duration::from_millis(25))
            .open()
            .map_err(|e| {
                let err = format!("Failed to open serial port {}: {}", port_name, e);
                debug_log(&err);
                err
            })?;

        // Assert DTR/RTS so TinyUSB CDC tud_cdc_connected() returns true on Windows/macOS
        let _ = port.write_data_terminal_ready(true);
        let _ = port.write_request_to_send(true);

        let port_reader_clone = port
            .try_clone()
            .map_err(|e| format!("Failed to clone serial port handle: {}", e))?;

        let writer_arc = Arc::new(Mutex::new(port));
        let is_connected_flag = Arc::new(AtomicBool::new(true));

        self.writer = Some(writer_arc.clone());
        self.port_name = Some(port_name.clone());
        self.is_connected = is_connected_flag.clone();

        // Spawn background reader thread
        let handle_clone = app_handle.clone();
        let conn_flag = is_connected_flag.clone();
        let port_label = port_name.clone();
        let bt_devices_cache = self.latest_bt_devices.clone();
        let bt_status_cache = self.latest_bt_status.clone();

        thread::spawn(move || {
            let mut reader = port_reader_clone;
            let mut tmp = [0u8; 512];
            let mut acc: Vec<u8> = Vec::with_capacity(4096);

            while conn_flag.load(Ordering::SeqCst) {
                match reader.read(&mut tmp) {
                    Ok(bytes_read) => {
                        if bytes_read > 0 {
                            acc.extend_from_slice(&tmp[..bytes_read]);
                            while let Some(pos) = acc.iter().position(|&b| b == b'\n') {
                                let raw_line: Vec<u8> = acc.drain(..=pos).collect();
                                let trimmed = String::from_utf8_lossy(&raw_line).trim().to_string();
                                if trimmed.is_empty() {
                                    continue;
                                }
                                let _ = handle_clone.emit("serial-message", &trimmed);
                                let preview: String = trimmed.chars().take(180).collect();
                                debug_log(&format!("RX ({} bytes): {}", trimmed.len(), preview));

                                match serde_json::from_str::<serde_json::Value>(&trimmed) {
                                    Ok(val) => {
                                        if let Some(event) = val.get("event").and_then(|v| v.as_str()) {
                                            if event == "INPUT" {
                                                let _ = handle_clone.emit("serial-telemetry", &val);
                                            } else if event == "HEARTBEAT" {
                                                let _ = handle_clone.emit("serial-heartbeat", &val);
                                            } else if event == "BT_DEVICES" {
                                                if let Ok(mut guard) = bt_devices_cache.lock() {
                                                    *guard = Some(val.clone());
                                                }
                                                let cnt = val.get("devices").and_then(|d| d.as_array()).map(|a| a.len()).unwrap_or(0);
                                                let res = handle_clone.emit("serial-bt-devices", &val);
                                                debug_log(&format!("EMIT serial-bt-devices ({} devs) -> {:?}", cnt, res));
                                            } else if event == "BT_STATUS" {
                                                if let Ok(mut guard) = bt_status_cache.lock() {
                                                    *guard = Some(val.clone());
                                                }
                                                let res = handle_clone.emit("serial-bt-status", &val);
                                                debug_log(&format!("EMIT serial-bt-status -> {:?}", res));
                                            }
                                        } else if let Some(cmd) = val.get("cmd").and_then(|v| v.as_str()) {
                                            if cmd == "PROFILE_DATA" {
                                                let _ = handle_clone.emit("serial-profile-data", &val);
                                            }
                                        } else if let Some(_status) = val.get("status").and_then(|v| v.as_str()) {
                                            let _ = handle_clone.emit("serial-ack", &val);
                                        }
                                    }
                                    Err(e) => {
                                        debug_log(&format!("JSON parse error: {} | line={}", e, preview));
                                    }
                                }
                            }
                        }
                    }
                    Err(ref e) if e.kind() == std::io::ErrorKind::TimedOut => {
                        thread::sleep(Duration::from_millis(5));
                        // Periodically verify USB CDC port still exists in OS device list
                        // (Windows CDC often reports TimedOut instead of erroring on unplug)
                        static TIMEOUT_TICKS: std::sync::atomic::AtomicU32 = std::sync::atomic::AtomicU32::new(0);
                        let ticks = TIMEOUT_TICKS.fetch_add(1, Ordering::Relaxed);
                        if ticks % 40 == 0 {
                            let still_present = serialport::available_ports()
                                .map(|list| list.iter().any(|p| p.port_name == port_label))
                                .unwrap_or(true);
                            if !still_present {
                                debug_log(&format!("Port {} disappeared from OS; disconnecting", port_label));
                                conn_flag.store(false, Ordering::SeqCst);
                                let _ = handle_clone.emit(
                                    "serial-disconnected",
                                    format!("Dongle unplugged ({})", port_label),
                                );
                                break;
                            }
                        }
                    }
                    Err(e) => {
                        eprintln!("Serial read error on {}: {}", port_label, e);
                        conn_flag.store(false, Ordering::SeqCst);
                        let _ = handle_clone.emit(
                            "serial-disconnected",
                            format!("Serial read error: {}", e),
                        );
                        break;
                    }
                }
            }
        });

        // Send PING handshake right after connecting
        let _ = self.write_raw(b"{\"cmd\":\"PING\"}\n");

        Ok(())
    }

    pub fn write_raw(&self, data: &[u8]) -> Result<(), String> {
        if !self.is_connected() {
            return Err("Serial port is not connected".into());
        }

        if let Some(ref writer_arc) = self.writer {
            let mut writer = writer_arc
                .lock()
                .map_err(|e| format!("Lock poisoned: {}", e))?;
            if let Err(e) = writer.write_all(data) {
                self.is_connected.store(false, Ordering::SeqCst);
                return Err(format!("Write failed: {}", e));
            }
            // Win32 FlushFileBuffers on USB CDC blocks/hangs when reader thread holds concurrent ReadFile
            #[cfg(not(target_os = "windows"))]
            if let Err(e) = writer.flush() {
                self.is_connected.store(false, Ordering::SeqCst);
                return Err(format!("Flush failed: {}", e));
            }
            Ok(())
        } else {
            Err("No writer available".into())
        }
    }

    pub fn send_command(&self, cmd: OutgoingCommand) -> Result<(), String> {
        let mut json_str = serde_json::to_string(&cmd)
            .map_err(|e| format!("Failed to serialize command: {}", e))?;
        json_str.push('\n');
        self.write_raw(json_str.as_bytes())
    }
}

pub fn enumerate_ports() -> Vec<SerialPortEntry> {
    let mut result = Vec::new();
    if let Ok(ports) = serialport::available_ports() {
        for p in ports {
            let mut vid = None;
            let mut pid = None;
            let mut manufacturer = None;
            let mut product = None;
            let mut port_type_str = "Unknown".to_string();

            match &p.port_type {
                SerialPortType::UsbPort(info) => {
                    vid = Some(info.vid);
                    pid = Some(info.pid);
                    manufacturer = info.manufacturer.clone();
                    product = info.product.clone();
                    port_type_str = "USB".to_string();
                }
                SerialPortType::PciPort => {
                    port_type_str = "PCI".to_string();
                }
                SerialPortType::BluetoothPort => {
                    port_type_str = "Bluetooth".to_string();
                }
                _ => {}
            }

            // Detect Raspberry Pi Pico 2 W / Pico W (Raspberry Pi VID is 0x2E8A)
            let is_pico = vid == Some(0x2E8A)
                || manufacturer
                    .as_ref()
                    .map(|m| m.to_lowercase().contains("raspberry"))
                    .unwrap_or(false)
                || product
                    .as_ref()
                    .map(|pr| pr.to_lowercase().contains("pico") || pr.to_lowercase().contains("rp2"))
                    .unwrap_or(false);

            // Detect ESP32-S3 (Espressif VID is 0x303A)
            let is_esp32 = vid == Some(0x303A)
                || p.port_name.to_lowercase().contains("usbmodem")
                || manufacturer
                    .as_ref()
                    .map(|m| m.to_lowercase().contains("espressif"))
                    .unwrap_or(false)
                || product
                    .as_ref()
                    .map(|pr| pr.to_lowercase().contains("esp32"))
                    .unwrap_or(false);

            result.push(SerialPortEntry {
                name: p.port_name,
                port_type: port_type_str,
                vid,
                pid,
                manufacturer,
                product,
                is_esp32,
                is_pico,
            });
        }
    }
    result
}

fn probe_port_is_dexpad(port_name: &str) -> bool {
    let Ok(mut port) = serialport::new(port_name, 115200)
        .timeout(Duration::from_millis(80))
        .open()
    else {
        return false;
    };

    let _ = port.write_data_terminal_ready(true);
    let _ = port.write_request_to_send(true);
    if port.write_all(b"{\"cmd\":\"PING\"}\n").is_err() {
        return false;
    }
    #[cfg(not(target_os = "windows"))]
    let _ = port.flush();

    let mut acc = Vec::with_capacity(256);
    let mut buf = [0u8; 128];
    for _ in 0..4 {
        match port.read(&mut buf) {
            Ok(n) if n > 0 => {
                acc.extend_from_slice(&buf[..n]);
                let text = String::from_utf8_lossy(&acc);
                if text.contains("\"status\":\"OK\"")
                    && (text.contains("pico") || text.contains("dexpad") || text.contains("active_profile"))
                {
                    return true;
                }
            }
            _ => thread::sleep(Duration::from_millis(45)),
        }
    }
    false
}

// ----------------------------------------------------------------------------
// Tauri Commands
// ----------------------------------------------------------------------------
#[tauri::command]
pub fn auto_connect_dongle(
    app_handle: AppHandle,
    manager_state: tauri::State<Arc<Mutex<SerialManager>>>,
) -> Result<Option<String>, String> {
    let ports = enumerate_ports();

    {
        let mut manager = manager_state
            .lock()
            .map_err(|e| format!("Manager lock error: {}", e))?;

        if manager.is_connected() {
            if let Some(cur) = manager.current_port() {
                if ports.iter().any(|p| p.name == cur) {
                    return Ok(Some(cur));
                }
            }
            manager.disconnect();
        }

        // 1. Prioritize known Pico 2 W / Pico W / ESP32 USB IDs
        for p in ports.iter().filter(|p| p.is_pico || p.is_esp32) {
            if manager.connect(app_handle.clone(), p.name.clone(), 115200).is_ok() {
                return Ok(Some(p.name.clone()));
            }
        }
    }

    // 2. Release manager lock while sweeping remaining COM ports so concurrent calls never block
    let mut probed_hit: Option<String> = None;
    for p in ports
        .iter()
        .filter(|p| !p.is_pico && !p.is_esp32 && p.port_type != "PCI" && p.port_type != "Bluetooth")
    {
        if probe_port_is_dexpad(&p.name) {
            probed_hit = Some(p.name.clone());
            break;
        }
    }

    if let Some(hit) = probed_hit {
        let mut manager = manager_state
            .lock()
            .map_err(|e| format!("Manager lock error: {}", e))?;
        if manager.connect(app_handle, hit.clone(), 115200).is_ok() {
            return Ok(Some(hit));
        }
    }

    Ok(None)
}

#[tauri::command]
pub fn verify_connection(
    app_handle: AppHandle,
    manager_state: tauri::State<Arc<Mutex<SerialManager>>>,
) -> Result<bool, String> {
    let mut manager = manager_state
        .lock()
        .map_err(|e| format!("Manager lock error: {}", e))?;

    if !manager.is_connected() {
        manager.disconnect();
        return Ok(false);
    }

    let still_present = match manager.current_port() {
        Some(cur) => serialport::available_ports()
            .map(|list| list.iter().any(|p| p.port_name == cur))
            .unwrap_or(false),
        None => false,
    };

    if !still_present {
        manager.disconnect();
        let _ = app_handle.emit("serial-disconnected", "Dongle unplugged".to_string());
        return Ok(false);
    }

    Ok(true)
}

#[tauri::command]
pub fn get_ports() -> Result<Vec<SerialPortEntry>, String> {
    Ok(enumerate_ports())
}

#[tauri::command]
pub fn connect_port(
    app_handle: AppHandle,
    manager_state: tauri::State<Arc<Mutex<SerialManager>>>,
    port_name: String,
    baud_rate: Option<u32>,
) -> Result<(), String> {
    let mut manager = manager_state
        .lock()
        .map_err(|e| format!("Manager lock error: {}", e))?;
    manager.connect(app_handle, port_name, baud_rate.unwrap_or(115200))
}

#[tauri::command]
pub fn disconnect_port(
    manager_state: tauri::State<Arc<Mutex<SerialManager>>>,
) -> Result<(), String> {
    let mut manager = manager_state
        .lock()
        .map_err(|e| format!("Manager lock error: {}", e))?;
    manager.disconnect();
    Ok(())
}

#[tauri::command]
pub fn is_connected(
    manager_state: tauri::State<Arc<Mutex<SerialManager>>>,
) -> Result<bool, String> {
    let manager = manager_state
        .lock()
        .map_err(|e| format!("Manager lock error: {}", e))?;
    Ok(manager.is_connected())
}

#[tauri::command]
pub fn send_profile(
    manager_state: tauri::State<Arc<Mutex<SerialManager>>>,
    slot: u8,
    name: String,
    output_mode: Option<String>,
    xinput_layout: Option<String>,
    sticks: SticksConfig,
    trackpad: Option<TrackpadConfig>,
    lightbar: Option<LightbarRgb>,
    buttons: HashMap<String, ButtonBinding>,
) -> Result<(), String> {
    let manager = manager_state
        .lock()
        .map_err(|e| format!("Manager lock error: {}", e))?;
    manager.send_command(OutgoingCommand::WriteProfile {
        slot,
        name,
        output_mode,
        xinput_layout,
        sticks,
        trackpad,
        lightbar,
        buttons,
    })
}

#[tauri::command]
pub fn switch_slot(
    manager_state: tauri::State<Arc<Mutex<SerialManager>>>,
    slot: u8,
) -> Result<(), String> {
    let manager = manager_state
        .lock()
        .map_err(|e| format!("Manager lock error: {}", e))?;
    manager.send_command(OutgoingCommand::SetSlot { slot })
}

#[tauri::command]
pub fn request_profile(
    manager_state: tauri::State<Arc<Mutex<SerialManager>>>,
    slot: u8,
) -> Result<(), String> {
    let manager = manager_state
        .lock()
        .map_err(|e| format!("Manager lock error: {}", e))?;
    manager.send_command(OutgoingCommand::GetProfile { slot })
}

#[tauri::command]
pub fn set_input_stream(
    manager_state: tauri::State<Arc<Mutex<SerialManager>>>,
    enabled: bool,
) -> Result<(), String> {
    let manager = manager_state
        .lock()
        .map_err(|e| format!("Manager lock error: {}", e))?;
    manager.send_command(OutgoingCommand::StreamInputs { enabled })
}

#[tauri::command]
pub fn reboot_to_bootloader(
    manager_state: tauri::State<Arc<Mutex<SerialManager>>>,
) -> Result<(), String> {
    let manager = manager_state
        .lock()
        .map_err(|e| format!("Manager lock error: {}", e))?;
    manager.send_command(OutgoingCommand::Bootloader)
}

#[tauri::command]
pub fn get_bt_devices(
    manager_state: tauri::State<Arc<Mutex<SerialManager>>>,
) -> Result<Option<serde_json::Value>, String> {
    let manager = manager_state
        .lock()
        .map_err(|e| format!("Manager lock error: {}", e))?;
    let val = manager
        .latest_bt_devices
        .lock()
        .map_err(|e| format!("BT cache lock error: {}", e))?
        .clone();
    Ok(val)
}

#[tauri::command]
pub fn get_bt_status(
    manager_state: tauri::State<Arc<Mutex<SerialManager>>>,
) -> Result<Option<serde_json::Value>, String> {
    let manager = manager_state
        .lock()
        .map_err(|e| format!("Manager lock error: {}", e))?;
    let val = manager
        .latest_bt_status
        .lock()
        .map_err(|e| format!("BT status cache lock error: {}", e))?
        .clone();
    Ok(val)
}

#[tauri::command]
pub fn send_raw_command(
    manager_state: tauri::State<Arc<Mutex<SerialManager>>>,
    command: String,
) -> Result<(), String> {
    debug_log(&format!("TX cmd: {}", command.trim()));
    let manager = manager_state
        .lock()
        .map_err(|e| format!("Manager lock error: {}", e))?;
    let mut data = command;
    if !data.ends_with('\n') {
        data.push('\n');
    }
    let res = manager.write_raw(data.as_bytes());
    if let Err(ref e) = res {
        debug_log(&format!("TX error: {}", e));
    }
    res
}

// ----------------------------------------------------------------------------
// Raspberry Pi Pico Bootloader Detection & 1-Click Firmware Flasher
// ----------------------------------------------------------------------------

#[derive(serde::Serialize, serde::Deserialize, Clone, Debug)]
pub struct PicoBootloaderDevice {
    pub mount_path: String,
    pub volume_name: String,
    pub board_id: String,
    pub model: String,
    pub is_pico_2: bool,
}

const FIRMWARE_PICO2W_BYTES: &[u8] = include_bytes!("../firmware/dexpad_pico2w.uf2");
const FIRMWARE_PICOW_BYTES: &[u8] = include_bytes!("../firmware/dexpad_picow.uf2");

pub fn scan_pico_bootloaders() -> Vec<PicoBootloaderDevice> {
    let mut found = Vec::new();

    #[cfg(target_os = "windows")]
    {
        for letter in b'D'..=b'Z' {
            let drive_str = format!("{}:\\", letter as char);
            let info_file = format!("{}INFO_UF2.TXT", drive_str);
            let p = std::path::Path::new(&info_file);
            if p.exists() {
                if let Ok(content) = std::fs::read_to_string(p) {
                    let is_pico_2 = content.contains("RP2350") || content.contains("Pico 2");
                    let model = if is_pico_2 {
                        "Raspberry Pi Pico 2 / 2 W (RP2350)".to_string()
                    } else if content.contains("Pico W") {
                        "Raspberry Pi Pico W (RP2040)".to_string()
                    } else {
                        "Raspberry Pi Pico (RP2040)".to_string()
                    };
                    let board_id = if is_pico_2 {
                        "RP2350".to_string()
                    } else {
                        "RPI-RP2".to_string()
                    };
                    found.push(PicoBootloaderDevice {
                        mount_path: drive_str.clone(),
                        volume_name: if is_pico_2 { "RP2350".to_string() } else { "RPI-RP2".to_string() },
                        board_id,
                        model,
                        is_pico_2,
                    });
                }
            }
        }
    }

    #[cfg(target_os = "macos")]
    {
        let volumes = std::path::Path::new("/Volumes");
        if let Ok(entries) = std::fs::read_dir(volumes) {
            for entry in entries.flatten() {
                let path = entry.path();
                let info_file = path.join("INFO_UF2.TXT");
                if info_file.exists() {
                    if let Ok(content) = std::fs::read_to_string(&info_file) {
                        let is_pico_2 = content.contains("RP2350") || content.contains("Pico 2");
                        let model = if is_pico_2 {
                            "Raspberry Pi Pico 2 / 2 W (RP2350)".to_string()
                        } else if content.contains("Pico W") {
                            "Raspberry Pi Pico W (RP2040)".to_string()
                        } else {
                            "Raspberry Pi Pico (RP2040)".to_string()
                        };
                        let board_id = if is_pico_2 {
                            "RP2350".to_string()
                        } else {
                            "RPI-RP2".to_string()
                        };
                        let vol_name = path
                            .file_name()
                            .and_then(|n| n.to_str())
                            .unwrap_or("RPI-RP2")
                            .to_string();
                        found.push(PicoBootloaderDevice {
                            mount_path: path.to_string_lossy().to_string(),
                            volume_name: vol_name,
                            board_id,
                            model,
                            is_pico_2,
                        });
                    }
                }
            }
        }
    }

    found
}

#[tauri::command]
pub fn detect_pico_bootloader() -> Result<Option<PicoBootloaderDevice>, String> {
    let list = scan_pico_bootloaders();
    Ok(list.into_iter().next())
}

#[tauri::command]
pub fn flash_pico_firmware(mount_path: String, target: Option<String>) -> Result<String, String> {
    let dest_dir = std::path::Path::new(&mount_path);
    if !dest_dir.exists() {
        return Err(format!("Mount path '{}' does not exist or device was unmounted.", mount_path));
    }

    // Determine target based on parameter or reading INFO_UF2.TXT
    let info_path = dest_dir.join("INFO_UF2.TXT");
    let is_pico_2 = if let Some(ref t) = target {
        t.to_lowercase().contains("2") || t.to_lowercase().contains("rp2350")
    } else if info_path.exists() {
        let content = std::fs::read_to_string(&info_path).unwrap_or_default();
        content.contains("RP2350") || content.contains("Pico 2")
    } else {
        true
    };

    let fw_bytes = if is_pico_2 {
        FIRMWARE_PICO2W_BYTES
    } else {
        FIRMWARE_PICOW_BYTES
    };

    let target_file = dest_dir.join("dexpad_firmware.uf2");
    {
        let mut f = std::fs::File::create(&target_file)
            .map_err(|e| format!("Failed to open {} for writing: {}", target_file.display(), e))?;
        f.write_all(fw_bytes)
            .map_err(|e| format!("Failed to write UF2 firmware to {}: {}", target_file.display(), e))?;
        let _ = f.sync_all();
    }

    let board_label = if is_pico_2 { "Raspberry Pi Pico 2 W" } else { "Raspberry Pi Pico W" };
    Ok(format!("Firmware successfully written to {}. Board is flashing and rebooting into DexPad Dongle mode...", board_label))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_list_ports() {
        let ports = enumerate_ports();
        println!("FOUND {} PORTS:", ports.len());
        for p in &ports {
            println!("  Port: {} | Type: {} | VID: {:04X?} | PID: {:04X?} | Mfr: {:?} | Prod: {:?} | ESP32: {}",
                p.name, p.port_type, p.vid, p.pid, p.manufacturer, p.product, p.is_esp32);
        }

        // Test opening each port at 115200 and checking for ping/heartbeat
        for p in &ports {
            println!("\nTesting connection to {}...", p.name);
            match serialport::new(&p.name, 115200).timeout(std::time::Duration::from_millis(500)).open() {
                Ok(mut s) => {
                    println!("  Successfully OPENED {}", p.name);
                    let _ = s.write_all(b"{\"cmd\":\"PING\"}\n");
                    let _ = s.flush();
                    let mut buf = [0u8; 1024];
                    match s.read(&mut buf) {
                        Ok(n) => {
                            let resp = String::from_utf8_lossy(&buf[..n]);
                            println!("  Received from {}: {:?}", p.name, resp);
                        }
                        Err(e) => {
                            println!("  Read timeout/error from {}: {}", p.name, e);
                        }
                    }
                }
                Err(e) => {
                    println!("  Failed to open {}: {}", p.name, e);
                }
            }
        }
    }
}
