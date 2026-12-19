// Movie max TV: remote-control (D-pad) navigation and big-screen layout for the website.
// Arrows move a visible highlight between links and buttons; OK opens; play keys drive the video.
(function () {
  if (window.__mmxTv) return;
  window.__mmxTv = true;
  var doc = document;

  function setup() {
    var vp = doc.querySelector('meta[name="viewport"]');
    if (vp) vp.setAttribute("content", "width=1280");
    doc.documentElement.classList.add("tv-app");
    if (!doc.getElementById("mmx-tv-style")) {
      var st = doc.createElement("style");
      st.id = "mmx-tv-style";
      st.textContent =
        "html.tv-app a:focus,html.tv-app button:focus,html.tv-app [tabindex]:focus,html.tv-app [role=button]:focus," +
        "html.tv-app input:focus,html.tv-app select:focus,html.tv-app textarea:focus,html.tv-app video:focus" +
        "{outline:4px solid #fff !important;outline-offset:3px !important;" +
        "box-shadow:0 0 0 8px rgba(145,63,255,.85) !important;border-radius:8px;position:relative;z-index:5}" +
        "html.tv-app{scroll-behavior:auto !important}";
      (doc.head || doc.documentElement).appendChild(st);
    }
  }
  if (doc.head) setup();
  doc.addEventListener("DOMContentLoaded", setup);

  var SELECTOR =
    'a[href],button:not([disabled]),input:not([disabled]):not([type="hidden"]),select:not([disabled]),' +
    'textarea:not([disabled]),[role="button"],[role="tab"],[role="menuitem"],[tabindex]:not([tabindex="-1"]),video[controls]';

  function scope() {
    // An open window (plans, sign-in, menus) keeps the highlight inside it.
    var open = doc.querySelectorAll('[role="dialog"],[aria-modal="true"],[role="menu"]');
    for (var i = open.length - 1; i >= 0; i--) {
      var r = open[i].getBoundingClientRect();
      if (r.width > 0 && r.height > 0) return open[i];
    }
    return doc;
  }

  function candidates() {
    var list = scope().querySelectorAll(SELECTOR);
    var out = [];
    for (var i = 0; i < list.length; i++) {
      var el = list[i];
      var r = el.getBoundingClientRect();
      if (r.width < 4 || r.height < 4) continue;
      var cs = getComputedStyle(el);
      if (cs.visibility === "hidden" || cs.pointerEvents === "none" || Number(cs.opacity) === 0) continue;
      out.push({ el: el, r: r });
    }
    return out;
  }

  function overlap(a1, a2, b1, b2) { return Math.min(a2, b2) - Math.max(a1, b1); }

  /** Nearest target in a direction: closest along the axis, strongly preferring ones in line. */
  function pick(cur, items, dir) {
    var best = null, bestScore = Infinity;
    for (var i = 0; i < items.length; i++) {
      var r = items[i].r;
      if (items[i].el === cur.el) continue;
      var main, cross;
      if (dir === "right") { if (r.left < cur.r.right - 2 && (r.left + r.right) / 2 <= cur.r.right) continue; main = Math.max(0, r.left - cur.r.right); cross = overlap(r.top, r.bottom, cur.r.top, cur.r.bottom); }
      else if (dir === "left") { if (r.right > cur.r.left + 2 && (r.left + r.right) / 2 >= cur.r.left) continue; main = Math.max(0, cur.r.left - r.right); cross = overlap(r.top, r.bottom, cur.r.top, cur.r.bottom); }
      else if (dir === "down") { if (r.top < cur.r.bottom - 2 && (r.top + r.bottom) / 2 <= cur.r.bottom) continue; main = Math.max(0, r.top - cur.r.bottom); cross = overlap(r.left, r.right, cur.r.left, cur.r.right); }
      else { if (r.bottom > cur.r.top + 2 && (r.top + r.bottom) / 2 >= cur.r.top) continue; main = Math.max(0, cur.r.top - r.bottom); cross = overlap(r.left, r.right, cur.r.left, cur.r.right); }
      // In line: only the distance counts. Out of line: the sideways gap costs triple, plus a fixed penalty.
      var score = cross > 0 ? main : main + -cross * 3 + 400;
      if (score < bestScore) { bestScore = score; best = items[i]; }
    }
    return best;
  }

  function onScreen(r) { return r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth; }

  function focusEl(el) {
    try { el.focus({ preventScroll: true }); } catch (e) { el.focus(); }
    el.scrollIntoView({ block: "center", inline: "center" });
  }

  function typing(el) {
    if (!el) return false;
    if (el.tagName === "TEXTAREA" || el.isContentEditable) return true;
    return el.tagName === "INPUT" && !/^(button|submit|checkbox|radio|range|file|image|reset)$/i.test(el.type || "text");
  }

  function activeVideo() {
    var fs = doc.fullscreenElement;
    var v = fs ? (fs.tagName === "VIDEO" ? fs : fs.querySelector("video")) : null;
    if (!v && doc.activeElement && doc.activeElement.tagName === "VIDEO") v = doc.activeElement;
    return v;
  }

  window.__mmxTvMedia = function (act) {
    var v = activeVideo() || doc.querySelector("video");
    if (!v) return;
    if (act === "toggle") { if (v.paused) v.play(); else v.pause(); }
    else if (act === "forward") v.currentTime = Math.min((v.duration || 1e9), v.currentTime + 10);
    else if (act === "back") v.currentTime = Math.max(0, v.currentTime - 10);
  };

  var DIRS = { ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right" };

  doc.addEventListener("keydown", function (e) {
    var dir = DIRS[e.key];
    var active = doc.activeElement;
    var video = activeVideo();
    // While a video has the screen or the highlight: left/right seek, OK plays or pauses.
    if (video && (doc.fullscreenElement || active === video)) {
      if (dir === "left" || dir === "right") { e.preventDefault(); e.stopPropagation(); window.__mmxTvMedia(dir === "right" ? "forward" : "back"); return; }
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); e.stopPropagation(); window.__mmxTvMedia("toggle"); return; }
      if (doc.fullscreenElement) return;
    }
    if (!dir) return;
    if (typing(active) && (dir === "left" || dir === "right")) return; // move the text cursor
    if (active && active.tagName === "SELECT") return;
    e.preventDefault();
    e.stopPropagation();
    var items = candidates();
    if (!items.length) { scrollBy(0, dir === "down" ? innerHeight * 0.5 : dir === "up" ? -innerHeight * 0.5 : 0); return; }
    var cur = null;
    if (active && active !== doc.body && scope().contains(active)) {
      var ar = active.getBoundingClientRect();
      if (ar.width > 0 && onScreen(ar)) cur = { el: active, r: ar };
    }
    if (!cur) {
      // Nothing highlighted yet (or it scrolled away): start at the first target on screen.
      var first = null;
      for (var i = 0; i < items.length; i++) if (onScreen(items[i].r) && items[i].r.top >= 0) { first = items[i]; break; }
      focusEl((first || items[0]).el);
      return;
    }
    var next = pick(cur, items, dir);
    if (next) focusEl(next.el);
    else if (dir === "down" || dir === "up") scrollBy(0, dir === "down" ? innerHeight * 0.5 : -innerHeight * 0.5);
  }, true);
})();
