/* ==========================================================
   Entreprise Gatti — scripts (Vanilla JS, aucune dépendance)
   ========================================================== */
document.addEventListener("DOMContentLoaded", () => {
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* 1. Menu mobile accessible */
  const burger = document.querySelector(".burger");
  const nav = document.getElementById("nav");
  if (burger && nav) {
    const set = (open) => {
      burger.setAttribute("aria-expanded", String(open));
      burger.setAttribute("aria-label", open ? "Fermer le menu" : "Ouvrir le menu");
      nav.classList.toggle("open", open);
    };
    burger.addEventListener("click", () => set(burger.getAttribute("aria-expanded") !== "true"));
    nav.querySelectorAll("a").forEach((a) => a.addEventListener("click", () => set(false)));
    document.addEventListener("keydown", (e) => e.key === "Escape" && set(false));
  }

  /* 2. Ombre du header au scroll */
  const header = document.querySelector(".header");
  const fab = document.querySelector(".fab");
  const onScroll = () => {
    if (header) header.classList.toggle("is-scrolled", scrollY > 20);
    if (fab) fab.classList.toggle("show", scrollY > 520);
  };
  onScroll();
  addEventListener("scroll", onScroll, { passive: true });

  /* 3. Smooth scroll des ancres internes */
  document.querySelectorAll('a[href^="#"]').forEach((a) => {
    a.addEventListener("click", (e) => {
      const id = a.getAttribute("href");
      const t = id.length > 1 && document.querySelector(id);
      if (!t) return;
      e.preventDefault();
      t.scrollIntoView({ behavior: calm ? "auto" : "smooth", block: "start" });
    });
  });

  /* 4. La maison en coupe : briques posées une à une, puis toit */
  const wall = document.getElementById("zWall");
  const roof = document.getElementById("zRoof");
  if (wall && roof) {
    const step = calm ? 0 : 0.035;
    const tones = ["#B8462B", "#A63E25", "#C4553A", "#9C3820", "#B54A2E"];
    let html = '<rect x="100" y="176" width="320" height="134" fill="#EFE9E1"/>', k = 0;
    for (let r = 0; r < 6; r++) {
      for (let c = 0; c < 9; c++) {
        const x = 100 + (r % 2 ? c * 38 + 19 : c * 38);
        if (x + 36 > 420) continue;
        html += `<rect class="br" x="${x}" y="${289 - r * 21}" width="36" height="19" rx="2" fill="${tones[(r * 3 + c) % 5]}" style="animation-delay:${(k++ * step + 0.3).toFixed(2)}s"/>`;
      }
    }
    const done = k * step + 0.5;
    html += `<g class="rf" style="animation-delay:${done.toFixed(2)}s">
      <rect x="228" y="236" width="64" height="74" rx="32" fill="#23303A"/><circle cx="279" cy="276" r="3.5" fill="#F4B740"/>
      <rect x="128" y="200" width="54" height="42" rx="3" fill="#D7EBF7" stroke="#fff" stroke-width="5"/>
      <rect x="338" y="200" width="54" height="42" rx="3" fill="#D7EBF7" stroke="#fff" stroke-width="5"/>
      <path d="M128 221 H182 M155 200 V242 M338 221 H392 M365 200 V242" stroke="#fff" stroke-width="3"/></g>`;
    wall.innerHTML = html;
    roof.innerHTML = `<g class="rf" style="animation-delay:${(done + 0.3).toFixed(2)}s">
      <rect x="342" y="64" width="28" height="56" fill="#6E5A4C"/>
      <path d="M70 182 L260 58 L450 182z" fill="#933520"/>
      <path d="M104 160 H416 M136 139 H384 M168 118 H352 M200 97 H320 M232 76 H288" stroke="#7A2B18" stroke-width="7" stroke-linecap="round"/></g>`;
    const house = document.querySelector(".house");
    if (house) house.style.setProperty("--late", `${(done + 1).toFixed(2)}s`);

    /* Onglets métiers + zones cliquables, défilement automatique jusqu'au premier clic */
    const M = [
      ["Maçonnerie", "Extensions, garages, ouvertures de murs porteurs, clôtures et façades en brique foraine.", "savoir-faire.html#maconnerie"],
      ["Terrassement", "Fondations, assainissement, drainage, piscines et soutènement, avec nos propres engins.", "savoir-faire.html#terrassement"],
      ["Toiture", "Tuile canal, charpente, zinguerie, recherche de fuite. Bâchage d'urgence sous 48 h.", "savoir-faire.html#toiture"],
    ];
    const panel = document.getElementById("panel");
    const tabs = [...document.querySelectorAll(".tab")];
    const zones = [...document.querySelectorAll(".zone")];
    let auto = !calm, i = 0;
    const show = (x) => {
      house.classList.add("pick");
      zones.forEach((z) => z.classList.toggle("act", +z.dataset.k === x));
      tabs.forEach((t) => t.setAttribute("aria-selected", String(+t.dataset.k === x)));
      panel.innerHTML = `<h3>${M[x][0]}</h3><p>${M[x][1]}</p><a class="more" href="${M[x][2]}">Voir le détail →</a>`;
    };
    [...tabs, ...zones].forEach((el) => el.addEventListener("click", () => { auto = false; show(+el.dataset.k); }));
    zones.forEach((z) => z.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); auto = false; show(+z.dataset.k); } }));
    if (auto) setTimeout(function loop() { if (!auto) return; show(i++ % 3); setTimeout(loop, 3400); }, done * 1000 + 1800);
  }

  /* 5. Apparition douce des sections */
  const items = document.querySelectorAll(".reveal");
  if ("IntersectionObserver" in window && !calm) {
    const io = new IntersectionObserver((es) => es.forEach((e) => {
      if (e.isIntersecting) { e.target.classList.add("on"); io.unobserve(e.target); }
    }), { threshold: 0.12, rootMargin: "0px 0px -40px 0px" });
    items.forEach((el) => io.observe(el));
  } else items.forEach((el) => el.classList.add("on"));

  /* 6. Avant / après (avec un petit mouvement pour montrer qu'on peut glisser) */
  document.querySelectorAll(".ba").forEach((ba) => {
    const range = ba.querySelector(".ba__range");
    const set = () => ba.style.setProperty("--pos", `${range.value}%`);
    range.addEventListener("input", set);
    set();
    if (calm || !("IntersectionObserver" in window)) return;
    const hint = new IntersectionObserver((es) => {
      if (!es[0].isIntersecting) return;
      hint.disconnect();
      [50, 28, 72, 50].forEach((v, n) => setTimeout(() => { if (!ba.dataset.touched) { range.value = v; set(); } }, 500 + n * 500));
    }, { threshold: 0.6 });
    hint.observe(ba);
    range.addEventListener("pointerdown", () => (ba.dataset.touched = "1"));
  });

  /* 7. Filtres des réalisations */
  const filters = document.querySelectorAll(".filter");
  filters.forEach((btn) => btn.addEventListener("click", () => {
    filters.forEach((f) => { f.classList.toggle("is-active", f === btn); f.setAttribute("aria-pressed", String(f === btn)); });
    document.querySelectorAll(".pol").forEach((p) => p.classList.toggle("is-hidden", btn.dataset.f !== "all" && p.dataset.cat !== btn.dataset.f));
  }));

  /* 8. Horaires : le jour actuel en surbrillance */
  const d = String(new Date().getDay());
  document.querySelectorAll(".hours tr[data-day]").forEach((tr) => tr.dataset.day.split(",").includes(d) && tr.classList.add("today"));

  /* 9. Formulaire de devis : validation puis envoi Formspree */
  const form = document.getElementById("devis-form");
  if (form) {
    const status = form.querySelector(".status");
    const mail = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v);
    const tel = (v) => /^(?:\+33\s?|0)[1-9](?:[\s.-]?\d{2}){4}$/.test(v.trim());
    const check = (f) => {
      let m = "";
      if (!f.value.trim()) m = "Ce champ est requis.";
      else if (f.type === "email" && !mail(f.value)) m = "Adresse e-mail invalide.";
      else if (f.type === "tel" && !tel(f.value)) m = "Numéro invalide (ex : 06 12 34 56 78).";
      const box = f.closest(".field");
      box.classList.toggle("has-error", !!m);
      box.querySelector(".err").textContent = m;
      f.setAttribute("aria-invalid", m ? "true" : "false");
      return !m;
    };
    const req = [...form.querySelectorAll("[required]")];
    req.forEach((f) => f.addEventListener("blur", () => check(f)));
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      status.className = "status";
      const bad = req.filter((f) => !check(f));
      if (bad.length) { bad[0].focus(); return; }
      const btn = form.querySelector('button[type="submit"]');
      const label = btn.textContent;
      btn.disabled = true; btn.textContent = "Envoi en cours…";
      try {
        const r = await fetch(form.action, { method: "POST", body: new FormData(form), headers: { Accept: "application/json" } });
        if (!r.ok) throw new Error();
        form.reset();
        status.textContent = "Merci ! Votre demande est bien arrivée. Julien vous rappelle sous 48 h ouvrées.";
        status.classList.add("ok");
      } catch {
        status.textContent = "L'envoi n'a pas fonctionné. Appelez-nous directement au 05 61 35 42 18.";
        status.classList.add("ko");
      } finally { btn.disabled = false; btn.textContent = label; }
    });
  }

  /* 10. Année du footer */
  document.querySelectorAll("[data-year]").forEach((el) => (el.textContent = new Date().getFullYear()));
});
