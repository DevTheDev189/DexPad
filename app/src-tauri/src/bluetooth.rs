use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct BluetoothDeviceInfo {
    pub mac: String,
    pub name: String,
    pub controller_type: String, // "playstation" | "xbox" | "nintendo" | "eightbitdo"
    pub connected: bool,
    pub paired: bool,
    pub is_gamepad: bool,
}

fn classify_controller(name: &str, cod: u32) -> (String, bool) {
    let lower = name.to_lowercase();
    let major_class = (cod >> 8) & 0x1F;
    let minor_class = (cod >> 2) & 0x3F;
    // Major class 0x05 = Peripheral; Minor 0x01 = Joystick, 0x02 = Gamepad, 0x03 = Remote
    let cod_is_gamepad = major_class == 0x05 && (minor_class == 0x01 || minor_class == 0x02 || (minor_class & 0x03) != 0);

    if lower.contains("dualsense") || lower.contains("dualshock") || lower.contains("ps5") || lower.contains("ps4") {
        return ("playstation".to_string(), true);
    }
    if lower.contains("xbox") {
        return ("xbox".to_string(), true);
    }
    if lower.contains("pro controller") || lower.contains("joy-con") || lower.contains("nintendo") || lower.contains("switch") {
        return ("nintendo".to_string(), true);
    }
    if lower.contains("8bitdo") {
        return ("eightbitdo".to_string(), true);
    }
    if lower.contains("wireless controller") || lower.contains("gamepad") || lower.contains("controller") || cod_is_gamepad {
        return ("playstation".to_string(), true);
    }

    ("playstation".to_string(), false)
}

#[cfg(target_os = "windows")]
mod win_bt {
    use super::*;
    use std::ffi::c_void;

    #[repr(C)]
    #[allow(non_snake_case)]
    struct SYSTEMTIME {
        wYear: u16,
        wMonth: u16,
        wDayOfWeek: u16,
        wDay: u16,
        wHour: u16,
        wMinute: u16,
        wSecond: u16,
        wMilliseconds: u16,
    }

    #[repr(C)]
    #[allow(non_snake_case)]
    struct BLUETOOTH_DEVICE_SEARCH_PARAMS {
        dwSize: u32,
        fReturnAuthenticated: i32,
        fReturnRemembered: i32,
        fReturnUnknown: i32,
        fReturnConnected: i32,
        fIssueInquiry: i32,
        cTimeoutMultiplier: u8,
        hRadio: *mut c_void,
    }

    #[repr(C)]
    #[allow(non_snake_case)]
    struct BLUETOOTH_DEVICE_INFO {
        dwSize: u32,
        Address: u64,
        ulClassofDevice: u32,
        fConnected: i32,
        fRemembered: i32,
        fAuthenticated: i32,
        stLastSeen: SYSTEMTIME,
        stLastUsed: SYSTEMTIME,
        szName: [u16; 248],
    }

    #[link(name = "bthprops")]
    extern "system" {
        fn BluetoothFindFirstDevice(
            pbtsp: *const BLUETOOTH_DEVICE_SEARCH_PARAMS,
            pbtdi: *mut BLUETOOTH_DEVICE_INFO,
        ) -> *mut c_void;
        fn BluetoothFindNextDevice(hFind: *mut c_void, pbtdi: *mut BLUETOOTH_DEVICE_INFO) -> i32;
        fn BluetoothFindDeviceClose(hFind: *mut c_void) -> i32;
    }

    fn format_mac(addr: u64) -> String {
        format!(
            "{:02X}:{:02X}:{:02X}:{:02X}:{:02X}:{:02X}",
            (addr >> 40) & 0xFF,
            (addr >> 32) & 0xFF,
            (addr >> 24) & 0xFF,
            (addr >> 16) & 0xFF,
            (addr >> 8) & 0xFF,
            addr & 0xFF
        )
    }

    pub fn scan(active_inquiry: bool) -> Result<Vec<BluetoothDeviceInfo>, String> {
        let params = BLUETOOTH_DEVICE_SEARCH_PARAMS {
            dwSize: std::mem::size_of::<BLUETOOTH_DEVICE_SEARCH_PARAMS>() as u32,
            fReturnAuthenticated: 1,
            fReturnRemembered: 1,
            fReturnUnknown: if active_inquiry { 1 } else { 0 },
            fReturnConnected: 1,
            fIssueInquiry: if active_inquiry { 1 } else { 0 },
            cTimeoutMultiplier: 2, // ~2.56s inquiry
            hRadio: std::ptr::null_mut(),
        };

        let mut info: BLUETOOTH_DEVICE_INFO = unsafe { std::mem::zeroed() };
        info.dwSize = std::mem::size_of::<BLUETOOTH_DEVICE_INFO>() as u32;

        let mut devices = Vec::new();
        let handle = unsafe { BluetoothFindFirstDevice(&params, &mut info) };
        if handle.is_null() {
            return Ok(devices);
        }

        loop {
            let name_len = info.szName.iter().position(|&c| c == 0).unwrap_or(info.szName.len());
            let name = String::from_utf16_lossy(&info.szName[..name_len]).trim().to_string();
            let mac = format_mac(info.Address);
            let display_name = if name.is_empty() {
                format!("Bluetooth Device ({})", mac)
            } else {
                name
            };

            let (controller_type, is_gamepad) = classify_controller(&display_name, info.ulClassofDevice);

            devices.push(BluetoothDeviceInfo {
                mac,
                name: display_name,
                controller_type,
                connected: info.fConnected != 0,
                paired: info.fAuthenticated != 0 || info.fRemembered != 0,
                is_gamepad,
            });

            info = unsafe { std::mem::zeroed() };
            info.dwSize = std::mem::size_of::<BLUETOOTH_DEVICE_INFO>() as u32;
            let has_next = unsafe { BluetoothFindNextDevice(handle, &mut info) };
            if has_next == 0 {
                break;
            }
        }

        unsafe {
            BluetoothFindDeviceClose(handle);
        }

        // Sort: gamepads first, then connected, then paired, then alphabetical
        devices.sort_by(|a, b| {
            b.is_gamepad
                .cmp(&a.is_gamepad)
                .then(b.connected.cmp(&a.connected))
                .then(b.paired.cmp(&a.paired))
                .then(a.name.cmp(&b.name))
        });

        Ok(devices)
    }
}

#[cfg(target_os = "macos")]
mod mac_bt {
    use super::*;
    use std::process::Command;

    pub fn scan(_active_inquiry: bool) -> Result<Vec<BluetoothDeviceInfo>, String> {
        let output = Command::new("system_profiler")
            .args(["SPBluetoothDataType", "-json"])
            .output()
            .map_err(|e| format!("Failed to query macOS Bluetooth: {}", e))?;

        let json: serde_json::Value = serde_json::from_slice(&output.stdout)
            .unwrap_or_else(|_| serde_json::json!({}));

        let mut devices = Vec::new();
        if let Some(arr) = json.get("SPBluetoothDataType").and_then(|v| v.as_array()) {
            for entry in arr {
                for (section_key, is_conn) in [("device_connected", true), ("device_not_connected", false)] {
                    if let Some(list) = entry.get(section_key).and_then(|v| v.as_array()) {
                        for item in list {
                            if let Some(obj) = item.as_object() {
                                for (name, details) in obj {
                                    let mac = details
                                        .get("device_address")
                                        .and_then(|v| v.as_str())
                                        .unwrap_or("00:00:00:00:00:00")
                                        .to_string();
                                    let (controller_type, is_gamepad) = classify_controller(name, 0);
                                    devices.push(BluetoothDeviceInfo {
                                        mac,
                                        name: name.clone(),
                                        controller_type,
                                        connected: is_conn,
                                        paired: true,
                                        is_gamepad,
                                    });
                                }
                            }
                        }
                    }
                }
            }
        }

        devices.sort_by(|a, b| {
            b.is_gamepad
                .cmp(&a.is_gamepad)
                .then(b.connected.cmp(&a.connected))
                .then(a.name.cmp(&b.name))
        });
        Ok(devices)
    }
}

#[tauri::command]
pub fn scan_bluetooth_devices(active_inquiry: Option<bool>) -> Result<Vec<BluetoothDeviceInfo>, String> {
    let inquiry = active_inquiry.unwrap_or(false);
    #[cfg(target_os = "windows")]
    {
        return win_bt::scan(inquiry);
    }
    #[cfg(target_os = "macos")]
    {
        return mac_bt::scan(inquiry);
    }
    #[cfg(not(any(target_os = "windows", target_os = "macos")))]
    {
        let _ = inquiry;
        Ok(Vec::new())
    }
}

#[tauri::command]
pub fn open_bluetooth_settings() -> Result<(), String> {
    #[cfg(target_os = "windows")]
    {
        std::process::Command::new("cmd")
            .args(["/c", "start", "ms-settings:bluetooth"])
            .spawn()
            .map_err(|e| format!("Failed to open Windows Bluetooth settings: {}", e))?;
    }
    #[cfg(target_os = "macos")]
    {
        std::process::Command::new("open")
            .arg("/System/Library/PreferencePanes/Bluetooth.prefPane")
            .spawn()
            .map_err(|e| format!("Failed to open macOS Bluetooth settings: {}", e))?;
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_scan_bluetooth() {
        let devs = scan_bluetooth_devices(Some(false)).expect("scan failed");
        println!("FOUND {} BLUETOOTH DEVICES:", devs.len());
        for d in &devs {
            println!(
                "  {} | {} | type={} | connected={} | paired={} | gamepad={}",
                d.mac, d.name, d.controller_type, d.connected, d.paired, d.is_gamepad
            );
        }
    }
}
