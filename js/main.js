/* ==========================================================
   Entreprise Gatti — scripts (Vanilla JS, sans dépendance)
   ========================================================== */
document.addEventListener("DOMContentLoaded", () => {
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- 1. Menu hamburger accessible ---------- */
  const burger = document.querySelector(".burger");
  const nav = document.getElementById("nav");
  if (burger && nav) {
    const toggleMenu = (open) => {
      burger.setAttribute("aria-expanded", String(open));
      burger.setAttribute("aria-label", open ? "Fermer le menu" : "Ouvrir le menu");
      nav.classList.toggle("is-open", open);
      document.body.classList.toggle("nav-open", open);
    };
    burger.addEventListener("click", () => toggleMenu(burger.getAttribute("aria-expanded") !== "true"));
    nav.querySelectorAll("a").forEach((a) => a.addEventListener("click", () => toggleMenu(false)));
    document.addEventListener("keydown", (e) => { if (e.key === "Escape") toggleMenu(false); });
  }

  /* ---------- 2. Header qui se resserre au scroll ---------- */
  const header = document.querySelector(".header");
  const onScroll = () => header && header.classList.toggle("is-scrolled", window.scrollY > 30);
  onScroll();
  window.addEventListener("scroll", onScroll, { passive: true });

  /* ---------- 3. Smooth scroll pour les ancres ---------- */
  document.querySelectorAll('a[href^="#"]').forEach((link) => {
    link.addEventListener("click", (e) => {
      const id = link.getAttribute("href");
      if (id.length < 2) return;
      const target = document.querySelector(id);
      if (!target) return;
      e.preventDefault();
      const offset = (header ? header.offsetHeight : 0) + 16;
      window.scrollTo({ top: target.getBoundingClientRect().top + window.scrollY - offset, behavior: reduceMotion ? "auto" : "smooth" });
    });
  });

  /* ---------- 4. Le mur qui se monte (hero accueil) ---------- */
  const wall = document.querySelector(".wall");
  if (wall) {
    const rows = 8, perRow = 6, step = reduceMotion ? 0 : 45;
    const tones = ["#B4532F", "#A94B29", "#BE6038", "#9E4524", "#C26B43", "#B0502D"];
    let n = 0;
    for (let r = 0; r < rows; r++) {
      const row = document.createElement("div");
      row.className = "wall__row";
      for (let b = 0; b < perRow; b++) {
        const brick = document.createElement("span");
        brick.className = "brick";
        brick.style.setProperty("--c", tones[Math.floor(Math.random() * tones.length)]);
        brick.style.setProperty("--d", `${(n++ * step) / 1000 + 0.3}s`);
        row.appendChild(brick);
      }
      wall.appendChild(row);
    }
    // Le toit, la porte et la note arrivent quand la dernière brique est posée
    const scene = document.querySelector(".wall-scene");
    if (scene) scene.style.setProperty("--roof-delay", `${(n * step) / 1000 + 0.6}s`);
  }

  /* ---------- 5. Apparition douce des sections ---------- */
  const reveals = document.querySelectorAll(".reveal");
  if ("IntersectionObserver" in window && !reduceMotion) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) { entry.target.classList.add("is-visible"); io.unobserve(entry.target); }
      });
    }, { threshold: 0.15, rootMargin: "0px 0px -40px 0px" });
    reveals.forEach((el) => io.observe(el));
  } else {
    reveals.forEach((el) => el.classList.add("is-visible"));
  }

  /* ---------- 6. Compteurs animés ---------- */
  const counters = document.querySelectorAll("[data-count]");
  const animateCount = (el) => {
    const end = parseInt(el.dataset.count, 10);
    const suffix = el.dataset.suffix || "";
    if (reduceMotion) { el.textContent = end + suffix; return; }
    const duration = 1600, start = performance.now();
    const tick = (now) => {
      const p = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - p, 3);
      el.textContent = Math.round(end * eased).toLocaleString("fr-FR") + suffix;
      if (p < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  };
  if (counters.length && "IntersectionObserver" in window) {
    const co = new IntersectionObserver((entries) => {
      entries.forEach((e) => { if (e.isIntersecting) { animateCount(e.target); co.unobserve(e.target); } });
    }, { threshold: 0.6 });
    counters.forEach((c) => co.observe(c));
  }

  /* ---------- 7. Curseur avant / après ---------- */
  document.querySelectorAll(".ba").forEach((ba) => {
    const range = ba.querySelector(".ba__range");
    if (!range) return;
    const update = () => ba.style.setProperty("--pos", `${range.value}%`);
    range.addEventListener("input", update);
    update();
    // Petit « coucou » pour montrer que ça bouge
    if (!reduceMotion && "IntersectionObserver" in window) {
      const hint = new IntersectionObserver((entries) => {
        if (!entries[0].isIntersecting) return;
        hint.disconnect();
        const frames = [50, 30, 70, 50];
        frames.forEach((v, i) => setTimeout(() => { range.value = v; update(); }, 400 + i * 450));
      }, { threshold: 0.6 });
      hint.observe(ba);
      ba.style.transition = "none";
      ba.querySelector(".ba__before").style.transition = "clip-path .45s ease";
      ba.querySelector(".ba__handle").style.transition = "left .45s ease";
      range.addEventListener("pointerdown", () => {
        ba.querySelector(".ba__before").style.transition = "none";
        ba.querySelector(".ba__handle").style.transition = "none";
      });
    }
  });

  /* ---------- 8. Filtres des réalisations ---------- */
  const filters = document.querySelectorAll(".filter");
  const projects = document.querySelectorAll(".project");
  filters.forEach((btn) => {
    btn.addEventListener("click", () => {
      filters.forEach((f) => { f.classList.remove("is-active"); f.setAttribute("aria-pressed", "false"); });
      btn.classList.add("is-active");
      btn.setAttribute("aria-pressed", "true");
      const cat = btn.dataset.filter;
      projects.forEach((p) => p.classList.toggle("is-hidden", cat !== "all" && p.dataset.cat !== cat));
    });
  });

  /* ---------- 9. Horaires : surligner le jour actuel ---------- */
  const today = new Date().getDay(); // 0 = dimanche
  document.querySelectorAll(".hours tr[data-day]").forEach((tr) => {
    if (tr.dataset.day.split(",").includes(String(today))) tr.classList.add("is-today");
  });

  /* ---------- 10. Formulaire de devis (validation + Formspree) ---------- */
  const form = document.getElementById("devis-form");
  if (form) {
    const status = form.querySelector(".form-status");
    const setError = (field, msg) => {
      const wrap = field.closest(".field");
      if (!wrap) return;
      wrap.classList.toggle("has-error", !!msg);
      const err = wrap.querySelector(".field__error");
      if (err) err.textContent = msg || "";
      field.setAttribute("aria-invalid", msg ? "true" : "false");
    };
    const emailOk = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v);
    const phoneOk = (v) => /^(?:\+33\s?|0)[1-9](?:[\s.-]?\d{2}){4}$/.test(v.trim());

    const validate = () => {
      let ok = true;
      form.querySelectorAll("[required]").forEach((f) => {
        let msg = "";
        if (!f.value.trim()) msg = "Ce champ est requis.";
        else if (f.type === "email" && !emailOk(f.value)) msg = "Adresse e-mail invalide.";
        else if (f.type === "tel" && !phoneOk(f.value)) msg = "Numéro de téléphone invalide (ex : 06 12 34 56 78).";
        setError(f, msg);
        if (msg) ok = false;
      });
      return ok;
    };

    form.querySelectorAll("input, textarea, select").forEach((f) => {
      f.addEventListener("blur", () => { if (f.hasAttribute("required")) validate(); });
    });

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      status.className = "form-status";
      if (!validate()) {
        const firstErr = form.querySelector(".has-error input, .has-error textarea, .has-error select");
        if (firstErr) firstErr.focus();
        return;
      }
      const btn = form.querySelector('button[type="submit"]');
      const label = btn.innerHTML;
      btn.disabled = true;
      btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Envoi en cours…';
      try {
        const res = await fetch(form.action, { method: "POST", body: new FormData(form), headers: { Accept: "application/json" } });
        if (!res.ok) throw new Error();
        form.reset();
        status.textContent = "Merci ! Votre demande est bien arrivée. Julien vous rappelle sous 48 h ouvrées.";
        status.classList.add("is-ok");
      } catch {
        status.textContent = "Oups, l'envoi n'a pas fonctionné. Appelez-nous directement au 05 61 35 42 18.";
        status.classList.add("is-err");
      } finally {
        btn.disabled = false;
        btn.innerHTML = label;
      }
    });
  }

  /* ---------- 11. Année automatique dans le footer ---------- */
  document.querySelectorAll("[data-year]").forEach((el) => (el.textContent = new Date().getFullYear()));

  /* ---------- 12. Image cassée : on garde un fond chaleureux ---------- */
  document.querySelectorAll("img").forEach((img) => {
    img.addEventListener("error", () => { img.style.opacity = "0"; }, { once: true });
  });
});
