/*!
 * OMILIA — Hero interativo "Every conversation becomes intelligence"
 * Soundwave procedural em Canvas 2D, sem dependências, sem vídeo.
 * Ciclo contínuo de 15 s: Escutar → Compreender → Resolver → Aprender → Inteligência contínua.
 *
 * Configuração central: edite DEFAULTS abaixo, defina window.OMH_CONFIG antes deste script
 * ou use atributos no <section>: data-omh-cycle, data-omh-speed, data-omh-amplitude, data-omh-intensity.
 */
(function () {
  'use strict';

  var DEFAULTS = {
    cycle: 15,            // duração do ciclo completo, em segundos
    speed: 1,             // multiplicador de velocidade (0.5 = metade, 2 = dobro)
    amplitude: 1,         // amplitude geral da onda
    intensity: 1,         // brilho / opacidade das linhas
    lines: { desktop: 26, tablet: 18, mobile: 12 },     // linhas finas da faixa
    particles: { desktop: 34, tablet: 20, mobile: 10 }, // partículas controladas
    dprMax: 1.75,         // limite da resolução interna em telas de alta densidade
    mouse: true,          // reação ao cursor
    scroll: true,         // reduz a amplitude ao rolar
    staticAt: 4.8         // instante (0–15) desenhado na versão estática (reduced motion)
  };

  var TAU = Math.PI * 2;
  function ss(a, b, x) { var t = (x - a) / (b - a); t = t < 0 ? 0 : t > 1 ? 1 : t; return t * t * (3 - 2 * t); }
  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
  function merge(a, b) {
    var o = {}, k;
    for (k in a) o[k] = a[k];
    if (b) for (k in b) o[k] = (b[k] && typeof b[k] === 'object' && !Array.isArray(b[k])) ? merge(a[k] || {}, b[k]) : b[k];
    return o;
  }
  function tr(s) { return (window.omiliaT || function (x) { return x; })(s); }

  // Fases do ciclo (u vai de 0 a 15). Todas voltam ao mesmo valor em 0 e 15: o loop não tem corte.
  function phases(u) {
    return {
      amp: 0.58 + 0.42 * (ss(2.4, 5, u) - ss(10.5, 13.6, u)),   // amplitude geral
      L: ss(0, 1.1, u) * (1 - ss(2.6, 3.5, u)),                  // Escutar: pulso que dá origem à onda
      xf: -0.12 + 1.24 * ss(0.3, 3.2, u),
      N: ss(3, 4.4, u) - ss(9, 10.6, u),                          // Compreender: pontos de conexão
      B: ss(5.8, 7.6, u) - ss(9, 11, u),                          // Resolver: ramificação em fluxos
      R: ss(9.2, 9.9, u) * (1 - ss(11.6, 12.6, u)),               // Aprender: nova pulsação
      xr: -0.12 + 1.24 * ss(9.4, 12.2, u),
      O: ss(9.6, 12, u) - ss(13, 14.9, u)                         // organização progressiva
    };
  }

  function Hero(root, cfg) {
    var stage = root.querySelector('.omh__stage');
    var cv = root.querySelector('.omh__canvas');
    var ctx = cv && cv.getContext && cv.getContext('2d');
    if (!stage || !ctx) return;
    var flows = [].slice.call(root.querySelectorAll('.omh__flow'));
    var steps = [].slice.call(root.querySelectorAll('.omh__steps li'));
    var btn = root.querySelector('.omh__toggle');
    var title = root.querySelector('.omh__title');
    var mq = window.matchMedia ? matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };

    var fq = 1, intro = 0, W = 1, H = 1, dpr = 1, mode = 'desktop', nLines = 0, parts = [], grad = null, x0 = 0, x1 = 1, step = 3;
    var flowW = [], flowH = [];
    var clock = DEFAULTS.cycle * 0.8, last = 0, raf = 0, visible = true, paused = false, reduce = mq.matches, live = false;
    var m = { x: 0, y: 0, tx: 0, ty: 0, h: 0, th: 0, s: 0.5, ts: 0.5 }, scrollK = 0;

    function env(s) { return Math.pow(Math.sin(Math.PI * clamp(s, 0, 1)), 1.15); }

    function resize() {
      var r = stage.getBoundingClientRect();
      W = Math.max(1, r.width); H = Math.max(1, r.height);
      mode = W < 560 ? 'mobile' : (window.innerWidth <= 1100 ? 'tablet' : 'desktop');
      dpr = Math.min(window.devicePixelRatio || 1, mode === 'mobile' ? 1.5 : cfg.dprMax);
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      nLines = cfg.lines[mode]; step = mode === 'desktop' ? 3 : 4;
      x0 = W * 0.015; x1 = W * 0.985;            // onda em toda a largura do banner
      fq = clamp((x1 - x0) / 820, 0.8, 1.9);      // mantém a densidade da onda em telas largas
      grad = ctx.createLinearGradient(x0, 0, x1, 0);
      grad.addColorStop(0, '#F23D7E'); grad.addColorStop(0.26, '#C766C9'); grad.addColorStop(0.5, '#FFFFFF');
      grad.addColorStop(0.74, '#C766C9'); grad.addColorStop(1, '#F23D7E');
      var np = cfg.particles[mode]; parts = [];
      for (var i = 0; i < np; i++) parts.push({ x: Math.random(), y: Math.random() - 0.5, v: 0.004 + Math.random() * 0.012, r: 0.6 + Math.random() * 1.3, a: 0.15 + Math.random() * 0.35, ph: Math.random() * TAU });
      flowW = flows.map(function (f) { return f.offsetWidth; });
      flowH = flows.map(function (f) { return f.offsetHeight; });
      if (!raf) frame(0);
    }

    function frame(dt) {
      var cyc = cfg.cycle, tc = ((clock % cyc) + cyc) % cyc;
      var u = reduce ? cfg.staticAt : tc / cyc * 15, tau = TAU * u / 15;
      var S = phases(u);
      var k = Math.min(1, dt * 4);
      m.x += (m.tx - m.x) * k; m.y += (m.ty - m.y) * k; m.h += (m.th - m.h) * k; m.s += (m.ts - m.s) * Math.min(1, dt * 6);
      var scr = cfg.scroll ? scrollK : 0;
      // abertura: uma linha reta se estende do centro e depois ganha amplitude
      var iL = reduce ? 1 : 1 - Math.pow(1 - ss(0, 1.3, intro), 3), iA = reduce ? 1 : ss(0.8, 2.9, intro);
      var A = cfg.amplitude * S.amp * (1 - 0.62 * scr) * iA;
      var mid = H * 0.5 + m.y * H * 0.03;
      var span = x1 - x0, ab = H * 0.3 * A, ar = H * 0.2 * A;
      var maxW = 0; flowW.forEach(function (w) { if (w > maxW) maxW = w; });
      var fe = clamp(1 - (maxW + 30) / span, 0.5, 0.86);
      var split = mode === 'mobile' ? 0.3 : (window.innerWidth > 900 ? 0.68 : 0.42);
      var xc = (x0 + x1) / 2, half = (x1 - x0) / 2 * iL, xa = xc - half, xz = xc + half;
      var sEnd = 1 - S.B * (1 - fe), sBold = 1 - S.B * (1 - split - 0.04);
      var fy = H * (mode === 'mobile' ? 0.2 : 0.19);

      // no desktop a onda nasce embaixo, à esquerda (abaixo do texto), e sobe até o centro à direita
      var wide = window.innerWidth > 900;
      function base(s) { return wide ? mid + H * 0.34 * (1 - ss(0.42, 0.72, s)) : mid; }
      function under(s) { return wide ? 0.45 + 0.55 * ss(0.4, 0.7, s) : 1; }
      function maskL(s) { return 1 - S.L * 0.72 * ss(S.xf - 0.05, S.xf + 0.07, s); }
      function mouseG(s) { var d = (s - m.s) / 0.11; return 1 + 0.5 * m.h * Math.exp(-d * d); }
      function E(s) { return env(s) * (0.62 + 0.38 * Math.sin(TAU * 1.3 * s + 0.8 + 0.6 * Math.sin(tau))); }
      function boldY(s) {
        var e = E(s) * maskL(s) * mouseG(s) * under(s) * (1 - S.B * ss(sBold - 0.1, sBold, s));
        var y = 0.6 * Math.sin(TAU * 15 * fq * s - 3 * tau) + 0.4 * Math.sin(TAU * 6.5 * fq * s + 2 * tau + 1.1);
        y += S.L * 0.3 * ss(S.xf - 0.25, S.xf, s) * (1 - ss(S.xf, S.xf + 0.05, s)) * Math.sin(TAU * 34 * fq * s - 9 * tau);
        return base(s) + ab * e * y;
      }
      function ribbon(s, z) {
        var e = (E(s) * 0.9 + 0.1 * env(s)) * maskL(s) * mouseG(s) * under(s);
        var base = TAU * 8 * fq * s + 2 * tau + 0.6;
        var twist = Math.PI * (0.85 + 0.35 * S.N) * (1 - 0.55 * S.O);
        var c1 = Math.sin(base) + 0.28 * S.N * Math.sin(TAU * 19 * fq * s - 4 * tau);
        var c2 = 0.8 * Math.sin(base + twist);
        return (c1 * (1 - z) + c2 * z) * e * ar * (0.82 + 0.36 * z);
      }
      function lineY(s, z) {
        var f = Math.min(3, Math.floor(z * 4)), zl = z * 4 - f;
        var yr = ribbon(s, z), w = S.B * ss(split, split + (fe - split) * 0.8, s);
        var yf = (f - 1.5) * fy + (zl - 0.5) * H * 0.035 + Math.sin(TAU * 5 * fq * s - 3 * tau + f * 1.7) * H * 0.016 + yr * 0.12;
        return base(s) + (z - 0.5) * m.y * 12 + yr * (1 - w) + yf * w;
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      ctx.globalCompositeOperation = 'source-over';
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';

      // partículas
      ctx.fillStyle = '#fff';
      for (var i = 0; i < parts.length; i++) {
        var p = parts[i];
        if (!reduce) p.x = (p.x + p.v * dt * cfg.speed) % 1;
        var py = base(p.x) + p.y * H * 0.5 + Math.sin(p.ph + clock * 0.6) * 6;
        ctx.globalAlpha = iA * p.a * (0.55 + 0.45 * Math.sin(p.ph + clock * 1.3)) * (0.3 + 0.7 * env(p.x)) * (1 - 0.5 * scr);
        ctx.beginPath(); ctx.arc(x0 + p.x * span, py, p.r, 0, TAU); ctx.fill();
      }

      // faixa de linhas finas (ribbon) → ramifica em 4 fluxos
      ctx.strokeStyle = grad;
      ctx.lineWidth = mode === 'mobile' ? 0.8 : 0.9;
      for (var l = 0; l < nLines; l++) {
        var z = nLines > 1 ? l / (nLines - 1) : 0.5;
        ctx.globalAlpha = cfg.intensity * (0.16 + 0.34 * (1 - Math.abs(z - 0.5) * 1.6)) * (1 - 0.2 * scr);
        var px = (z - 0.5) * m.x * 14, xe = Math.min(x0 + span * sEnd, xz), xs = Math.max(x0, xa);
        ctx.beginPath();
        for (var x = xs; x <= xe + 0.5; x += step) {
          var s = (x - x0) / span, y = lineY(s, z);
          if (x === xs) ctx.moveTo(x + px, y); else ctx.lineTo(x + px, y);
        }
        ctx.stroke();
      }

      // linha principal (assinatura da soundwave)
      var xb = Math.min(x0 + span * sBold, xz), xbs = Math.max(x0, xa);
      for (var pass = 0; pass < 2; pass++) {
        ctx.globalAlpha = pass ? Math.min(1, 0.95 * cfg.intensity) : 0.09 * cfg.intensity;
        ctx.lineWidth = pass ? (mode === 'mobile' ? 1.6 : 2.1) : 7;
        ctx.beginPath();
        for (var xx = xbs; xx <= xb + 0.5; xx += step) {
          var sb = (xx - x0) / span;
          if (xx === xbs) ctx.moveTo(xx, boldY(sb)); else ctx.lineTo(xx, boldY(sb));
        }
        ctx.stroke();
      }

      // Compreender: pontos de conexão
      if (S.N > 0.01 && iA > 0.99) {
        var nn = mode === 'mobile' ? 7 : 11, prev = null;
        for (var j = 1; j <= nn; j++) {
          var sj = j / (nn + 1);
          if (sj > sBold - 0.03) break;
          var nx = x0 + sj * span, ny = boldY(sj), ry = lineY(sj, 0.5);
          var a = S.N * (0.55 + 0.45 * Math.sin(tau * 3 - j * 0.9));
          ctx.globalAlpha = 0.22 * S.N; ctx.strokeStyle = '#fff'; ctx.lineWidth = 0.8;
          ctx.beginPath(); ctx.moveTo(nx, ny); ctx.lineTo(nx, ry);
          if (prev) { ctx.moveTo(prev[0], prev[1]); ctx.lineTo(nx, ny); }
          ctx.stroke(); prev = [nx, ny];
          ctx.globalAlpha = 0.35 * a; ctx.strokeStyle = '#F23D7E'; ctx.lineWidth = 1;
          ctx.beginPath(); ctx.arc(nx, ny, 6.5, 0, TAU); ctx.stroke();
          ctx.globalAlpha = a; ctx.fillStyle = '#fff';
          ctx.beginPath(); ctx.arc(nx, ny, 2.6, 0, TAU); ctx.fill();
          ctx.globalAlpha = 0.7 * S.N; ctx.beginPath(); ctx.arc(nx, ry, 1.7, 0, TAU); ctx.fill();
        }
        ctx.strokeStyle = grad;
      }

      // Resolver: pulsos de energia percorrendo os fluxos
      if (S.B > 0.02) {
        ctx.globalCompositeOperation = 'lighter';
        for (var f = 0; f < 4; f++) {
          for (var q = 0; q < 2; q++) {
            var qq = (u * 0.55 + f * 0.27 + q * 0.5) % 1, sq = split + (fe - split) * qq;
            var qx = x0 + sq * span, qy = lineY(sq, (f + 0.5) / 4);
            var g = ctx.createRadialGradient(qx, qy, 0, qx, qy, 12);
            g.addColorStop(0, 'rgba(85,255,198,.9)'); g.addColorStop(1, 'rgba(85,255,198,0)');
            ctx.globalAlpha = S.B * Math.sin(Math.PI * qq);
            ctx.fillStyle = g; ctx.fillRect(qx - 12, qy - 12, 24, 24);
          }
        }
        ctx.globalCompositeOperation = 'source-over';
      }

      // Escutar: pulso inicial
      if (S.L > 0.02) {
        var lx = x0 + span * clamp(S.xf, 0, 1), ly = boldY(clamp(S.xf, 0, 1)), lr = H * 0.13;
        var gl = ctx.createRadialGradient(lx, ly, 0, lx, ly, lr);
        gl.addColorStop(0, 'rgba(255,255,255,.75)'); gl.addColorStop(0.25, 'rgba(242,61,126,.45)'); gl.addColorStop(1, 'rgba(242,61,126,0)');
        ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = S.L * env(clamp(S.xf, 0, 1));
        ctx.fillStyle = gl; ctx.fillRect(lx - lr, ly - lr, lr * 2, lr * 2);
        ctx.globalCompositeOperation = 'source-over';
      }

      // Aprender: nova pulsação percorre toda a estrutura
      if (S.R > 0.02) {
        var rx = x0 + span * S.xr, bw = span * 0.09;
        var gr = ctx.createLinearGradient(rx - bw, 0, rx + bw, 0);
        gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.5, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.globalCompositeOperation = 'source-atop'; ctx.globalAlpha = 0.85 * S.R;
        ctx.fillStyle = gr; ctx.fillRect(rx - bw, 0, bw * 2, H);
        ctx.globalCompositeOperation = 'source-over';
      }
      ctx.globalAlpha = 1;

      // rótulos dos fluxos
      var o = ss(0.35, 1, S.B);
      for (var n = 0; n < flows.length; n++) {
        var el = flows[n];
        el.classList.toggle('is-on', o > 0.01);
        if (o > 0.01) {
          var lxp = x0 + span * fe + 14 - (1 - o) * 18, lyp = mid + (n - 1.5) * fy - (flowH[n] || 0) / 2;
          el.style.opacity = o.toFixed(3);
          el.style.transform = 'translate3d(' + lxp.toFixed(1) + 'px,' + lyp.toFixed(1) + 'px,0)';
        } else el.style.opacity = '0';
      }

      // etapas do ciclo
      var idx = Math.floor(u / 3);
      for (var si = 0; si < steps.length; si++) {
        var pr = idx === 4 ? 1 - (u - 12) / 3 : (si < idx ? 1 : si === idx ? (u - si * 3) / 3 : 0);
        steps[si].style.setProperty('--p', pr.toFixed(3));
        steps[si].classList.toggle('is-on', si === idx);
      }

      // parallax do palco (mouse + scroll)
      stage.style.transform = 'translate3d(' + (m.x * 10).toFixed(1) + 'px,' + (m.y * 8 + (window.innerWidth > 900 ? scr * H * 0.16 : 0)).toFixed(1) + 'px,0)';
    }

    function loop(now) {
      raf = 0;
      if (!visible || paused || reduce) return;
      var dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
      last = now; clock += dt * cfg.speed; intro += dt;
      frame(dt);
      if (!live) { live = true; root.classList.add('omh--live'); }
      raf = requestAnimationFrame(loop);
    }
    function play() { if (!raf && visible && !paused && !reduce && !document.hidden) { last = 0; raf = requestAnimationFrame(loop); } }
    function stop() { if (raf) { cancelAnimationFrame(raf); raf = 0; } }

    function applyReduce() {
      root.classList.toggle('omh--static', reduce);
      if (reduce) { stop(); frame(0); live = true; root.classList.add('omh--live'); } else play();
    }

    // ---- título: as letras ondulam como uma onda sonora quando a página rola ----
    var chars = [], tE = 0, tPh = 0, tRaf = 0, lastY = window.pageYOffset, splitting = false;
    function splitTitle() {
      if (!title || reduce || title.querySelector('.omh__c')) return;
      splitting = true;
      title.setAttribute('aria-label', (title.innerText || title.textContent).replace(/\s+/g, ' ').trim());
      var idx = 0;
      (function walk(node) {
        [].slice.call(node.childNodes).forEach(function (n) {
          if (n.nodeType === 3) {
            var frag = document.createDocumentFragment();
            n.nodeValue.split(/(\s+)/).forEach(function (part) {
              if (!part) return;
              if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(' ')); return; }
              var w = document.createElement('span'); w.className = 'omh__w'; w.setAttribute('aria-hidden', 'true');
              Array.from(part).forEach(function (c) {
                var ch = document.createElement('span'); ch.className = 'omh__c'; ch.textContent = c; idx++; w.appendChild(ch);
              });
              frag.appendChild(w);
            });
            node.replaceChild(frag, n);
          } else if (n.nodeType === 1 && n.tagName !== 'BR') walk(n);
        });
      })(title);
      chars = [].slice.call(title.querySelectorAll('.omh__c'));
      splitting = false;
    }
    function tTick() {
      tRaf = 0;
      tE *= 0.91; tPh += 0.22 * tE;
      var amp = tE * (window.innerWidth <= 600 ? 8 : 13), on = tE > 0.003;
      for (var i = 0; i < chars.length; i++) {
        var y = Math.sin(i * 0.55 - tPh) * amp * (0.55 + 0.45 * Math.sin(i * 0.19 + tPh * 0.5));
        chars[i].style.transform = on ? 'translate3d(0,' + y.toFixed(2) + 'px,0)' : '';
      }
      if (on) tRaf = requestAnimationFrame(tTick);
    }
    function onScrollTitle() {
      var y = window.pageYOffset, dy = y - lastY; lastY = y;
      if (!chars.length || reduce || scrollK >= 1) return;
      tE = Math.min(1, tE + Math.abs(dy) * 0.012); tPh += dy * 0.04;
      if (!tRaf) tRaf = requestAnimationFrame(tTick);
    }
    if (title && 'MutationObserver' in window) {
      // se o texto mudar (troca de idioma), divide de novo em letras
      var mo = new MutationObserver(function () { if (!splitting) splitTitle(); chars = [].slice.call(title.querySelectorAll('.omh__c')); });
      mo.observe(title, { childList: true });
    }
    splitTitle();
    window.addEventListener('scroll', onScrollTitle, { passive: true });

    if (cfg.mouse) {
      root.addEventListener('pointermove', function (e) {
        if (e.pointerType === 'touch') return;
        var r = stage.getBoundingClientRect();
        m.tx = clamp((e.clientX - (r.left + r.width / 2)) / (r.width / 2), -1, 1);
        m.ty = clamp((e.clientY - (r.top + r.height / 2)) / (r.height / 2), -1, 1);
        m.ts = (e.clientX - r.left - x0) / (x1 - x0);
        m.th = (m.ts > -0.05 && m.ts < 1.05) ? 1 : 0;
      }, { passive: true });
      root.addEventListener('pointerleave', function () { m.tx = 0; m.ty = 0; m.th = 0; });
    }
    function onScroll() {
      var r = root.getBoundingClientRect();
      scrollK = clamp(-r.top / Math.max(1, r.height), 0, 1);
    }
    window.addEventListener('scroll', onScroll, { passive: true }); onScroll();

    if (btn) btn.addEventListener('click', function () {
      paused = !paused;
      root.classList.toggle('omh--paused', paused);
      btn.setAttribute('aria-pressed', String(paused));
      btn.setAttribute('aria-label', tr(paused ? 'Retomar animação' : 'Pausar animação'));
      if (paused) stop(); else play();
    });

    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (es) { visible = es[0].isIntersecting; if (visible) play(); else stop(); }, { rootMargin: '80px' });
      io.observe(root);
    }
    document.addEventListener('visibilitychange', function () { if (document.hidden) stop(); else play(); });
    if (mq.addEventListener) mq.addEventListener('change', function (e) { reduce = e.matches; applyReduce(); });

    if ('ResizeObserver' in window) { var ro = new ResizeObserver(function () { resize(); }); ro.observe(stage); }
    else window.addEventListener('resize', resize);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(resize);

    resize();
    applyReduce();
  }

  function init(scope) {
    var base = merge(DEFAULTS, window.OMH_CONFIG || null);
    [].forEach.call((scope || document).querySelectorAll('[data-omh]:not([data-omh-ready])'), function (root) {
      var d = root.dataset, c = merge(base, null);
      ['cycle', 'speed', 'amplitude', 'intensity'].forEach(function (k) {
        var v = d['omh' + k.charAt(0).toUpperCase() + k.slice(1)];
        if (v !== undefined && v !== '' && !isNaN(+v)) c[k] = +v;
      });
      root.setAttribute('data-omh-ready', '');
      Hero(root, c);
    });
  }

  window.OmiliaHero = { init: init, defaults: DEFAULTS };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { init(); });
  else init();
})();
