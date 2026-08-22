# Unified Answering and the Local Migration Model

## Unified answer sheets

One training session corresponds to one `practice_sessions` record. Every keyboard input, handwriting board or paper answer attachment is saved as a separate `responses` version under the same session; switching answer methods never overwrites existing content. `response_attachments` only saves the archived file's safe identifier, original name, hash and MIME type, and the actual attachments are stored in the app's private archive directory like original source files.

| Entity | Purpose | Key fields |
| --- | --- | --- |
| `practice_sessions` | Training sessions and question references | `reference_key`, start/end time, status. |
| `responses` | Text, handwritten or paper answer versions in the same session | `answer_format`, content, draft/submitted state, version number. |
| `response_attachments` | Answer photos, scans or exported board attachments | Original name, archive name, hash, file size. |
| `backup_audits` | Audit trail for migration operations such as export, preflight and restore | Operation type, backup ID, status, time and summary. |

## Backup packages

The export file is `*.myeuclid-backup.zip`, containing a complete local snapshot: `manifest.json`, the SQLite database, original source files and answer attachments. Before export the database runs a checkpoint; the manifest records the package format version, creation time and each file's SHA-256. Before restoring, the system reads the manifest, validates file paths and hashes, and shows the user the package's time, document count, answer count and attachment count.

Restoring uses an **overwrite-and-replace** strategy. To avoid overwriting a SQLite file that's in use, the main process first saves the current database and archive directory as an automatic restore point, then closes the database connection, replaces it with the verified snapshot, reinitializes the database and reloads the workbench. This only runs after the user passes the preflight and confirms explicitly.

> Restoring overwrites the current local archive, answers and training records. The interface must first complete the preflight and show a count summary of the current and backup data; the user can export a current backup first before continuing.

## IPC boundaries

The renderer can't pass in arbitrary file paths. All answer attachments, backup exports and restore packages must go through the main process's native file picker. The preload layer exposes only five allowlisted operations: saving sessions, choosing attachments, exporting backups, backup preflight and confirmed restore; any failure returns a structured error, never silently skipping files or merging data.
