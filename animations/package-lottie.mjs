// Packs the built heading animations, the state machine in heading.state.mjs and a
// phone theme into one dotLottie file: src/animations/heading.lottie.
import { readFileSync, writeFileSync } from "node:fs";
import { DotLottie } from "@dotlottie/dotlottie-js";
import { unzipSync, zipSync } from "fflate";
import heading from "./heading.state.mjs";

const read = (path) => JSON.parse(readFileSync(new URL(path, import.meta.url), "utf8"));

// The sparks are a few px on a phone. EffectCraft can't export Lottie slots, so tag each
// spark's group scale (a static [100, 100]) with the slot "spark" here; the default keeps
// every other screen pixel-identical, and the "phone" theme, which KineticIntro picks on
// narrow screens, scales the dots up in place.
// Each spark also gets a slotted group offset, "spark-N": bigger dots on the same short
// paths would overlap, and the middle one, flying straight up, would cross the comp's top
// edge and be clipped flat. So the phone offsets push them apart sideways and down a
// little. They sit inside the layer, so they grow from 0 with the dot.
const PHONE = { scale: 200, offsets: { 1: [-36, 14], 2: [0, 22], 3: [36, 14] } };
const after = read("../src/animations/intro-liquid-after.json");
after.slots = { spark: { p: { a: 0, k: [100, 100] } } };
const phone = [{ id: "spark", type: "Vector", value: [PHONE.scale, PHONE.scale], animations: ["after"] }];
for (const layer of after.layers) {
  const n = /^spark (\d+)$/.exec(layer.nm)?.[1];
  if (!n) continue;
  const transform = layer.shapes[0].it.find((item) => item.ty === "tr");
  transform.s.sid = "spark";
  transform.p.sid = `spark-${n}`;
  after.slots[`spark-${n}`] = { p: { a: 0, k: [0, 0] } };
  phone.push({ id: `spark-${n}`, type: "Position", value: PHONE.offsets[n], animations: ["after"] });
}
if (phone.length !== 4) throw new Error("package-lottie: expected 3 spark layers");

const dotLottie = new DotLottie({ generator: "portfolio/animations/package-lottie.mjs" })
  .addAnimation({ id: "intro", data: read("../src/animations/intro-liquid.json") })
  .addAnimation({ id: "after", data: after })
  .addTheme({ id: "phone", data: { rules: phone } })
  .addStateMachine({ id: "heading", data: heading });
await dotLottie.build();

// dotlottie-js stamps each zip entry with the current time; re-zip with a fixed one so an
// unchanged build leaves the tree clean.
const entries = unzipSync(new Uint8Array(await dotLottie.toArrayBuffer()));
const fixed = Object.fromEntries(
  Object.keys(entries)
    .sort()
    .map((name) => [name, [entries[name], { mtime: new Date("2000-01-01T00:00:00Z") }]]),
);
writeFileSync(new URL("../src/animations/heading.lottie", import.meta.url), zipSync(fixed, { level: 9 }));
