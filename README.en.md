English | [日本語](README.md)

# forestMind 🌲

[![Live Web Demo](https://img.shields.io/badge/Live%20Demo-GitHub%20Pages-10b981?style=for-the-badge&logo=github)](https://youichi-nakajima.github.io/forestMind/)
[![Download Windows](https://img.shields.io/badge/Download-Windows%20v2.6.0-0ea5e9?style=for-the-badge&logo=windows)](https://github.com/youichi-nakajima/forestMind/releases/latest)
[![License: MIT](https://img.shields.io/badge/License-MIT-64748b?style=for-the-badge)](LICENSE)

A modern **FreeMind 1.0.1 compatible** mind map editor. Running both in the browser and as an **Electron desktop app**, it lets you manage, search, and link multiple maps as a "Forest", and replay the growth of your ideas with sound and animation via **Presentation Mode**.

- **[🚀 Try Live Web Demo](https://youichi-nakajima.github.io/forestMind/)** — no install required, runs right in your browser
- **[📦 Download Windows App (v2.6.0)](https://github.com/youichi-nakajima/forestMind/releases/latest)** — NSIS installer (`.mm` file association) & portable executable
- Built with React 19 + TypeScript + Vite (with Electron packaging for Windows desktop)
- **Bilingual UI (English & Japanese)**: auto-detects OS/browser locale with an `Auto / English / 日本語` switcher in the About modal
- Web version stores data locally in `localStorage` without any server; Desktop version reads and writes local `.mm` files directly
- Full round-trip compatibility with existing FreeMind / Freeplane `.mm` files (including `.mm` file association)

### ▶️ Thought Replay Demo (`F5` + Dark Mode + Spotlight)

![Thought Replay Presentation Demo](docs/screenshots/thought-replay-demo.gif)

### 📸 Screenshots

| Mind Map Editor (Light Mode) | Forest Knowledge Graph (6 Species & Season Colors) |
| --- | --- |
| ![Mind Map Editor](docs/screenshots/editor-en.png) | ![Forest Overview Graph](docs/screenshots/forest-graph-en.png) |

| Cross-Forest Tasks & Kanban Board |
| --- |
| ![Cross-Forest Tasks Kanban](docs/screenshots/forest-tasks-en.png) |

---

## ✨ Key Features

### 💾 Auto-Save & External Conflict Detection (v2.6.0)

- **Auto-Save Toggle in About Modal**: Open the About modal from the top-left `forestMind` logo (or `Ctrl+,`) to toggle **Auto-save (ON by default)** alongside the language switcher (`Auto` / `English` / `日本語`)
- **Desktop Auto-Save**: Automatically saves linked `.mm` files after editing stops (1.5 s debounce), on tab switch, on window blur, and before closing tabs or quitting (with Undo history expanded to 100 entries)
- **External Change Conflict Detection**: Tracks SHA-256 content hashes at load and save time; if a file was modified externally (e.g., via cloud sync or another app), saving halts and offers **Reload Latest from Disk**, **Save As New File**, or **Overwrite with Local Changes**
- **Editing Improvements**: Switch root child nodes (depth 1) between left and right subtrees with `Alt + ← / →`, and clicking the canvas background while editing node text now commits your edit instead of discarding it

### 🔎 Switchable Right Side Panel — Properties / Search & Link Actions (v2.5.0)

- **Search While Editing**: Switch the right side panel between **Properties** and **Search** tabs. Selecting a node on the canvas while on the Search tab keeps the Search tab open so you can link nodes without losing context
- **One-Click Link & Open Actions**: Each result provides **Root link**, **Node link** (combined on root nodes), and **Open** buttons. Opening a hit keeps the search panel and results intact for effortless browsing
- **Link Apply Mode Toggle**: Switch anytime between **Set on selected** (replace the selected node's link) and **Add as child** (append a new linked child node under the selected node); your preference is persisted
- **Detailed Search Modal Preserved**: Click the folder-search icon inside the side search panel whenever you need the full table view, sorting, or CSV export modal

### 📥 iThoughts (`.itmz`) Import & File Drag-and-Drop (v2.4.0)

- **Read-Only iThoughts Import**: Open `.itmz` mind maps created in iThoughts (Windows / macOS / iOS) via the Open dialog, window drag-and-drop, or command-line launch (supported on both Desktop and Web)
- **Safe `.mm` Save Flow**: Imported `.itmz` maps open as unsaved tabs detached from the original `.itmz` path so the source file is never overwritten, suggesting `<original name (Unicode NFC normalized)>.mm` when saving (handling macOS/iOS NFD filenames cleanly)
- **Rich Structure Mapping**: Preserves topic hierarchy (including floating, callout, and summary topics), depth-1 left/right side positioning, folded state, background colors (`#AARRGGBB` / `#RRGGBB`), timestamps, mapped icons (`tick` / `cross` / `hand-thumb-up` / `smiley_sad`), boundaries (clouds), relationships (arrow links), notes, and links while safely ignoring unsupported elements
- **Window File Drag-and-Drop**: Drag and drop `.mm`, `.xml`, `.md`, `.txt`, or `.itmz` files directly onto the app window to open them (on Desktop, dropping `.mm` files preserves the file path for direct `Ctrl+S` overwrite saving and Recent Files history)

### 🌐 Bilingual UI — English & Japanese (v2.3.0)

- **Automatic Locale Detection**: launches in Japanese on Japanese OS/browser locales and in English otherwise
- **In-App Switcher**: switch between **`Auto`**, **`English`**, and **`日本語`** anytime inside the About modal (`forestMind` logo on the top-left toolbar) to keep the toolbar uncluttered
- **Bilingual `.mm` Task Attributes**: recognizes both English (`Status` / `Priority` / `Due` + `Todo` / `In Progress` / `Waiting` / `Done`, `High` / `Medium` / `Low`) and Japanese (`ステータス` / `優先度` / `期限` + `未着手` / `進行中` / `確認待ち` / `完了`, `高` / `中` / `低`) attributes seamlessly; preserves existing node attribute language on edit and writes new attributes in the active UI locale
- **Language-Specific Templates & Welcome Map**: 7 built-in templates and the initial welcome map automatically match your selected language (`{{weekday}}` expands to `Sun`–`Sat` in English or `日`–`土` in Japanese)
- **Localized Desktop Dialogs & Installer**: Electron native dialogs (save confirmation, Trash warnings, errors) and the Windows NSIS installer follow the active language automatically

### 📝 Mind Map Editing

- Auto-balanced left/right layout around the root node with smooth Bezier branch rendering
- Keyboard-first fast node creation, editing, and navigation ([Keyboard Shortcuts](#-keyboard-shortcuts))
- **Copy / Cut / Paste** (`Ctrl+C` / `Ctrl+X` / `Ctrl+V`): supports internal subtree cloning as well as pasting external Markdown bullet lists directly into a tree
- **Quick Duplicate** (`Ctrl+D`): clone the selected subtree right below itself
- **Keyboard Reordering & Side Switching** (`Alt+↑` / `Alt+↓`, `Alt+←` / `Alt+→`): reorder sibling nodes or move depth-1 root children between left and right without touching the mouse
- **Drag & Drop Visual Guide**: highlights the drop target with a badge and glow to prevent mistakes
- **Dark Theme**: one-click toggle between light and dark modes from the toolbar (🌙 / ☀️)
- **Quick Styling, Icons, Attribute Tags & Due Dates**: press `1`–`6` to apply/toggle color presets (`0` to clear), `Alt+1`–`9` for built-in icons, or `Q` / `Ctrl+K` to open the floating palette for priority/status attribute tags and due date presets (`Today` / `Tomorrow` / `+7 days` / date picker / clear) across single or `Ctrl+Click` multi-selected nodes (with automatic high-contrast dark mode rendering)
- **Node Context Menu & Node Link Copy**: right-click any node (or press `Shift+F10`) for quick editing, cloning, focus, styling, and **"Copy Link to This Node"** (`.mm#NODE_ID` or `forest://TAB_ID#NODE_ID`) to jump directly to specific nodes
- **In-Map Spotlight Filter (`Ctrl+Shift+L`)**: filter nodes by quick color, icon, and priority/status attributes, highlighting matches and ancestor paths while dimming others (with `+N` hidden-match badges on folded branches and next/prev jump)
- **Focus Mode / Branch Hoist (`Ctrl+Shift+F`)**: temporarily hoist the selected branch as the root for distraction-free editing, with a top breadcrumb bar to step back to any ancestor or exit (`Esc`)
- **Interactive Minimap & Fit to Screen (`Ctrl+0`)**: overview minimap in the bottom-right corner with click/drag navigation and one-key fit-to-screen
- **Note Popover**: hover or click note icons to preview HTML / simple Markdown notes, with quick edit and delete actions
- **Unsaved Indicator (`*`) & Close Confirmation**: marks dirty tabs with `*` and prompts to save before closing tabs or exiting the app
- **Smooth New-Node Editing**: editing a newly created placeholder node automatically clears the default text (and pressing `Esc` right after creating a node deletes it and cancels cleanly)
- **Desktop Direct File I/O**: `Ctrl+S` to save / save-as, remembers the last-used folder in Open/Save dialogs, and opens `.mm` files on double-click from Explorer into tabs
- Expand / collapse, expand all / collapse all, Undo / Redo, infinite canvas panning & zooming (25%–300%), and in-map keyword search
- **About Modal**: click `forestMind` on the top-left toolbar to view version details, copy runtime environment info, check license info, and access GitHub / Buy Me a Coffee links

### 🎨 Node Properties Panel

Edit details of the selected node in the **Properties** tab of the right-side panel (switchable with the **Search** tab as of v2.5.0):

| Property | Description |
| --- | --- |
| Text | Node label |
| Style | Text color, background color, font size, bold / italic |
| Link | URL or local `.mm` / `.md` file path (relative path picker via `Browse .mm` in Desktop) |
| Note | Detailed note attached to the node (with popover preview) |
| Cloud | Trapezoidal / convex cloud enclosure around a subtree |
| Arrow Links | Cross-node relationship arrows |
| Icons | Built-in FreeMind icons (✅ ❌ 🚩 ⭐ 💡 🚀 ✏️ 🌲 📁 ❓ 🔖 📎, etc.) |
| Attributes | Arbitrary Key-Value pairs |

### 🌳 Multi-Tab, Forest View & Forest Overview Map (v2.0.0)

- Edit multiple mind maps simultaneously in tabs
  - **Drag-and-drop reordering**: rearrange open tabs with a visual drop indicator (tab order is persisted)
  - **Pin-to-lock tabs**: click a tab's left icon to pin it on the left and hide the close button to prevent accidental closing (pinned state is persisted)
  - **Tab Context Menu**: right-click any tab to pin/unpin, close, open **Related Overview** for that map, or safely move a saved `.mm` file to the OS Trash/Recycle Bin
- **Forest Folders (Workspaces) & Recent Files**: bookmark up to 12 frequently used `.mm` directories for one-click browsing and scoped search, plus quick access to up to 15 recently opened `.mm` files from both the toolbar dropdown and Forest View
- **Safe Map Deletion (OS Trash / Recycle Bin)**: move saved `.mm` files to the OS Trash from Forest View cards, the Overview Inspector, or the tab context menu, with unsaved-changes and incoming backlink warnings plus automatic tab, recent-file, and folder cleanup
- **Branch Split & Merge**: extract a large branch (or currently focused subtree) into a new standalone `.mm` file or tab via the context menu (updating the origin node with a relative `.mm` / `forest://` link, with optional branch collapse), or merge another open tab / external `.mm` file cleanly under any node with automatic ID remapping
- **Tree-to-Tree Portal Preview (Ghost Nodes)**: toggle inline read-only ghost subtree previews right on the canvas for nodes linking to external `.mm` (`#NODE_ID` supported) or `forest://` maps, enclosed in a dashed portal container with one-click jump to open in its own tab
- **Forest View (`Cards` / `Graph` / `Tasks`)**:
  - **Cards View**: node count, max depth, main topic preview, and deduplicated cross-search across open tabs and active Forest Folders
  - **Forest Overview Map** (toggled inside Forest View or via `Ctrl+Shift+G`): **6 botanical tree SVG species** classified by scale/depth/hub links, 4-stage rolling **Season Colors** (this week / this month / this year / older than 1 year in deep maple red, using XML timestamps or OS file mtime), 2D great-forest layout with topographic ridge waves, fullscreen mode (`F` / `Esc`), smooth pan & cursor-anchored wheel zoom, **Full Forest vs. Related Network** scope toggle (with one-click entry from the map toolbar or tab context menu), active Forest Folder clear chip, and a right-side inspector panel
    - **Auto-Discovery of Unopened Related Maps (v2.2.0 / v2.4.1)**: in the Desktop app, unopened `.mm` link targets are automatically loaded recursively (`🔗` icon), and Related Overview safely scans the matching registered Forest Folder or lightweight same-folder context (read-only, without altering write permissions or recent files) to surface backlinks from unopened files. In **v2.4.1**, **All** scope also auto-loads all registered Forest Folders with a toolbar folder selector (**All Forest Folders** / individual folder / **Open tabs only**) and rescan button

### 🧩 Map Templates & Forest `_templates/` Sync (v2.1.0)

- **Unified Map Creation**: open the template gallery from the tab bar `+` button, Forest View "New Map", or `Ctrl+Shift+N`, and press `Enter` to create immediately from the selected template (default: Blank Map)
- **7 Built-in Templates**: Blank Map, Project Plan / WBS, Meeting Minutes, Retrospective (KPT), Issue Analysis / Brainstorm, Reading / Study Notes, and Decision / Comparison (aligned with quick colors, icons, and priority/status attributes)
- **Per-Forest `_templates/` Sync (Plain `.mm` Files)**:
  - Save and load templates as plain FreeMind `.mm` files under each registered Forest Folder's `_templates/` directory for effortless cloud/Git sync per workspace
  - `_templates/` subdirectories are automatically excluded from normal Forest Overview and cross-folder search scans
  - Switch between Forest Folders, reload, open template `.mm` files for direct editing (`Ctrl+S`), or safely move them to the OS Trash from the gallery (falls back to in-app storage when no Forest Folder is configured or on Web)
- **Save Custom Templates & Groups**: save the whole map or a selected branch with an icon, description, and group (either a preset category or a custom group name), and filter by group tabs in the gallery
- **Insert Template as Branch**: insert any template subtree under the selected node from the node context menu (with an option to include/exclude the template root, undoable via `Ctrl+Z`)
- **Placeholder Auto-Expansion & ID Remapping**: automatically expands `{{date}}`, `{{datetime}}`, `{{time}}`, `{{year}}`, `{{month}}`, `{{day}}`, `{{weekday}}`, and `{{title}}` in node text, notes, and attributes while remapping all node IDs uniquely
- **Recent Usage Sorting**: persists template usage history and automatically floats recently used templates to the top with a recent-use badge

### ✅ Cross-Forest Tasks View & Due Dates (v2.2.0)

- **Quick Access**: toggle via the Forest View **`Tasks`** tab (with an incomplete task count badge) or **`Ctrl+Shift+T`**
- **Attribute-Tagged Task Extraction**: Automatically scans all registered Forest Folders when opened, collecting and deduplicating nodes tagged with `Status` / `Priority` / `Due` (and Japanese equivalents `ステータス` / `優先度` / `期限`) across all open tabs and multiple Forest Folders (icon-only nodes are skipped)
- **List & 4-Column Kanban Board**: switch between List view and a drag-and-drop Kanban board (`Todo` / `In Progress` / `Waiting` / `Done`)
- **Filters & Sorting**: keyword search, incomplete-only toggle, status, priority, due date filter (all / overdue / today / within 7 days / has due date), map filter, and sorting (due date / priority / modified / map)
- **Inline Editing & Direct `.mm` Save**: update completion, status, priority, and due date directly from the list; in the Desktop app, changes to unopened Forest Folder `.mm` files are saved directly to disk (with one-click jump to the source map & node)
- **Due Date Editing**: quickly set `Due` using `Today`, `Tomorrow`, `+7d`, date picker, or clear in the Quick Style Palette (`Q` / `Ctrl+K`) and Node Properties Panel

### ▶️ Presentation Mode (Thought Replay)

Replay how your mind map grew node-by-node with animation. Press `F5` to start/stop.

- **3 Playback Orders**:
  - **Topic Order**: depth-first traversal
  - **Level Order**: breadth-first traversal
  - **Chronological Order**: sorted by node `CREATED` timestamp
- **Cinema Fullscreen (`F`)**: fades out toolbars and tabs for distraction-free presenting
- **Spotlight (`L`)**: highlights the active path from root to current node while dimming other branches
- **Smart Auto-Center (`C`)**: smoothly frames the newly revealed node and its parent
- **Playback Speed**: 0.5s / 1s / 2s / 3.5s / 5s per step, plus seek bar
- **Bubble Pop Sound (`M`)**: synthesized via Web Audio API (no external audio files), ascending along a pentatonic scale by node depth

### 🔍 Local Folder Search

Scan a local folder recursively to search across `.mm` files:

- Recursive folder scan (native folder dialog on Desktop, File System Access API with fallback folder picker on Web)
- Case-insensitive keyword search with automatic numeric character reference decoding
- Breadcrumb path display (`Parent > Child > Target`)
- Filter by modified date range and icons
- Sort results, double-click to open the map and jump directly to the node
- Export search results to CSV (UTF-8 with BOM for Excel)

### 💾 Import / Export

| Format | Import | Export | Notes |
| --- | :---: | :---: | --- |
| FreeMind (`.mm`) | ✅ | ✅ | Round-trips hierarchy, colors, styles, fonts, icons, links, notes, attributes, clouds, and arrow links |
| iThoughts (`.itmz`) | ✅ | — | Read-only import (opens as an unsaved tab without overwriting the original file; saves as `.mm`) |
| Markdown (`.md`) | ✅ | ✅ | Builds hierarchy from `#` headings and indented `-` / `*` / `+` lists |
| SVG (`.svg`) | — | ✅ | Exports current mind map as vector graphics |
| PNG (`.png`) | — | ✅ | Exports current mind map as a high-resolution raster image |

> [!NOTE]
> `.mm` export encodes non-ASCII characters as hexadecimal numeric character references (`&#xXXXX;`), matching FreeMind 1.0.1 for clean compatibility with FreeMind / Freeplane.

---

## ⌨️ Keyboard Shortcuts

### Node Creation & Editing

| Shortcut | Action |
| --- | --- |
| `Tab` / `Insert` | Add child node |
| `Enter` | Add sibling node |
| `Ctrl` + `C` / `X` / `V` | Copy / Cut / Paste (Markdown supported) |
| `Ctrl` + `D` | Duplicate selected node |
| `Alt` + `↑` / `↓` | Move sibling node up / down |
| `F2` / Double-click | Inline text edit |
| `Esc` (right after creation) | Delete newly created node and cancel |
| `Delete` / `Backspace` | Delete selected node |
| Drag & Drop | Reparent node |
| Right-click / `Shift` + `F10` | Open node context menu (copy node link, etc.) |

### Quick Styling, Icons & Tags

| Shortcut | Action |
| --- | --- |
| `1` – `6` | Apply / toggle quick color preset |
| `0` | Clear node colors |
| `Alt` + `1` – `9` | Toggle built-in FreeMind icon |
| `Alt` + `0` | Clear all node icons |
| `Q` / `Ctrl` + `K` | Toggle floating quick style palette (colors, icons, tags, due date) |
| `Ctrl` + Click | Multi-select / deselect nodes |

### Navigation & View

| Shortcut | Action |
| --- | --- |
| `↑` / `↓` | Move between sibling nodes |
| `→` / `←` | Move to child / parent node |
| `Space` | Fold / unfold node |
| `Ctrl` + `Shift` + `F` | Toggle Focus Mode (Hoist) on selected branch |
| `Ctrl` + `Shift` + `G` | Toggle Forest Overview Map |
| `Ctrl` + `Shift` + `T` | Toggle Cross-Forest Tasks View (List / Kanban Board) |
| `Ctrl` + `Shift` + `N` | Create new map / open template gallery |
| `F` / `Esc` (in Overview Map) | Toggle / exit fullscreen view |
| `Ctrl` + `0` | Fit map to screen |
| `Ctrl` + `S` | Save / Save As (Desktop) |
| Drag background | Pan canvas |
| Mouse wheel | Zoom in / out |

### History & Search

| Shortcut | Action |
| --- | --- |
| `Ctrl` + `Z` / `Ctrl` + `Y` | Undo / Redo |
| `Ctrl` + `F` | Focus in-map search |
| `Enter` / `Shift` + `Enter` | Jump to next / previous match |
| `Ctrl` + `Shift` + `L` | Toggle in-map spotlight filter bar |

### Presentation Mode

| Shortcut | Action |
| --- | --- |
| `F5` | Start / stop presentation |
| `Space` | Play / pause |
| `→` / `↓` | Next step |
| `←` / `↑` | Previous step |
| `Home` | Jump to first step |
| `F` | Toggle cinema fullscreen |
| `L` | Toggle spotlight |
| `C` | Toggle auto-center |
| `M` | Mute / unmute sound |
| `Esc` | Exit presentation / fullscreen |

---

## 🚀 Setup

### Prerequisites

- Node.js 18+ (20 LTS+ recommended)
- Modern browser (Chrome / Edge recommended)

### Install & Run

```bash
# Install dependencies
npm install

# Start web dev server
npm run dev
```

> [!TIP]
> On Windows PowerShell, if script execution policy blocks `npm`, use `npm.cmd` instead (e.g. `npm.cmd run dev`).

### Available Scripts

| Command | Description |
| --- | --- |
| `npm test` | Run unit tests (Vitest) |
| `npm run build` | Type-check and build production bundle (`dist/`) |
| `npm run preview` | Preview production build locally |
| `npm run lint` | Run ESLint static analysis |
| `npm run electron:dev` | Launch Electron desktop app in dev mode |
| `npm run electron:start` | Build and launch Electron desktop app |
| `npm run electron:build` | Build Windows NSIS installer and portable executable into `release/` |

---

## 🛠 Tech Stack

- [React 19](https://react.dev/) / [TypeScript 5.7](https://www.typescriptlang.org/)
- [Vite 6](https://vite.dev/)
- [Electron 45](https://www.electronjs.org/) + [electron-builder](https://www.electron.build/)
- [Vitest 5](https://vitest.dev/) + [happy-dom](https://github.com/capricorn86/happy-dom)
- [ESLint 9](https://eslint.org/) + typescript-eslint + eslint-plugin-react-hooks
- [lucide-react](https://lucide.dev/)
- [fflate](https://github.com/101arrowz/fflate) (ZIP extraction for `.itmz` import)
- Web Audio API, File System Access API

## 📖 User Guide

An end-user guide is available in English ([USER_GUIDE.en.md](USER_GUIDE.en.md) / PDF: [USER_GUIDE.en.pdf](USER_GUIDE.en.pdf)) and Japanese ([USER_GUIDE.md](USER_GUIDE.md) / PDF: [USER_GUIDE.pdf](USER_GUIDE.pdf)).

## ☕ Support

If you find **forestMind** helpful, buying a coffee is greatly appreciated and motivates further development:

- ☕ **Buy Me a Coffee**: https://buymeacoffee.com/youichinakq

## 📄 License

[MIT License](LICENSE)
