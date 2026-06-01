// BetterEV Event Translation Registry
// Contains translations for common Event IDs across different logs to convert them to human-readable format.

const EventRegistry = {
  // --- SECURITY LOGS ---
  4624: {
    title: "Successful User Logon",
    beginnerTitle: "Successful Sign-in",
    meaning: "A user account successfully signed in to this computer.",
    beginnerMeaning: "Someone successfully signed in to this computer using their username and password.",
    causes: [
      "You or another authorized user logging in locally.",
      "A network resource (like a shared folder or printer) being accessed.",
      "A background service or scheduled task running under a user's credentials."
    ],
    risk: "Low",
    riskScore: 10,
    action: "No action required under normal circumstances. If the login time or username is unfamiliar, verify who had access to the machine.",
    category: "Authentication"
  },
  4625: {
    title: "Failed User Logon Attempt",
    beginnerTitle: "A sign-in attempt did not succeed",
    meaning: "An attempt to log on to an account failed because the authentication credentials were invalid.",
    beginnerMeaning: "A sign-in attempt did not succeed (e.g. incorrect password, wrong username, or restricted account).",
    causes: [
      "User typo in password or username.",
      "An expired password being automatically tried by a saved credential/service.",
      "A brute-force attack (someone trying to guess passwords to break in)."
    ],
    risk: "Medium",
    riskScore: 55,
    action: "If you just mistyped your password, you can ignore this. If you see dozens of failed login attempts for usernames you don't recognize, it indicates a security scan or brute-force attempt. Ensure remote access is disabled or secured.",
    category: "Authentication"
  },
  4720: {
    title: "A User Account Was Created",
    beginnerTitle: "New User Account Created",
    meaning: "A new user account was created in the local security database or Active Directory.",
    beginnerMeaning: "A new login account was created on this computer.",
    causes: [
      "An administrator setting up a new user account.",
      "An installation wizard creating a service account.",
      "An unauthorized attacker creating a 'backdoor' account to maintain access."
    ],
    risk: "High",
    riskScore: 75,
    action: "Verify if you or another administrator created this account. If this account was created without authorization, delete it immediately and scan the system for malware, as this is a common attacker behavior.",
    category: "Account Management"
  },
  4722: {
    title: "A User Account Was Enabled",
    beginnerTitle: "User Account Activated",
    meaning: "A previously disabled user account was enabled, allowing it to sign in again.",
    beginnerMeaning: "An account that was turned off was turned back on.",
    causes: [
      "An administrator activating an account for a returning user.",
      "An attacker re-enabling a dormant account to gain access."
    ],
    risk: "Medium",
    riskScore: 50,
    action: "Confirm if this account reactivation was requested and approved. Inspect subsequent logins from this account.",
    category: "Account Management"
  },
  4724: {
    title: "An Attempt Was Made to Reset an Account Password",
    beginnerTitle: "Password Reset Attempted",
    meaning: "A user or administrator attempted to reset the password for a local or domain account.",
    beginnerMeaning: "Someone tried to change or reset the password for an account.",
    causes: [
      "A user resetting their forgotten password via self-service or admin.",
      "An administrator updating account credentials.",
      "An unauthorized attempt to take over an account by forcing a password change."
    ],
    risk: "Medium",
    riskScore: 60,
    action: "Verify if the password reset was requested by the account owner. If unauthorized, revert the change and secure the account.",
    category: "Account Management"
  },
  1102: {
    title: "The Audit Log Was Cleared",
    beginnerTitle: "Security Log History Cleared",
    meaning: "The Windows Security event log was cleared of all history. This event is always recorded even if logging is disabled.",
    beginnerMeaning: "The security log record history was completely erased.",
    causes: [
      "An administrator clearing logs to free up disk space or reset testing environments.",
      "An attacker attempting to hide their activity and erase evidence of intrusion."
    ],
    risk: "Critical",
    riskScore: 95,
    action: "IMMEDIATELY investigate who cleared the logs. Administrators rarely clear the security logs without backing them up. This is a severe red flag indicating potential tamper activity.",
    category: "Log Tampering"
  },
  4648: {
    title: "A Logon Was Attempted Using Explicit Credentials",
    beginnerTitle: "Sign-in Using Alternate Credentials",
    meaning: "A process attempted to sign in as a user by explicitly specifying that user's credentials (e.g., using 'Run as administrator' or 'runas').",
    beginnerMeaning: "A program or user signed in using a different username/password than the one currently logged in.",
    causes: [
      "Using 'Run as Administrator' to run a program.",
      "Scheduled tasks executing under a specific service account.",
      "An attacker using stolen credentials to pivot to another account."
    ],
    risk: "Low",
    riskScore: 25,
    action: "Verify if you ran a program with elevated privileges or another user account around this time. If unexpected, investigate which program initiated it.",
    category: "Authentication"
  },

  // --- SYSTEM LOGS ---
  10016: {
    title: "DistributedCOM Permission Settings Error",
    beginnerTitle: "Windows Component Permission Issue",
    meaning: "An application tried to start a DCOM server component, but the system's security settings did not grant it permission to do so.",
    beginnerMeaning: "A Windows component permission issue occurred. These are common and often harmless.",
    causes: [
      "Standard Windows components or third-party apps requesting permissions that Windows automatically manages or blocks.",
      "Minor registry configuration mismatches that do not affect system performance."
    ],
    risk: "Low",
    riskScore: 5,
    action: "No action required. These are common, automatic Windows background adjustments and do not impact system stability or speed.",
    category: "Permissions"
  },
  7036: {
    title: "Service Status Change",
    beginnerTitle: "System Service Started/Stopped",
    meaning: "A Windows background service successfully transitioned to a new state (Started or Stopped).",
    beginnerMeaning: "A background system helper program started running or stopped running.",
    causes: [
      "Normal system operations (e.g., Windows Update starting to check for updates, then stopping).",
      "User manually launching or closing an application that relies on background services.",
      "Antivirus or utility software starting up."
    ],
    risk: "Low",
    riskScore: 5,
    action: "No action required. This is standard Windows operational housekeeping.",
    category: "System Services"
  },
  7040: {
    title: "Service Start Type Change",
    beginnerTitle: "Service Startup Setting Changed",
    meaning: "A Windows background service's startup configuration was modified (e.g., from 'Disabled' to 'Demand Start' or 'Auto').",
    beginnerMeaning: "The setting for how a background helper program starts up (e.g. automatic vs. disabled) was changed.",
    causes: [
      "Software installation configuring its required background helpers.",
      "An administrator disabling a service to optimize performance or security.",
      "Malicious software disabling security services (like Windows Defender) to avoid detection."
    ],
    risk: "Medium",
    riskScore: 40,
    action: "Review the service name and the startup state in the details. If a security service was disabled, re-enable it immediately and run an antivirus scan.",
    category: "System Services"
  },
  6005: {
    title: "The Event Log Service Was Started",
    beginnerTitle: "Computer Turned On",
    meaning: "The system event logging service has started. This indicates that the operating system has finished booting up.",
    beginnerMeaning: "Your computer was turned on and Windows started recording events.",
    causes: [
      "The computer was powered on or restarted."
    ],
    risk: "Low",
    riskScore: 5,
    action: "None. Useful for tracking boot history and verifying system uptime.",
    category: "System Status"
  },
  6006: {
    title: "The Event Log Service Was Stopped",
    beginnerTitle: "Computer Shut Down Cleanly",
    meaning: "The system event logging service was stopped. This indicates a normal, graceful shutdown of the computer.",
    beginnerMeaning: "Your computer was shut down cleanly and normally.",
    causes: [
      "User initiated a normal shutdown or restart.",
      "Windows Update rebooted the computer."
    ],
    risk: "Low",
    riskScore: 5,
    action: "None. Useful for checking when the system was shut down.",
    category: "System Status"
  },
  1074: {
    title: "System Shutdown or Restart Initiated",
    beginnerTitle: "Shutdown / Restart Commenced",
    meaning: "The process '{appName}' has requested a system shutdown or reboot, specifying the reason.",
    beginnerMeaning: "The program '{appName}' started shutting down or restarting the computer.",
    causes: [
      "User clicked 'Shut Down' or 'Restart' in the Start Menu.",
      "Windows Update initiating a reboot to apply patches.",
      "An installer restarting the system."
    ],
    risk: "Low",
    riskScore: 10,
    action: "Check the username and process name '{appName}' in the details. If the shutdown was initiated by an unknown process, inspect system tasks.",
    category: "System Status"
  },
  41: {
    title: "Unexpected Restart Detected",
    beginnerTitle: "Unexpected Restart Detected",
    meaning: "The system has rebooted without cleanly shutting down first. This can occur if the system stopped responding, crashed, or lost power unexpectedly.",
    beginnerMeaning: "Your computer shut down in a way Windows did not expect. This can happen because of power loss, a crash, overheating, or a forced shutdown.",
    causes: [
      "Power outage",
      "Driver failure",
      "Hardware issue",
      "System crash"
    ],
    risk: "Medium",
    riskScore: 60,
    action: "Check if this happens repeatedly. Review recent updates or driver changes. Check system temperature.",
    category: "Power Management"
  },

  // --- APPLICATION LOGS ---
  1000: {
    title: "Application Crash Error: {appName}",
    beginnerTitle: "Program Crashed: {appName}",
    meaning: "The application '{appName}' terminated unexpectedly due to an unhandled exception or software failure.",
    beginnerMeaning: "The program '{appName}' you were using broke and closed suddenly.",
    causes: [
      "Programming bugs in the application code.",
      "Incompatibility with the current Windows version or graphics drivers.",
      "Corrupted application files or missing dependencies."
    ],
    risk: "Medium",
    riskScore: 45,
    action: "Try restarting '{appName}'. If it crashes repeatedly, check for updates to that specific software, update your drivers, or try reinstalling the program.",
    category: "App Stability"
  },
  1001: {
    title: "Windows Error Reporting",
    beginnerTitle: "Error Report Logged",
    meaning: "Windows recorded diagnostic information about a crash, hang, or error and sent a report to Microsoft.",
    beginnerMeaning: "Windows saved technical details about a recent crash to help developers fix it.",
    causes: [
      "Triggered automatically after an application crashes (Event 1000) or hangs (Event 1002)."
    ],
    risk: "Low",
    riskScore: 10,
    action: "No direct action required. This event is helpful for software developers to diagnose bugs.",
    category: "App Stability"
  },
  1002: {
    title: "Application Hang: {appName}",
    beginnerTitle: "Program Froze: {appName}",
    meaning: "The application '{appName}' stopped interacting with Windows and became unresponsive to user inputs.",
    beginnerMeaning: "The program '{appName}' stopped responding (froze) and you probably had to wait or close it.",
    causes: [
      "The program is waiting on a slow disk drive, network connection, or hardware component.",
      "An infinite loop or high processing load in the software's code."
    ],
    risk: "Medium",
    riskScore: 35,
    action: "Wait a few moments to see if '{appName}' recovers. If it remains frozen, open Task Manager (Ctrl+Shift+Esc), select '{appName}', and click 'End Task' to force close it.",
    category: "App Stability"
  },
  1026: {
    title: ".NET Runtime Error: {appName}",
    beginnerTitle: "Software Code Error (.NET): {appName}",
    meaning: "The application '{appName}' built on the Microsoft .NET Framework failed due to an unhandled program error.",
    beginnerMeaning: "A software program '{appName}' built with Microsoft's helper tools crashed due to a code error.",
    causes: [
      "Uncaught programming errors in a .NET-based application.",
      "Corrupted .NET Framework installation on Windows."
    ],
    risk: "Medium",
    riskScore: 45,
    action: "Check if there is an update for '{appName}'. Running Windows Update can also resolve core .NET Framework bugs.",
    category: "App Stability"
  },

  // --- NETWORK LOGS ---
  10000: {
    title: "WLAN Network Connection Succeeded",
    beginnerTitle: "Connected to Wi-Fi",
    meaning: "The wireless network adapter successfully established a connection to a wireless network access point.",
    beginnerMeaning: "Your computer successfully connected to a Wi-Fi network.",
    causes: [
      "User manually selecting a Wi-Fi network.",
      "Automatic connection to a previously saved Wi-Fi network when in range."
    ],
    risk: "Low",
    riskScore: 10,
    action: "Verify that the connected Wi-Fi network name (SSID) is trusted, especially in public spaces.",
    category: "Network Connectivity"
  },
  10001: {
    title: "WLAN Network Disconnected",
    beginnerTitle: "Disconnected from Wi-Fi",
    meaning: "The wireless network adapter lost or terminated connection to the wireless network.",
    beginnerMeaning: "Your computer disconnected from Wi-Fi.",
    causes: [
      "Moving out of range of the wireless router.",
      "User manually disconnecting or turning off Wi-Fi.",
      "Router rebooting or temporary wireless interference."
    ],
    risk: "Low",
    riskScore: 10,
    action: "No action required unless the disconnection was unexpected. Reconnect or check your wireless router if signal is poor.",
    category: "Network Connectivity"
  },
  10002: {
    title: "WLAN Network Connection Failed",
    beginnerTitle: "Wi-Fi Connection Failed",
    meaning: "An attempt to connect to a wireless network failed.",
    beginnerMeaning: "Your computer tried to connect to a Wi-Fi network but couldn't.",
    causes: [
      "Incorrect Wi-Fi password (security key).",
      "Wireless network signal is too weak.",
      "Too many devices connected to the router, or router configuration issues."
    ],
    risk: "Medium",
    riskScore: 30,
    action: "Verify that you have entered the correct Wi-Fi password. Move closer to the router or restart the router if it continues to fail.",
    category: "Network Connectivity"
  }
};

// Generic translator for unmapped Event IDs
function translateEvent(event) {
  const eventId = event.Id || event.EventID;
  const source = event.Source || event.SourceName || "Unknown Source";
  const rawMessage = event.Message || event.Description || "No detailed description available.";
  const severityText = event.Severity || event.LevelDisplayName || "Information";
  
  // Try matching via registry first, or check for specific technical term overrides
  let registryMatch = EventRegistry[eventId];
  
  if (!registryMatch) {
    if (source.includes("DistributedCOM") || eventId === 10016) {
      registryMatch = EventRegistry[10016];
    } else if (source.includes("Kernel-Power") || eventId === 41) {
      registryMatch = EventRegistry[41];
    } else if (severityText.toLowerCase().includes("failure") || severityText.toLowerCase().includes("audit failure") || eventId === 4625) {
      registryMatch = EventRegistry[4625];
    }
  }

  // Determine dynamic category classification
  let category = "System";
  const sourceLower = source.toLowerCase();
  const msgLower = rawMessage.toLowerCase();
  
  if (sourceLower.includes("security") || sourceLower.includes("audit") || eventId === 4625 || eventId === 4624 || eventId === 4720 || eventId === 4722 || eventId === 4724 || eventId === 1102 || eventId === 4648) {
    category = "Security";
  } else if (sourceLower.includes("wlan") || sourceLower.includes("network") || sourceLower.includes("tcpip") || sourceLower.includes("dns") || eventId === 10000 || eventId === 10001 || eventId === 10002) {
    category = "Network";
  } else if (sourceLower.includes("power") || sourceLower.includes("disk") || sourceLower.includes("pnp") || sourceLower.includes("kernel-pnp") || sourceLower.includes("hardware") || eventId === 41) {
    category = "Hardware";
  } else if (sourceLower.includes("update") || sourceLower.includes("installer") || eventId === 1074 || eventId === 6005 || eventId === 6006) {
    category = "Updates";
  } else if (sourceLower.includes("application error") || sourceLower.includes("app hang") || sourceLower.includes("runtime") || eventId === 1000 || eventId === 1001 || eventId === 1002 || eventId === 1026) {
    category = "Application";
  }

  if (registryMatch) {
    // Parse dynamic app/process name if possible
    let appName = "A program";
    const appMatch = rawMessage.match(/faulting application name:\s*([a-zA-Z0-9_\-\.]+)/i) || 
                     rawMessage.match(/program\s*([a-zA-Z0-9_\-\.]+)/i) || 
                     rawMessage.match(/application\s*([a-zA-Z0-9_\-\.]+)/i) ||
                     rawMessage.match(/process\s*([a-zA-Z0-9_\-\.\:\\]+)/i) ||
                     rawMessage.match(/process\s*\'([a-zA-Z0-9_\-\.\:\\]+)\'/i) ||
                     rawMessage.match(/process\s*\"([a-zA-Z0-9_\-\.\:\\]+)\"/i);
    if (appMatch && appMatch[1]) {
      const parts = appMatch[1].split('\\');
      appName = parts[parts.length - 1];
    }

    // Determine Ignore parameters for mapped events if not explicitly set
    let canIgnore = registryMatch.canIgnore || "Yes";
    let ignoreReason = registryMatch.ignoreReason || "This is normal, low-threat operating system activity.";
    
    if (eventId === 41) {
      canIgnore = "No";
      ignoreReason = "Unexpected shutdowns may indicate hardware, power, or stability issues.";
    } else if (eventId === 10016) {
      canIgnore = "Usually Yes";
      ignoreReason = "This is a very common Windows permission warning and often has no user impact.";
    } else if (eventId === 7036 || eventId === 6005) {
      canIgnore = "Yes";
      ignoreReason = "This is normal operating system activity.";
    } else if (registryMatch.risk === "High" || registryMatch.risk === "Critical") {
      canIgnore = "No";
      ignoreReason = "This event indicates a significant error or security failure that requires administrative review.";
    } else if (registryMatch.risk === "Medium") {
      canIgnore = "Usually Yes";
      ignoreReason = "This is a precautionary warning. It can be ignored unless you are experiencing system issues.";
    }

    // Deep copy registry match so we can safely inject the parsed dynamic program name
    const match = JSON.parse(JSON.stringify(registryMatch));
    
    // Helper function to recursively search and replace the placeholder
    const replacePlaceholders = (val) => {
      if (typeof val === 'string') {
        return val.replace(/{appName}/g, appName);
      }
      if (Array.isArray(val)) {
        return val.map(item => replacePlaceholders(item));
      }
      return val;
    };

    // Apply replacement
    match.title = replacePlaceholders(match.title);
    match.beginnerTitle = replacePlaceholders(match.beginnerTitle);
    match.meaning = replacePlaceholders(match.meaning);
    match.beginnerMeaning = replacePlaceholders(match.beginnerMeaning);
    match.action = replacePlaceholders(match.action);
    match.causes = replacePlaceholders(match.causes);

    return {
      ...match,
      id: eventId,
      source: source,
      rawMessage: rawMessage,
      severity: severityText,
      timestamp: event.TimeCreated || new Date().toISOString(),
      category: match.category || category,
      confidenceScore: match.confidenceScore || 95,
      canIgnore: canIgnore,
      ignoreReason: ignoreReason
    };
  }
  
  // Fallback dynamic translation for unmapped events
  let risk = "Low";
  let riskScore = 15;
  let canIgnore = "Yes";
  let ignoreReason = "This is normal, low-threat background operating system activity.";

  if (severityText === "Error" || severityText === "Critical" || severityText.toLowerCase().includes("fail")) {
    risk = "High";
    riskScore = 75;
    canIgnore = "No";
    ignoreReason = "Critical faults and application errors should be investigated if they repeat, as they affect system stability.";
  } else if (severityText === "Warning") {
    risk = "Medium";
    riskScore = 40;
    canIgnore = "Usually Yes";
    ignoreReason = "Warnings are precautionary notifications. You can safely ignore them unless you are troubleshooting active issues.";
  }

  // Basic cleaning of source provider
  const readableSource = source.replace(/Microsoft-Windows-/i, "").split('/')[0];
  
  let meaning = `The system component '${source}' reported a message: ${rawMessage.split('.')[0]}.`;
  let beginnerMeaning = `A background system component (${readableSource}) reported an activity: ${rawMessage.split('.')[0]}.`;
  let causes = [
    "Normal background system operations running housekeeping tasks.",
    "A background software application starting or stopping.",
    "Windows running internal health checks or updating active logs."
  ];
  let action = severityText === "Error" || severityText === "Critical" 
    ? "Review the technical details to see which application caused the error and check if that application is running properly."
    : "No action required under normal circumstances. This is a standard system status update.";


  // Smart Dynamic Jargon Translation Parser
  if (msgLower.includes("faulting application name") || msgLower.includes("crash")) {
    let appName = "A program";
    const appMatch = rawMessage.match(/faulting application name:\s*([a-zA-Z0-9_\-\.]+)/i);
    if (appMatch && appMatch[1]) {
      appName = appMatch[1];
    }
    meaning = `The application '${appName}' crashed due to an internal code exception.`;
    beginnerMeaning = `The program '${appName}' stopped working and closed suddenly. This is usually a temporary software glitch.`;
    causes = [
      `A minor code error or bug inside the '${appName}' program.`,
      "A temporary conflict with your computer's memory or antivirus scanner.",
      "Outdated software version or missing Windows updates."
    ];
    action = `Try opening '${appName}' again. If this crash occurs repeatedly, check for updates to that specific software or try reinstalling it.`;
    risk = "Medium";
    riskScore = 55;
    canIgnore = "Usually Yes";
    ignoreReason = "Single app crashes are common and usually don't affect Windows stability unless the crash occurs constantly.";
  }
  else if (msgLower.includes("stopped interacting with windows") || msgLower.includes("apphang")) {
    let appName = "A program";
    const appMatch = rawMessage.match(/program\s*([a-zA-Z0-9_\-\.]+)/i) || rawMessage.match(/application\s*([a-zA-Z0-9_\-\.]+)/i);
    if (appMatch && appMatch[1]) {
      appName = appMatch[1];
    }
    meaning = `The application '${appName}' became unresponsive and hung.`;
    beginnerMeaning = `The program '${appName}' froze and stopped responding to your mouse clicks. Windows had to close it.`;
    causes = [
      "The program is waiting on a slow hard drive or internet connection.",
      "A temporary spike in your computer's processor (CPU) load.",
      "Conflict with your display or graphics card drivers."
    ];
    action = "Wait a few moments to see if the program recovers. If it remains frozen, press Ctrl+Shift+Esc to open Task Manager, click on the frozen program, and click 'End Task'.";
    risk = "Medium";
    riskScore = 50;
    canIgnore = "Usually Yes";
    ignoreReason = "App hangs are normal when multitasking or waiting on slow drives. You can safely ignore this unless your PC freezes entirely.";
  }
  else if (msgLower.includes("permission settings do not grant local activation") || msgLower.includes("dcom") || msgLower.includes("distributedcom")) {
    meaning = "A DistributedCOM component security activation check failed.";
    beginnerMeaning = "A standard Windows security check blocked a background component from starting. This is completely normal and has zero impact on your computer's speed or security.";
    causes = [
      "Standard internal Windows security configurations.",
      "A minor registry settings mismatch that Windows automatically manages."
    ];
    action = "No action required. You can safely ignore this; it is a very common warning that is present on all healthy Windows PCs.";
    risk = "Low";
    riskScore = 5;
    canIgnore = "Usually Yes";
    ignoreReason = "This is a standard administrative permission notice that does not affect your everyday user experience.";
  }
  else if (msgLower.includes("wlan auto-config") || source.includes("WLAN") || msgLower.includes("ssid")) {
    if (msgLower.includes("connected")) {
      meaning = "The WLAN interface successfully negotiated wireless connection.";
      beginnerMeaning = "Your computer successfully connected to your Wi-Fi network.";
      causes = ["You manually selected a network or your computer automatically reconnected to a saved Wi-Fi network."];
      action = "None. Your wireless connection is active and secured.";
      risk = "Low";
      riskScore = 5;
      canIgnore = "Yes";
      ignoreReason = "This is a standard notification that your computer has network access.";
    } else if (msgLower.includes("disconnected")) {
      meaning = "The WLAN interface lost connection to the wireless network.";
      beginnerMeaning = "Your computer disconnected from your Wi-Fi network.";
      causes = [
        "Moving too far away from your Wi-Fi router.",
        "Your Wi-Fi router restarted or experienced a brief drop.",
        "You manually turned off Wi-Fi."
      ];
      action = "If unexpected, check if your router is turned on, or try moving closer to it to establish a stronger signal.";
      risk = "Low";
      riskScore = 15;
      canIgnore = "Yes";
      ignoreReason = "This is a standard status log indicating a change in Wi-Fi state.";
    } else {
      meaning = "Wi-Fi connection attempt did not succeed.";
      beginnerMeaning = "Your computer tried to connect to a Wi-Fi network but could not establish a connection.";
      causes = [
        "Incorrect Wi-Fi password entered.",
        "Weak signal or interference from walls.",
        "The Wi-Fi router is overloaded with too many connected devices."
      ];
      action = "Double-check your Wi-Fi password. If it still fails, restart your router or move closer to it.";
      risk = "Medium";
      riskScore = 30;
      canIgnore = "Usually Yes";
      ignoreReason = "This is a warning log. You can ignore it if your internet is working now.";
    }
  }
  else if (msgLower.includes("shutdown") || msgLower.includes("restart") || msgLower.includes("power-off")) {
    meaning = "A system restart or shutdown request was initiated.";
    beginnerMeaning = "Your computer started shutting down or restarting.";
    causes = [
      "You clicked Shut Down or Restart in the Windows Start Menu.",
      "Windows Update rebooted your system to install updates.",
      "An installer requested a restart to finish setting up a program."
    ];
    action = "No action required. If your computer restarted without your input, check if Windows Update is running.";
    risk = "Low";
    riskScore = 10;
    canIgnore = "Yes";
    ignoreReason = "This is normal operating system activity during power cycles.";
  }
  else if (msgLower.includes("kernel-power") || msgLower.includes("rebooted without cleanly shutting down")) {
    meaning = "The system has rebooted without cleanly shutting down first.";
    beginnerMeaning = "Your computer lost power or crashed suddenly, causing Windows to restart unexpectedly.";
    causes = [
      "A temporary power outage or unplugged power cable.",
      "Holding down the physical power button to force a reset.",
      "A severe hardware issue, faulty power supply, or component overheating."
    ];
    action = "Check if this happens repeatedly. Ensure your PC vents are free of dust, and review recent driver updates.";
    risk = "Critical";
    riskScore = 90;
    canIgnore = "No";
    ignoreReason = "Unexpected shutdowns indicate power or hardware issues and can lead to data corruption.";
  }

  // Dynamic human-friendly title classification to replace Event ID and Provider jargon
  let friendlyTitle = "System Activity Notification";
  let friendlyBeginnerTitle = "System Activity Notification";

  if (category === "Application") {
    if (severityText === "Error" || severityText === "Critical" || severityText.toLowerCase().includes("fail")) {
      friendlyTitle = "Application Stability Crash";
      friendlyBeginnerTitle = "Program Stopped Working";
    } else if (severityText === "Warning") {
      friendlyTitle = "Application Configuration Alert";
      friendlyBeginnerTitle = "Program Warning Alert";
    } else {
      friendlyTitle = "Application Task Activity";
      friendlyBeginnerTitle = "Program Task Started";
    }
  } else if (category === "Security") {
    if (severityText.toLowerCase().includes("fail")) {
      friendlyTitle = "Blocked Security Action";
      friendlyBeginnerTitle = "Security Access Denied";
    } else {
      friendlyTitle = "Security Logged Activity";
      friendlyBeginnerTitle = "Security Check Passed";
    }
  } else if (category === "Network") {
    if (severityText === "Error" || severityText === "Critical" || severityText === "Warning") {
      friendlyTitle = "Network Connection Issue";
      friendlyBeginnerTitle = "Temporary Internet Drop";
    } else {
      friendlyTitle = "Network State Shift";
      friendlyBeginnerTitle = "Network Connection Update";
    }
  } else if (category === "Hardware") {
    if (severityText === "Error" || severityText === "Critical") {
      friendlyTitle = "Hardware Component Alert";
      friendlyBeginnerTitle = "Device Alert Detected";
    } else {
      friendlyTitle = "Hardware Component Update";
      friendlyBeginnerTitle = "Device Connected";
    }
  } else if (category === "Updates") {
    friendlyTitle = "Windows Update Shift";
    friendlyBeginnerTitle = "System Update Task";
  } else { // System Category
    if (severityText === "Error" || severityText === "Critical") {
      friendlyTitle = "Critical System Notification";
      friendlyBeginnerTitle = "Critical PC Alert";
    } else if (severityText === "Warning") {
      friendlyTitle = "System Precautionary Alert";
      friendlyBeginnerTitle = "PC Precautionary Notice";
    } else {
      friendlyTitle = "System Housekeeping Activity";
      friendlyBeginnerTitle = "PC Housekeeping Completed";
    }
  }

  return {
    id: eventId,
    source: source,
    title: friendlyTitle,
    beginnerTitle: friendlyBeginnerTitle,
    meaning: meaning,
    beginnerMeaning: beginnerMeaning,
    causes: causes,
    risk: risk,
    riskScore: riskScore,
    action: action,
    category: category,
    rawMessage: rawMessage,
    severity: severityText,
    timestamp: event.TimeCreated || new Date().toISOString(),
    confidenceScore: 65,
    canIgnore: canIgnore,
    ignoreReason: ignoreReason
  };
}

// Export for Node and Browser environments
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { EventRegistry, translateEvent };
} else {
  window.EventRegistry = EventRegistry;
  window.translateEvent = translateEvent;
}
