/* Docarlo Engenharia · WhatsApp flutuante (Fase 5 do redesign)
   - Aparece depois de uma pequena rolagem, para não cobrir o botão principal da abertura.
   - Na primeira vez em cada visita (em telas maiores) mostra "Fale com um especialista" e recolhe sozinho.
   - Sai de cena sobre o formulário de contato, o rodapé e o menu do celular,
     para não cobrir campos, conteúdos nem outros controles.
   Sem JavaScript o botão fica sempre visível (ver .dc-wa em design-system.css). */
(() => {
  const button = document.querySelector(".dc-wa");
  if (!button) return;
  const root = document.documentElement;
  const blockers = new Set();
  let ready = false;
  let introduced = false;

  // No celular a dica não abre sozinha: o botão fica só com o ícone para não cobrir o conteúdo.
  const roomy = window.matchMedia("(min-width: 621px)");

  const introduce = () => {
    if (introduced || !roomy.matches) return;
    introduced = true;
    let seen = false;
    try {
      seen = sessionStorage.getItem("dc-wa-dica") === "1";
      sessionStorage.setItem("dc-wa-dica", "1");
    } catch (error) { /* navegação privada: mostra a dica mesmo assim */ }
    if (seen) return;
    setTimeout(() => {
      if (!button.classList.contains("is-in")) { introduced = false; return; }
      button.classList.add("is-open");
      setTimeout(() => button.classList.remove("is-open"), 3400);
    }, 650);
  };

  const update = () => {
    const visible = ready && blockers.size === 0 && !root.classList.contains("dc-menu-lock");
    button.classList.toggle("is-in", visible);
    if (!visible) button.classList.remove("is-open");
    else introduce();
  };

  // Quando aparece: depois de uma pequena rolagem, para não cobrir o botão principal da abertura
  const limit = () => Math.min(window.innerHeight * 0.4, 360);
  const onScroll = () => {
    const passed = window.scrollY > limit();
    if (passed !== ready) { ready = passed; update(); }
  };
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  // Onde não deve ficar por cima
  if ("IntersectionObserver" in window) {
    const watch = new IntersectionObserver((entries) => {
      entries.forEach((entry) => (entry.isIntersecting ? blockers.add(entry.target) : blockers.delete(entry.target)));
      update();
    });
    document.querySelectorAll("#budget, #rodape-blueprint").forEach((element) => watch.observe(element));
  }
  // Menu do celular aberto (menu.js põe a classe dc-menu-lock no <html>)
  new MutationObserver(update).observe(root, { attributes: true, attributeFilter: ["class"] });
})();
