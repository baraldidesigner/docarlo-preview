(() => {
  const root = document.querySelector(".docarlo-clientes");
  if (!root) return;

  const viewport = root.querySelector(".docarlo-clientes__viewport");
  const track = root.querySelector(".docarlo-clientes__trilha");
  const sequence = root.querySelector(".docarlo-clientes__sequencia");
  const pauseButton = root.querySelector(".docarlo-clientes__pausa");
  if (!viewport || !track || !sequence || !pauseButton) return;

  const pauseLabel = pauseButton.querySelector(".docarlo-clientes__rotulo") || pauseButton;
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const SPEED = 25;
  let copy = null;

  function measureLoop() {
    const gap = parseFloat(getComputedStyle(track).gap) || 0;
    const distance = sequence.offsetWidth + gap;
    root.style.setProperty("--docarlo-clientes-deslocamento", `${distance}px`);
    root.style.setProperty("--docarlo-clientes-duracao", `${distance / SPEED}s`);
  }

  function resetPause() {
    root.classList.remove("docarlo-clientes--pausado");
    pauseLabel.textContent = "Pausar";
    pauseButton.setAttribute("aria-label", "Pausar movimento da faixa de clientes");
    pauseButton.setAttribute("aria-pressed", "false");
  }

  function configureMotion() {
    resetPause();
    if (reducedMotion.matches) {
      root.classList.remove("docarlo-clientes--animado");
      pauseButton.hidden = true;
      if (copy) copy.remove();
      copy = null;
      viewport.scrollLeft = 0;
      return;
    }

    if (!copy) {
      copy = sequence.cloneNode(true);
      copy.classList.add("docarlo-clientes__sequencia--copia");
      copy.setAttribute("aria-hidden", "true");
      copy.querySelectorAll("img").forEach((image) => { image.alt = ""; });
      track.appendChild(copy);
    }
    measureLoop();
    root.classList.add("docarlo-clientes--animado");
    pauseButton.hidden = false;
  }

  pauseButton.addEventListener("click", () => {
    const paused = root.classList.toggle("docarlo-clientes--pausado");
    pauseLabel.textContent = paused ? "Continuar" : "Pausar";
    pauseButton.setAttribute("aria-label", paused
      ? "Retomar movimento da faixa de clientes"
      : "Pausar movimento da faixa de clientes");
    pauseButton.setAttribute("aria-pressed", String(paused));
  });

  viewport.addEventListener("keydown", (event) => {
    if (!reducedMotion.matches) return;
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    viewport.scrollBy({
      left: (event.key === "ArrowLeft" ? -1 : 1) * Math.min(240, viewport.clientWidth * 0.8),
      behavior: "auto"
    });
  });

  if (typeof ResizeObserver !== "undefined") {
    const observer = new ResizeObserver(() => {
      if (!reducedMotion.matches) measureLoop();
    });
    observer.observe(sequence);
  } else {
    window.addEventListener("resize", measureLoop, { passive: true });
  }

  // A cópia da faixa baixaria os 18 logotipos assim que a página abre
  // (imagens copiadas por script não esperam a rolagem). Por isso o movimento
  // só é montado quando a seção se aproxima da tela.
  function start() {
    if (reducedMotion.addEventListener) {
      reducedMotion.addEventListener("change", configureMotion);
    } else {
      reducedMotion.addListener(configureMotion);
    }
    configureMotion();
  }

  if ("IntersectionObserver" in window) {
    const nearby = new IntersectionObserver((entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      nearby.disconnect();
      start();
    }, { rootMargin: "800px 0px" });
    nearby.observe(root);
  } else {
    start();
  }
})();
