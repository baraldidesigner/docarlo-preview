/* Docarlo Engenharia · Fase 4 do redesign: filtro segmentado dos serviços.
   - Mantém o filtro original (Todos / Segurança industrial / Projetos / Tecnologia 3D).
   - Sem este script, o CSS filtra sozinho (seletor :has); aqui entram a pílula deslizante,
     a transição entre o mosaico e a grade filtrada e o aviso para leitores de tela. */
(() => {
  const section = document.querySelector(".dc-svc");
  if (!section) return;
  const grid = section.querySelector(".dc-svc__grid");
  const seg = section.querySelector(".dc-seg");
  const track = seg && seg.querySelector(".dc-seg__track");
  const pill = seg && seg.querySelector(".dc-seg__pill");
  const status = document.getElementById("filter-result");
  if (!grid || !track || !pill) return;

  const inputs = [...seg.querySelectorAll(".dc-seg__input")];
  const cells = [...grid.querySelectorAll(".dc-svc__cell")];
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
  const checked = () => inputs.find((input) => input.checked) || inputs[0];

  function placePill() {
    const label = seg.querySelector(`label[for="${checked().id}"]`);
    if (!label || !label.offsetWidth) return;
    pill.style.width = `${label.offsetWidth}px`;
    pill.style.height = `${label.offsetHeight}px`;
    pill.style.transform = `translate(${label.offsetLeft}px, ${label.offsetTop}px)`;
  }

  function apply(value, announce) {
    const visible = cells.filter((cell) => value === "todos" || cell.dataset.area === value);
    grid.dataset.filter = value;
    grid.dataset.count = String(visible.length);
    // Cards que ainda não tinham aparecido na rolagem entram já visíveis.
    cells.forEach((cell) => cell.classList.add("is-revealed"));
    if (announce && status) status.textContent = `${visible.length} serviços exibidos.`;
  }

  // Enquanto o navegador anima os cards (View Transitions), a página fica congelada e os
  // cliques caem no <html>. Aqui, o clique encerra a animação e segue para o controle certo.
  let transition = null;
  function animate(run) {
    const current = document.startViewTransition(run);
    const done = () => { if (transition === current) transition = null; };
    transition = current;
    current.ready.catch(() => {});
    current.finished.then(done, done);
  }
  document.addEventListener("click", (event) => {
    if (!transition || event.target !== document.documentElement) return;
    if (event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    const { clientX, clientY } = event;
    const forward = () => {
      const under = document.elementFromPoint(clientX, clientY);
      const control = under && under.closest("a[href], button, label, input, textarea");
      if (control) control.click();
    };
    transition.finished.then(forward, forward);
    transition.skipTransition();
  });

  inputs.forEach((input) => {
    input.addEventListener("change", () => {
      if (!input.checked) return;
      placePill();
      const run = () => apply(input.value, true);
      if (typeof document.startViewTransition === "function" && !reduce.matches) {
        try { animate(run); } catch (err) { run(); }
      } else {
        run();
      }
    });
  });

  // O navegador pode restaurar a opção marcada ao voltar para a página.
  const initial = checked().value;
  if (initial !== "todos") apply(initial, false);

  placePill();
  requestAnimationFrame(() => requestAnimationFrame(() => seg.classList.add("is-ready")));
  if ("ResizeObserver" in window) new ResizeObserver(placePill).observe(track);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(placePill);
})();
