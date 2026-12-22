/* Docarlo Engenharia · formulário de contato (Fase 5 do redesign)
   - Validação em tempo real, com mensagens de erro claras ao lado de cada campo.
   - Prévia da mensagem, atualizada enquanto a pessoa preenche.
   - "Continuar no WhatsApp" abre o WhatsApp com a mensagem pronta. Nada é enviado
     pelo site: a pessoa revisa e toca em enviar no próprio WhatsApp.
   - Vindo de uma página interna (?servico=nr-12), o serviço já chega marcado.
   Sem JavaScript o formulário continua funcionando, com a validação do navegador. */
(() => {
  const form = document.getElementById("budget");
  if (!form) return;
  form.noValidate = true;

  const PHONE = "5515996055005";
  const nome = form.elements.nome;
  const empresa = form.elements.empresa;
  const texto = form.elements.text;
  const radios = [...form.querySelectorAll('input[name="servico"]')];
  const pick = form.querySelector('[data-field="servico"]');
  const preview = form.querySelector(".dc-preview");
  const bubble = form.querySelector(".dc-preview__bubble");
  const counter = form.querySelector(".dc-field__count");
  const status = form.querySelector(".dc-form__status");
  const MAX = texto.maxLength > 0 ? texto.maxLength : 1800;
  const number = new Intl.NumberFormat("pt-BR");

  /* Regras de cada campo obrigatório: devolvem a mensagem de erro ou "" */
  const rules = {
    nome() {
      const value = nome.value.trim();
      if (!value) return "Informe seu nome para continuar.";
      return value.length < 2 ? "O nome precisa ter pelo menos 2 letras." : "";
    },
    servico() {
      return radios.some((radio) => radio.checked) ? "" : "Escolha um serviço ou a opção “Quero orientação da equipe”.";
    },
    text() {
      const value = texto.value.trim();
      if (!value) return "Descreva brevemente o projeto para continuar.";
      return value.length < 10 ? "Conte um pouco mais: use pelo menos 10 caracteres." : "";
    },
  };
  const boxes = { nome: nome.closest(".dc-field"), servico: pick, text: texto.closest(".dc-field") };
  const controls = { nome: [nome], servico: radios, text: [texto] };
  const touched = new Set();

  const check = (key) => {
    const message = rules[key]();
    const box = boxes[key];
    const shown = touched.has(key);
    const invalid = shown && Boolean(message);
    box.classList.toggle("is-invalid", invalid);
    box.classList.toggle("is-valid", shown && !message);
    box.querySelector(".dc-field__error").textContent = invalid ? message : "";
    controls[key].forEach((control) => {
      if (invalid) control.setAttribute("aria-invalid", "true");
      else control.removeAttribute("aria-invalid");
    });
    return !message;
  };

  /* Mensagem organizada: o mesmo texto aparece na prévia e vai para o WhatsApp */
  const serviceName = (radio) => radio.dataset.message || radio.labels[0].textContent.trim();
  const parts = () => {
    const chosen = radios.find((radio) => radio.checked);
    const list = [
      "Olá, equipe Docarlo! Gostaria de solicitar um orçamento.",
      "",
      { label: "Nome", value: nome.value.trim(), empty: "seu nome" },
    ];
    if (empresa.value.trim()) list.push({ label: "Empresa", value: empresa.value.trim() });
    list.push(
      { label: "Serviço", value: chosen ? serviceName(chosen) : "", empty: "escolha um serviço" },
      "",
      { label: "Sobre o projeto", value: texto.value.trim(), empty: "descreva o projeto", block: true },
    );
    return list;
  };
  const messageText = () => parts().map((part) => {
    if (typeof part === "string") return part;
    return part.block ? `*${part.label}:*\n${part.value}` : `*${part.label}:* ${part.value}`;
  }).join("\n");

  const renderPreview = () => {
    if (!bubble) return;
    const nodes = [];
    parts().forEach((part, index) => {
      if (index) nodes.push(document.createTextNode("\n"));
      if (typeof part === "string") { nodes.push(document.createTextNode(part)); return; }
      const label = document.createElement("strong");
      label.textContent = part.label + ":";
      nodes.push(label, document.createTextNode(part.block ? "\n" : " "));
      if (part.value) nodes.push(document.createTextNode(part.value));
      else {
        const hint = document.createElement("span");
        hint.className = "is-empty";
        hint.textContent = part.empty;
        nodes.push(hint);
      }
    });
    bubble.replaceChildren(...nodes);
  };

  const renderCount = () => {
    if (!counter) return;
    const length = texto.value.length;
    counter.textContent = `${number.format(length)}/${number.format(MAX)}`;
    counter.classList.toggle("is-near", length >= MAX * 0.9);
  };

  const say = (kind, url) => {
    status.className = "dc-form__status is-" + kind;
    if (kind === "error") {
      status.textContent = "Revise os campos destacados para continuar.";
      return;
    }
    const strong = document.createElement("strong");
    strong.textContent = "Continue no WhatsApp. ";
    const link = document.createElement("a");
    link.href = url;
    link.target = "_blank";
    link.rel = "noopener";
    link.textContent = "Abrir o WhatsApp";
    status.replaceChildren(
      strong,
      document.createTextNode("A mensagem abre pronta por lá e só é enviada quando você tocar em enviar. Não abriu? "),
      link,
    );
  };

  /* Ao editar depois de continuar, o link antigo deixa de valer; e o aviso de
     erro some quando tudo estiver correto. */
  const settle = () => {
    const done = status.classList.contains("is-ready")
      || (status.classList.contains("is-error") && Object.keys(rules).every((key) => !rules[key]()));
    if (done) { status.className = "dc-form__status"; status.textContent = ""; }
  };

  /* Serviço vindo de uma página interna */
  const requested = new URLSearchParams(location.search).get("servico");
  const preset = radios.find((radio) => radio.value === requested);
  if (preset) {
    preset.checked = true;
    touched.add("servico");
    check("servico");
  }

  /* Validação em tempo real: o erro aparece quando a pessoa sai de um campo
     já preenchido (ou depois de tentar continuar) e some assim que é corrigido. */
  [["nome", nome], ["text", texto]].forEach(([key, field]) => {
    field.addEventListener("blur", () => {
      if (field.value.trim()) touched.add(key);
      check(key);
    });
    field.addEventListener("input", () => {
      if (touched.has(key)) check(key);
      if (field === texto) renderCount();
      renderPreview();
      settle();
    });
  });
  empresa.addEventListener("input", () => { renderPreview(); settle(); });
  radios.forEach((radio) => radio.addEventListener("change", () => {
    touched.add("servico");
    check("servico");
    renderPreview();
    settle();
  }));

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const keys = ["nome", "servico", "text"];
    keys.forEach((key) => touched.add(key));
    const results = keys.map((key) => [key, check(key)]);
    const firstInvalid = (results.find(([, ok]) => !ok) || [])[0];
    if (firstInvalid) {
      say("error");
      const target = firstInvalid === "servico" ? (radios.find((radio) => radio.checked) || radios[0]) : controls[firstInvalid][0];
      target.focus();
      return;
    }
    const url = `https://wa.me/${PHONE}?text=${encodeURIComponent(messageText())}`;
    say("ready", url);
    const link = document.createElement("a");
    link.href = url;
    link.target = "_blank";
    link.rel = "noopener";
    link.click();
  });

  if (preview) preview.hidden = false;
  renderCount();
  renderPreview();
})();
