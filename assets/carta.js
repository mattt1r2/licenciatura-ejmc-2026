"use strict";
(() => {
  const get = (id) => document.getElementById(id);
  // Una portada anterior puede seguir en la caché del navegador tras la publicación.
  if (get("abrir") && !get("estado-carta")) {
    const updated = new URL(location.href);
    if (updated.searchParams.get("edicion") !== "4") {
      updated.searchParams.set("edicion", "4");
      location.replace(updated.href);
    }
    return;
  }
  const card = get("carta");
  const list = get("invitados");
  const guests = list.closest("section");
  const notice = get("estado-carta");
  const retry = get("recuperar");
  const greeting = get("saludo");
  const name = get("nombre-carta");
  const message = get("texto-personal");
  const generalMessage = message.textContent;
  let currentRequest = 0;
  let dataset = null;
  let pendingFetch = null;

  function clearGroup(state) {
    card.dataset.carta = state;
    name.textContent = state === "general" ? "Las familias de octavo básico" : "Su familia";
    greeting.textContent = "Con cariño para";
    message.textContent = generalMessage;
    list.replaceChildren();
    guests.hidden = true;
    notice.hidden = true;
    retry.hidden = true;
    get("aviso").textContent = "";
  }

  function showGroup(group) {
    const items = group.guests.map((guest) => {
      const item = document.createElement("li");
      item.textContent = guest;
      return item;
    });
    list.replaceChildren(...items);
    name.textContent = group.student;
    greeting.textContent = "Para la familia de";
    const firstName = group.student.split(" ")[0];
    message.textContent =
      "Les invitamos a acompañar a " +
      firstName +
      " en su licenciatura de octavo básico. Nos alegrará compartir este momento con ustedes, que han sido parte de estos años de escuela.";
    guests.hidden = false;
    notice.hidden = true;
    retry.hidden = true;
    card.dataset.carta = "personal";
  }

  function showNotice(state, text) {
    card.dataset.carta = state;
    notice.hidden = false;
    retry.hidden = state !== "sin-conexion";
    get("aviso").textContent = text;
  }

  function fromBase64(value) {
    const standard = value.replace(/-/g, "+").replace(/_/g, "/");
    return Uint8Array.from(atob(standard), (character) => character.charCodeAt(0));
  }

  async function readDataset() {
    const controller = new AbortController();
    pendingFetch = controller;
    const timer = setTimeout(() => controller.abort(), 6500);
    try {
      const response = await fetch("./datos/cartas.json", {
        signal: controller.signal,
        referrerPolicy: "no-referrer"
      });
      if (!response.ok) throw Error("No se pudo cargar la carta.");
      return await response.json();
    } finally {
      clearTimeout(timer);
      if (pendingFetch === controller) pendingFetch = null;
    }
  }

  async function getGroup(secret, records) {
    const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", secret));
    const id = Array.from(digest.slice(0, 16), (byte) => byte.toString(16).padStart(2, "0")).join("");
    if (!Object.prototype.hasOwnProperty.call(records, id)) throw Error("Código desconocido.");
    const record = fromBase64(records[id]);
    const key = await crypto.subtle.importKey("raw", secret, "AES-GCM", false, ["decrypt"]);
    const decoded = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: record.slice(0, 12) },
      key,
      record.slice(12)
    );
    const data = JSON.parse(new TextDecoder().decode(decoded));
    if (
      typeof data.student !== "string" ||
      !Array.isArray(data.guests) ||
      !data.guests.every((value) => typeof value === "string")
    )
      throw Error("Carta incompleta.");
    return data;
  }

  async function readInvitation() {
    const request = ++currentRequest;
    if (pendingFetch) pendingFetch.abort();
    const hash = location.hash;
    clearGroup(hash ? "cargando" : "general");
    if (!hash) return;
    const match = /^#i=([A-Za-z0-9_-]{21}[AQgw])$/.exec(hash);
    const badCode =
      "Vuelva a escanear el QR que le entregó la escuela para ver la lista de invitados de su familia.";
    if (!match) {
      showNotice("codigo-invalido", badCode);
      return;
    }
    if (!window.crypto?.subtle) {
      showNotice(
        "sin-lector",
        "Para leer los nombres de su grupo, abra el enlace en el navegador de su teléfono."
      );
      return;
    }
    if (!dataset) {
      for (let attempt = 0; attempt < 2; attempt++) {
        if (request !== currentRequest) return;
        try {
          const result = await readDataset();
          if (request !== currentRequest) return;
          dataset = result;
          break;
        } catch {
          if (request !== currentRequest) return;
          if (attempt === 0 && navigator.onLine) {
            await new Promise((resolve) => setTimeout(resolve, 700));
          } else {
            showNotice("sin-conexion", "Los nombres de su grupo se mostrarán al recuperar la conexión.");
            return;
          }
        }
      }
    }
    try {
      const group = await getGroup(fromBase64(match[1]), dataset);
      if (request === currentRequest) showGroup(group);
    } catch {
      if (request === currentRequest) showNotice("codigo-invalido", badCode);
    }
  }

  retry.addEventListener("click", readInvitation);
  window.addEventListener("hashchange", readInvitation);
  window.addEventListener("online", () => {
    if (card.dataset.carta === "sin-conexion") readInvitation();
  });
  document.querySelector(".skip").addEventListener("click", (event) => {
    event.preventDefault();
    get("principal").focus();
  });
  const printButton = get("imprimir");
  printButton.hidden = false;
  printButton.addEventListener("click", () => window.print());
  readInvitation();
})();
