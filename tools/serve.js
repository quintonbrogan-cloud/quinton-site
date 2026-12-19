// Local preview that follows vercel.json rewrites and folder index pages:  node tools/serve.js  ->  http://localhost:5180
const http = require('http'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webm': 'video/webm', '.jpg': 'image/jpeg', '.png': 'image/png', '.mp4': 'video/mp4', '.xml': 'application/xml', '.txt': 'text/plain' };
http.createServer((req, res) => {
  let u = decodeURIComponent(req.url.split('?')[0]);
  const conf = JSON.parse(fs.readFileSync(path.join(root, 'vercel.json'), 'utf8'));
  for (const r of conf.rewrites) { if (new RegExp('^' + r.source.replace(/:\w+/g, '[^/]+') + '$').test(u)) { u = r.destination; break; } }
  if (u === '/') u = '/index.html';
  let f = path.join(root, u);
  try { if (fs.statSync(f).isDirectory()) f = path.join(f, 'index.html'); } catch (e) {}
  fs.stat(f, (e, s) => {
    if (e || !s.isFile()) { res.writeHead(404); return res.end('404'); }
    const range = req.headers.range, ct = types[path.extname(f)] || 'application/octet-stream';
    if (range) {
      const m = /bytes=(\d*)-(\d*)/.exec(range), a = +m[1] || 0, b = m[2] ? +m[2] : s.size - 1;
      res.writeHead(206, { 'Content-Type': ct, 'Content-Range': `bytes ${a}-${b}/${s.size}`, 'Accept-Ranges': 'bytes', 'Content-Length': b - a + 1 });
      fs.createReadStream(f, { start: a, end: b }).pipe(res);
    } else {
      res.writeHead(200, { 'Content-Type': ct, 'Content-Length': s.size, 'Accept-Ranges': 'bytes' });
      fs.createReadStream(f).pipe(res);
    }
  });
}).listen(5180, () => console.log('listening 5180'));
