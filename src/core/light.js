// Light level from the camera picture (Lighting focus).
//
// We shrink the camera picture to a tiny image, then average how bright its
// pixels are. 0 = black, 1 = white. The picture is never stored or sent
// anywhere (CLAUDE.md Section 11): only this one number is kept.
//
// Important limitation (for the report): a phone camera adjusts its own
// exposure, so a dark street looks brighter on screen than it really is. The
// reading is a RELATIVE brightness, not a light meter in lux. The band
// thresholds below are a first guess, to be tuned by testing after sunset.

export const LIGHT_BANDS = { dark: 0.18, dim: 0.38 };

// `data` is RGBA pixel data (4 numbers per pixel, 0-255), as from a canvas.
export function meanLuma(data) {
  let sum = 0;
  const pixels = data.length / 4;
  for (let i = 0; i < data.length; i += 4) {
    // How bright each colour looks to the human eye (Rec. 709 weights).
    sum += 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
  }
  return pixels ? sum / pixels / 255 : 0;
}

export function describeLight(level) {
  if (level == null) return 'No camera';
  if (level < LIGHT_BANDS.dark) return 'Dark';
  if (level < LIGHT_BANDS.dim) return 'Dim';
  return 'Bright';
}
