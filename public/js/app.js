// BetterEV Renderer Application Controller v1.1.0
// Elevates BetterEV to an Event Intelligence Engine prioritizing human explanations, root-cause analyses, sequence detection, and health dashboards.

// Mock electronAPI if running in a standard web browser for testing
if (!window.electronAPI) {
  window.electronAPI = {
    send: (channel, data) => console.log(`[Browser Mock IPC Send] ${channel}:`, data),
    on: (channel, func) => {
      console.log(`[Browser Mock IPC On] Subscribed to ${channel}`);
      // Simulate live events occasionally in browser testing to demonstrate sequences
      if (channel === 'live-events') {
        const interval = setInterval(() => {
          // Send a sequence: WLAN drop (10002) followed by DCOM warning (10016) within 5 seconds
          const now = Date.now();
          func([
            {
              Id: 10002,
              TimeCreated: `/Date(${now - 5000})/`,
              ProviderName: "Microsoft-Windows-WLAN-AutoConfig",
              LevelDisplayName: "Warning",
              Message: "WLAN connection failed to SSID: Home_WiFi_Guest"
            },
            {
              Id: 10016,
              TimeCreated: `/Date(${now})/`,
              ProviderName: "Microsoft-Windows-DistributedCOM",
              LevelDisplayName: "Warning",
              Message: "The application-specific permission settings do not grant Local Activation."
            }
          ]);
        }, 15000);
        return () => clearInterval(interval);
      }
      return () => {};
    },
    invoke: async (channel, data) => {
      console.log(`[Browser Mock IPC Invoke] ${channel}:`, data);
      if (channel === 'get-system-info') {
        return { accessibleLogs: ['Application', 'System'], hasSecurityAccess: false, isWindows: false };
      }
      if (channel === 'query-logs') {
        return {
          source: 'Browser Mock Mode',
          events: generateBrowserMocks(data.logName, data.limit || 50)
        };
      }
    }
  };

  function generateBrowserMocks(logName, count) {
    const now = new Date();
    const mockTemplates = {
      Security: [
        { Id: 4625, ProviderName: "Microsoft-Windows-Security-Auditing", LevelDisplayName: "Audit Failure", Message: "An account failed to log on. Account Name: Admin. Reason: Bad Password." },
        { Id: 4624, ProviderName: "Microsoft-Windows-Security-Auditing", LevelDisplayName: "Audit Success", Message: "An account was successfully logged on. Account Name: santh." },
        { Id: 1102, ProviderName: "Microsoft-Windows-Eventlog", LevelDisplayName: "Information", Message: "The audit log was cleared." }
      ],
      System: [
        { Id: 41, ProviderName: "Microsoft-Windows-Kernel-Power", LevelDisplayName: "Critical", Message: "The system has rebooted without cleanly shutting down first." },
        { Id: 1074, ProviderName: "Microsoft-Windows-User32", LevelDisplayName: "Information", Message: "Shutdown initiated by user santh. Reason: Update." },
        { Id: 10016, ProviderName: "Microsoft-Windows-DistributedCOM", LevelDisplayName: "Warning", Message: "The application-specific permission settings do not grant Local Activation." }
      ],
      Application: [
        { Id: 1000, ProviderName: "Application Error", LevelDisplayName: "Error", Message: "Faulting application name: chrome.exe, Exception code: 0xc0000005." },
        { Id: 1002, ProviderName: "Application Hang", LevelDisplayName: "Error", Message: "The program excel.exe stopped interacting with Windows." }
      ],
      Network: [
        { Id: 10000, ProviderName: "Microsoft-Windows-WLAN-AutoConfig", LevelDisplayName: "Information", Message: "WLAN AutoConfig successfully connected to SSID: Home_WiFi_5G" },
        { Id: 10002, ProviderName: "Microsoft-Windows-WLAN-AutoConfig", LevelDisplayName: "Warning", Message: "WLAN connection failed to SSID: Neighbor_WiFi_Ext" }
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
      
      // Seed some chronological sequence clusters (events separated by 1 minute)
      let offset = i * 20 * 60 * 1000;
      if (i > 0 && i % 4 === 0) {
        // App frozen followed by App crash 2 minutes later
        offset = (i - 1) * 20 * 60 * 1000 + 60 * 1000; 
      } else if (i > 0 && i % 7 === 0) {
        // Warning followed by shutdown 1 minute later
        offset = (i - 1) * 20 * 60 * 1000 + 45 * 1000;
      }

      result.push({
        Id: t.Id,
        TimeCreated: `/Date(${now.getTime() - offset})/`,
        ProviderName: t.ProviderName,
        LevelDisplayName: t.LevelDisplayName,
        Message: t.Message
      });
    }
    
    // Sort descending by time
    result.sort((a, b) => {
      const tA = parseInt(a.TimeCreated.match(/\d+/)[0]);
      const tB = parseInt(b.TimeCreated.match(/\d+/)[0]);
      return tB - tA;
    });

    return result;
  }
}

document.addEventListener('DOMContentLoaded', async () => {
  // Detect layout mode from URL query parameters
  const urlParams = new URLSearchParams(window.location.search);
  const isOverlayMode = urlParams.get('mode') === 'overlay';

  // Load preferences from LocalStorage
  let isBeginnerMode = localStorage.getItem('isBeginnerMode') !== 'false'; // default true
  
  // Enforce Real Windows Logs out-of-the-box by defaulting useSimulationMode to false
  localStorage.setItem('useSimulationMode', 'false'); // Force real logs for this active run!
  let useSimulationMode = false;
  let activeTheme = localStorage.getItem('activeTheme') || 'cyberpunk'; // default cyberpunk

  // State caches
  let loadedEvents = [];     // Raw translated individual events
  let timelineItems = [];    // Filtered / grouped items list (can be single events or sequence cards)
  let selectedItemId = null; // Unique ID of the currently selected element (uniqueId)
  let activeLogName = 'Application'; // default start log
  
  // Active filters
  let activeSeverityFilter = 'all';
  let activeCategoryFilter = 'all';
  let activeRiskFilter = 'all';
  let searchQuery = '';
  let accessibleLogs = ['Application', 'System'];
  let hasSecurityAccess = false;

  // Pagination parameters
  let currentPage = 1;
  let pageSize = 25;

  // Set initial theme classes on body
  document.body.className = `${isOverlayMode ? 'mode-overlay' : 'mode-explorer'} theme-${activeTheme}`;

  // ----------------------------------------------------
  // COMMON HELPER FUNCTIONS
  // ----------------------------------------------------
  function formatWindowsTime(winTimeStr) {
    if (!winTimeStr) return '-';
    let dateObj;
    if (winTimeStr.includes('Date')) {
      const ms = parseInt(winTimeStr.match(/\d+/)[0]);
      dateObj = new Date(ms);
    } else {
      dateObj = new Date(winTimeStr);
    }
    
    if (isNaN(dateObj.getTime())) return winTimeStr;
    
    const dateStr = dateObj.toLocaleDateString([], { month: 'short', day: '2-digit' });
    const timeStr = dateObj.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    return `${dateStr} @ ${timeStr}`;
  }

  function getRiskLevel(score) {
    if (score >= 90) return 'Critical';
    if (score >= 70) return 'High';
    if (score >= 40) return 'Medium';
    return 'Low';
  }

  // ----------------------------------------------------
  // A. INITIALIZE NATIVE OVERLAY WINDOW
  // ----------------------------------------------------
  if (isOverlayMode) {
    document.getElementById('explorer-layout').style.display = 'none';
    document.getElementById('overlay-layout').style.display = 'flex';

    const overlayFeed = document.getElementById('overlay-feed');
    const opacitySlider = document.getElementById('overlay-opacity-slider');
    const collapseBtn = document.getElementById('btn-overlay-collapse');
    const maximizeBtn = document.getElementById('btn-overlay-maximize');

    let isCollapsed = false;

    // Apply saved opacity slider default
    const savedOpacity = localStorage.getItem('overlayOpacity') || '85';
    opacitySlider.value = savedOpacity;
    window.electronAPI.send('set-opacity', parseFloat(savedOpacity) / 100);

    // Opacity slide listener
    opacitySlider.addEventListener('input', (e) => {
      const val = e.target.value;
      localStorage.setItem('overlayOpacity', val);
      window.electronAPI.send('set-opacity', parseFloat(val) / 100);
    });

    // Collapse toggle listener
    collapseBtn.addEventListener('click', () => {
      isCollapsed = !isCollapsed;
      if (isCollapsed) {
        window.electronAPI.send('set-window-height', 38);
        document.querySelector('.overlay-body').style.display = 'none';
        collapseBtn.innerHTML = `<svg viewBox="0 0 24 24"><path d="M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z"/></svg>`; // Plus icon
      } else {
        window.electronAPI.send('set-window-height', 480);
        document.querySelector('.overlay-body').style.display = 'flex';
        collapseBtn.innerHTML = `<svg viewBox="0 0 24 24"><path d="M19 13H5v-2h14v2z"/></svg>`; // Minus icon
      }
    });

    // Return to Explorer window
    maximizeBtn.addEventListener('click', () => {
      window.electronAPI.send('switch-to-explorer');
    });

    // Query initial overlay alert feed (displays high priority events)
    async function loadOverlayFeed() {
      overlayFeed.innerHTML = '<div class="loading-placeholder">Scanning Windows activity stream...</div>';
      try {
        const response = await window.electronAPI.invoke('query-logs', { 
          logName: 'Timeline', 
          limit: 35, 
          useSimulation: useSimulationMode 
        });

        const importantEvents = (response.events || [])
          .map(ev => window.translateEvent(ev))
          .filter(translated => translated.severity === 'Error' || translated.severity === 'Critical' || translated.severity === 'Warning');

        renderOverlayEvents(importantEvents);
      } catch (err) {
        overlayFeed.innerHTML = `<div class="loading-placeholder error">Could not monitor logs: ${err.message}</div>`;
      }
    }

    function renderOverlayEvents(events) {
      if (events.length === 0) {
        overlayFeed.innerHTML = '<div class="loading-placeholder">System is currently stable. No warnings detected.</div>';
        return;
      }

      overlayFeed.innerHTML = '';
      events.forEach(ev => {
        const item = document.createElement('div');
        item.className = 'overlay-item';
        
        const severityClass = ev.severity.toLowerCase();
        const displayTitle = isBeginnerMode ? ev.beginnerTitle : ev.title;
        
        item.innerHTML = `
          <div class="overlay-item-summary">
            <div class="overlay-item-left">
              <span class="overlay-status-dot ${severityClass === 'warning' ? 'warning' : 'critical'}"></span>
              <span class="overlay-item-title">${displayTitle}</span>
            </div>
            <span class="overlay-item-time">${formatWindowsTime(ev.timestamp).split(' @ ')[1] || formatWindowsTime(ev.timestamp)}</span>
          </div>
          <div class="overlay-item-details">
            <div class="overlay-details-block">
              <h5>What happened?</h5>
              <p>${isBeginnerMode ? ev.beginnerMeaning : ev.meaning}</p>
            </div>
            <div class="overlay-details-block overlay-action-callout">
              <h5>What should I do?</h5>
              <p>${ev.action}</p>
            </div>
          </div>
        `;

        item.addEventListener('click', () => {
          const wasExpanded = item.classList.contains('expanded');
          document.querySelectorAll('.overlay-item').forEach(el => el.classList.remove('expanded'));
          if (!wasExpanded) {
            item.classList.add('expanded');
          }
        });

        overlayFeed.appendChild(item);
      });
    }

    // Live monitoring pushes in Overlay
    window.electronAPI.on('live-events', (newEvents) => {
      const newImportant = newEvents
        .map(ev => window.translateEvent(ev))
        .filter(t => t.severity === 'Error' || t.severity === 'Critical' || t.severity === 'Warning');
      
      if (newImportant.length === 0) return;

      newImportant.forEach(ev => {
        const item = document.createElement('div');
        item.className = 'overlay-item live-flash-active';
        const severityClass = ev.severity.toLowerCase();
        const displayTitle = isBeginnerMode ? ev.beginnerTitle : ev.title;

        item.innerHTML = `
          <div class="overlay-item-summary">
            <div class="overlay-item-left">
              <span class="overlay-status-dot ${severityClass === 'warning' ? 'warning' : 'critical'}"></span>
              <span class="overlay-item-title">${displayTitle}</span>
            </div>
            <span class="overlay-item-time">${formatWindowsTime(ev.timestamp).split(' @ ')[1] || formatWindowsTime(ev.timestamp)}</span>
          </div>
          <div class="overlay-item-details">
            <div class="overlay-details-block">
              <h5>What happened?</h5>
              <p>${isBeginnerMode ? ev.beginnerMeaning : ev.meaning}</p>
            </div>
            <div class="overlay-details-block overlay-action-callout">
              <h5>What should I do?</h5>
              <p>${ev.action}</p>
            </div>
          </div>
        `;

        item.addEventListener('click', () => {
          const wasExpanded = item.classList.contains('expanded');
          document.querySelectorAll('.overlay-item').forEach(el => el.classList.remove('expanded'));
          if (!wasExpanded) {
            item.classList.add('expanded');
          }
        });

        if (overlayFeed.querySelector('.loading-placeholder')) {
          overlayFeed.innerHTML = '';
        }
        overlayFeed.insertBefore(item, overlayFeed.firstChild);

        if (overlayFeed.children.length > 30) {
          overlayFeed.removeChild(overlayFeed.lastChild);
        }

        setTimeout(() => item.classList.remove('live-flash-active'), 1200);
      });
    });

    // Load initial feed
    loadOverlayFeed();
  }

  // ----------------------------------------------------
  // B. INITIALIZE UTILITY EXPLORER WINDOW
  // ----------------------------------------------------
  if (!isOverlayMode) {
    document.getElementById('explorer-layout').style.display = 'flex';
    document.getElementById('overlay-layout').style.display = 'none';

    // Retrieve system details and privileges
    try {
      const sysInfo = await window.electronAPI.invoke('get-system-info');
      accessibleLogs = sysInfo.accessibleLogs || ['Application', 'System'];
      hasSecurityAccess = sysInfo.hasSecurityAccess || false;
      
      const lockIndicator = document.getElementById('security-lock');
      if (hasSecurityAccess) {
        lockIndicator.style.display = 'none';
      } else {
        lockIndicator.style.display = 'inline-block';
      }
    } catch (e) {
      console.warn("Failed fetching log access parameters. Defaulting to mock checks.");
    }

    // Sidebar navigation click routing
    const navItems = document.querySelectorAll('.nav-item');
    
    // Helper to visually sync top filter chips with navigation choices
    const updateActiveChips = (severity, category, risk) => {
      const filterChips = document.querySelectorAll('.filter-chip');
      filterChips.forEach(chip => {
        chip.classList.toggle('active', chip.dataset.severity === severity);
      });
      const categoryChips = document.querySelectorAll('.category-chip');
      categoryChips.forEach(chip => {
        chip.classList.toggle('active', chip.dataset.category === category);
      });
      const riskChips = document.querySelectorAll('.risk-chip');
      riskChips.forEach(chip => {
        chip.classList.toggle('active', chip.dataset.risk === risk);
      });
    };

    navItems.forEach(item => {
      item.addEventListener('click', (e) => {
        e.preventDefault();
        
        const targetLog = item.dataset.log;
        if (!targetLog) return;

        navItems.forEach(nav => nav.classList.remove('active'));
        item.classList.add('active');

        if (targetLog === 'Settings') {
          document.getElementById('sub-view-explorer').style.display = 'none';
          document.getElementById('sub-view-settings').style.display = 'flex';
          document.getElementById('explorer-log-title').textContent = 'Utility Settings';
        } else {
          document.getElementById('sub-view-settings').style.display = 'none';
          document.getElementById('sub-view-explorer').style.display = 'flex';
          
          currentPage = 1;
          selectedItemId = null;
          
          if (targetLog === 'Updates') {
            document.getElementById('explorer-log-title').textContent = 'Updates & Patches';
            activeLogName = 'Timeline';
            activeCategoryFilter = 'Updates';
            activeSeverityFilter = 'all';
            activeRiskFilter = 'all';
            updateActiveChips('all', 'Updates', 'all');
          } else if (targetLog === 'Hardware') {
            document.getElementById('explorer-log-title').textContent = 'Hardware & Devices';
            activeLogName = 'Timeline';
            activeCategoryFilter = 'Hardware';
            activeSeverityFilter = 'all';
            activeRiskFilter = 'all';
            updateActiveChips('all', 'Hardware', 'all');
          } else if (targetLog === 'Healthy') {
            document.getElementById('explorer-log-title').textContent = 'Healthy Operations Feed';
            activeLogName = 'Healthy';
            activeCategoryFilter = 'all';
            activeSeverityFilter = 'Information';
            activeRiskFilter = 'Low';
            updateActiveChips('Information', 'all', 'Low');
          } else {
            document.getElementById('explorer-log-title').textContent = `${targetLog} Events`;
            activeLogName = targetLog;
            activeCategoryFilter = 'all';
            activeSeverityFilter = 'all';
            activeRiskFilter = 'all';
            updateActiveChips('all', 'all', 'all');
          }
          
          fetchEvents();
        }
      });
    });

    // Pin/Overlay mode click
    document.getElementById('btn-overlay-mode').addEventListener('click', () => {
      window.electronAPI.send('switch-to-overlay');
    });

    // Beginner mode toggle listener
    const beginnerToggle = document.getElementById('beginner-mode-toggle');
    beginnerToggle.checked = isBeginnerMode;
    beginnerToggle.addEventListener('change', (e) => {
      isBeginnerMode = e.target.checked;
      localStorage.setItem('isBeginnerMode', isBeginnerMode);
      
      // Update UI cards and layout immediately
      renderEventsList();
    });

    // Global Search debouncer
    let searchTimeout;
    const searchInput = document.getElementById('global-search');
    searchInput.addEventListener('input', (e) => {
      clearTimeout(searchTimeout);
      searchTimeout = setTimeout(() => {
        searchQuery = e.target.value.toLowerCase();
        currentPage = 1;
        renderEventsList();
      }, 200);
    });

    // Severity filters (Error, Warning, Info)
    const filterChips = document.querySelectorAll('.filter-chip');
    filterChips.forEach(chip => {
      chip.addEventListener('click', () => {
        filterChips.forEach(c => c.classList.remove('active'));
        chip.classList.add('active');
        activeSeverityFilter = chip.dataset.severity;
        currentPage = 1;
        renderEventsList();
      });
    });

    // Source dropdown selector
    const sourceSelector = document.getElementById('filter-source');
    sourceSelector.addEventListener('change', () => {
      currentPage = 1;
      renderEventsList();
    });

    // Category chips selection
    const categoryChips = document.querySelectorAll('.category-chip');
    categoryChips.forEach(chip => {
      chip.addEventListener('click', () => {
        categoryChips.forEach(c => c.classList.remove('active'));
        chip.classList.add('active');
        activeCategoryFilter = chip.dataset.category;
        currentPage = 1;
        renderEventsList();
      });
    });

    // Risk chips selection
    const riskChips = document.querySelectorAll('.risk-chip');
    riskChips.forEach(chip => {
      chip.addEventListener('click', () => {
        riskChips.forEach(c => c.classList.remove('active'));
        chip.classList.add('active');
        activeRiskFilter = chip.dataset.risk;
        currentPage = 1;
        renderEventsList();
      });
    });

    // --- LOCAL LOG EXPORT PERMISSION DIALOG ROUTING ---
    const exportModal = document.getElementById('export-confirm-modal');
    const btnExportLogs = document.getElementById('btn-export-logs');
    const btnExportCancel = document.getElementById('btn-export-cancel');
    const btnExportConfirm = document.getElementById('btn-export-confirm');

    if (btnExportLogs) {
      btnExportLogs.addEventListener('click', () => {
        if (loadedEvents.length === 0) {
          alert("No events are currently loaded to export.");
          return;
        }
        exportModal.style.display = 'flex';
      });
    }

    if (btnExportCancel) {
      btnExportCancel.addEventListener('click', () => {
        exportModal.style.display = 'none';
      });
    }

    if (btnExportConfirm) {
      btnExportConfirm.addEventListener('click', async () => {
        exportModal.style.display = 'none';
        
        // Check which radio scope is checked
        const scope = document.querySelector('input[name="export-scope"]:checked').value;
        let exportTargets = [];
        
        if (scope === 'selected') {
          // Find currently selected item
          if (!selectedItemId) {
            alert("No event card is currently selected.");
            return;
          }
          const item = timelineItems.find(t => t.uniqueId === selectedItemId);
          if (item) {
            exportTargets = [item];
          }
        } else if (scope === 'filtered') {
          exportTargets = getFilteredTimelineItems();
        } else {
          exportTargets = timelineItems;
        }

        if (exportTargets.length === 0) {
          alert("No events found in the selected scope.");
          return;
        }

        // Compile logs report
        const reportText = compileLogsReport(exportTargets);
        
        try {
          const result = await window.electronAPI.invoke('export-logs', { eventsText: reportText });
          if (result.success) {
            alert(`Report successfully exported to:\n${result.filePath}`);
          } else if (!result.cancelled) {
            alert(`Export failed: ${result.error}`);
          }
        } catch (err) {
          alert(`Export failed error: ${err.message}`);
        }
      });
    }

    function compileLogsReport(items) {
      let report = `====================================================\n`;
      report += `       BETTEREV DIAGNOSTIC SYSTEM LOG REPORT        \n`;
      report += `   Report Compiled: ${new Date().toLocaleString()}   \n`;
      report += `   Active Log Channel: ${activeLogName}              \n`;
      report += `   Privacy State: 100% Offline & Private (Local Shield) \n`;
      report += `====================================================\n\n`;

      items.forEach((item, idx) => {
        if (item.isSequence) {
          report += `[SEQUENCE DETECTED #${idx + 1}] — ${item.title.toUpperCase()}\n`;
          report += `Time Span:        ~${item.timeSpanMinutes} minutes\n`;
          report += `Explanation:      ${item.combinedExplanation}\n`;
          report += `Likely Causes:\n`;
          item.combinedCausesHTML.replace(/<li>/g, '  • ').replace(/<\/li>/g, '\n').split('\n').forEach(line => {
            if (line.trim()) report += `${line}\n`;
          });
          report += `What You Can Do:\n`;
          item.combinedActionsHTML.replace(/<li>/g, '  • ').replace(/<\/li>/g, '\n').split('\n').forEach(line => {
            if (line.trim()) report += `${line}\n`;
          });
          report += `Cascaded Event Timeline:\n`;
          item.events.forEach((child, cIdx) => {
            report += `  ${cIdx + 1}. Event ID ${child.id} [${child.severity}] @ ${formatWindowsTime(child.timestamp)} - ${child.source.replace(/Microsoft-Windows-/i, '')}\n`;
          });
        } else {
          const displayTitle = isBeginnerMode ? item.beginnerTitle : item.title;
          const displayExplanation = isBeginnerMode ? item.beginnerMeaning : item.meaning;
          
          report += `[EVENT #${idx + 1}] — ${displayTitle.toUpperCase()}\n`;
          report += `Event ID:         ${item.id}\n`;
          report += `Source Provider:  ${item.source}\n`;
          report += `Logged Time:      ${formatWindowsTime(item.timestamp)}\n`;
          report += `Severity Level:   ${item.severity}\n`;
          report += `Risk Rating:      ${getRiskLevel(item.riskScore).toUpperCase()} (${item.riskScore}/100)\n`;
          report += `Can Ignore:       ${item.canIgnore} (Reason: ${item.ignoreReason})\n`;
          report += `Confidence Score: ${item.confidenceScore}%\n`;
          report += `Explanation:      ${displayExplanation}\n`;
          report += `Likely Causes:\n`;
          (item.causes || []).forEach(c => {
            report += `  • ${c}\n`;
          });
          report += `What You Should Do:\n`;
          item.action.split('. ').forEach(a => {
            if (a.trim()) {
              report += `  • ${a.trim().replace(/\.$/, '')}\n`;
            }
          });
        }
        report += `----------------------------------------------------\n\n`;
      });

      return report;
    }

    // --- EXPLORER CORE LOG RETRIEVAL ---
    async function fetchEvents() {
      const listScroller = document.getElementById('timeline-index-list');
      const countLabel = document.getElementById('events-count-label');
      
      listScroller.innerHTML = '<div class="loading-placeholder">Querying Windows log subsystem...</div>';
      countLabel.textContent = 'Scanning logs...';
      
      try {
        // Redirect 'Healthy' virtual log queries to Timeline (which searches all logs)
        const queryLogName = (activeLogName === 'Healthy') ? 'Timeline' : activeLogName;
        const result = await window.electronAPI.invoke('query-logs', {
          logName: queryLogName,
          limit: 150, // Grab substantial logs to detect real event chains
          useSimulation: useSimulationMode
        });

        if (result.error && result.events.length === 0) {
          listScroller.innerHTML = `
            <div class="loading-placeholder error">
              <span class="err-title">Access Blocked</span>
              <p>${result.error.includes('Access Denied') ? 'Administrative privileges are required to open the Security log.' : result.error}</p>
              <button class="btn btn-secondary btn-tiny" id="btn-admin-retry">Switch to Simulation Mode</button>
            </div>
          `;
          countLabel.textContent = 'Unauthorized';
          
          document.getElementById('btn-admin-retry')?.addEventListener('click', () => {
            document.getElementById('setting-simulation-mode').checked = true;
            document.getElementById('setting-simulation-mode').dispatchEvent(new Event('change'));
            document.getElementById('nav-app').click();
          });
          return;
        }

        // 1. Translate and assign a guaranteed 100% unique select key (uniqueId) to each log event
        loadedEvents = (result.events || []).map((ev, index) => {
          const translated = window.translateEvent(ev);
          const timeMs = translated.timestamp.includes('Date') 
            ? parseInt(translated.timestamp.match(/\d+/)[0]) 
            : new Date(translated.timestamp).getTime();
          translated.uniqueId = `ev-${activeLogName}-${translated.id}-${timeMs}-${index}-${Math.floor(Math.random() * 1000)}`;
          return translated;
        });
        
        // 2. Populate sources dropdown list
        populateSourceDropdown();

        // 3. Scan relationships and group cascading sequences
        processTimelineItems();

        // 4. Render Health summary dashboard compiled from actual retrieved logs
        renderHealthDashboard();

        // 5. Render double-pane explorer feed
        renderEventsList();
      } catch (err) {
        listScroller.innerHTML = `<div class="loading-placeholder error">Query failed: ${err.message}</div>`;
        countLabel.textContent = 'Error';
      }
    }

    function populateSourceDropdown() {
      const sources = new Set(loadedEvents.map(e => e.source));
      sourceSelector.innerHTML = '<option value="all">All Sources</option>';
      sources.forEach(src => {
        const opt = document.createElement('option');
        opt.value = src;
        opt.textContent = src.replace(/Microsoft-Windows-/i, '');
        sourceSelector.appendChild(opt);
      });
    }

    // --- EVENT RELATIONSHIPS CORRELATION ENGINE ---
    function processTimelineItems() {
      // Sort chronologically (oldest first) to scan chronological sequence dependencies
      const sorted = [...loadedEvents].sort((a, b) => {
        const timeA = a.timestamp.includes('Date') ? parseInt(a.timestamp.match(/\d+/)[0]) : new Date(a.timestamp).getTime();
        const timeB = b.timestamp.includes('Date') ? parseInt(b.timestamp.match(/\d+/)[0]) : new Date(b.timestamp).getTime();
        return timeA - timeB;
      });

      const sequences = [];
      const groupedKeys = new Set();
      
      function getEventKey(ev) {
        return `${ev.id}-${ev.timestamp}-${ev.source}`;
      }

      for (let i = 0; i < sorted.length; i++) {
        const ev1 = sorted[i];
        const key1 = getEventKey(ev1);
        if (groupedKeys.has(key1)) continue;

        const time1 = ev1.timestamp.includes('Date') ? parseInt(ev1.timestamp.match(/\d+/)[0]) : new Date(ev1.timestamp).getTime();

        // Check ahead for consecutive events occurring within a 3-minute window (180,000 ms)
        const cluster = [ev1];
        for (let j = i + 1; j < sorted.length; j++) {
          const ev2 = sorted[j];
          const key2 = getEventKey(ev2);
          if (groupedKeys.has(key2)) continue;

          const time2 = ev2.timestamp.includes('Date') ? parseInt(ev2.timestamp.match(/\d+/)[0]) : new Date(ev2.timestamp).getTime();
          
          const prevTime = cluster[cluster.length - 1].timestamp.includes('Date') 
            ? parseInt(cluster[cluster.length - 1].timestamp.match(/\d+/)[0]) 
            : new Date(cluster[cluster.length - 1].timestamp).getTime();
          
          if (time2 - prevTime <= 180000) {
            cluster.push(ev2);
          } else {
            break; 
          }
        }

        if (cluster.length >= 2) {
          const ids = cluster.map(e => parseInt(e.id));
          
          let combinedTitle = "Possible Sequence Detected";
          let combinedExplanation = "";
          let flowHTML = "";
          
          // Pattern A: Driver failure / App Error -> Critical unexpected restart
          if (ids.includes(41) && (ids.includes(1000) || ids.includes(1002) || ids.includes(1026) || ids.includes(10016))) {
            combinedTitle = "System Crash / Reset Sequence";
            combinedExplanation = "An application error, freeze, or component configuration issue occurred immediately before your PC restarted unexpectedly without a clean shutdown. This indicates a driver or system-level fault forced a reboot.";
            
            const causeEvent = cluster.find(e => [1000, 1002, 1026].includes(e.id)) || cluster[0];
            const causeTitle = isBeginnerMode ? causeEvent.beginnerTitle : causeEvent.title;
            flowHTML = `
              <span class="sequence-step critical">${causeTitle}</span>
              <span class="sequence-arrow">➔</span>
              <span class="sequence-step critical">Unexpected Restart (ID 41)</span>
            `;
          } 
          // Pattern B: App stability chain (Freeze -> Crash -> WER report)
          else if (ids.includes(1002) && ids.includes(1000)) {
            combinedTitle = "Application Freeze & Crash Chain";
            combinedExplanation = "A program stopped responding (froze) and was subsequently terminated forcefully. Windows automatically caught the exception and generated a diagnostic error report.";
            flowHTML = `
              <span class="sequence-step warning">Program Frozen (1002)</span>
              <span class="sequence-arrow">➔</span>
              <span class="sequence-step critical">Program Crashed (1000)</span>
              ${ids.includes(1001) ? '<span class="sequence-arrow">➔</span><span class="sequence-step info">Diagnostic Logged</span>' : ''}
            `;
          }
          // Pattern C: Wi-Fi recovery sequence (Disconnect -> Connect)
          else if ((ids.includes(10001) || ids.includes(10002)) && ids.includes(10000)) {
            combinedTitle = "Wi-Fi Loss & Recovery Cycle";
            combinedExplanation = "Your computer disconnected from Wi-Fi or failed to connect, but successfully negotiated and established a stable wireless connection shortly after.";
            flowHTML = `
              <span class="sequence-step warning">Wi-Fi Disconnected</span>
              <span class="sequence-arrow">➔</span>
              <span class="sequence-step success">Connection Recovered</span>
            `;
          }
          // Pattern D: Brute Force Audit attempt (Multiple failures)
          else if (ids.filter(id => id === 4625).length >= 2) {
            combinedTitle = "Security Brute Force Threat";
            combinedExplanation = "Multiple failed user sign-in attempts were recorded in quick succession. This represents either a user repeatedly mistyping credentials or a brute-force scanner attempting entry.";
            flowHTML = `
              <span class="sequence-step critical">Multiple Failed Sign-ins</span>
              ${ids.includes(4624) ? '<span class="sequence-arrow">➔</span><span class="sequence-step success">Successful Logon</span>' : ''}
            `;
          }
          // Generic cascade cluster
          else {
            combinedTitle = "Cascading Activity Sequence";
            const names = cluster.map(c => isBeginnerMode ? c.beginnerTitle : c.title);
            combinedExplanation = `BetterEV detected a cascade of ${cluster.length} system events logging within 3 minutes of each other: ${names.join(' ➔ ')}. These events are highly likely to be linked operational transitions.`;
            
            flowHTML = cluster.map(e => {
              const name = isBeginnerMode ? e.beginnerTitle : e.title;
              const severity = e.severity.toLowerCase();
              let sClass = 'info';
              if (severity === 'error' || severity === 'critical' || severity.includes('fail')) sClass = 'critical';
              else if (severity === 'warning') sClass = 'warning';
              return `<span class="sequence-step ${sClass}">${name}</span>`;
            }).join('<span class="sequence-arrow">➔</span>');
          }

          // Mark events as grouped
          cluster.forEach(e => groupedKeys.add(getEventKey(e)));

          // Consolidate causes and recommended actions
          const combinedCauses = new Set();
          const combinedActions = new Set();
          cluster.forEach(e => {
            (e.causes || []).forEach(c => combinedCauses.add(c));
            if (e.action) {
              e.action.split('. ').forEach(a => {
                if (a.trim()) combinedActions.add(a.trim().replace(/\.$/, ''));
              });
            }
          });

          // Render individual sequence events HTML list
          const individualEventsHTML = cluster.map((e, cIdx) => {
            const title = isBeginnerMode ? e.beginnerTitle : e.title;
            const meaning = isBeginnerMode ? e.beginnerMeaning : e.meaning;
            const rJson = JSON.stringify(e, null, 2);
            
            return `
              <div class="sequence-child-event" style="background: rgba(255,255,255,0.01); border: 1px solid rgba(255,255,255,0.03); border-radius: 4px; padding: 10px; margin-bottom: 6px;">
                <div style="display: flex; justify-content: space-between; align-items: center;">
                  <strong style="font-size: 11.5px; color: var(--text-primary);">${cIdx + 1}. ${title}</strong>
                  <span style="font-size: 9px; color: var(--text-muted);">${formatWindowsTime(e.timestamp).split(' @ ')[1]}</span>
                </div>
                <p style="font-size: 11.5px; color: var(--text-muted); margin-top: 4px; line-height: 1.4;">${meaning}</p>
                <details style="margin-top: 6px; border-top: 1px solid rgba(255,255,255,0.04); padding-top: 4px;">
                  <summary style="font-size: 9.5px; color: var(--text-muted); cursor: pointer; user-select: none;">Raw Technical Data</summary>
                  <pre class="raw-pre" style="max-height: 100px; font-size: 9.5px; margin-top: 4px; background: #000; border-radius: 3px; padding: 6px;"><code>${rJson}</code></pre>
                </details>
              </div>
            `;
          }).join('');

          const firstEvent = cluster[0];
          const lastEvent = cluster[cluster.length - 1];
          const tFirst = firstEvent.timestamp.includes('Date') ? parseInt(firstEvent.timestamp.match(/\d+/)[0]) : new Date(firstEvent.timestamp).getTime();
          const tLast = lastEvent.timestamp.includes('Date') ? parseInt(lastEvent.timestamp.match(/\d+/)[0]) : new Date(lastEvent.timestamp).getTime();
          const timeSpanMinutes = Math.max(1, Math.round((tLast - tFirst) / 60000));

          sequences.push({
            isSequence: true,
            id: `seq-${tFirst}-${ids.join('-')}`,
            uniqueId: `seq-${tFirst}-${ids.join('-')}`, // Map uniqueId same as id for select synchronization
            timestamp: lastEvent.timestamp,
            title: combinedTitle,
            combinedExplanation,
            flowHTML,
            combinedCausesHTML: Array.from(combinedCauses).map(c => `<li>${c}</li>`).join('') || '<li>Cascading background dependencies</li>',
            combinedActionsHTML: Array.from(combinedActions).map(a => `<li>${a}</li>`).join('') || '<li>Review individual component health</li>',
            combinedCauses: Array.from(combinedCauses),
            combinedActions: Array.from(combinedActions),
            individualEventsHTML,
            timeSpanMinutes,
            events: cluster,
            category: firstEvent.category || "System",
            risk: "Critical",
            riskScore: 90,
            canIgnore: "No",
            ignoreReason: "Cascading sequences represent active stability concerns or state changes that should not be ignored.",
            confidenceScore: 95
          });
        }
      }

      // Assemble final timeline feed
      const finalFeed = [];
      
      // 1. Add detected sequences
      sequences.forEach(seq => finalFeed.push(seq));
      
      // 2. Add non-grouped individual events
      loadedEvents.forEach(ev => {
        if (!groupedKeys.has(getEventKey(ev))) {
          finalFeed.push(ev);
        }
      });

      // 3. Sort final feed chronologically descending (newest first)
      finalFeed.sort((a, b) => {
        const timeA = a.timestamp.includes('Date') ? parseInt(a.timestamp.match(/\d+/)[0]) : new Date(a.timestamp).getTime();
        const timeB = b.timestamp.includes('Date') ? parseInt(b.timestamp.match(/\d+/)[0]) : new Date(b.timestamp).getTime();
        return timeB - timeA;
      });

      timelineItems = finalFeed;
    }

    // --- TIMELINE HEALTH ANALYST DASHBOARD & PATTERN RECOGNITION ---
    function renderHealthDashboard() {
      const dashboardContainer = document.getElementById('system-health-dashboard');
      if (!dashboardContainer) return;

      // 1. Scan loaded events for patterns and statistics
      const totalEvents = loadedEvents.length;
      let criticalCount = 0;
      let errorCount = 0;
      let warningCount = 0;
      let infoCount = 0;
      
      let unexpectedShutdowns = 0; // ID 41
      let failedLogons = 0;         // ID 4625
      let wifiDrops = 0;            // ID 10001, 10002
      let harmlessCount = 0;        // Ignorable events
      
      const appCrashes = {};
      const appHangs = {};

      loadedEvents.forEach(ev => {
        const id = parseInt(ev.id);
        const severity = ev.severity || "";
        const msg = (ev.rawMessage || "").toLowerCase();
        
        // Severity tally
        if (severity === "Critical") criticalCount++;
        else if (severity === "Error" || severity === "Audit Failure") errorCount++;
        else if (severity === "Warning") warningCount++;
        else infoCount++;

        // Event correlation & tallying
        if (id === 41) {
          unexpectedShutdowns++;
        } else if (id === 4625) {
          failedLogons++;
        } else if (id === 10001 || id === 10002) {
          wifiDrops++;
        } else if (id === 10016 || id === 7036 || ev.canIgnore === "Yes" || ev.canIgnore === "Usually Yes") {
          harmlessCount++;
        }

        // Program crash and freeze grouping
        if (id === 1000 || msg.includes("faulting application name")) {
          let appName = "Unknown App";
          const match = ev.rawMessage.match(/faulting application name:\s*([a-zA-Z0-9_\-\.]+)/i);
          if (match && match[1]) appName = match[1];
          appCrashes[appName] = (appCrashes[appName] || 0) + 1;
        } else if (id === 1002 || msg.includes("stopped interacting with windows")) {
          let appName = "Unknown App";
          const match = ev.rawMessage.match(/program\s*([a-zA-Z0-9_\-\.]+)/i) || ev.rawMessage.match(/application\s*([a-zA-Z0-9_\-\.]+)/i);
          if (match && match[1]) appName = match[1];
          appHangs[appName] = (appHangs[appName] || 0) + 1;
        }
      });

      // 2. Compute Stability Score
      let stabilityScore = 100;
      if (totalEvents > 0) {
        // Subtract points for issues
        stabilityScore -= (criticalCount * 15);
        stabilityScore -= (errorCount * 8);
        stabilityScore -= (warningCount * 3);
        
        // clamp stability score between 10 and 100
        stabilityScore = Math.max(10, Math.min(100, stabilityScore));
      }

      // Determine Status Text and Class
      let statusClass = "stable";
      let statusText = "Optimal Health";
      let healthDescription = "Your computer's operating system has logged standard activities with no significant stability threats.";
      
      if (stabilityScore < 50) {
        statusClass = "critical";
        statusText = "Action Required";
        healthDescription = "Several critical system crashes or power losses have been logged. Stability is heavily impacted.";
      } else if (stabilityScore < 85) {
        statusClass = "warning";
        statusText = "Needs Attention";
        healthDescription = "Minor issues, temporary network drops, or application crashes have been detected.";
      }

      // 3. Question 2: What is the biggest issue right now?
      let biggestIssueTitle = "All Systems Operational";
      let biggestIssueDesc = "No major hardware faults, software crashes, or connectivity drops were detected in the active log cycle.";
      
      if (unexpectedShutdowns > 0) {
        biggestIssueTitle = "Unexpected PC Shutdowns";
        biggestIssueDesc = `Your computer rebooted unexpectedly (${unexpectedShutdowns} time(s)).`;
      } else if (Object.keys(appCrashes).length > 0) {
        const topApp = Object.keys(appCrashes).reduce((a, b) => appCrashes[a] > appCrashes[b] ? a : b);
        biggestIssueTitle = "Application Instability";
        biggestIssueDesc = `The program "${topApp}" has crashed unexpectedly ${appCrashes[topApp]} time(s).`;
      } else if (failedLogons > 2) {
        biggestIssueTitle = "Frequent Sign-in Failures";
        biggestIssueDesc = `${failedLogons} failed logons have occurred recently.`;
      } else if (wifiDrops > 2) {
        biggestIssueTitle = "Wi-Fi Dropping Repeatedly";
        biggestIssueDesc = `Your wireless connection dropped ${wifiDrops} times.`;
      } else if (errorCount > 3) {
        biggestIssueTitle = "Background Process Errors";
        biggestIssueDesc = `${errorCount} background process errors were logged.`;
      }

      // 4. Question 3: What changed recently? (Pattern Recognition Statements)
      const patterns = [];
      if (unexpectedShutdowns > 0) {
        patterns.push(`PC suffered <strong>${unexpectedShutdowns} unexpected power loss(es)</strong>.`);
      }
      if (wifiDrops > 0) {
        patterns.push(`Wireless connection dropped <strong>${wifiDrops} time(s)</strong>.`);
      }
      Object.keys(appCrashes).forEach(app => {
        patterns.push(`Program <strong>${app} crashed ${appCrashes[app]} time(s)</strong>.`);
      });
      Object.keys(appHangs).forEach(app => {
        patterns.push(`Program <strong>${app} froze ${appHangs[app]} time(s)</strong>.`);
      });
      if (failedLogons > 0) {
        patterns.push(`There were <strong>${failedLogons} failed login attempt(s)</strong>.`);
      }
      
      // Default fallback pattern if nothing notable
      if (patterns.length === 0) {
        patterns.push(`Windows successfully recorded <strong>${infoCount} background housekeeping tasks</strong>.`);
        patterns.push(`All critical operating system services started up correctly.`);
      }

      const recentChangesHTML = patterns.slice(0, 2).map(p => `<li style="font-size: 11.5px; line-height: 1.35; position: relative; padding-left: 14px;">${p}</li>`).join('');

      // 5. Question 4: What should I do? (Actionable Directives)
      const actions = [];
      if (unexpectedShutdowns > 0) {
        actions.push("Check if your computer's power cable is secure and ensure your PC vents are free of dust.");
      }
      if (Object.keys(appCrashes).length > 0) {
        const topApp = Object.keys(appCrashes).reduce((a, b) => appCrashes[a] > appCrashes[b] ? a : b);
        actions.push("Restart the \"" + topApp + "\" program. If it keeps crashing, check for software updates.");
      }
      if (wifiDrops > 0) {
        actions.push("Move closer to your wireless router or try restarting it.");
      }
      if (failedLogons > 2) {
        actions.push("Confirm that you are entering the correct Windows password.");
      }
      
      // Default fallback actions
      if (actions.length === 0) {
        actions.push("No action required! Your computer is running stable and performing background operations.");
      }

      const compactAction = actions[0] || "No critical action required.";

      // SVG Ring calculations (Scaled to 100px diameter for perfect visual fit)
      const radius = 40;
      const circumference = 2 * Math.PI * radius; // 251.33
      const dashOffset = circumference - (stabilityScore / 100) * circumference;

      // Update innerHTML
      dashboardContainer.innerHTML = `
        <div class="dashboard-premium-layout compact-layout">
          <div class="dashboard-premium-grid compact-grid">
            
            <!-- Column 1: Stability Circle & Assessment -->
            <div class="dashboard-card compact-card assessment-col">
              <div class="health-circle-wrapper compact-circle">
                <svg class="health-ring" width="100" height="100">
                  <circle class="health-ring-bg" stroke="rgba(255,255,255,0.03)" stroke-width="6" fill="transparent" r="40" cx="50" cy="50"/>
                  <circle class="health-ring-indicator stroke-${statusClass}" stroke-width="6" stroke-dasharray="251.33" stroke-dashoffset="${dashOffset}" fill="transparent" r="40" cx="50" cy="50" stroke-linecap="round"/>
                </svg>
                <div class="health-score-text-box">
                  <div class="health-score-value text-${statusClass}">${stabilityScore}%</div>
                  <div class="health-score-label">Stability</div>
                </div>
              </div>
              <div class="assessment-meta">
                <span class="health-assessment-heading" style="font-size: 10px; letter-spacing: 0.5px;">System State</span>
                <span class="health-status-badge ${statusClass}" style="font-size: 10px; padding: 3px 8px;">${statusText}</span>
              </div>
            </div>

            <!-- Column 2: Biggest Concern & Actions -->
            <div class="dashboard-card compact-card concern-col">
              <h4 class="dashboard-card-title" style="font-size: 11px; margin-bottom: 4px; padding-bottom: 3px;">⚡ Biggest Active Concern</h4>
              <div class="compact-concern-content">
                <strong class="biggest-issue-title" style="font-size: 14.5px; line-height: 1.25;">${biggestIssueTitle}</strong>
                <p class="biggest-issue-desc" style="font-size: 12px; line-height: 1.3; opacity: 0.8; margin-top: 2px;">${biggestIssueDesc}</p>
                <div class="compact-action-callout" style="background: rgba(56, 176, 0, 0.012); border: 1px solid rgba(56, 176, 0, 0.06); padding: 6px 10px; border-radius: 4px; margin-top: 4px;">
                  <span style="font-size: 9px; font-weight: 800; color: var(--color-success); text-transform: uppercase;">➔ Recommended Action</span>
                  <p style="font-size: 12px; line-height: 1.35; color: var(--text-primary); margin-top: 2px;">${compactAction}</p>
                </div>
              </div>
            </div>

            <!-- Column 3: Recent Changes & Background Ignores -->
            <div class="dashboard-card compact-card patterns-col">
              <h4 class="dashboard-card-title" style="font-size: 11px; margin-bottom: 4px; padding-bottom: 3px;">🕒 Recent Patterns & Background</h4>
              <div class="compact-patterns-content">
                <ul class="dashboard-pattern-list" style="gap: 6px; list-style: none; padding: 0; margin: 0;">
                  ${recentChangesHTML}
                </ul>
                <div class="compact-ignore-callout" style="border-top: 1px solid rgba(255,255,255,0.04); padding-top: 6px; margin-top: 6px;">
                  <div class="safe-ignore-summary" style="display: flex; align-items: baseline; gap: 6px;">
                    <span class="safe-ignore-count" style="font-size: 20px; font-weight: 800; color: var(--color-info);">${harmlessCount}</span>
                    <span class="safe-ignore-label" style="font-size: 9px; color: var(--text-muted); text-transform: uppercase; font-weight: 700;">background events safely ignored</span>
                  </div>
                </div>
              </div>
            </div>

          </div>
        </div>
      `;
    }

    // --- TIMELINE FILTER SELECTOR SCOPE ---
    function getFilteredTimelineItems() {
      // Specialized feed for healthy success operations logs
      if (activeLogName === 'Healthy') {
        return timelineItems.filter(item => {
          // Healthy logs must not be complex error/warning sequences
          if (item.isSequence) return false;

          // Must be low risk and informational/success
          const isInfo = item.severity === 'Information' || item.severity === 'Audit Success';
          const isLowRisk = item.risk === 'Low';
          if (!isInfo || !isLowRisk) return false;

          // Category filter
          if (activeCategoryFilter !== 'all' && item.category !== activeCategoryFilter) {
            return false;
          }

          // Source filter
          if (sourceSelector.value !== 'all' && item.source !== sourceSelector.value) {
            return false;
          }

          // Search term
          if (searchQuery) {
            const matchString = `${item.id} ${item.source} ${item.rawMessage || ''} ${item.title} ${item.beginnerTitle} ${item.meaning} ${item.beginnerMeaning} ${item.category}`.toLowerCase();
            if (!matchString.includes(searchQuery)) return false;
          }

          return true;
        });
      }

      return timelineItems.filter(item => {
        // A. Category Filter
        if (activeCategoryFilter !== 'all' && item.category !== activeCategoryFilter) {
          return false;
        }

        // B. Severity Filter
        if (activeSeverityFilter !== 'all') {
          if (item.isSequence) {
            if (activeSeverityFilter !== 'Error' && activeSeverityFilter !== 'all') return false;
          } else {
            let isMatch = false;
            if (activeSeverityFilter === 'Error' && (item.severity === 'Error' || item.severity === 'Critical' || item.severity === 'Audit Failure')) isMatch = true;
            else if (activeSeverityFilter === 'Warning' && item.severity === 'Warning') isMatch = true;
            else if (activeSeverityFilter === 'Information' && (item.severity === 'Information' || item.severity === 'Audit Success')) isMatch = true;
            
            if (!isMatch) return false;
          }
        }

        // C. Risk Filter
        if (activeRiskFilter !== 'all' && item.risk !== activeRiskFilter) {
          return false;
        }

        // D. Source Dropdown Filter (skip sequences since they represent multiple sources)
        if (sourceSelector.value !== 'all') {
          if (item.isSequence) {
            const hasSource = item.events.some(e => e.source === sourceSelector.value);
            if (!hasSource) return false;
          } else if (item.source !== sourceSelector.value) {
            return false;
          }
        }

        // E. Live Search Input matching ID, Title, Source, Category, or Explanation
        if (searchQuery) {
          if (item.isSequence) {
            const matchString = `${item.title} ${item.combinedExplanation} ${item.category}`.toLowerCase();
            const childMatch = item.events.some(c => `${c.id} ${c.source} ${c.rawMessage}`.toLowerCase().includes(searchQuery));
            if (!matchString.includes(searchQuery) && !childMatch) return false;
          } else {
            const matchString = `${item.id} ${item.source} ${item.rawMessage || ''} ${item.title} ${item.beginnerTitle} ${item.meaning} ${item.beginnerMeaning} ${item.category}`.toLowerCase();
            if (!matchString.includes(searchQuery)) return false;
          }
        }

        return true;
      });
    }

    // Helper to deeply simplify technical Windows administrative jargon for new users
    function simplifyForBeginners(text) {
      if (!text) return text;
      
      let simple = text;
      
      const jargonMap = {
        "DistributedCOM": "Windows System Helper",
        "DCOM": "Windows System Helper",
        "registry configuration mismatch": "standard background adjustment",
        "registry settings mismatch": "standard background adjustment",
        "registry": "system settings database",
        "WLAN interface": "Wi-Fi connection helper",
        "WLAN network adapter": "Wi-Fi hardware",
        "WLAN AutoConfig": "Wi-Fi Auto-Connector",
        "SSID": "Wi-Fi network name",
        "authentication credentials": "password or username",
        "credentials": "password",
        "brute-force attack": "someone repeatedly typing incorrect passwords",
        "Active Directory": "Windows user list",
        "Local Activation": "running standard tasks",
        "unhandled exception": "temporary programming error",
        "software failure": "temporary software glitch",
        "graphics drivers": "screen control software",
        "display or graphics card drivers": "screen control software",
        "driver failure": "temporary hardware connection glitch",
        "driver changes": "hardware connection settings",
        "missing dependencies": "required software files",
        "corrupted application files": "damaged software files",
        "Task Manager \\(Ctrl\\+Shift\\+Esc\\)": "the Windows program controller",
        "Task Manager": "Windows program controller",
        "CPU": "processor speed",
        "unauthorized backdoor account": "unapproved secondary login account",
        "Audit Log": "system history logs",
        "Event Log Service": "Windows event logger",
        "power outage": "sudden power loss",
        "power supply": "power cable or battery",
        "kernel-power": "sudden power loss",
        "Kernel-Power": "sudden power loss",
        "kernel": "core Windows system",
        "DCOM server component": "system service",
        "Audit Failure": "Security Check Notice",
        "Audit Success": "Security Check Passed",
        "User32": "Windows user controller",
        "Wininit": "Windows startup helper",
        "Boot App Anti-Rollback": "safe startup check",
        "exception code": "internal code error",
        "DCOM component security activation": "standard system security",
        "WLAN Auto-Config": "Wi-Fi connector",
        "WLAN operational log": "Wi-Fi logs",
        "PnP": "connected device manager",
        "Plug and Play": "connected device manager"
      };

      for (const [key, value] of Object.entries(jargonMap)) {
        const regex = new RegExp(key, 'gi');
        simple = simple.replace(regex, value);
      }

      // Clean up phrasings
      simple = simple.replace(/Try opening '(.*)' again/gi, "Try restarting the program");
      simple = simple.replace(/Review the technical details/gi, "No technical review is needed; simply restart the program");
      simple = simple.replace(/Run as administrator/gi, "run with higher system permissions");
      simple = simple.replace(/administrative privileges/gi, "higher system permissions");
      simple = simple.replace(/administrator/gi, "system manager");

      return simple;
    }

    // --- TIMELINE DOUBLE-PANE SYNCHRONIZED RENDERER ---
    function renderEventsList() {
      try {
      const indexList = document.getElementById('timeline-index-list');
      const cardsFeed = document.getElementById('event-cards-feed');
      const countLabel = document.getElementById('events-count-label');
      
      const filtered = getFilteredTimelineItems();
      countLabel.textContent = `${filtered.length} Events Listed`;

      // Pagination calculation
      const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
      if (currentPage > totalPages) currentPage = totalPages;

      document.getElementById('current-page-num').textContent = currentPage;
      document.getElementById('total-pages-num').textContent = totalPages;
      document.getElementById('btn-page-prev').disabled = currentPage === 1;
      document.getElementById('btn-page-next').disabled = currentPage === totalPages;

      if (filtered.length === 0) {
        let indexEmptyHTML = '<div class="loading-placeholder">No matching events in index.</div>';
        let cardsEmptyHTML = '<div class="loading-placeholder">No detailed event cards found. Try adjusting severity, risk, or category filters.</div>';

        if (activeCategoryFilter === 'Hardware' || activeLogName === 'Hardware') {
          indexEmptyHTML = `
            <div class="empty-state-reassurance" style="padding: 24px 16px; text-align: center; display: flex; flex-direction: column; align-items: center; justify-content: center; height: 100%; gap: 10px;">
              <span style="font-size: 32px;">🟢</span>
              <h4 style="font-size: 13px; font-weight: 700; color: var(--text-primary); margin: 0;">Devices & Power Stable</h4>
              <p style="font-size: 11px; color: var(--text-muted); line-height: 1.4; margin: 0; max-width: 180px;">No hardware adjustments or power changes require your attention.</p>
            </div>
          `;
          cardsEmptyHTML = `
            <div class="empty-state-card-reassurance" style="background: var(--bg-card); border: 1px solid var(--border-color); border-radius: var(--border-radius-md); padding: 24px; display: flex; flex-direction: column; gap: 16px; height: 100%; justify-content: center;">
              <div style="display: flex; align-items: center; justify-content: space-between;">
                <span style="background: rgba(56, 176, 0, 0.12); border: 1px solid var(--color-success); color: var(--color-success); font-size: 9px; font-weight: 700; padding: 2px 8px; border-radius: 4px; text-transform: uppercase;">🟢 ALL SYSTEMS OPTIMAL</span>
              </div>
              <h3 style="font-size: 17px; font-weight: 700; color: var(--text-primary); margin: 0;">Your Hardware is Healthy</h3>
              <p style="font-size: 12px; color: var(--text-muted); line-height: 1.5; margin: 0;">BetterEV has scanned your system logs and confirmed that all connected USB controllers, storage disks, processor states, and power supplies are performing within normal operational boundaries. No device disconnects, driver crashes, or power supply fluctuations were recorded in this log cycle.</p>
              <div style="background: rgba(255, 255, 255, 0.02); border-left: 3px solid var(--color-success); padding: 12px; border-radius: 4px;">
                <strong style="font-size: 11.5px; color: var(--text-primary); display: block; margin-bottom: 4px;">What should I do?</strong>
                <p style="font-size: 11.5px; color: var(--text-muted); margin: 0; line-height: 1.4;">No action is required. Your computer's physical components are functioning perfectly.</p>
              </div>
            </div>
          `;
        } else if (activeCategoryFilter === 'Updates' || activeLogName === 'Updates') {
          indexEmptyHTML = `
            <div class="empty-state-reassurance" style="padding: 24px 16px; text-align: center; display: flex; flex-direction: column; align-items: center; justify-content: center; height: 100%; gap: 10px;">
              <span style="font-size: 32px;">🟢</span>
              <h4 style="font-size: 13px; font-weight: 700; color: var(--text-primary); margin: 0;">System Up to Date</h4>
              <p style="font-size: 11px; color: var(--text-muted); line-height: 1.4; margin: 0; max-width: 180px;">No recent update errors or software installation conflicts were logged.</p>
            </div>
          `;
          cardsEmptyHTML = `
            <div class="empty-state-card-reassurance" style="background: var(--bg-card); border: 1px solid var(--border-color); border-radius: var(--border-radius-md); padding: 24px; display: flex; flex-direction: column; gap: 16px; height: 100%; justify-content: center;">
              <div style="display: flex; align-items: center; justify-content: space-between;">
                <span style="background: rgba(56, 176, 0, 0.12); border: 1px solid var(--color-success); color: var(--color-success); font-size: 9px; font-weight: 700; padding: 2px 8px; border-radius: 4px; text-transform: uppercase;">🟢 ALL SYSTEMS OPTIMAL</span>
              </div>
              <h3 style="font-size: 17px; font-weight: 700; color: var(--text-primary); margin: 0;">Software & Updates Are Stable</h3>
              <p style="font-size: 12px; color: var(--text-muted); line-height: 1.5; margin: 0;">Your computer has successfully processed standard background update checks, software certifications, and installation procedures. There are no recorded installation failures, interrupted hotfixes, or operating system patch errors in this log cycle.</p>
              <div style="background: rgba(255, 255, 255, 0.02); border-left: 3px solid var(--color-success); padding: 12px; border-radius: 4px;">
                <strong style="font-size: 11.5px; color: var(--text-primary); display: block; margin-bottom: 4px;">What should I do?</strong>
                <p style="font-size: 11.5px; color: var(--text-muted); margin: 0; line-height: 1.4;">No action is required. Your operating system and installed software are fully optimized.</p>
              </div>
            </div>
          `;
        } else if (activeLogName === 'Healthy') {
          indexEmptyHTML = `
            <div class="empty-state-reassurance" style="padding: 24px 16px; text-align: center; display: flex; flex-direction: column; align-items: center; justify-content: center; height: 100%; gap: 10px;">
              <span style="font-size: 32px;">🟢</span>
              <h4 style="font-size: 13px; font-weight: 700; color: var(--text-primary); margin: 0;">No Operations Logs</h4>
              <p style="font-size: 11px; color: var(--text-muted); line-height: 1.4; margin: 0; max-width: 180px;">No background success events were captured in the current stream window.</p>
            </div>
          `;
          cardsEmptyHTML = `
            <div class="empty-state-card-reassurance" style="background: var(--bg-card); border: 1px solid var(--border-color); border-radius: var(--border-radius-md); padding: 24px; display: flex; flex-direction: column; gap: 16px; height: 100%; justify-content: center;">
              <div style="display: flex; align-items: center; justify-content: space-between;">
                <span style="background: rgba(56, 176, 0, 0.12); border: 1px solid var(--color-success); color: var(--color-success); font-size: 9px; font-weight: 700; padding: 2px 8px; border-radius: 4px; text-transform: uppercase;">🟢 SYSTEM OPTIMAL</span>
              </div>
              <h3 style="font-size: 17px; font-weight: 700; color: var(--text-primary); margin: 0;">All Operations Healthy</h3>
              <p style="font-size: 12px; color: var(--text-muted); line-height: 1.5; margin: 0;">No active background validation events require review. Your system has been running smoothly with zero logged faults.</p>
            </div>
          `;
        }

        indexList.innerHTML = indexEmptyHTML;
        cardsFeed.innerHTML = cardsEmptyHTML;
        return;
      }

      // Slice active page items
      const pagedItems = filtered.slice((currentPage - 1) * pageSize, currentPage * pageSize);

      console.log("pagedItems count = " + pagedItems.length);
      console.log("selectedItemId = " + selectedItemId);

      // Auto-select the first paged item if selection is missing or not in current page
      const hasSelectedInPage = pagedItems.some(item => item.uniqueId === selectedItemId);
      if (!hasSelectedInPage) {
        selectedItemId = pagedItems[0].uniqueId;
        console.log("Auto-selected selectedItemId = " + selectedItemId);
      }

      // 1. RENDER LEFT TIMELINE QUICK-INDEX LIST
      indexList.innerHTML = '';
      pagedItems.forEach(item => {
        const indexCard = document.createElement('div');
        indexCard.className = `index-entry-card ${item.uniqueId === selectedItemId ? 'selected' : ''}`;
        indexCard.dataset.itemId = item.uniqueId;
        
        let riskClass = item.risk.toLowerCase();
        
        const displayTitle = item.isSequence ? item.title : (isBeginnerMode ? item.beginnerTitle : item.title);
        const timeText = formatWindowsTime(item.timestamp).split(' @ ')[1] || formatWindowsTime(item.timestamp);
        
        indexCard.innerHTML = `
          <div class="index-entry-left">
            <span class="index-entry-title">${displayTitle}</span>
            <div class="index-entry-meta">
              <span class="index-entry-dot ${riskClass}"></span>
              <span>${item.isSequence ? 'Activity Stream' : item.category}</span>
            </div>
          </div>
          <span class="index-entry-time" style="font-size: 10px; color: var(--text-muted); font-weight: 500;">${timeText}</span>
        `;

        indexCard.addEventListener('click', () => {
          selectItem(item.uniqueId, true);
        });

        indexList.appendChild(indexCard);
      });

      // 2. RENDER RIGHT SCROLLABLE DETAILED CARDS FEED
      cardsFeed.innerHTML = '';
      
      const item = pagedItems.find(it => it.uniqueId === selectedItemId) || pagedItems[0];
      if (!item) {
        cardsFeed.innerHTML = '<div class="loading-placeholder">No detailed event cards found. Try adjusting severity, risk, or category filters.</div>';
        return;
      }

      const detailCard = document.createElement('div');
      detailCard.dataset.itemId = item.uniqueId;
      
      // Since it is the only card on screen, set it to selected & expanded by default
      const isSelected = true;

      if (item.isSequence) {
        // SEQUENCE CARD LAYOUT
        detailCard.className = `event-card sequence-card selected expanded compact-event-card`;
        detailCard.style.height = '100%';
        detailCard.style.display = 'flex';
        detailCard.style.flexDirection = 'column';
        
        detailCard.innerHTML = `
          <div class="event-card-header-bar critical" style="background: linear-gradient(90deg, #ff2a5f, #ff9f1c, #7928ca); height: 4px; width: 100%;"></div>
          <div class="event-card-content" style="flex-grow: 1; display: flex; flex-direction: column; gap: 8px; padding: 12px 16px;">
            
            <!-- Title & Subtitle Row -->
            <div class="event-card-header" style="padding-bottom: 4px; border-bottom: 1px solid rgba(255,255,255,0.04); flex-shrink: 0; width: 100%;">
              <div class="event-card-header-left" style="flex-grow: 1; min-width: 0;">
                <h3 class="event-card-title" style="font-size: 14.5px;">${item.title}</h3>
                <div class="event-card-meta" style="font-size: 10px;">
                  <span>${item.events.length} Related Cascades</span>
                  <span class="event-card-meta-dot">•</span>
                  <span>Span: ~${item.timeSpanMinutes} min</span>
                </div>
              </div>
              <div style="display: flex; align-items: center; gap: 8px; flex-shrink: 0;">
                <div class="risk-pill critical" style="padding: 2px 8px; font-size: 9px; background: rgba(255, 42, 95, 0.1); border: 1px solid var(--color-critical); border-radius: 4px;">
                  <span style="color: var(--color-critical); font-weight: 700;">🟣 SEQUENCE DETECTED</span>
                </div>
                <div class="ignore-pill critical" style="padding: 2px 8px; font-size: 9px; background: rgba(255, 42, 95, 0.1); border: 1px solid var(--color-critical); border-radius: 4px;">
                  <span style="color: var(--color-critical); font-weight: 700;">❌ DO NOT IGNORE</span>
                </div>
              </div>
            </div>

            <!-- Flowchart timeline visual overlay (matching style.css classes) -->
            <div class="sequence-flow-diagram" style="padding: 6px 10px; font-size: 11px; flex-shrink: 0; margin-bottom: 2px;">
              ${item.flowHTML}
            </div>

            <!-- 3-Column Balanced Horizontal Split Grid -->
            <div class="event-card-split-grid" style="display: grid; grid-template-columns: 1.15fr 0.95fr 0.9fr; gap: 12px; flex-grow: 1; min-height: 0;">
              
              <!-- Col 1: What Happened? & Safety status -->
              <div class="split-col col-explanation" style="display: flex; flex-direction: column; gap: 6px; min-height: 0;">
                <div class="event-card-explanation" style="border-left: 3px solid var(--color-critical); flex-grow: 1; padding: 8px 10px; overflow-y: auto;">
                  <h4 class="explanation-section-title" style="font-size: 8.5px; margin-bottom: 2px;">What happened?</h4>
                  <p class="explanation-section-body" style="font-size: 10px; line-height: 1.25;">${isBeginnerMode ? simplifyForBeginners(item.combinedExplanation) : item.combinedExplanation}</p>
                  <div style="margin-top: 8px; font-size: 9px; color: var(--text-muted); line-height: 1.3; font-style: italic; border-top: 1px solid rgba(255,255,255,0.03); padding-top: 6px;">
                    <strong>Recommendation:</strong> ${isBeginnerMode ? simplifyForBeginners(item.ignoreReason) : item.ignoreReason}
                  </div>
                </div>
              </div>

              <!-- Col 2: Why did it happen? (Causes) -->
              <div class="split-col col-causes" style="display: flex; flex-direction: column; min-height: 0;">
                <div class="diagnostic-column" style="flex-grow: 1; padding: 8px 10px; overflow-y: auto;">
                  <h4 class="diagnostic-column-title" style="font-size: 8.5px; margin-bottom: 4px; padding-bottom: 2px;">Why did it happen?</h4>
                  <ul class="diagnostic-list" style="gap: 2px; list-style: none; padding: 0; margin: 0;">
                    ${(isBeginnerMode ? (item.combinedCauses || []).map(c => simplifyForBeginners(c)) : (item.combinedCauses || [])).map(c => `<li>${c}</li>`).join('') || '<li>Standard background system activities</li>'}
                  </ul>
                </div>
              </div>

              <!-- Col 3: What should I do? (Actions) & Technical Details accordion -->
              <div class="split-col col-actions" style="display: flex; flex-direction: column; gap: 6px; justify-content: space-between; min-height: 0;">
                <div class="diagnostic-column" style="flex-grow: 1; padding: 8px 10px; overflow-y: auto;">
                  <h4 class="diagnostic-column-title" style="font-size: 8.5px; margin-bottom: 4px; padding-bottom: 2px;">What should I do?</h4>
                  <ul class="diagnostic-list" style="gap: 2px; list-style: none; padding: 0; margin: 0;">
                    ${(isBeginnerMode ? (item.combinedActions || []).map(a => simplifyForBeginners(a)) : (item.combinedActions || [])).map(a => `<li>${a}</li>`).join('') || '<li>No action required</li>'}
                  </ul>
                </div>

                <details class="technical-details" style="border-top: 1px solid rgba(255,255,255,0.03); padding-top: 4px; margin-top: 0; flex-shrink: 0;">
                  <summary class="technical-summary" style="font-size: 9.5px; padding: 2px 0;">View Raw Events</summary>
                  <div class="technical-content" style="gap: 4px; margin-top: 4px;">
                    <div class="technical-content-list" style="overflow-y: auto; max-height: 50px; display: flex; flex-direction: column; gap: 4px;">
                      ${item.individualEventsHTML}
                    </div>
                  </div>
                </details>
              </div>

            </div>
          </div>
        `;
      } else {
        // INDIVIDUAL HUMAN EVENT CARD LAYOUT
        const riskClass = item.risk.toLowerCase();
        let riskEmoji = '🟢';
        if (riskClass === 'critical') riskEmoji = '🟣';
        else if (riskClass === 'high') riskEmoji = '🔴';
        else if (riskClass === 'medium') riskEmoji = '🟡';

        detailCard.className = `event-card selected expanded compact-event-card`;
        detailCard.style.height = '100%';
        detailCard.style.display = 'flex';
        detailCard.style.flexDirection = 'column';
        
        const displayTitle = isBeginnerMode ? item.beginnerTitle : item.title;
        const displayExplanation = isBeginnerMode ? simplifyForBeginners(item.beginnerMeaning || item.meaning) : item.meaning;

        // Build causes and action bullets
        const rawCauses = item.causes || [];
        const rawAction = item.action || "";

        const causesList = isBeginnerMode 
          ? rawCauses.map(c => simplifyForBeginners(c)) 
          : rawCauses;
        
        const actionList = isBeginnerMode 
          ? rawAction.split('. ').map(a => simplifyForBeginners(a))
          : rawAction.split('. ');

        const causesHTML = causesList.map(c => `<li style="font-size: 10px; line-height: 1.25; position: relative; padding-left: 14px;">${c}</li>`).join('');
        const actionHTML = actionList
          .filter(a => a.trim().length > 0)
          .map(a => `<li style="font-size: 10px; line-height: 1.25; position: relative; padding-left: 14px;">${a.trim().replace(/\.$/, '')}</li>`)
          .join('');

        const rawJsonString = JSON.stringify(item, null, 2);

        detailCard.innerHTML = `
          <div class="event-card-header-bar ${riskClass}" style="width: 100%;"></div>
          <div class="event-card-content" style="flex-grow: 1; display: flex; flex-direction: column; gap: 8px; padding: 12px 16px;">
            
            <!-- Title & Subtitle Row -->
            <div class="event-card-header" style="padding-bottom: 4px; border-bottom: 1px solid rgba(255,255,255,0.04); flex-shrink: 0; width: 100%;">
              <div class="event-card-header-left" style="flex-grow: 1; min-width: 0;">
                <h3 class="event-card-title" style="font-size: 14.5px;">${displayTitle}</h3>
                <div class="event-card-meta" style="font-size: 10px;">
                  <span>Category: ${item.category}</span>
                  <span class="event-card-meta-dot">•</span>
                  <span>Logged ${formatWindowsTime(item.timestamp)}</span>
                </div>
              </div>
              <div style="display: flex; align-items: center; gap: 8px; flex-shrink: 0;">
                <div class="risk-pill ${activeLogName === 'Healthy' ? 'low' : riskClass}" style="padding: 2px 8px; font-size: 9px; ${activeLogName === 'Healthy' ? 'background: rgba(56, 176, 0, 0.12); border: 1px solid var(--color-success);' : ''}">
                  <span style="${activeLogName === 'Healthy' ? 'color: var(--color-success); font-weight: 700;' : ''}">${activeLogName === 'Healthy' ? '🟢 OPERATIONS OPTIMAL' : `${riskEmoji} ${riskClass.toUpperCase()} RISK`}</span>
                </div>
                <div class="ignore-pill ${item.canIgnore.toLowerCase().includes('no') ? 'critical' : 'success'}" style="padding: 2px 8px; font-size: 9px; background: rgba(255,255,255,0.03); border: 1px solid ${item.canIgnore.toLowerCase().includes('no') ? 'var(--color-critical)' : 'var(--color-success)'}; border-radius: 4px;">
                  <span style="color: ${item.canIgnore.toLowerCase().includes('no') ? 'var(--color-critical)' : 'var(--color-success)'}; font-weight: 700;">${item.canIgnore.toLowerCase().includes('no') ? '❌ DO NOT IGNORE' : '✅ SAFE TO IGNORE'}</span>
                </div>
              </div>
            </div>

            <!-- 3-Column Balanced Horizontal Split Grid -->
            <div class="event-card-split-grid" style="display: grid; grid-template-columns: 1.15fr 0.95fr 0.9fr; gap: 12px; flex-grow: 1; min-height: 0;">
              
              <!-- Col 1: What Happened? & Safety status -->
              <div class="split-col col-explanation" style="display: flex; flex-direction: column; gap: 6px; min-height: 0;">
                <div class="event-card-explanation" style="flex-grow: 1; padding: 8px 10px; overflow-y: auto;">
                  <h4 class="explanation-section-title" style="font-size: 8.5px; margin-bottom: 2px;">What happened?</h4>
                  <p class="explanation-section-body" style="font-size: 10px; line-height: 1.25;">${displayExplanation}</p>
                  <div style="margin-top: 8px; font-size: 9px; color: var(--text-muted); line-height: 1.3; font-style: italic; border-top: 1px solid rgba(255,255,255,0.03); padding-top: 6px;">
                    <strong>Recommendation:</strong> ${isBeginnerMode ? simplifyForBeginners(item.ignoreReason) : item.ignoreReason}
                  </div>
                </div>
              </div>

              <!-- Col 2: Why did it happen? (Causes) -->
              <div class="split-col col-causes" style="display: flex; flex-direction: column; min-height: 0;">
                <div class="diagnostic-column" style="flex-grow: 1; padding: 8px 10px; overflow-y: auto;">
                  <h4 class="diagnostic-column-title" style="font-size: 8.5px; margin-bottom: 4px; padding-bottom: 2px;">Why did it happen?</h4>
                  <ul class="diagnostic-list" style="gap: 2px; list-style: none; padding: 0; margin: 0;">
                    ${causesHTML || '<li style="font-size: 10px; line-height: 1.25; position: relative; padding-left: 14px;">Standard OS operations</li>'}
                  </ul>
                </div>
              </div>

              <!-- Col 3: What should I do? (Actions) & Technical Details accordion -->
              <div class="split-col col-actions" style="display: flex; flex-direction: column; gap: 6px; justify-content: space-between; min-height: 0;">
                <div class="diagnostic-column" style="flex-grow: 1; padding: 8px 10px; overflow-y: auto;">
                  <h4 class="diagnostic-column-title" style="font-size: 8.5px; margin-bottom: 4px; padding-bottom: 2px;">What should I do?</h4>
                  <ul class="diagnostic-list" style="gap: 2px; list-style: none; padding: 0; margin: 0;">
                    ${actionHTML || '<li style="font-size: 10px; line-height: 1.25; position: relative; padding-left: 14px;">No action required</li>'}
                  </ul>
                </div>

                <details class="technical-details" style="border-top: 1px solid rgba(255,255,255,0.03); padding-top: 4px; margin-top: 0; flex-shrink: 0;">
                  <summary class="technical-summary" style="font-size: 9.5px; padding: 2px 0;">Technical Details</summary>
                  <div class="technical-content" style="gap: 4px; margin-top: 4px;">
                    <div class="metadata-grid" style="grid-template-columns: 1fr 1fr; gap: 2px; padding: 4px 6px; background: rgba(0,0,0,0.15);">
                      <div class="metadata-item">
                        <span class="metadata-label" style="font-size: 7.5px;">Event ID</span>
                        <span class="metadata-value" style="font-size: 9px; font-family: var(--font-mono);">${item.id}</span>
                      </div>
                      <div class="metadata-item">
                        <span class="metadata-label" style="font-size: 7.5px;">Severity</span>
                        <span class="metadata-value" style="font-size: 9px; font-family: var(--font-mono);">${item.severity}</span>
                      </div>
                    </div>
                    <div class="raw-json-box" style="font-size: 9px; border-color: rgba(255,255,255,0.03);">
                      <div class="raw-json-header" style="padding: 2px 6px; background: rgba(255,255,255,0.01); display: flex; justify-content: space-between; align-items: center;">
                        <span class="raw-json-title" style="font-size: 7.5px;">Raw Data</span>
                        <button class="btn btn-tiny btn-copy-json" data-item-id="${item.uniqueId}" style="font-size: 8px; padding: 1px 4px;">Copy</button>
                      </div>
                      <pre class="raw-pre" style="padding: 4px 6px; font-size: 9px; max-height: 48px;"><code>${rawJsonString}</code></pre>
                    </div>
                  </div>
                </details>
              </div>

            </div>
          </div>
        `;

        // Copy raw JSON data button listener
        const copyBtn = detailCard.querySelector('.btn-copy-json');
        if (copyBtn) {
          copyBtn.addEventListener('click', (e) => {
            e.stopPropagation(); // Prevent closing/collapsing the card
            navigator.clipboard.writeText(rawJsonString);
            copyBtn.textContent = 'Copied!';
            setTimeout(() => copyBtn.textContent = 'Copy Raw Data', 1500);
          });
        }
      }

      cardsFeed.appendChild(detailCard);
      console.log("Finished rendering single selected card on the right.");
      console.log("Finished rendering " + cardsFeed.children.length + " cards on the right.");
      } catch (err) {
        window.electronAPI.send('log-error', "ERROR IN renderEventsList:\n" + err.stack);
      }
    }

    // Synchronized double-pane item selector (Re-renders right card dynamically)
    function selectItem(itemId, isUserInitiated = false) {
      selectedItemId = itemId;
      
      // Update highlights and render the single active card on the right
      renderEventsList();

      // Slide view on mobile if user initiated
      if (isUserInitiated) {
        const grid = document.querySelector('.explorer-grid');
        if (grid) {
          grid.classList.add('show-details');
        }
      }
    }

    // --- PAGINATION CLICK EVENTS ---
    document.getElementById('btn-page-prev').addEventListener('click', () => {
      if (currentPage > 1) {
        currentPage--;
        renderEventsList();
        const filtered = getFilteredTimelineItems();
        const paged = filtered.slice((currentPage - 1) * pageSize, currentPage * pageSize);
        if (paged.length > 0) selectItem(paged[0].uniqueId);
      }
    });

    document.getElementById('btn-page-next').addEventListener('click', () => {
      const filtered = getFilteredTimelineItems();
      const totalPages = Math.ceil(filtered.length / pageSize);
      if (currentPage < totalPages) {
        currentPage++;
        renderEventsList();
        const paged = filtered.slice((currentPage - 1) * pageSize, currentPage * pageSize);
        if (paged.length > 0) selectItem(paged[0].uniqueId);
      }
    });

    // Page size change selector
    const selectPageSize = document.getElementById('select-page-size');
    selectPageSize.addEventListener('change', (e) => {
      pageSize = parseInt(e.target.value);
      currentPage = 1;
      renderEventsList();
    });

    // --- SETTINGS VIEW CONTROLLERS ---
    const simCheckbox = document.getElementById('setting-simulation-mode');
    simCheckbox.checked = useSimulationMode;
    simCheckbox.addEventListener('change', (e) => {
      useSimulationMode = e.target.checked;
      localStorage.setItem('useSimulationMode', useSimulationMode);
      
      selectedItemId = null;
      currentPage = 1;
      fetchEvents();
    });

    const themeChips = document.querySelectorAll('.theme-picker-chip');
    themeChips.forEach(chip => {
      chip.classList.toggle('active', chip.dataset.theme === activeTheme);
      chip.addEventListener('click', () => {
        themeChips.forEach(c => c.classList.remove('active'));
        chip.classList.add('active');
        
        activeTheme = chip.dataset.theme;
        localStorage.setItem('activeTheme', activeTheme);
        document.body.className = `mode-explorer theme-${activeTheme}`;
      });
    });

    // --- REALTIME LIVE STREAM IN EXPLORER ---
    const liveActivityText = document.getElementById('live-flash');
    
    window.electronAPI.on('live-events', (newEvents) => {
      // Translate and tag uniqueIds to new incoming live events
      const relevantEvents = newEvents.map((ev, index) => {
        const translated = window.translateEvent(ev);
        const timeMs = translated.timestamp.includes('Date') 
          ? parseInt(translated.timestamp.match(/\d+/)[0]) 
          : new Date(translated.timestamp).getTime();
        translated.uniqueId = `ev-${activeLogName}-${translated.id}-${timeMs}-${index}-${Math.floor(Math.random() * 1000)}`;
        return translated;
      });

      // Prepend to timeline cache
      loadedEvents = [...relevantEvents, ...loadedEvents];
      
      if (loadedEvents.length > 500) {
        loadedEvents = loadedEvents.slice(0, 500);
      }

      // Re-run correlation engine
      processTimelineItems();

      // Refresh health summary stats
      renderHealthDashboard();

      // Render updated explorer feed
      renderEventsList();

      // Show flashing new activity notification
      if (liveActivityText) {
        liveActivityText.style.display = 'inline-block';
        setTimeout(() => {
          liveActivityText.style.display = 'none';
        }, 3200);
      }
    });

    // Mobile back button listener
    const mobileBackBtn = document.getElementById('btn-mobile-back');
    if (mobileBackBtn) {
      mobileBackBtn.addEventListener('click', () => {
        const grid = document.querySelector('.explorer-grid');
        if (grid) {
          grid.classList.remove('show-details');
        }
      });
    }

    // Initial load of explorer window
    fetchEvents();
  }

});
