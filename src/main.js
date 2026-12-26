// Optimizer frontend (vanilla, no bundler).
//
// Every command below is predefined in this catalogue — the UI has no
// free-text command input. Each tweak's `revert` undoes its `apply`
// (restores the Windows default or removes the value we set).

const { invoke } = window.__TAURI__.core;
const appWindow = window.__TAURI__.window.getCurrentWindow();

// --- PowerShell command builders -------------------------------------------

// Set a DWORD registry value, creating the key if needed.
const setDword = (path, name, value) =>
  `New-Item -Path '${path}' -Force | Out-Null; ` +
  `Set-ItemProperty -Path '${path}' -Name '${name}' -Value ${value} -Type DWord`;

// Remove a registry value (back to "not configured" = Windows default).
const removeValue = (path, name) =>
  `Remove-ItemProperty -Path '${path}' -Name '${name}' -ErrorAction SilentlyContinue`;

const done = (msg) => `Write-Output '${msg}'`;

// --- Tweak catalogue ---------------------------------------------------------

const CATEGORIES = [
  {
    id: "performance",
    icon: "🚀",
    title: "Performance",
    blurb: "Snappier Windows: power plan, visual effects and startup behaviour.",
    tweaks: [
      {
        title: "High performance power plan",
        desc: "Switches from Balanced to the High performance scheme so the CPU ramps up without hesitation. Uses more power on laptops.",
        apply:
          "powercfg /setactive 8c5e7fda-e8bf-4a96-9a85-a6e23a8c635c; " +
          done("High performance plan active."),
        revert:
          "powercfg /setactive 381b4222-f694-41f0-9685-ff5bb260df2e; " +
          done("Balanced plan restored."),
      },
      {
        title: "Visual effects: best performance",
        desc: "Turns off window animations, shadows and other eye candy (System Properties → Performance). Takes full effect after signing out and back in.",
        apply:
          setDword(
            "HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\VisualEffects",
            "VisualFXSetting",
            2
          ) + "; " + done("Visual effects set to best performance. Sign out/in to apply everywhere."),
        revert:
          setDword(
            "HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\VisualEffects",
            "VisualFXSetting",
            0
          ) + "; " + done("Visual effects back to letting Windows choose."),
      },
      {
        title: "Disable transparency effects",
        desc: "Stops acrylic/mica translucency in the taskbar, Start menu and windows. Small GPU saving, cleaner look on weak hardware.",
        apply:
          setDword(
            "HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Themes\\Personalize",
            "EnableTransparency",
            0
          ) + "; " + done("Transparency off."),
        revert:
          setDword(
            "HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Themes\\Personalize",
            "EnableTransparency",
            1
          ) + "; " + done("Transparency back on."),
      },
      {
        title: "Remove startup app delay",
        desc: "Windows waits ~10 seconds after sign-in before launching startup apps. This removes that artificial delay.",
        apply:
          setDword(
            "HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\Serialize",
            "StartupDelayInMSec",
            0
          ) + "; " + done("Startup delay removed."),
        revert:
          removeValue(
            "HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\Serialize",
            "StartupDelayInMSec"
          ) + "; " + done("Default startup delay restored."),
      },
    ],
  },
  {
    id: "privacy",
    icon: "🛡️",
    title: "Privacy",
    blurb: "Turn down Windows telemetry, ads and activity tracking.",
    tweaks: [
      {
        title: "Disable telemetry",
        desc: "Sets the diagnostic data policy to the minimum (AllowTelemetry = 0). Needs admin; on Home edition Windows may still send basic data.",
        admin: true,
        apply:
          setDword(
            "HKLM:\\SOFTWARE\\Policies\\Microsoft\\Windows\\DataCollection",
            "AllowTelemetry",
            0
          ) + "; " + done("Telemetry policy set to minimum."),
        revert:
          removeValue(
            "HKLM:\\SOFTWARE\\Policies\\Microsoft\\Windows\\DataCollection",
            "AllowTelemetry"
          ) + "; " + done("Telemetry policy removed (Windows default)."),
      },
      {
        title: "Disable advertising ID",
        desc: "Stops apps using your advertising ID to profile you across apps.",
        apply:
          setDword("HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\AdvertisingInfo", "Enabled", 0) +
          "; " + done("Advertising ID off."),
        revert:
          setDword("HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\AdvertisingInfo", "Enabled", 1) +
          "; " + done("Advertising ID back on."),
      },
      {
        title: "Disable activity history",
        desc: "Stops Windows recording and uploading your app/file activity timeline. Needs admin.",
        admin: true,
        apply:
          setDword("HKLM:\\SOFTWARE\\Policies\\Microsoft\\Windows\\System", "PublishUserActivities", 0) +
          "; " +
          setDword("HKLM:\\SOFTWARE\\Policies\\Microsoft\\Windows\\System", "UploadUserActivities", 0) +
          "; " + done("Activity history publishing/upload disabled."),
        revert:
          removeValue("HKLM:\\SOFTWARE\\Policies\\Microsoft\\Windows\\System", "PublishUserActivities") +
          "; " +
          removeValue("HKLM:\\SOFTWARE\\Policies\\Microsoft\\Windows\\System", "UploadUserActivities") +
          "; " + done("Activity history policy removed (Windows default)."),
      },
      {
        title: "Disable tailored experiences",
        desc: "No more tips, ads and recommendations based on your diagnostic data.",
        apply:
          setDword(
            "HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Privacy",
            "TailoredExperiencesWithDiagnosticDataEnabled",
            0
          ) + "; " + done("Tailored experiences off."),
        revert:
          setDword(
            "HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Privacy",
            "TailoredExperiencesWithDiagnosticDataEnabled",
            1
          ) + "; " + done("Tailored experiences back on."),
      },
    ],
  },
  {
    id: "gaming",
    icon: "🎮",
    title: "Gaming",
    blurb: "Less background capture, raw mouse input, fewer overlays in the way.",
    tweaks: [
      {
        title: "Disable Game DVR / background recording",
        desc: "Stops Windows constantly recording your gameplay in the background, which can cost FPS and cause stutter.",
        apply:
          setDword("HKCU:\\System\\GameConfigStore", "GameDVR_Enabled", 0) +
          "; " +
          setDword(
            "HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\GameDVR",
            "AppCaptureEnabled",
            0
          ) +
          "; " + done("Game DVR background recording off."),
        revert:
          setDword("HKCU:\\System\\GameConfigStore", "GameDVR_Enabled", 1) +
          "; " +
          setDword(
            "HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\GameDVR",
            "AppCaptureEnabled",
            1
          ) +
          "; " + done("Game DVR back to default (on)."),
      },
      {
        title: "Enable Game Mode",
        desc: "Lets Windows prioritise your game and suppress notifications/driver installs while playing.",
        apply:
          setDword(
            "HKCU:\\Software\\Microsoft\\GameBar",
            "AutoGameModeEnabled",
            1
          ) +
          "; " +
          setDword("HKCU:\\Software\\Microsoft\\GameBar", "AllowAutoGameMode", 1) +
          "; " + done("Game Mode on."),
        revert:
          setDword("HKCU:\\Software\\Microsoft\\GameBar", "AutoGameModeEnabled", 0) +
          "; " +
          setDword("HKCU:\\Software\\Microsoft\\GameBar", "AllowAutoGameMode", 0) +
          "; " + done("Game Mode off."),
      },
      {
        title: "Disable mouse acceleration",
        desc: "Turns off 'Enhance pointer precision' for raw 1:1 aim. Sign out/in (or reboot) for it to apply everywhere.",
        apply:
          "Set-ItemProperty -Path 'HKCU:\\Control Panel\\Mouse' -Name 'MouseSpeed' -Value '0'; " +
          "Set-ItemProperty -Path 'HKCU:\\Control Panel\\Mouse' -Name 'MouseThreshold1' -Value '0'; " +
          "Set-ItemProperty -Path 'HKCU:\\Control Panel\\Mouse' -Name 'MouseThreshold2' -Value '0'; " +
          done("Mouse acceleration off (raw input)."),
        revert:
          "Set-ItemProperty -Path 'HKCU:\\Control Panel\\Mouse' -Name 'MouseSpeed' -Value '1'; " +
          "Set-ItemProperty -Path 'HKCU:\\Control Panel\\Mouse' -Name 'MouseThreshold1' -Value '6'; " +
          "Set-ItemProperty -Path 'HKCU:\\Control Panel\\Mouse' -Name 'MouseThreshold2' -Value '10'; " +
          done("Mouse acceleration restored to Windows defaults."),
      },
      {
        title: "Disable fullscreen optimizations (global)",
        desc: "Forces classic exclusive fullscreen behaviour for games that stutter with the newer fullscreen model. Can help older titles.",
        apply:
          setDword("HKCU:\\System\\GameConfigStore", "GameDVR_FSEBehaviorMode", 2) +
          "; " +
          setDword("HKCU:\\System\\GameConfigStore", "GameDVR_HonorUserFSEBehaviorMode", 1) +
          "; " +
          setDword("HKCU:\\System\\GameConfigStore", "GameDVR_DXGIHonorFSEWindowsCompatible", 1) +
          "; " +
          setDword("HKCU:\\System\\GameConfigStore", "GameDVR_EFSEFeatureFlags", 0) +
          "; " + done("Fullscreen optimizations disabled globally."),
        revert:
          setDword("HKCU:\\System\\GameConfigStore", "GameDVR_FSEBehaviorMode", 0) +
          "; " +
          setDword("HKCU:\\System\\GameConfigStore", "GameDVR_HonorUserFSEBehaviorMode", 0) +
          "; " +
          setDword("HKCU:\\System\\GameConfigStore", "GameDVR_DXGIHonorFSEWindowsCompatible", 0) +
          "; " +
          removeValue("HKCU:\\System\\GameConfigStore", "GameDVR_EFSEFeatureFlags") +
          "; " + done("Fullscreen optimizations back to Windows defaults."),
      },
    ],
  },
  {
    id: "debloat",
    icon: "🧹",
    title: "Debloat",
    blurb: "Hide the stuff Microsoft pushes at you. Nothing is uninstalled, so everything here is fully reversible.",
    tweaks: [
      {
        title: "Disable Copilot",
        desc: "Turns off Windows Copilot for your user account. Restart Explorer or sign out/in to see it disappear.",
        apply:
          setDword(
            "HKCU:\\Software\\Policies\\Microsoft\\Windows\\WindowsCopilot",
            "TurnOffWindowsCopilot",
            1
          ) + "; " + done("Copilot disabled for this user."),
        revert:
          setDword(
            "HKCU:\\Software\\Policies\\Microsoft\\Windows\\WindowsCopilot",
            "TurnOffWindowsCopilot",
            0
          ) + "; " + done("Copilot re-enabled."),
      },
      {
        title: "Hide Widgets / news on taskbar",
        desc: "Removes the weather/news Widgets button from the taskbar (Windows 11).",
        apply:
          setDword(
            "HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\Advanced",
            "TaskbarDa",
            0
          ) + "; " + done("Widgets button hidden."),
        revert:
          setDword(
            "HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\Advanced",
            "TaskbarDa",
            1
          ) + "; " + done("Widgets button restored."),
      },
      {
        title: "Disable Bing in Start search",
        desc: "Start menu search only searches your PC — no web results, no waiting on Bing.",
        apply:
          setDword(
            "HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Search",
            "BingSearchEnabled",
            0
          ) + "; " + done("Bing web search in Start disabled."),
        revert:
          setDword(
            "HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Search",
            "BingSearchEnabled",
            1
          ) + "; " + done("Bing web search in Start restored."),
      },
      {
        title: "Classic right-click menu (Windows 11)",
        desc: "Brings back the full Windows 10 context menu instead of 'Show more options'. Restart Explorer or sign out/in to apply.",
        apply:
          "New-Item -Path 'HKCU:\\Software\\Classes\\CLSID\\{86ca1aa0-34aa-4e8b-a509-50c905bae2a2}\\InprocServer32' -Force | Out-Null; " +
          "Set-ItemProperty -Path 'HKCU:\\Software\\Classes\\CLSID\\{86ca1aa0-34aa-4e8b-a509-50c905bae2a2}\\InprocServer32' -Name '(Default)' -Value ''; " +
          done("Classic context menu enabled. Restart Explorer to apply."),
        revert:
          "Remove-Item -Path 'HKCU:\\Software\\Classes\\CLSID\\{86ca1aa0-34aa-4e8b-a509-50c905bae2a2}' -Recurse -Force -ErrorAction SilentlyContinue; " +
          done("Windows 11 context menu restored. Restart Explorer to apply."),
      },
      {
        title: "Clean temp files",
        desc: "Deletes the contents of your user Temp folder. Files in use are skipped. This one can't be undone — it's just temp files.",
        apply:
          "Remove-Item \"$env:TEMP\\*\" -Recurse -Force -ErrorAction SilentlyContinue; " +
          done("Temp folder cleaned."),
        revert: null,
      },
    ],
  },
  {
    id: "network",
    icon: "🌐",
    title: "Network",
    blurb: "Small network tweaks for lower latency and fewer hiccups.",
    tweaks: [
      {
        title: "Flush DNS cache",
        desc: "Clears cached DNS lookups. Handy when a site won't load or just moved servers. Nothing to revert.",
        apply: "ipconfig /flushdns",
        revert: null,
      },
      {
        title: "Disable network throttling",
        desc: "Windows throttles non-media network traffic to ~10 packets/ms by default. This removes that cap, which can help online games. Needs admin; reboot to apply.",
        admin: true,
        apply:
          setDword(
            "HKLM:\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion\\Multimedia\\SystemProfile",
            "NetworkThrottlingIndex",
            4294967295
          ) + "; " + done("Network throttling disabled. Reboot to apply."),
        revert:
          setDword(
            "HKLM:\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion\\Multimedia\\SystemProfile",
            "NetworkThrottlingIndex",
            10
          ) + "; " + done("Network throttling restored to default. Reboot to apply."),
      },
      {
        title: "Remove QoS bandwidth reserve",
        desc: "Sets the reservable-bandwidth policy to 0% so Windows Update and co. can't reserve a slice of your connection. Needs admin.",
        admin: true,
        apply:
          setDword("HKLM:\\SOFTWARE\\Policies\\Microsoft\\Windows\\Psched", "NonBestEffortLimit", 0) +
          "; " + done("QoS bandwidth reserve set to 0%."),
        revert:
          removeValue("HKLM:\\SOFTWARE\\Policies\\Microsoft\\Windows\\Psched", "NonBestEffortLimit") +
          "; " + done("QoS policy removed (Windows default)."),
      },
    ],
  },
];

// --- UI wiring ---------------------------------------------------------------

const sidebar = document.getElementById("sidebar");
const cardsEl = document.getElementById("cards");
const titleEl = document.getElementById("category-title");
const blurbEl = document.getElementById("category-blurb");
const consoleEl = document.getElementById("console");

function log(text, cls = "") {
  const line = document.createElement("div");
  if (cls) line.className = cls;
  line.textContent = text;
  consoleEl.appendChild(line);
  consoleEl.scrollTop = consoleEl.scrollHeight;
}

async function runTweak(tweak, action, button) {
  const command = tweak[action];
  if (!command) return;
  button.disabled = true;
  log(`▶ ${action === "apply" ? "Applying" : "Reverting"}: ${tweak.title}`, "dim");
  try {
    const result = await invoke("run_powershell", { command });
    log(result.output || "(no output)", result.success ? "ok" : "err");
    if (!result.success && tweak.admin) {
      log("This tweak needs admin — try running Optimizer as administrator.", "err");
    }
  } catch (e) {
    log(`Failed to run command: ${e}`, "err");
  } finally {
    button.disabled = false;
  }
}

function renderCategory(cat) {
  titleEl.textContent = `${cat.icon}  ${cat.title}`;
  blurbEl.textContent = cat.blurb;
  cardsEl.innerHTML = "";
  for (const tweak of cat.tweaks) {
    const card = document.createElement("article");
    card.className = "card";

    const h = document.createElement("h3");
    h.textContent = tweak.title;
    if (tweak.admin) {
      const badge = document.createElement("span");
      badge.className = "badge";
      badge.textContent = "Admin";
      h.appendChild(badge);
    }

    const p = document.createElement("p");
    p.textContent = tweak.desc;

    const actions = document.createElement("div");
    actions.className = "actions";

    const applyBtn = document.createElement("button");
    applyBtn.className = "apply";
    applyBtn.textContent = "Apply";
    applyBtn.addEventListener("click", () => runTweak(tweak, "apply", applyBtn));

    const revertBtn = document.createElement("button");
    revertBtn.textContent = "Revert";
    if (tweak.revert) {
      revertBtn.addEventListener("click", () => runTweak(tweak, "revert", revertBtn));
    } else {
      revertBtn.disabled = true;
      revertBtn.title = "Nothing to revert for this one";
    }

    actions.append(applyBtn, revertBtn);
    card.append(h, p, actions);
    cardsEl.appendChild(card);
  }

  for (const btn of sidebar.children) {
    btn.classList.toggle("active", btn.dataset.id === cat.id);
  }
}

for (const cat of CATEGORIES) {
  const btn = document.createElement("button");
  btn.dataset.id = cat.id;
  btn.innerHTML = `<span>${cat.icon}</span><span>${cat.title}</span><span class="count">${cat.tweaks.length}</span>`;
  btn.addEventListener("click", () => renderCategory(cat));
  sidebar.appendChild(btn);
}

renderCategory(CATEGORIES[0]);
log("Ready. Pick a tweak and hit Apply — every tweak can be reverted.", "dim");

document.getElementById("console-clear").addEventListener("click", () => {
  consoleEl.innerHTML = "";
});

// Custom titlebar controls (window is frameless + transparent, like the
// Electron original).
document.getElementById("btn-min").addEventListener("click", () => appWindow.minimize());
document.getElementById("btn-max").addEventListener("click", () => appWindow.toggleMaximize());
document.getElementById("btn-close").addEventListener("click", () => appWindow.close());
