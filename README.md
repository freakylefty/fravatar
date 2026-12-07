# Mandelbrot Seed Studio

A dependency-free Mandelbrot generator and browser app. Open `index.html` in a modern browser, enter the fractal seed, palette seed, width, and height, then select **Generate image**. Use **Download PNG** to save the result.

Open `commits.html` to enter a public GitHub repository as `owner/name` and render fractals for its 10 most recent commits. The page uses commit hashes as fractal seeds and linked GitHub author IDs as palette seeds. Commits without a linked GitHub author use `unknown-author`. GitHub’s unauthenticated API quota can be shared and rate-limited; an optional token can be entered to use an authenticated quota. The app sends it only to `api.github.com` and does not save it.

The reusable API is in `mandelbrot.js`:

```js
const canvas = MandelbrotGenerator.generateImage(
  "fractal seed",
  "palette seed",
  800,
  520,
  { boringThreshold: 0.25, maxRetries: 4 },
);
document.body.appendChild(canvas);
```

The seed strings and dimensions determine the result. `boringThreshold` is the maximum share of pixels in a similar-colour group before retrying; its default is `0.25`. `maxRetries` defaults to `4` and can be set from `0` to `12` (`0` disables retrying). If all attempts remain above the threshold, the least uniform result is used. The renderer uses a fixed limit of 240 iterations per pixel. Images are limited to 4,000,000 pixels. The returned canvas exposes `data-iterations` (total pixel iterations), `data-max-iterations` (the per-pixel limit), and `data-retries` for render metadata.

## Examaples

Inputs:
![Inputs examples](https://github.com/freakylefty/fravatar/blob/43e770f390865ac74280f1b75ffedd14146a8d27/images/generator_inputs.png?raw=true)

Outputs:
![Output example](https://github.com/freakylefty/fravatar/blob/43e770f390865ac74280f1b75ffedd14146a8d27/images/generator_inputs.png?raw=true)

![Output with different palette and fractal](https://github.com/freakylefty/fravatar/blob/43e770f390865ac74280f1b75ffedd14146a8d27/images/generator_ouputs_2.png?raw=true)

Show commits from a public GitHub repository:
![Commits](https://raw.githubusercontent.com/freakylefty/fravatar/43e770f390865ac74280f1b75ffedd14146a8d27/images/commits.png)
