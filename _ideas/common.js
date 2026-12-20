// Shared helpers for the layout mockups. Reads the real PORTFOLIO from /data.js.
function ideaItems(cat) {
  var groups = cat ? [cat] : ['commercial', 'musicVideo', 'doc'];
  var labels = { commercial: 'Commercial', musicVideo: 'Music Video', doc: 'Doc' };
  var out = [];
  groups.forEach(function (g) {
    PORTFOLIO[g].forEach(function (p) {
      if (!p.cover) return;
      var parts = p.title.split(/\s+[-–]\s+/);
      out.push({
        slug: p.slug, cover: p.cover, title: p.title,
        client: parts.length > 1 ? parts[0] : p.title,
        spot: parts.length > 1 ? parts.slice(1).join(' - ') : '',
        category: labels[g]
      });
    });
  });
  return out;
}

function ideaVideo(src, eager) {
  var v = document.createElement('video');
  v.muted = true; v.loop = true; v.playsInline = true; v.autoplay = true;
  v.setAttribute('muted', ''); v.setAttribute('playsinline', '');
  v.preload = 'none';
  if (eager) { v.src = src; } else { v.dataset.src = src; }
  return v;
}

// Load + play videos only while on screen.
function ideaObserve(root) {
  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      var v = e.target;
      if (e.isIntersecting) {
        if (!v.src && v.dataset.src) v.src = v.dataset.src;
        var p = v.play(); if (p && p.catch) p.catch(function () {});
      } else { v.pause(); }
    });
  }, { rootMargin: '200px' });
  (root || document).querySelectorAll('video').forEach(function (v) { io.observe(v); });
}
