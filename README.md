# Driftboard

A personal whiteboard, design and presentation app (Jam, Design, Present).

- `web/` – the app itself (plain HTML/CSS/JS, no build step). The desktop app downloads updates from here.
- `web/manifest.json` – the update feed: `{version, minShell, files: {path: sha256}}`. Regenerate with `python3 desktop/make-manifest.py web <version> <minShell>` after changing anything in `web/`, and bump `web/version.json` to the same version.
- `desktop/` – the Electron shell and the Windows installer script.
- `FORMAT.md` – the import/backup file format.

Boards and images are stored only on your own computer; nothing in this repository holds your work.
