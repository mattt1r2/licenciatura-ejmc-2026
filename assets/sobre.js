"use strict";
(() => {
  const root = document.documentElement;
  const sheet = document.getElementById("carta");
  const seat = document.getElementById("asiento-carta");
  const envelope = document.getElementById("molde");
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
  let observer;
  let safeguard;

  function finish() {
    delete root.dataset.apertura;
    observer?.disconnect();
    clearTimeout(safeguard);
    window.removeEventListener("resize", measure);
    sheet.removeEventListener("animationend", onAnimationEnd);
    sheet.removeEventListener("focusin", finish);
    reduce.removeEventListener("change", finish);
  }

  function measure() {
    if (!root.hasAttribute("data-apertura")) return;
    const frame = envelope.parentElement;
    const width = envelope.offsetWidth;
    const height = envelope.offsetHeight;
    const paper = seat.getBoundingClientRect();
    if (!width || !paper.width || !paper.height) return;
    const scale = width * .935 / paper.width;
    const start = (frame.clientHeight - height) / 2 + height * .09;
    const lift = Math.min(height * .42, Math.max(0, start - 10));
    const folded = Math.max(0, 1 - height * .83 / (paper.height * scale));
    sheet.style.setProperty("--origen-x", (frame.clientWidth / 2 - paper.left - paper.width / 2) + "px");
    sheet.style.setProperty("--origen-y", (start - paper.top) + "px");
    sheet.style.setProperty("--salida-y", (start - lift - paper.top) + "px");
    sheet.style.setProperty("--escala", scale.toFixed(5));
    sheet.style.setProperty("--pliegue-hoja", (100 * folded).toFixed(3) + "%");
  }

  function onAnimationEnd(event) {
    if (event.target === sheet && event.animationName === "sacar-hoja") finish();
  }

  document.querySelector(".saltar").addEventListener("click", (event) => {
    event.preventDefault(); // El fragmento de la dirección contiene el código familiar.
    finish();
    sheet.focus();
  });
  if (!root.hasAttribute("data-apertura")) return;
  sheet.addEventListener("focusin", finish);
  reduce.addEventListener("change", finish);
  window.addEventListener("pageshow", (event) => {
    if (event.persisted) finish();
  });

  if (reduce.matches || !CSS.supports("transform-style", "preserve-3d")) {
    safeguard = setTimeout(finish, 1450);
    return;
  }
  measure();
  if ("ResizeObserver" in window) {
    observer = new ResizeObserver(measure);
    observer.observe(seat);
    observer.observe(envelope);
  }
  window.addEventListener("resize", measure);
  sheet.addEventListener("animationend", onAnimationEnd);
  requestAnimationFrame(() => requestAnimationFrame(() => {
    if (!root.hasAttribute("data-apertura")) return;
    measure();
    root.dataset.apertura = "animando";
    safeguard = setTimeout(finish, 4750);
  }));
})();
