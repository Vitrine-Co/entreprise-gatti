/* Entreprise Gatti — scripts (Vanilla JS, sans dépendance) */
document.addEventListener("DOMContentLoaded", () => {
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* Menu mobile */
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

  /* Ombre du header + barre d'appel mobile après le haut de page */
  const header = document.querySelector(".header");
  const bar = document.querySelector(".callbar");
  const onScroll = () => {
    header.classList.toggle("is-scrolled", scrollY > 10);
    if (bar) bar.classList.toggle("show", scrollY > 480);
  };
  onScroll();
  addEventListener("scroll", onScroll, { passive: true });

  /* Smooth scroll sur les ancres */
  document.querySelectorAll('a[href^="#"]').forEach((a) => a.addEventListener("click", (e) => {
    const t = a.getAttribute("href").length > 1 && document.querySelector(a.getAttribute("href"));
    if (!t) return;
    e.preventDefault();
    t.scrollIntoView({ behavior: calm ? "auto" : "smooth" });
  }));

  /* Apparition : textes qui montent, photos qui se dévoilent, signature qui s'écrit */
  const els = document.querySelectorAll(".reveal, .wipe, .sign");
  if ("IntersectionObserver" in window && !calm) {
    const io = new IntersectionObserver((es) => es.forEach((e) => {
      if (e.isIntersecting) { e.target.classList.add("on"); io.unobserve(e.target); }
    }), { threshold: 0.15 });
    els.forEach((el) => io.observe(el));
  } else els.forEach((el) => el.classList.add("on"));

  /* Filtres des chantiers */
  const filters = document.querySelectorAll(".filter");
  filters.forEach((b) => b.addEventListener("click", () => {
    filters.forEach((f) => { f.classList.toggle("is-active", f === b); f.setAttribute("aria-pressed", String(f === b)); });
    document.querySelectorAll(".gallery .work").forEach((w) => w.classList.toggle("is-hidden", b.dataset.f !== "all" && w.dataset.cat !== b.dataset.f));
  }));

  /* Horaires : jour en cours */
  const d = String(new Date().getDay());
  document.querySelectorAll(".hours tr[data-day]").forEach((tr) => tr.dataset.day.split(",").includes(d) && tr.classList.add("today"));

  /* Formulaire : validation + Formspree */
  const form = document.getElementById("devis-form");
  if (form) {
    const status = form.querySelector(".status");
    const okMail = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v);
    const okTel = (v) => /^(?:\+33\s?|0)[1-9](?:[\s.-]?\d{2}){4}$/.test(v.trim());
    const check = (f) => {
      let m = "";
      if (!f.value.trim()) m = "Ce champ est requis.";
      else if (f.type === "email" && !okMail(f.value)) m = "L'adresse e-mail ne semble pas valide.";
      else if (f.type === "tel" && !okTel(f.value)) m = "Numéro invalide (ex : 06 12 34 56 78).";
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
      btn.disabled = true; btn.textContent = "Envoi…";
      try {
        const r = await fetch(form.action, { method: "POST", body: new FormData(form), headers: { Accept: "application/json" } });
        if (!r.ok) throw new Error();
        form.reset();
        status.textContent = "C'est envoyé. Je vous rappelle sous 48 h (jours ouvrés). Julien";
        status.classList.add("ok");
      } catch {
        status.textContent = "L'envoi a échoué. Appelez-moi directement au 05 61 35 42 18.";
        status.classList.add("ko");
      } finally { btn.disabled = false; btn.textContent = label; }
    });
  }

  document.querySelectorAll("[data-year]").forEach((el) => (el.textContent = new Date().getFullYear()));
});
