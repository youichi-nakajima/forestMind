English | [日本語](USER_GUIDE.md)

# forestMind User Guide 🌲

**forestMind** is a desktop and web mind map editor compatible with **FreeMind 1.0.1 (`.mm`)**.
Work across multiple maps in tabs, link `.mm` files together as a "Forest", track attribute-tagged tasks across your workspace, and replay how your ideas grew with animation and sound in **Presentation Mode**.

---

## 1. Installation & Setup

### Installing on Windows
1. Double-click `forestMind Setup x.x.x.exe` to start the installer.
2. Follow the wizard prompts to choose an installation folder and complete setup. The installer automatically displays in Japanese on Japanese Windows and in English on other locales.
3. Launch **forestMind** from the Desktop or Start Menu shortcut.

> [!NOTE]
> Windows SmartScreen ("Windows protected your PC") may appear on first launch. Click **More info** → **Run anyway** to continue.

### `.mm` File Association
The installer registers forestMind for `.mm` files. If another app (such as FreeMind or a text editor) is already set as the default, you can switch it:

1. **Right-click** any `.mm` file → **Open with** → **Choose another app**
2. Select **forestMind** and click **Always**

Afterward, double-clicking any `.mm` file in File Explorer opens it directly in forestMind (in a new tab if forestMind is already running).

---

## 2. File Operations & Saving

- **Open**: Click **Open** on the toolbar to open `.mm`, `.md` (Markdown), or **`.itmz` (iThoughts)** files. You can also **drag and drop** `.mm`, `.md`, or `.itmz` files directly onto the app window (on Desktop, dropped `.mm` files keep their link to the original file for direct `Ctrl + S` saving and Recent Files history, while `.itmz` files open as unsaved tabs so originals are never overwritten). The Open and Save dialogs remember the last folder you used.
- **Importing iThoughts (`.itmz`) (v2.4.0)**: Read-only import is supported. Opening an `.itmz` file displays a toast notification and creates an unsaved tab detached from the original `.itmz` path so the source file is never overwritten. When saving, `<original filename (Unicode NFC normalized)>.mm` is suggested automatically. Hierarchy, depth-1 left/right placement, fold state, colors, icons, clouds, relationships (arrow links), notes, and links are imported while unsupported elements are safely skipped.
- **Auto-Save & External Conflict Detection (v2.6.0)**:
  - Open the **About** modal from the top-left **forestMind** logo (or press `Ctrl + ,`) to toggle **Auto-save** (ON by default).
  - On Desktop, linked `.mm` files are automatically saved after editing stops (1.5 s), when switching tabs, on window blur, and before closing tabs or quitting (Undo history is expanded to 100 entries).
  - If a file changed externally after load or last save (for example via cloud sync or another editor), saving pauses and prompts you to **Reload Latest from Disk**, **Save As New File**, or **Overwrite with Local Changes**.
- **Save (`Ctrl + S`)**:
  - Tabs already linked to a file overwrite it directly.
  - New maps open the **Save As** dialog.
- **Unsaved Indicator (`*`)**: Tabs with unsaved changes show an asterisk `*` beside the title.
- **Close Confirmation**: Closing a dirty tab or quitting the app displays a **Save / Don't Save / Cancel** confirmation dialog.
- **Delete Safely (Move to Trash)**: Saved `.mm` files can be safely moved to the **OS Trash / Recycle Bin** from Forest Overview cards, the Graph Inspector, or the tab right-click menu. Confirmation dialogs warn about unsaved changes and incoming backlinks, and the app automatically cleans up open tabs, recent files, and folder lists.
- **Export**: Export your map as FreeMind (`.mm`), Markdown (`.md`), SVG image, or high-resolution PNG image.

---

## 3. Core Editing & Features

### Creating & Editing Mind Maps
- **Add Nodes**: Press `Tab` or `Insert` to add a child node, or `Enter` to add a sibling node.
- **Edit Text**: Start typing right after creating a node (press `Esc` while editing a brand-new node to remove it and cancel). Press `F2` or double-click an existing node to edit it (default placeholder text `New Node` / `新規ノード` clears automatically).
- **Copy / Paste / Duplicate**: Supports `Ctrl+C` / `Ctrl+X` / `Ctrl+V`. Pasting a Markdown bullet list automatically converts it into tree nodes. Press `Ctrl+D` to duplicate a subtree right below itself.
- **Move, Reorder & Switch Sides**: Drag and drop nodes onto another parent, use `Alt + ↑ / ↓` to reorder sibling nodes, or use `Alt + ← / →` to move depth-1 root children between left and right.
- **Context Menu & Node Links**: Right-click a node (or press `Shift + F10`) for editing, cloning, focus, styling, and deletion. Choose **Copy Link to This Node** to copy a direct link (`.mm#NODE_ID` or `forest://...#NODE_ID`) that jumps straight to that node.
- **Fold / Unfold**: Press `Space` or click the round fold handle next to a node.

### Styling, Notes & Links
Select any node to edit its details in the **Properties** tab of the right-side panel (switchable between **Properties** and **Search** tabs as of v2.5.0).
- **Appearance**: Text color, background color, font size, bold/italic, built-in icons, trapezoid clouds, arrow links, and custom Key-Value attributes.
- **Quick Styling & Multi-Select (`1`–`6` / `Alt+1`–`9` / `Q`)**: Press `1`–`6` for quick colors (`0` to clear), `Alt+1`–`9` to toggle icons, or `Q` / `Ctrl+K` to open the floating palette for Priority/Status tags and Due Dates (`Today` / `Tomorrow` / `+7d` / date picker / clear). Use `Ctrl + Click` to select multiple nodes and apply styles at once.
- **Detailed Notes**: Attach HTML or simple Markdown notes. Hover or click a node's note icon to view, edit, or delete it in a popover.
- **Cross-File Links (`Browse .mm`)**: Click **Browse .mm** next to the Link field in the Properties panel to link another `.mm` file using a relative path. Clicking the link icon opens that map in a new tab.

### Views, Navigation & Language Settings
- **In-Map Spotlight Filter (`Ctrl + Shift + L`)**: Filter nodes by quick color, icon, or attribute tags (Priority / Status). Matches and their ancestor paths stay highlighted while other nodes dim, with `+N` badges on folded branches and next/prev jump buttons.
- **Focus Mode (`Ctrl + Shift + F`)**: Temporarily hoist the selected branch as the root for distraction-free editing. Use the top breadcrumb bar or press `Esc` to step back out.
- **Fit to Screen (`Ctrl + 0`)**: Automatically centers and zooms the map to fit the window.
- **Minimap & Zoom Controls**: Navigate large maps with the bottom-right minimap and adjust zoom from the bottom bar.
- **Dark Mode**: Toggle light and dark themes from the 🌙 / ☀️ toolbar button.
- **About Modal & Language Settings (`Auto` / `English` / `日本語`) (v2.3.0)**:
  - Click the **forestMind** logo in the top-left toolbar to view version info, copy environment details for bug reports, check license info, open the User Guide, or visit GitHub / Buy Me a Coffee.
  - On first launch, forestMind detects your OS / browser locale automatically (Japanese on Japanese systems, English otherwise).
  - Switch between **`Auto`**, **`English`**, and **`日本語`** anytime inside the About modal. The choice updates the app UI, built-in templates, welcome map, and Electron native dialogs immediately.
  - `.mm` task attributes are recognized bilingually (`Status` / `ステータス`, `Priority` / `優先度`, `Due` / `期限`). Updating an existing node preserves its existing attribute language; adding a new attribute writes it in your active UI language.

### Multi-Tab, Forest Folders, Portals & Forest Overview Map (v2.0.0)
- **Multi-Tab**: Edit multiple maps side by side. Drag tabs to reorder them, click a tab's left icon to pin it (hiding its close button), or right-click a tab to pin, close, open **Related Overview**, or move a saved `.mm` file to Trash. Tab order and pinned state persist across restarts.
- **Forest Folders & Recent Files**: Reopen up to 15 recently used files from the toolbar dropdown or Forest Overview. Register up to 12 frequently used `.mm` directories as **Forest Folders** for one-click browsing and scoped search.
- **Branch Split & Merge**: Right-click a node (or click **Split This Branch** in the Focus bar) to extract a branch into a standalone `.mm` file or tab, replacing the original node with a link. Choose **Merge Another Map Here…** to pull an open tab or `.mm` file underneath the selected node.
- **Portal Preview (Ghost Nodes)**: Click the portal icon (or choose **Expand Portal Preview** from the context menu) on any `.mm` or `forest://` link node to preview the linked tree inline as read-only ghost nodes inside a dashed frame.
- **Forest Overview (`Cards` / `Graph` / `Tasks`)**: Open **Forest Overview** from the tab bar to browse cards and search across all maps. Switch to **Graph** (`Ctrl + Shift + G`) to explore 6 botanical tree species sized by scale/depth, 4-stage seasonal colors based on recency (this week / month / year / older than 1 year), topographic ridge waves, directional links/backlinks, and a right-side inspector. In **v2.4.1**, **All** scope automatically loads all registered Forest Folders, with a toolbar folder selector (**All Forest Folders** / individual folder / **Open tabs only**) and rescan button matching Tasks View.
  - **Related Overview & Auto-Discovery (v2.2.0)**: Click **Related Overview** on the map toolbar (or in a tab's right-click menu) to show only maps linked to the current map. In the desktop app, unopened `.mm` link targets are automatically loaded recursively (`🔗` badge), and the matching Forest Folder or same folder is scanned read-only to surface backlinks from unopened files.
  - **Fullscreen & Clear Folder**: Press `F` / `Esc` to toggle fullscreen in Graph view, and click `×` on the active Forest Folder pill to unload it anytime.
- **Folder Search**: Click the folder search button on the toolbar to recursively search `.mm` files inside any local folder and jump straight to matching nodes.
- **Right Side Panel Search Tab (v2.5.0)**: Switch the right side panel between **Properties** and **Search**. The Search tab provides compact searching across open tabs and scanned Forest Folders with **Root link**, **Node link** (hidden for root nodes), and **Open** actions on every result. Use the top toggle to choose **Set on selected** or **Add as child**. Selecting canvas nodes keeps the Search tab active so you can link continuously, and the folder-search icon opens the full detailed search modal (table view & CSV export). When closed, click the top-right reopen button or select a node to restore the panel.

### Map Templates & Forest `_templates/` Sync (v2.1.0)
- **Create from Template (`+` / `Ctrl + Shift + N`)**: Open the **Create New Mind Map** gallery from the tab bar `+` button, Forest Overview **Add New Map**, or `Ctrl+Shift+N`. Choose from **7 built-in templates** (Blank Map, Project Plan / WBS, Meeting Notes, KPT Retrospective, Problem Analysis / Brainstorm, Reading & Study Notes, Decision Matrix / Comparison) matched automatically to your active language (English or Japanese). Press `Enter` to create immediately from the selected template.
- **Per-Forest `_templates/` Sync**: When a Forest Folder is registered, custom templates are stored as plain `.mm` files under `<ForestFolder>/_templates/` for easy cloud or Git syncing. Edit template `.mm` files directly via the pencil icon or move them to Trash from the gallery. (`_templates/` is automatically excluded from normal Forest Overview and folder search scans.)
- **Save Custom Templates & Groups**: Save the entire map or a selected branch via **Save ▾ → Save as Template…** or the node context menu. Assign an icon, description, and preset or custom group name to filter templates in the gallery.
- **Insert Branch from Template**: Right-click any node and choose **Insert Branch from Template…** to drop a reusable subtree underneath it (undoable with `Ctrl+Z`).
- **Recent Usage Sorting**: Recently used templates float to the top with a **Recent** badge.
- **Auto-Fill Placeholders**: Include any of these placeholders in node text, notes, or attributes to expand them automatically upon creation or insertion:

| Placeholder | Expanded Value | Example |
| --- | --- | --- |
| `{{date}}` | Date (`YYYY-MM-DD`) | `2026-12-20` |
| `{{datetime}}` | Date & time (`YYYY-MM-DD HH:mm`) | `2026-12-20 09:30` |
| `{{time}}` | Time (`HH:mm`) | `09:30` |
| `{{year}}` / `{{month}}` / `{{day}}` | Year (4 digits) / Month (2) / Day (2) | `2026` / `12` / `20` |
| `{{weekday}}` | Short weekday (localized) | `Sun` / `日` |
| `{{title}}` | Map title entered in the dialog | `Weekly Sync` |

### Cross-Forest Tasks View & Due Dates (v2.2.0)
- **Open Tasks View (`Ctrl + Shift + T`)**: Click the **Tasks** tab in Forest Overview (with an incomplete count badge) or press `Ctrl + Shift + T`.
- **Automatic Task Extraction**: Automatically scans all registered Forest Folders when opened, gathering and deduplicating nodes tagged with `Status` / `Priority` / `Due` (or Japanese equivalents `ステータス` / `優先度` / `期限`) across all open tabs and multiple Forest Folders (icon-only nodes are excluded).
- **List & Kanban Board Views**: Switch between **List** view and a 4-column drag-and-drop **Board** view (`Todo` / `In Progress` / `Waiting` / `Done`).
- **Filters & Sorting**: Search by keyword, toggle **Incomplete Only**, filter by priority, due date (All / Overdue / Today / Within 7 days / Has due date), or map, and sort by due date, priority, last modified, or map.
- **Inline Updates & Direct `.mm` Save**: Toggle completion and update status, priority, or due date right from the list. In the desktop app, edits to unopened Forest Folder `.mm` files are saved directly to disk. Click any task to jump straight to its source map and node.
- **Setting Due Dates**: Set or clear due dates quickly from the Quick Style Palette (`Q` / `Ctrl + K`) using `Today`, `Tomorrow`, `+7d`, or the date picker, or from the Properties panel.

### Playback Presentation (`F5`)
Replay the growth of your mind map one node at a time:
- **3 Playback Orders**: Topic Order (depth-first), Level Order (breadth-first), and Chronological Order (by `CREATED` timestamp).
- **Effects**: Cinema Fullscreen (`F`), Spotlight active path (`L`), Auto-Camera follow (`C`), and pentatonic bubble-pop sound effects (`M`).

---

## 4. Keyboard Shortcuts Reference

Press the `?` button on the toolbar (or **Keyboard Shortcuts** in the About modal) anytime to view this guide inside the app.

| Action | Shortcut |
| --- | --- |
| Add child node | `Tab` / `Insert` |
| Add sibling node | `Enter` |
| Edit node | `F2` / Double-click |
| Cancel newly created node | `Esc` (right after creation) |
| Delete node | `Delete` / `Backspace` |
| Copy / Cut / Paste | `Ctrl + C` / `X` / `V` |
| Duplicate node | `Ctrl + D` |
| Reorder siblings | `Alt + ↑` / `↓` |
| Switch root child side (left / right) | `Alt + ←` / `→` |
| Node context menu | Right-click / `Shift + F10` |
| Quick color / clear | `1`–`6` / `0` |
| Toggle icon / clear icons | `Alt + 1`–`9` / `Alt + 0` |
| Quick style palette | `Q` / `Ctrl + K` |
| Multi-select nodes | `Ctrl + Click` |
| Fold / Unfold | `Space` |
| Toggle Focus Mode (Hoist) | `Ctrl + Shift + F` |
| Toggle Forest Overview Graph | `Ctrl + Shift + G` |
| Toggle Cross-Forest Tasks View | `Ctrl + Shift + T` |
| Create new map (template gallery) | `Ctrl + Shift + N` |
| Fullscreen in Graph view / exit | `F` / `Esc` |
| Navigate nodes | `↑` `↓` `←` `→` |
| Undo / Redo | `Ctrl + Z` / `Ctrl + Y` |
| Save / Save As | `Ctrl + S` |
| Fit map to screen | `Ctrl + 0` |
| Search in map | `Ctrl + F` |
| Toggle in-map spotlight filter | `Ctrl + Shift + L` |
| Start / stop presentation | `F5` |
| (Presentation) Play / pause | `Space` |
| (Presentation) Next / previous step | `→` `↓` / `←` `↑` |
| (Presentation) Fullscreen / spotlight / follow / sound | `F` / `L` / `C` / `M` |

---

## 5. Uninstalling

Open Windows **Settings** → **Apps** → **Installed apps**, select **forestMind**, and choose **Uninstall**.

---

## 6. Support

Thank you for using **forestMind**!
If it helps organize your ideas and daily thinking, buying a coffee is greatly appreciated and motivates further development:

- ☕ **Buy Me a Coffee**: https://buymeacoffee.com/youichinakq
