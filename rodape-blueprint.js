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

        /* Só escreve no desenho quando o valor muda (arredondado em 0,01).
           Na pausa do nome sólido, 2/3 do ciclo, nada é reescrito, e o
           navegador não refaz estilo nem layout a cada quadro. */
        function r2(v) { return Math.round(v * 100) / 100; }
        function attr(el, name, value) {
          var v = String(typeof value === "number" ? r2(value) : value);
          var cache = el.__bp || (el.__bp = {});
          if (cache[name] === v) return;
          cache[name] = v;
          el.setAttribute(name, v);
        }
        function dashOffset(i, value) {
          var v = r2(value), path = strokePaths[i];
          if (path.__dash === v) return;
          path.__dash = v;
          path.style.strokeDashoffset = v;
        }

        function render() {
          var phase, i, p, local;

          if (t < TRACE) {
            phase = "Traçando";
            /* ponta da caneta: lida antes de qualquer escrita, para o
               navegador não recalcular o estilo no meio do quadro */
            var drawn = (t / TRACE) * totalLen, li = 0;
            while (li < eff.length - 1 &&
                   drawn > (starts[li] / TRACE) * totalLen + eff[li]) li++;
            local = (drawn - (starts[li] / TRACE) * totalLen) / scales[li];
            var pt = strokePaths[li].getPointAtLength(
              Math.max(0, Math.min(lengths[li], local)));
            var px = txs[li] + pt.x * sxs[li];
            var py = tys[li] + pt.y * sys[li];
            /* letras */
            for (i = 0; i < strokePaths.length; i++) {
              var dur = (eff[i] / totalLen) * TRACE;
              p = clamp01((t - starts[i]) / dur);
              dashOffset(i, eff[i] * dashScale * (1 - p));
            }
            attr(strokeGroup, "opacity", 1);
            attr(pen, "cx", px); attr(pen, "cy", py);
            attr(penHalo, "cx", px); attr(penHalo, "cy", py);
            attr(pen, "opacity", 0.95);
            attr(penHalo, "opacity", 0.18);
            /* preenchimento ainda escondido */
            attr(fillRect, "height", 0);
            attr(frontLine, "opacity", 0);
            attr(wordGroup, "opacity", 1);
            /* marcações e grade entram de leve */
            var mo = clamp01(t / 900);
            attr(marks, "opacity", marksOn ? mo * 0.85 : 0);
            attr(gridRect, "opacity", marksOn ? mo * 0.07 : 0);

          } else if (t < TRACE + FILL) {
            phase = "Preenchendo";
            p = easeInOut((t - TRACE) / FILL);
            for (i = 0; i < strokePaths.length; i++) dashOffset(i, 0);
            attr(strokeGroup, "opacity", 1);
            attr(pen, "opacity", 0);
            attr(penHalo, "opacity", 0);
            var h = p * 218;
            attr(fillRect, "height", h);
            attr(frontLine, "y1", 4 + h);
            attr(frontLine, "y2", 4 + h);
            attr(frontLine, "opacity", p > 0 && p < 1 ? 0.45 : 0);
            attr(wordGroup, "opacity", 1);
            attr(marks, "opacity", marksOn ? 0.85 : 0);
            attr(gridRect, "opacity", marksOn ? 0.07 * (1 - p) : 0);

          } else if (t < TRACE + FILL + HOLD) {
            phase = "Sólido";
            p = clamp01((t - TRACE - FILL) / 750);
            attr(fillRect, "height", 218);
            attr(frontLine, "opacity", 0);
            /* contorno e marcações saem, fica só o nome sólido */
            attr(strokeGroup, "opacity", 1 - p);
            attr(marks, "opacity", marksOn ? 0.85 * (1 - p) : 0);
            attr(gridRect, "opacity", 0);
            attr(wordGroup, "opacity", 1);

          } else {
            phase = "Recomeçando";
            p = clamp01((t - TRACE - FILL - HOLD) / FADE);
            attr(wordGroup, "opacity", 1 - p);
            attr(marks, "opacity", 0);
            attr(gridRect, "opacity", 0);
          }

          if (phase !== lastPhase) {
            if (phaseLabel) phaseLabel.textContent = phase;
            lastPhase = phase;
          }
          if (phaseBar) phaseBar.style.width = ((t / TOTAL) * 100).toFixed(1) + "%";
        }

        /* O desenho só é animado quando o rodapé está na tela (ou perto dela):
           fora dela o ciclo pausa e não consome processamento. */
        var last = null;
        var onScreen = true;
        var rafId = null;
        var sleepTimer = null;
        var STILL_FROM = TRACE + FILL + 800;   /* contorno já saiu: nada muda */
        var STILL_TO = TRACE + FILL + HOLD - 100;
        function frame(now) {
          rafId = null;
          if (last === null) last = now;
          var dt = Math.min(now - last, 100);
          last = now;
          if (playing) {
            t += dt * speed;
            if (t >= TOTAL) t -= TOTAL;
            render();
          }
          /* pausado ou fora da tela: nenhum quadro é pedido */
          if (!onScreen || !playing) return;
          if (t > STILL_FROM && t < STILL_TO) {
            /* nome sólido parado: o laço dorme até a saída
               em vez de pedir 60 quadros por segundo sem mudar nada */
            sleepTimer = setTimeout(wake, (STILL_TO - t) / speed);
          } else {
            rafId = requestAnimationFrame(frame);
          }
        }
        function wake() {
          sleepTimer = null;
          if (onScreen && playing) { t = STILL_TO; start(); }
        }
        function cancelSleep() {
          if (sleepTimer !== null) { clearTimeout(sleepTimer); sleepTimer = null; }
        }
        function start() {
          if (rafId === null && sleepTimer === null && onScreen && playing) {
            last = null; rafId = requestAnimationFrame(frame);
          }
        }
        var footerEl = document.getElementById("rodape-blueprint");
        if (footerEl && "IntersectionObserver" in window) {
          new IntersectionObserver(function (entries) {
            onScreen = entries[entries.length - 1].isIntersecting;
            if (onScreen) start();
          }, { rootMargin: "200px 0px" }).observe(footerEl);
        }

        /* ---------- controles ---------- */
        var btnPlay = document.getElementById("btnPlay");
        var playLabel = document.getElementById("playLabel");
        var icoPlay = document.getElementById("icoPlay");
        var icoPause = document.getElementById("icoPause");

        function setPlaying(v) {
          playing = v;
          if (playLabel) playLabel.textContent = v ? "Pausar" : "Continuar";
          if (btnPlay) btnPlay.setAttribute("aria-label", v ? "Pausar animação do rodapé" : "Continuar animação do rodapé");
          if (icoPlay) icoPlay.style.display = v ? "none" : "";
          if (icoPause) icoPause.style.display = v ? "" : "none";
          if (v) start();
        }
        if (btnPlay) {
          btnPlay.hidden = false;
          btnPlay.addEventListener("click", function () {
            /* continuar com o nome parado: vai direto para a saída,
               em vez de esperar até 20 s sem nada acontecer na tela */
            if (!playing && t > STILL_FROM - 1 && t < STILL_TO) { cancelSleep(); t = STILL_TO; }
            setPlaying(!playing);
          });
        }

        var btnRestart = document.getElementById("btnRestart");
        if (btnRestart) btnRestart.addEventListener("click", function () {
          t = 0;
          cancelSleep();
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
        } else {
          setPlaying(true);
        }

        measureScale();
        window.addEventListener("resize", function () { measureScale(); render(); });
        updateParams();
        render();
        start();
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
