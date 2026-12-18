const menuButton = document.querySelector(".hamb");
const navigation = document.querySelector("#navigation");
function setMenu(open) {
  navigation.classList.toggle("open", open);
  menuButton.setAttribute("aria-expanded", String(open));
  menuButton.setAttribute("aria-label", open ? "Fechar menu" : "Abrir menu");
}
menuButton.addEventListener("click", () => setMenu(menuButton.getAttribute("aria-expanded") !== "true"));
navigation.addEventListener("click", () => setMenu(false));
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && menuButton.getAttribute("aria-expanded") === "true") {
    setMenu(false);
    menuButton.focus();
  }
});
const filter = document.querySelector("#filter");
if (filter) {
  const cards = [...document.querySelectorAll(".service-card")];
  filter.addEventListener("change", () => {
    for (const card of cards) card.hidden = Boolean(filter.value && card.dataset.category !== filter.value);
    document.querySelector("#filter-result").textContent = cards.filter(card => !card.hidden).length + " serviços exibidos.";
  });
}
const form = document.querySelector("#budget");
if (form) {
  const service = form.elements.servico;
  const requested = new URLSearchParams(location.search).get("servico");
  if ([...service.options].some(option => option.value === requested)) service.value = requested;
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const fields = new FormData(form);
    const name = fields.get("nome").trim();
    const company = fields.get("empresa").trim();
    const details = fields.get("text").trim();
    if (!name || !details) {
      const field = !name ? form.elements.nome : form.elements.text;
      field.setCustomValidity("Preencha este campo para continuar.");
      field.reportValidity();
      field.addEventListener("input", () => field.setCustomValidity(""), {once:true});
      return;
    }
    const message = ["Olá, equipe Docarlo! Gostaria de solicitar um orçamento.", "", "Nome: " + name];
    if (company) message.push("Empresa: " + company);
    message.push("Serviço: " + service.selectedOptions[0].text, "", details);
    const url = new URL(form.action);
    url.searchParams.set("text", message.join("\n"));
    const link = document.createElement("a");
    link.href = url.href;
    link.target = "_blank";
    link.rel = "noopener";
    link.textContent = "Abrir a solicitação no WhatsApp";
    const status = form.querySelector(".send-status");
    status.replaceChildren(link);
    link.click();
  });
  const anchors = [...navigation.querySelectorAll("a")];
  const sections = anchors.map(anchor => document.querySelector(new URL(anchor.href).hash)).filter(Boolean);
  function updateActive() {
    const ordered = sections.slice().sort((a, b) => a.offsetTop - b.offsetTop);
    const last = ordered.filter(section => section.getBoundingClientRect().top <= 130).at(-1) || ordered[0];
    for (const anchor of anchors) {
      const selected = new URL(anchor.href).hash === "#" + last.id;
      anchor.classList.toggle("active", selected);
      if (selected) anchor.setAttribute("aria-current", "location");
      else anchor.removeAttribute("aria-current");
    }
  }
  if ("IntersectionObserver" in window) {
    const observer = new IntersectionObserver(updateActive, {rootMargin:"-100px 0px -65% 0px"});
    sections.forEach(section => observer.observe(section));
  }
  updateActive();
}


function showImageFallback(image) {
  if (!image.dataset.fallback) return;
  const fallback = image.dataset.fallback;
  delete image.dataset.fallback;
  image.alt = "Esquema ilustrativo do tema do projeto";
  image.src = fallback;
  const caption = image.closest("figure")?.querySelector("figcaption") || image.parentElement.querySelector(".about-caption");
  if (caption) caption.textContent = "Esquema ilustrativo";
}
for (const image of document.querySelectorAll("img[data-fallback]")) {
  image.addEventListener("error", () => showImageFallback(image), {once:true});
  if (image.complete && !image.naturalWidth) showImageFallback(image);
}

const sceneSwitch = document.querySelector(".scene-switch");
if (sceneSwitch) {
  const heroImage = document.querySelector("#cena-industrial");
  const sceneName = document.querySelector(".scene-name");
  const choices = [...sceneSwitch.querySelectorAll(".scene-choice")];
  const DURATION = 6000; // tempo de cada cena no autoplay
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");
  let request = 0;
  let timer = null;

  sceneSwitch.hidden = false;

  // A barra de progresso da cena ativa preenche de 0 a 100% até a troca.
  function restartProgress(choice) {
    for (const c of choices) c.classList.remove("is-running");
    if (!choice || reduceMotion.matches) return;
    void choice.offsetWidth; // reinicia a transição do zero
    choice.classList.add("is-running");
  }

  function schedule() {
    clearTimeout(timer);
    if (reduceMotion.matches) return;
    timer = setTimeout(next, DURATION);
  }

  function show(selected) {
    if (selected.getAttribute("aria-pressed") === "true") return;
    const currentRequest = ++request;
    const prepared = new Image();
    prepared.onload = () => {
      if (request !== currentRequest) return;
      const swap = () => {
        if (request !== currentRequest) return;
        heroImage.src = selected.dataset.image;
        heroImage.alt = selected.dataset.alt;
        sceneName.textContent = selected.dataset.caption;
        for (const choice of choices) {
          choice.setAttribute("aria-pressed", String(choice === selected));
        }
        heroImage.classList.remove("is-swapping");
        restartProgress(selected);
        schedule();
      };
      if (reduceMotion.matches) { swap(); return; }
      heroImage.classList.add("is-swapping"); // fade out com blur
      setTimeout(swap, 380);
    };
    prepared.src = selected.dataset.image;
  }

  function next() {
    const active = choices.findIndex(c => c.getAttribute("aria-pressed") === "true");
    show(choices[(active + 1) % choices.length]);
  }

  sceneSwitch.addEventListener("click", event => {
    const selected = event.target.closest(".scene-choice");
    if (!selected) return;
    clearTimeout(timer);
    show(selected);
  });

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) { clearTimeout(timer); return; }
    const active = choices.find(c => c.getAttribute("aria-pressed") === "true");
    restartProgress(active);
    schedule();
  });

  const initial = choices.find(c => c.getAttribute("aria-pressed") === "true") || choices[0];
  restartProgress(initial);
  schedule();
}

