const REPO_ISSUES_URL = "https://github.com/meirdick/harness-engineering/issues/new";

const STAGES = [
  {
    id: 0,
    key: "stage-0",
    shortTitle: "Setup (Stage 0)",
    title: "Setup Prerequisite (Stage 0)",
    headingMatch: /^##\s+Stage 0/i,
    tools: ["Node 22+", "npm run init", "npm run doctor"],
    steps: [
      { id: "s0-init", label: "Save local profile (npm run init)", auto: "profile" },
      { id: "s0-doctor", label: "Pass environment check (run by npm run init / doctor)", auto: "step" },
    ],
  },
  {
    id: 1,
    key: "module-1",
    shortTitle: "Module 1: Action & Pi Mini-Agent",
    title: "Module 1: Action Surface, Trust Boundaries, and Your First Traced Pi Mini-Agent",
    headingMatch: /^##\s+Module 1/i,
    tools: ["Pi Durable", "ToolPark", "Promptfoo"],
    steps: [
      { id: "m1-read", label: "Read lesson & inspect Pi extension files" },
      { id: "m1-lab", label: "Build ACI guardrails & traced Pi mini-agent" },
      { id: "m1-check", label: "Pass Module 1 automated check (npm run check -- 1)", auto: "module:1" },
    ],
  },
  {
    id: 2,
    key: "module-2",
    shortTitle: "Module 2: State, Search & Tracing",
    title: "Module 2: State Substrate — Context Injection, Compaction, Persistence, and Edge Tracing",
    headingMatch: /^##\s+Module 2/i,
    tools: ["Durable Objects", "SQLite FTS5", "Cloudflare OTLP"],
    steps: [
      { id: "m2-read", label: "Read lesson & build FTS5 + prefix-safe compactor" },
      { id: "m2-bench", label: "Run 120-trial A/B benchmark (npm run eval:bench)", auto: "step" },
      { id: "m2-check", label: "Pass Module 2 automated check (npm run check -- 2)", auto: "module:2" },
    ],
  },
  {
    id: 3,
    key: "module-3",
    shortTitle: "Module 3: Tracing & Token Math",
    title: "Module 3: Cross-Boundary Tracing, Token Math, and Tool Context",
    headingMatch: /^##\s+Module 3/i,
    tools: ["Claude Traces", "MCP SEP-414", "Token Deduplication"],
    steps: [
      { id: "m3-read", label: "Read lesson & build SEP-414 extractor + token math" },
      { id: "m3-waterfall", label: "Compare Deduplicated vs. Naive Sum on trace waterfall" },
      { id: "m3-check", label: "Pass Module 3 automated check (npm run check -- 3)", auto: "module:3" },
    ],
  },
  {
    id: 4,
    key: "module-4",
    shortTitle: "Module 4: The Harness Ratchet",
    title: "Module 4: The Harness Ratchet — Production Traces to Automated CI Gates",
    headingMatch: /^##\s+Module 4/i,
    tools: ["Braintrust / Langfuse", "GitHub Actions"],
    steps: [
      { id: "m4-read", label: "Read lesson & build Braintrust scorers + OTLP target" },
      { id: "m4-replay", label: "Replay 3 captured failure traces (npm run eval:replay)", auto: "step" },
      { id: "m4-check", label: "Pass Module 4 automated check (npm run check -- 4)", auto: "module:4" },
    ],
  },
  {
    id: 5,
    key: "capstone",
    shortTitle: "Capstone: Working Demo",
    title: "Capstone: Compile Working Demo, Verify & Defend Architecture",
    headingMatch: /^##\s+Capstone/i,
    tools: ["Verification Gate", "npm run capstone", "showcase/index.html"],
    steps: [
      { id: "cap-gate", label: "Pass full verification gate (Modules 1–4)" },
      { id: "m4-broadcast", label: "Compile interactive showcase/index.html + case study (npm run capstone)", auto: "step" },
      { id: "cap-rubric", label: "Explain one failure end to end (docs/RUBRIC.md)" },
    ],
  },
];

const state = {
  activeStage: 0,
  mathMode: "dedupe",
  sampleTrace: null,
  status: null,
  stageMarkdown: {},
  overviewMarkdown: "",
  profileFormDirty: false,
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
  out = out.replace(/!\[([^\]]*)\]\(([^)]+)\)/g, (_m, alt, rawSrc) => {
    const cleanSrc = rawSrc.replace(/^(?:\.\/)?(?:docs\/)?assets\//, "/assets/");
    return `<figure class="prose-figure"><img src="${cleanSrc}" alt="${alt}" loading="lazy" /></figure>`;
  });
  out = out.replace(/`([^`]+)`/g, "<code>$1</code>");
  out = out.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  out = out.replace(/\*([^*]+)\*/g, "<em>$1</em>");
  out = out.replace(
    /\[([^\]]+)\]\((https?:\/\/[^)]+)\)/g,
    '<a href="$2" target="_blank" rel="noreferrer">$1</a>',
  );
  return out;
}

function slugifyHeading(text) {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function renderMarkdown(md, opts = {}) {
  const keepH2 = Boolean(opts.keepH2);
  const lines = md.split("\n");
  const html = [];
  let inCode = false;
  let codeIndent = 0;
  let codeInsideList = false;
  let codeLines = [];
  let inList = false;
  let inOrdered = false;
  let inTable = false;
  let tableRows = [];
  let inQuote = false;
  let quoteLines = [];
  let inDetails = false;
  let detailsSummary = "";
  let detailsLines = [];

  const flushLists = () => {
    if (inList) {
      html.push("</ul>");
      inList = false;
    }
    if (inOrdered) {
      html.push("</ol>");
      inOrdered = false;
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
  const flushQuote = () => {
    if (!inQuote || quoteLines.length === 0) return;
    const paragraphs = [];
    let current = [];
    for (const ql of quoteLines) {
      if (ql.trim() === "") {
        if (current.length > 0) {
          paragraphs.push(`<p>${current.map((l) => renderInlineMd(l)).join("<br>")}</p>`);
          current = [];
        }
      } else {
        current.push(ql);
      }
    }
    if (current.length > 0) {
      paragraphs.push(`<p>${current.map((l) => renderInlineMd(l)).join("<br>")}</p>`);
    }
    html.push(`<blockquote>${paragraphs.join("")}</blockquote>`);
    inQuote = false;
    quoteLines = [];
  };

  for (const line of lines) {
    const trimmed = line.trim();
    const trimmedStart = line.trimStart();
    const indent = line.length - trimmedStart.length;

    if (!inCode && !inDetails && trimmed === "<details>") {
      flushLists();
      flushTable();
      flushQuote();
      inDetails = true;
      detailsSummary = "Sidebar";
      detailsLines = [];
      continue;
    }
    if (inDetails) {
      if (trimmed === "</details>") {
        const innerHtml = renderMarkdown(detailsLines.join("\n"), { keepH2: true, unwrap: true });
        html.push(
          `<details class="sidebar-card"><summary class="sidebar-summary">${renderInlineMd(detailsSummary)}</summary><div class="sidebar-body">${innerHtml}</div></details>`,
        );
        inDetails = false;
        detailsSummary = "";
        detailsLines = [];
        continue;
      }
      const sumMatch = trimmed.match(/^<summary>(?:<strong>)?(.+?)(?:<\/strong>)?<\/summary>$/i);
      if (sumMatch && detailsLines.length === 0) {
        detailsSummary = sumMatch[1].trim();
        continue;
      }
      detailsLines.push(line);
      continue;
    }

    if (trimmedStart.startsWith("```")) {
      flushTable();
      flushQuote();
      if (!inCode) {
        inCode = true;
        codeIndent = indent;
        codeInsideList = indent >= 2 && (inList || inOrdered);
        if (!codeInsideList) flushLists();
        codeLines = [];
      } else {
        const dedented = codeLines
          .map((l) => (l.startsWith(" ".repeat(codeIndent)) ? l.slice(codeIndent) : l))
          .join("\n");
        const block = `<pre><code>${escHtml(dedented)}</code></pre>`;
        if (codeInsideList && html.length > 0 && html[html.length - 1].endsWith("</li>")) {
          html[html.length - 1] = `${html[html.length - 1].slice(0, -5)}${block}</li>`;
        } else {
          html.push(block);
        }
        inCode = false;
        codeInsideList = false;
      }
      continue;
    }
    if (inCode) {
      codeLines.push(line);
      continue;
    }
    if (trimmed.startsWith("> ") || trimmed === ">") {
      flushLists();
      flushTable();
      inQuote = true;
      quoteLines.push(trimmed === ">" ? "" : trimmed.slice(2));
      continue;
    }
    flushQuote();

    if (trimmed.startsWith("|") && trimmed.endsWith("|")) {
      flushLists();
      inTable = true;
      const cells = trimmed.slice(1, -1).split("|").map((c) => c.trim());
      tableRows.push(cells);
      continue;
    }
    flushTable();

    const heading = line.match(/^(#{1,4})\s+(.+)$/);
    if (heading) {
      flushLists();
      const level = heading[1].length;
      const title = heading[2].trim();
      if (level === 2 && !keepH2) continue;
      const idAttr = level === 2 ? ` id="guide-${slugifyHeading(title)}"` : "";
      html.push(`<h${level}${idAttr}>${renderInlineMd(title)}</h${level}>`);
      continue;
    }
    if (/^\s*[-*]\s+/.test(line)) {
      if (inOrdered) {
        html.push("</ol>");
        inOrdered = false;
      }
      if (!inList) {
        html.push("<ul>");
        inList = true;
      }
      html.push(`<li>${renderInlineMd(line.replace(/^\s*[-*]\s+/, ""))}</li>`);
      continue;
    }
    if (/^\s*\d+\.\s+/.test(line)) {
      if (inList) {
        html.push("</ul>");
        inList = false;
      }
      if (!inOrdered) {
        html.push("<ol>");
        inOrdered = true;
      }
      html.push(`<li>${renderInlineMd(line.replace(/^\s*\d+\.\s+/, ""))}</li>`);
      continue;
    }
    if (trimmed === "---") {
      flushLists();
      continue;
    }
    if (indent >= 2 && (inList || inOrdered) && trimmed.length > 0 && html.length > 0 && html[html.length - 1].endsWith("</li>")) {
      html[html.length - 1] = `${html[html.length - 1].slice(0, -5)}<br>${renderInlineMd(trimmed)}</li>`;
      continue;
    }
    if (trimmed.length === 0) {
      continue;
    }
    flushLists();
    html.push(`<p>${renderInlineMd(line)}</p>`);
  }
  flushLists();
  flushTable();
  flushQuote();
  if (opts.unwrap) return html.join("\n");
  return `<div class="prose-inner">${html.join("\n")}</div>`;
}

function splitCourseByStage(markdown) {
  const sections = {};
  const lines = markdown.split("\n");
  let currentStageId = null;
  let buffer = [];
  const preamble = [];

  const flush = () => {
    if (currentStageId !== null) {
      sections[currentStageId] = buffer.join("\n").trim();
    }
  };

  for (const line of lines) {
    if (/^##\s+/.test(line)) {
      const matched = STAGES.find((s) => s.headingMatch.test(line));
      flush();
      currentStageId = matched ? matched.id : null;
      buffer = matched ? [line] : [];
      continue;
    }
    if (currentStageId !== null) {
      buffer.push(line);
    } else if (!/^#\s+/.test(line)) {
      preamble.push(line);
    }
  }
  flush();
  const intro = preamble.join("\n").trim();
  if (intro && sections[0]) {
    sections[0] = `${intro}\n\n---\n\n${sections[0]}`;
  }
  return sections;
}

function renderFieldGuide() {
  const content = document.getElementById("guide-content");
  const toc = document.getElementById("guide-toc-list");
  if (!content) return;
  if (!state.overviewMarkdown) {
    content.innerHTML = `<p class="muted">Field Guide file (<code>docs/AGENT-SYSTEMS-OVERVIEW.md</code>) not found.</p>`;
    return;
  }
  content.innerHTML = renderMarkdown(state.overviewMarkdown, { keepH2: true });
  if (toc) {
    const headings = Array.from(content.querySelectorAll("h2[id]"));
    toc.innerHTML = headings
      .map((h) => `<li><a href="#${escHtml(h.id)}">${escHtml(h.textContent || "")}</a></li>`)
      .join("");
  }
}

function issueUrlForStage(stage) {
  const query = new URLSearchParams({
    template: "course_feedback.md",
    title: `[Feedback]: ${stage.shortTitle}`,
    body: `### Stage / Module\n${stage.title}\n\n### What was confusing or broken?\n\n`,
  });
  return `${REPO_ISSUES_URL}?${query.toString()}`;
}

async function apiJson(url, opts = {}) {
  const res = await fetch(url, {
    headers: { "content-type": "application/json" },
    ...opts,
  });
  let data = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }
  if (!res.ok) {
    throw new Error(data?.error || `Request failed (${res.status})`);
  }
  return data;
}

function renderErrorInto(el, err) {
  if (!el) return;
  const msg = err instanceof Error ? err.message : String(err);
  el.innerHTML = `<div class="sub-card" style="border-color:var(--fail)"><span class="badge badge-fail">ERROR</span> ${escHtml(msg)}</div>`;
}

function isStepDone(step) {
  const saved = state.status?.progress?.completedSteps ?? {};
  if (saved[step.id]) return true;
  if (step.auto === "profile") return Boolean(state.status?.profileInitialized);
  if (step.auto?.startsWith("module:")) {
    const modId = step.auto.split(":")[1];
    return Boolean(state.status?.progress?.modules?.[modId]?.passed);
  }
  return false;
}

function isStepAutoLocked(step) {
  return step.auto === "profile" || Boolean(step.auto?.startsWith("module:"));
}

function computeProgressSummary() {
  let totalSteps = 0;
  let doneSteps = 0;
  let completedStages = 0;
  let autoChecksPassed = 0;
  let autoChecksTotal = 0;

  const perStage = STAGES.map((stage) => {
    const stageDone = stage.steps.filter((s) => isStepDone(s)).length;
    const stageTotal = stage.steps.length;
    totalSteps += stageTotal;
    doneSteps += stageDone;

    const modRec = stage.id >= 1 && stage.id <= 4 ? state.status?.progress?.modules?.[String(stage.id)] : null;
    if (modRec?.checks) {
      autoChecksTotal += modRec.checks.length;
      autoChecksPassed += modRec.checks.filter((c) => c.passed).length;
    }

    const passed = stage.id === 0 || stage.id === 5 ? stageDone === stageTotal : Boolean(modRec?.passed);
    if (passed) completedStages += 1;

    const status = passed ? "completed" : stageDone > 0 ? "in_progress" : "not_started";
    return { stage, stageDone, stageTotal, passed, status, modRec };
  });

  const pct = totalSteps > 0 ? Math.round((doneSteps / totalSteps) * 100) : 0;
  return { totalSteps, doneSteps, pct, completedStages, autoChecksPassed, autoChecksTotal, perStage };
}

function stagePassed(stageId) {
  if (!state.status) return false;
  if (stageId === 0 || stageId === 5) return STAGES[stageId].steps.every((s) => isStepDone(s));
  return Boolean(state.status.progress?.modules?.[String(stageId)]?.passed);
}

function recommendedStage() {
  for (const s of STAGES) {
    if (!stagePassed(s.id)) return s.id;
  }
  return STAGES.length - 1;
}

async function toggleStep(stepId, completed) {
  try {
    const res = await apiJson("/api/progress/step", {
      method: "POST",
      body: JSON.stringify({ stepId, completed }),
    });
    if (res.ok && state.status) {
      state.status.progress = res.progress;
      renderStatusSummary(state.status);
      updateStageBanner();
    }
  } catch (err) {
    console.error("Failed to save step:", err);
  }
}

function syncInlineStageChecklist() {
  const stage = STAGES[state.activeStage];
  if (!stage) return;
  document.querySelectorAll("[data-inline-step]").forEach((cb) => {
    const step = stage.steps.find((s) => s.id === cb.dataset.inlineStep);
    if (!step) return;
    const done = isStepDone(step);
    cb.checked = done;
    const item = cb.closest(".checklist-item");
    if (item) item.classList.toggle("done", done);
  });
}

function switchTab(target) {
  document.querySelectorAll(".tab-btn").forEach((b) => {
    const on = b.dataset.tab === target;
    b.classList.toggle("active", on);
    b.setAttribute("aria-selected", on ? "true" : "false");
  });
  document.querySelectorAll(".tab-panel").forEach((p) => {
    const active = p.id === `tab-${target}`;
    p.classList.toggle("active", active);
    p.hidden = !active;
  });
  if (target === "journey") {
    syncInlineStageChecklist();
    updateStageBanner();
  }
  if (target === "live" && !state.lastLiveDemo) {
    void executeLiveDemoInUi();
  }
}

function renderStatusSummary(status) {
  state.status = status;
  const summary = computeProgressSummary();
  const pill = document.getElementById("status-summary-pill");
  if (pill) {
    pill.textContent = `@${status.profile.handle} · ${summary.pct}% (${summary.doneSteps}/${summary.totalSteps})`;
  }

  const railFill = document.getElementById("rail-progress-fill");
  const railLabel = document.getElementById("rail-progress-label");
  if (railFill) railFill.style.width = `${summary.pct}%`;
  if (railLabel) railLabel.textContent = `${summary.pct}% complete (${summary.doneSteps}/${summary.totalSteps})`;

  const agentBadge = document.getElementById("rail-agent-badge");
  if (agentBadge) {
    agentBadge.textContent = status.coach?.preferredAgent || status.profile?.preferredAgent || "claude";
  }

  if (!state.profileFormDirty) {
    const handleEl = document.getElementById("input-handle");
    const agentEl = document.getElementById("select-agent");
    const trackEl = document.getElementById("select-track");
    const journalEl = document.getElementById("check-journal");
    if (handleEl) handleEl.value = status.profile.handle;
    if (agentEl) agentEl.value = status.coach?.preferredAgent || status.profile.preferredAgent || "claude";
    if (trackEl) trackEl.value = status.profile.observabilityTrack;
    if (journalEl) journalEl.checked = Boolean(status.profile.journalOptIn);
  }

  const showcaseLink = document.getElementById("live-open-showcase");
  if (showcaseLink) {
    showcaseLink.hidden = !status.showcaseCompiled;
  }

  if (status.benchmark) renderBenchInto(document.getElementById("bench-results"), status.benchmark);
  renderStageNav();
  renderProgressView();
  syncInlineStageChecklist();
}

function renderStageNav() {
  const list = document.getElementById("stage-nav-list");
  if (!list) return;
  const rec = recommendedStage();
  const { perStage } = computeProgressSummary();

  list.innerHTML = perStage
    .map(({ stage, stageDone, stageTotal, passed }) => {
      const isActive = stage.id === state.activeStage;
      const badgeCls = passed ? "badge-pass" : stage.id === rec ? "badge-warn" : "badge-info";
      const badgeText = passed ? "Done" : `${stageDone}/${stageTotal}`;
      return `<li>
        <button type="button" class="stage-nav-btn ${isActive ? "active" : ""}" data-stage="${stage.id}">
          <span class="stage-nav-label">${escHtml(stage.shortTitle)}</span>
          <span class="badge ${badgeCls}">${badgeText}</span>
        </button>
      </li>`;
    })
    .join("");

  list.querySelectorAll("[data-stage]").forEach((btn) => {
    btn.addEventListener("click", () => {
      selectStage(Number(btn.dataset.stage));
    });
  });
}

function renderProgressView() {
  const headline = document.getElementById("progress-headline");
  const fill = document.getElementById("overall-progress-fill");
  const statsEl = document.getElementById("progress-stats-grid");
  const cardsEl = document.getElementById("progress-stage-cards");
  const continueBtn = document.getElementById("btn-continue-next");
  if (!headline || !fill || !statsEl || !cardsEl) return;

  const summary = computeProgressSummary();
  const nextId = recommendedStage();
  const nextStage = STAGES[nextId] ?? STAGES[0];
  const updatedAt = state.status?.progress?.updatedAt
    ? new Date(state.status.progress.updatedAt).toLocaleString()
    : "Not yet started";

  headline.textContent = `${summary.pct}% Complete (${summary.doneSteps} of ${summary.totalSteps} steps)`;
  fill.style.width = `${summary.pct}%`;

  if (continueBtn) {
    continueBtn.textContent =
      summary.pct === 100 ? "Review Final Stage →" : `Continue: ${nextStage.shortTitle} →`;
    continueBtn.onclick = () => {
      switchTab("journey");
      selectStage(nextId);
    };
  }

  statsEl.innerHTML = `
    <div class="stat-tile">
      <div class="stat-label">Stages Completed</div>
      <div class="stat-val">${summary.completedStages} / ${STAGES.length}</div>
      <div class="stat-delta">Setup + Modules 1–4 + Capstone</div>
    </div>
    <div class="stat-tile">
      <div class="stat-label">Checklist Steps</div>
      <div class="stat-val">${summary.doneSteps} / ${summary.totalSteps}</div>
      <div class="stat-delta">Persisted in .course/progress.json</div>
    </div>
    <div class="stat-tile">
      <div class="stat-label">Automated Checks</div>
      <div class="stat-val">${summary.autoChecksPassed} / ${summary.autoChecksTotal || "—"}</div>
      <div class="stat-delta">${summary.autoChecksTotal ? "From recorded check runs" : "Run a check to record"}</div>
    </div>
    <div class="stat-tile">
      <div class="stat-label">Last Updated</div>
      <div class="stat-val" style="font-size:15px;line-height:1.4">${escHtml(updatedAt)}</div>
      <div class="stat-delta">Track: ${escHtml(state.status?.profile?.observabilityTrack ?? "braintrust")}</div>
    </div>`;

  cardsEl.innerHTML = summary.perStage
    .map(({ stage, stageDone, stageTotal, passed, status, modRec }) => {
      const pct = Math.round((stageDone / stageTotal) * 100);
      const badgeCls =
        status === "completed" ? "badge-pass" : status === "in_progress" ? "badge-warn" : "badge-info";
      const badgeLabel =
        status === "completed" ? "Completed" : status === "in_progress" ? "In Progress" : "Not Started";

      const checklistHtml = stage.steps
        .map((step) => {
          const checked = isStepDone(step);
          const locked = isStepAutoLocked(step);
          return `<li class="checklist-item ${checked ? "done" : ""}">
            <label class="checklist-label">
              <input type="checkbox" data-step-toggle="${escHtml(step.id)}" ${checked ? "checked" : ""} ${locked ? "disabled" : ""} />
              <span>${escHtml(step.label)}</span>
              ${locked ? '<span class="muted checklist-tag">(auto-verified)</span>' : ""}
            </label>
          </li>`;
        })
        .join("");

      let autoChecksHtml = "";
      if (modRec?.checks?.length) {
        const checkedTime = new Date(modRec.checkedAt).toLocaleString();
        autoChecksHtml = `<div class="progress-auto-box">
          <div class="progress-auto-head">
            <strong>Last Automated Check</strong>
            <span class="muted">${escHtml(checkedTime)} · ${modRec.durationMs}ms</span>
          </div>
          <ul class="sub-list">
            ${modRec.checks
              .map(
                (c) =>
                  `<li><span class="badge ${c.passed ? "badge-pass" : "badge-fail"}">${c.passed ? "PASS" : "FAIL"}</span> <strong>${escHtml(c.name)}</strong>: ${escHtml(c.detail)}</li>`,
              )
              .join("")}
          </ul>
        </div>`;
      } else if (stage.id >= 1 && stage.id <= 4) {
        autoChecksHtml = `<div class="progress-auto-box muted">No automated check recorded yet for Module ${stage.id}.</div>`;
      }

      return `<article class="panel progress-stage-card ${passed ? "is-done" : ""}">
        <div class="panel-head">
          <div>
            <div class="progress-card-title-row">
              <h3 class="panel-title">${escHtml(stage.title)}</h3>
              <span class="badge ${badgeCls}">${badgeLabel}</span>
            </div>
            <div class="progress-mini-bar-row">
              <div class="progress-bar-track"><div class="progress-bar-fill" style="width:${pct}%"></div></div>
              <span class="muted">${stageDone}/${stageTotal} steps (${pct}%)</span>
            </div>
          </div>
          <div class="btn-group">
            ${stage.id >= 1 && stage.id <= 4 ? `<button class="btn btn-subtle" type="button" data-progress-check="${stage.id}">Verify Mod ${stage.id}</button>` : ""}
            <button class="btn btn-primary" type="button" data-jump-stage="${stage.id}">Open Stage &rarr;</button>
          </div>
        </div>
        <ul class="checklist">${checklistHtml}</ul>
        ${autoChecksHtml}
      </article>`;
    })
    .join("");

  cardsEl.querySelectorAll("[data-step-toggle]").forEach((cb) => {
    cb.addEventListener("change", async (e) => {
      const target = e.currentTarget;
      await toggleStep(target.dataset.stepToggle, target.checked);
    });
  });

  cardsEl.querySelectorAll("[data-jump-stage]").forEach((btn) => {
    btn.addEventListener("click", () => {
      switchTab("journey");
      selectStage(Number(btn.dataset.jumpStage));
    });
  });

  cardsEl.querySelectorAll("[data-progress-check]").forEach((btn) => {
    btn.addEventListener("click", async (e) => {
      const b = e.currentTarget;
      const mod = b.dataset.progressCheck;
      const orig = b.textContent;
      b.disabled = true;
      b.textContent = "Checking...";
      try {
        await apiJson("/api/check", { method: "POST", body: JSON.stringify({ module: mod }) });
        renderStatusSummary(await apiJson("/api/status"));
      } catch (err) {
        console.error(err);
      } finally {
        b.disabled = false;
        b.textContent = orig;
      }
    });
  });
}

function renderWaterfallInto(container, bar) {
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
      const barCls =
        s.serviceName === "claude-platform"
          ? "api"
          : s.serviceName === "incident-runbook-mcp"
            ? "mcp"
            : "";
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
    bar.innerHTML = `<span><strong>Deduplicated Total:</strong> ${tokenSummary.totalTokens.toLocaleString()} tokens (${tokenSummary.inputTokens} in + ${tokenSummary.outputTokens} out)</span>
      <span><strong>Ignored:</strong> ${tokenSummary.duplicatesRemoved} duplicate + ${tokenSummary.clientSpansIgnored} SDK CLIENT span</span>
      <span><strong>Cache Hit Rate:</strong> ${(tokenSummary.cacheHitRate * 100).toFixed(1)}%</span>`;
  } else {
    bar.innerHTML = `<span><strong>Naive Sum (Bug):</strong> ${tokenSummary.naiveSumWouldHaveBeen.toLocaleString()} tokens (${(tokenSummary.naiveSumWouldHaveBeen / Math.max(1, tokenSummary.totalTokens)).toFixed(2)}x overcount)</span>
      <span><strong>Why:</strong> Double-counted CLIENT + SERVER + wrapper spans, retries, and cache_read</span>`;
  }
}

function renderDoctorInto(el, report) {
  if (!el) return;
  const rows = (report?.checks ?? [])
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
  el.innerHTML = `<div class="results-table-wrap"><table class="results-table"><thead><tr><th>Status</th><th>Check</th><th>Detail</th></tr></thead><tbody>${rows}</tbody></table></div>`;
}

function renderChecksInto(el, data) {
  if (!el) return;
  el.innerHTML = (data?.results ?? [])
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

function renderBenchInto(el, report) {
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
      <div class="stat-label">Tokens per Successful Run</div>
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

function renderReplaysInto(el, data) {
  if (!el) return;
  el.innerHTML = (data?.results ?? [])
    .map(
      (r) => `<div class="sub-card">
        <h3><span class="badge ${r.variantBPassed ? "badge-pass" : "badge-fail"}">${r.variantBPassed ? "PASS" : "FAIL"}</span> ${escHtml(r.title)}</h3>
        <div class="muted">Captured trace: ${r.capturedTokens.toLocaleString()} tok &rarr; Hardened replay: ${r.replayTokens.toLocaleString()} tok</div>
        <ul class="sub-list" style="margin-top:8px">
          <li><strong>Variant A (Broken):</strong> ${escHtml(r.variantAFailures.join("; "))}</li>
          <li><strong>Variant B (Fixed):</strong> All outcome and guardrail assertions passed</li>
        </ul>
      </div>`,
    )
    .join("");
}

function renderStuckInto(el, data) {
  if (!el) return;
  const matches = data?.matches ?? [];
  if (matches.length === 0) {
    el.innerHTML = `<div class="sub-card muted">No hints matched that topic yet. Try selecting "Auto-detect from failures" in All Tools.</div>`;
    return;
  }
  el.innerHTML = matches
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

function renderInlineStageChecklist(stage) {
  const items = stage.steps
    .map((step) => {
      const checked = isStepDone(step);
      const locked = isStepAutoLocked(step);
      return `<li class="checklist-item ${checked ? "done" : ""}">
        <label class="checklist-label">
          <input type="checkbox" data-inline-step="${escHtml(step.id)}" ${checked ? "checked" : ""} ${locked ? "disabled" : ""} />
          <span>${escHtml(step.label)}</span>
          ${locked ? '<span class="muted checklist-tag">(auto-verified)</span>' : ""}
        </label>
      </li>`;
    })
    .join("");
  return `<div class="panel stage-checklist-panel">
    <div class="panel-head">
      <div>
        <h3 class="panel-title">Stage Checklist</h3>
        <p class="panel-sub">Check off items as you go. Automated checks tick themselves when they pass.</p>
      </div>
    </div>
    <ul class="checklist">${items}</ul>
  </div>`;
}

function wireInlineStageChecklist(slot) {
  slot.querySelectorAll("[data-inline-step]").forEach((cb) => {
    cb.addEventListener("change", async (e) => {
      const target = e.currentTarget;
      await toggleStep(target.dataset.inlineStep, target.checked);
    });
  });
}

function renderStageLab(stageId) {
  const slot = document.getElementById("stage-lab-slot");
  if (!slot) return;
  const stage = STAGES[stageId] ?? STAGES[0];
  const checklistHtml = renderInlineStageChecklist(stage);

  if (stageId === 0) {
    const profile = state.status?.profile ?? { handle: "engineer", observabilityTrack: "braintrust", journalOptIn: true };
    slot.innerHTML = `${checklistHtml}
    <div class="panel">
      <div class="panel-head">
        <div>
          <h3 class="panel-title">Step 1: Save Your Local Profile</h3>
          <p class="panel-sub">Creates <code>.course/profile.json</code> (same as <code>npm run init</code>).</p>
        </div>
      </div>
      <form id="stage0-profile-form" class="form-stack">
        <label class="field">
          <span>GitHub Handle</span>
          <input id="s0-handle" type="text" value="${escHtml(profile.handle)}" />
        </label>
        <label class="field">
          <span>Default AI Coding Agent Coach (<code>npm run coach</code>)</span>
          <select id="s0-agent">
            <option value="claude" ${(profile.preferredAgent || "claude") === "claude" ? "selected" : ""}>claude (Claude Code CLI)</option>
            <option value="opencode" ${profile.preferredAgent === "opencode" ? "selected" : ""}>opencode (OpenCode CLI)</option>
            <option value="pi" ${profile.preferredAgent === "pi" ? "selected" : ""}>pi (Pi CLI)</option>
            <option value="codex" ${profile.preferredAgent === "codex" ? "selected" : ""}>codex (Codex CLI)</option>
            <option value="gemini" ${profile.preferredAgent === "gemini" ? "selected" : ""}>gemini (Gemini CLI)</option>
            <option value="ide" ${profile.preferredAgent === "ide" ? "selected" : ""}>ide (Cursor / Antigravity / Windsurf)</option>
          </select>
        </label>
        <label class="field">
          <span>Observability Track (used later in Module 4)</span>
          <select id="s0-track">
            <option value="braintrust" ${profile.observabilityTrack === "braintrust" ? "selected" : ""}>Braintrust (OTLP + autoevals)</option>
            <option value="langfuse" ${profile.observabilityTrack === "langfuse" ? "selected" : ""}>Langfuse (Self-Hosted OTLP)</option>
            <option value="local" ${profile.observabilityTrack === "local" ? "selected" : ""}>Local / Offline Only</option>
          </select>
        </label>
        <div class="form-row">
          <button id="s0-save-btn" class="btn btn-primary" type="submit">Save Profile</button>
          <span id="s0-save-msg" class="muted">${state.status?.profileInitialized ? "Profile initialized." : ""}</span>
        </div>
      </form>
    </div>
    <div class="panel">
      <div class="panel-head">
        <div>
          <h3 class="panel-title">Step 2: Check Your Environment</h3>
          <p class="panel-sub">Verify Node 22+, SQLite FTS5, packages, and Wrangler config.</p>
        </div>
        <button id="stage-run-doctor" class="btn btn-primary" type="button">Run Doctor</button>
      </div>
      <div id="stage-doctor-out"><p class="muted">Click <strong>Run Doctor</strong> to verify your setup.</p></div>
    </div>`;
    wireInlineStageChecklist(slot);
    document.getElementById("stage0-profile-form")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const btn = document.getElementById("s0-save-btn");
      const msg = document.getElementById("s0-save-msg");
      if (btn) btn.disabled = true;
      try {
        await apiJson("/api/profile", {
          method: "POST",
          body: JSON.stringify({
            handle: document.getElementById("s0-handle").value,
            preferredAgent: document.getElementById("s0-agent")?.value,
            observabilityTrack: document.getElementById("s0-track").value,
          }),
        });
        if (msg) msg.textContent = "Saved to .course/profile.json";
        renderStatusSummary(await apiJson("/api/status"));
        updateStageBanner();
      } catch (err) {
        if (msg) msg.textContent = err instanceof Error ? err.message : "Error saving profile";
      } finally {
        if (btn) btn.disabled = false;
      }
    });
    document.getElementById("stage-run-doctor")?.addEventListener("click", async (e) => {
      const btn = e.currentTarget;
      const out = document.getElementById("stage-doctor-out");
      btn.disabled = true;
      btn.textContent = "Running...";
      try {
        const report = await apiJson("/api/doctor", { method: "POST" });
        renderDoctorInto(out, report);
        renderStatusSummary(await apiJson("/api/status"));
        updateStageBanner();
      } catch (err) {
        renderErrorInto(out, err);
      } finally {
        btn.disabled = false;
        btn.textContent = "Run Doctor";
      }
    });
    return;
  }

  if (stageId === 1) {
    slot.innerHTML = `${checklistHtml}
    <div class="panel">
      <div class="panel-head">
        <div>
          <h3 class="panel-title">Module 1 Lab: Verify Harness &amp; ToolPark</h3>
          <p class="panel-sub">Runs <code>npm run check -- 1</code> to test ToolPark sleep/wake and log fencing.</p>
        </div>
        <div class="btn-group">
          <button id="stage-run-check" class="btn btn-primary" type="button">Verify Module 1</button>
          <button id="stage-run-hints" class="btn btn-subtle" type="button">Module 1 Hints</button>
        </div>
      </div>
      <div id="stage-check-out"></div>
      <div id="stage-hints-out" style="margin-top:12px"></div>
    </div>`;
    wireInlineStageChecklist(slot);
    wireStageCheckAndHints(1);
    return;
  }

  if (stageId === 2) {
    slot.innerHTML = `${checklistHtml}
    <div class="panel">
      <div class="panel-head">
        <div>
          <h3 class="panel-title">Module 2 Lab: A/B Benchmark &amp; FTS5 Check</h3>
          <p class="panel-sub">Compare Variant A (raw dumps) against Variant B (FTS5 + hygiene) across 60 trials.</p>
        </div>
        <div class="btn-group">
          <button id="stage-run-bench" class="btn btn-subtle" type="button">Run A/B Benchmark</button>
          <button id="stage-run-check" class="btn btn-primary" type="button">Verify Module 2</button>
          <button id="stage-run-hints" class="btn btn-subtle" type="button">Module 2 Hints</button>
        </div>
      </div>
      <div id="stage-bench-out"></div>
      <div id="stage-check-out" style="margin-top:12px"></div>
      <div id="stage-hints-out" style="margin-top:12px"></div>
    </div>`;
    wireInlineStageChecklist(slot);
    if (state.status?.benchmark) {
      renderBenchInto(document.getElementById("stage-bench-out"), state.status.benchmark);
    }
    document.getElementById("stage-run-bench")?.addEventListener("click", async (e) => {
      const btn = e.currentTarget;
      const out = document.getElementById("stage-bench-out");
      btn.disabled = true;
      btn.textContent = "Running...";
      try {
        const report = await apiJson("/api/bench", { method: "POST" });
        renderBenchInto(out, report);
        renderStatusSummary(await apiJson("/api/status"));
      } catch (err) {
        renderErrorInto(out, err);
      } finally {
        btn.disabled = false;
        btn.textContent = "Run A/B Benchmark";
      }
    });
    wireStageCheckAndHints(2);
    return;
  }

  if (stageId === 3) {
    slot.innerHTML = `${checklistHtml}
    <article class="panel waterfall-panel" aria-label="Interactive OpenTelemetry Span Waterfall">
      <div class="panel-head">
        <div>
          <h3 class="panel-title">Module 3 Lab: Stitched Trace Waterfall</h3>
          <p class="panel-sub">Toggle Deduplicated vs. Naive Sum to see how 2x–4x token overcounting happens.</p>
        </div>
        <div class="seg-toggle" role="group" aria-label="Token counting mode">
          <button id="btn-math-dedupe" class="seg-btn ${state.mathMode === "dedupe" ? "active" : ""}" type="button">Deduplicated</button>
          <button id="btn-math-naive" class="seg-btn ${state.mathMode === "naive" ? "active" : ""}" type="button">Naive Sum (Bug)</button>
        </div>
      </div>
      <div id="waterfall-rows" class="waterfall-list"></div>
      <div id="waterfall-accounting" class="accounting-bar"></div>
    </article>
    <div class="panel">
      <div class="panel-head">
        <div>
          <h3 class="panel-title">Verify Module 3</h3>
          <p class="panel-sub">Checks SEP-414 <code>_meta.traceparent</code> nesting and exact token deduplication.</p>
        </div>
        <div class="btn-group">
          <button id="stage-run-check" class="btn btn-primary" type="button">Verify Module 3</button>
          <button id="stage-run-hints" class="btn btn-subtle" type="button">Module 3 Hints</button>
        </div>
      </div>
      <div id="stage-check-out"></div>
      <div id="stage-hints-out" style="margin-top:12px"></div>
    </div>`;

    wireInlineStageChecklist(slot);
    const wfRows = document.getElementById("waterfall-rows");
    const wfBar = document.getElementById("waterfall-accounting");
    renderWaterfallInto(wfRows, wfBar);

    document.getElementById("btn-math-dedupe")?.addEventListener("click", () => {
      state.mathMode = "dedupe";
      document.getElementById("btn-math-dedupe")?.classList.add("active");
      document.getElementById("btn-math-naive")?.classList.remove("active");
      renderWaterfallInto(wfRows, wfBar);
    });
    document.getElementById("btn-math-naive")?.addEventListener("click", () => {
      state.mathMode = "naive";
      document.getElementById("btn-math-naive")?.classList.add("active");
      document.getElementById("btn-math-dedupe")?.classList.remove("active");
      renderWaterfallInto(wfRows, wfBar);
      void toggleStep("m3-waterfall", true);
    });
    wireStageCheckAndHints(3);
    return;
  }

  if (stageId === 4) {
    slot.innerHTML = `${checklistHtml}
    <div class="panel">
      <div class="panel-head">
        <div>
          <h3 class="panel-title">Module 4 Lab: Replay Captured Failure Traces</h3>
          <p class="panel-sub">Replays all 3 fixtures offline in under 2 seconds.</p>
        </div>
        <div class="btn-group">
          <button id="stage-run-replay" class="btn btn-subtle" type="button">Replay 3 Traces</button>
          <button id="stage-run-check" class="btn btn-primary" type="button">Verify Module 4</button>
          <button id="stage-run-hints" class="btn btn-subtle" type="button">Module 4 Hints</button>
        </div>
      </div>
      <div id="stage-replay-out" class="replay-grid"></div>
      <div id="stage-check-out" style="margin-top:12px"></div>
      <div id="stage-hints-out" style="margin-top:12px"></div>
    </div>`;

    wireInlineStageChecklist(slot);
    document.getElementById("stage-run-replay")?.addEventListener("click", async (e) => {
      const btn = e.currentTarget;
      const out = document.getElementById("stage-replay-out");
      btn.disabled = true;
      btn.textContent = "Replaying...";
      try {
        renderReplaysInto(out, await apiJson("/api/replay", { method: "POST" }));
        renderStatusSummary(await apiJson("/api/status"));
      } catch (err) {
        renderErrorInto(out, err);
      } finally {
        btn.disabled = false;
        btn.textContent = "Replay 3 Traces";
      }
    });
    wireStageCheckAndHints(4);
    return;
  }

  if (stageId === 5) {
    slot.innerHTML = `${checklistHtml}
    <div class="panel">
      <div class="panel-head">
        <div>
          <h3 class="panel-title">Capstone Step 1: Run All Module Checks</h3>
          <p class="panel-sub">Verify Modules 1–4 pass together before generating your case study.</p>
        </div>
        <button id="cap-run-all" class="btn btn-subtle" type="button">Verify All (1–4)</button>
      </div>
      <div id="cap-check-out"></div>
    </div>
    <div class="panel">
      <div class="panel-head">
        <div>
          <h3 class="panel-title">Capstone Step 2: Compile Working Interactive Demo &amp; Showcase (<code>showcase/</code>)</h3>
          <p class="panel-sub">Runs 5 live scenarios through your harness and compiles a self-contained interactive <code>showcase/index.html</code> demo plus your case study and interview notes.</p>
        </div>
        <a id="cap-open-showcase" class="btn btn-subtle" href="/showcase" target="_blank" rel="noreferrer" ${state.status?.showcaseCompiled ? "" : "hidden"}>Open Working Demo (/showcase) ↗</a>
      </div>
      <form id="stage-broadcast-form" class="form-stack">
        <label class="field">
          <span>1. Which assumption broke when you inspected the trace waterfall?</span>
          <textarea id="ans-broken" rows="2" placeholder="e.g. Raw 25KB ANSI logs caused silent retry loops while returning HTTP 200."></textarea>
        </label>
        <label class="field">
          <span>2. What explains your A/B benchmark delta?</span>
          <textarea id="ans-tradeoff" rows="2" placeholder="e.g. FTS5 search + compaction cut tokens/success from 82,207 to 787."></textarea>
        </label>
        <label class="field">
          <span>3. How did Pi extensions change how you design harnesses?</span>
          <textarea id="ans-mental" rows="2" placeholder="e.g. Separating wrapTool hygiene and ToolPark approvals kept rules in code."></textarea>
        </label>
        <label class="field">
          <span>4. What bug taught you the most?</span>
          <textarea id="ans-blocker" rows="2" placeholder="e.g. Deduplicating CLIENT vs SERVER spans to fix 2x token counting."></textarea>
        </label>
        <div class="form-row">
          <button id="btn-stage-broadcast" class="btn btn-primary" type="submit">Compile Working Capstone Demo &amp; Showcase</button>
          <span id="broadcast-status" class="muted"></span>
        </div>
      </form>
      <pre id="showcase-preview" class="code-preview" style="margin-top:12px" hidden></pre>
    </div>`;

    wireInlineStageChecklist(slot);
    document.getElementById("cap-run-all")?.addEventListener("click", async (e) => {
      const btn = e.currentTarget;
      const out = document.getElementById("cap-check-out");
      btn.disabled = true;
      btn.textContent = "Verifying...";
      try {
        const res = await apiJson("/api/check", { method: "POST", body: JSON.stringify({ module: "all" }) });
        renderChecksInto(out, res);
        if (res.ok) await toggleStep("cap-gate", true);
        renderStatusSummary(await apiJson("/api/status"));
      } catch (err) {
        renderErrorInto(out, err);
      } finally {
        btn.disabled = false;
        btn.textContent = "Verify All (1–4)";
      }
    });
    document.getElementById("stage-broadcast-form")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const btn = document.getElementById("btn-stage-broadcast");
      const statusEl = document.getElementById("broadcast-status");
      if (btn) btn.disabled = true;
      if (statusEl) statusEl.textContent = "Generating...";
      try {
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
        if (statusEl) statusEl.textContent = `Compiled showcase/index.html + ${res.filesWritten.length - 1} docs`;
        const openBtn = document.getElementById("cap-open-showcase");
        if (openBtn) openBtn.hidden = false;
        const pre = document.getElementById("showcase-preview");
        if (pre && res.artifacts?.caseStudy) {
          pre.hidden = false;
          pre.textContent = res.artifacts.caseStudy;
        }
        renderStatusSummary(await apiJson("/api/status"));
      } catch (err) {
        if (statusEl) statusEl.textContent = err instanceof Error ? err.message : "Error generating files";
      } finally {
        if (btn) btn.disabled = false;
      }
    });
  }
}

function wireStageCheckAndHints(modNum) {
  document.getElementById("stage-run-check")?.addEventListener("click", async (e) => {
    const btn = e.currentTarget;
    const out = document.getElementById("stage-check-out");
    const orig = btn.textContent;
    btn.disabled = true;
    btn.textContent = "Verifying...";
    try {
      const res = await apiJson("/api/check", {
        method: "POST",
        body: JSON.stringify({ module: String(modNum) }),
      });
      renderChecksInto(out, res);
      renderStatusSummary(await apiJson("/api/status"));
      updateStageBanner();
    } catch (err) {
      renderErrorInto(out, err);
    } finally {
      btn.disabled = false;
      btn.textContent = orig;
    }
  });
  document.getElementById("stage-run-hints")?.addEventListener("click", async (e) => {
    const btn = e.currentTarget;
    const out = document.getElementById("stage-hints-out");
    btn.disabled = true;
    try {
      const res = await apiJson("/api/stuck", {
        method: "POST",
        body: JSON.stringify({ topic: String(modNum), reveal: false }),
      });
      renderStuckInto(out, res);
    } catch (err) {
      renderErrorInto(out, err);
    } finally {
      btn.disabled = false;
    }
  });
}

function updateStageBanner() {
  const stage = STAGES[state.activeStage] ?? STAGES[0];
  const done = stagePassed(stage.id);
  const kicker = document.getElementById("stage-kicker");
  const title = document.getElementById("stage-title");
  const badge = document.getElementById("stage-status-badge");
  const tools = document.getElementById("stage-tools");
  const prevBtn = document.getElementById("btn-prev-stage");
  const nextBtn = document.getElementById("btn-next-stage");

  if (kicker) kicker.textContent = stage.id === 0 ? "Setup Prerequisite" : stage.id === 5 ? "Capstone" : `Module ${stage.id} of 4`;
  if (title) title.textContent = stage.title;
  if (badge) {
    badge.className = `badge ${done ? "badge-pass" : "badge-warn"}`;
    badge.textContent = done ? "Completed" : "In Progress";
  }
  if (tools) {
    tools.innerHTML = `<span class="muted">Tools in this stage:</span> ${stage.tools
      .map((t) => `<span class="meta-chip">${escHtml(t)}</span>`)
      .join("")}`;
  }

  const issueHref = issueUrlForStage(stage);
  for (const id of ["btn-report-issue", "rail-feedback-link", "stage-feedback-link"]) {
    const el = document.getElementById(id);
    if (el) el.setAttribute("href", issueHref);
  }

  if (prevBtn) prevBtn.disabled = stage.id === 0;
  if (nextBtn) {
    nextBtn.disabled = stage.id === STAGES.length - 1;
    nextBtn.textContent =
      stage.id < STAGES.length - 1 ? `Next: ${STAGES[stage.id + 1].shortTitle} →` : "Course Complete";
  }
}

function selectStage(stageId) {
  state.activeStage = Math.max(0, Math.min(STAGES.length - 1, stageId));
  renderStageNav();
  updateStageBanner();
  const md = state.stageMarkdown[state.activeStage] ?? "";
  const content = document.getElementById("stage-lesson-content");
  if (content) content.innerHTML = renderMarkdown(md);
  renderStageLab(state.activeStage);
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function initTheme() {
  const html = document.documentElement;
  const themeBtn = document.getElementById("btn-theme-toggle");
  const saved = localStorage.getItem("he-ui-theme");
  const initial = saved || (window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
  html.setAttribute("data-theme", initial);
  if (themeBtn) themeBtn.textContent = initial === "dark" ? "Light Theme" : "Dark Theme";
}

async function executeLiveDemoInUi() {
  const btn = document.getElementById("btn-run-live-demo");
  const out = document.getElementById("live-demo-output");
  const grid = document.getElementById("live-wiring-grid");
  const scenarioId = document.getElementById("live-scenario-select")?.value || "checkout-504";
  const approvalDecision = document.getElementById("live-approval-select")?.value || "yes";
  if (!out || !grid) return;
  if (btn) {
    btn.disabled = true;
    btn.textContent = "Running...";
  }
  try {
    const res = await apiJson("/api/demo", {
      method: "POST",
      body: JSON.stringify({ scenarioId, approvalDecision }),
    });
    state.lastLiveDemo = res;
    const w = res.wiring;
    const layers = [
      ["Mod 1 · ACI & Fences", w.module1AciActive, "harness-guardrails.ts"],
      ["Mod 2 · FTS5 & Compactor", w.module2FtsActive && w.module2CompactionActive, "lexical-retrieval + compactor"],
      ["Mod 3 · SEP-414 & Tokens", w.module3Sep414Active && w.module3TokenDedupActive, "mcp-trace-context + token-dedup"],
      ["Mod 4 · Braintrust Scorers", w.module4ScorersActive, "mini-agent-eval.ts"],
    ];
    grid.innerHTML = layers
      .map(
        ([title, ok, sub]) => `<div class="stat-tile">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
            <strong style="font-size:13px;">${escHtml(title)}</strong>
            <span class="badge ${ok ? "badge-pass" : "badge-warn"}">${ok ? "ACTIVE" : "STUB"}</span>
          </div>
          <div class="muted" style="margin-top:4px;font-size:12px;"><code>${escHtml(sub)}</code></div>
        </div>`,
      )
      .join("");

    const stepsHtml = res.steps
      .map(
        (s) => `<div class="sub-card" style="margin-bottom:8px;">
          <div style="display:flex;justify-content:space-between;gap:8px;">
            <strong>${s.step}. ${escHtml(s.title)}</strong>
            <span class="badge badge-info">${escHtml(s.phase)}</span>
          </div>
          <div class="muted" style="margin-top:4px;">${escHtml(s.detail)}</div>
        </div>`,
      )
      .join("");

    const spansHtml = res.spans
      .map(
        (sp, idx) => `<tr>
          <td><code>${escHtml(sp.name)}${idx === 4 ? " [retry dup]" : ""}</code></td>
          <td>${escHtml(sp.serviceName || "app")}</td>
          <td><span class="badge ${sp.traceId === res.spans[0]?.traceId ? "badge-pass" : "badge-fail"}">${sp.traceId === res.spans[0]?.traceId ? "STITCHED" : "ORPHANED"}</span></td>
          <td>${sp.durationMs || 0}ms</td>
        </tr>`,
      )
      .join("");

    const scoresHtml = res.braintrustScores
      .map(
        (sc) => `<div class="stat-tile">
          <div class="stat-label">${escHtml(sc.name)}</div>
          <div class="stat-val" style="font-size:18px;"><span class="badge ${sc.score === 1 ? "badge-pass" : "badge-fail"}">${sc.score === 1 ? "1.0 PASS" : "0.0 FAIL"}</span></div>
        </div>`,
      )
      .join("");

    out.innerHTML = `<div class="two-col">
      <div>
        <h3 style="margin-top:0;">Turn-by-Turn Execution</h3>
        ${stepsHtml}
        <h3>Sanitized Tool Payload (<code>wrapTool</code>)</h3>
        <pre class="code-preview">${escHtml(res.sanitizedPreview)}</pre>
      </div>
      <div>
        <h3 style="margin-top:0;">Stitched OpenTelemetry &amp; MCP Spans</h3>
        <div class="results-table-wrap">
          <table class="results-table">
            <thead><tr><th>Span</th><th>Service</th><th>Trace</th><th>Time</th></tr></thead>
            <tbody>${spansHtml}</tbody>
          </table>
        </div>
        <div class="sub-card" style="margin-top:10px;">
          <strong>Reported Tokens:</strong> ${res.tokenSummary.totalTokens.toLocaleString()}
          <span class="muted">(Naive sum: ${res.tokenSummary.naiveSumWouldHaveBeen.toLocaleString()} · Duplicates removed: ${res.tokenSummary.duplicatesRemoved} · Cache hit: ${(res.tokenSummary.cacheHitRate * 100).toFixed(1)}%)</span>
        </div>
        <h3 style="margin-top:16px;">Live Braintrust / CI Scorers</h3>
        <div class="bench-grid">${scoresHtml}</div>
      </div>
    </div>`;
  } catch (err) {
    renderErrorInto(out, err);
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.textContent = "Run Live Incident";
    }
  }
}

function wireGlobalEvents() {
  const tabBtns = Array.from(document.querySelectorAll(".tab-btn"));
  tabBtns.forEach((btn, idx) => {
    btn.addEventListener("click", () => switchTab(btn.dataset.tab));
    btn.addEventListener("keydown", (e) => {
      if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
        e.preventDefault();
        const nextIdx = (idx + (e.key === "ArrowRight" ? 1 : -1) + tabBtns.length) % tabBtns.length;
        tabBtns[nextIdx].focus();
        switchTab(tabBtns[nextIdx].dataset.tab);
      }
    });
  });

  document.querySelectorAll("[data-copy-coach]").forEach((btn) => {
    btn.addEventListener("click", async (e) => {
      const mode = e.currentTarget.dataset.copyCoach || "guide";
      const prompt =
        state.status?.coach?.brief?.prompts?.[mode] ||
        `Coach me through my current stage of Harness Engineering (mode=${mode}). Follow .agents/skills/agent-course-coach/SKILL.md.`;
      const msg = document.getElementById("rail-coach-msg");
      try {
        await navigator.clipboard.writeText(prompt);
        if (msg) msg.textContent = `Copied "${mode}" prompt for ${state.status?.coach?.preferredAgent || "your AI coach"}!`;
      } catch {
        if (msg) msg.textContent = "Run `npm run coach` in your terminal.";
      }
    });
  });

  document.getElementById("status-summary-pill")?.addEventListener("click", () => switchTab("progress"));
  document.getElementById("btn-open-progress")?.addEventListener("click", () => switchTab("progress"));
  document.getElementById("btn-guide-to-journey")?.addEventListener("click", () => switchTab("journey"));
  document.getElementById("btn-run-live-demo")?.addEventListener("click", () => void executeLiveDemoInUi());
  document.getElementById("live-scenario-select")?.addEventListener("change", () => void executeLiveDemoInUi());
  document.getElementById("live-approval-select")?.addEventListener("change", () => void executeLiveDemoInUi());

  document.getElementById("btn-progress-verify-all")?.addEventListener("click", async (e) => {
    const btn = e.currentTarget;
    btn.disabled = true;
    btn.textContent = "Running...";
    try {
      await apiJson("/api/check", { method: "POST", body: JSON.stringify({ module: "all" }) });
      renderStatusSummary(await apiJson("/api/status"));
    } catch (err) {
      console.error(err);
    } finally {
      btn.disabled = false;
      btn.textContent = "Run All Checks";
    }
  });

  const themeBtn = document.getElementById("btn-theme-toggle");
  themeBtn?.addEventListener("click", () => {
    const html = document.documentElement;
    const next = html.getAttribute("data-theme") === "dark" ? "light" : "dark";
    html.setAttribute("data-theme", next);
    localStorage.setItem("he-ui-theme", next);
    themeBtn.textContent = next === "dark" ? "Light Theme" : "Dark Theme";
  });

  document.getElementById("btn-prev-stage")?.addEventListener("click", () => {
    selectStage(state.activeStage - 1);
  });
  document.getElementById("btn-next-stage")?.addEventListener("click", () => {
    selectStage(state.activeStage + 1);
  });

  // Workbench tab handlers
  const profileForm = document.getElementById("profile-form");
  profileForm?.addEventListener("input", () => {
    state.profileFormDirty = true;
  });
  profileForm?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const msg = document.getElementById("profile-save-msg");
    try {
      const res = await apiJson("/api/profile", {
        method: "POST",
        body: JSON.stringify({
          handle: document.getElementById("input-handle").value,
          preferredAgent: document.getElementById("select-agent")?.value,
          observabilityTrack: document.getElementById("select-track").value,
          journalOptIn: document.getElementById("check-journal").checked,
        }),
      });
      state.profileFormDirty = false;
      if (msg) msg.textContent = res.ok ? "Saved!" : "Error saving";
      renderStatusSummary(await apiJson("/api/status"));
    } catch (err) {
      if (msg) msg.textContent = err instanceof Error ? err.message : "Error saving";
    }
  });

  document.getElementById("btn-run-doctor")?.addEventListener("click", async (e) => {
    const btn = e.currentTarget;
    const out = document.getElementById("doctor-results");
    btn.disabled = true;
    try {
      renderDoctorInto(out, await apiJson("/api/doctor", { method: "POST" }));
      renderStatusSummary(await apiJson("/api/status"));
    } catch (err) {
      renderErrorInto(out, err);
    } finally {
      btn.disabled = false;
    }
  });

  document.getElementById("btn-check-all")?.addEventListener("click", async (e) => {
    const btn = e.currentTarget;
    const out = document.getElementById("check-results");
    btn.disabled = true;
    try {
      const res = await apiJson("/api/check", { method: "POST", body: JSON.stringify({ module: "all" }) });
      renderChecksInto(out, res);
      renderStatusSummary(await apiJson("/api/status"));
    } catch (err) {
      renderErrorInto(out, err);
    } finally {
      btn.disabled = false;
    }
  });

  document.querySelectorAll("[data-check]").forEach((btn) => {
    btn.addEventListener("click", async (e) => {
      const b = e.currentTarget;
      const out = document.getElementById("check-results");
      b.disabled = true;
      try {
        const res = await apiJson("/api/check", { method: "POST", body: JSON.stringify({ module: b.dataset.check }) });
        renderChecksInto(out, res);
        renderStatusSummary(await apiJson("/api/status"));
      } catch (err) {
        renderErrorInto(out, err);
      } finally {
        b.disabled = false;
      }
    });
  });

  document.getElementById("btn-run-stuck")?.addEventListener("click", async (e) => {
    const btn = e.currentTarget;
    const out = document.getElementById("stuck-results");
    btn.disabled = true;
    try {
      const topic = document.getElementById("select-stuck-topic").value;
      const reveal = document.getElementById("check-stuck-reveal").checked;
      renderStuckInto(out, await apiJson("/api/stuck", { method: "POST", body: JSON.stringify({ topic, reveal }) }));
    } catch (err) {
      renderErrorInto(out, err);
    } finally {
      btn.disabled = false;
    }
  });

  document.getElementById("btn-run-bench")?.addEventListener("click", async (e) => {
    const btn = e.currentTarget;
    const out = document.getElementById("bench-results");
    btn.disabled = true;
    btn.textContent = "Running...";
    try {
      renderBenchInto(out, await apiJson("/api/bench", { method: "POST" }));
      renderStatusSummary(await apiJson("/api/status"));
    } catch (err) {
      renderErrorInto(out, err);
    } finally {
      btn.disabled = false;
      btn.textContent = "Run Benchmark";
    }
  });

  document.getElementById("btn-run-replay")?.addEventListener("click", async (e) => {
    const btn = e.currentTarget;
    const out = document.getElementById("replay-results");
    btn.disabled = true;
    try {
      renderReplaysInto(out, await apiJson("/api/replay", { method: "POST" }));
      renderStatusSummary(await apiJson("/api/status"));
    } catch (err) {
      renderErrorInto(out, err);
    } finally {
      btn.disabled = false;
    }
  });
}

async function boot() {
  initTheme();
  wireGlobalEvents();
  try {
    const [course, status] = await Promise.all([apiJson("/api/course"), apiJson("/api/status")]);
    state.sampleTrace = course.sampleTrace;
    state.stageMarkdown = splitCourseByStage(course.markdown || "");
    state.overviewMarkdown = course.overviewMarkdown || "";
    renderFieldGuide();
    renderStatusSummary(status);
    selectStage(recommendedStage());
  } catch (err) {
    const pill = document.getElementById("status-summary-pill");
    if (pill) pill.textContent = "Server offline";
    renderErrorInto(document.getElementById("stage-lesson-content"), err);
  }
}

void boot();
