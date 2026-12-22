/* Docarlo Engenharia · Soluções conectadas (Fase 3 do redesign)
   - Desenha as linhas do diagrama (SVG) a partir da posição real dos elementos,
     no layout horizontal (computador) ou vertical (tablet em pé e celular).
   - Estados do painel: separado → conectando (barra de progresso) → conectado.
   - Funciona com clique, toque, teclado (Enter/Espaço) e com o gesto de segurar
     (mouse ou caneta): basta um clique, segurar é opcional.
   - Sem JavaScript (ou se este script falhar), o CSS mostra o estado conectado. */
(() => {
  const panel = document.querySelector(".dc-sol__panel");
  if (!panel) return;
  const diagram = panel.querySelector(".dc-sol__diagram");
  const svg = panel.querySelector(".dc-sol__wires");
  const source = panel.querySelector(".dc-sol__source");
  const hub = panel.querySelector(".dc-sol__hub");
  const specs = [...panel.querySelectorAll(".dc-sol__spec")];
  const button = panel.querySelector(".dc-sol__btn");
  const reset = panel.querySelector(".dc-sol__reset");
  const before = panel.querySelector(".dc-sol__before");
  const after = panel.querySelector(".dc-sol__after");
  const finalText = panel.querySelector(".dc-sol__final");
  const status = panel.querySelector(".dc-sol__status");
  if (!diagram || !svg || !source || !hub || !specs.length || !button) return;

  const NS = "http://www.w3.org/2000/svg";
  const FILL_MS = 900; // duração da barra de progresso
  const SPINE_S = 1.68; // tempo do pulso descendo a linha central (layout vertical)
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
  let timer = 0;
  let ready = false;

  /* ---------- Estados ---------- */
  // A barra abaixo do diagrama muda de altura entre os estados. Ao conectar, ela se expande
  // numa animação curta (300 ms) que começa no clique, dentro do meio segundo em que o navegador
  // não conta "pulos" de layout (CLS). Ao voltar ("Ver de novo"), encolhe na hora pelo mesmo motivo.
  const setState = (state) => {
    const h0 = status ? status.offsetHeight : 0;
    panel.dataset.state = state;
    const done = state === "conectado";
    if (before) before.inert = done;
    if (after) after.inert = !done;
    if (!ready || !status || reduce.matches || typeof status.animate !== "function") return;
    const h1 = status.offsetHeight;
    if (h1 - h0 > 1) {
      status.animate([{ height: `${h0}px` }, { height: `${h1}px` }], { duration: 300, easing: "cubic-bezier(.22, 1, .36, 1)" });
    }
  };

  // Se o elemento ficou acima da tela ou escondido atrás do menu fixo, rola só o necessário.
  const reveal = (el) => {
    const pad = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
    const top = el.getBoundingClientRect().top;
    if (top < pad) window.scrollBy({ top: top - pad, behavior: reduce.matches ? "auto" : "smooth" });
  };

  const connect = () => {
    clearTimeout(timer);
    setState("conectado");
    // Leva o foco (e o leitor de tela) à mensagem final; o botão some.
    if (finalText) {
      finalText.focus({ preventScroll: true });
      reveal(finalText);
    }
  };

  const start = () => {
    if (panel.dataset.state !== "separado") return;
    if (reduce.matches) { connect(); return; }
    setState("conectando");
    timer = setTimeout(connect, FILL_MS);
  };

  const restart = () => {
    clearTimeout(timer);
    setState("separado");
    button.focus({ preventScroll: true });
    reveal(button);
  };

  // Mouse ou caneta: começa ao pressionar (dá para "segurar" e ver a barra encher).
  // Toque: espera o toque completo, para não disparar quando a pessoa só rola a página.
  button.addEventListener("pointerdown", (e) => {
    if (e.pointerType === "touch" || e.button !== 0) return;
    start();
  });
  button.addEventListener("click", start);
  if (reset) reset.addEventListener("click", restart);

  /* ---------- Linhas ---------- */
  // Posição no layout (ignora transformações, como a animação de entrada).
  const box = (el) => {
    let x = 0;
    let y = 0;
    for (let n = el; n && n !== diagram; n = n.offsetParent) { x += n.offsetLeft; y += n.offsetTop; }
    const w = el.offsetWidth;
    const h = el.offsetHeight;
    return { l: x, t: y, r: x + w, b: y + h, cx: x + w / 2, cy: y + h / 2 };
  };
  const curve = (x1, y1, x2, y2) => {
    const d = (x2 - x1) / 2;
    return `M${x1} ${y1}C${x1 + d} ${y1} ${x2 - d} ${y2} ${x2} ${y2}`;
  };
  const radius = (x, y1, y2, x2) => Math.max(0, Math.min(12, (x2 - x) / 2, (y2 - y1) / 2));
  const elbow = (x, y1, y2, x2) => {
    const r = radius(x, y1, y2, x2);
    return `M${x} ${y1}V${y2 - r}Q${x} ${y2} ${x + r} ${y2}H${x2}`;
  };
  const group = (cls) => {
    const g = document.createElementNS(NS, "g");
    g.setAttribute("class", cls);
    svg.appendChild(g);
    return g;
  };
  const path = (parent, d, cls, i) => {
    const p = document.createElementNS(NS, "path");
    p.setAttribute("d", d);
    p.setAttribute("class", cls);
    if (i !== undefined) p.style.setProperty("--i", i);
    parent.appendChild(p);
    p.style.setProperty("--len", `${Math.ceil(p.getTotalLength())}px`);
    return p;
  };
  // Pulso de luz: um traço com halo, com atraso próprio (--d) para seguir o fluxo.
  const pulse = (parent, d, kind, delay = 0) => {
    ["dc-sol__pulse dc-sol__pulse--halo", "dc-sol__pulse"].forEach((cls) => {
      path(parent, d, `${cls} ${kind}`).style.setProperty("--d", `${delay.toFixed(3)}s`);
    });
  };

  const draw = () => {
    const w = diagram.offsetWidth;
    const h = diagram.offsetHeight;
    if (!w || !h) return;
    svg.setAttribute("width", w);
    svg.setAttribute("height", h);
    svg.setAttribute("viewBox", `0 0 ${w} ${h}`);
    svg.replaceChildren();

    const vertical = getComputedStyle(diagram).getPropertyValue("--sol-vertical").trim() === "1";
    const s = box(source);
    const c = box(hub);
    const ends = specs.map(box);
    let loose;
    let trunk;
    let links;
    if (vertical) {
      const x = Math.round(c.cx);
      loose = ends.map((t) => elbow(x, s.b, t.cy, t.l));
      trunk = `M${x} ${s.b}V${c.t}`;
      links = ends.map((t) => elbow(x, c.b, t.cy, t.l));
    } else {
      loose = ends.map((t) => curve(s.r, s.cy, t.l, t.cy));
      trunk = curve(s.r, s.cy, c.l, c.cy);
      links = ends.map((t) => curve(c.r, c.cy, t.l, t.cy));
    }

    const gl = group("dc-sol__loose");
    loose.forEach((d, i) => path(gl, d, "dc-sol__wire dc-sol__wire--loose", i));
    const gc = group("dc-sol__links");
    path(gc, trunk, "dc-sol__wire dc-sol__wire--trunk");
    links.forEach((d, i) => path(gc, d, "dc-sol__wire dc-sol__wire--link", i));
    const gp = group("dc-sol__pulses");
    if (vertical) {
      // Um único pulso desce a linha central e acende cada ramo quando passa por ele
      // (pulsos sobrepostos na mesma linha formariam barras grossas).
      const x = Math.round(c.cx);
      const y0 = s.b;
      const y1 = Math.max(...ends.map((e) => e.cy - radius(x, c.b, e.cy, e.l)));
      if (y1 > y0) {
        pulse(gp, `M${x} ${y0}V${y1}`, "is-spine");
        ends.forEach((e) => {
          const r = radius(x, c.b, e.cy, e.l);
          const from = e.cy - r;
          pulse(gp, `M${x} ${from}Q${x} ${e.cy} ${x + r} ${e.cy}H${e.l}`, "is-branch", ((from - y0) / (y1 - y0)) * SPINE_S);
        });
      }
    } else {
      pulse(gp, trunk, "is-in");
      links.forEach((d, i) => pulse(gp, d, "is-out", i * 0.08));
    }
  };

  let frame = 0;
  const schedule = () => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(draw);
  };

  try {
    draw();
  } catch (err) {
    return; // sem as linhas, a seção fica no estado conectado estático (com os links funcionando)
  }
  setState("separado");
  // Liga o modo interativo sem animar a troca inicial (conectado → separado).
  panel.classList.add("is-ready", "is-init");
  requestAnimationFrame(() => requestAnimationFrame(() => {
    panel.classList.remove("is-init");
    ready = true;
  }));
  if ("ResizeObserver" in window) new ResizeObserver(schedule).observe(diagram);
  else window.addEventListener("resize", schedule);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(schedule);

  // Pulsos só rodam com a seção na tela.
  if ("IntersectionObserver" in window) {
    new IntersectionObserver((entries) => {
      entries.forEach((entry) => panel.classList.toggle("is-visible", entry.isIntersecting));
    }).observe(panel);
  } else {
    panel.classList.add("is-visible");
  }
})();
