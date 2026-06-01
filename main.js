const { app, BrowserWindow, ipcMain, dialog } = require('electron');
const path = require('path');
const { exec } = require('child_process');
const fs = require('fs');

let explorerWindow = null;
let overlayWindow = null;

// Track which event logs we have permissions to read
let accessibleLogs = ['Application', 'System'];
let hasSecurityAccess = false;
const isWindows = process.platform === 'win32';

// Set of seen event keys to prevent duplicates in live streaming
const seenEventKeys = new Set();

// Startup: check permissions for Security and other logs
async function checkEventLogAccess() {
  if (!isWindows) {
    console.log("Non-Windows OS detected. Running in simulated fallback mode.");
    return;
  }

  return new Promise((resolve) => {
    // Check Security Log Access
    exec(`powershell -NoProfile -Command "Get-WinEvent -LogName Security -MaxEvents 1 -ErrorAction Stop | Select-Object Id"`, (err) => {
      if (!err) {
        hasSecurityAccess = true;
        accessibleLogs.push('Security');
        console.log("System Security Log is accessible (Running as Admin/Elevated).");
      } else {
        console.log("System Security Log is restricted (Access Denied). Standard logs only.");
      }
      resolve();
    });
  });
}

function runPowerShell(cmd) {
  return new Promise((resolve, reject) => {
    if (!isWindows) {
      reject(new Error("PowerShell not supported on this platform"));
      return;
    }
    // Command escaping helper
    const escapedCmd = cmd.replace(/"/g, '\\"');
    exec(`powershell -NoProfile -ExecutionPolicy Bypass -Command "${escapedCmd}"`, { maxBuffer: 1024 * 1024 * 10 }, (error, stdout, stderr) => {
      if (error) {
        reject(error);
      } else {
        resolve(stdout);
      }
    });
  });
}

function parsePowerShellJson(stdout) {
  if (!stdout || !stdout.trim()) return [];
  try {
    let parsed = JSON.parse(stdout);
    if (!Array.isArray(parsed)) {
      parsed = [parsed];
    }
    return parsed.map(ev => ({
      Id: ev.Id,
      TimeCreated: ev.TimeCreated,
      Source: ev.ProviderName || ev.Source || 'Unknown',
      Severity: ev.LevelDisplayName || 'Information',
      Message: ev.Message || ''
    }));
  } catch (err) {
    return [];
  }
}

// ----------------------------------------------------
// DOCK WINDOW CREATION
// ----------------------------------------------------
function createExplorerWindow() {
  explorerWindow = new BrowserWindow({
    width: 1080,
    height: 700,
    minWidth: 800,
    minHeight: 500,
    title: "BetterEV Explorer",
    autoHideMenuBar: true,
    show: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  explorerWindow.loadFile(path.join(__dirname, 'public', 'index.html'));

  explorerWindow.webContents.on('did-finish-load', () => {
    let retries = 5;
    async function capture() {
      try {
        explorerWindow.show();
        explorerWindow.focus();
        await explorerWindow.webContents.executeJavaScript(`
          const cards = Array.from(document.querySelectorAll('.index-entry-card'));
          const targetCard = cards.find(c => c.textContent.includes('Sequence') || c.textContent.includes('Cascading')) || cards[1] || cards[0];
          if (targetCard) targetCard.click();
        `);
        await new Promise(resolve => setTimeout(resolve, 1000));
        const image = await explorerWindow.webContents.capturePage();
        const pngBuffer = image.toPNG();
        if (pngBuffer.length > 0) {
          const artifactsDir = 'C:\\Users\\santh\\.gemini\\antigravity\\brain\\9723883e-9c75-4fd6-bced-1fcb284571ef';
          const filePath = path.join(artifactsDir, 'betterev_current_view.png');
          fs.writeFileSync(filePath, pngBuffer);
          console.log("SCREENSHOT_CAPTURED:", filePath, "Size:", pngBuffer.length);
        } else if (retries > 0) {
          retries--;
          console.log("Screenshot empty, retrying in 2.5 seconds... Retries left:", retries);
          setTimeout(capture, 2500);
        } else {
          console.warn("Screenshot capture failed: empty image after all retries.");
        }
      } catch (err) {
        console.error("Screenshot capture error:", err);
      }
    }
    setTimeout(capture, 8000); // Wait 8 seconds initially for full load and simulation processing
  });

  explorerWindow.on('closed', () => {
    explorerWindow = null;
    // Quit application if explorer is closed and overlay is hidden
    if (!overlayWindow || !overlayWindow.isVisible()) {
      app.quit();
    }
  });
}

function createOverlayWindow() {
  overlayWindow = new BrowserWindow({
    width: 360,
    height: 480,
    frame: false,
    transparent: true,
    alwaysOnTop: true,
    show: false,
    resizable: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  // Load index.html with mode=overlay query parameter
  explorerWindow.webContents.session.webRequest.onHeadersReceived((details, callback) => {
    callback({ responseHeaders: Object.assign({ 'Access-Control-Allow-Origin': ['*'] }, details.responseHeaders) });
  });
  
  overlayWindow.loadFile(path.join(__dirname, 'public', 'index.html'), { query: { mode: 'overlay' } });

  // Make it float above full-screen apps on macOS / Windows
  overlayWindow.setAlwaysOnTop(true, 'screen-saver');

  overlayWindow.on('closed', () => {
    overlayWindow = null;
  });
}

// ----------------------------------------------------
// REAL-TIME EVENT STREAM WATCHER
// ----------------------------------------------------
let watchInterval = null;

function startWatcher() {
  if (watchInterval) clearInterval(watchInterval);
  
  // Seed initial events from the last 20 seconds so we don't spam old ones
  const startupTime = new Date();
  
  watchInterval = setInterval(async () => {
    // Only query if windows are open and active
    const hasActiveWindows = (explorerWindow && !explorerWindow.isDestroyed() && explorerWindow.isVisible()) || 
                             (overlayWindow && !overlayWindow.isDestroyed() && overlayWindow.isVisible());
    if (!hasActiveWindows || !isWindows) return;

    try {
      // Build filter logs list
      const queryLogs = [...accessibleLogs];
      const logNamesString = queryLogs.map(l => `'${l}'`).join(',');
      
      // Query events created in the last 6 seconds (covers overlap)
      const watchQuery = `try { Get-WinEvent -FilterHashTable @{LogName=@(${logNamesString}); StartTime=(Get-Date).AddSeconds(-6)} -ErrorAction Stop | Select-Object Id, TimeCreated, ProviderName, LevelDisplayName, Message | ConvertTo-Json } catch { '[]' }`;
      const output = await runPowerShell(watchQuery);
      const events = parsePowerShellJson(output);
      
      const newEvents = [];
      events.forEach(ev => {
        // Create unique key
        const uniqueKey = `${ev.Id}-${ev.Source}-${ev.TimeCreated}-${ev.Message.slice(0, 60)}`;
        if (!seenEventKeys.has(uniqueKey)) {
          seenEventKeys.add(uniqueKey);
          newEvents.push(ev);
          
          // Prevent memory leak
          if (seenEventKeys.size > 2000) {
            const firstKey = seenEventKeys.values().next().value;
            seenEventKeys.delete(firstKey);
          }
        }
      });

      if (newEvents.length > 0) {
        // Send events chronologically (oldest to newest) to let them stream in sequence
        newEvents.reverse();
        
        if (explorerWindow && !explorerWindow.isDestroyed() && explorerWindow.isVisible()) {
          explorerWindow.webContents.send('live-events', newEvents);
        }
        if (overlayWindow && !overlayWindow.isDestroyed() && overlayWindow.isVisible()) {
          overlayWindow.webContents.send('live-events', newEvents);
        }
      }
    } catch (err) {
      // Quietly log PowerShell polling errors
      console.warn("Polling error:", err.message);
    }
  }, 2500);
}

// ----------------------------------------------------
// IPC HANDLERS
// ----------------------------------------------------
function registerIpcHandlers() {
  
  // Handle log queries (both Explorer and Overlay initial loads)
  ipcMain.handle('query-logs', async (event, { logName, limit, useSimulation }) => {
    if (useSimulation || !isWindows) {
      // Mock logs generator inside Node for non-Windows and Sim mode
      return {
        source: useSimulation ? 'Simulation Mode' : 'Mock Mode (Non-Windows)',
        events: generateMocks(logName, limit)
      };
    }

    try {
      let shellQuery = '';
      if (logName === 'Network') {
        shellQuery = `try { Get-WinEvent -FilterHashTable @{LogName='Microsoft-Windows-WLAN-AutoConfig/Operational'; ID=10000,10001,10002} -MaxEvents ${limit} -ErrorAction Stop | Select-Object Id, TimeCreated, ProviderName, LevelDisplayName, Message | ConvertTo-Json } catch { '[]' }`;
      } else if (logName === 'Timeline') {
        const queryLogs = [...accessibleLogs];
        const logNamesString = queryLogs.map(l => `'${l}'`).join(',');
        shellQuery = `try { Get-WinEvent -FilterHashTable @{LogName=@(${logNamesString})} -MaxEvents ${limit} -ErrorAction Stop | Select-Object Id, TimeCreated, ProviderName, LevelDisplayName, Message | ConvertTo-Json } catch { '[]' }`;
      } else {
        // Guard access
        if (logName === 'Security' && !hasSecurityAccess) {
          throw new Error("Access Denied to Security Log");
        }
        shellQuery = `try { Get-WinEvent -LogName '${logName}' -MaxEvents ${limit} -ErrorAction Stop | Select-Object Id, TimeCreated, ProviderName, LevelDisplayName, Message | ConvertTo-Json } catch { '[]' }`;
      }

      const output = await runPowerShell(shellQuery);
      const parsed = parsePowerShellJson(output);
      
      // Seed seen keys with initially queried items so they aren't double-posted by live stream
      parsed.forEach(ev => {
        const uniqueKey = `${ev.Id}-${ev.Source}-${ev.TimeCreated}-${ev.Message.slice(0, 60)}`;
        seenEventKeys.add(uniqueKey);
      });

      return {
        source: 'Live Windows Event Logs',
        events: parsed
      };
    } catch (err) {
      console.warn(`Query failed for ${logName}:`, err.message);
      return {
        source: `Failed to query: ${err.message.includes('UnauthorizedAccessException') ? 'Access Denied (Run as Admin)' : 'Not Found'}`,
        events: [],
        error: err.message
      };
    }
  });

  // Secure Local Log Exporting IPC Handler
  ipcMain.handle('export-logs', async (event, { eventsText }) => {
    try {
      const { filePath } = await dialog.showSaveDialog(explorerWindow || overlayWindow, {
        title: 'Export BetterEV Diagnostic Report',
        defaultPath: path.join(app.getPath('documents'), 'BetterEV_Diagnostic_Report.txt'),
        filters: [
          { name: 'Text Files (*.txt)', extensions: ['txt'] },
          { name: 'All Files', extensions: ['*'] }
        ]
      });

      if (filePath) {
        fs.writeFileSync(filePath, eventsText, 'utf-8');
        return { success: true, filePath };
      }
      return { success: false, cancelled: true };
    } catch (err) {
      console.error("Failed to export logs:", err);
      return { success: false, error: err.message };
    }
  });

  // Switch to Overlay Mode (Explorer -> Overlay)
  ipcMain.on('switch-to-overlay', () => {
    if (explorerWindow) explorerWindow.hide();
    if (!overlayWindow) {
      createOverlayWindow();
    }
    overlayWindow.show();
    overlayWindow.focus();
  });

  // Switch to Explorer Mode (Overlay -> Explorer)
  ipcMain.on('switch-to-explorer', () => {
    if (overlayWindow) overlayWindow.hide();
    if (!explorerWindow) {
      createExplorerWindow();
    }
    explorerWindow.show();
    explorerWindow.focus();
  });

  ipcMain.on('log-error', (event, errorStack) => {
    console.error("RENDERER_ERROR_STACK:\n", errorStack);
  });

  ipcMain.on('log-info', (event, msg) => {
    console.log("RENDERER_LOG:", msg);
  });

  // Transparency Adjuster for Overlay
  ipcMain.on('set-opacity', (event, opacityValue) => {
    if (overlayWindow) {
      overlayWindow.setOpacity(parseFloat(opacityValue));
    }
  });

  // Collapse Overlay (Height adjustment)
  ipcMain.on('set-window-height', (event, height) => {
    if (overlayWindow) {
      const bounds = overlayWindow.getBounds();
      overlayWindow.setBounds({
        x: bounds.x,
        y: bounds.y, // Maintain upper coordinates
        width: bounds.width,
        height: parseInt(height)
      });
    }
  });

  // Check which logs are allowed on this system
  ipcMain.handle('get-system-info', () => {
    return {
      accessibleLogs,
      hasSecurityAccess,
      isWindows
    };
  });
}

// ----------------------------------------------------
// APPLICATION LIFECYCLE
// ----------------------------------------------------
app.on('ready', async () => {
  await checkEventLogAccess();
  registerIpcHandlers();
  createExplorerWindow();
  createOverlayWindow(); // instantiated in background
  startWatcher();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

// Mock generator for offline / fallback query modes
function generateMocks(logName, count = 30) {
  const now = new Date();
  const mockTemplates = {
    Security: [
      { id: 4625, source: "Security-Auditing", severity: "Audit Failure", msg: "An account failed to log on. Account Name: Admin. Reason: Bad Password." },
      { id: 4624, source: "Security-Auditing", severity: "Audit Success", msg: "An account was successfully logged on. Account Name: santh." },
      { id: 1102, source: "Eventlog", severity: "Information", msg: "The audit log was cleared." }
    ],
    System: [
      { id: 41, source: "Kernel-Power", severity: "Critical", msg: "The system has rebooted without cleanly shutting down first." },
      { id: 1074, source: "User32", severity: "Information", msg: "Shutdown initiated by user santh. Reason: Update." },
      { id: 10016, source: "DistributedCOM", severity: "Warning", msg: "The application-specific permission settings do not grant Local Activation." }
    ],
    Application: [
      { id: 1000, source: "Application Error", severity: "Error", msg: "Faulting application name: chrome.exe, Exception code: 0xc0000005." },
      { id: 1002, source: "Application Hang", severity: "Error", msg: "The program excel.exe stopped interacting with Windows." }
    ],
    Network: [
      { id: 10000, source: "WLAN-AutoConfig", severity: "Information", msg: "WLAN AutoConfig successfully connected to SSID: Home_WiFi_5G" },
      { id: 10002, source: "WLAN-AutoConfig", severity: "Warning", msg: "WLAN connection failed to SSID: Neighbor_WiFi_Ext" }
    ]
  };

  let list = [];
  if (logName === 'Timeline') {
    list = [...mockTemplates.Security, ...mockTemplates.System, ...mockTemplates.Application, ...mockTemplates.Network];
  } else {
    list = mockTemplates[logName] || mockTemplates.Application;
  }

  const result = [];
  for (let i = 0; i < count; i++) {
    const t = list[i % list.length];
    const offset = i * 15 * 60 * 1000;
    result.push({
      Id: t.id,
      TimeCreated: `/Date(${now.getTime() - offset})/`,
      Source: t.source,
      Severity: t.severity,
      Message: t.msg
    });
  }
  return result;
}
