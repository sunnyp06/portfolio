// "Liquid strokes" intro for the home page heading, built with EffectCraft's
// After Effects-style scripting; `npm run animations` rebuilds
// src/animations/intro-liquid.json.
//
// Beats: two strokes sweep across over a slow back layer; a ring swings round
// and collapses into the dot of the "i"; bars slide in, park, and swing into
// the stems of H, i and I; dots drop and burst into the other letters; the
// full stop flares as a small sun whose ray hands off to the swoosh, drawn
// from the full stop back under "Sunny".
//
// The last frame must match the static <h1> (and intro.jsx): Montserrat Light,
// rgba(0,0,0,0.87) on white, 2x the 96px heading, the same kerned glyph places,
// the swoosh on top. Every other layer ends before the last frame.
// One text layer per glyph, since Lottie's text export bakes text animators.

var TEXT = "Hi, I'm Sunny.";
var FONT = "Montserrat-Light";
var SIZE = 192;
var INK = [0.13, 0.13, 0.13];
var W = 1600, H = 280, FPS = 30, DUR = 4.2;
var BASELINE = 200;
var STEM = 10; // Montserrat Light's stem at 192px, measured from a render
var X_HEIGHT_TOP = 100; // top of the "i" stem, measured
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
// Keys [[t, v], ...], eased in and out (influence %, default 70).
function keys(prop, list, infl) {
  for (var k = 0; k < list.length; k++) prop.setValueAtTime(list[k][0], list[k][1]);
  for (var e = 1; e <= list.length; e++) ease(prop, e, infl || 70, infl || 70);
}
function xf(layer, name) {
  return layer.property("ADBE Transform Group").property(name);
}
function shape(verts, inT, outT, closed) {
  var s = new Shape();
  s.vertices = verts;
  s.inTangents = inT || [[0, 0], [0, 0]];
  s.outTangents = outT || [[0, 0], [0, 0]];
  s.closed = !!closed;
  return s;
}
function line(a, b) {
  return shape([a, b]);
}

// A stroked open path on its own shape layer, in comp coordinates.
function strokeLayer(name, s, color, width) {
  var l = comp.layers.addShape();
  l.name = name;
  xf(l, "ADBE Position").setValue([0, 0]);
  var v = l.property("ADBE Root Vectors Group").addProperty("ADBE Vector Group").property("ADBE Vectors Group");
  var path = v.addProperty("ADBE Vector Shape - Group").property("ADBE Vector Shape");
  path.setValue(s);
  var st = v.addProperty("ADBE Vector Graphic - Stroke");
  st.property("ADBE Vector Stroke Color").setValue(color);
  st.property("ADBE Vector Stroke Width").setValue(width);
  st.property("ADBE Vector Stroke Line Cap").setValue(2);
  st.property("ADBE Vector Stroke Line Join").setValue(2);
  var tr = v.addProperty("ADBE Vector Filter - Trim");
  return {
    layer: l, path: path, width: st.property("ADBE Vector Stroke Width"),
    start: tr.property("ADBE Vector Trim Start"), end: tr.property("ADBE Vector Trim End"), offset: tr.property("ADBE Vector Trim Offset"),
  };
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
  return {
    layer: l, width: st.property("ADBE Vector Stroke Width"),
    start: tr.property("ADBE Vector Trim Start"), end: tr.property("ADBE Vector Trim End"), offset: tr.property("ADBE Vector Trim Offset"),
  };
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
// Ends a layer (or a helper's { layer }) before the last frame, which only the heading may show.
function endAt(layer, t) {
  (layer.layer || layer).outPoint = t;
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
  var gl = { ch: ch, index: i, inkRight: prefix.left + prefix.width };
  // Each glyph's ink box in comp space, for the shapes that hand over to it.
  styleText(probe, ch);
  var r = probe.sourceRectAtTime(0, false);
  var gx = originX + gl.inkRight - (r.left + r.width);
  gl.l = gx + r.left; gl.r = gx + r.left + r.width;
  gl.t = BASELINE + r.top; gl.b = BASELINE + r.top + r.height;
  gl.cx = (gl.l + gl.r) / 2;
  glyphs.push(gl);
}
probe.remove();
function glyph(index) {
  for (var q = 0; q < glyphs.length; q++) if (glyphs[q].index === index) return glyphs[q];
}
var gH = glyph(0), gi = glyph(1), gI = glyph(4), gStop = glyph(13);
var sunnyLeft = glyph(8).l, sunnyRight = glyph(12).r;
var stopC = [gStop.cx, (gStop.t + gStop.b) / 2];

// Everything stays inside the comp: its edges are invisible on the page and
// lottie-web clips to them, so a shape crossing one is cut off flat in open
// white space. Strokes grow from a round cap inside the frame.

// ---- Back layer (0–2.3 s): big pale shapes drifting slowly the other way, for depth ----
var back1 = dotLayer("back disc", [1180, 150], 230, mix(0.4));
keys(xf(back1, "ADBE Position"), [[0, [1220, 154]], [2.3, [1120, 140]]], 40);
keys(xf(back1, "ADBE Scale"), [[0, [80, 80]], [1.3, [100, 100]], [2.3, [90, 90]]], 50);
keys(xf(back1, "ADBE Opacity"), [[0, 0], [0.6, 10], [1.7, 10], [2.25, 0]], 60);
endAt(back1, 2.3);
var back2 = ringLayer("back ring", [400, 140], 196, mix(0.85), 30);
keys(xf(back2.layer, "ADBE Position"), [[0.1, [360, 146]], [2.7, [470, 134]]], 40);
keys(xf(back2.layer, "ADBE Rotate Z"), [[0.1, 0], [2.7, -70]], 40);
keys(back2.end, [[0.1, 0], [1.1, 100]], 70);
keys(back2.start, [[1.5, 0], [2.25, 100]], 70);
keys(xf(back2.layer, "ADBE Opacity"), [[0.1, 22], [2.25, 22]], 50);
endAt(back2.layer, 2.3);
var back3 = strokeLayer("back worm", shape([[720, 64], [1180, 92], [1480, 60]], [[0, 0], [-180, 0], [-120, 0]], [[180, 0], [120, 0], [0, 0]]), mix(0.55), 44);
worm(back3, 0.35, 1.7, 0.55);
keys(xf(back3.layer, "ADBE Opacity"), [[0.35, 14], [2.25, 14]], 50);
endAt(back3.layer, 2.3);

// ---- Sweep (0–1.3 s): each stroke swells at its start (anticipation), then shoots across ----
var W1_START = [60, 228], W2_START = [1540, 226];
function nub(name, c, d, color, t0, release) {
  var n = dotLayer(name, c, d, color);
  keys(xf(n, "ADBE Scale"), [[t0, [0, 0]], [t0 + 0.14, [122, 122]], [t0 + 0.22, [92, 92]], [t0 + 0.28, [100, 100]], [release, [100, 100]], [release + 0.12, [0, 0]]], 65);
  endAt(n, release + 0.2);
}
nub("nub green", W1_START, 72, GREEN, 0.0, 0.42);
nub("nub purple", W2_START, 56, PURPLE, 0.08, 0.56);
var w1 = strokeLayer("worm green",
  shape([W1_START, [560, 50], [1060, 230], [1540, 52]], [[0, 0], [-260, 0], [-260, 0], [-200, 0]], [[200, 0], [260, 0], [260, 0], [0, 0]]),
  GREEN, 72);
worm(w1, 0.22, 1.2, 0.3);
endAt(w1, 1.6);
var w2 = strokeLayer("worm purple",
  shape([W2_START, [1040, 44], [460, 234], [60, 110]], [[0, 0], [240, 0], [240, 0], [180, 0]], [[-200, 0], [-240, 0], [-240, 0], [0, 0]]),
  PURPLE, 56);
worm(w2, 0.32, 1.3, 0.32);
endAt(w2, 1.7);

// Dots pop where the strokes cross, hop up and vanish.
var pops = [[0.5, [330, 168], 48, GREEN], [0.64, [1250, 118], 56, mix(0.33)], [0.82, [470, 70], 40, mix(0.66)], [0.98, [1130, 214], 44, PURPLE]];
for (var p = 0; p < pops.length; p++) {
  var pt = pops[p][0], pc = pops[p][1];
  var pd = dotLayer("pop " + (p + 1), pc, pops[p][2], pops[p][3]);
  keys(xf(pd, "ADBE Scale"), [[pt, [0, 0]], [pt + 0.14, [135, 135]], [pt + 0.26, [100, 100]], [pt + 0.46, [100, 100]], [pt + 0.6, [0, 0]]], 60);
  keys(xf(pd, "ADBE Position"), [[pt + 0.2, pc], [pt + 0.38, [pc[0], pc[1] - 40]], [pt + 0.6, [pc[0], pc[1] - 20]]], 55);
  endAt(pd, pt + 0.7);
}

// ---- Ring (0.6–2.1 s): swings round, then collapses into the dot of the "i" ----
// Widening the stroke to the diameter closes the hole, so the ring becomes a disc.
var I_DOT = [gi.cx, 67], I_DOT_D = 16, RING_D = 196;
var ringA = ringLayer("ring", [800, 140], RING_D, mix(0.3), 50);
var rpos = xf(ringA.layer, "ADBE Position");
keys(rpos, [[0.6, [600, 150]], [1.1, [830, 138]], [1.4, [800, 140]], [1.55, [812, 146]], [1.82, [540, 78]], [2.0, I_DOT]], 65);
keys(xf(ringA.layer, "ADBE Rotate Z"), [[0.6, -60], [1.55, 40], [2.0, 160]], 50);
keys(ringA.end, [[0.6, 0], [1.15, 100]], 80);
keys(ringA.offset, [[0.6, -90], [1.85, 200]], 40);
// Anticipation: a small swell before it is flung to the "i".
var sDot = 100 * I_DOT_D / (2 * RING_D);
keys(xf(ringA.layer, "ADBE Scale"), [
  [0.6, [70, 70]], [1.15, [104, 104]], [1.42, [86, 86]], [1.55, [94, 94]],
  [1.82, [20, 20]], [2.0, [sDot, sDot]], [2.07, [sDot * 1.35, sDot * 0.7]], [2.15, [sDot, sDot]],
], 60);
keys(ringA.width, [[1.55, 50], [1.82, 150], [2.0, RING_D]], 60);
keys(xf(ringA.layer, "ADBE Opacity"), [[2.1, 100], [2.22, 0]], 50);
endAt(ringA.layer, 2.3);
var ringB = ringLayer("ring inner", [800, 140], 100, mix(0.75), 24);
keys(xf(ringB.layer, "ADBE Position"), [[0.72, [660, 146]], [1.18, [818, 139]], [1.45, [800, 140]]], 70);
keys(ringB.end, [[0.72, 0], [1.2, 100]], 80);
keys(ringB.start, [[1.32, 0], [1.72, 100]], 80);
keys(ringB.offset, [[0.72, 90], [1.72, -180]], 40);
endAt(ringB.layer, 1.8);

// ---- Bars (1.05–2.15 s): slide in, park as a dash, and swing into a letter's stem ----
// Each bar is two layers: the slide (a trimmed long path) hands over, on the same
// frame, to a dash whose path then turns into the stem.
var DASH = 140;
function stemLine(x, top) {
  return line([x, BASELINE - 1 - STEM / 2], [x, top + STEM / 2]);
}
var bars = [
  { y: 62, x0: 1560, x1: 300, c: PURPLE, w: 30, stem: stemLine(gH.r - STEM / 2, gH.t) },
  { y: 112, x0: 40, x1: 520, c: GREEN, w: 30, stem: stemLine(gI.cx, gI.t) },
  { y: 168, x0: 1560, x1: 380, c: mix(0.66), w: 38, stem: stemLine(gi.cx, X_HEIGHT_TOP) },
  { y: 222, x0: 40, x1: 600, c: mix(0.33), w: 30, stem: stemLine(gH.l + STEM / 2, gH.t) },
];
var stemSet = 0, sets = [], dashes = [];
for (var b = 0; b < bars.length; b++) {
  var br = bars[b];
  var dir = br.x1 > br.x0 ? 1 : -1;
  var len = Math.abs(br.x1 - br.x0);
  var slide = strokeLayer("bar " + (b + 1), line([br.x0, br.y], [br.x1, br.y]), br.c, br.w);
  var bt = 0.95 + b * 0.07 + rand() * 0.03;
  var park = 100 * (1 - DASH / len), parked = bt + 0.5;
  keys(slide.end, [[bt, 0], [bt + 0.36, 100]], 85);
  keys(slide.start, [[bt + 0.18, 0], [parked, park]], 80);
  endAt(slide.layer, parked);

  var dash = strokeLayer("stem " + (b + 1), line([br.x1 - dir * DASH, br.y], [br.x1, br.y]), br.c, br.w);
  dash.layer.inPoint = parked;
  var swing = parked + 0.03 + b * 0.03, set = swing + 0.28;
  dash.path.setValueAtTime(swing, line([br.x1 - dir * DASH, br.y], [br.x1, br.y]));
  dash.path.setValueAtTime(set, br.stem);
  ease(dash.path, 1, 10, 75); ease(dash.path, 2, 85, 10);
  keys(dash.width, [[swing, br.w], [set, STEM - 2], [set + 0.08, STEM]], 70);
  // Lift and drop: the stem lands a few px high and settles.
  keys(xf(dash.layer, "ADBE Position"), [[swing, [0, 0]], [set, [0, -6]], [set + 0.1, [0, 0]]], 70);
  sets.push(set); dashes.push(dash.layer);
  stemSet = Math.max(stemSet, set);
}
// A letter appears once its stems are set (the "i" also waits for its dot);
// then its stems fade out under it.
var appear = { 0: Math.max(sets[0], sets[3]) + 0.04, 4: sets[1] + 0.04, 1: Math.max(sets[2], 2.02) + 0.04 };
var stemOf = [0, 4, 1, 0];
for (var d = 0; d < dashes.length; d++) {
  var ta = appear[stemOf[d]];
  keys(xf(dashes[d], "ADBE Opacity"), [[ta + 0.14, 100], [ta + 0.28, 0]], 50);
  endAt(dashes[d], ta + 0.32);
}

// ---- Letters: glyphs, in order. H, i and I appear over their stems; the rest
// get a dot that drops, bounces and bursts into them. ----
var STEMMED = appear;
var DROPS = { 2: 1.5, 5: 1.58, 6: 1.66 }; // comma, apostrophe, m
var SUNNY0 = 2.15, SUNNY_STAGGER = 0.06;
var lastGlyphEnd = 0, stopDot = null, stopLayer = null, stopLand = 0;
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

  if (STEMMED[gl.index] !== undefined) {
    var ts = STEMMED[gl.index];
    keys(xf(layer, "ADBE Opacity"), [[ts, 0], [ts + 0.16, 100]], 50);
    lastGlyphEnd = Math.max(lastGlyphEnd, ts + 0.16);
    continue;
  }

  var word2 = gl.index >= 8;
  var t0 = word2 ? SUNNY0 + (g - 6) * SUNNY_STAGGER : DROPS[gl.index];
  var fall = word2 ? 0.26 : 0.22, hop = word2 ? 0.24 : 0.2;
  var land = t0 + fall, burst = land + hop;
  var isStop = gl.ch === ".";
  var size = isStop ? 34 : word2 ? 44 : 30;
  var dot = dotLayer("dot " + gl.index, rest, size, word2 ? mix((g - 6) / 6) : mix(0.15 + 0.1 * (g - 2)));
  var dropFrom = 30 + rand() * 25; // pops in near the top, then falls
  var dpos = xf(dot, "ADBE Position");
  dpos.setValueAtTime(t0, [rest[0], dropFrom]);
  dpos.setValueAtTime(land, rest);
  dpos.setValueAtTime(land + hop / 2, [rest[0], rest[1] - (word2 ? 34 : 24)]);
  dpos.setValueAtTime(land + hop, rest);
  ease(dpos, 1, 10, 33); ease(dpos, 2, 33, 60); ease(dpos, 3, 60, 60); ease(dpos, 4, 60, 33);
  var dscl = xf(dot, "ADBE Scale");
  if (isStop) {
    stopDot = dot; stopLayer = layer; stopLand = land;
    continue; // the full stop is the sun, below
  }
  keys(dscl, [[t0, [0, 0]], [t0 + 0.1, [100, 100]], [land, [130, 70]], [land + 0.1, [100, 100]], [burst, [100, 100]], [burst + 0.14, [0, 0]]], 60);
  endAt(dot, burst + 0.2);
  keys(xf(layer, "ADBE Opacity"), [[burst, 0], [burst + 0.12, 100]], 50);
  var gscl = xf(layer, "ADBE Scale");
  gscl.setValueAtTime(burst, [30, 30]);
  gscl.setValueAtTime(burst + 0.2, [112, 112]);
  gscl.setValueAtTime(burst + 0.36, [100, 100]);
  ease(gscl, 1, 33, 80); ease(gscl, 2, 60, 50); ease(gscl, 3, 70, 33);
  lastGlyphEnd = Math.max(lastGlyphEnd, burst + 0.36);
}

// ---- The full stop's dot lands, flares as a small sun, then becomes the full stop ----
var flare = stopLand + 0.18, shrink = flare + 0.36;
var stopScale = 100 * 16 / 34;
keys(xf(stopDot, "ADBE Scale"), [
  [SUNNY0 + 5 * SUNNY_STAGGER, [0, 0]], [SUNNY0 + 5 * SUNNY_STAGGER + 0.1, [100, 100]], [stopLand, [125, 75]], [stopLand + 0.1, [100, 100]],
  [flare, [100, 100]], [flare + 0.12, [138, 138]], [flare + 0.26, [100, 100]], [shrink, [100, 100]], [shrink + 0.18, [stopScale, stopScale]],
], 60);
keys(xf(stopDot, "ADBE Opacity"), [[shrink + 0.12, 100], [shrink + 0.24, 0]], 50);
endAt(stopDot, shrink + 0.3);
keys(xf(stopLayer, "ADBE Opacity"), [[shrink + 0.1, 0], [shrink + 0.22, 100]], 50);
lastGlyphEnd = Math.max(lastGlyphEnd, shrink + 0.22);

// Rays: short strokes around the full stop shoot out and away (End, then
// Start) while the sun turns a little. One more ray, on a layer of its own so
// the turn can't swing it off target, runs from the full stop to the swoosh's
// right end, and the swoosh grows out of it as it leaves.
var sun = comp.layers.addShape();
sun.name = "sun";
xf(sun, "ADBE Position").setValue(stopC);
var R1 = 26, R2 = 64;
var sunRoot = sun.property("ADBE Root Vectors Group");
for (var k = 0; k < 8; k++) {
  if (k === 2) continue; // the swoosh ray's place
  var ang = (22.5 + k * 45) * Math.PI / 180;
  var cs = Math.cos(ang), sn = Math.sin(ang);
  var rg = sunRoot.addProperty("ADBE Vector Group").property("ADBE Vectors Group");
  rg.addProperty("ADBE Vector Shape - Group").property("ADBE Vector Shape").setValue(line([R1 * cs, R1 * sn], [R2 * cs, R2 * sn]));
  var rst = rg.addProperty("ADBE Vector Graphic - Stroke");
  rst.property("ADBE Vector Stroke Color").setValue(k % 2 ? mix(0.25) : mix(0.75));
  rst.property("ADBE Vector Stroke Width").setValue(7);
  rst.property("ADBE Vector Stroke Line Cap").setValue(2);
  var rtr = rg.addProperty("ADBE Vector Filter - Trim");
  var rt = flare + 0.04 + (k % 2) * 0.03;
  keys(rtr.property("ADBE Vector Trim End"), [[rt, 0], [rt + 0.16, 100]], 80);
  keys(rtr.property("ADBE Vector Trim Start"), [[rt + 0.2, 0], [rt + 0.38, 100]], 75);
}
keys(xf(sun, "ADBE Rotate Z"), [[flare, -10], [flare + 0.6, 18]], 50);
endAt(sun, flare + 0.66);

var SW_Y = BASELINE + 38, SW_END = [sunnyRight + 10, SW_Y - 8];
var toEnd = [SW_END[0] - stopC[0], SW_END[1] - stopC[1]];
var toLen = Math.sqrt(toEnd[0] * toEnd[0] + toEnd[1] * toEnd[1]);
var ray = strokeLayer("swoosh ray", line([stopC[0] + toEnd[0] * R1 / toLen, stopC[1] + toEnd[1] * R1 / toLen], SW_END), mix(0.9), 9);
keys(ray.end, [[flare + 0.04, 0], [flare + 0.18, 100]], 80);
keys(ray.start, [[flare + 0.16, 0], [flare + 0.32, 100]], 75);
endAt(ray.layer, flare + 0.36);

// ---- The swoosh draws from the full stop back under "Sunny" (colours set by build.sh) ----
var swoosh = comp.layers.addShape();
swoosh.name = "swoosh";
xf(swoosh, "ADBE Position").setValue([0, 0]);
var sv = swoosh.property("ADBE Root Vectors Group").addProperty("ADBE Vector Group").property("ADBE Vectors Group");
var y = BASELINE + 38, x0 = sunnyLeft - 6, x1 = sunnyRight + 10;
sv.addProperty("ADBE Vector Shape - Group").property("ADBE Vector Shape").setValue(
  shape([[x0, y + 6], [x1, y - 8]], [[0, 0], [-(x1 - x0) * 0.45, 4]], [[(x1 - x0) * 0.35, 14], [0, 0]]));
var gs = sv.addProperty("ADBE Vector Graphic - G-Stroke");
gs.property("Stroke Width").setValue(12);
gs.property("Line Cap").setValue(2);
gs.property("Start Point").setValue([x0, y]);
gs.property("End Point").setValue([x1, y]);
var tsw = flare + 0.26;
keys(sv.addProperty("ADBE Vector Filter - Trim").property("Start"), [[tsw, 100], [tsw + 0.55, 0]], 85);

writeLn("stems set " + stemSet.toFixed(2) + "s, text settles " + lastGlyphEnd.toFixed(2) + "s, sun " + flare.toFixed(2) +
  "s, swoosh ends " + (tsw + 0.55).toFixed(2) + "s of " + DUR + "s");
