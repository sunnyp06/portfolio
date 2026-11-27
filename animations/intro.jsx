// Kinetic-type intro for the home page heading, built with EffectCraft's
// After Effects-style scripting. `npm run animations` rebuilds
// public/animations/intro.json from this file.
//
// One text layer per character: Lottie's text export bakes text animators at
// frame 0, so per-character motion has to live on layer transforms.
// The last frame must match the static <h1> it replaces: Montserrat Light,
// rgba(0,0,0,0.87) on white. The comp is 2x the 96px heading.

var TEXT = "Hi, I'm Sunny.";
var FONT = "Montserrat-Light";
var SIZE = 192;
var INK = [0.13, 0.13, 0.13];
var W = 1600, H = 280, FPS = 30, DUR = 1.8;
var BASELINE = 200;
var PURPLE = [0x43 / 255, 0, 0x89 / 255]; // the theme's gradient, theme.ts
var GREEN = [0x82 / 255, 1, 0xa1 / 255];

var comp = app.project.items.addComp("Intro", W, H, 1, DUR, FPS);
comp.bgColor = [1, 1, 1];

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

// Kerned layout: measure each prefix's ink box, then put every glyph where its
// ink ends inside the whole string.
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

function ease(prop, keyIndex, inInfl, outInfl) {
  prop.setTemporalEaseAtKey(keyIndex, [new KeyframeEase(0, inInfl)], [new KeyframeEase(0, outInfl)]);
}

// Each glyph rises from below with a small overshoot, staggered left to right.
// The full stop lands last, with a pop.
var STAGGER = 0.05, RISE = 0.7, DROP = 120;
var sunnyLeft = null, sunnyRight = null;
for (var g = 0; g < glyphs.length; g++) {
  var gl = glyphs[g];
  var layer = comp.layers.addText(gl.ch);
  layer.name = "char " + gl.index + " " + gl.ch;
  styleText(layer, gl.ch);
  var r = layer.sourceRectAtTime(0, false);
  var x = originX + gl.inkRight - (r.left + r.width);
  var cx = r.left + r.width / 2, cy = r.top + r.height / 2;
  layer.property("ADBE Transform Group").property("ADBE Anchor Point").setValue([cx, cy]);
  var rest = [x + cx, BASELINE + cy];

  if (gl.index >= 8 && gl.index <= 12) {
    if (sunnyLeft === null) sunnyLeft = x + r.left;
    sunnyRight = x + r.left + r.width;
  }

  var t0 = 0.1 + g * STAGGER;
  var pos = layer.property("ADBE Transform Group").property("ADBE Position");
  var opa = layer.property("ADBE Transform Group").property("ADBE Opacity");
  var rot = layer.property("ADBE Transform Group").property("ADBE Rotate Z");
  var scl = layer.property("ADBE Transform Group").property("ADBE Scale");

  if (gl.ch === ".") {
    var tp = 0.1 + (glyphs.length + 4) * STAGGER;
    pos.setValue(rest);
    scl.setValueAtTime(tp, [0, 0]);
    scl.setValueAtTime(tp + 0.22, [150, 150]);
    scl.setValueAtTime(tp + 0.45, [100, 100]);
    ease(scl, 1, 33, 80); ease(scl, 2, 60, 40); ease(scl, 3, 70, 33);
    continue;
  }

  pos.setValueAtTime(t0, [rest[0], rest[1] + DROP]);
  pos.setValueAtTime(t0 + RISE * 0.62, [rest[0], rest[1] - 10]);
  pos.setValueAtTime(t0 + RISE, rest);
  ease(pos, 1, 33, 85); ease(pos, 2, 50, 40); ease(pos, 3, 75, 33);
  opa.setValueAtTime(t0, 0);
  opa.setValueAtTime(t0 + RISE * 0.4, 100);
  rot.setValueAtTime(t0, 10);
  rot.setValueAtTime(t0 + RISE, 0);
  ease(rot, 1, 33, 80); ease(rot, 2, 80, 33);
}

// A gradient swoosh draws under "Sunny".
var swoosh = comp.layers.addShape();
swoosh.name = "swoosh";
swoosh.property("ADBE Transform Group").property("ADBE Position").setValue([0, 0]); // path is in comp space
var contents = swoosh.property("ADBE Root Vectors Group");
var grp = contents.addProperty("ADBE Vector Group");
var vec = grp.property("ADBE Vectors Group");
var pathProp = vec.addProperty("ADBE Vector Shape - Group");
var y = BASELINE + 38, x0 = sunnyLeft - 6, x1 = sunnyRight + 10;
var shp = new Shape();
shp.vertices = [[x0, y + 6], [x1, y - 8]];
shp.inTangents = [[0, 0], [-(x1 - x0) * 0.45, 4]];
shp.outTangents = [[(x1 - x0) * 0.35, 14], [0, 0]];
shp.closed = false;
pathProp.property("ADBE Vector Shape").setValue(shp);
var gs = vec.addProperty("ADBE Vector Graphic - G-Stroke");
gs.property("Stroke Width").setValue(12);
gs.property("Line Cap").setValue(2);
gs.property("Start Point").setValue([x0, y]);
gs.property("End Point").setValue([x1, y]);
var trim = vec.addProperty("ADBE Vector Filter - Trim");
var trimEnd = trim.property("End");
var ts = 0.1 + glyphs.length * STAGGER + 0.15;
trimEnd.setValueAtTime(ts, 0);
trimEnd.setValueAtTime(ts + 0.55, 100);
ease(trimEnd, 1, 33, 90); ease(trimEnd, 2, 90, 33);

writeLn("glyphs " + glyphs.length + ", swoosh " + Math.round(x0) + ".." + Math.round(x1) + ", ends " + (ts + 0.55).toFixed(2) + "s");
