/* Docarlo Engenharia · sistema de movimento (Design System, Fase 1)
   Revela elementos marcados com data-reveal quando entram na tela.
   - Variações: data-reveal="" (sobe), "fade", "mask" (máscara) ou "scale".
   - Escalonamento: data-reveal-stagger no elemento pai aplica um atraso progressivo aos filhos.
   - Segurança: o CSS só oculta os elementos depois que este script ativa a classe .ds-motion.
     Se o script falhar, o conteúdo continua visível. Com movimento reduzido, nada é ocultado. */
(() => {
  const root = document.documentElement;
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
  if (reduce.matches || !("IntersectionObserver" in window)) return;

  const pending = () => document.querySelectorAll("[data-reveal]:not(.is-revealed)");
  const inView = (el) => {
    const r = el.getBoundingClientRect();
    return r.top < window.innerHeight * 0.92 && r.bottom > 0;
  };
  // Um elemento recortado pela máscara não é "visto" pelo navegador.
  // Nesses casos, observamos o elemento pai, que não está recortado.
  const targetOf = (el) => (el.getAttribute("data-reveal") === "mask" && el.parentElement) || el;
  const groups = new Map();

  const reveal = (target) => {
    (groups.get(target) || []).forEach((el) => el.classList.add("is-revealed"));
    groups.delete(target);
  };
  const io = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      reveal(entry.target);
      io.unobserve(entry.target);
    });
  }, { rootMargin: "0px 0px -8% 0px", threshold: 0.12 });
  const ioProxy = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      reveal(entry.target);
      ioProxy.unobserve(entry.target);
    });
  }, { rootMargin: "0px 0px -12% 0px", threshold: 0 });

  const watch = (el) => {
    const target = targetOf(el);
    if (!groups.has(target)) {
      groups.set(target, []);
      (target === el ? io : ioProxy).observe(target);
    }
    if (!groups.get(target).includes(el)) groups.get(target).push(el);
  };

  const indexStagger = () => {
    document.querySelectorAll("[data-reveal-stagger]").forEach((group) => {
      group.querySelectorAll(":scope > [data-reveal]").forEach((child, i) => child.style.setProperty("--reveal-index", i));
    });
  };

  // O elemento e os blocos animados que o envolvem.
  const withAncestors = (el) => {
    const list = [];
    for (; el && el.nodeType === 1; el = el.parentElement) if (el.hasAttribute("data-reveal")) list.push(el);
    return list;
  };
  // Revela na hora, sem animação.
  const showNow = (els) => {
    const list = els.filter((el) => !el.classList.contains("is-revealed"));
    if (!list.length) return;
    list.forEach((el) => { el.style.transition = "none"; el.classList.add("is-revealed"); });
    void document.body.offsetWidth;
    list.forEach((el) => { el.style.transition = ""; });
  };
  const anchorTarget = (hash) => {
    if (!hash || hash.length < 2) return null;
    try { return document.getElementById(decodeURIComponent(hash.slice(1))); } catch (err) { return null; }
  };

  indexStagger();
  // O que já está visível na abertura aparece sem esperar a rolagem (evita piscar).
  pending().forEach((el) => { if (inView(el)) el.classList.add("is-revealed"); });
  // Quem chega por um endereço com #âncora encontra o destino já no lugar.
  const arrival = anchorTarget(location.hash);
  if (arrival) withAncestors(arrival).forEach((el) => el.classList.add("is-revealed"));
  root.classList.add("ds-motion");
  pending().forEach(watch);

  // Quem navega pelo teclado não espera a rolagem: o elemento focado (e o que o envolve) aparece na hora.
  document.addEventListener("focusin", (e) => showNow(withAncestors(e.target)));

  // Link interno (#âncora): o destino aparece antes da rolagem. Assim o navegador calcula a posição
  // sem o deslocamento da animação e o item não para escondido sob o menu.
  document.addEventListener("click", (e) => {
    const link = e.target.closest && e.target.closest("a[href*='#']");
    if (!link || link.origin !== location.origin || link.pathname !== location.pathname) return;
    const target = anchorTarget(link.hash);
    if (target) showNow(withAncestors(target));
  }, true);

  // Se o usuário ativar "reduzir movimento" com a página aberta, tudo aparece.
  reduce.addEventListener?.("change", (e) => {
    if (e.matches) document.querySelectorAll("[data-reveal]").forEach((el) => el.classList.add("is-revealed"));
  });

  // API mínima para as próximas fases e para o guia visual.
  window.DocarloMotion = {
    refresh() { indexStagger(); pending().forEach(watch); },
    replay(scope = document) {
      const els = [...scope.querySelectorAll("[data-reveal]")];
      els.forEach((el) => { el.style.transition = "none"; el.classList.remove("is-revealed"); });
      void document.body.offsetWidth;
      els.forEach((el) => { el.style.transition = ""; });
      requestAnimationFrame(() => requestAnimationFrame(() => els.forEach(watch)));
    },
  };
})();
