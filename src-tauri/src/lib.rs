use serde::Serialize;

/// Result of a PowerShell invocation, mirroring the `{ success, output }`
/// object the Electron original returned from its `run-powershell` IPC handler.
#[derive(Serialize)]
pub struct PowerShellResult {
    pub success: bool,
    pub output: String,
}

#[cfg(windows)]
fn run_powershell_blocking(command: &str) -> PowerShellResult {
    use std::os::windows::process::CommandExt;
    use std::process::Command;

    /// CREATE_NO_WINDOW: don't flash a console window for each tweak.
    const CREATE_NO_WINDOW: u32 = 0x0800_0000;

    match Command::new("powershell")
        .args([
            "-NoProfile",
            "-ExecutionPolicy",
            "Bypass",
            "-Command",
            command,
        ])
        .creation_flags(CREATE_NO_WINDOW)
        .output()
    {
        Ok(out) => {
            let stdout = String::from_utf8_lossy(&out.stdout).trim_end().to_string();
            let stderr = String::from_utf8_lossy(&out.stderr).trim_end().to_string();
            if out.status.success() {
                PowerShellResult {
                    success: true,
                    output: if stdout.is_empty() {
                        "Done.".to_string()
                    } else {
                        stdout
                    },
                }
            } else {
                PowerShellResult {
                    success: false,
                    output: if !stderr.is_empty() {
                        stderr
                    } else if !stdout.is_empty() {
                        stdout
                    } else {
                        format!("PowerShell exited with {}", out.status)
                    },
                }
            }
        }
        Err(e) => PowerShellResult {
            success: false,
            output: format!("Failed to start PowerShell: {e}"),
        },
    }
}

#[cfg(not(windows))]
fn run_powershell_blocking(_command: &str) -> PowerShellResult {
    PowerShellResult {
        success: false,
        output: "Optimizer tweaks only run on Windows (PowerShell is not available here)."
            .to_string(),
    }
}

/// Run a predefined tweak command. The frontend only ever sends commands from
/// its built-in tweak catalogue — there is no free-text command input.
#[tauri::command]
async fn run_powershell(command: String) -> PowerShellResult {
    tauri::async_runtime::spawn_blocking(move || run_powershell_blocking(&command))
        .await
        .unwrap_or_else(|e| PowerShellResult {
            success: false,
            output: format!("Command task failed: {e}"),
        })
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![run_powershell])
        .run(tauri::generate_context!())
        .expect("error while running Optimizer");
}
