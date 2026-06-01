# ⚡ BetterEV — Reassuring & Beautiful Windows Event Viewer

**BetterEV** is a modern, state-of-the-art Electron desktop application designed to translate noisy, intimidating Windows system alerts and diagnostics into plain, comforting, and actionable everyday language. 

By replacing system alert anxiety with crystal-clear explanations and an elegant Obsidian Black aesthetic, BetterEV helps both power users and beginners understand exactly what their PC is doing behind the scenes.

---

## ✨ Key Features

### 🛡️ Deep Jargon-Free Beginner Mode
* **Anxiety-Free Explanations:** Instantly translates technical Windows event metadata into plain English. 
* **Smart Vocabulary Mapping:** Cryptic terms are simplified automatically:
  * *DistributedCOM (DCOM)* $\rightarrow$ **Windows System Helper**
  * *Registry configuration mismatch* $\rightarrow$ **Standard background adjustment**
  * *Authentication credentials* $\rightarrow$ **Password or username**
  * *Unhandled exception / Exception code* $\rightarrow$ **Temporary programming error**
  * *Graphics card drivers* $\rightarrow$ **Screen control software**
  * *Task Manager* $\rightarrow$ **The Windows program controller**

### 🎨 State-of-the-Art Obsidian Black UI
* **Harmonious Palette:** Custom Obsidian Black tones combined with glowing status indicators.
* **Header-Level Classifications:** Sleek, high-contrast pills (`❌ DO NOT IGNORE` or `✅ SAFE TO IGNORE`) and detailed risk levels are grouped neatly next to log names.
* **Fluid Micro-Animations:** Clean sidebar transition states and responsive card hover layouts for a premium desktop experience.

### 📂 Specialized Categorized Logging Views
* **Updates & Patches:** Monitors critical OS package statuses and diagnostic logs.
* **Hardware & Devices:** Tracks storage drives, USB connect/disconnect triggers, and display settings.
* **Healthy Operations:** A low-noise stream showing everyday background optimization checks.
* **Reassuring Empty States:** When your system is in perfect shape and a category returns `0` warnings, BetterEV renders beautiful, custom-tailored green success shields (`🟢 ALL SYSTEMS OPTIMAL`) to assure you everything is operating perfectly.

---

## 🚀 Getting Started

### Prerequisites
* [Node.js](https://nodejs.org/) (v16 or higher recommended)
* Git (optional, for version tracking)

### Running Locally
To launch the application in development mode on your machine:

1. **Clone or locate the repository:**
   ```bash
   cd c:\Users\santh\OneDrive\Desktop\BetterEV
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Start the application:**
   ```bash
   npm start
   ```

---

## 📦 Native Desktop Packaging (Start Menu & Windows Search)

Rather than running as a portable loose folder, BetterEV is equipped with a native installer compiler to register the app officially inside Windows.

### How to compile the Installer:
Run the packaging command:
```bash
npm run package
```

### The Result:
A premium installation setup executable is automatically generated in your workspace:
* **Standalone Windows Installer:** `dist/BetterEV Setup 1.0.0.exe`

Running this setup registers BetterEV natively inside the Windows Programs list, places a shortcut on your Desktop, and integrates it directly into your **Start Menu**. **You can now find BetterEV instantly inside your Windows Search bar just by searching "betterev"!**

---

## 🛠️ Tech Stack & Architecture

* **Framework:** Electron (HTML5, Javascript, preload secure scripts)
* **Styling:** Vanilla CSS (curated Obsidian design system)
* **Log Registry:** Extensible static data registry mapping log states to custom recommendations.
