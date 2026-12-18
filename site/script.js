(() => {
  const root = document.documentElement;
  const saved = localStorage.getItem("pae-theme");
  if (saved) root.dataset.theme = saved;
  else if (window.matchMedia("(prefers-color-scheme: dark)").matches) root.dataset.theme = "dark";

  document.getElementById("theme-toggle")?.addEventListener("click", () => {
    const next = root.dataset.theme === "dark" ? "light" : "dark";
    root.dataset.theme = next;
    localStorage.setItem("pae-theme", next);
  });

  // Trace demo: naive sum vs deduplicated total (values from the course's sample trace).
  const totals = { naive: 6375, exact: 1345 };
  const trace = document.getElementById("trace-demo");
  const out = document.getElementById("trace-total");
  const fmt = (n) => n.toLocaleString("en-US");
  let shown = totals.exact;
  const animateTo = (target) => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) { shown = target; out.textContent = fmt(target); return; }
    const from = shown, start = performance.now(), dur = 450;
    const tick = (t) => {
      const p = Math.min(1, (t - start) / dur);
      shown = Math.round(from + (target - from) * (1 - Math.pow(1 - p, 3)));
      out.textContent = fmt(shown);
      if (p < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  };
  trace?.querySelectorAll(".seg-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const mode = btn.dataset.mode;
      trace.dataset.mode = mode;
      trace.querySelectorAll(".seg-btn").forEach((b) => {
        const on = b === btn;
        b.classList.toggle("on", on);
        b.setAttribute("aria-pressed", String(on));
      });
      animateTo(totals[mode]);
    });
  });
  if (trace) trace.dataset.mode = "exact";

  // Scroll reveal
  const targets = document.querySelectorAll(".skills article, .modules li, .ship > *, .coach > *, .results, .faq details");
  targets.forEach((el) => el.classList.add("reveal"));
  if ("IntersectionObserver" in window) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } });
    }, { threshold: 0.12 });
    targets.forEach((el) => io.observe(el));
  } else {
    targets.forEach((el) => el.classList.add("in"));
  }
})();
