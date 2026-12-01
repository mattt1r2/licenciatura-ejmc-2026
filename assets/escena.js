const stage = document.getElementById("escena");
const sculpture = document.getElementById("escultura");
const canvas = document.getElementById("modelo");
const poster = document.getElementById("pieza");
const stillURL = new URL("./ceremonia.webp?v=escudo4", import.meta.url).href;
const movingURL = new URL("./ceremonia-mov.webp?v=escudo4", import.meta.url).href;
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const desktop = matchMedia("(hover: hover) and (pointer: fine)");
const duration = 3.48;
let model;
let generation = 0;
let mode = "espera";
let visible = false;
let frame = 0;
let last = 0;
let elapsed = 0;
let targetX = 0;
let targetY = 0;
let tiltX = 0;
let tiltY = 0;

function pause() {
  cancelAnimationFrame(frame);
  frame = 0;
  last = 0;
}

function schedule() {
  if (model && visible && !document.hidden && !frame) frame = requestAnimationFrame(tick);
}

function tick(now) {
  frame = 0;
  if (!model || !visible || document.hidden) {
    last = 0;
    return;
  }
  const step = last ? Math.max(0, (now - last) / 1000) : 0;
  last = now;
  elapsed = Math.min(duration, elapsed + step);
  const mix = 1 - Math.exp(-Math.max(step, 1 / 60) * 11);
  tiltX += (targetX - tiltX) * mix;
  tiltY += (targetY - tiltY) * mix;
  model.draw(elapsed, tiltX, tiltY);
  if (elapsed < duration || Math.abs(tiltX - targetX) + Math.abs(tiltY - targetY) > 0.006) {
    schedule();
  } else {
    last = 0;
    sculpture.dataset.movimiento = "terminado";
  }
}

function resize() {
  if (!model) return;
  const bounds = sculpture.getBoundingClientRect();
  const density = Math.min(window.devicePixelRatio || 1, 1.5, 920 / Math.max(1, bounds.width));
  model.size(
    Math.max(1, Math.round(bounds.width * density)),
    Math.max(1, Math.round(bounds.height * density))
  );
  model.draw(elapsed, tiltX, tiltY);
}

function useFallback(animate) {
  mode = animate ? "animacion-ligera" : "quieto";
  sculpture.dataset.render = mode;
  delete sculpture.dataset.movimiento;
  pause();
  if (model) {
    model.dispose();
    model = undefined;
  }
  const url = animate ? movingURL : stillURL;
  if (poster.src !== url) poster.src = url;
}

async function enter() {
  const current = ++generation;
  if (reduced.matches || navigator.connection?.saveData) {
    useFallback(false);
    return;
  }
  if (!visible || document.hidden) return;
  if (model) {
    schedule();
    return;
  }
  mode = "cargando";
  try {
    const context = canvas.getContext("webgl2", {
      alpha: true,
      antialias: true,
      powerPreference: "low-power"
    });
    if (!context) {
      useFallback(true);
      return;
    }
    const { makeCeremony } = await import("./modelo-ceremonia.js?v=escudo4");
    if (current !== generation) return;
    const instance = await makeCeremony(canvas, context);
    if (current !== generation) {
      instance.dispose();
      return;
    }
    model = instance;
    elapsed = 0;
    tiltX = tiltY = targetX = targetY = 0;
    resize();
    mode = "activo";
    sculpture.dataset.render = mode;
    sculpture.dataset.movimiento = "abriendo";
    schedule();
  } catch {
    if (current === generation) useFallback(!reduced.matches);
  }
}

function visibility() {
  if (!visible || document.hidden) {
    pause();
    return;
  }
  if (mode === "espera") {
    enter();
    return;
  }
  if (model) schedule();
}

if ("IntersectionObserver" in window) {
  new IntersectionObserver((entries) => {
    visible = entries[0].isIntersecting;
    visibility();
  }).observe(stage);
} else {
  visible = true;
  visibility();
}
if ("ResizeObserver" in window) new ResizeObserver(resize).observe(sculpture);
else window.addEventListener("resize", resize);
stage.addEventListener("pointermove", (event) => {
  if (!model || !desktop.matches || event.pointerType !== "mouse") return;
  const r = stage.getBoundingClientRect();
  targetX = ((event.clientX - r.left) / r.width - 0.5) * 2;
  targetY = ((event.clientY - r.top) / r.height - 0.5) * 2;
  schedule();
});
stage.addEventListener("pointerleave", () => {
  targetX = targetY = 0;
  schedule();
});
canvas.addEventListener("webglcontextlost", (event) => {
  event.preventDefault();
  generation++;
  useFallback(!reduced.matches && !navigator.connection?.saveData);
});
reduced.addEventListener("change", () => {
  generation++;
  if (reduced.matches) {
    useFallback(false);
    return;
  }
  mode = "espera";
  visibility();
});
document.addEventListener("visibilitychange", visibility);
window.addEventListener("pagehide", pause);
window.addEventListener("pageshow", visibility);
poster.addEventListener("error", () => {
  if (poster.src === movingURL) poster.src = stillURL;
});
