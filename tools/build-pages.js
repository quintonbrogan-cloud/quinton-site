// Builds the search-friendly parts of the site from data.js:
//   - portfolio/<slug>/index.html  one real page per spot (title, description, link preview, video markup)
//   - og/<slug>.jpg               link-preview image per spot (made from its cover with ffmpeg)
//   - sitemap.xml, robots.txt
//   - titles / descriptions / previews on the home, section, equipment and about pages
// Run from the site folder after adding or renaming a spot:  node tools/build-pages.js
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { execFileSync } = require('child_process');

const ROOT = path.join(__dirname, '..');
const SITE = 'https://quintonbrogan.com';
const NAME = 'Quinton Brogan';
const ROLE = 'Cinematographer / Director of Photography';

const ctx = {};
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(ROOT, 'data.js'), 'utf8') + '\nthis.PORTFOLIO = PORTFOLIO;', ctx);
const PORTFOLIO = ctx.PORTFOLIO;
const dates = JSON.parse(fs.readFileSync(path.join(__dirname, 'video-dates.json'), 'utf8'));

const SECTIONS = {
  commercial: { label: 'Commercial', href: '/commercial', file: 'commercial.html', phrase: 'commercial' },
  musicVideo: { label: 'Music Video', href: '/music-video', file: 'music-video.html', phrase: 'music video' },
  doc: { label: 'Doc', href: '/docu', file: 'docu.html', phrase: 'documentary' }
};

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
function splitTitle(t) {
  const s = t.split(/\s+[-–]\s*/);
  return s.length > 1 && s[0] ? [s[0], s.slice(1).join(' - ')] : [t, ''];
}
function isoDuration(sec) {
  if (!sec) return null;
  const m = Math.floor(sec / 60), s = Math.round(sec % 60);
  return 'PT' + (m ? m + 'M' : '') + s + 'S';
}
function gitDate(file) {
  try {
    const out = execFileSync('git', ['log', '--diff-filter=A', '--format=%as', '--', file], { cwd: ROOT, encoding: 'utf8' }).trim().split('\n');
    return out[out.length - 1] || null;
  } catch (e) { return null; }
}
const today = new Date().toISOString().slice(0, 10);

// ---------- shared page chrome ----------
const NAV = [['/commercial', 'Commercial'], ['/food-bev', 'Food / Bev'], ['/music-video', 'Music Video'], ['/docu', 'Doc'], ['/equipment', 'Equipment'], ['/about', 'About']];
const nav = (active) => NAV.map(([h, l]) => `<a href="${h}"${h === active ? ' class="on"' : ''}>${l}</a>`).join('');
const FOOTER = `<footer class="ftr"><span>&copy;2026 Quinton Brogan. All rights reserved. No part of this website may be reproduced without permission.</span><a href="https://www.instagram.com/quintonbrogan/" target="_blank" rel="noopener">Instagram</a></footer>`;
function seoHead({ title, desc, url, image, type = 'website', extra = '' }) {
  return `<!--seo-->
  <title>${esc(title)}</title>
  <meta name="description" content="${esc(desc)}">
  <link rel="canonical" href="${url}">
  <meta property="og:site_name" content="${NAME}">
  <meta property="og:type" content="${type}">
  <meta property="og:title" content="${esc(title)}">
  <meta property="og:description" content="${esc(desc)}">
  <meta property="og:url" content="${url}">
  <meta property="og:image" content="${image}">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${esc(title)}">
  <meta name="twitter:description" content="${esc(desc)}">
  <meta name="twitter:image" content="${image}">${extra}
  <!--/seo-->`;
}

// ---------- link-preview images ----------
fs.mkdirSync(path.join(ROOT, 'og'), { recursive: true });
function ogImage(p) {
  const rel = `og/${p.slug}.jpg`, out = path.join(ROOT, rel);
  const src = p.cover ? path.join(ROOT, p.cover.split('?')[0]) : (p.coverImage ? path.join(ROOT, p.coverImage) : null);
  if (src && fs.existsSync(src)) {
    if (!fs.existsSync(out) || fs.statSync(out).mtimeMs < fs.statSync(src).mtimeMs) {
      const seek = p.cover ? ['-ss', '2.5'] : [];
      execFileSync('ffmpeg', ['-v', 'error', '-y', ...seek, '-i', src, '-frames:v', '1', '-vf', 'scale=1200:630:force_original_aspect_ratio=increase,crop=1200:630', '-q:v', '4', out]);
    }
    return `${SITE}/${rel}`;
  }
  const m = (p.video || '').match(/\/video\/(\d+)/);
  if (m) return `https://vumbnail.com/${m[1]}.jpg`;
  const y = (p.video || '').match(/embed\/([^?]+)/);
  if (y) return `https://i.ytimg.com/vi/${y[1]}/hqdefault.jpg`;
  return `${SITE}/quinton-portrait-4.jpg`;
}

// ---------- one page per spot ----------
const pages = [];
const done = new Set();
for (const key of ['commercial', 'musicVideo', 'doc']) {
  for (const p of PORTFOLIO[key]) {
    if (done.has(p.slug)) continue;
    done.add(p.slug);
    const sec = SECTIONS[key];
    const [client, spot] = splitTitle(p.title);
    const pretty = spot ? `${client} “${spot}”` : client;
    const title = `${spot ? client + ' – ' + spot : client} | Cinematography by ${NAME}`;
    const desc = `${pretty}, a ${sec.phrase} shot by ${NAME}, ${ROLE.toLowerCase()}. Watch the full ${sec.phrase === 'documentary' ? 'film' : 'spot'}.`;
    const url = `${SITE}/portfolio/${p.slug}`;
    const image = ogImage(p);
    const info = dates[p.slug] || {};
    const upload = info.date || gitDate(p.cover ? p.cover.split('?')[0].replace(/^\//, '') : 'data.js') || today;
    let playUrl = p.video;
    if (p.type === 'youtube') playUrl += '?autoplay=0&rel=0';
    if (p.type === 'vimeo') playUrl += '?title=0&byline=0&portrait=0';
    if (p.type === 'wistia') playUrl += '?autoPlay=false';
    const video = {
      '@context': 'https://schema.org',
      '@type': 'VideoObject',
      name: p.title,
      description: desc,
      thumbnailUrl: [image],
      uploadDate: upload,
      creator: { '@type': 'Person', name: NAME, jobTitle: 'Director of Photography', url: SITE }
    };
    if (info.duration) video.duration = isoDuration(info.duration);
    if (p.type === 'file') video.contentUrl = SITE + p.video; else video.embedUrl = playUrl.split('?')[0];
    const player = p.type === 'file'
      ? `<div class="player"><video src="${p.video}" controls playsinline preload="metadata"></video></div>`
      : `<div class="player"><iframe src="${playUrl}" title="${esc(p.title)}" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen></iframe></div>`;
    const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  ${seoHead({ title, desc, url, image, type: 'video.other', extra: `\n  <script type="application/ld+json">${JSON.stringify(video)}</script>` })}
  <link rel="stylesheet" href="/site.css">
</head>
<body>
  <header class="hdr always"><a class="logo" href="/">Quinton Brogan</a><nav class="nav">${nav(sec.href)}</nav></header>
  <main class="detail" id="detail" data-pre="1">${player}<div class="dmeta"><h1>${esc(client)}${spot ? '<small>' + esc(spot) + '</small>' : ''}</h1><a class="kicker" href="${sec.href}">More ${sec.label} →</a></div></main>
  <section class="more" id="more" hidden><div class="kicker">More work</div><div class="grid" id="moregrid"></div></section>
  ${FOOTER}
  <script src="/data.js"></script>
  <script src="/site.js"></script>
  <script>renderProject();</script>
</body>
</html>
`;
    const dir = path.join(ROOT, 'portfolio', p.slug);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'index.html'), html);
    pages.push(url);
  }
}

// ---------- home, section, equipment, about ----------
function setHead(file, opts) {
  const f = path.join(ROOT, file);
  let h = fs.readFileSync(f, 'utf8');
  const block = seoHead(opts);
  if (h.includes('<!--seo-->')) h = h.replace(/<!--seo-->[\s\S]*?<!--\/seo-->/, block);
  else {
    h = h.replace(/\s*<meta name="description"[^>]*>/, '').replace(/\s*<title>[^<]*<\/title>/, '');
    h = h.replace('<link rel="stylesheet" href="/site.css">', block + '\n  <link rel="stylesheet" href="/site.css">');
  }
  fs.writeFileSync(f, h);
}
const homeImg = fs.existsSync(path.join(ROOT, 'og', 'shokz-directors-cut.jpg')) ? `${SITE}/og/shokz-directors-cut.jpg` : `${SITE}/quinton-portrait-4.jpg`;
const person = {
  '@context': 'https://schema.org',
  '@type': 'Person',
  name: NAME,
  jobTitle: 'Director of Photography',
  description: 'Cinematographer and director of photography for commercials, music videos and documentaries.',
  url: SITE,
  image: `${SITE}/quinton-portrait-4.jpg`,
  sameAs: ['https://www.instagram.com/quintonbrogan/', 'https://quintonbroganmusic.com']
};
setHead('index.html', {
  title: `${NAME} | Cinematographer & Director of Photography`,
  desc: `${NAME} is a cinematographer and director of photography for commercials, food & beverage, music videos and documentaries. See his work for Bumble, Panasonic, Best Buy, Duracell and more.`,
  url: SITE + '/', image: homeImg,
  extra: `\n  <script type="application/ld+json">${JSON.stringify(person)}</script>`
});
const sectionPages = [
  ['commercial.html', '/commercial', `Commercial Work | ${NAME}, Director of Photography`, `Commercials shot by cinematographer ${NAME} for brands including Bumble, Panasonic, Best Buy, Duracell, Deloitte and Keurig.`],
  ['food-bev.html', '/food-bev', `Food & Beverage | ${NAME}, Director of Photography`, `Food and beverage commercials shot by cinematographer ${NAME}: Panasonic, Country Crock, Wawa, Keurig, Dietz & Watson, Best Buy and Peerspace.`],
  ['music-video.html', '/music-video', `Music Videos | ${NAME}, Director of Photography`, `Music videos shot by cinematographer ${NAME}.`],
  ['docu.html', '/docu', `Documentary | ${NAME}, Director of Photography`, `Documentary and branded doc work shot by cinematographer ${NAME}, including Red Bull and Mitsubishi x Atlas Obscura.`],
  ['equipment.html', '/equipment', `Equipment | ${NAME}, Director of Photography`, `Camera, lens and grip packages: Sony Venice with full frame and anamorphic, ARRI Signature Primes, Aaton XTR Prod Super 16 and a MotoCrane Ultra arm car.`],
  ['about.html', '/about', `About | ${NAME}, Cinematographer`, `${NAME} is a cinematographer drawn to natural light and the craft of creating it. Contact and representation details.`]
];
for (const [file, href, title, desc] of sectionPages) setHead(file, { title, desc, url: SITE + href, image: homeImg });

// ---------- sitemap + robots ----------
const urls = [SITE + '/', ...sectionPages.map(s => SITE + s[1]), ...pages];
fs.writeFileSync(path.join(ROOT, 'sitemap.xml'),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
  urls.map(u => `  <url><loc>${u}</loc><lastmod>${today}</lastmod></url>`).join('\n') + `\n</urlset>\n`);
fs.writeFileSync(path.join(ROOT, 'robots.txt'), `User-agent: *\nAllow: /\nDisallow: /_ideas/\n\nSitemap: ${SITE}/sitemap.xml\n`);

console.log(`built ${pages.length} spot pages, ${urls.length} sitemap urls`);
