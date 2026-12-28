/* Entreprise Gatti : menu, barre d’appel, filtres, horaires et formulaires (sans dépendance). */
(() => {
  'use strict';
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => Array.from(c.querySelectorAll(s));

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

  /* ---------- Accueil : une photo et un message par semaine ---------- */
  const film = $('.film');
  if (film) {
    const vues = $$('.vue'), sms = $$('.sms'), boutons = $$('button', film);
    // Les autres grandes photos ne sont chargées qu'au premier geste
    const charger = v => { if (v.dataset.src) { v.srcset = v.dataset.srcset; v.src = v.dataset.src; delete v.dataset.src; } };
    ['pointerover', 'touchstart', 'focusin'].forEach(t => $('.hero').addEventListener(t, () => vues.forEach(charger), { once: true, passive: true }));
    const montrerSemaine = i => {
      charger(vues[i]);
      [vues, sms].forEach(l => l.forEach((n, j) => n.classList.toggle('on', i === j)));
      boutons.forEach((b, j) => b.setAttribute('aria-pressed', String(i === j)));
    };
    boutons.forEach((b, i) => {
      b.addEventListener('click', () => montrerSemaine(i));
      b.addEventListener('keydown', e => {
        const j = i + ({ ArrowRight: 1, ArrowLeft: -1 }[e.key] || 0);
        if (j !== i && boutons[j]) { e.preventDefault(); boutons[j].focus(); montrerSemaine(j); }
      });
    });
    // Au doigt sur la photo
    let x0 = null; const zone = $('.vues');
    zone.addEventListener('touchstart', e => { x0 = e.touches[0].clientX; }, { passive: true });
    zone.addEventListener('touchend', e => {
      const d = e.changedTouches[0].clientX - x0, k = vues.findIndex(v => v.classList.contains('on')) + (d < 0 ? 1 : -1);
      if (Math.abs(d) > 45 && vues[k]) montrerSemaine(k);
    }, { passive: true });
  }

  /* ---------- Barre d'appel mobile ----------
     Accueil : cachée tant que la demande de devis est visible.
     Autres pages : apparaît après 400 px de défilement. */
  const barre = $('.barre-appel');
  if (barre) {
    const formu = $('#form-devis');
    if (formu && 'IntersectionObserver' in window) new IntersectionObserver(([e]) => barre.classList.toggle('cachee', e.isIntersecting)).observe(formu);   // ne gêne pas la saisie
    const montrer = v => barre.classList.toggle('visible', v);
    const demande = $('.rapide');
    if (demande && 'IntersectionObserver' in window) {
// zone étendue vers le bas : hors de la zone = le formulaire est passé au-dessus de l'écran
      new IntersectionObserver(([e]) => montrer(!e.isIntersecting), { rootMargin: '0px 0px 100000px 0px' }).observe(demande);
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

  /* ---------- Filtres de la galerie ---------- */
  const galerie = $('#galerie');
  if (galerie) {
    const items = $$('.chantier', galerie), vide = $('.vide'), compte = $('.compte');
    const filtrer = cat => {
      let n = 0;
      items.forEach(it => { const ok = cat === 'tous' || it.dataset.metier === cat; it.hidden = !ok; if (ok) n++; });
      vide.hidden = n > 0;
      compte.textContent = n > 1 ? `${n} chantiers affichés` : `${n} chantier affiché`;
    };
    $$('input[name="filtre"]').forEach(r => r.addEventListener('change', () => filtrer(r.value)));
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
    const ferme = (j === 6 && min >= 720) || j === 0 ? 'Fermé, je rappelle lundi matin. Urgence toiture\u00a0: appelez quand même.' : 'Fermé, je rappelle dès ' + (min < 720 ? 'ce' : 'demain') + ' matin';
    if (statut) { statut.hidden = false; statut.classList.toggle('ouvert', ouvert); statut.textContent = ouvert ? 'Ouvert en ce moment' : ferme; }
  }

  /* ---------- Accueil : demande de rappel en trois champs ---------- */
  const rapide = $('#form-rapide');
  if (rapide) {
    rapide.setAttribute('novalidate', '');
    const tests = {
      travaux: v => v ? '' : 'Choisissez les travaux.',
      commune: v => v.trim() ? '' : 'Indiquez la commune.',
      telephone: v => /^(?:(?:\+|00)33|0)[1-9]\d{8}$/.test(v.replace(/[\s.\-()]/g, '')) ? '' : 'Numéro à 10 chiffres.'
    };
    const voir = n => {
      const inp = rapide.elements[n], champ = inp.closest('.champ'), m = tests[n](inp.value);
      champ.classList.toggle('erreur', !!m); inp.setAttribute('aria-invalid', String(!!m)); $('.msg-erreur span', champ).textContent = m;
      return !m;
    };
    Object.keys(tests).forEach(n => rapide.elements[n].addEventListener('input', () => { if (rapide.elements[n].closest('.champ').classList.contains('erreur')) voir(n); }));
    rapide.elements.travaux.addEventListener('change', e => { $('.rapide__fuite').hidden = !e.target.value.startsWith('Toiture'); });
    rapide.addEventListener('submit', e => {
      const ko = Object.keys(tests).filter(n => !voir(n));
      if (ko.length) { e.preventDefault(); rapide.elements[ko[0]].focus(); return; }
      if (!rapide.hasAttribute('data-demo')) return;           // vrai site : envoi classique à Formspree
      e.preventDefault();
      const fin = $('#rapide-ok'); rapide.hidden = true; fin.hidden = false; fin.focus();
    });
  }

  /* ---------- Formulaire de devis : validation + envoi Formspree ---------- */
  const form = $('#form-devis');
  if (form) {
    // Pré-remplissage depuis l'URL (?travaux=toiture, ?objet=visite-chantier)
    const q = new URLSearchParams(location.search);
    const travaux = q.get('travaux');
    if (travaux) { const c = form.querySelector(`input[name="travaux[]"][value="${CSS.escape(travaux)}"]`); if (c) c.checked = true; }
    if (q.get('objet') === 'visite-chantier') { const o = $('#objet'); if (o) o.value = 'Demande à voir un chantier'; const t = $('h1'), i = $('.tete .intro'); if (t) t.textContent = 'Voir un chantier en vrai'; if (i) i.textContent = 'Laissez votre nom et votre téléphone, et dites-moi quel chantier vous intéresse. Je demande au client et je vous rappelle.'; }

    const MSG = {
      requis: 'Ce champ est obligatoire.',
      nom: 'Indiquez votre nom, que je sache qui rappeler.',
      tel: 'Ce numéro semble incomplet. Format attendu : 06 12 34 56 78.',
      email: 'Cette adresse e-mail ne semble pas valide. Vérifiez qu\'il y a bien un @ et un point.',
      commune: 'Indiquez la commune du chantier.'
    };
    const regles = {
      nom: v => v.trim().length >= 2 ? '' : MSG.nom,
      telephone: v => !v.trim() ? MSG.requis : (/^(?:(?:\+|00)33|0)[1-9]\d{8}$/.test(v.replace(/[\s.\-()]/g, '')) ? '' : MSG.tel),
      email: v => !v.trim() ? '' : (/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim()) ? '' : MSG.email),
      commune: v => v.trim() ? '' : MSG.commune,
      message: () => '',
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
          // Succès : le formulaire est remplacé par la confirmation
          const conf = $('#confirmation');
          form.hidden = true; conf.hidden = false;
            conf.focus();
        })
        .catch(() => {
          erreurEnvoi.hidden = false;
          bouton.disabled = false; bouton.removeAttribute('aria-disabled'); bouton.textContent = libelle;
        });
    });
  }
})();
