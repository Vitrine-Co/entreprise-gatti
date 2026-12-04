/* ==========================================================================
   Entreprise Gatti : script unique (JavaScript vanilla, sans dépendance)
   Menu mobile, scroll doux, barre d'appel, animations « réalistes »
   (cordeau, bâche, strates, niveau), filtres, formulaire, horaires, année.
   ========================================================================== */
(() => {
  'use strict';
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => Array.from(c.querySelectorAll(s));

  /* Déclencheur unique : lance run() une seule fois quand el est visible */
  const uneFois = (el, run, seuil = .35) => {
    if (!('IntersectionObserver' in window)) { run(); return; }
    const io = new IntersectionObserver(es => {
      if (es.some(e => e.isIntersecting)) { io.disconnect(); run(); }
    }, { threshold: seuil });
    io.observe(el);
  };

  /* ---------- Année automatique ---------- */
  $$('[data-annee]').forEach(n => { n.textContent = new Date().getFullYear(); });

  /* ---------- Menu mobile : volet roulant, Échap, focus piégé ---------- */
  const burger = $('.burger'), nav = $('#nav');
  if (burger && nav) {
    const desktop = matchMedia('(min-width: 1024px)');
    const focusables = () => [burger, ...$$('a, button', nav)];
    const ouvrir = open => {
      burger.setAttribute('aria-expanded', String(open));
      burger.setAttribute('aria-label', open ? 'Fermer le menu' : 'Ouvrir le menu');
      nav.classList.toggle('ouvert', open);
      document.body.classList.toggle('menu-ouvert', open);
      if (open) setTimeout(() => { const a = $('a', nav); if (a) a.focus(); }, reduce ? 0 : 120);
    };
    burger.addEventListener('click', () => ouvrir(burger.getAttribute('aria-expanded') !== 'true'));
    $$('a', nav).forEach(a => a.addEventListener('click', () => { if (!desktop.matches) ouvrir(false); }));
    document.addEventListener('keydown', e => {
      if (burger.getAttribute('aria-expanded') !== 'true') return;
      if (e.key === 'Escape') { ouvrir(false); burger.focus(); }
      if (e.key === 'Tab') {                       // piège à focus dans le panneau
        const f = focusables(), i = f.indexOf(document.activeElement);
        if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); }
        else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); }
      }
    });
    desktop.addEventListener('change', e => { if (e.matches) ouvrir(false); });
  }

  /* ---------- Scroll doux sur les ancres internes ---------- */
  $$('a[href^="#"]').forEach(a => a.addEventListener('click', e => {
    const id = a.getAttribute('href');
    if (id.length < 2) return;
    const cible = document.getElementById(decodeURIComponent(id.slice(1)));
    if (!cible) return;
    e.preventDefault();
    cible.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
    if (!cible.hasAttribute('tabindex')) cible.setAttribute('tabindex', '-1');
    cible.focus({ preventScroll: true });
    history.pushState(null, '', id);
  }));

  /* ---------- Barre d'appel mobile ----------
     Accueil : cachée tant que les boutons du hero sont visibles.
     Autres pages : apparaît après 400 px de défilement. */
  const barre = $('.barre-appel');
  if (barre) {
    const montrer = v => barre.classList.toggle('visible', v);
    const boutonsHero = $('.hero .actions');
    if (boutonsHero && 'IntersectionObserver' in window) {
      new IntersectionObserver(([e]) => {
        // visible seulement si les boutons sont sortis par le haut de l'écran
        montrer(!e.isIntersecting && e.boundingClientRect.top < 0);
      }).observe(boutonsHero);
    } else {
      const maj = () => montrer(scrollY > 400);
      maj(); addEventListener('scroll', maj, { passive: true });
    }
  }

  /* ==========================================================================
     Animation signature (accueil) : le cordeau, le joint, le chaperon.
     Le mur est déjà monté ; les deux joints du haut sont encore bruts.
     1. Le cordeau se tend, dépasse et vibre (ressort sous-amorti) puis s'arrête.
     2. Le fer à joint lisse les deux joints du haut le long du cordeau.
     3. Le chaperon en tuile canal se cale. On retire le cordeau, la cote se trace.
     Code repris de la maquette direction-1.html.
     ========================================================================== */
  const svg = document.getElementById('wall');
  if (svg) {
    const NS = 'http://www.w3.org/2000/svg';
    const titre = svg.querySelector('title');
    const mqEtroit = matchMedia('(max-width: 767px)');

    // Dessine le mur. anime = false : état final direct (mouvement réduit, ou redessin après rotation)
    const dessinerMur = anime => {
      svg.textContent = '';
      if (titre) svg.appendChild(titre);
      const el = (tag, attrs, parent = svg) => { const n = document.createElementNS(NS, tag); for (const k in attrs) n.setAttribute(k, attrs[k]); parent.appendChild(n); return n; };

      // Pseudo-aléatoire déterministe : le même mur à chaque visite
      let seed = 1987; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

      // Brique foraine 42 x 5 cm à l'échelle 2,9 u/cm, joint 2 cm
      const NARROW = mqEtroit.matches;
      svg.classList.toggle('etroit', NARROW);
      const VW = NARROW ? 420 : 640;
      const X0 = 20, X1 = VW - 40, L = 122, H = 15, J = 6, C = H + J;   // la cote reste à droite, hors du mur
      const BASE = 376, COURSES = NARROW ? 11 : 14, LIVE = 3;
      const TEINTES = ['#C8653F', '#B9502E', '#D27A4E', '#A9472A', '#CF8761', '#BD5A36', '#C4704A'];
      const MORTIER = '#E3D8C6', MORTIER_OMBRE = '#C9BBA5';

      const defs = el('defs', {});
      const clip = el('clipPath', { id: 'cw' }, defs); el('rect', { x: X0, y: -200, width: X1 - X0, height: 800 }, clip);

      // Sol : terre végétale, argile du Lauragais, molasse (limites peu sinueuses, cailloux)
      const couches = [
        [`M0 ${BASE + 14} C120 ${BASE + 11} 220 ${BASE + 16} 330 ${BASE + 13} S${VW - 100} ${BASE + 12} ${VW} ${BASE + 15} V452 H0Z`, '#8A5A3C', BASE + 14],
        [`M0 ${BASE + 34} C140 ${BASE + 32} 260 ${BASE + 37} 380 ${BASE + 33} S${VW - 80} ${BASE + 32} ${VW} ${BASE + 35} V452 H0Z`, '#B98B5A', BASE + 36],
        [`M0 ${BASE + 58} C160 ${BASE + 56} 300 ${BASE + 60} 420 ${BASE + 57} S${VW - 60} ${BASE + 57} ${VW} ${BASE + 59} V452 H0Z`, '#C9A774', BASE + 60]
      ];
      couches.forEach(([d, fill, y0], k) => {
        el('path', { d, fill });
        const bas = k < 2 ? couches[k + 1][2] - 4 : 446;
        for (let i = 0; i < 18; i++) el('circle', { cx: rnd() * VW, cy: y0 + 3 + rnd() * Math.max(2, bas - y0 - 6), r: .8 + rnd() * 1.6, fill: '#7A5A40', opacity: .5 });
      });
      el('rect', { x: X0 - 10, y: BASE, width: X1 - X0 + 20, height: 20, fill: '#A8A196' });

      const wall = el('g', { 'clip-path': 'url(#cw)' });
      const topY = i => BASE - (i + 1) * C;           // haut de la brique du rang i
      el('rect', { x: X0, y: topY(COURSES - LIVE - 1) - J, width: X1 - X0, height: BASE - topY(COURSES - LIVE - 1) + J, fill: MORTIER }, wall);

      const brick = (parent, x, y, fill) => {
        const g = el('g', { class: 'b' }, parent);
        el('rect', { x: x - J, y, width: J, height: H, fill: MORTIER }, g);           // bout beurré
        el('rect', { x, y, width: L, height: H, rx: 1.2, fill }, g);
        el('rect', { x, y: y + H - 2, width: L, height: 2, fill: '#000', opacity: .13 }, g);
        el('rect', { x: x + 2, y: y + 1, width: L - 4, height: 1.2, fill: '#fff', opacity: .14 }, g);
        for (let k = 0; k < 3; k++) el('circle', { cx: x + 8 + rnd() * (L - 16), cy: y + 3 + rnd() * (H - 6), r: .8 + rnd() * .9, fill: rnd() > .5 ? '#7A2E17' : '#F0B48E', opacity: .5 }, g);
        return g;
      };
      const xs = i => { const off = i % 2 ? -(L + J) / 2 : 0; const a = []; for (let x = X0 + off + J; x < X1; x += L + J) a.push(x); return a; };

      // Rangs montés (statiques : aucune brique n'est posée sous les yeux du visiteur)
      for (let i = 0; i < COURSES - LIVE; i++) for (const x of xs(i)) brick(wall, x, topY(i), TEINTES[Math.floor(rnd() * TEINTES.length)]);

      // Rangs du haut : briques en place, joints encore bruts (le mortier ressort du joint)
      const live = [];
      for (let i = COURSES - LIVE; i < COURSES; i++) {
        const y = topY(i);
        const bed = el('rect', { class: 'bed', x: X0, y: y + H, width: X1 - X0, height: J, fill: MORTIER }, wall);
        const strike = el('rect', { class: 'strike', x: X0, y: y + H + J - 1.6, width: X1 - X0, height: 1.6, fill: MORTIER_OMBRE }, wall);
        const bricks = xs(i).map(x => ({ g: brick(wall, x, y, TEINTES[Math.floor(rnd() * TEINTES.length)]), x }));
        // Bourrelets dessinés après les briques : ils sortent du joint et débordent un peu sur la brique du dessous
        bricks.forEach(b => {
          const y1 = y + H + J / 2 + .5, yb = y + H + J - .5, x = b.x;
          b.lip = el('path', { class: 'lip', d: `M${x - 2} ${y1} V${yb} q${L * .12} 1.6 ${L * .25} 1 t${L * .25} 1 t${L * .27} .6 t${L * .27} 1 V${y1} Z`, fill: MORTIER, stroke: MORTIER_OMBRE, 'stroke-width': .5 }, wall);
        });
        live.push({ y, bed, strike, bricks });
      }

      // Fer à joint : tige d'acier en S et poignée bois fine
      const tool = el('g', { class: 'tool', opacity: 0 });
      el('path', { d: 'M0 3 h40 q6 0 8 -6 l4 -14', stroke: '#6E7275', 'stroke-width': 3, fill: 'none', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, tool);
      el('rect', { x: 50, y: -34, width: 6, height: 18, rx: 3, fill: '#9C6B3E', transform: 'rotate(15 53 -25)' }, tool);

      // Chaperon : tuiles canal pleines vues en bout (courants en U, couvrants en ∩), 5 u d'épaisseur
      const capY = topY(COURSES - 1) - 4;
      const TW = 44, tuiles = [], couvs = [];
      const TT = ['#A3492B', '#B2583A', '#9A4127', '#AE5233'];
      const capBed = el('g', { class: 'bed' });
      el('rect', { x: X0 - 8, y: capY - 5, width: X1 - X0 + 16, height: 9, fill: MORTIER }, capBed);
      const cx = []; for (let x = X0 - 14 + TW / 2 + 2; x < X1 - 10; x += TW) cx.push(x);
      cx.forEach(x => el('path', { d: `M${x + 1} ${capY - 4} Q${x + (TW - 4) / 2} ${capY - 30} ${x + TW - 5} ${capY - 4} Z`, fill: MORTIER_OMBRE }, capBed));
      for (let x = X0 - 14; x < X1 + 4; x += TW) {
        const g = el('g', { class: 't' });
        el('path', { d: `M${x + 2} ${capY - 13} Q${x + TW / 2} ${capY + 9} ${x + TW - 2} ${capY - 13} L${x + TW - 7} ${capY - 13} Q${x + TW / 2} ${capY + 1} ${x + 7} ${capY - 13} Z`, fill: TT[Math.floor(rnd() * 4)], stroke: '#7A2E17', 'stroke-width': .6 }, g);
        tuiles.push(g);
      }
      cx.forEach(x => {
        const g = el('g', { class: 't' });
        const w = TW - 4, y0 = capY - 6, c = TT[Math.floor(rnd() * 4)];
        el('path', { d: `M${x} ${y0} Q${x + w / 2} ${y0 - 31} ${x + w} ${y0} L${x + w - 5.5} ${y0} Q${x + w / 2} ${y0 - 20} ${x + 5.5} ${y0} Z`, fill: c, stroke: '#7A2E17', 'stroke-width': .6 }, g);
        el('path', { d: `M${x + 7} ${y0 - 7} Q${x + 13} ${y0 - 13} ${x + 19} ${y0 - 14}`, stroke: '#fff', 'stroke-opacity': .25, 'stroke-width': 1.6, fill: 'none', 'stroke-linecap': 'round' }, g);
        couvs.push(g);
      });

      // Cote de hauteur, à droite du mur
      const cote = el('g', {});
      const hc = el('path', { class: 'cote', pathLength: 1, d: `M${VW - 8} ${BASE} V${capY - 22} M${VW - 14} ${BASE} h12 M${VW - 14} ${capY - 22} h12`, stroke: '#5C4E45', 'stroke-width': 1.5, fill: 'none' }, cote);
      const tc = el('text', { x: VW - 15, y: (BASE + capY) / 2, 'text-anchor': 'middle', transform: `rotate(-90 ${VW - 15} ${(BASE + capY) / 2})`, dy: -2 }, cote);
      tc.textContent = NARROW ? '0,85 m' : '1,05 m';
      svg.setAttribute('viewBox', `0 ${capY - 70} ${VW} ${452 - capY + 70}`);

      // Cordeau de maçon : deux broches plantées dans les joints, une ligne fluo
      const LY = capY - 30, LX0 = X0 - 6, LX1 = X1 + 6;
      const cord = el('g', {});
      [LX0, LX1].forEach(x => { el('rect', { x: x - 1.5, y: LY - 4, width: 3, height: 34, fill: '#55585B' }, cord); el('circle', { cx: x, cy: LY - 4, r: 3, fill: '#55585B' }, cord); });
      const line = el('path', { d: `M${LX0} ${LY} L${LX1} ${LY}`, stroke: '#F0C419', 'stroke-width': 1.6, fill: 'none' }, cord);
      const setSag = s => line.setAttribute('d', `M${LX0} ${LY} Q${(LX0 + LX1) / 2} ${LY + 2 * s} ${LX1} ${LY}`);
      const top2 = live.slice(-2);                 // les deux joints du haut, encore bruts

      if (!anime) {                                // état final, sans mouvement
        live.forEach(c => c.bricks.forEach(b => { b.lip.style.display = 'none'; }));
        cord.style.display = 'none';
        return null;
      }

      // ---- État initial ----
      live.forEach(c => c.bricks.forEach(b => { if (!top2.includes(c)) b.lip.style.display = 'none'; }));
      top2.forEach(c => { c.strike.style.transform = 'scaleX(0)'; });
      capBed.style.transform = 'scaleX(0)';
      // Une tuile qui tombe est opaque : cachée tant qu'elle n'est pas lâchée, jamais translucide
      tuiles.concat(couvs).forEach(n => { n.style.visibility = 'hidden'; });
      hc.style.strokeDashoffset = 1; tc.style.opacity = 0;
      setSag(22); cord.style.opacity = 0;

      const GRAVITE = 'cubic-bezier(.55,0,1,.45)';
      const AMORTI = 'cubic-bezier(.2,.8,.3,1)';
      const TRUELLE = 'cubic-bezier(.25,.6,.35,1)';
      const anim = (n, k, o) => n.animate(k, Object.assign({ fill: 'both' }, o));

      // On tire le cordeau (flèche 22 → 0 en 380 ms), puis ressort sous-amorti :
      // f = 7 Hz, ζ = 0,12, dépassement de 7 u, calculé image par image.
      const tendre = t0 => new Promise(done => {
        const PULL = 380, F = 7, Z = .12, W = 2 * Math.PI * F, A = -7;
        const step = now => {
          const t = now - t0;
          if (t < 0) return requestAnimationFrame(step);
          if (t < PULL) { const k = t / PULL; setSag(22 * (1 - k * k * k)); }
          else {
            const u = (t - PULL) / 1000, s = A * Math.exp(-Z * W * u) * Math.cos(W * Math.sqrt(1 - Z * Z) * u);
            setSag(s);
            if (Math.abs(s) < .05 && u > .3) { setSag(0); return done(); }
          }
          requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
      });

      return () => {
        const start = performance.now() + 200;
        anim(cord, [{ opacity: 0 }, { opacity: 1 }], { duration: 200, delay: 0 });
        tendre(start).then(() => {
          // Lissage des deux joints du haut, le fer suit le cordeau à vitesse de main constante
          let t = 120;
          top2.slice().reverse().forEach(c => {
            const SWEEP = 640, jy = c.y + H + J - 3;
            anim(tool, [
              { transform: `translate(${X0 - 30}px, ${jy - 30}px)`, opacity: 0 },
              { transform: `translate(${X0 - 4}px, ${jy}px)`, opacity: 1, offset: .12 },
              { transform: `translate(${X1 - 54}px, ${jy}px)`, opacity: 1, offset: .88 },
              { transform: `translate(${X1 - 30}px, ${jy - 26}px)`, opacity: 0 }
            ], { duration: SWEEP, delay: t, easing: 'linear', fill: 'none' });
            anim(c.strike, [{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], { duration: SWEEP * .76, delay: t + SWEEP * .12, easing: 'linear' });
            c.bricks.forEach(b => {
              const p = Math.max(0, (b.x + L / 2 - X0) / (X1 - X0));
              anim(b.lip, [{ transform: 'scaleY(1)', opacity: 1 }, { transform: 'scaleY(0)', opacity: 0 }], { duration: 140, delay: t + SWEEP * (.12 + .76 * p), easing: 'ease-in', fill: 'forwards' });
            });
            t += SWEEP + 60;
          });
          // Chaperon : lit de mortier, courants, couvrants qui basculent et se calent
          anim(capBed, [{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], { duration: 380, delay: t, easing: TRUELLE });
          tuiles.forEach((g, i) => anim(g, [
            { transform: 'translateY(-26px)', visibility: 'visible', easing: GRAVITE },
            { transform: 'translateY(0) scale(1,1)', visibility: 'visible', offset: .6, easing: AMORTI },
            { transform: 'translateY(.6px) scale(1.02,.96)', visibility: 'visible', offset: .75, easing: AMORTI },
            { transform: 'translateY(0) scale(1,1)', visibility: 'visible' }
          ], { duration: 420, delay: t + 200 + i * 45, fill: 'forwards' }));
          const tc0 = t + 200 + 3 * 45;
          couvs.forEach((g, i) => anim(g, [
            { transform: 'translateY(-30px) rotate(-5deg)', visibility: 'visible', easing: GRAVITE },
            { transform: 'translateY(0) rotate(-2.6deg)', visibility: 'visible', offset: .42, easing: AMORTI },
            { transform: 'translateY(0) rotate(1.4deg)', visibility: 'visible', offset: .6, easing: 'ease-in-out' },
            { transform: 'translateY(0) rotate(-.6deg)', visibility: 'visible', offset: .76, easing: 'ease-in-out' },
            { transform: 'translateY(0) rotate(.2deg)', visibility: 'visible', offset: .9, easing: 'ease-in-out' },
            { transform: 'translateY(0) rotate(0deg)', visibility: 'visible' }
          ], { duration: 700, delay: tc0 + i * 45, fill: 'forwards' }));
          const tf = tc0 + couvs.length * 45 + 700;
          anim(cord, [{ opacity: 1 }, { opacity: 0 }], { duration: 300, delay: tf });   // on retire le cordeau
          anim(hc, [{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { duration: 500, delay: tf + 150, easing: 'ease-out' });
          anim(tc, [{ opacity: 0 }, { opacity: 1 }], { duration: 300, delay: tf + 500 });
        });
      };
    };

    const run = dessinerMur(!reduce);
    if (run) uneFois(svg, run, .35);              // une seule fois, dès que le mur est réellement visible
    // Rotation ou redimensionnement au-delà de 768 px : on redessine à l'état final, sans rejouer
    mqEtroit.addEventListener('change', () => dessinerMur(false));
  }

  /* ---------- Filet-cordeau entre deux sections ----------
     Le maçon déroule le cordeau d'une broche à l'autre (il pend un peu),
     puis le tend : la flèche s'annule et il vibre brièvement. */
  $$('.cordeau').forEach(bloc => {
    const s = $('svg', bloc), y = 14;
    let fini = reduce, fil, w;
    const tracer = () => {
      w = Math.max(60, Math.round(bloc.getBoundingClientRect().width));
      s.setAttribute('viewBox', `0 0 ${w} 44`);
      s.innerHTML =
        `<rect class="cordeau__broche" x="3" y="6" width="3" height="32"/><circle class="cordeau__broche" cx="4.5" cy="6" r="3.2"/>` +
        `<rect class="cordeau__broche" x="${w - 6}" y="6" width="3" height="32"/><circle class="cordeau__broche" cx="${w - 4.5}" cy="6" r="3.2"/>` +
        `<path class="cordeau__fil" pathLength="1" d="M4.5 ${y} L${w - 4.5} ${y}"/>`;
      fil = $('.cordeau__fil', s);
    };
    tracer();
    // Largeur recalculée au redimensionnement (état final si l'animation est passée)
    let att; addEventListener('resize', () => { clearTimeout(att); att = setTimeout(() => { if (fini) tracer(); }, 150); });
    if (reduce) return;
    const sag = v => fil.setAttribute('d', `M4.5 ${y} Q${w / 2} ${y + 2 * v} ${w - 4.5} ${y}`);
    const FLECHE = Math.min(10, w / 80);
    sag(FLECHE);
    fil.style.strokeDasharray = '1 1'; fil.style.strokeDashoffset = '1';
    uneFois(bloc, () => {
      const DEROULE = Math.min(900, 380 + w * .4), TIRE = 260, F = 6, Z = .14, W = 2 * Math.PI * F, A = -FLECHE * .3;
      const t0 = performance.now();
      const step = now => {
        const t = now - t0;
        if (t < DEROULE) {                                     // déroulé, vitesse de marche constante
          fil.style.strokeDashoffset = String(1 - t / DEROULE);
        } else if (t < DEROULE + TIRE) {                       // on tend : accélération du geste
          fil.style.strokeDashoffset = '0';
          const k = (t - DEROULE) / TIRE; sag(FLECHE * (1 - k * k * k));
        } else {                                               // vibration amortie réelle
          const u = (t - DEROULE - TIRE) / 1000, v = A * Math.exp(-Z * W * u) * Math.cos(W * Math.sqrt(1 - Z * Z) * u);
          sag(v);
          if (Math.abs(v) < .03 && u > .2) { sag(0); fil.style.strokeDasharray = ''; fini = true; return; }
        }
        requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    }, .9);
  });

  /* ---------- Avant / après : la lisseuse passe une fois, puis on compare au doigt ----------
     Le fer à joint passe une fois dans un joint de lit (≈ 58 % de la largeur) : le geste
     démarre en accélérant, garde une vitesse de main constante, freine, puis le fer se décolle.
     Derrière lui, la chaux fraîche tirée dans le joint s'estompe ; les joints ciment gris
     laissent place aux joints à la chaux. */
  $$('[data-avap]').forEach(fig => {
    const cadre = $('.avap__cadre', fig), range = $('.avap__range', fig);
    const outil = $('.avap__outil', fig), trainee = $('.avap__trainee', fig);
    const FIN = 58;
    let enCours = false, raf = 0;
    // Le fer passe dans un vrai joint de lit : on recale l'outil et la traînée sur le joint
    // le plus proche de la hauteur prévue (joints du dessin aux y = 20 + 19k, viewBox 600 x 360)
    const dessin = $('.avap__apres', fig);
    const caler = () => {
      const m = dessin.getScreenCTM(), rc = cadre.getBoundingClientRect();
      if (!m || !rc.height) return;
      const hOutil = outil.getBoundingClientRect().height || rc.height * .26;
      const vise = rc.height * .614;
      let best = 0, ecart = Infinity;
      for (let k = 0; k < 19; k++) {
        const y = m.f + m.d * (20 + 19 * k) - rc.top;
        if (Math.abs(y - vise) < ecart) { ecart = Math.abs(y - vise); best = y; }
      }
      outil.style.top = (best - hOutil * (108.5 / 120)) + 'px';
      trainee.style.top = (best - 3) + 'px'; trainee.style.bottom = 'auto'; trainee.style.height = '6px';
    };
    caler(); addEventListener('resize', caler);
    const poser = v => {
      cadre.style.setProperty('--p', v + '%');
      range.value = Math.round(v);
      range.setAttribute('aria-valuetext', `${Math.round(v)} % des joints refaits à la chaux`);
    };
    const stop = () => {
      if (!enCours) return;
      enCours = false; cancelAnimationFrame(raf);
      fig.classList.remove('en-cours');
      outil.style.opacity = 0; trainee.style.opacity = 0;
    };
    range.addEventListener('input', () => { stop(); poser(+range.value); });
    if (reduce) { poser(FIN); return; }
    poser(0);
    // Profil de vitesse : accélération (20 %), vitesse constante (60 %), freinage (20 %)
    const profil = k => k < .2 ? 3.125 * k * k : k < .8 ? .125 + 1.25 * (k - .2) : 1 - 3.125 * (1 - k) * (1 - k);
    uneFois(cadre, () => {
      if (+range.value !== 0) return;                    // l'utilisateur a déjà joué avec
      enCours = true; fig.classList.add('en-cours'); caler();
      const D = 1500, t0 = performance.now() + 180;
      outil.animate([{ opacity: 0, transform: 'translate(-6px, -18px) rotate(-6deg)' }, { opacity: 1, transform: 'translate(0, 0) rotate(-3deg)' }], { duration: 180, easing: 'ease-out' });
      const step = now => {
        if (!enCours) return;
        const k = Math.min(1, Math.max(0, (now - t0) / D));
        const v = profil(k);
        const vitesse = k < .2 ? k / .2 : k < .8 ? 1 : (1 - k) / .2;    // 0 → 1 → 0
        poser(FIN * v);
        // La main : légère ondulation verticale, lame inclinée dans le sens du geste
        outil.style.opacity = 1;
        outil.style.transform = `translateY(${Math.sin(k * Math.PI * 4) * .6}px) rotate(${-4 * vitesse}deg)`;
        trainee.style.opacity = (.85 * Math.min(1, vitesse * 1.5)).toFixed(2);
        if (k < 1) { raf = requestAnimationFrame(step); return; }
        // Fin du passage : l'outil se décolle et part, la chaux fraîche est tirée
        outil.animate([{ opacity: 1, transform: 'translate(0, 0) rotate(0deg)' }, { opacity: 0, transform: 'translate(10px, -26px) rotate(4deg)' }], { duration: 320, easing: 'cubic-bezier(.3,.7,.4,1)', fill: 'forwards' });
        trainee.animate([{ opacity: .6 }, { opacity: 0 }], { duration: 700, easing: 'ease-out', fill: 'forwards' });
        setTimeout(() => { enCours = false; fig.classList.remove('en-cours'); outil.style.opacity = 0; trainee.style.opacity = 0; outil.getAnimations().forEach(a => a.cancel()); trainee.getAnimations().forEach(a => a.cancel()); }, 720);
      };
      raf = requestAnimationFrame(step);
    }, .5);
  });

  /* ---------- Frise en strates (page entreprise) : la terre se tasse ---------- */
  const strates = $('.strates');
  if (strates && !reduce && 'IntersectionObserver' in window) {
    strates.classList.add('attente');
    uneFois(strates, () => { strates.classList.remove('attente'); strates.classList.add('tasse'); }, .3);
  }

  /* ---------- Filtres de la galerie ---------- */
  const galerie = $('#galerie');
  if (galerie) {
    const items = $$('.chantier', galerie), vide = $('.vide'), compte = $('.compte');
    // Appareillage 7/5 puis 5/7 recalculé sur les seuls chantiers visibles
    const appareiller = () => items.filter(i => !i.hidden).forEach((it, n) => it.classList.toggle('large', n % 4 === 0 || n % 4 === 3));
    const filtrer = cat => {
      let n = 0;
      items.forEach(it => { const ok = cat === 'tous' || it.dataset.metier === cat; it.hidden = !ok; if (ok) n++; });
      vide.hidden = n > 0;
      compte.textContent = n > 1 ? `${n} chantiers affichés` : `${n} chantier affiché`;
      appareiller();
    };
    $$('input[name="filtre"]').forEach(r => r.addEventListener('change', () => filtrer(r.value)));
    appareiller();
  }

  /* ---------- Horaires du jour (heure de Paris) ---------- */
  const tableHoraires = $('.horaires');
  if (tableHoraires) {
    const p = new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date());
    const jours = { 'lun.': 1, 'mar.': 2, 'mer.': 3, 'jeu.': 4, 'ven.': 5, 'sam.': 6, 'dim.': 0 };
    const j = jours[(p.find(x => x.type === 'weekday') || {}).value] ?? new Date().getDay();
    const min = +p.find(x => x.type === 'hour').value * 60 + +p.find(x => x.type === 'minute').value;
    $$('tr[data-jours]', tableHoraires).forEach(tr => { if (tr.dataset.jours.split(',').includes(String(j))) tr.classList.add('aujourdhui'); });
    const ouvert = (j >= 1 && j <= 5 && min >= 450 && min < 1110) || (j === 6 && min >= 480 && min < 720);
    const statut = $('.statut');
    // Samedi après midi et dimanche : le prochain rappel est lundi matin
    const ferme = (j === 6 && min >= 720) || j === 0 ? 'Fermé, je rappelle lundi matin. Urgence toiture\u00a0: appelez quand même.' : 'Fermé, je rappelle dès demain matin';
    if (statut) { statut.hidden = false; statut.classList.toggle('ouvert', ouvert); statut.textContent = ouvert ? 'Ouvert en ce moment' : ferme; }
  }

  /* ---------- Formulaire de devis : validation + envoi Formspree ---------- */
  const form = $('#form-devis');
  if (form) {
    // Pré-remplissage depuis l'URL (?travaux=toiture, ?objet=visite-chantier)
    const q = new URLSearchParams(location.search);
    const travaux = q.get('travaux');
    if (travaux) { const c = form.querySelector(`input[name="travaux[]"][value="${CSS.escape(travaux)}"]`); if (c) c.checked = true; }
    if (q.get('objet') === 'visite-chantier') { const o = $('#objet'); if (o) o.value = 'Demande à voir un chantier'; }

    const MSG = {
      requis: 'Ce champ est obligatoire.',
      nom: 'Indiquez votre nom, que je sache qui rappeler.',
      tel: 'Ce numéro semble incomplet. Format attendu : 06 12 34 56 78.',
      email: 'Cette adresse e-mail ne semble pas valide. Vérifiez qu\'il y a bien un @ et un point.',
      commune: 'Indiquez la commune du chantier.',
      court: 'Ajoutez quelques mots sur le projet, même approximatifs.'
    };
    const regles = {
      nom: v => v.trim().length >= 2 ? '' : MSG.nom,
      telephone: v => !v.trim() ? MSG.requis : (/^(?:(?:\+|00)33|0)[1-9]\d{8}$/.test(v.replace(/[\s.\-()]/g, '')) ? '' : MSG.tel),
      email: v => !v.trim() ? MSG.requis : (/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim()) ? '' : MSG.email),
      commune: v => v.trim() ? '' : MSG.commune,
      message: v => !v.trim() ? MSG.requis : (v.trim().length >= 15 ? '' : MSG.court),
      consentement: (v, inp) => inp.checked ? '' : MSG.requis
    };
    const verifier = (nom, afficher = true) => {
      const inp = form.elements[nom], champ = inp.closest('.champ'), err = $('.msg-erreur span', champ);
      const m = regles[nom](inp.value, inp);
      if (afficher) {
        champ.classList.toggle('erreur', !!m);
        champ.classList.toggle('valide', !m && inp.type !== 'checkbox');
        inp.setAttribute('aria-invalid', m ? 'true' : 'false');
        err.textContent = m;
      }
      return !m;
    };
    Object.keys(regles).forEach(nom => {
      const inp = form.elements[nom];
      inp.addEventListener('blur', () => { if (inp.value || inp.closest('.champ').classList.contains('erreur')) verifier(nom); });
      inp.addEventListener('input', () => { if (inp.closest('.champ').classList.contains('erreur')) verifier(nom); });
      inp.addEventListener('change', () => { if (inp.type === 'checkbox') verifier(nom); });
    });

    const resume = $('.resume-erreurs'), erreurEnvoi = $('.erreur-envoi'), bouton = $('button[type="submit"]', form);
    form.setAttribute('novalidate', '');
    form.addEventListener('submit', e => {
      const ko = Object.keys(regles).filter(n => !verifier(n));
      if (ko.length) {
        e.preventDefault();
        resume.hidden = ko.length < 2;
        form.elements[ko[0]].focus();
        return;
      }
      resume.hidden = true;
      if (!window.fetch || !window.FormData) return;          // repli : envoi classique du formulaire
      e.preventDefault();
      erreurEnvoi.hidden = true;
      bouton.disabled = true; bouton.setAttribute('aria-disabled', 'true');
      const libelle = bouton.textContent; bouton.textContent = 'Envoi en cours…';
      fetch(form.action, { method: 'POST', body: new FormData(form), headers: { Accept: 'application/json' } })
        .then(r => {
          if (!r.ok) throw new Error(r.status);
          // Succès : le formulaire est remplacé par le niveau à bulle qui se stabilise
          const conf = $('#confirmation');
          form.hidden = true; conf.hidden = false;
          if (!reduce) conf.classList.add('anime');
          conf.focus();
        })
        .catch(() => {
          erreurEnvoi.hidden = false;
          bouton.disabled = false; bouton.removeAttribute('aria-disabled'); bouton.textContent = libelle;
        });
    });
  }
})();
