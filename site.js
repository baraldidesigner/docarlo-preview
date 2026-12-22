// O menu principal fica em menu.js (Fase 2 do redesign).
// O filtro de serviços (controle segmentado) fica em secoes.js (Fase 4 do redesign).
// O formulário de contato fica em contato.js (Fase 5 do redesign).

function showImageFallback(image) {
  if (!image.dataset.fallback) return;
  const fallback = image.dataset.fallback;
  delete image.dataset.fallback;
  image.closest("picture")?.querySelectorAll("source").forEach((source) => source.remove());
  image.alt = "Esquema ilustrativo do tema do projeto";
  image.src = fallback;
  const caption = image.closest("figure")?.querySelector("figcaption") || image.parentElement.querySelector(".about-caption");
  if (caption) caption.textContent = "Esquema ilustrativo";
}
for (const image of document.querySelectorAll("img[data-fallback]")) {
  image.addEventListener("error", () => showImageFallback(image), {once:true});
  if (image.complete && !image.naturalWidth) showImageFallback(image);
}
