(function (root, factory) {
  const generator = factory();

  if (typeof module !== "undefined" && module.exports) {
    module.exports = generator;
  }
  if (root) {
    root.MandelbrotGenerator = generator;
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const MAX_PIXELS = 4_000_000;
  const MAX_RETRIES = 12;
  const MAX_ITERATIONS = 240;
  const PALETTE_SIZE = 1024;
  const VIEWS = [
    { x: -0.5, y: 0, height: 2.6 },
    { x: -0.75, y: 0.1, height: 1.15 },
    { x: -0.1011, y: 0.9563, height: 0.19 },
    { x: -0.7435, y: 0.1314, height: 0.055 },
    { x: -1.25066, y: 0.02012, height: 0.018 },
    { x: -0.16, y: 1.0405, height: 0.32 },
    { x: -0.2351, y: 0.8272, height: 0.12 },
    { x: -1.768, y: 0.001, height: 0.1 }
  ];

  function hashString(value) {
    let hash = 2166136261;
    for (let i = 0; i < value.length; i += 1) {
      hash ^= value.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    return hash >>> 0;
  }

  function unitValue(value) {
    return value / 0xffffffff;
  }

  function colorForHue(hue, saturation, lightness) {
    const h = ((hue % 360) + 360) % 360 / 360;
    const s = saturation / 100;
    const l = lightness / 100;
    const channel = function (n) {
      const k = (n + h * 12) % 12;
      const a = s * Math.min(l, 1 - l);
      return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))));
    };
    return [channel(0), channel(8), channel(4)];
  }

  function makePalette(seed) {
    const hash = hashString(seed);
    const hue = (hash % 360 + 360) % 360;
    const saturation = 68 + (hash >>> 9) % 28;
    const colors = new Uint8ClampedArray(PALETTE_SIZE * 3);

    for (let i = 0; i < PALETTE_SIZE; i += 1) {
      const t = i / PALETTE_SIZE;
      const wave = 0.5 + 0.5 * Math.sin(t * Math.PI * 2);
      const color = colorForHue(
        hue + t * 225 + wave * 28,
        saturation,
        18 + wave * 47
      );
      const offset = i * 3;
      colors[offset] = color[0];
      colors[offset + 1] = color[1];
      colors[offset + 2] = color[2];
    }
    return colors;
  }

  function viewForSeed(seed, width, height) {
    const hash = hashString(seed);
    const view = VIEWS[hash % VIEWS.length];
    const zoomFactor = 0.9 + unitValue((hash * 2654435761) >>> 0) * 0.2;
    const viewHeight = view.height * zoomFactor;
    const offsetX = (unitValue((hash ^ 0x9e3779b9) >>> 0) - 0.5) * viewHeight * 0.12;
    const offsetY = (unitValue((hash ^ 0x85ebca6b) >>> 0) - 0.5) * viewHeight * 0.12;
    const aspect = width / height;

    return {
      left: view.x + offsetX - viewHeight * aspect / 2,
      top: view.y + offsetY - viewHeight / 2,
      stepX: viewHeight * aspect / width,
      stepY: viewHeight / height
    };
  }

  function renderPixels(stateSeed, paletteSeed, width, height) {
    const pixels = new Uint8ClampedArray(width * height * 4);
    const colors = makePalette(paletteSeed);
    const view = viewForSeed(stateSeed, width, height);
    const counts = new Map();
    let maxCount = 0;
    let iterationsTotal = 0;

    for (let py = 0; py < height; py += 1) {
      const imaginary = view.top + py * view.stepY;
      for (let px = 0; px < width; px += 1) {
        const real = view.left + px * view.stepX;
        let x = 0;
        let y = 0;
        let iteration = 0;
        let x2 = 0;
        let y2 = 0;

        while (x2 + y2 <= 256 && iteration < MAX_ITERATIONS) {
          y = 2 * x * y + imaginary;
          x = x2 - y2 + real;
          x2 = x * x;
          y2 = y * y;
          iteration += 1;
        }
        iterationsTotal += iteration;

        const pixelOffset = (py * width + px) * 4;
        let red;
        let green;
        let blue;
        if (iteration === MAX_ITERATIONS) {
          red = 5;
          green = 5;
          blue = 12;
        } else {
          const magnitude = Math.sqrt(x2 + y2);
          const smooth = iteration + 1 - Math.log2(Math.max(1, Math.log2(magnitude)));
          const paletteIndex = (Math.floor(smooth * 16) % PALETTE_SIZE) * 3;
          red = colors[paletteIndex];
          green = colors[paletteIndex + 1];
          blue = colors[paletteIndex + 2];
        }
        pixels[pixelOffset] = red;
        pixels[pixelOffset + 1] = green;
        pixels[pixelOffset + 2] = blue;
        pixels[pixelOffset + 3] = 255;

        // Bucket nearby shades together so smooth colour gradients can count as uniform.
        const colorKey = ((red >> 5) << 6) | ((green >> 5) << 3) | (blue >> 5);
        const count = (counts.get(colorKey) || 0) + 1;
        counts.set(colorKey, count);
        if (count > maxCount) maxCount = count;
      }
    }

    return {
      pixels: pixels,
      boringRatio: maxCount / (width * height),
      iterations: iterationsTotal
    };
  }

  function generateImage(stateSeed, paletteSeed, width, height, options) {
    if (typeof stateSeed !== "string" || typeof paletteSeed !== "string") {
      throw new TypeError("State and palette seeds must be strings.");
    }
    if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1) {
      throw new RangeError("Width and height must be positive integers.");
    }
    if (width * height > MAX_PIXELS) {
      throw new RangeError("The image must not exceed " + MAX_PIXELS + " pixels.");
    }

    const settings = options || {};
    const boringThreshold = settings.boringThreshold === undefined ? 0.25 : settings.boringThreshold;
    const maxRetries = settings.maxRetries === undefined ? 4 : settings.maxRetries;
    if (typeof boringThreshold !== "number" || boringThreshold < 0 || boringThreshold > 1) {
      throw new RangeError("boringThreshold must be a number from 0 to 1.");
    }
    if (!Number.isInteger(maxRetries) || maxRetries < 0 || maxRetries > MAX_RETRIES) {
      throw new RangeError("maxRetries must be an integer from 0 to " + MAX_RETRIES + ".");
    }
    if (typeof document === "undefined") {
      throw new Error("generateImage requires a browser canvas environment.");
    }

    let bestResult;
    let attempt = 0;
    while (attempt <= maxRetries) {
      const attemptSeed = attempt === 0 ? stateSeed : stateSeed + "\u0000retry:" + attempt;
      const result = renderPixels(attemptSeed, paletteSeed, width, height);
      if (!bestResult || result.boringRatio < bestResult.boringRatio) {
        bestResult = result;
      }
      if (result.boringRatio < boringThreshold || attempt === maxRetries) break;
      attempt += 1;
    }

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");
    if (!context) {
      throw new Error("Could not create a 2D canvas context.");
    }
    const imageData = context.createImageData(width, height);
    imageData.data.set(bestResult.pixels);
    context.putImageData(imageData, 0, 0);
    canvas.dataset.retries = String(attempt);
    canvas.dataset.boringRatio = String(bestResult.boringRatio);
    canvas.dataset.iterations = String(bestResult.iterations);
    canvas.dataset.maxIterations = String(MAX_ITERATIONS);
    return canvas;
  }

  return {
    generateImage: generateImage
  };
});
