"use strict";
(() => {
  const get = id => document.getElementById(id);
  const cover = get("portada");
  const letter = get("carta");
  const scene = get("escena");
  const envelope = get("sobre");
  const openButton = get("abrir");
  const back = get("volver");
  const notice = get("aviso");
  const recovery = get("recuperar");
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)");
  let requestNumber = 0;
  let openingTimer = 0;
  let tiltFrame = 0;
  let ready = false;
  let recoveryAction = null;
  let dataset = null;

  function setAvailable(value) {
    ready = value;
    openButton.disabled = !value;
    envelope.disabled = !value;
  }

  function neutralTilt() {
    cancelAnimationFrame(tiltFrame);
    scene.style.removeProperty("--tilt-x");
    scene.style.removeProperty("--tilt-y");
  }

  function showCover(focusButton) {
    clearTimeout(openingTimer);
    openingTimer = 0;
    scene.classList.remove("opening");
    letter.classList.remove("letter-enter");
    letter.hidden = true;
    cover.hidden = false;
    neutralTilt();
    if (focusButton) {
      window.scrollTo(0, 0);
      openButton.focus({ preventScroll: true });
    }
  }

  function revealLetter() {
    if (!ready || openingTimer || !letter.hidden) return;
    neutralTilt();
    scene.classList.add("opening");
    const finish = () => {
      openingTimer = 0;
      cover.hidden = true;
      letter.hidden = false;
      letter.classList.add("letter-enter");
      window.scrollTo(0, 0);
      get("nombre-carta").focus({ preventScroll: true });
    };
    if (reduced.matches) finish();
    else openingTimer = window.setTimeout(finish, 1040);
  }

  function personalize(group) {
    const named = group !== null;
    const student = named ? group.student : "Nuestra comunidad";
    get("dedicatoria").textContent = named ? "Para quienes acompañan a" : "Una carta de nuestra escuela";
    get("destino").textContent = named ? student : "Para la comunidad educativa";
    get("saludo").textContent = named ? "Para quienes acompañan a" : "Una invitación para";
    get("nombre-carta").textContent = student;
    get("texto-personal").textContent = named
      ? "Nos alegrará celebrar con ustedes lo que " + student.split(" ")[0] + " y su curso han aprendido, y despedir juntos estos años de escuela."
      : "Nos alegrará celebrar con ustedes lo que este curso ha aprendido, y despedir juntos estos años de escuela.";
    const list = get("invitados");
    const items = (named ? group.guests : []).map(name => {
      const item = document.createElement("li");
      item.textContent = name;
      return item;
    });
    list.replaceChildren(...items);
    list.closest("section").hidden = !named;
  }

  function bytesFromBase64(value) {
    const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
    return Uint8Array.from(atob(normalized), character => character.charCodeAt(0));
  }

  function offer(action, label, message) {
    notice.textContent = message;
    recovery.textContent = label;
    recoveryAction = action;
    recovery.hidden = false;
  }

  function generalInvitation() {
    history.replaceState(null, "", location.pathname + location.search);
    loadInvitation().then(() => openButton.focus());
  }

  async function loadInvitation() {
    const current = ++requestNumber;
    showCover(false);
    setAvailable(false);
    personalize(null);
    recovery.hidden = true;
    recoveryAction = null;
    notice.textContent = "";
    const fragment = location.hash;
    if (!fragment) {
      setAvailable(true);
      return;
    }
    get("dedicatoria").textContent = "Invitación de licenciatura";
    get("destino").textContent = "Abriendo tu sobre…";
    const match = /^#i=([A-Za-z0-9_-]{21}[AQgw])$/.exec(fragment);
    if (!match) {
      unavailable();
      return;
    }
    if (!window.crypto || !window.crypto.subtle) {
      get("destino").textContent = "Invitación personal";
      offer(generalInvitation, "Ver invitación general", "Abre el enlace en Safari, Chrome, Edge o Firefox para leer la carta de tu grupo.");
      return;
    }
    if (!dataset) {
      try {
        const response = await fetch("./datos/cartas.json", { referrerPolicy: "no-referrer" });
        if (!response.ok) throw Error("Datos no disponibles");
        const downloaded = await response.json();
        if (current !== requestNumber) return;
        dataset = downloaded;
      } catch {
        if (current !== requestNumber) return;
        get("destino").textContent = "Invitación personal";
        offer(loadInvitation, "Volver a intentar", "La carta no terminó de cargar. Revisa tu conexión y vuelve a intentar.");
        return;
      }
    }
    try {
      const secret = bytesFromBase64(match[1]);
      const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", secret));
      const id = Array.from(digest.slice(0, 16), n => n.toString(16).padStart(2, "0")).join("");
      if (!Object.prototype.hasOwnProperty.call(dataset, id)) throw Error("Código desconocido");
      const packed = bytesFromBase64(dataset[id]);
      const key = await crypto.subtle.importKey("raw", secret, "AES-GCM", false, ["decrypt"]);
      const plaintext = await crypto.subtle.decrypt({ name: "AES-GCM", iv: packed.slice(0, 12) }, key, packed.slice(12));
      const group = JSON.parse(new TextDecoder().decode(plaintext));
      if (typeof group.student !== "string" || !Array.isArray(group.guests) || !group.guests.every(n => typeof n === "string")) throw Error("Carta incompleta");
      if (current !== requestNumber) return;
      personalize(group);
      setAvailable(true);
    } catch {
      if (current === requestNumber) unavailable();
    }
  }

  function unavailable() {
    get("destino").textContent = "Código de invitación";
    offer(generalInvitation, "Ver invitación general", "Este código no corresponde a una carta. Vuelve a escanear el QR que te entregó la escuela.");
  }

  recovery.addEventListener("click", () => { if (recoveryAction) recoveryAction(); });
  envelope.addEventListener("click", revealLetter);
  openButton.addEventListener("click", revealLetter);
  back.addEventListener("click", () => showCover(true));
  get("imprimir").addEventListener("click", () => window.print());
  document.querySelector(".skip").addEventListener("click", event => {
    event.preventDefault();
    (letter.hidden ? get("principal") : get("nombre-carta")).focus();
  });
  scene.addEventListener("pointermove", event => {
    if (!finePointer.matches || reduced.matches || !ready || openingTimer || event.pointerType !== "mouse") return;
    const { left, top, width, height } = scene.getBoundingClientRect();
    const x = (event.clientX - left) / width - .5;
    const y = (event.clientY - top) / height - .5;
    cancelAnimationFrame(tiltFrame);
    tiltFrame = requestAnimationFrame(() => {
      scene.style.setProperty("--tilt-y", (x * 13).toFixed(2) + "deg");
      scene.style.setProperty("--tilt-x", (-y * 9).toFixed(2) + "deg");
    });
  });
  scene.addEventListener("pointerleave", neutralTilt);
  window.addEventListener("hashchange", loadInvitation);
  loadInvitation();
})();
