// "Liquid strokes" intro for the home page heading: fat round-capped strokes
// sweep through, a ring swings round, bars slide past, then a dot drops onto
// each letter's place, bounces and bursts into the glyph. Built with
// EffectCraft's After Effects-style scripting; `npm run animations` rebuilds
// src/animations/intro-liquid.json.
//
// The last frame must match the static <h1> (and intro.jsx): Montserrat Light,
// rgba(0,0,0,0.87) on white, 2x the 96px heading, the same kerned glyph places.
// One text layer per glyph, since Lottie's text export bakes text animators.

var TEXT = "Hi, I'm Sunny.";
var FONT = "Montserrat-Light";
var SIZE = 192;
var INK = [0.13, 0.13, 0.13];
var W = 1600, H = 280, FPS = 30, DUR = 3.6;
var BASELINE = 200;
var PURPLE = [0x43 / 255, 0, 0x89 / 255]; // the theme's gradient, theme.ts
var GREEN = [0x82 / 255, 1, 0xa1 / 255];

// A straight RGB mix of purple and green goes grey-blue in the middle, so tints
// run through a violet and a teal instead.
var STOPS = [PURPLE, [0x6a / 255, 0x2c / 255, 0xd8 / 255], [0x1f / 255, 0xbf / 255, 0x9a / 255], GREEN];
function mix(t) {
  var f = Math.max(0, Math.min(1, t)) * (STOPS.length - 1);
  var k = Math.min(Math.floor(f), STOPS.length - 2), u = f - k, a = STOPS[k], b = STOPS[k + 1];
  return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u];
}
// Deterministic jitter, so a rebuild gives the same file.
var seed = 7;
function rand() {
  seed = (seed * 1664525 + 1013904223) % 4294967296;
  return seed / 4294967296;
}

var comp = app.project.items.addComp("Intro", W, H, 1, DUR, FPS);
comp.bgColor = [1, 1, 1];

function ease(prop, keyIndex, inInfl, outInfl) {
  prop.setTemporalEaseAtKey(keyIndex, [new KeyframeEase(0, inInfl)], [new KeyframeEase(0, outInfl)]);
}
// Keys [[t, v], ...]; eases: smooth in-out everywhere unless given.
function keys(prop, list, infl) {
  for (var k = 0; k < list.length; k++) prop.setValueAtTime(list[k][0], list[k][1]);
  for (var e = 1; e <= list.length; e++) ease(prop, e, infl || 70, infl || 70);
}
function xf(layer, name) {
  return layer.property("ADBE Transform Group").property(name);
}

// A stroked open path on its own shape layer, in comp coordinates.
function strokeLayer(name, verts, inT, outT, color, width, closed) {
  var l = comp.layers.addShape();
  l.name = name;
  xf(l, "ADBE Position").setValue([0, 0]);
  var v = l.property("ADBE Root Vectors Group").addProperty("ADBE Vector Group").property("ADBE Vectors Group");
  var s = new Shape();
  s.vertices = verts;
  s.inTangents = inT;
  s.outTangents = outT;
  s.closed = !!closed;
  v.addProperty("ADBE Vector Shape - Group").property("ADBE Vector Shape").setValue(s);
  var st = v.addProperty("ADBE Vector Graphic - Stroke");
  st.property("ADBE Vector Stroke Color").setValue(color);
  st.property("ADBE Vector Stroke Width").setValue(width);
  st.property("ADBE Vector Stroke Line Cap").setValue(2);
  st.property("ADBE Vector Stroke Line Join").setValue(2);
  var tr = v.addProperty("ADBE Vector Filter - Trim");
  return { layer: l, start: tr.property("ADBE Vector Trim Start"), end: tr.property("ADBE Vector Trim End"), offset: tr.property("ADBE Vector Trim Offset") };
}

// A stroked circle whose layer sits at its centre, so it can rotate and scale.
function ringLayer(name, center, diameter, color, width) {
  var l = comp.layers.addShape();
  l.name = name;
  xf(l, "ADBE Position").setValue(center);
  var v = l.property("ADBE Root Vectors Group").addProperty("ADBE Vector Group").property("ADBE Vectors Group");
  v.addProperty("ADBE Vector Shape - Ellipse").property("ADBE Vector Ellipse Size").setValue([diameter, diameter]);
  var st = v.addProperty("ADBE Vector Graphic - Stroke");
  st.property("ADBE Vector Stroke Color").setValue(color);
  st.property("ADBE Vector Stroke Width").setValue(width);
  st.property("ADBE Vector Stroke Line Cap").setValue(2);
  var tr = v.addProperty("ADBE Vector Filter - Trim");
  return { layer: l, start: tr.property("ADBE Vector Trim Start"), end: tr.property("ADBE Vector Trim End"), offset: tr.property("ADBE Vector Trim Offset") };
}

function dotLayer(name, center, diameter, color) {
  var l = comp.layers.addShape();
  l.name = name;
  xf(l, "ADBE Position").setValue(center);
  var v = l.property("ADBE Root Vectors Group").addProperty("ADBE Vector Group").property("ADBE Vectors Group");
  v.addProperty("ADBE Vector Shape - Ellipse").property("ADBE Vector Ellipse Size").setValue([diameter, diameter]);
  v.addProperty("ADBE Vector Graphic - Fill").property("ADBE Vector Fill Color").setValue(color);
  return l;
}

// A travelling "worm": the head (End) leads and the tail (Start) follows.
function worm(w, t0, t1, lag) {
  keys(w.end, [[t0, 0], [t1, 100]], 75);
  keys(w.start, [[t0 + lag, 0], [t1 + lag, 100]], 75);
}

// ---- Layout: the same kerned glyph places as intro.jsx ----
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

// Everything stays inside the comp: its edges are invisible on the page, so a
// shape crossing one is cut off flat in open white space. Strokes grow from a
// round cap inside the frame instead of entering from outside it.

// ---- Act 1 (0–1.3 s): two worms cross the frame ----
var w1 = strokeLayer("worm green",
  [[60, 228], [560, 50], [1060, 230], [1540, 52]],
  [[0, 0], [-260, 0], [-260, 0], [-200, 0]],
  [[200, 0], [260, 0], [260, 0], [0, 0]],
  GREEN, 72);
worm(w1, 0.0, 1.0, 0.3);
var w2 = strokeLayer("worm purple",
  [[1540, 226], [1040, 44], [460, 234], [60, 110]],
  [[0, 0], [240, 0], [240, 0], [180, 0]],
  [[-200, 0], [-240, 0], [-240, 0], [0, 0]],
  PURPLE, 56);
worm(w2, 0.1, 1.1, 0.32);

// ---- Act 2 (0.5–1.8 s): a ring swings round, a thinner one counter-turns inside ----
var ringA = ringLayer("ring", [800, 140], 196, mix(0.3), 50);
keys(xf(ringA.layer, "ADBE Position"), [[0.5, [600, 150]], [1.0, [830, 138]], [1.3, [800, 140]]], 70);
keys(xf(ringA.layer, "ADBE Rotate Z"), [[0.5, -60], [1.75, 40]], 50);
keys(ringA.end, [[0.5, 0], [1.05, 100]], 80);
keys(ringA.start, [[1.2, 0], [1.75, 100]], 80);
keys(ringA.offset, [[0.5, -90], [1.75, 200]], 40);
keys(xf(ringA.layer, "ADBE Scale"), [[0.5, [70, 70]], [1.05, [104, 104]], [1.75, [86, 86]]], 60);
var ringB = ringLayer("ring inner", [800, 140], 100, mix(0.75), 24);
keys(xf(ringB.layer, "ADBE Position"), [[0.62, [660, 146]], [1.08, [818, 139]], [1.35, [800, 140]]], 70);
keys(ringB.end, [[0.62, 0], [1.1, 100]], 80);
keys(ringB.start, [[1.25, 0], [1.7, 100]], 80);
keys(ringB.offset, [[0.62, 90], [1.7, -180]], 40);

// Dots pop where the strokes cross, hop up and vanish.
var pops = [[0.38, [330, 168], 48, GREEN], [0.52, [1250, 118], 56, mix(0.33)], [0.7, [470, 70], 40, mix(0.66)], [0.86, [1130, 214], 44, PURPLE]];
for (var p = 0; p < pops.length; p++) {
  var pt = pops[p][0], pc = pops[p][1];
  var pd = dotLayer("pop " + (p + 1), pc, pops[p][2], pops[p][3]);
  keys(xf(pd, "ADBE Scale"), [[pt, [0, 0]], [pt + 0.14, [135, 135]], [pt + 0.26, [100, 100]], [pt + 0.46, [100, 100]], [pt + 0.6, [0, 0]]], 60);
  keys(xf(pd, "ADBE Position"), [[pt + 0.2, pc], [pt + 0.38, [pc[0], pc[1] - 40]], [pt + 0.6, [pc[0], pc[1] - 20]]], 55);
}

// ---- Act 3 (1.0–1.95 s): bars slide through from alternating sides ----
var bars = [
  { y: 62, x0: 40, x1: 760, c: PURPLE, w: 30 },
  { y: 112, x0: 1560, x1: 840, c: GREEN, w: 30 },
  { y: 168, x0: 40, x1: 980, c: mix(0.66), w: 38 },
  { y: 222, x0: 1560, x1: 620, c: mix(0.33), w: 30 },
];
for (var b = 0; b < bars.length; b++) {
  var br = bars[b];
  var len = Math.abs(br.x1 - br.x0);
  var bl = strokeLayer("bar " + (b + 1), [[br.x0, br.y], [br.x1, br.y]], [[0, 0], [0, 0]], [[0, 0], [0, 0]], br.c, br.w);
  var bt = 1.0 + b * 0.09 + rand() * 0.04;
  keys(bl.end, [[bt, 0], [bt + 0.38, 100]], 85);
  keys(bl.start, [[bt + 0.3, 0], [bt + 0.75, 100]], 85);
  // A small overshoot at the head: the bar runs a little long, then the tail catches up.
  keys(xf(bl.layer, "ADBE Position"), [[bt + 0.3, [0, 0]], [bt + 0.42, [(br.x1 > br.x0 ? 1 : -1) * Math.min(40, len * 0.05), 0]], [bt + 0.75, [0, 0]]], 60);
}

// ---- Act 4 (1.25–2.9 s): a dot drops onto each glyph's place and bursts into it ----
var STAGGER = 0.06;
var sunnyLeft = null, sunnyRight = null, lastGlyphEnd = 0;
for (var g = 0; g < glyphs.length; g++) {
  var gl = glyphs[g];
  var layer = comp.layers.addText(gl.ch);
  layer.name = "char " + gl.index + " " + gl.ch;
  styleText(layer, gl.ch);
  var r = layer.sourceRectAtTime(0, false);
  var x = originX + gl.inkRight - (r.left + r.width);
  var cx = r.left + r.width / 2, cy = r.top + r.height / 2;
  xf(layer, "ADBE Anchor Point").setValue([cx, cy]);
  var rest = [x + cx, BASELINE + cy];
  xf(layer, "ADBE Position").setValue(rest);
  if (gl.index >= 8 && gl.index <= 12) {
    if (sunnyLeft === null) sunnyLeft = x + r.left;
    sunnyRight = x + r.left + r.width;
  }

  var t0 = 1.25 + g * STAGGER;
  var land = t0 + 0.26, burst = land + 0.26;
  var isStop = gl.ch === ".";
  var dot = dotLayer("dot " + gl.index, rest, isStop ? 34 : 44, mix(g / (glyphs.length - 1)));
  var dropFrom = 30 + rand() * 25; // pops in near the top, then falls
  var dpos = xf(dot, "ADBE Position");
  dpos.setValueAtTime(t0, [rest[0], dropFrom]);
  dpos.setValueAtTime(land, rest);
  dpos.setValueAtTime(land + 0.12, [rest[0], rest[1] - 34]);
  dpos.setValueAtTime(land + 0.24, rest);
  ease(dpos, 1, 10, 33); ease(dpos, 2, 33, 60); ease(dpos, 3, 60, 60); ease(dpos, 4, 60, 33);
  var dscl = xf(dot, "ADBE Scale");
  if (isStop) {
    // The full stop's dot lands last, shrinks to the full stop's size and hands over to it.
    keys(dscl, [[t0, [0, 0]], [t0 + 0.1, [100, 100]], [land, [125, 75]], [land + 0.1, [100, 100]], [burst + 0.1, [100, 100]], [burst + 0.32, [60, 60]]], 60);
    keys(xf(dot, "ADBE Opacity"), [[burst + 0.22, 100], [burst + 0.36, 0]], 50);
    keys(xf(layer, "ADBE Opacity"), [[burst + 0.18, 0], [burst + 0.34, 100]], 50);
    lastGlyphEnd = Math.max(lastGlyphEnd, burst + 0.36);
    continue;
  }
  keys(dscl, [[t0, [0, 0]], [t0 + 0.1, [100, 100]], [land, [130, 70]], [land + 0.1, [100, 100]], [burst, [100, 100]], [burst + 0.14, [0, 0]]], 60);
  keys(xf(layer, "ADBE Opacity"), [[burst, 0], [burst + 0.12, 100]], 50);
  var gscl = xf(layer, "ADBE Scale");
  gscl.setValueAtTime(burst, [30, 30]);
  gscl.setValueAtTime(burst + 0.2, [112, 112]);
  gscl.setValueAtTime(burst + 0.36, [100, 100]);
  ease(gscl, 1, 33, 80); ease(gscl, 2, 60, 50); ease(gscl, 3, 70, 33);
  lastGlyphEnd = Math.max(lastGlyphEnd, burst + 0.36);
}

// ---- Act 5: the gradient swoosh draws under "Sunny" (colours set by build.sh) ----
var swoosh = comp.layers.addShape();
swoosh.name = "swoosh";
xf(swoosh, "ADBE Position").setValue([0, 0]);
var sv = swoosh.property("ADBE Root Vectors Group").addProperty("ADBE Vector Group").property("ADBE Vectors Group");
var y = BASELINE + 38, x0 = sunnyLeft - 6, x1 = sunnyRight + 10;
var shp = new Shape();
shp.vertices = [[x0, y + 6], [x1, y - 8]];
shp.inTangents = [[0, 0], [-(x1 - x0) * 0.45, 4]];
shp.outTangents = [[(x1 - x0) * 0.35, 14], [0, 0]];
shp.closed = false;
sv.addProperty("ADBE Vector Shape - Group").property("ADBE Vector Shape").setValue(shp);
var gs = sv.addProperty("ADBE Vector Graphic - G-Stroke");
gs.property("Stroke Width").setValue(12);
gs.property("Line Cap").setValue(2);
gs.property("Start Point").setValue([x0, y]);
gs.property("End Point").setValue([x1, y]);
var ts = lastGlyphEnd - 0.2;
keys(sv.addProperty("ADBE Vector Filter - Trim").property("End"), [[ts, 0], [ts + 0.5, 100]], 85);

writeLn("glyphs " + glyphs.length + ", text settles " + lastGlyphEnd.toFixed(2) + "s, swoosh ends " + (ts + 0.5).toFixed(2) + "s of " + DUR + "s");
