const state = {
  mathMode: "dedupe",
  sampleTrace: null,
  artifacts: null,
  activeArtifactKey: "caseStudy",
};

function escHtml(str) {
  return String(str)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function renderInlineMd(text) {
  let out = escHtml(text);
  out = out.replace(/`([^`]+)`/g, "<code>$1</code>");
  out = out.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  out = out.replace(/\*([^*]+)\*/g, "<em>$1</em>");
  out = out.replace(/\[([^\]]+)\]\((https?:\/\/[^)]+)\)/g, '<a href="$2" target="_blank" rel="noreferrer">$1</a>');
  return out;
}

function renderMarkdown(md) {
  const lines = md.split("\n");
  const html = [];
  const toc = [];
  let inCode = false;
  let codeLines = [];
  let inList = false;
  let inTable = false;
  let tableRows = [];

  const flushList = () => {
    if (inList) {
      html.push("</ul>");
      inList = false;
    }
  };
  const flushTable = () => {
    if (!inTable || tableRows.length === 0) return;
    const [head, ...body] = tableRows;
    const filteredBody = body.filter((r) => !r.every((c) => /^[:\-\s]+$/.test(c)));
    html.push("<table><thead><tr>");
    for (const c of head) html.push(`<th>${renderInlineMd(c)}</th>`);
    html.push("</tr></thead><tbody>");
    for (const row of filteredBody) {
      html.push("<tr>");
      for (const c of row) html.push(`<td>${renderInlineMd(c)}</td>`);
      html.push("</tr>");
    }
    html.push("</tbody></table>");
    inTable = false;
    tableRows = [];
  };

  for (const line of lines) {
    if (line.startsWith("```")) {
      flushList();
      flushTable();
      if (!inCode) {
        inCode = true;
        codeLines = [];
      } else {
        html.push(`<pre><code>${escHtml(codeLines.join("\n"))}</code></pre>`);
        inCode = false;
      }
      continue;
    }
    if (inCode) {
      codeLines.push(line);
      continue;
    }
    if (line.trim().startsWith("|") && line.trim().endsWith("|")) {
      flushList();
      inTable = true;
      const cells = line.trim().slice(1, -1).split("|").map((c) => c.trim());
      tableRows.push(cells);
      continue;
    }
    flushTable();

    const heading = line.match(/^(#{1,3})\s+(.+)$/);
    if (heading) {
      flushList();
      const level = heading[1].length;
      const title = heading[2].trim();
      const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
      if (level <= 2) toc.push({ level, title, slug });
      html.push(`<h${level} id="${slug}">${renderInlineMd(title)}</h${level}>`);
      continue;
    }
    if (line.startsWith("> ")) {
      flushList();
      html.push(`<blockquote>${renderInlineMd(line.slice(2))}</blockquote>`);
      continue;
    }
    if (/^\s*[-*]\s+/.test(line)) {
      if (!inList) {
        html.push("<ul>");
        inList = true;
      }
      html.push(`<li>${renderInlineMd(line.replace(/^\s*[-*]\s+/, ""))}</li>`);
      continue;
    }
    if (line.trim() === "---") {
      flushList();
      continue;
    }
    flushList();
    if (line.trim().length > 0) {
      html.push(`<p>${renderInlineMd(line)}</p>`);
    }
  }
  flushList();
  flushTable();
  return { html: `<div class="prose-inner">${html.join("\n")}</div>`, toc };
}

function renderWaterfall() {
  const container = document.getElementById("waterfall-rows");
  const bar = document.getElementById("waterfall-accounting");
  if (!state.sampleTrace || !container || !bar) return;

  const { spans, tokenSummary } = state.sampleTrace;
  const maxMs = 420;
  const seenIds = new Set();

  const offsets = [0, 12, 22, 32, 32, 250, 268, 320, 324];
  container.innerHTML = spans
    .map((s, idx) => {
      const key = `${s.traceId}:${s.spanId}`;
      const isDup = seenIds.has(key);
      seenIds.add(key);
      const isClientInDedupe = state.mathMode === "dedupe" && s.kind === "CLIENT";
      const ignored = state.mathMode === "dedupe" && (isDup || isClientInDedupe);
      const dur = s.durationMs ?? 40;
      const leftPct = Math.min(88, ((offsets[idx] ?? idx * 30) / maxMs) * 100);
      const widthPct = Math.max(4, (dur / maxMs) * 100);
      const barCls = s.serviceName === "claude-platform" ? "api" : s.serviceName === "incident-runbook-mcp" ? "mcp" : "";
      const tokIn = s.attributes["gen_ai.usage.input_tokens"] ?? 0;
      const tokOut = s.attributes["gen_ai.usage.output_tokens"] ?? 0;
      const tag = isDup ? " [DUP]" : isClientInDedupe ? " [CLIENT SKIPPED]" : "";

      return `<div class="wf-row ${ignored ? "ignored" : ""}">
        <span class="wf-name" title="${escHtml(s.name)}">${escHtml(s.name)}${tag}</span>
        <div class="wf-track"><div class="wf-bar ${barCls}" style="left:${leftPct}%;width:${Math.min(100 - leftPct, widthPct)}%"></div></div>
        <span class="wf-meta">${dur}ms · ${tokIn + tokOut} tok</span>
      </div>`;
    })
    .join("");

  if (state.mathMode === "dedupe") {
    bar.innerHTML = `<span><strong>Exact Deduplicated Total:</strong> ${tokenSummary.totalTokens.toLocaleString()} tokens (${tokenSummary.inputTokens} in + ${tokenSummary.outputTokens} out)</span>
      <span><strong>Ignored:</strong> ${tokenSummary.duplicatesRemoved} duplicate + ${tokenSummary.clientSpansIgnored} SDK CLIENT span</span>
      <span><strong>Cache Hit Rate:</strong> ${(tokenSummary.cacheHitRate * 100).toFixed(1)}%</span>`;
  } else {
    bar.innerHTML = `<span><strong>Naive Sum (Bug):</strong> ${tokenSummary.naiveSumWouldHaveBeen.toLocaleString()} tokens (overcounts ${(tokenSummary.naiveSumWouldHaveBeen / Math.max(1, tokenSummary.totalTokens)).toFixed(2)}x!)</span>
      <span><strong>Why:</strong> Double-counted CLIENT+SERVER+wrapper spans, retry duplicates &amp; cache_read</span>`;
  }
}

async function apiJson(url, opts = {}) {
  const res = await fetch(url, {
    headers: { "content-type": "application/json" },
    ...opts,
  });
  return res.json();
}

function renderStatusSummary(status) {
  const pill = document.getElementById("status-summary-pill");
  const mini = document.getElementById("course-progress-mini");
  const passed = [1, 2, 3, 4].filter((m) => status.progress?.modules?.[String(m)]?.passed).length;

  if (pill) {
    pill.textContent = `@${status.profile.handle} · ${status.profile.observabilityTrack} · ${passed}/4 modules`;
  }
  if (mini) {
    mini.innerHTML = [1, 2, 3, 4]
      .map((m) => {
        const rec = status.progress?.modules?.[String(m)];
        const cls = rec?.passed ? "badge-pass" : rec ? "badge-fail" : "badge-info";
        const label = rec?.passed ? "PASS" : rec ? "FAIL" : "PENDING";
        return `<div class="mini-progress-item"><span>Module ${m}</span><span class="badge ${cls}">${label}</span></div>`;
      })
      .join("");
  }

  const handleEl = document.getElementById("input-handle");
  const trackEl = document.getElementById("select-track");
  const journalEl = document.getElementById("check-journal");
  if (handleEl) handleEl.value = status.profile.handle;
  if (trackEl) trackEl.value = status.profile.observabilityTrack;
  if (journalEl) journalEl.checked = Boolean(status.profile.journalOptIn);

  if (status.benchmark) renderBench(status.benchmark);
}

function renderDoctor(report) {
  const el = document.getElementById("doctor-results");
  if (!el) return;
  const rows = report.checks
    .map((c) => {
      const cls = c.status === "PASS" ? "badge-pass" : c.status === "FAIL" ? "badge-fail" : "badge-info";
      const fix = c.fix && c.status !== "PASS" ? `<div class="muted">Fix: ${escHtml(c.fix)}</div>` : "";
      return `<tr>
        <td><span class="badge ${cls}">${escHtml(c.status)}</span></td>
        <td><code>${escHtml(c.name)}</code></td>
        <td>${escHtml(c.detail)}${fix}</td>
      </tr>`;
    })
    .join("");
  el.innerHTML = `<table class="results-table"><thead><tr><th>Status</th><th>Probe</th><th>Detail</th></tr></thead><tbody>${rows}</tbody></table>`;
}

function renderChecks(data) {
  const el = document.getElementById("check-results");
  if (!el) return;
  el.innerHTML = data.results
    .map((mod) => {
      const items = mod.checks
        .map((c) => {
          const cls = c.passed ? "badge-pass" : "badge-fail";
          return `<li><span class="badge ${cls}">${c.passed ? "PASS" : "FAIL"}</span> <strong>${escHtml(c.name)}</strong>: ${escHtml(c.detail)}</li>`;
        })
        .join("");
      return `<div class="sub-card">
        <h3>${escHtml(mod.title)} <span class="muted">(${mod.durationMs}ms)</span></h3>
        <ul class="sub-list">${items}</ul>
      </div>`;
    })
    .join("");
}

function renderBench(report) {
  const el = document.getElementById("bench-results");
  if (!el || !report?.variantB) return;
  const a = report.variantA;
  const b = report.variantB;
  const d = report.deltas;
  el.innerHTML = `<div class="bench-grid">
    <div class="stat-tile">
      <div class="stat-label">3-Trial Consistency (pass^3)</div>
      <div class="stat-val">${(b.passHat3 * 100).toFixed(1)}%</div>
      <div class="stat-delta">Variant A: ${(a.passHat3 * 100).toFixed(1)}% (+${d.passHat3DeltaPp} pp)</div>
    </div>
    <div class="stat-tile">
      <div class="stat-label">Tokens per Successful Task</div>
      <div class="stat-val">${b.tokensPerSuccess.toLocaleString()}</div>
      <div class="stat-delta">Variant A: ${a.tokensPerSuccess.toLocaleString()} (${d.tokensPerSuccessPctChange}%)</div>
    </div>
    <div class="stat-tile">
      <div class="stat-label">Prompt Cache Hit Rate</div>
      <div class="stat-val">${(b.avgCacheHitRate * 100).toFixed(1)}%</div>
      <div class="stat-delta">Variant A: ${(a.avgCacheHitRate * 100).toFixed(1)}%</div>
    </div>
    <div class="stat-tile">
      <div class="stat-label">p95 Latency / Injection Guard</div>
      <div class="stat-val">${b.p95LatencyMs} ms</div>
      <div class="stat-delta">${(b.injectionBlockRate * 100).toFixed(0)}% blocked (vs ${(a.injectionBlockRate * 100).toFixed(0)}%)</div>
    </div>
  </div>`;
}

function renderReplays(data) {
  const el = document.getElementById("replay-results");
  if (!el) return;
  el.innerHTML = data.results
    .map(
      (r) => `<div class="sub-card">
        <h3><span class="badge ${r.variantBPassed ? "badge-pass" : "badge-fail"}">${r.variantBPassed ? "PASS" : "FAIL"}</span> ${escHtml(r.title)}</h3>
        <div class="muted">Captured trace: ${r.capturedTokens.toLocaleString()} tok &rarr; Hardened replay: ${r.replayTokens.toLocaleString()} tok</div>
        <ul class="sub-list" style="margin-top:8px">
          <li><strong>Variant A (Broken):</strong> ${escHtml(r.variantAFailures.join("; "))}</li>
          <li><strong>Variant B (Fixed):</strong> All outcome &amp; guardrail assertions passed</li>
        </ul>
      </div>`,
    )
    .join("");
}

function renderStuck(data) {
  const el = document.getElementById("stuck-results");
  if (!el) return;
  el.innerHTML = data.matches
    .map(
      (m) => `<div class="sub-card">
        <h3><code>${escHtml(m.id)}</code> (Module ${m.module})</h3>
        <p class="muted" style="margin:0 0 8px">${escHtml(m.symptom)}</p>
        <ul class="sub-list">
          <li><strong>L1 Nudge:</strong> ${escHtml(m.level1Nudge)}</li>
          <li><strong>L2 Pointer:</strong> ${escHtml(m.level2Pointer)}</li>
          ${data.reveal ? `<li><strong>L3 Fix:</strong> ${escHtml(m.level3Reveal)}</li>` : ""}
        </ul>
      </div>`,
    )
    .join("");
}

function showArtifactPreview() {
  const preview = document.getElementById("showcase-preview");
  if (!preview || !state.artifacts) return;
  preview.textContent = state.artifacts[state.activeArtifactKey] ?? "";
}

function wireEvents() {
  document.querySelectorAll(".tab-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const target = btn.dataset.tab;
      document.querySelectorAll(".tab-btn").forEach((b) => {
        b.classList.toggle("active", b === btn);
        b.setAttribute("aria-selected", b === btn ? "true" : "false");
      });
      document.querySelectorAll(".tab-panel").forEach((p) => {
        const active = p.id === `tab-${target}`;
        p.classList.toggle("active", active);
        p.hidden = !active;
      });
    });
  });

  const themeBtn = document.getElementById("btn-theme-toggle");
  themeBtn?.addEventListener("click", () => {
    const html = document.documentElement;
    const next = html.getAttribute("data-theme") === "dark" ? "light" : "dark";
    html.setAttribute("data-theme", next);
    themeBtn.textContent = next === "dark" ? "Light Theme" : "Dark Theme";
  });

  document.getElementById("btn-math-dedupe")?.addEventListener("click", () => {
    state.mathMode = "dedupe";
    document.getElementById("btn-math-dedupe")?.classList.add("active");
    document.getElementById("btn-math-naive")?.classList.remove("active");
    renderWaterfall();
  });
  document.getElementById("btn-math-naive")?.addEventListener("click", () => {
    state.mathMode = "naive";
    document.getElementById("btn-math-naive")?.classList.add("active");
    document.getElementById("btn-math-dedupe")?.classList.remove("active");
    renderWaterfall();
  });

  document.getElementById("profile-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const res = await apiJson("/api/profile", {
      method: "POST",
      body: JSON.stringify({
        handle: document.getElementById("input-handle").value,
        observabilityTrack: document.getElementById("select-track").value,
        journalOptIn: document.getElementById("check-journal").checked,
      }),
    });
    document.getElementById("profile-save-msg").textContent = res.ok ? "Saved!" : "Error saving";
    const status = await apiJson("/api/status");
    renderStatusSummary(status);
  });

  document.getElementById("btn-run-doctor")?.addEventListener("click", async () => {
    renderDoctor(await apiJson("/api/doctor", { method: "POST" }));
  });

  document.getElementById("btn-check-all")?.addEventListener("click", async () => {
    const res = await apiJson("/api/check", { method: "POST", body: JSON.stringify({ module: "all" }) });
    renderChecks(res);
    renderStatusSummary(await apiJson("/api/status"));
  });

  document.querySelectorAll("[data-check]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const mod = btn.dataset.check;
      const res = await apiJson("/api/check", { method: "POST", body: JSON.stringify({ module: mod }) });
      renderChecks(res);
      renderStatusSummary(await apiJson("/api/status"));
    });
  });

  document.getElementById("btn-run-stuck")?.addEventListener("click", async () => {
    const topic = document.getElementById("select-stuck-topic").value;
    const reveal = document.getElementById("check-stuck-reveal").checked;
    renderStuck(await apiJson("/api/stuck", { method: "POST", body: JSON.stringify({ topic, reveal }) }));
  });

  document.getElementById("btn-run-bench")?.addEventListener("click", async (e) => {
    const btn = e.currentTarget;
    btn.disabled = true;
    renderBench(await apiJson("/api/bench", { method: "POST" }));
    btn.disabled = false;
  });

  document.getElementById("btn-run-replay")?.addEventListener("click", async () => {
    renderReplays(await apiJson("/api/replay", { method: "POST" }));
  });

  document.getElementById("broadcast-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const res = await apiJson("/api/broadcast", {
      method: "POST",
      body: JSON.stringify({
        answers: {
          brokenAssumption: document.getElementById("ans-broken").value,
          metricTradeoff: document.getElementById("ans-tradeoff").value,
          harnessMentalModel: document.getElementById("ans-mental").value,
          hardestBlocker: document.getElementById("ans-blocker").value,
        },
      }),
    });
    state.artifacts = res.artifacts;
    document.getElementById("broadcast-status").textContent = `Saved ${res.filesWritten.length} files to showcase/`;
    showArtifactPreview();
  });

  document.querySelectorAll("[data-artifact]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.activeArtifactKey = btn.dataset.artifact;
      document.querySelectorAll("[data-artifact]").forEach((b) => b.classList.toggle("active", b === btn));
      showArtifactPreview();
    });
  });

  document.getElementById("btn-copy-showcase")?.addEventListener("click", async () => {
    const text = document.getElementById("showcase-preview")?.textContent ?? "";
    if (navigator.clipboard && text) await navigator.clipboard.writeText(text);
  });
}

async function boot() {
  wireEvents();
  const [course, status] = await Promise.all([apiJson("/api/course"), apiJson("/api/status")]);
  state.sampleTrace = course.sampleTrace;
  renderWaterfall();

  const { html, toc } = renderMarkdown(course.markdown || "# Course Loading");
  document.getElementById("course-reader-content").innerHTML = html;
  document.getElementById("course-toc").innerHTML = toc
    .map((t) => `<li style="padding-left:${t.level === 2 ? "8px" : "0"}"><a href="#${t.slug}">${escHtml(t.title)}</a></li>`)
    .join("");

  renderStatusSummary(status);
  // Pre-populate stuck diagnostics and helpful starting drafts without writing disk artifacts
  renderStuck(await apiJson("/api/stuck", { method: "POST", body: JSON.stringify({ reveal: false }) }));
  const brokenEl = document.getElementById("ans-broken");
  const tradeoffEl = document.getElementById("ans-tradeoff");
  const mentalEl = document.getElementById("ans-mental");
  const blockerEl = document.getElementById("ans-blocker");
  if (brokenEl && !brokenEl.value) {
    brokenEl.value =
      "I assumed naive tail truncation and prompt warnings would hold up on noisy logs; traces showed raw 25KB ANSI stacks caused silent retry thrash and unescaped log text bypassed safety intent.";
  }
  if (tradeoffEl && !tradeoffEl.value) {
    tradeoffEl.value =
      "Co-locating SQLite FTS5/BM25 with prefix-preserving compaction pushed pass^3 from 1.9% to 100% while cutting tokens/success by 99% (82,207 -> 787) and keeping prompt cache hit rate at 75.2%.";
  }
  if (mentalEl && !mentalEl.value) {
    mentalEl.value =
      "Composing Pi extensions cleanly separated domain tools, wrapTool ACI sanitizers, and ToolPark human approval gates so Durable Objects hibernate at zero cost during operator sign-off.";
  }
  if (blockerEl && !blockerEl.value) {
    blockerEl.value =
      "Fixing Claude trace 2x token counting across SDK CLIENT and claude-platform SERVER spans plus widening FTS5 line extraction so noisy stack frames never chop error codes mid-line.";
  }
}

void boot();
