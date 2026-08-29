#!/usr/bin/env node

const http = require('node:http');
const fs = require('node:fs');
const fsp = fs.promises;
const path = require('node:path');
const { URL } = require('node:url');

const IMAGE_TYPES = new Map([
  ['.avif', 'image/avif'],
  ['.bmp', 'image/bmp'],
  ['.gif', 'image/gif'],
  ['.ico', 'image/x-icon'],
  ['.jpeg', 'image/jpeg'],
  ['.jpg', 'image/jpeg'],
  ['.png', 'image/png'],
  ['.svg', 'image/svg+xml'],
  ['.tif', 'image/tiff'],
  ['.tiff', 'image/tiff'],
  ['.webp', 'image/webp'],
]);

const OTHER_TYPES = new Map([
  ['.css', 'text/css; charset=utf-8'],
  ['.html', 'text/html; charset=utf-8'],
  ['.js', 'text/javascript; charset=utf-8'],
  ['.json', 'application/json; charset=utf-8'],
  ['.pdf', 'application/pdf'],
  ['.txt', 'text/plain; charset=utf-8'],
]);

// Tabler Icons: outline/folder.svg and outline/file.svg (MIT licensed).
const TABLER_FOLDER_ICON = `<svg class="icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 4h4l3 3h7a2 2 0 0 1 2 2v8a2 2 0 0 1 -2 2h-14a2 2 0 0 1 -2 -2v-11a2 2 0 0 1 2 -2" /></svg>`;
const TABLER_FILE_ICON = `<svg class="icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 3v4a1 1 0 0 0 1 1h4" /><path d="M17 21h-10a2 2 0 0 1 -2 -2v-14a2 2 0 0 1 2 -2h7l5 5v11a2 2 0 0 1 -2 2" /></svg>`;
// Tabler Icons: outline/arrows-sort.svg, outline/sort-ascending.svg, outline/sort-descending.svg, outline/arrow-up.svg, and outline/home.svg.
const TABLER_SORT_NONE_ICON = `<svg class="icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 9l4 -4l4 4m-4 -4v14" /><path d="M21 15l-4 4l-4 -4m4 4v-14" /></svg>`;
const TABLER_SORT_ASC_ICON = `<svg class="icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 6l7 0" /><path d="M4 12l7 0" /><path d="M4 18l9 0" /><path d="M15 9l3 -3l3 3" /><path d="M18 6l0 12" /></svg>`;
const TABLER_SORT_DESC_ICON = `<svg class="icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 6l9 0" /><path d="M4 12l7 0" /><path d="M4 18l7 0" /><path d="M15 15l3 3l3 -3" /><path d="M18 6l0 12" /></svg>`;
const TABLER_ARROW_UP_ICON = `<svg class="icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 5l0 14" /><path d="M18 11l-6 -6" /><path d="M6 11l6 -6" /></svg>`;
const TABLER_HOME_ICON = `<svg class="icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12l-2 0l9 -9l9 9l-2 0" /><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2 -2v-7" /><path d="M9 21v-6a2 2 0 0 1 2 -2h2a2 2 0 0 1 2 2v6" /></svg>`;

function usage(exitCode = 1) {
  const message = `Usage: node server.js <directory> [options]

Options:
  --host <host>  Host or interface to bind (default: 127.0.0.1)
  --port <port>  Port to listen on (default: 8080)
  --help         Show this help message`;
  (exitCode === 0 ? console.log : console.error)(message);
  process.exit(exitCode);
}

function parseArguments(args) {
  const directoryArgument = args[0];
  if (!directoryArgument || directoryArgument === '--help' || directoryArgument === '-h') usage();

  const options = {
    directoryArgument,
    host: process.env.HOST || '127.0.0.1',
    port: Number(process.env.PORT || 8080),
  };

  for (let index = 1; index < args.length; index += 1) {
    const argument = args[index];
    if (argument === '--help' || argument === '-h') usage();

    if (argument === '--host' || argument === '-H') {
      options.host = args[++index];
    } else if (argument.startsWith('--host=')) {
      options.host = argument.slice('--host='.length);
    } else if (argument === '--port' || argument === '-p') {
      options.port = Number(args[++index]);
    } else if (argument.startsWith('--port=')) {
      options.port = Number(argument.slice('--port='.length));
    } else {
      console.error(`Unknown option: ${argument}`);
      usage();
    }
  }

  if (!options.host) {
    console.error('Host must not be empty.');
    process.exit(1);
  }

  return options;
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[character]);
}

function contentType(filePath) {
  const extension = path.extname(filePath).toLowerCase();
  return IMAGE_TYPES.get(extension)
    || OTHER_TYPES.get(extension)
    || 'application/octet-stream';
}

function isImage(filePath) {
  return IMAGE_TYPES.has(path.extname(filePath).toLowerCase());
}

function isInside(rootPath, candidatePath) {
  const relativePath = path.relative(rootPath, candidatePath);
  return relativePath === ''
    || (!relativePath.startsWith(`..${path.sep}`)
      && relativePath !== '..'
      && !path.isAbsolute(relativePath));
}

function urlPathFor(rootPath, filePath, trailingSlash = false) {
  const relativePath = path.relative(rootPath, filePath);
  const segments = relativePath ? relativePath.split(path.sep) : [];
  let result = `/${segments.map(encodeURIComponent).join('/')}`;
  if (!result.endsWith('/')) result += '/';
  return trailingSlash ? result : result.slice(0, -1) || '/';
}

function childUrl(directoryUrl, name, directory) {
  const base = directoryUrl.endsWith('/') ? directoryUrl : `${directoryUrl}/`;
  const encodedName = encodeURIComponent(name);
  return directory ? `${base}${encodedName}/` : `${base}${encodedName}`;
}

function parentUrl(directoryUrl) {
  const trimmed = directoryUrl.replace(/\/+$/, '');
  const parent = trimmed.slice(0, trimmed.lastIndexOf('/'));
  return `${parent || ''}/`;
}

function sendText(response, statusCode, body, headers = {}) {
  response.writeHead(statusCode, {
    'Content-Type': 'text/plain; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    ...headers,
  });
  response.end(body);
}

function renderDirectory(directoryUrl, entries) {
  const title = directoryUrl === '/' ? 'Local files' : `Local files in ${directoryUrl}`;
  const directoryCount = entries.filter((entry) => entry.directory).length;
  const imageCount = entries.filter((entry) => entry.image).length;
  const fileCount = entries.length - directoryCount - imageCount;
  const items = entries.map((entry) => {
    const name = escapeHtml(entry.name);
    const href = escapeHtml(childUrl(directoryUrl, entry.name, entry.directory));
    const className = entry.image
      ? 'entry image-entry'
      : entry.directory ? 'entry folder-entry' : 'entry file-entry';
    const label = entry.directory ? `${name}/` : name;
    const preview = entry.image
      ? `<img src="${href}" alt="${name}" loading="lazy">`
      : entry.directory ? TABLER_FOLDER_ICON : TABLER_FILE_ICON;

    return `<div class="${className}" data-name="${name}" data-modified="${entry.modified}">
      <a class="preview" href="${href}" aria-label="${label}">${preview}</a>
      <a class="filename" href="${href}" title="${label}">${label}</a>
    </div>`;
  });

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeHtml(title)} — Files in Browser</title>
  <style>
    :root { color-scheme: dark; --ink: #0b0d12; --panel: #121722; --card: #171e2b; --card-hover: #202a3b; --line: rgba(180, 194, 218, .16); --text: #edf1f7; --muted: #8d99ad; --amber: #f4bd73; --mint: #9edfc2; --blue: #8eb8ff; }
    * { box-sizing: border-box; }
    body { background: radial-gradient(circle at 8% 0%, rgba(244, 189, 115, .11), transparent 26rem), radial-gradient(circle at 100% 35%, rgba(142, 184, 255, .08), transparent 30rem), var(--ink); color: var(--text); font: 15px/1.45 "Segoe UI", system-ui, sans-serif; margin: 0; min-height: 100vh; padding: clamp(1rem, 3vw, 3rem); }
    .shell { margin: 0 auto; max-width: 1440px; }
    a { color: inherit; }
    .hero { align-items: flex-end; border-bottom: 1px solid var(--line); display: flex; gap: 2rem; justify-content: space-between; padding-bottom: 1.4rem; }
    .brand { align-items: center; display: flex; gap: 1rem; min-width: 0; }
    .brand-mark { align-items: center; background: var(--amber); border-radius: .85rem; color: var(--ink); display: flex; flex: 0 0 auto; height: 3rem; justify-content: center; text-decoration: none; width: 3rem; }
    .brand-mark .icon { height: 1.65rem; width: 1.65rem; }
    h1 { font-family: ui-monospace, "Cascadia Code", "Segoe UI Mono", monospace; font-size: clamp(1.35rem, 2.7vw, 2.2rem); font-weight: 600; letter-spacing: -.05em; line-height: 1.1; margin: 0; overflow-wrap: anywhere; }
    .summary { align-items: baseline; color: var(--muted); display: flex; flex-wrap: wrap; gap: .4rem .65rem; justify-content: flex-end; text-align: right; }
    .summary-count { color: var(--text); font-size: 2rem; font-weight: 700; letter-spacing: -.08em; line-height: 1; }
    .summary-label { color: var(--amber); font-size: .72rem; font-weight: 800; letter-spacing: .12em; text-transform: uppercase; }
    .summary-detail { flex-basis: 100%; font-size: .75rem; }
    .parent { margin: 1.2rem 0 0; }
    .parent a { align-items: center; color: var(--muted); display: inline-flex; font-size: .86rem; gap: .45rem; text-decoration: none; }
    .parent a:hover { color: var(--text); }
    .parent .icon { height: 1rem; width: 1rem; }
    .toolbar { align-items: center; background: rgba(18, 23, 34, .82); border: 1px solid var(--line); border-radius: 1rem; display: flex; gap: 1rem; justify-content: flex-end; margin: 1.2rem 0; padding: .65rem .75rem .65rem 1rem; }
    .controls { display: flex; flex-wrap: wrap; gap: .45rem; }
    button { align-items: center; background: transparent; border: 1px solid var(--line); border-radius: .65rem; color: var(--muted); cursor: pointer; display: inline-flex; font: inherit; font-size: .8rem; gap: .45rem; padding: .45rem .7rem; transition: background .18s ease, border-color .18s ease, color .18s ease, transform .18s ease; }
    button:hover { background: var(--card-hover); border-color: rgba(244, 189, 115, .5); color: var(--text); transform: translateY(-1px); }
    button[aria-pressed="true"] { background: rgba(244, 189, 115, .13); border-color: rgba(244, 189, 115, .7); color: var(--amber); }
    button:focus-visible, a:focus-visible { outline: 2px solid var(--amber); outline-offset: 3px; }
    .sort-icon { display: inline-flex; height: 1.05rem; width: 1.05rem; }
    .sort-icon .icon { height: 100%; width: 100%; }
    .listing { display: grid; gap: clamp(.85rem, 1.5vw, 1.25rem); grid-template-columns: repeat(auto-fill, minmax(205px, 1fr)); }
    .entry { background: linear-gradient(145deg, rgba(31, 41, 58, .96), rgba(20, 26, 38, .98)); border: 1px solid var(--line); border-radius: 1rem; box-shadow: 0 1rem 2.5rem rgba(0, 0, 0, .14); display: flex; flex-direction: column; min-width: 0; overflow: hidden; transition: border-color .2s ease, box-shadow .2s ease, transform .2s ease; }
    .entry:hover { border-color: rgba(244, 189, 115, .55); box-shadow: 0 1.2rem 3rem rgba(0, 0, 0, .28); transform: translateY(-3px); }
    .preview { align-items: center; background: rgba(7, 10, 16, .24); border-bottom: 1px solid var(--line); display: flex; height: clamp(160px, 17vw, 220px); justify-content: center; padding: .75rem; }
    .preview img { display: block; height: 100%; object-fit: contain; width: 100%; }
    .preview .icon { height: 5rem; width: 5rem; }
    .folder-entry .preview { background: linear-gradient(145deg, rgba(244, 189, 115, .12), rgba(244, 189, 115, .02)); }
    .folder-entry .icon { color: var(--amber); }
    .file-entry .preview { background: linear-gradient(145deg, rgba(142, 184, 255, .1), rgba(142, 184, 255, .02)); }
    .file-entry .icon { color: var(--blue); }
    .filename { -webkit-box-orient: vertical; -webkit-line-clamp: 2; color: var(--text); display: -webkit-box; font-size: .86rem; height: 4.5rem; line-height: 1.4; overflow: hidden; overflow-wrap: anywhere; padding: .85rem .9rem 1rem; text-align: center; text-decoration: none; }
    .filename:hover { color: var(--amber); }
    .empty { border: 1px dashed var(--line); border-radius: 1rem; color: var(--muted); grid-column: 1 / -1; margin: 0; padding: 3rem; text-align: center; }
    @media (max-width: 650px) { .hero { align-items: flex-start; flex-direction: column; gap: 1rem; } .summary { justify-content: flex-start; text-align: left; } .toolbar { align-items: flex-start; flex-direction: column; } .controls { width: 100%; } button { flex: 1; justify-content: center; } }
    @media (prefers-reduced-motion: reduce) { button, .entry { transition: none; } }
  </style>
</head>
<body>
  <div class="shell">
    <header class="hero">
      <div class="brand">
        <a class="brand-mark" href="/" aria-label="Home" title="Home">${TABLER_HOME_ICON}</a>
        <h1>${escapeHtml(directoryUrl)}</h1>
      </div>
      <div class="summary" aria-label="Directory summary">
        <strong class="summary-count">${entries.length}</strong>
        <span class="summary-label">items</span>
        <span class="summary-detail">${directoryCount} folders · ${imageCount} images · ${fileCount} files</span>
      </div>
    </header>
    ${directoryUrl !== '/' ? `<p class="parent"><a href="${parentUrl(directoryUrl)}"><span class="parent-icon">${TABLER_ARROW_UP_ICON}</span><span>Parent directory</span></a></p>` : ''}
    <div class="toolbar">
      <div class="controls" aria-label="Sort directory">
    <button type="button" data-field="name" data-state="none" aria-pressed="false" aria-label="Sort by name: not sorted">Name <span class="sort-icon">${TABLER_SORT_NONE_ICON}</span></button>
    <button type="button" data-field="date" data-state="none" aria-pressed="false" aria-label="Sort by date: not sorted">Date <span class="sort-icon">${TABLER_SORT_NONE_ICON}</span></button>
      </div>
    </div>
    <main class="listing" id="listing" aria-label="Directory contents">${items.length ? items.join('') : '<p class="empty">This directory is empty.</p>'}</main>
  </div>
  <script>
    const listing = document.getElementById('listing');
    const entries = Array.from(listing.children);
    const buttons = Array.from(document.querySelectorAll('[data-field]'));
    const names = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });
    const sortIcons = {
      none: ${JSON.stringify(TABLER_SORT_NONE_ICON)},
      asc: ${JSON.stringify(TABLER_SORT_ASC_ICON)},
      desc: ${JSON.stringify(TABLER_SORT_DESC_ICON)}
    };
    const sortState = { name: 'none', date: 'none' };
    let activeField = null;

    function applySort() {
      const direction = activeField ? sortState[activeField] : 'none';
      const orderedEntries = entries.slice();
      if (activeField && direction !== 'none') {
        const multiplier = direction === 'desc' ? -1 : 1;
        orderedEntries.sort((left, right) => {
          const result = activeField === 'date'
            ? Number(left.dataset.modified) - Number(right.dataset.modified)
            : names.compare(left.dataset.name, right.dataset.name);
          return (result || names.compare(left.dataset.name, right.dataset.name)) * multiplier;
        });
      }
      orderedEntries.forEach((entry) => listing.appendChild(entry));
      buttons.forEach((button) => {
        const state = sortState[button.dataset.field];
        button.dataset.state = state;
        button.setAttribute('aria-pressed', String(state !== 'none'));
        button.setAttribute('aria-label', 'Sort by ' + button.dataset.field + ': ' + (state === 'none' ? 'not sorted' : state === 'asc' ? 'ascending' : 'descending'));
        button.querySelector('.sort-icon').innerHTML = sortIcons[state];
      });
    }

    function cycleSort(field) {
      const current = activeField === field ? sortState[field] : 'none';
      const next = current === 'none' ? 'asc' : current === 'asc' ? 'desc' : 'none';
      sortState.name = 'none';
      sortState.date = 'none';
      sortState[field] = next;
      activeField = next === 'none' ? null : field;
      applySort();
      const url = new URL(window.location.href);
      if (activeField) url.searchParams.set('sort', activeField + '-' + next);
      else url.searchParams.delete('sort');
      window.history.replaceState(null, '', url);
    }

    const requestedSort = /^(name|date)-(asc|desc)$/.exec(new URLSearchParams(window.location.search).get('sort') || '');
    if (requestedSort) {
      activeField = requestedSort[1];
      sortState[activeField] = requestedSort[2];
    }
    applySort();
    buttons.forEach((button) => button.addEventListener('click', () => cycleSort(button.dataset.field)));
  </script>
</body>
</html>
`;
}

async function main() {
  const { directoryArgument, host, port } = parseArguments(process.argv.slice(2));
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    console.error('Port must be an integer from 1 to 65535.');
    process.exit(1);
  }

  let rootPath;
  try {
    rootPath = await fsp.realpath(path.resolve(directoryArgument));
    if (!(await fsp.stat(rootPath)).isDirectory()) throw new Error('not a directory');
  } catch {
    console.error(`Directory does not exist or is not a directory: ${directoryArgument}`);
    process.exit(1);
  }

  const server = http.createServer(async (request, response) => {
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      sendText(response, 405, 'Method Not Allowed\n', { Allow: 'GET, HEAD' });
      return;
    }

    let requestUrl;
    let decodedPath;
    try {
      requestUrl = new URL(request.url, 'http://localhost');
      decodedPath = decodeURIComponent(requestUrl.pathname);
    } catch {
      sendText(response, 400, 'Bad Request\n');
      return;
    }

    if (decodedPath.includes('\0') || (process.platform === 'win32' && decodedPath.includes('\\'))) {
      sendText(response, 400, 'Bad Request\n');
      return;
    }

    const candidatePath = path.resolve(rootPath, ...decodedPath.split('/'));
    if (!isInside(rootPath, candidatePath)) {
      sendText(response, 403, 'Forbidden\n');
      return;
    }

    let realPath;
    try {
      realPath = await fsp.realpath(candidatePath);
    } catch {
      sendText(response, 404, 'Not Found\n');
      return;
    }
    if (!isInside(rootPath, realPath)) {
      sendText(response, 403, 'Forbidden\n');
      return;
    }

    let fileStats;
    try {
      fileStats = await fsp.stat(realPath);
    } catch {
      sendText(response, 404, 'Not Found\n');
      return;
    }

    if (fileStats.isDirectory()) {
      const directoryUrl = urlPathFor(rootPath, candidatePath, true);
      if (!requestUrl.pathname.endsWith('/')) {
        response.writeHead(301, { Location: directoryUrl });
        response.end();
        return;
      }

      let directoryEntries;
      try {
        const entries = await fsp.readdir(realPath, { withFileTypes: true });
        directoryEntries = (await Promise.all(entries.map(async (entry) => {
          const entryPath = path.join(realPath, entry.name);
          try {
            const entryRealPath = await fsp.realpath(entryPath);
            if (!isInside(rootPath, entryRealPath)) return null;
            const entryStats = await fsp.stat(entryRealPath);
            return {
              name: entry.name,
              directory: entryStats.isDirectory(),
              image: entryStats.isFile() && isImage(entry.name),
              modified: entryStats.mtimeMs,
            };
          } catch {
            return null;
          }
        }))).filter(Boolean);
      } catch {
        sendText(response, 403, 'Unable to read directory\n');
        return;
      }

      const body = renderDirectory(directoryUrl, directoryEntries);
      response.writeHead(200, {
        'Content-Type': 'text/html; charset=utf-8',
        'Content-Length': Buffer.byteLength(body),
      });
      if (request.method === 'HEAD') response.end();
      else response.end(body);
      return;
    }

    if (!fileStats.isFile()) {
      sendText(response, 404, 'Not Found\n');
      return;
    }

    response.writeHead(200, {
      'Content-Type': contentType(realPath),
      'Content-Length': fileStats.size,
    });
    if (request.method === 'HEAD') {
      response.end();
      return;
    }
    fs.createReadStream(realPath).on('error', () => response.destroy()).pipe(response);
  });

  server.listen(port, host, () => {
    console.log(`Serving ${rootPath}`);
    const browserHost = host === '0.0.0.0' || host === '::' ? 'localhost' : host;
    const formattedHost = browserHost.includes(':') && !browserHost.startsWith('[')
      ? `[${browserHost}]`
      : browserHost;
    console.log(`http://${formattedHost}:${port}/`);
  });
}

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
