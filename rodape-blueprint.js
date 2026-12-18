/* Rodapé blueprint — animação em loop de 30 s */
(function () {
        "use strict";

        /* Tempos do ciclo (ms, em velocidade 1×) */
        var TRACE = 8000;   /* traçado do emblema e das letras, um por um */
        var FILL  = 1600;   /* preenchimento descendo */
        var HOLD  = 19800;   /* ciclo completo = 30 s (traço + preenchimento + pausa + saída) */   /* nome sólido parado */
        var FADE  = 600;    /* esmaece pra recomeçar */
        var TOTAL = TRACE + FILL + HOLD + FADE;

        var strokePaths = Array.prototype.slice.call(
          document.querySelectorAll("#strokeGroup path"));
        var fillRect  = document.getElementById("fillRect");
        var frontLine = document.getElementById("frontLine");
        var strokeGroup = document.getElementById("strokeGroup");
        var wordGroup = document.getElementById("wordGroup");
        var marks = document.getElementById("marks");
        var gridRect = document.getElementById("gridRect");
        var pen = document.getElementById("pen");
        var penHalo = document.getElementById("penHalo");
        var phaseLabel = document.getElementById("phaseLabel");
        var phaseBar = document.getElementById("phaseBar");
        var params = document.getElementById("params");

        /* Comprimento de cada letra: o traço anda em velocidade constante,
           então letras mais longas levam proporcionalmente mais tempo. */
        var svgEl = document.getElementById("wordSvg");
        var dashScale = 1;
        function measureScale() {
          dashScale = svgEl.getBoundingClientRect().width / 1470 || 1;
          strokePaths.forEach(function (p, i) {
            p.style.strokeDasharray = eff[i] * dashScale;
          });
        }
        var lengths = strokePaths.map(function (p) { return p.getTotalLength(); });
        /* símbolo e letras vivem em grupos transformados: data-tx/data-ty e
           data-sx/data-sy dizem o deslocamento e a escala de cada path no
           palco do SVG (o símbolo usa escala não uniforme, como no arquivo) */
        var sxs = strokePaths.map(function (p) {
          return parseFloat(p.getAttribute("data-sx")) || 1; });
        var sys = strokePaths.map(function (p) {
          return parseFloat(p.getAttribute("data-sy")) || 1; });
        var scales = sxs.map(function (sx, i) { return (sx + sys[i]) / 2; });
        var txs = strokePaths.map(function (p) {
          return parseFloat(p.getAttribute("data-tx")) || 0; });
        var tys = strokePaths.map(function (p) {
          return parseFloat(p.getAttribute("data-ty")) || 0; });
        var eff = lengths.map(function (len, i) { return len * scales[i]; });
        var totalLen = eff.reduce(function (a, b) { return a + b; }, 0);
        var starts = [], acc = 0;
        eff.forEach(function (len, i) {
          starts.push(acc);
          acc += (len / totalLen) * TRACE;
        });

        var t = 0;              /* posição no ciclo */
        var speed = 1;
        var playing = true;
        var marksOn = true;
        var lastPhase = "";

        function clamp01(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
        function easeInOut(v) { return v < .5 ? 2*v*v : 1 - Math.pow(-2*v + 2, 2) / 2; }
        function fmt(v) { return v.toFixed(1).replace(".", ","); }

        function render() {
          var phase, i, p, local;

          if (t < TRACE) {
            phase = "Traçando";
            /* letras */
            for (i = 0; i < strokePaths.length; i++) {
              var dur = (eff[i] / totalLen) * TRACE;
              p = clamp01((t - starts[i]) / dur);
              strokePaths[i].style.strokeDashoffset = eff[i] * dashScale * (1 - p);
            }
            strokeGroup.setAttribute("opacity", 1);
            /* ponta da caneta */
            var drawn = (t / TRACE) * totalLen, li = 0;
            while (li < eff.length - 1 &&
                   drawn > (starts[li] / TRACE) * totalLen + eff[li]) li++;
            local = (drawn - (starts[li] / TRACE) * totalLen) / scales[li];
            var pt = strokePaths[li].getPointAtLength(
              Math.max(0, Math.min(lengths[li], local)));
            var px = txs[li] + pt.x * sxs[li];
            var py = tys[li] + pt.y * sys[li];
            pen.setAttribute("cx", px); pen.setAttribute("cy", py);
            penHalo.setAttribute("cx", px); penHalo.setAttribute("cy", py);
            pen.setAttribute("opacity", 0.95);
            penHalo.setAttribute("opacity", 0.18);
            /* preenchimento ainda escondido */
            fillRect.setAttribute("height", 0);
            frontLine.setAttribute("opacity", 0);
            wordGroup.setAttribute("opacity", 1);
            /* marcações e grade entram de leve */
            var mo = clamp01(t / 900);
            marks.setAttribute("opacity", marksOn ? mo * 0.85 : 0);
            gridRect.setAttribute("opacity", marksOn ? mo * 0.07 : 0);

          } else if (t < TRACE + FILL) {
            phase = "Preenchendo";
            p = easeInOut((t - TRACE) / FILL);
            for (i = 0; i < strokePaths.length; i++)
              strokePaths[i].style.strokeDashoffset = 0;
            strokeGroup.setAttribute("opacity", 1);
            pen.setAttribute("opacity", 0);
            penHalo.setAttribute("opacity", 0);
            var h = p * 218;
            fillRect.setAttribute("height", h);
            frontLine.setAttribute("y1", 4 + h);
            frontLine.setAttribute("y2", 4 + h);
            frontLine.setAttribute("opacity", p > 0 && p < 1 ? 0.45 : 0);
            wordGroup.setAttribute("opacity", 1);
            marks.setAttribute("opacity", marksOn ? 0.85 : 0);
            gridRect.setAttribute("opacity", marksOn ? 0.07 * (1 - p) : 0);

          } else if (t < TRACE + FILL + HOLD) {
            phase = "Sólido";
            p = clamp01((t - TRACE - FILL) / 750);
            fillRect.setAttribute("height", 218);
            frontLine.setAttribute("opacity", 0);
            /* contorno e marcações saem, fica só o nome sólido */
            strokeGroup.setAttribute("opacity", 1 - p);
            marks.setAttribute("opacity", marksOn ? 0.85 * (1 - p) : 0);
            gridRect.setAttribute("opacity", 0);
            wordGroup.setAttribute("opacity", 1);

          } else {
            phase = "Recomeçando";
            p = clamp01((t - TRACE - FILL - HOLD) / FADE);
            wordGroup.setAttribute("opacity", 1 - p);
            marks.setAttribute("opacity", 0);
            gridRect.setAttribute("opacity", 0);
          }

          if (phase !== lastPhase) {
            if (phaseLabel) phaseLabel.textContent = phase;
            lastPhase = phase;
          }
          if (phaseBar) phaseBar.style.width = ((t / TOTAL) * 100).toFixed(1) + "%";
        }

        var last = null;
        function frame(now) {
          if (last === null) last = now;
          var dt = now - last;
          last = now;
          if (playing) {
            t += dt * speed;
            if (t >= TOTAL) t -= TOTAL;
            render();
          }
          requestAnimationFrame(frame);
        }

        /* ---------- controles ---------- */
        var btnPlay = document.getElementById("btnPlay");
        var playLabel = document.getElementById("playLabel");
        var icoPlay = document.getElementById("icoPlay");
        var icoPause = document.getElementById("icoPause");

        function setPlaying(v) {
          playing = v;
          if (playLabel) playLabel.textContent = v ? "Pausar" : "Continuar";
          if (btnPlay) btnPlay.setAttribute("aria-label", v ? "Pausar animação" : "Continuar animação");
          if (icoPlay) icoPlay.style.display = v ? "none" : "";
          if (icoPause) icoPause.style.display = v ? "" : "none";
        }
        if (btnPlay) btnPlay.addEventListener("click", function () { setPlaying(!playing); });

        var btnRestart = document.getElementById("btnRestart");
        if (btnRestart) btnRestart.addEventListener("click", function () {
          t = 0;
          setPlaying(true);
          render();
        });

        var speedInput = document.getElementById("speed");
        var speedOut = document.getElementById("speedOut");
        function updateParams() {
          if (params) params.innerHTML =
            "Traço <b>" + fmt(TRACE / 1000 / speed) + "s</b> · " +
            "Preenchimento <b>" + fmt(FILL / 1000 / speed) + "s</b> · " +
            "Pausa <b>" + fmt(HOLD / 1000 / speed) + "s</b> · " +
            "Saída <b>" + fmt(FADE / 1000 / speed) + "s</b> · " +
            "Ciclo <b>" + fmt(TOTAL / 1000 / speed) + "s</b>";
        }
        if (speedInput) speedInput.addEventListener("input", function () {
          speed = parseFloat(speedInput.value);
          speedOut.textContent = fmt(speed) + "×";
          updateParams();
        });

        var btnMarks = document.getElementById("btnMarks");
        if (btnMarks) btnMarks.addEventListener("click", function () {
          marksOn = !marksOn;
          btnMarks.setAttribute("aria-pressed", String(marksOn));
          render();
        });

        /* movimento reduzido: começa parado no nome sólido */
        if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
          t = TRACE + FILL + 800;
          setPlaying(false);
        }

        measureScale();
        window.addEventListener("resize", function () { measureScale(); render(); });
        updateParams();
        render();
        requestAnimationFrame(frame);
      })();

/* Status de atendimento no rodapé: segunda a sexta, das 8h às 18h (horário de Brasília).
   Para mudar o horário, altere HORARIO abaixo e os textos "8h às 18h" no index.html. */
(() => {
  const status = document.querySelector("#rodape-blueprint .status");
  const texto = status && status.querySelector(".status-text");
  if (!texto) return;
  const HORARIO = { dias: [1, 2, 3, 4, 5], abre: 8, fecha: 18 };
  const DIAS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const relogio = new Intl.DateTimeFormat("en-US", { timeZone: "America/Sao_Paulo", weekday: "short", hour: "numeric", minute: "numeric", hourCycle: "h23" });
  function atualizar() {
    const partes = Object.fromEntries(relogio.formatToParts(new Date()).map(p => [p.type, p.value]));
    const hora = Number(partes.hour) + Number(partes.minute) / 60;
    const aberto = HORARIO.dias.includes(DIAS.indexOf(partes.weekday)) && hora >= HORARIO.abre && hora < HORARIO.fecha;
    status.classList.toggle("is-open", aberto);
    texto.textContent = aberto
      ? "Atendimento aberto agora · segunda a sexta, das 8h às 18h"
      : "Fora do horário · respondemos no próximo dia útil";
  }
  atualizar();
  setInterval(atualizar, 60000);
})();
