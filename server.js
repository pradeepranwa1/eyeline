// Eyeline: local server. Serves the page and writes recordings to disk as they happen.
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { spawn, execFile } = require('node:child_process');

const PORT = Number(process.env.PORT) || 4173;
const DIR = process.env.EYELINE_DIR || path.join(os.homedir(), 'Movies', 'Eyeline');
const FFMPEG = ['/opt/homebrew/bin/ffmpeg', '/usr/local/bin/ffmpeg'].find(fs.existsSync) || 'ffmpeg';
const HOSTS = new Set([`localhost:${PORT}`, `127.0.0.1:${PORT}`]);
const ID = /^[\w-]{1,60}$/;

fs.mkdirSync(DIR, { recursive: true });

const json = (res, code, body) => {
  res.writeHead(code, { 'content-type': 'application/json' });
  res.end(JSON.stringify(body));
};

function ffmpeg(args) {
  return new Promise((resolve, reject) => {
    const p = spawn(FFMPEG, ['-hide_banner', '-loglevel', 'error', '-y', ...args]);
    let err = '';
    p.stderr.on('data', (d) => (err += d));
    p.on('error', reject);
    p.on('close', (code) => (code === 0 ? resolve() : reject(new Error(err || `ffmpeg exited ${code}`))));
  });
}

async function finish(id, ext) {
  const part = path.join(DIR, `${id}.part.${ext}`);
  const out = path.join(DIR, `${id}.mp4`);
  // MP4 is only re-indexed, with no quality loss. WebM is encoded on the Mac's media engine.
  const codec = ext === 'mp4'
    ? ['-c', 'copy']
    : ['-c:v', 'h264_videotoolbox', '-b:v', '14M', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '192k'];
  try {
    await ffmpeg(['-i', part, ...codec, '-movflags', '+faststart', out]);
    fs.unlinkSync(part);
    return path.basename(out);
  } catch (e) {
    console.error('Could not finalize, keeping the raw file:', e.message);
    fs.rmSync(out, { force: true });
    const raw = path.join(DIR, `${id}.${ext}`);
    fs.renameSync(part, raw);
    return path.basename(raw);
  }
}

function sendVideo(req, res, name) {
  const file = path.join(DIR, path.basename(name));
  if (!fs.existsSync(file)) return json(res, 404, { error: 'Not found' });
  const { size } = fs.statSync(file);
  const headers = {
    'content-type': file.endsWith('.webm') ? 'video/webm' : 'video/mp4',
    'accept-ranges': 'bytes',
  };
  const m = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range || '');
  if (!m) {
    res.writeHead(200, { ...headers, 'content-length': size });
    return fs.createReadStream(file).pipe(res);
  }
  const start = Number(m[1]);
  const end = m[2] ? Math.min(Number(m[2]), size - 1) : size - 1;
  if (start > end) {
    res.writeHead(416, { 'content-range': `bytes */${size}` });
    return res.end();
  }
  res.writeHead(206, { ...headers, 'content-range': `bytes ${start}-${end}/${size}`, 'content-length': end - start + 1 });
  fs.createReadStream(file, { start, end }).pipe(res);
}

const server = http.createServer(async (req, res) => {
  // Only this Mac, and only this page, may talk to the server.
  if (!HOSTS.has(req.headers.host)) return json(res, 403, { error: 'Forbidden' });
  const url = new URL(req.url, `http://${req.headers.host}`);
  try {
    if (req.method === 'GET') {
      if (url.pathname === '/') {
        res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' });
        return fs.createReadStream(path.join(__dirname, 'index.html')).pipe(res);
      }
      if (url.pathname.startsWith('/video/')) return sendVideo(req, res, decodeURIComponent(url.pathname.slice(7)));
      return json(res, 404, { error: 'Not found' });
    }
    if (req.method !== 'POST' || req.headers.origin !== `http://${req.headers.host}`) return json(res, 403, { error: 'Forbidden' });

    if (url.pathname === '/api/reveal') {
      const file = path.join(DIR, path.basename(url.searchParams.get('name') || ''));
      if (!fs.existsSync(file)) return json(res, 404, { error: 'Not found' });
      execFile('open', ['-R', file]);
      return json(res, 200, { ok: true });
    }

    const id = url.searchParams.get('id') || '';
    const ext = url.searchParams.get('ext') === 'webm' ? 'webm' : 'mp4';
    if (!ID.test(id)) return json(res, 400, { error: 'Bad id' });

    if (url.pathname === '/api/chunk') {
      const chunks = [];
      for await (const c of req) chunks.push(c);
      await fs.promises.appendFile(path.join(DIR, `${id}.part.${ext}`), Buffer.concat(chunks));
      return json(res, 200, { ok: true });
    }
    if (url.pathname === '/api/finish') return json(res, 200, { name: await finish(id, ext) });
    return json(res, 404, { error: 'Not found' });
  } catch (e) {
    console.error(e);
    if (!res.headersSent) json(res, 500, { error: e.message });
    else res.destroy();
  }
});

server.on('error', (e) => {
  if (e.code === 'EADDRINUSE') {
    console.log(`Port ${PORT} is already in use. Eyeline may already be running at http://localhost:${PORT}`);
    process.exit(0);
  }
  throw e;
});
server.listen(PORT, '127.0.0.1', () => {
  console.log(`Eyeline is running at http://localhost:${PORT}\nRecordings are saved in ${DIR}\nClose this window to stop it.`);
});
