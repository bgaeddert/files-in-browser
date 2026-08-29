# Files in Browser

A tiny dependency-free local directory browser.

## Why this exists

I created this app to open local images—especially screenshots of desktop apps—in a browser. That makes it possible to use Codex’s or Claude’s browser annotation tools on content that does not normally run in a browser. It also works as a simple local file and image viewer with thumbnails and full-size image access.

## Preview

![Files in Browser directory browser](assets/directory-browser.png)

## Usage

```sh
node server.js /path/to/directory
```

The server listens on `http://localhost:8080/` by default. Use `--host` and `--port` to change the bind address or port:

```powershell
node server.js /path/to/directory --host 0.0.0.0 --port 3000
```

Short options are also available: `-H` for host and `-p` for port.

On Windows, quote paths that contain spaces:

```powershell
node server.js "C:\Users\you\Pictures"
```

Directories and other files use Tabler folder/file icons, images are shown as uniform-height previews, and every entry is a clickable link. Click the Name or Date button to cycle through ascending, descending, and no sort. Requests are restricted to the configured directory, including when a directory contains symlinks.
