import { phaseDegrees } from "./displacement.js";
import { createFigure } from "./figure.js";

// Record a separate figure so the video includes the orientation marker
// without capturing controls, changing the viewer's phase or starting playback.
export async function recordMode(scene, { axes = true, signal } = {}) {
  signal?.throwIfAborted();
  if (!scene?.mode) throw Error("Wait for the selected mode to load.");
  const { p, phase } = scene;
  const figure = createFigure(scene, 1280, {
    animated: true,
    axes,
    background: "#0d141e",
    arrows: p.vectors,
  });
  const fps = 30;
  const degrees = (ms) => phaseDegrees(phase + ms * 0.004 * p.speed);
  let stream, recorder, animation, stopTimer, timeout, abort;
  try {
    const { canvas } = figure.frame(degrees(0));
    stream = canvas.captureStream(fps);
    recorder = new MediaRecorder(stream, {
      mimeType: "video/webm",
      videoBitsPerSecond: 8500000,
    });
    return await new Promise((resolve, reject) => {
      const parts = [];
      abort = () => reject(signal.reason);
      signal?.addEventListener("abort", abort, { once: true });
      recorder.ondataavailable = ({ data }) => {
        if (data.size) parts.push(data);
      };
      recorder.onerror = (e) =>
        reject(e.error ?? Error("WebM recording failed."));
      recorder.onstop = () => {
        if (!parts.length)
          reject(Error("The video recorder returned no frames."));
        else resolve(new Blob(parts, { type: "video/webm" }));
      };
      recorder.onstart = () => {
        const start = performance.now();
        let previous = 0;
        const draw = (now) => {
          const elapsed = now - start;
          const index = Math.floor((elapsed * fps) / 1000);
          if (index > previous) {
            try {
              figure.frame(degrees(elapsed));
            } catch (error) {
              reject(error);
              return;
            }
            previous = index;
          }
          animation = requestAnimationFrame(draw);
        };
        animation = requestAnimationFrame(draw);
        stopTimer = setTimeout(() => {
          cancelAnimationFrame(animation);
          if (recorder.state !== "inactive") recorder.stop();
        }, 5000);
      };
      timeout = setTimeout(
        () => reject(Error("WebM recording timed out.")),
        15000,
      );
      recorder.start();
      // Some browsers wait for a canvas update before emitting "start".
      figure.frame(degrees(0));
    });
  } finally {
    cancelAnimationFrame(animation);
    clearTimeout(stopTimer);
    clearTimeout(timeout);
    if (abort) signal?.removeEventListener("abort", abort);
    if (recorder) {
      recorder.onstart =
        recorder.onstop =
        recorder.onerror =
        recorder.ondataavailable =
          null;
      if (recorder.state !== "inactive") recorder.stop();
    }
    stream?.getTracks().forEach((track) => track.stop());
    figure.dispose();
  }
}
