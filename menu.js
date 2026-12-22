/* Docarlo Engenharia · menu principal (Fase 2 do redesign)
   1. Vira uma cápsula de vidro ao rolar a página.
   2. Indicador animado da seção ativa (e prévia ao passar o mouse).
   3. Menu do celular em tela cheia, acessível por teclado e leitor de tela.
      Sem este script, um link comum abre o mesmo painel (ver menu.css). */
(() => {
  const header = document.querySelector(".dc-header");
  if (!header) return;

  /* 1. Estado compacto ------------------------------------------------------ */
  let ticking = false;
  const setCompact = () => {
    ticking = false;
    header.classList.toggle("is-compact", window.scrollY > 24);
  };
  window.addEventListener("scroll", () => {
    if (!ticking) { ticking = true; requestAnimationFrame(setCompact); }
  }, { passive: true });
  setCompact();

  /* 2. Indicador da seção ativa -------------------------------------------- */
  const nav = header.querySelector(".dc-nav");
  const indicator = nav && nav.querySelector(".dc-nav__indicator");
  const links = nav ? [...nav.querySelectorAll("a")] : [];
  const sheetLinks = [...document.querySelectorAll(".dc-sheet__list a")];
  let current = links.find((a) => a.hasAttribute("aria-current")) || null;
  let previewing = null;

  const place = (a, instant) => {
    if (!indicator) return;
    if (!a || !a.offsetWidth) { indicator.classList.remove("is-visible"); return; }
    if (instant) indicator.style.transition = "none";
    indicator.style.setProperty("--ind-x", a.offsetLeft + "px");
    indicator.style.setProperty("--ind-w", a.offsetWidth + "px");
    indicator.style.setProperty("--ind-dot", a === current ? "1" : "0");
    indicator.classList.add("is-visible");
    if (instant) { void indicator.offsetWidth; indicator.style.transition = ""; }
  };
  const setCurrent = (a) => {
    if (!a || a === current) return;
    const hash = a.hash;
    links.forEach((l) => (l === a ? l.setAttribute("aria-current", "location") : l.removeAttribute("aria-current")));
    sheetLinks.forEach((l) => (l.hash === hash ? l.setAttribute("aria-current", "location") : l.removeAttribute("aria-current")));
    current = a;
    if (!previewing) place(current);
  };

  if (nav) {
    place(current, true);
    nav.addEventListener("pointerover", (e) => {
      const a = e.target.closest("a");
      if (a && e.pointerType === "mouse") { previewing = a; place(a); }
    });
    nav.addEventListener("pointerleave", () => { previewing = null; place(current); });
    nav.addEventListener("focusin", (e) => { const a = e.target.closest("a"); if (a) { previewing = a; place(a); } });
    nav.addEventListener("focusout", () => { previewing = null; place(current); });
    window.addEventListener("resize", () => place(previewing || current, true));
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => place(previewing || current, true));
  }

  // Na página inicial, a seção visível no centro da tela define o item ativo.
  const sameDoc = links.filter((a) => a.hash && a.pathname === location.pathname && document.getElementById(a.hash.slice(1)));
  if (sameDoc.length && "IntersectionObserver" in window) {
    const bySection = new Map(sameDoc.map((a) => [document.getElementById(a.hash.slice(1)), a]));
    const spy = new IntersectionObserver((entries) => {
      entries.forEach((entry) => { if (entry.isIntersecting) setCurrent(bySection.get(entry.target)); });
    }, { rootMargin: "-45% 0px -54% 0px" });
    bySection.forEach((_, section) => spy.observe(section));
  }

  /* 3. Menu do celular ----------------------------------------------------- */
  const toggle = header.querySelector(".dc-header__toggle");
  const sheet = toggle && document.getElementById(toggle.getAttribute("aria-controls"));
  if (!toggle || !sheet) return;
  const root = document.documentElement;
  const items = () => [...sheet.querySelectorAll("a[href], button:not([disabled])")].filter((el) => el.offsetWidth);
  const focusables = () => [toggle, ...items()];

  const setOpen = (open, { restoreFocus = true } = {}) => {
    const wasOpen = toggle.getAttribute("aria-expanded") === "true";
    if (open === wasOpen) return;
    toggle.setAttribute("aria-expanded", String(open));
    toggle.setAttribute("aria-label", open ? "Fechar menu" : "Abrir menu");
    sheet.classList.toggle("is-open", open);
    header.classList.toggle("is-menu-open", open);
    root.classList.toggle("dc-menu-lock", open);
    if (open) {
      setTimeout(() => { const first = items()[0]; if (first) first.focus({ preventScroll: true }); }, 60);
    } else if (restoreFocus && sheet.contains(document.activeElement)) {
      toggle.focus({ preventScroll: true });
    }
  };

  toggle.addEventListener("click", () => setOpen(toggle.getAttribute("aria-expanded") !== "true"));
  sheet.addEventListener("click", (e) => { if (e.target.closest("a")) setOpen(false, { restoreFocus: false }); });
  document.addEventListener("keydown", (e) => {
    if (toggle.getAttribute("aria-expanded") !== "true") return;
    if (e.key === "Escape") { e.preventDefault(); setOpen(false); toggle.focus(); return; }
    if (e.key !== "Tab") return;
    const stops = focusables();
    const i = stops.indexOf(document.activeElement);
    if (e.shiftKey && (i <= 0)) { e.preventDefault(); stops[stops.length - 1].focus(); }
    else if (!e.shiftKey && i === stops.length - 1) { e.preventDefault(); stops[0].focus(); }
  });
  window.matchMedia("(min-width: 1041px)").addEventListener?.("change", (e) => { if (e.matches) setOpen(false, { restoreFocus: false }); });

  // Até aqui o menu abria por um link comum (ver "Menu sem JavaScript" no menu.css).
  // Agora o botão assume; se o painel já estava aberto pelo link, continua aberto.
  const openedByLink = location.hash === "#" + sheet.id;
  root.classList.add("dc-menu-ready");
  if (openedByLink) {
    history.replaceState(null, "", location.pathname + location.search);
    if (toggle.offsetWidth) setOpen(true);
  }
})();
