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
    staticAt: 4.8,        // instante (0–15) desenhado na versão estática (reduced motion)
    glass: { desktop: 0, tablet: 0, mobile: 0 },        // Os de vidro líquido (desligados; ex.: 5/4/3 para ligar)
    glassSize: [150, 320],  // altura mínima e máxima de cada O, em px (desktop)
    glassSpeed: 1,          // deriva lenta quando a página está parada
    glassScroll: 1,         // força dos efeitos dos Os ao rolar a página
    story: true             // narrativa guiada pela rolagem (Escutar → Compreender → Resolver → Aprender)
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

  // Fases da narrativa, a partir do progresso da rolagem p (0 a 1) e do tempo t (para o movimento orgânico)
  // 0–0.2 Escutar · 0.2–0.4 Compreender · 0.4–0.6 Resolver · 0.6–0.8 Aprender · 0.8–1 mensagem principal
  function storyPhases(p, t) {
    return {
      amp: 0.6 + 0.4 * ss(0.2, 0.36, p),
      line: 0.03 + 0.97 * ss(0.05, 0.32, p),                    // de linha reta a gráfico
      L: 1 - ss(0.16, 0.26, p), xf: ((t * 0.3) % 1.4) - 0.2,     // escuta: pulsos percorrendo a linha
      N: ss(0.21, 0.32, p) - ss(0.44, 0.52, p),
      B: ss(0.42, 0.53, p) - ss(0.84, 0.9, p),
      G: ss(0.44, 0.53, p) - ss(0.84, 0.9, p),                  // Resolver e Aprender: agentes em palcos de vidro líquido
      R: ss(0.6, 0.63, p) * (1 - ss(0.7, 0.74, p)), xr: -0.12 + 1.24 * ss(0.61, 0.72, p),
      O: ss(0.64, 0.78, p)
    };
  }

  function Hero(root, cfg) {
    var story = cfg.story && root.classList.contains('omh--story');
    if (!story) root.classList.remove('omh--story');
    var pin = root.querySelector('.omh__pin') || root;
    var chapters = [].slice.call(root.querySelectorAll('.omh__ch'));
    var sp = 0, spT = 0, chIdx = -1;
    var stage = root.querySelector('.omh__stage');
    var cv = root.querySelector('.omh__canvas');
    var ctx = cv && cv.getContext && cv.getContext('2d');
    if (!stage || !ctx) return;
    var flows = [].slice.call(root.querySelectorAll('.omh__flow'));
    var users = [].slice.call(root.querySelectorAll('.omh__user')).map(function (el) { return { el: el, a: 0, w: 0, hid: false, side: el.getAttribute('data-side') }; });
    var fcount = 0, lastCh = -1;
    var steps = [].slice.call(root.querySelectorAll('.omh__steps li'));
    var btn = root.querySelector('.omh__toggle');
    var titles = [].slice.call(root.querySelectorAll('.omh__ttl'));
    var mq = window.matchMedia ? matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };

    var fq = 1, intro = 0, W = 1, H = 1, dpr = 1, mode = 'desktop', nLines = 0, parts = [], grad = null, x0 = 0, x1 = 1, step = 3;
    var flowW = [], flowH = [];
    var clock = DEFAULTS.cycle * 0.8, last = 0, raf = 0, visible = true, paused = false, reduce = mq.matches, live = false;
    var m = { x: 0, y: 0, tx: 0, ty: 0, h: 0, th: 0, s: 0.5, ts: 0.5 }, scrollK = 0, bumps = [], kicks = [];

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
      users.forEach(function (U) { U.hid = getComputedStyle(U.el).display === 'none'; U.w = U.el.offsetWidth; });
      if (!raf) frame(0);
    }

    function frame(dt) {
      var cyc = cfg.cycle, tc = ((clock % cyc) + cyc) % cyc;
      var u = reduce ? cfg.staticAt : tc / cyc * 15, tau = TAU * u / 15;
      if (story) { sp = reduce ? spT : sp + (spT - sp) * Math.min(1, dt * 1.5 || 1); tau = TAU * tc / cyc; }
      var S = story ? storyPhases(sp, clock) : phases(u);
      var curCh = story ? Math.min(4, Math.floor(sp / 0.2 + 1e-6)) : Math.min(4, Math.floor(u / 3));
      if (curCh !== lastCh) { lastCh = curCh; root.setAttribute('data-ch', String(curCh)); fcount = 0; }
      glassStep(dt);
      bumps = glassBumps();
      var k = Math.min(1, dt * 4);
      m.x += (m.tx - m.x) * k; m.y += (m.ty - m.y) * k; m.h += (m.th - m.h) * k; m.s += (m.ts - m.s) * Math.min(1, dt * 6);
      var scr = cfg.scroll ? scrollK : 0;
      // abertura: uma linha reta se estende do centro e depois ganha amplitude
      var iL = reduce ? 1 : 1 - Math.pow(1 - ss(0, 1.3, intro), 3), iA = reduce ? 1 : ss(0.8, 2.9, intro);
      var A = cfg.amplitude * S.amp * (1 - 0.62 * scr) * iA * (S.line === undefined ? 1 : S.line);
      var mid = H * 0.5 + m.y * H * 0.03;
      var span = x1 - x0, ab = H * 0.3 * A, ar = H * 0.2 * A;
      var big = story && S.G > 0.35;
      if (big !== root.classList.contains('omh--agents')) root.classList.toggle('omh--agents', big);
      if (S.B > 0.01) { flowW = flows.map(function (f) { return f.offsetWidth; }); flowH = flows.map(function (f) { return f.offsetHeight; }); }
      var maxW = 0; flowW.forEach(function (w) { if (w > maxW) maxW = w; });
      var fe = clamp(1 - (maxW + 30) / span, mode === 'mobile' ? 0.3 : 0.5, 0.86);
      var split = mode === 'mobile' ? 0.3 : (window.innerWidth > 900 ? 0.6 : 0.42);
      var xc = (x0 + x1) / 2, half = (x1 - x0) / 2 * iL, xa = xc - half, xz = xc + half;
      var sEnd = 1 - S.B * (1 - fe), sBold = 1 - S.B * (1 - split - 0.04);
      var fy = H * (mode === 'mobile' ? 0.2 : (story && S.G > 0.01 ? 0.2 : 0.19));

      // onda reta, centralizada; um pouco mais suave atrás dos textos
      var wide = window.innerWidth > 900;
      function base(s) { return mid; }
      function under(s) { return wide ? 0.6 + 0.4 * ss(0.3, 0.6, s) : 1; }
      function maskL(s) { return 1 - S.L * 0.72 * ss(S.xf - 0.05, S.xf + 0.07, s); }
      function mouseG(s) {
        var d = (s - m.s) / 0.11, g = 1 + 0.5 * m.h * Math.exp(-d * d);
        for (var b = 0; b < bumps.length; b++) { var db = (s - bumps[b][0]) / bumps[b][2]; g += bumps[b][1] * Math.exp(-db * db); }
        return g;
      }
      function E(s) { return env(s) * (0.62 + 0.38 * Math.sin(TAU * 1.3 * s + 0.8 + 0.6 * Math.sin(tau))); }
      function boldY(s) {
        var e = E(s) * maskL(s) * mouseG(s) * under(s) * (1 - S.B * ss(sBold - 0.1, sBold, s));
        var y = 0.6 * Math.sin(TAU * 15 * fq * s - 3 * tau) + 0.4 * Math.sin(TAU * 6.5 * fq * s + 2 * tau + 1.1);
        y += S.L * 0.3 * ss(S.xf - 0.25, S.xf, s) * (1 - ss(S.xf, S.xf + 0.05, s)) * Math.sin(TAU * 34 * fq * s - 9 * tau);
        var lv = S.line === undefined ? 0 : S.L * H * 0.07 * env(s) * ss(S.xf - 0.16, S.xf, s) * (1 - ss(S.xf, S.xf + 0.025, s)) * Math.sin(TAU * 30 * fq * s - 10 * tau);
        return base(s) + ab * e * y + lv;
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

      // deslocamento do palco dentro do banner (rótulos e usuários ficam numa camada acima dos Os)
      var prc = pin.getBoundingClientRect(), src = stage.getBoundingClientRect(), hx = src.left - prc.left, hy = src.top - prc.top;
      // usuários conectados ao gráfico de som
      var wideU = window.innerWidth > 900;
      var UX = wideU ? [0.44, 0.54, 0.64, 0.74] : (mode === 'mobile' ? [0.075, 0.24, 0.53, 0.9] : [0.14, 0.38, 0.62, 0.86]);
      var UY = wideU ? [-0.38, 0.36, -0.4, 0.37] : [-0.34, 0.33, -0.34, 0.33];
      if ((fcount++ % 30) === 0) users.forEach(function (U) { U.w = U.el.offsetWidth; });
      var avR = mode === 'mobile' ? 17 : 23;
      for (var ui = 0; ui < users.length; ui++) {
        var U = users[ui];
        if (U.hid) continue;
        var on = story ? (sp >= ui * 0.025 && sp < 0.72) : (u >= 0.4 + ui * 0.5 && u < 12);
        if ((mode === 'mobile' && curCh === 2) || (story && S.G > 0.3)) on = false;
        U.a = dt > 0 ? U.a + ((on ? 1 : 0) - U.a) * Math.min(1, dt * 1.8) : (on ? 1 : 0);
        U.el.classList.toggle('is-on', on);
        if (U.a < 0.01) continue;
        var ux = W * UX[ui], uy = mid + H * UY[ui] + Math.sin(clock * 0.9 + ui * 1.7) * 5;
        var lft = U.side === 'r' ? ux - (U.w - avR) : ux - avR;
        U.el.style.transform = 'translate3d(' + (lft + hx).toFixed(1) + 'px,' + (uy - avR + hy).toFixed(1) + 'px,0)';
        var su = clamp((ux - x0) / span, 0.02, 0.98), wy;
        if (su > sBold - 0.02 && S.B > 0.02) wy = lineY(su, uy < mid ? 0.12 : 0.88); else wy = boldY(su);
        var wx = x0 + su * span, ey = uy + (uy < wy ? avR : -avR);
        var bx1 = wx, by1 = wy + (ey - wy) * 0.5, bx2 = ux, by2 = ey - (ey - wy) * 0.35;
        var endC = curCh === 2 ? '85,255,198' : curCh === 3 ? '242,61,126' : '255,255,255';
        var gU = ctx.createLinearGradient(wx, wy, ux, ey);
        gU.addColorStop(0, 'rgba(255,255,255,.85)'); gU.addColorStop(1, 'rgba(' + endC + ',.75)');
        ctx.globalAlpha = 0.6 * U.a; ctx.strokeStyle = gU; ctx.lineWidth = 1.1; ctx.setLineDash([3, 5]);
        ctx.lineDashOffset = -clock * 18 * (curCh <= 1 ? -1 : 1);
        ctx.beginPath(); ctx.moveTo(wx, wy); ctx.bezierCurveTo(bx1, by1, bx2, by2, ux, ey); ctx.stroke(); ctx.setLineDash([]);
        ctx.globalAlpha = U.a; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(wx, wy, 2.8, 0, TAU); ctx.fill();
        ctx.globalAlpha = 0.4 * U.a; ctx.strokeStyle = 'rgba(' + endC + ',1)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(wx, wy, 7, 0, TAU); ctx.stroke();
        // pulsos de dados: da pessoa para a onda (escutar/compreender) e da onda para a pessoa (resolver/aprender)
        ctx.globalCompositeOperation = 'lighter';
        for (var kq2 = 0; kq2 < 2; kq2++) {
          var tq = (clock * 0.5 + ui * 0.23 + kq2 * 0.5) % 1, tt = curCh <= 1 ? 1 - tq : tq, it = 1 - tt;
          var qx2 = it * it * it * wx + 3 * it * it * tt * bx1 + 3 * it * tt * tt * bx2 + tt * tt * tt * ux;
          var qy2 = it * it * it * wy + 3 * it * it * tt * by1 + 3 * it * tt * tt * by2 + tt * tt * tt * ey;
          var gq = ctx.createRadialGradient(qx2, qy2, 0, qx2, qy2, 9);
          gq.addColorStop(0, 'rgba(' + (curCh <= 1 ? '255,255,255' : endC) + ',.95)'); gq.addColorStop(1, 'rgba(' + endC + ',0)');
          ctx.globalAlpha = U.a * Math.sin(Math.PI * tq); ctx.fillStyle = gq; ctx.fillRect(qx2 - 9, qy2 - 9, 18, 18);
        }
        ctx.globalCompositeOperation = 'source-over';
      }
      ctx.strokeStyle = grad;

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
        // Resolver: o check aparece quando a resolução chega ao agente, um de cada vez
        var dn = story ? ((curCh === 2 && (sp - 0.4) / 0.2 > 0.28 + n * 0.13) || curCh === 3) : (u > 7 + n * 0.45 && u < 9.6);
        if (dn !== el.classList.contains('is-done')) el.classList.toggle('is-done', dn);
        // Aprender: cada produto vai se enchendo de conhecimento, um depois do outro
        var kf = story ? clamp((sp - 0.61 - n * 0.035) / 0.085, 0, 1) : clamp((u - 9.2 - n * 0.35) / 1.4, 0, 1) * (u < 12.4 ? 1 : 0);
        el.style.setProperty('--k', kf.toFixed(3));
        if ((kf >= 1) !== el.classList.contains('is-full')) el.classList.toggle('is-full', kf >= 1);
        if (o > 0.01) {
          var lxp = x0 + span * fe + 14 - (1 - o) * 18, lyp = mid + (n - 1.5) * fy - (flowH[n] || 0) / 2;
          el.style.opacity = o.toFixed(3);
          el.style.transform = 'translate3d(' + (lxp + hx).toFixed(1) + 'px,' + (lyp + hy).toFixed(1) + 'px,0)';
        } else el.style.opacity = '0';
      }

      // etapas do ciclo / capítulos da narrativa
      if (story) {
        var ci = Math.min(4, Math.floor(sp / 0.2 + 1e-6));
        if (ci !== chIdx) {
          var prevCh = chIdx; chIdx = ci;
          for (var c = 0; c < chapters.length; c++) {
            chapters[c].classList.toggle('is-leave', c === prevCh && ci > prevCh);
            chapters[c].classList.toggle('is-active', c === ci);
            chapters[c].setAttribute('aria-hidden', c === ci ? 'false' : 'true');
          }
        }
        for (var si = 0; si < steps.length; si++) {
          var pr = clamp((sp - si * 0.2) / 0.2, 0, 1);
          steps[si].style.setProperty('--p', pr.toFixed(3));
          steps[si].classList.toggle('is-on', si === ci);
          steps[si].classList.toggle('is-done', pr >= 1);
        }
        root.classList.toggle('is-scrolled', spT > 0.03);
      } else {
        var idx = Math.floor(u / 3);
        for (var si2 = 0; si2 < steps.length; si2++) {
          var pr2 = idx === 4 ? 1 - (u - 12) / 3 : (si2 < idx ? 1 : si2 === idx ? (u - si2 * 3) / 3 : 0);
          steps[si2].style.setProperty('--p', pr2.toFixed(3));
          steps[si2].classList.toggle('is-on', si2 === idx);
        }
      }

      // parallax do palco (mouse + scroll)
      stage.style.transform = 'translate3d(' + (m.x * 10).toFixed(1) + 'px,' + (m.y * 8 + (window.innerWidth > 900 && !story ? scr * H * 0.16 : 0)).toFixed(1) + 'px,0)';
      drawLens();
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

    // ---- título: a cada capítulo as letras sobem como barras de uma onda sonora (animação em CSS) ----
    var chars = [], tE = 0, tPh = 0, tRaf = 0, lastY = window.pageYOffset, splitting = false;
    function splitTitle() {
      titles.forEach(splitOne);
      chars = [].slice.call(root.querySelectorAll('.omh__ttl .omh__c'));
    }
    function splitOne(title) {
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
                var ch = document.createElement('span'); ch.className = 'omh__c'; ch.textContent = c;
                ch.style.setProperty('--d', Math.round(idx * 26 + 60 * Math.sin(idx * 0.55) + 60)); idx++; w.appendChild(ch);
              });
              frag.appendChild(w);
            });
            node.replaceChild(frag, n);
          } else if (n.nodeType === 1 && n.tagName !== 'BR') walk(n);
        });
      })(title);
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
      if (!chars.length || reduce || (!story && scrollK >= 1)) return;
      tE = Math.min(1, tE + Math.abs(dy) * 0.012); tPh += dy * 0.04;
      if (!tRaf) tRaf = requestAnimationFrame(tTick);
    }
    if (titles.length && 'MutationObserver' in window) {
      // se o texto mudar (troca de idioma), divide de novo em letras
      var mo = new MutationObserver(function () { if (!splitting) splitTitle(); });
      titles.forEach(function (t) { mo.observe(t, { childList: true }); });
    }
    splitTitle();

    // ---- Os de vidro líquido: derivam pelo banner, fogem do cursor, podem ser arrastados e arremessados ----
    var gl = root.querySelector('.omh__glass'), tpl = root.querySelector('.omh__o-tpl'), Os = [], GW = 1, GH = 1, gt = 0;
    var ptr = { x: -9999, y: -9999, in: false }, sY = 0, sLast = window.pageYOffset;
    function rnd(a, b) { return a + Math.random() * (b - a); }
    function sizeO(o) {
      var sc = window.innerWidth <= 600 ? 0.48 : window.innerWidth <= 1100 ? 0.7 : 1;
      o.h = rnd(cfg.glassSize[0], cfg.glassSize[1]) * sc; o.w = o.h * 0.571;
      o.el.style.width = o.w.toFixed(1) + 'px'; o.el.style.height = o.h.toFixed(1) + 'px';
    }
    function spawn(o, first) {
      sizeO(o);
      // parado: só flutua, com uma deriva bem lenta
      var dir = Math.random() < 0.5 ? -1 : 1, sp = rnd(3, 9) * cfg.glassSpeed;
      o.bvx = dir * sp; o.bvy = rnd(-3, 3); o.d = rnd(0.55, 1.25);
      o.vx = o.bvx; o.vy = o.bvy;
      o.x = first ? (o.slot + rnd(0.15, 0.85)) / o.n * GW : (dir > 0 ? -o.w * 0.7 : GW + o.w * 0.7);
      o.y = rnd(0.12, 0.88) * GH;
      o.r = rnd(-28, 28); o.vr = rnd(-7, 7); o.ph = rnd(0, TAU); o.wob = 0; o.wv = 0;
    }
    // ---- lente de vidro líquido desenhada em canvas: funciona igual em Chrome, Safari, Firefox e Edge ----
    var O_PATH = 'M418.2,175.3c0-30.4-1.2-88.4-118.8-88.4h-3c-112.8,0-118.6,53.5-118.8,84.7v251.9c.2,31.1,5.9,84.7,118.8,84.7h3c117.5,0,118.9-58.1,118.8-88.4v-244.3ZM316.3,438.1c0,9.7-6.5,14.5-18.4,14.5-11.9,0-18.3-4.8-18.4-14.5V156.7c0-9.7,6.5-14.5,18.4-14.5,11.9,0,18.3,4.8,18.4,14.5v281.4Z';
    var OP = window.Path2D ? new Path2D(O_PATH) : null, lc = null, lctx = null, ld = 1, lBg = null, lShade = null, lGlow = null;
    function sizeLens() {
      if (!lc) return;
      ld = Math.min(window.devicePixelRatio || 1, 1.5);
      lc.width = Math.round(GW * ld); lc.height = Math.round(GH * ld);
      var a = 118 * Math.PI / 180, dx = Math.sin(a), dy = -Math.cos(a), len = Math.abs(GW * dx) + Math.abs(GH * dy);
      lBg = lctx.createLinearGradient(GW / 2 - dx * len / 2, GH / 2 - dy * len / 2, GW / 2 + dx * len / 2, GH / 2 + dy * len / 2);
      [[0, '#302760'], [0.38, '#3f3282'], [0.58, '#4f3490'], [0.74, '#5c3694'], [0.9, '#85398a'], [1, '#a53b83']].forEach(function (c) { lBg.addColorStop(c[0], c[1]); });
      if (window.innerWidth > 900) {
        lShade = lctx.createLinearGradient(0, 0, GW, 0);
        lShade.addColorStop(0, 'rgba(40,31,86,.78)'); lShade.addColorStop(0.38, 'rgba(40,31,86,.35)'); lShade.addColorStop(0.6, 'rgba(40,31,86,0)');
      } else {
        lShade = lctx.createLinearGradient(0, 0, 0, GH);
        lShade.addColorStop(0, 'rgba(40,31,86,.7)'); lShade.addColorStop(0.55, 'rgba(40,31,86,.2)'); lShade.addColorStop(0.8, 'rgba(40,31,86,0)');
      }
      lGlow = lctx.createRadialGradient(GW * 0.78, GH * 0.52, 0, GW * 0.78, GH * 0.52, Math.max(GW, GH) * 0.6);
      lGlow.addColorStop(0, 'rgba(242,61,126,.2)'); lGlow.addColorStop(1, 'rgba(242,61,126,0)');
    }
    function oPathTransform(o, cx, cy) {
      lctx.setTransform(ld, 0, 0, ld, 0, 0);
      lctx.translate(cx, cy); lctx.rotate(o.r * Math.PI / 180); lctx.translate(-o.w / 2, -o.h / 2);
      lctx.scale(o.w / 240.6, o.h / 421.4); lctx.translate(-177.6, -86.9);
    }
    function drawLens() {
      if (!lctx || !OP) return;
      lctx.setTransform(ld, 0, 0, ld, 0, 0); lctx.clearRect(0, 0, GW, GH);
      var pr = pin.getBoundingClientRect(), sr = stage.getBoundingClientRect();
      var offX = sr.left - pr.left, offY = sr.top - pr.top, ks = cv.width / Math.max(1, sr.width);
      for (var i = 0; i < Os.length; i++) {
        var o = Os[i], cx = o.x, cy = o.y - sY * (o.d - 0.4) * 0.45, R = Math.max(o.w, o.h) * 0.62, rad = o.r * Math.PI / 180;
        if (cx + R < 0 || cx - R > GW || cy + R < 0 || cy - R > GH) continue;
        lctx.save();
        oPathTransform(o, cx, cy); lctx.clip(OP, 'evenodd');
        lctx.setTransform(ld, 0, 0, ld, 0, 0);
        // o que está atrás do O: fundo do banner + onda, ampliados e deslocados (refração)
        lctx.fillStyle = lBg; lctx.fillRect(cx - R, cy - R, R * 2, R * 2);
        lctx.fillStyle = lGlow; lctx.fillRect(cx - R, cy - R, R * 2, R * 2);
        lctx.fillStyle = lShade; lctx.fillRect(cx - R, cy - R, R * 2, R * 2);
        var M = 1.25, half = R / M, scx = cx - offX + Math.sin(rad) * o.w * 0.14, scy = cy - offY - Math.cos(rad) * o.h * 0.03;
        var sx0 = (scx - half) * ks, sy0 = (scy - half) * ks, sw = half * 2 * ks, sh = half * 2 * ks;
        var dx0 = cx - R, dy0 = cy - R, dw = R * 2, dh = R * 2, f = dw / sw;
        if (sx0 < 0) { dx0 -= sx0 * f; dw += sx0 * f; sw += sx0; sx0 = 0; }
        if (sy0 < 0) { dy0 -= sy0 * f; dh += sy0 * f; sh += sy0; sy0 = 0; }
        if (sx0 + sw > cv.width) { var ex = sx0 + sw - cv.width; sw -= ex; dw -= ex * f; }
        if (sy0 + sh > cv.height) { var ey = sy0 + sh - cv.height; sh -= ey; dh -= ey * f; }
        if (sw > 1 && sh > 1) lctx.drawImage(cv, sx0, sy0, sw, sh, dx0, dy0, dw, dh);
        // véu do vidro
        var g = lctx.createLinearGradient(cx - o.w / 2, cy - o.h / 2, cx + o.w / 2, cy + o.h / 2);
        g.addColorStop(0, 'rgba(255,255,255,.2)'); g.addColorStop(0.45, 'rgba(255,255,255,.04)'); g.addColorStop(1, 'rgba(242,61,126,.14)');
        lctx.fillStyle = g; lctx.fillRect(cx - R, cy - R, R * 2, R * 2);
        // espessura: sombra interna e brilho nas bordas
        oPathTransform(o, cx, cy);
        lctx.lineWidth = 18; lctx.strokeStyle = 'rgba(18,10,52,.28)'; lctx.stroke(OP);
        lctx.lineWidth = 6; lctx.strokeStyle = 'rgba(255,255,255,.22)'; lctx.stroke(OP);
        lctx.restore();
      }
    }
    function buildGlass() {
      if (!gl || !tpl || !tpl.content) return;
      gl.innerHTML = ''; Os = []; lctx = null; lc = null;
      var r = pin.getBoundingClientRect(); GW = r.width; GH = r.height;
      if (!cfg.glass[window.innerWidth <= 600 ? 'mobile' : window.innerWidth <= 1100 ? 'tablet' : 'desktop']) return;
      lc = document.createElement('canvas'); lc.className = 'omh__gcv'; gl.appendChild(lc); lctx = lc.getContext('2d'); sizeLens();
      var n = cfg.glass[window.innerWidth <= 600 ? 'mobile' : window.innerWidth <= 1100 ? 'tablet' : 'desktop'];
      for (var i = 0; i < n; i++) {
        var el = tpl.content.firstElementChild.cloneNode(true); gl.appendChild(el);
        var o = { el: el, drag: false, hot: false, slot: i, n: n }; Os.push(o); spawn(o, true); bindO(o);
      }
      placeAll(); drawLens();
    }
    function placeO(o) {
      // sem deformação: o O só se desloca e gira, mantendo sempre a forma do logo
      var py = o.y - o.h / 2 - sY * (o.d - 0.4) * 0.45;
      o.el.style.transform = 'translate3d(' + (o.x - o.w / 2).toFixed(1) + 'px,' + py.toFixed(1) + 'px,0) rotate(' + o.r.toFixed(1) + 'deg)';
    }
    function placeAll() { for (var i = 0; i < Os.length; i++) placeO(Os[i]); }
    function glassStep(dt) {
      if (!Os.length || dt <= 0) return;
      gt += dt;
      for (var i = 0; i < Os.length; i++) {
        var o = Os[i];
        if (!o.drag) {
          if (ptr.in) {                                         // foge do cursor como líquido
            var dx = o.x - ptr.x, dy = o.y - ptr.y, ds = Math.sqrt(dx * dx + dy * dy) || 1, R = o.h * 0.75 + 90;
            if (ds < R) { var f = (1 - ds / R) * 480 * dt; o.vx += dx / ds * f; o.vy += dy / ds * f; }
          }
          var e = Math.min(1, dt * 0.8);
          o.vx += (o.bvx - o.vx) * e; o.vy += (o.bvy - o.vy) * e;
          o.vy += Math.sin(gt * 0.42 + o.ph) * 7 * dt;           // flutuação suave
          o.vr += (Math.sin(gt * 0.25 + o.ph) * 2.5 - o.vr) * Math.min(1, dt * 0.5);
          o.x += o.vx * dt; o.y += o.vy * dt; o.r += o.vr * dt;
          if (o.y < o.h * 0.35) { o.vy += (o.h * 0.35 - o.y) * 2 * dt; o.bvy = Math.abs(o.bvy); }
          if (o.y > GH - o.h * 0.35) { o.vy -= (o.y - (GH - o.h * 0.35)) * 2 * dt; o.bvy = -Math.abs(o.bvy); }
          if (o.x < -o.w * 1.1 || o.x > GW + o.w * 1.1) spawn(o, false);
        }
        for (var j = i + 1; j < Os.length; j++) {                 // colisão suave entre os Os
          var p = Os[j], cx = p.x - o.x, cy = p.y - o.y, cd = Math.sqrt(cx * cx + cy * cy) || 1, min = (o.w + p.w) * 0.42;
          if (cd < min) {
            var push = (min - cd) / min, nx = cx / cd, ny = cy / cd;
            if (!o.drag) { o.vx -= nx * push * 40; o.vy -= ny * push * 40; }
            if (!p.drag) { p.vx += nx * push * 40; p.vy += ny * push * 40; }
          }
        }
        o.wv += -o.wob * 90 * dt - o.wv * 6 * dt; o.wob += o.wv * dt;   // gelatina
        o.wob = clamp(o.wob, -0.25, 0.25);
        placeO(o);
      }
    }
    function glassBumps() {
      var out = [];
      if (!Os.length) return out;
      var rr = pin.getBoundingClientRect(), sr = stage.getBoundingClientRect(), offX = sr.left - rr.left, offY = sr.top - rr.top;
      for (var i = 0; i < Os.length; i++) {
        var o = Os[i], s = (o.x - offX - x0) / (x1 - x0), dy = (o.y - offY - H * 0.5) / (H * 0.3);
        if (s > -0.1 && s < 1.1) out.push([s, 0.45 * Math.exp(-dy * dy) * (1 + Math.abs(o.wob) * 3), 0.05 + o.w / (x1 - x0) * 0.6]);
      }
      for (var kq = kicks.length - 1; kq >= 0; kq--) {          // toque num O: pulso na onda
        var kk = kicks[kq]; kk[1] *= 0.94; if (kk[1] < 0.02) kicks.splice(kq, 1); else out.push([kk[0], kk[1], 0.07]);
      }
      return out;
    }
    function bindO(o) {
      var sx = 0, sy = 0, lx = 0, ly = 0, lt = 0, moved = 0;
      o.el.addEventListener('pointerenter', function () { o.hot = true; o.el.classList.add('is-hot'); o.wv += 1.6; });
      o.el.addEventListener('pointerleave', function () { o.hot = false; o.el.classList.remove('is-hot'); });
      o.el.addEventListener('pointerdown', function (e) {
        if (reduce) return;
        o.drag = true; moved = 0; o.el.classList.add('is-drag');
        try { o.el.setPointerCapture(e.pointerId); } catch (_) {}
        var r = pin.getBoundingClientRect(); sx = e.clientX - r.left - o.x; sy = e.clientY - r.top - o.y;
        lx = e.clientX; ly = e.clientY; lt = performance.now(); o.vx = 0; o.vy = 0; o.wv += 2.5;
      });
      o.el.addEventListener('pointermove', function (e) {
        if (!o.drag) return;
        var r = pin.getBoundingClientRect(), now = performance.now(), dtm = Math.max(8, now - lt) / 1000;
        o.vx = o.vx * 0.5 + (e.clientX - lx) / dtm * 0.5; o.vy = o.vy * 0.5 + (e.clientY - ly) / dtm * 0.5;
        moved += Math.abs(e.clientX - lx) + Math.abs(e.clientY - ly);
        lx = e.clientX; ly = e.clientY; lt = now;
        o.x = e.clientX - r.left - sx; o.y = e.clientY - r.top - sy;
        if (!raf) { placeO(o); drawLens(); }
      });
      function release() {
        if (!o.drag) return;
        o.drag = false; o.el.classList.remove('is-drag');
        o.vx = clamp(o.vx, -700, 700); o.vy = clamp(o.vy, -700, 700);
        if (Math.abs(o.vx) > 60) o.bvx = Math.sign(o.vx) * Math.abs(o.bvx);
        if (moved < 6) {                                          // clique: o O pulsa e manda uma onda
          o.wv += 5;
          var rr = pin.getBoundingClientRect(), sr = stage.getBoundingClientRect();
          kicks.push([(o.x - (sr.left - rr.left) - x0) / (x1 - x0), 1.4]);
        }
      }
      o.el.addEventListener('pointerup', release);
      o.el.addEventListener('pointercancel', release);
    }
    root.addEventListener('pointermove', function (e) {
      var r = pin.getBoundingClientRect(); ptr.x = e.clientX - r.left; ptr.y = e.clientY - r.top; ptr.in = e.pointerType !== 'touch';
    }, { passive: true });
    root.addEventListener('pointerleave', function () { ptr.in = false; });
    // ao rolar: os Os ganham impulso, giram, esticam, balançam e mandam pulsos pela onda
    window.addEventListener('scroll', function () {
      var y = window.pageYOffset, dy = y - sLast; sLast = y;
      var rr = root.getBoundingClientRect(); sY = story ? spT * 260 : clamp(-rr.top, 0, rr.height);
      if (reduce || paused || !Os.length || rr.bottom < 0) { placeAll(); drawLens(); return; }
      var k = clamp(dy, -60, 60) * cfg.glassScroll;
      for (var i = 0; i < Os.length; i++) {
        var o = Os[i]; if (o.drag) continue;
        var side = (i % 2 ? 1 : -1) * (o.bvx >= 0 ? 1 : -1);
        o.vx = clamp(o.vx + k * 0.2 * o.d * (o.bvx >= 0 ? 1 : -1), -90, 90);
        o.vy = clamp(o.vy - k * 0.15 * o.d, -60, 60);
        o.vr = clamp(o.vr + k * 0.05 * side, -18, 18);
        o.wv += Math.abs(k) * 0.008;
      }
      if (Math.abs(k) > 8 && Math.random() < 0.35) {
        var q = Os[(Math.random() * Os.length) | 0], sr = stage.getBoundingClientRect();
        kicks.push([(q.x - (sr.left - rr.left) - x0) / (x1 - x0), Math.min(1.2, Math.abs(k) / 60)]);
      }
      if (!raf) { placeAll(); drawLens(); }
    }, { passive: true });
    buildGlass();
    var lastGW = window.innerWidth;
    window.addEventListener('resize', function () {
      var r = pin.getBoundingClientRect(); GW = r.width; GH = r.height; sizeLens();
      if ((lastGW > 1100) !== (window.innerWidth > 1100) || (lastGW > 600) !== (window.innerWidth > 600)) buildGlass();
      lastGW = window.innerWidth;
    });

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
      if (story) {
        var top = parseFloat(getComputedStyle(pin).top) || 0, len = r.height - pin.offsetHeight;
        spT = len > 0 ? clamp((top - r.top) / len, 0, 1) : 1;
        scrollK = 0;
        if (!raf) frame(0);
      } else scrollK = clamp(-r.top / Math.max(1, r.height), 0, 1);
    }
    // clicar numa etapa leva até o capítulo
    steps.forEach(function (li, i) {
      var b = li.querySelector('button'); if (!b || !story) return;
      b.addEventListener('click', function () {
        var r = root.getBoundingClientRect(), len = r.height - pin.offsetHeight;
        var top = parseFloat(getComputedStyle(pin).top) || 0;
        window.scrollTo({ top: window.pageYOffset + r.top - top + len * (i * 0.2 + 0.1), behavior: reduce ? 'auto' : 'smooth' });
      });
    });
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
      if (d.omhStory === 'false') c.story = false;
      root.setAttribute('data-omh-ready', '');
      Hero(root, c);
    });
  }

  window.OmiliaHero = { init: init, defaults: DEFAULTS };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { init(); });
  else init();
})();
