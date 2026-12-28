/* ==========================================================================
   Entreprise Gatti : script unique (JavaScript vanilla, sans dépendance)
   Menu mobile, scroll doux, barre d'appel, animations « réalistes »
   (strates, niveau), filtres, formulaire, horaires, année. Avant/après : deux images.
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

  /* ---------- Prestations (Nos travaux) : repliées sur téléphone, sauf la première de chaque métier ---------- */
  const petit = matchMedia('(max-width: 767px)');
  const replier = () => {
    $$('.prestations details').forEach(d => { d.open = !petit.matches || !d.previousElementSibling; });
    $$('.prestations summary').forEach(s => { s.tabIndex = petit.matches ? 0 : -1; });
  };
  replier();
  petit.addEventListener('change', replier);
  $$('.prestations summary').forEach(s => s.addEventListener('click', e => { if (!petit.matches) e.preventDefault(); }));

  /* ---------- Avant / après (page Chantiers) : deux images superposées, une séparation à glisser ---------- */
  document.querySelectorAll('[data-avap]').forEach(fig => {
    const cadre = fig.querySelector('.avap__cadre'), range = fig.querySelector('.avap__range');
    const poser = v => {
      cadre.style.setProperty('--p', v + '%');
      range.value = Math.round(v);
      range.setAttribute('aria-valuetext', Math.round(v) + ' % des joints refaits à la chaux');
    };
    let anim = 0, touche = false;
    range.addEventListener('input', () => { touche = true; cancelAnimationFrame(anim); poser(+range.value); });
    if (reduce || !('IntersectionObserver' in window)) return;
    const FIN = 58, D = 1600;
    poser(0);
    /* Un seul balayage doux quand la figure est visible */
    const io = new IntersectionObserver(es => {
      if (!es.some(e => e.isIntersecting)) return;
      io.disconnect();
      if (touche) return;
      let t0 = 0;
      const pas = now => {
        if (!t0) t0 = now;
        const k = Math.min(1, (now - t0) / D);
        poser(FIN * (k < .5 ? 4 * k ** 3 : 1 - (2 - 2 * k) ** 3 / 2));
        if (k < 1) anim = requestAnimationFrame(pas);
      };
      anim = requestAnimationFrame(pas);
    }, { threshold: .5 });
    io.observe(cadre);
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
      // Démonstration : rien n'est envoyé (retirer data-demo du formulaire et mettre l'identifiant Formspree)
      if (form.hasAttribute('data-demo')) {
        e.preventDefault();
        const conf = $('#confirmation');
        form.hidden = true; conf.hidden = false;
        if (!reduce) conf.classList.add('anime');
        conf.focus(); conf.scrollIntoView({ block: 'center' });
        return;
      }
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
