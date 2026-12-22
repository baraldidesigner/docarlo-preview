/* Docarlo Engenharia · abertura da página inicial (Fase 2 do redesign)
   - Computador e tablet: as três frases se sucedem conforme a rolagem.
     A página rola normalmente; nada é bloqueado.
   - Celular ou "reduzir movimento": as frases aparecem como cartões.
   As condições abaixo são as mesmas da seção 5 de abertura.css. */
(() => {
  const hero = document.querySelector(".dc-hero");
  if (!hero) return;

  const beats = [...hero.querySelectorAll(".dc-beat")];
  const bars = [...hero.querySelectorAll(".dc-hero__bars i")];
  const caption = hero.querySelector(".dc-hero__caption");
  const introCaption = caption ? caption.textContent : "";
  const narrative = matchMedia("(min-width: 701px) and (min-height: 620px) and (prefers-reduced-motion: no-preference)");
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const INTRO = 0.14; // parte da rolagem em que a abertura sai de cena
  const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

  let on = false;
  let frame = 0;
  let current = null;
  let revealer = null;

  /* Narrativa ---------------------------------------------------------------- */
  function setActive(index) {
    if (index === current) return;
    current = index;
    hero.dataset.beat = String(index + 1); // 0 = abertura
    beats.forEach((beat, i) => {
      beat.classList.toggle("is-active", i === index);
      beat.classList.toggle("is-past", i < index);
    });
    if (caption) caption.textContent = index < 0 ? introCaption : beats[index].dataset.caption || "";
  }

  function render() {
    frame = 0;
    const range = hero.offsetHeight - window.innerHeight;
    const p = range > 0 ? clamp01(-hero.getBoundingClientRect().top / range) : 0;
    const out = clamp01(p / INTRO);
    hero.style.setProperty("--intro-out", out.toFixed(3));
    hero.classList.toggle("is-intro-gone", out >= 1);

    const span = (1 - INTRO) / beats.length;
    let index = -1;
    let local = 0;
    beats.forEach((beat, i) => {
      const start = INTRO + i * span;
      local = clamp01((p - start) / span);
      beat.style.setProperty("--local", local.toFixed(3));
      if (bars[i]) bars[i].style.setProperty("--fill", local.toFixed(3));
      if (p >= start) index = i;
    });
    // Última frase: o contorno digital "varre" a peça durante a rolagem
    const last = beats[beats.length - 1];
    if (last) last.style.setProperty("--scan", clamp01((local - 0.06) / 0.6).toFixed(3));
    setActive(index);
  }

  const onScroll = () => { if (!frame) frame = requestAnimationFrame(render); };

  function startNarrative() {
    on = true;
    stopReveal();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    render();
  }

  function stopNarrative() {
    on = false;
    window.removeEventListener("scroll", onScroll);
    window.removeEventListener("resize", onScroll);
    if (frame) { cancelAnimationFrame(frame); frame = 0; }
    current = null;
    hero.removeAttribute("data-beat");
    hero.classList.remove("is-intro-gone");
    hero.style.removeProperty("--intro-out");
    beats.forEach((beat) => {
      beat.classList.remove("is-active", "is-past");
      beat.style.removeProperty("--local");
      beat.style.removeProperty("--scan");
    });
    bars.forEach((bar) => bar.style.removeProperty("--fill"));
    if (caption) caption.textContent = introCaption;
  }

  /* Cartões (celular): surgem suavemente ao entrar na tela ------------------- */
  function startReveal() {
    if (revealer || !("IntersectionObserver" in window)) return;
    hero.classList.add("is-ready");
    revealer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add("is-in");
        revealer.unobserve(entry.target);
      });
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.12 });
    beats.forEach((beat) => { if (!beat.classList.contains("is-in")) revealer.observe(beat); });
  }

  function stopReveal() {
    if (revealer) { revealer.disconnect(); revealer = null; }
    hero.classList.remove("is-ready");
  }

  function decide() {
    if (narrative.matches) { if (!on) startNarrative(); return; }
    if (on) stopNarrative();
    if (reduce.matches) stopReveal();
    else startReveal();
  }

  decide();
  [narrative, reduce].forEach((mq) => {
    if (mq.addEventListener) mq.addEventListener("change", decide);
  });
})();
