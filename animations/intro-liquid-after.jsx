// What the heading does after the liquid intro, as named segments (comp
// markers, exported to Lottie `markers`) that animations/heading.state.mjs plays:
//   idle    a calm 6 s loop: the swoosh's gradient drifts, the full stop breathes,
//           and a small dot rolls along the swoosh and hops off the end
//   poke-N  one per glyph (N is its index in TEXT, as in the layer name "char N x"):
//           the touched letter hops with a squash and stretch, the hop ripples out
//           to its neighbours, and sparks fly off it; the full stop pops a little sun
//   party   every fifth poke: the letters jump in a wave, confetti bursts from the
//           swoosh, the sun pops and the swoosh re-draws
//   scroll  scrubbed by scroll position: the swoosh retracts and the letters burst
//           back into dots that float up
// Every segment starts (and all but scroll end) on the intro's last frame,
// so the hand-off from intro-liquid.json is seamless: same glyph layout and
// swoosh as intro-liquid.jsx, which this must keep matching.

var TEXT = "Hi, I'm Sunny.";
var FONT = "Montserrat-Light";
var SIZE = 192;
var INK = [0.13, 0.13, 0.13];
var W = 1600, H = 280, FPS = 30;
var BASELINE = 200;
var PURPLE = [0x43 / 255, 0, 0x89 / 255];
var GREEN = [0x82 / 255, 1, 0xa1 / 255];
var STOPS = [PURPLE, [0x6a / 255, 0x2c / 255, 0xd8 / 255], [0x1f / 255, 0xbf / 255, 0x9a / 255], GREEN];
function mix(t) {
  var f = Math.max(0, Math.min(1, t)) * (STOPS.length - 1);
  var k = Math.min(Math.floor(f), STOPS.length - 2), u = f - k, a = STOPS[k], b = STOPS[k + 1];
  return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u];
}
var seed = 11;
function rand() {
  seed = (seed * 1664525 + 1013904223) % 4294967296;
  return seed / 4294967296;
}

// Segments, in seconds, on whole frames. Gaps between them hold the rest frame. The
// pokes, party and scroll are laid out after the glyphs are measured, below.
function F(t) {
  return Math.round(t * FPS) / FPS;
}
var IDLE = [0, 6];
var comp = app.project.items.addComp("Intro", W, H, 1, 40, FPS);
comp.bgColor = [1, 1, 1];
function marker(name, seg) {
  var mv = new MarkerValue(name);
  mv.duration = seg[1] - seg[0];
  comp.markerProperty.setValueAtTime(seg[0], mv);
}
marker("idle", IDLE);

function ease(prop, keyIndex, inInfl, outInfl) {
  prop.setTemporalEaseAtKey(keyIndex, [new KeyframeEase(0, inInfl)], [new KeyframeEase(0, outInfl)]);
}
// Keys [[t, v], ...], appended to any the property already has; eased in and out.
function keys(prop, list, infl) {
  for (var k = 0; k < list.length; k++) {
    var idx = prop.setValueAtTime(list[k][0], list[k][1]);
    if (typeof idx !== "number") idx = prop.nearestKeyIndex(list[k][0]);
    ease(prop, idx, infl || 70, infl || 70);
  }
}
function xf(layer, name) {
  return layer.property("ADBE Transform Group").property(name);
}
function dotLayer(name, center, diameter, color) {
  var l = comp.layers.addShape();
  l.name = name;
  xf(l, "ADBE Position").setValue(center);
  var v = l.property("ADBE Root Vectors Group").addProperty("ADBE Vector Group").property("ADBE Vectors Group");
  v.addProperty("ADBE Vector Shape - Ellipse").property("ADBE Vector Ellipse Size").setValue([diameter, diameter]);
  v.addProperty("ADBE Vector Graphic - Fill").property("ADBE Vector Fill Color").setValue(color);
  xf(l, "ADBE Scale").setValue([0, 0]);
  return l;
}
function strokeLayer(name, verts, color, width) {
  var l = comp.layers.addShape();
  l.name = name;
  xf(l, "ADBE Position").setValue([0, 0]);
  var v = l.property("ADBE Root Vectors Group").addProperty("ADBE Vector Group").property("ADBE Vectors Group");
  var s = new Shape();
  s.vertices = verts;
  s.closed = false;
  v.addProperty("ADBE Vector Shape - Group").property("ADBE Vector Shape").setValue(s);
  var st = v.addProperty("ADBE Vector Graphic - Stroke");
  st.property("ADBE Vector Stroke Color").setValue(color);
  st.property("ADBE Vector Stroke Width").setValue(width);
  st.property("ADBE Vector Stroke Line Cap").setValue(2);
  var tr = v.addProperty("ADBE Vector Filter - Trim");
  var start = tr.property("ADBE Vector Trim Start"), end = tr.property("ADBE Vector Trim End");
  end.setValue(0);
  return { layer: l, start: start, end: end };
}

// ---- Layout: the same kerned glyph places as intro-liquid.jsx ----
function styleText(layer, s) {
  var prop = layer.property("ADBE Text Properties").property("ADBE Text Document");
  var td = prop.value;
  td.text = s;
  td.font = FONT;
  td.fontSize = SIZE;
  td.fillColor = INK;
  td.applyStroke = false;
  td.justification = ParagraphJustification.LEFT_JUSTIFY;
  prop.setValue(td);
}
var probe = comp.layers.addText(TEXT);
styleText(probe, TEXT);
var whole = probe.sourceRectAtTime(0, false);
var originX = W / 2 - (whole.left + whole.width / 2);
var glyphs = [];
for (var i = 0; i < TEXT.length; i++) {
  var ch = TEXT.charAt(i);
  if (ch === " ") continue;
  styleText(probe, TEXT.substring(0, i + 1));
  var prefix = probe.sourceRectAtTime(0, false);
  glyphs.push({ ch: ch, index: i, inkRight: prefix.left + prefix.width });
}
probe.remove();

var sunnyLeft = null, sunnyRight = null, stop = null;
for (var g = 0; g < glyphs.length; g++) {
  var gl = glyphs[g];
  var layer = comp.layers.addText(gl.ch);
  layer.name = "char " + gl.index + " " + gl.ch;
  styleText(layer, gl.ch);
  var r = layer.sourceRectAtTime(0, false);
  var x = originX + gl.inkRight - (r.left + r.width);
  var cx = r.left + r.width / 2, cy = r.top + r.height / 2;
  xf(layer, "ADBE Anchor Point").setValue([cx, cy]);
  gl.rest = [x + cx, BASELINE + cy];
  gl.top = BASELINE + r.top;
  gl.size = [r.width, r.height];
  gl.layer = layer;
  xf(layer, "ADBE Position").setValue(gl.rest);
  if (gl.index >= 8 && gl.index <= 12) {
    if (sunnyLeft === null) sunnyLeft = x + r.left;
    sunnyRight = x + r.left + r.width;
  }
  if (gl.ch === ".") stop = gl;
}

// ---- Hit areas: what the state machine hit-tests for touches ----
// A glyph's own bounds are a sliver for "I", "," or "." (2 px wide on a phone), so each
// glyph gets an invisible rectangle, "hit N x", spanning its column to halfway to its
// neighbours, at the bottom of the stack.
for (var hg = 0; hg < glyphs.length; hg++) {
  var gh = glyphs[hg], left = gh.rest[0] - gh.size[0] / 2, right = gh.rest[0] + gh.size[0] / 2;
  var prev = glyphs[hg - 1], next = glyphs[hg + 1];
  var hx0 = prev ? (left + prev.rest[0] + prev.size[0] / 2) / 2 : left - 24;
  var hx1 = next ? (right + next.rest[0] - next.size[0] / 2) / 2 : right + 24;
  var hit = comp.layers.addShape();
  hit.name = "hit " + gh.index + " " + gh.ch;
  xf(hit, "ADBE Position").setValue([0, 0]);
  var hv = hit.property("ADBE Root Vectors Group").addProperty("ADBE Vector Group").property("ADBE Vectors Group");
  var rect = hv.addProperty("ADBE Vector Shape - Rect");
  rect.property("ADBE Vector Rect Size").setValue([hx1 - hx0, 220]);
  rect.property("ADBE Vector Rect Position").setValue([(hx0 + hx1) / 2, 150]);
  var hf = hv.addProperty("ADBE Vector Graphic - Fill");
  hf.property("ADBE Vector Fill Color").setValue([1, 1, 1]);
  hf.property("ADBE Vector Fill Opacity").setValue(0);
  hit.moveToEnd();
}

// ---- The swoosh, exactly as the intro leaves it (colours set by build.sh) ----
var swoosh = comp.layers.addShape();
swoosh.name = "swoosh";
xf(swoosh, "ADBE Position").setValue([0, 0]);
var sv = swoosh.property("ADBE Root Vectors Group").addProperty("ADBE Vector Group").property("ADBE Vectors Group");
var y = BASELINE + 38, x0 = sunnyLeft - 6, x1 = sunnyRight + 10, L = x1 - x0;
var P0 = [x0, y + 6], P1 = [x0 + L * 0.35, y + 20], P2 = [x1 - L * 0.45, y - 4], P3 = [x1, y - 8];
var shp = new Shape();
shp.vertices = [P0, P3];
shp.inTangents = [[0, 0], [P2[0] - P3[0], P2[1] - P3[1]]];
shp.outTangents = [[P1[0] - P0[0], P1[1] - P0[1]], [0, 0]];
shp.closed = false;
sv.addProperty("ADBE Vector Shape - Group").property("ADBE Vector Shape").setValue(shp);
var gs = sv.addProperty("ADBE Vector Graphic - G-Stroke");
gs.property("Stroke Width").setValue(12);
gs.property("Line Cap").setValue(2);
var gStart = gs.property("Start Point"), gEnd = gs.property("End Point");
gStart.setValue([x0, y]);
gEnd.setValue([x1, y]);
var trim = sv.addProperty("ADBE Vector Filter - Trim");
var sStart = trim.property("Start"), sEnd = trim.property("End");
sEnd.setValue(100);

// A point on the swoosh and the upward normal there, for things that ride it.
function onSwoosh(t, lift) {
  var u = 1 - t;
  var bx = u * u * u * P0[0] + 3 * u * u * t * P1[0] + 3 * u * t * t * P2[0] + t * t * t * P3[0];
  var by = u * u * u * P0[1] + 3 * u * u * t * P1[1] + 3 * u * t * t * P2[1] + t * t * t * P3[1];
  var dx = 3 * u * u * (P1[0] - P0[0]) + 6 * u * t * (P2[0] - P1[0]) + 3 * t * t * (P3[0] - P2[0]);
  var dy = 3 * u * u * (P1[1] - P0[1]) + 6 * u * t * (P2[1] - P1[1]) + 3 * t * t * (P3[1] - P2[1]);
  var n = Math.sqrt(dx * dx + dy * dy);
  return [bx + (dy / n) * lift, by - (dx / n) * lift];
}

// ================= idle (0–6 s, loops) =================
// The gradient drifts right and back, so the purple-to-green blend slides along.
var DRIFT = L * 0.35;
keys(gStart, [[IDLE[0], [x0, y]], [3, [x0 + DRIFT, y]], [IDLE[1], [x0, y]]], 60);
keys(gEnd, [[IDLE[0], [x1, y]], [3, [x1 + DRIFT, y]], [IDLE[1], [x1, y]]], 60);

// The full stop breathes once.
var stopScale = xf(stop.layer, "ADBE Scale");
keys(stopScale, [[1.6, [100, 100]], [1.9, [128, 128]], [2.3, [100, 100]]], 60);

// A small dot pops onto the swoosh's left end, rolls along it, hops off the
// right end and pops.
var R = 9, LIFT = R + 6; // the stroke is 12 wide
var roller = dotLayer("roller", onSwoosh(0.03, LIFT), R * 2, mix(0.15));
var rpos = xf(roller, "ADBE Position"), rscl = xf(roller, "ADBE Scale");
var ROLL = [3.2, 4.9];
keys(rscl, [[ROLL[0], [0, 0]], [ROLL[0] + 0.18, [120, 120]], [ROLL[0] + 0.3, [100, 100]]], 60);
var steps = 8;
for (var s = 0; s <= steps; s++) {
  var f = s / steps;
  // ease in and out along the curve
  var tt = 0.03 + 0.94 * (f * f * (3 - 2 * f));
  rpos.setValueAtTime(ROLL[0] + 0.3 + (ROLL[1] - ROLL[0] - 0.3) * f, onSwoosh(tt, LIFT));
}
var endPt = onSwoosh(0.97, LIFT);
// Off the end and down to the right, clear of the full stop above it.
keys(rpos, [[ROLL[1] + 0.2, [endPt[0] + 40, endPt[1] - 10]], [ROLL[1] + 0.44, [endPt[0] + 76, endPt[1] + 22]]], 55);
keys(rscl, [[ROLL[1] + 0.3, [100, 100]], [ROLL[1] + 0.46, [140, 140]], [ROLL[1] + 0.58, [0, 0]]], 60);

// ================= shared reactions =================
// A springy hop on one glyph, from rest at t back to rest. a: height in px; rot: tilt
// in degrees; squash: squash and stretch, with the position compensating so the
// letter's foot stays on the baseline (the anchor is the glyph's centre).
// The wind-up squash is one frame: any longer and a touch feels laggy.
var WIND = 1 / FPS;
function hop(gl, t, a, rot, squash) {
  var pos = xf(gl.layer, "ADBE Position"), r = gl.rest, h = gl.size[1];
  if (squash) {
    var u = t + WIND;
    keys(pos, [[t, r], [u, [r[0], r[1] + h * 0.05]], [u + 0.16, [r[0], r[1] - a]], [u + 0.34, [r[0], r[1] + h * 0.04]], [u + 0.46, [r[0], r[1] - a * 0.12]], [u + 0.58, r]], 60);
    keys(xf(gl.layer, "ADBE Scale"), [[t, [100, 100]], [u, [108, 90]], [u + 0.16, [94, 108]], [u + 0.34, [107, 92]], [u + 0.46, [99, 102]], [u + 0.58, [100, 100]]], 60);
    if (rot) keys(xf(gl.layer, "ADBE Rotate Z"), [[t, 0], [u + 0.16, rot], [u + 0.34, -rot * 0.4], [u + 0.52, 0]], 60);
    return u + 0.58;
  }
  keys(pos, [[t, r], [t + 0.18, [r[0], r[1] - a]], [t + 0.34, [r[0], r[1] + a * 0.15]], [t + 0.46, r]], 60);
  if (rot) keys(xf(gl.layer, "ADBE Rotate Z"), [[t, 0], [t + 0.24, rot], [t + 0.42, -rot * 0.4], [t + 0.6, 0]], 60);
  return t + 0.46;
}

// The little sun behind the full stop, with rays. pop(t) shows it once from t and
// returns when it's gone. After each use the rays' trims are put back to 0/0 one
// frame later, so every rest frame matches frame 0 exactly.
var sc = stop.rest;
var sun = dotLayer("sun", sc, 54, mix(0.72));
sun.moveToEnd(); // behind the glyphs
var sunScl = xf(sun, "ADBE Scale");
var RAYS = 8, rays = [];
for (var k = 0; k < RAYS; k++) {
  var a = (k / RAYS) * Math.PI * 2 - Math.PI / 2;
  var r0 = 40, r1 = 64 + (k % 2) * 14;
  rays.push(strokeLayer("ray " + (k + 1), [[sc[0] + Math.cos(a) * r0, sc[1] + Math.sin(a) * r0], [sc[0] + Math.cos(a) * r1, sc[1] + Math.sin(a) * r1]], k % 2 ? mix(0.25) : mix(0.8), 7));
}
function pop(t) {
  keys(sunScl, [[t, [0, 0]], [t + 0.16, [118, 118]], [t + 0.3, [100, 100]], [t + 0.5, [100, 100]], [t + 0.7, [0, 0]]], 60);
  for (var k2 = 0; k2 < RAYS; k2++) {
    var rt = t + 0.1 + (k2 % 2) * 0.04, done = F(rt + 0.42);
    keys(rays[k2].end, [[rt, 0], [rt + 0.18, 100]], 70);
    keys(rays[k2].start, [[rt + 0.22, 0], [done, 100]], 70);
    rays[k2].end.setValueAtTime(done + 1 / FPS, 0);
    rays[k2].start.setValueAtTime(done + 1 / FPS, 0);
  }
  return t + 0.7;
}

// The swoosh wipes away left to right, then draws again. Key times snap to whole
// frames, so the reset is exactly one frame after the wipe ends.
function redraw(t) {
  var wiped = F(t + 0.3), reset = wiped + 1 / FPS;
  keys(sStart, [[t, 0], [wiped, 100]], 70);
  sStart.setValueAtTime(reset, 0);
  keys(sEnd, [[t, 100], [wiped, 100]], 70);
  sEnd.setValueAtTime(reset, 0);
  keys(sEnd, [[wiped + 0.06, 0], [wiped + 0.56, 100]], 80);
  return wiped + 0.56;
}

// Three sparks, reused by every poke: hidden (scale 0) except while flying.
var SPARK_DIRS = [-125, -90, -55], sparks = [];
for (var sp = 0; sp < SPARK_DIRS.length; sp++) {
  sparks.push(dotLayer("spark " + (sp + 1), glyphs[0].rest, 14 + (sp % 2) * 5, mix(0.15 + 0.35 * sp)));
}
function fling(gl, t) {
  var origin = [gl.rest[0], Math.max(40, gl.top - 6)];
  for (var s2 = 0; s2 < sparks.length; s2++) {
    var ang = (SPARK_DIRS[s2] * Math.PI) / 180, dist = 46 + (s2 % 2) * 14;
    var to = [origin[0] + Math.cos(ang) * dist, Math.max(16, origin[1] + Math.sin(ang) * dist)];
    var p = xf(sparks[s2], "ADBE Position"), s = xf(sparks[s2], "ADBE Scale");
    p.setValueAtTime(F(t), origin); // jumps while hidden
    // They leave as the letter lifts off.
    var go = t + WIND + 0.1;
    keys(p, [[go, origin], [go + 0.38, to]], 50);
    keys(s, [[go, [0, 0]], [go + 0.08, [110, 110]], [go + 0.24, [90, 90]], [go + 0.38, [0, 0]]], 60);
  }
  return t + WIND + 0.48;
}

// ================= pokes: one per glyph =================
var cursor = F(IDLE[1] + 0.5), segments = [];
var A = 34; // the touched letter's hop; neighbours get 0.6x per letter of distance
for (var p0 = 0; p0 < glyphs.length; p0++) {
  var t0 = cursor, touched = glyphs[p0], end = t0;
  var tilt = rand() < 0.5 ? -5 : 5;
  for (var q = 0; q < glyphs.length; q++) {
    var d = Math.abs(q - p0), amp = A * Math.pow(0.6, d);
    // The full stop stays put and becomes the sun's dark centre.
    if (amp < 4 || glyphs[q] === stop) continue;
    var lean = d === 1 ? (q > p0 ? 3 : -3) : 0; // neighbours tilt away from the touch
    end = Math.max(end, d === 0 ? hop(touched, t0, A, tilt, true) : hop(glyphs[q], t0 + 0.06 * d, amp, lean, false));
  }
  end = Math.max(end, touched === stop ? pop(t0) : fling(touched, t0));
  var seg = [t0, F(end + 0.04)];
  marker("poke-" + touched.index, seg);
  segments.push("poke-" + touched.index + " " + seg[0].toFixed(2) + "-" + seg[1].toFixed(2));
  cursor = F(seg[1] + 0.3);
}

// ================= party: every fifth poke =================
// The letters jump in a wave; when it reaches the full stop, the sun pops there.
var party0 = cursor, partyEnd = party0, wave = 0;
for (var g2 = 0; g2 < glyphs.length; g2++) {
  if (glyphs[g2] === stop) continue;
  wave = party0 + 0.18 + g2 * 0.04;
  partyEnd = Math.max(partyEnd, hop(glyphs[g2], wave, 40, g2 % 2 ? 7 : -7, true));
}
partyEnd = Math.max(partyEnd, pop(wave + 0.16), redraw(party0 + 0.05));
// Confetti: dots thrown up from along the swoosh, behind the letters, sampled every
// other frame under gravity (linear keys between samples), shrinking away before
// they land. Peaks stay inside the frame: lottie clips at the comp's edges.
var CONFETTI = 16, G = 900;
for (var c = 0; c < CONFETTI; c++) {
  var u0 = 0.04 + 0.92 * (c / (CONFETTI - 1));
  var from = onSwoosh(u0, 0), vx = (rand() - 0.5) * 440, vy = -(470 + rand() * 140);
  var flight = (2 * -vy) / G * 0.9, launch = F(party0 + 0.22 + rand() * 0.3);
  var size = 14 + Math.round(rand() * 8);
  var conf = dotLayer("confetti " + (c + 1), from, size, mix(rand()));
  conf.moveToEnd();
  var cp = xf(conf, "ADBE Position"), cs = xf(conf, "ADBE Scale");
  for (var f2 = 0; f2 * 2 / FPS <= flight + 1e-6; f2++) {
    var tt2 = (f2 * 2) / FPS;
    var cx2 = Math.min(W - size, Math.max(size, from[0] + vx * tt2));
    cp.setValueAtTime(launch + tt2, [cx2, Math.max(size, from[1] + vy * tt2 + 0.5 * G * tt2 * tt2)]);
  }
  keys(cs, [[launch, [0, 0]], [launch + 0.08, [100, 100]], [launch + flight - 0.25, [100, 100]], [launch + flight, [0, 0]]], 60);
  partyEnd = Math.max(partyEnd, launch + flight);
}
var PARTY = [party0, F(partyEnd + 0.04)];
marker("party", PARTY);

// ================= scroll (scrubbed) =================
var SCROLL = [F(PARTY[1] + 0.5), F(PARTY[1] + 1.5)];
marker("scroll", SCROLL);
// Linear-ish keys: the scroll position is the easing.
var c0 = SCROLL[0], cd = SCROLL[1] - SCROLL[0];
keys(sEnd, [[c0, 100], [c0 + cd * 0.45, 0]], 20);
for (var g3 = 0; g3 < glyphs.length; g3++) {
  var gb = glyphs[g3];
  var tb = c0 + cd * (0.05 + 0.5 * (g3 / (glyphs.length - 1)));
  var gl3 = gb.layer;
  keys(xf(gl3, "ADBE Scale"), [[tb, [100, 100]], [tb + cd * 0.18, [20, 20]]], 30);
  keys(xf(gl3, "ADBE Opacity"), [[tb + cd * 0.06, 100], [tb + cd * 0.18, 0]], 30);
  // Each letter leaves a dot that floats up and away, staying inside the frame.
  var bubble = dotLayer("bubble " + gb.index, gb.rest, 30 + rand() * 18, mix(g3 / (glyphs.length - 1)));
  var bp = xf(bubble, "ADBE Position"), bs = xf(bubble, "ADBE Scale");
  var dx = (rand() - 0.5) * 120, rise = 70 + rand() * 50;
  keys(bs, [[tb + cd * 0.08, [0, 0]], [tb + cd * 0.2, [110, 110]], [SCROLL[1] - cd * 0.08, [70, 70]], [SCROLL[1], [0, 0]]], 30);
  keys(bp, [[tb + cd * 0.1, gb.rest], [SCROLL[1], [gb.rest[0] + dx, Math.max(30, gb.rest[1] - rise)]]], 30);
}

comp.duration = SCROLL[1] + 0.1;
writeLn("idle " + IDLE + "; " + segments.join(", ") + "; party " + PARTY + "; scroll " + SCROLL);
