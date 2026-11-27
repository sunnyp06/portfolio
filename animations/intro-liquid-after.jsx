// What the heading does after the liquid intro, as named segments (comp
// markers, exported to Lottie `markers`) that KineticIntro plays:
//   idle   a calm 6 s loop: the swoosh's gradient drifts, the full stop breathes,
//          and a small dot rolls along the swoosh and hops off the end
//   hover  letters ripple in a wave, a little sun pops from the full stop and the
//          swoosh re-draws
//   scroll scrubbed by scroll position: the swoosh retracts and the letters burst
//          back into dots that float up
// Every segment starts (and idle and hover end) on the intro's last frame,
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

// Segments, in seconds. Gaps between them hold the rest frame.
var IDLE = [0, 6], HOVER = [6.5, 7.9], SCROLL = [8.5, 9.5];
var comp = app.project.items.addComp("Intro", W, H, 1, SCROLL[1] + 0.1, FPS);
comp.bgColor = [1, 1, 1];
function marker(name, seg) {
  var mv = new MarkerValue(name);
  mv.duration = seg[1] - seg[0];
  comp.markerProperty.setValueAtTime(seg[0], mv);
}
marker("idle", IDLE);
marker("hover", HOVER);
marker("scroll", SCROLL);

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

// ================= hover (6.5–7.9 s) =================
// A wave runs through the letters.
var h0 = HOVER[0];
for (var g2 = 0; g2 < glyphs.length; g2++) {
  var gw = glyphs[g2];
  var tw = h0 + g2 * 0.045;
  var gpos = xf(gw.layer, "ADBE Position");
  keys(gpos, [[tw, gw.rest], [tw + 0.16, [gw.rest[0], gw.rest[1] - 22]], [tw + 0.34, [gw.rest[0], gw.rest[1] + 3]], [tw + 0.46, gw.rest]], 60);
  if (gw !== stop) {
    var gscl = xf(gw.layer, "ADBE Scale");
    keys(gscl, [[tw, [100, 100]], [tw + 0.16, [104, 108]], [tw + 0.34, [100, 100]]], 60);
  }
}
// A little sun pops behind the full stop as the wave reaches it, with rays.
var sunAt = h0 + (glyphs.length - 1) * 0.045 + 0.14;
var sc = stop.rest;
var sun = dotLayer("sun", sc, 54, mix(0.72));
sun.moveToEnd(); // behind the glyphs
var sunScl = xf(sun, "ADBE Scale");
keys(sunScl, [[sunAt, [0, 0]], [sunAt + 0.16, [118, 118]], [sunAt + 0.3, [100, 100]], [sunAt + 0.5, [100, 100]], [sunAt + 0.7, [0, 0]]], 60);
var RAYS = 8;
for (var k = 0; k < RAYS; k++) {
  var a = (k / RAYS) * Math.PI * 2 - Math.PI / 2;
  var r0 = 40, r1 = 64 + (k % 2) * 14;
  var ray = strokeLayer("ray " + (k + 1), [[sc[0] + Math.cos(a) * r0, sc[1] + Math.sin(a) * r0], [sc[0] + Math.cos(a) * r1, sc[1] + Math.sin(a) * r1]], k % 2 ? mix(0.25) : mix(0.8), 7);
  var rt = sunAt + 0.1 + (k % 2) * 0.04;
  keys(ray.end, [[rt, 0], [rt + 0.18, 100]], 70);
  keys(ray.start, [[rt + 0.22, 0], [rt + 0.42, 100]], 70);
}
// The swoosh wipes away left to right, then draws again. Key times snap to
// whole frames, so the reset is exactly one frame after the wipe ends.
var sw = h0 + 0.05, wiped = Math.round((sw + 0.3) * FPS) / FPS, reset = wiped + 1 / FPS;
keys(sStart, [[sw, 0], [wiped, 100]], 70);
sStart.setValueAtTime(reset, 0);
keys(sEnd, [[wiped, 100]], 70);
sEnd.setValueAtTime(reset, 0);
keys(sEnd, [[wiped + 0.06, 0], [wiped + 0.56, 100]], 80);

// ================= scroll (8.5–9.5 s, scrubbed) =================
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

writeLn("idle " + IDLE + ", hover " + HOVER + ", scroll " + SCROLL + "; sun at " + sunAt.toFixed(2) + "s");
