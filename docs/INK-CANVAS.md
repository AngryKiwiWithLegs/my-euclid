# Handwritten Answers and Replay

Handwritten answers never overwrite keyboard text or paper attachments in the same training session. Each save creates a `handwritten` answer version and writes its layers, strokes and preview snapshot; stroke records use normalized coordinates, pressure and relative time, so they can be replayed in the original order and don't depend on any one Mac's screen size.

| Entity | Role | What's saved |
| --- | --- | --- |
| `ink_layers` | The visible layers in a handwritten answer | Name, order, visibility and default pen color. |
| `ink_strokes` | Immutable writing traces within a layer | Pen/eraser type, width, normalized point sequence, pressure, relative time and bounding box. |
| `ink_snapshots` | Quick preview and replay canvas info for the current version | SVG preview, canvas logical size and creation time. |

The canvas only accepts Pointer Events, and uses pressure (if the device provides it) to adjust stroke width. Undo and redo happen first in the renderer; only “Save handwriting version” writes to SQLite through restricted IPC. After saving, the main process never exposes arbitrary file paths or database statements.

Backup packages need no extra handling for a handwriting directory: strokes, layers and SVG snapshots are all stored in SQLite, so they automatically go into the existing hash manifest, restore preflight and restore point flow. The handwriting canvas doesn't do AI image grading for now; a later scoring module can read the SVG snapshots and structured stroke sequences and send them into the analysis flow under user-triggered rules.
