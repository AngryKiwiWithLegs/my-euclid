# Electron Local Runtime and Security Boundaries

## Goal of this round

This round moves the My Euclid workbench into the Electron desktop runtime. The desktop layer only handles local file selection, the app data directory, SQLite, import archiving and controlled frontend communication; problem statements, training and reports keep being rendered by React. AI calls will be added later as a separate auditable capability, and no documents are uploaded automatically in this round.

## Process responsibilities

| Process | Permissions | Responsibilities |
| --- | --- | --- |
| Electron main process | File system, native dialogs, app data directory, SQLite | Creates windows; selects files; copies originals safely; creates and queries import jobs; exports database snapshots. |
| Preload script | Fixed, allowlisted IPC | Exposes only import, job queries and health checks through `window.myEuclid`, never exposing Node, `ipcRenderer` or arbitrary file reads/writes. |
| React renderer process | Limited to the DOM and the preload API | Starts user actions, shows job status and the review interface; never reads paths directly or holds a database connection. |

## File boundaries

Documents the user selects are copied to `app.getPath('userData')/archive/originals`, named by UUID, with the original file name and checksum saved in the database. Uploaded paper answers use the same source table, but additionally record `source_kind = 'paper_response'` and the review workflow state. Only allowlisted formats can be imported: PDF, PNG, JPG, JPEG, HEIC, TXT and Markdown. File size, type and read failures all return explicit errors, never skipping silently.

## Data boundaries

The database lives at `app.getPath('userData')/my-euclid.sqlite`. This round creates `source_documents`, `document_pages` and `import_jobs`, reserving foreign key paths for later question, part, answer, scoring and IRT parameter tables. Migrations run in order by `PRAGMA user_version`, without depending on remote services.

## IPC allowlist

| Channel | Direction | Behavior |
| --- | --- | --- |
| `archive:select-and-import` | Renderer → Main | Opens the native file picker, validates and archives files, creates import jobs. |
| `archive:create-from-paths` | Renderer → Main | Accepts only file paths the main process has selected through a dialog; for future batch imports. |
| `archive:list-import-jobs` | Renderer → Main | Returns recent import jobs and safe display fields. |
| `archive:get-health` | Renderer → Main | Returns database and archive directory status, without sensitive absolute paths. |
| `app:open-settings` | Renderer → Main | Opens the Settings window, or brings it to the front. |
| `app:menu-command` | Main → Renderer | A menu bar choice: one fixed page name, an import type or `backup`. |

The preload script validates every parameter at runtime. All reads, copies and database writes happen in the main process. The Electron window enables `contextIsolation` and disables `nodeIntegration` and `enableRemoteModule`.
