(function () {
  "use strict";

  const form = document.getElementById("generator-form");
  const frame = document.getElementById("image-frame");
  const status = document.getElementById("status");
  const download = document.getElementById("download");
  const imageDetails = document.getElementById("image-details");
  const button = form.querySelector("button");
  const numberFormat = new Intl.NumberFormat();

  form.addEventListener("submit", function (event) {
    event.preventDefault();
    const stateSeed = document.getElementById("state-seed").value;
    const paletteSeed = document.getElementById("palette-seed").value;
    const width = Number(document.getElementById("width").value);
    const height = Number(document.getElementById("height").value);
    const boringThresholdPercent = Number(document.getElementById("boring-threshold").value);
    const maxRetries = Number(document.getElementById("retry-limit").value);

    button.disabled = true;
    status.textContent = "Generating your fractal…";
    download.hidden = true;

    window.setTimeout(function () {
      try {
        const image = window.MandelbrotGenerator.generateImage(
          stateSeed,
          paletteSeed,
          width,
          height,
          {
            boringThreshold: boringThresholdPercent / 100,
            maxRetries: maxRetries
          }
        );
        frame.replaceChildren(image);
        download.href = image.toDataURL("image/png");
        download.hidden = false;
        document.getElementById("detail-state-seed").textContent = stateSeed;
        document.getElementById("detail-palette-seed").textContent = paletteSeed;
        document.getElementById("detail-dimensions").textContent = width + " × " + height;
        document.getElementById("detail-boring-threshold").textContent =
          boringThresholdPercent + "%";
        document.getElementById("detail-retry-limit").textContent =
          numberFormat.format(maxRetries);
        document.getElementById("detail-iterations").textContent =
          numberFormat.format(Number(image.dataset.iterations));
        document.getElementById("detail-iteration-limit").textContent =
          numberFormat.format(Number(image.dataset.maxIterations)) + " per pixel";
        document.getElementById("detail-attempts").textContent =
          numberFormat.format(Number(image.dataset.retries) + 1);
        imageDetails.hidden = false;
        status.textContent = image.dataset.retries === "0"
          ? "Done — same inputs always produce the same image."
          : "Done — a less uniform result was selected after " +
            image.dataset.retries + " retry attempt(s).";
      } catch (error) {
        status.textContent = error.message;
      } finally {
        button.disabled = false;
      }
    }, 20);
  });
})();
