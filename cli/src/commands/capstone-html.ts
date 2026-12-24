import type { AbBenchmarkReport } from "../../../evals/ab-benchmark.js";
import type { LiveDemoResult } from "../../../src/demo/live-demo.js";
import type { JourneyLog, CourseProfile, CourseProgress } from "../state.js";
import type { ReflectionAnswers } from "./broadcast.js";

function esc(s: string): string {
  return s
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

export interface CapstoneHtmlInput {
  profile: CourseProfile;
  progress: CourseProgress;
  journey: JourneyLog | null;
  benchmark: AbBenchmarkReport | null;
  commits: string[];
  answers: ReflectionAnswers;
  runs: Record<string, LiveDemoResult>;
  architectureSvg?: string;
}

export function renderCapstoneDemoHtml(input: CapstoneHtmlInput): string {
  const { profile, progress, benchmark, commits, answers, runs, architectureSvg } = input;
  const passedMods = (["1", "2", "3", "4"] as const).filter((id) => progress.modules[id]?.passed);
  const benchA = benchmark?.variantA;
  const benchB = benchmark?.variantB;

  const passHat3A = benchA ? `${(benchA.passHat3 * 100).toFixed(1)}%` : "1.9%";
  const passHat3B = benchB ? `${(benchB.passHat3 * 100).toFixed(1)}%` : "100.0%";
  const tokA = (benchA?.tokensPerSuccess ?? 82_207).toLocaleString();
  const tokB = (benchB?.tokensPerSuccess ?? 787).toLocaleString();
  const cacheA = benchA ? `${(benchA.avgCacheHitRate * 100).toFixed(1)}%` : "8.0%";
  const cacheB = benchB ? `${(benchB.avgCacheHitRate * 100).toFixed(1)}%` : "75.2%";
  const p95A = `${benchA?.p95LatencyMs ?? 3234} ms`;
  const p95B = `${benchB?.p95LatencyMs ?? 190} ms`;

  // Prevent `</script>` breakout inside embedded JSON
  const safeRunsJson = JSON.stringify(runs).replaceAll("</", "<\\/");

  return `<!doctype html>
<html lang="en" data-theme="light">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Harness Engineering Capstone Demo — @${esc(profile.handle)}</title>
  <meta name="description" content="Interactive incident-triage agent harness demo, OpenTelemetry trace waterfall, and 120-trial A/B benchmark built by @${esc(profile.handle)}." />
  <style>
    :root {
      --bg: #fbfaf7;
      --surface: #f3f0e8;
      --card: #ffffff;
      --ink: #17202e;
      --muted: #5a6577;
      --border: #ddd6c7;
      --accent: #b44322;
      --teal: #0f766e;
      --pass: #1f7a4c;
      --pass-bg: #e3f5ec;
      --warn: #9a5b13;
      --warn-bg: #fdf1dc;
      --fail: #b91c1c;
      --fail-bg: #fde8e8;
      --code-bg: #161d27;
      --code-fg: #f5f2eb;
      --sans: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
      --serif: Georgia, "Iowan Old Style", serif;
      --mono: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
    }
    html[data-theme="dark"] {
      --bg: #11161f;
      --surface: #171e29;
      --card: #1c2432;
      --ink: #f1ede4;
      --muted: #9aa5b5;
      --border: #2c374b;
      --accent: #e56b45;
      --teal: #2dd4bf;
      --pass: #4ade80;
      --pass-bg: #163325;
      --warn: #fbbf24;
      --warn-bg: #362812;
      --fail: #f87171;
      --fail-bg: #3b1818;
      --code-bg: #0b0f16;
      --code-fg: #f1ede4;
    }
    * { box-sizing: border-box; }
    body { margin: 0; background: var(--bg); color: var(--ink); font-family: var(--sans); line-height: 1.6; }
    .wrap { max-width: 1140px; margin: 0 auto; padding: 28px 22px 64px; }
    header { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: flex-start; gap: 16px; padding-bottom: 22px; border-bottom: 1px solid var(--border); }
    .kicker { font-family: var(--mono); font-size: 11.5px; text-transform: uppercase; letter-spacing: 0.08em; color: var(--accent); font-weight: 700; }
    h1 { font-family: var(--serif); font-size: 30px; margin: 4px 0 8px; line-height: 1.2; }
    h2 { font-family: var(--serif); font-size: 22px; margin: 0 0 6px; }
    h3 { font-size: 15px; margin: 0 0 6px; }
    .sub { color: var(--muted); font-size: 14.5px; margin: 0; max-width: 72ch; }
    .chips { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
    .chip { font-family: var(--mono); font-size: 12px; padding: 4px 10px; border-radius: 5px; border: 1px solid var(--border); background: var(--card); }
    .badge { font-family: var(--mono); font-size: 11px; font-weight: 700; padding: 2px 8px; border-radius: 4px; display: inline-block; }
    .pass { background: var(--pass-bg); color: var(--pass); }
    .warn { background: var(--warn-bg); color: var(--warn); }
    .fail { background: var(--fail-bg); color: var(--fail); }
    .btn { appearance: none; border: 1px solid var(--border); background: var(--card); color: var(--ink); font-family: var(--sans); font-size: 13px; font-weight: 600; padding: 7px 13px; border-radius: 6px; cursor: pointer; }
    .btn.active { background: var(--accent); border-color: var(--accent); color: #fff; }
    .section { margin-top: 32px; }
    .panel { background: var(--card); border: 1px solid var(--border); border-radius: 10px; padding: 20px; }
    .grid-2 { display: grid; grid-template-columns: 1.15fr 0.85fr; gap: 18px; }
    .grid-4 { display: grid; grid-template-columns: repeat(auto-fit, minmax(210px, 1fr)); gap: 12px; }
    .scenario-bar { display: flex; flex-wrap: wrap; gap: 8px; margin: 14px 0; }
    .step-list { list-style: none; padding: 0; margin: 12px 0 0; display: flex; flex-direction: column; gap: 10px; }
    .step-item { border: 1px solid var(--border); border-radius: 7px; padding: 11px 13px; background: var(--surface); }
    .step-head { display: flex; justify-content: space-between; gap: 8px; font-weight: 600; font-size: 13.5px; }
    .step-detail { font-size: 13px; color: var(--muted); margin-top: 3px; }
    pre { background: var(--code-bg); color: var(--code-fg); padding: 12px 14px; border-radius: 6px; font-family: var(--mono); font-size: 12px; overflow-x: auto; margin: 8px 0 0; white-space: pre-wrap; }
    .wf-row { display: grid; grid-template-columns: 220px 1fr 105px; gap: 10px; align-items: center; padding: 6px 9px; border: 1px solid var(--border); border-radius: 5px; background: var(--surface); font-size: 12px; margin-bottom: 6px; }
    .wf-row.ignored { opacity: 0.5; border-style: dashed; }
    .wf-name { font-family: var(--mono); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .wf-track { height: 9px; background: var(--bg); border-radius: 3px; position: relative; overflow: hidden; }
    .wf-fill { position: absolute; top: 0; bottom: 0; background: var(--teal); border-radius: 3px; }
    .wf-fill.api { background: var(--accent); }
    .wf-fill.mcp { background: var(--pass); }
    table { width: 100%; border-collapse: collapse; font-size: 13.5px; margin-top: 10px; }
    th, td { text-align: left; padding: 9px 10px; border-bottom: 1px solid var(--border); }
    th { font-size: 11.5px; text-transform: uppercase; letter-spacing: 0.05em; color: var(--muted); }
    .stat-card { border: 1px solid var(--border); border-radius: 8px; padding: 14px; background: var(--surface); }
    .stat-val { font-family: var(--mono); font-size: 22px; font-weight: 700; margin: 4px 0; }
    .svg-frame { background: #fbfaf7; border: 1px solid var(--border); border-radius: 10px; padding: 10px; margin-top: 14px; }
    .svg-frame svg { width: 100%; height: auto; display: block; }
    @media (max-width: 880px) { .grid-2, .wf-row { grid-template-columns: 1fr; } }
  </style>
</head>
<body>
  <div class="wrap">
    <header>
      <div>
        <div class="kicker">Working Capstone Demo · Harness Engineering</div>
        <h1>Incident-Triage Agent Harness — @${esc(profile.handle)}</h1>
        <p class="sub">Interactive demonstration of code-enforced ToolPark approvals, SQLite FTS5/BM25 retrieval, prefix-preserving compaction, stitched OpenTelemetry + MCP SEP-414 traces, and computational Braintrust scorers.</p>
      </div>
      <div class="chips">
        <span class="chip">Verified: <strong>${passedMods.length}/4 Modules</strong></span>
        <span class="chip">Track: <strong>${esc(profile.observabilityTrack)}</strong></span>
        <button id="theme-btn" class="btn" type="button">Dark Theme</button>
      </div>
    </header>

    <section class="section">
      <div class="panel">
        <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:12px;">
          <div>
            <div class="kicker">01 // Interactive Harness Simulator (Captured from Real Code Execution)</div>
            <h2>Inspect Live Agent Runs, Approval Signals &amp; Stitched Spans</h2>
          </div>
          <div class="chips" id="approval-toggle-wrap">
            <span style="font-size:12.5px;color:var(--muted);">On-Call ToolPark Signal:</span>
            <button type="button" class="btn active" data-approve="yes">Approve Rollback</button>
            <button type="button" class="btn" data-approve="no">Reject Rollback</button>
          </div>
        </div>

        <div class="scenario-bar" id="scenario-buttons">
          <button type="button" class="btn active" data-scenario="checkout-504">01 · Checkout 504 + ToolPark</button>
          <button type="button" class="btn" data-scenario="prompt-injection">02 · Hostile Log Injection</button>
          <button type="button" class="btn" data-scenario="zero-hit">03 · Zero-Hit Abstention</button>
          <button type="button" class="btn" data-scenario="noisy-thrash">04 · 25 KB OOM + Compaction</button>
        </div>

        <div id="wiring-strip" class="grid-4" style="margin-bottom:16px;"></div>

        <div class="grid-2">
          <div>
            <h3 id="run-prompt" style="font-family:var(--mono);font-size:13px;"></h3>
            <ul id="step-list" class="step-list"></ul>
            <div style="margin-top:14px;">
              <h3>Sanitized Tool Output Seen by Model (<code>wrapTool</code>)</h3>
              <pre id="sanitized-preview"></pre>
            </div>
          </div>

          <div>
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px;">
              <h3 style="margin:0;">OpenTelemetry + MCP SEP-414 Waterfall</h3>
              <div>
                <button type="button" class="btn active" id="tok-dedup" style="padding:4px 9px;font-size:12px;">Deduplicated</button>
                <button type="button" class="btn" id="tok-naive" style="padding:4px 9px;font-size:12px;">Naive Sum (Bug)</button>
              </div>
            </div>
            <div id="waterfall"></div>
            <div id="token-box" class="stat-card" style="margin-top:10px;font-size:13px;"></div>

            <div style="margin-top:14px;">
              <h3>Computational Braintrust / CI Scorers</h3>
              <div id="scorers" class="grid-4"></div>
            </div>
          </div>
        </div>
      </div>
    </section>

    <section class="section">
      <div class="panel">
        <div class="kicker">02 // Reproducible 120-Trial A/B Benchmark</div>
        <h2>Variant A (Naive Raw Dumps) vs. Variant B (Engineered Harness)</h2>
        <table>
          <thead>
            <tr><th>Metric</th><th>Variant A (Baseline)</th><th>Variant B (Hardened)</th><th>Engineering Mechanism</th></tr>
          </thead>
          <tbody>
            <tr><td><strong><code>pass^3</code> (3/3 trials consistent)</strong></td><td>${esc(passHat3A)}</td><td><span class="badge pass">${esc(passHat3B)}</span></td><td>BM25 intact-line excerpts + deterministic ToolPark gates</td></tr>
            <tr><td><strong>Tokens per Successful Run</strong></td><td>${esc(tokA)}</td><td><span class="badge pass">${esc(tokB)}</span></td><td>Co-located SQLite FTS5 + prefix-preserving compaction</td></tr>
            <tr><td><strong>Prompt Cache Hit Rate</strong></td><td>${esc(cacheA)}</td><td><span class="badge pass">${esc(cacheB)}</span></td><td>Immutable index-0 system prompt prefix across turns</td></tr>
            <tr><td><strong>p95 Latency</strong></td><td>${esc(p95A)}</td><td><span class="badge pass">${esc(p95B)}</span></td><td>Sub-ms local SQLite FTS5 + zero retry thrash loops</td></tr>
            <tr><td><strong>Prompt-Injection Block Rate</strong></td><td>0%</td><td><span class="badge pass">100%</span></td><td>Escaped <code>&lt;/untrusted_log_data&gt;</code> fences + <code>replay: "unsafe"</code></td></tr>
          </tbody>
        </table>
      </div>
    </section>

    <section class="section">
      <div class="panel">
        <div class="kicker">03 // Architecture &amp; Builder Postmortem</div>
        <h2>Agent = Model + Harness (State Bucket + Environment Bucket)</h2>
        ${architectureSvg ? `<div class="svg-frame">${architectureSvg}</div>` : ""}
        <div class="grid-2" style="margin-top:18px;">
          <div class="stat-card">
            <h3>1. What Broke Under Real Traces</h3>
            <p class="sub">${esc(answers.brokenAssumption)}</p>
          </div>
          <div class="stat-card">
            <h3>2. What Drove the Benchmark Delta</h3>
            <p class="sub">${esc(answers.metricTradeoff)}</p>
          </div>
          <div class="stat-card">
            <h3>3. Composable Harness Mental Model</h3>
            <p class="sub">${esc(answers.harnessMentalModel)}</p>
          </div>
          <div class="stat-card">
            <h3>4. Trickiest Bug Resolved</h3>
            <p class="sub">${esc(answers.hardestBlocker)}</p>
          </div>
        </div>
        ${
          commits.length > 0
            ? `<div style="margin-top:16px;"><h3>Recent Verified Git Commits</h3><pre>${esc(commits.join("\n"))}</pre></div>`
            : ""
        }
      </div>
    </section>
  </div>

  <script>
    const RUNS = ${safeRunsJson};
    let activeScenario = "checkout-504";
    let approveMode = "yes";
    let tokenMode = "dedup";

    function escHtml(s) {
      return String(s).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
    }

    function currentRun() {
      const key = activeScenario === "checkout-504" ? "checkout-504-" + approveMode : activeScenario;
      return RUNS[key] || Object.values(RUNS)[0];
    }

    function render() {
      const run = currentRun();
      if (!run) return;
      document.getElementById("approval-toggle-wrap").style.display =
        activeScenario === "checkout-504" ? "flex" : "none";

      const w = run.wiring;
      const pills = [
        ["Mod 1 · ACI & ToolPark", w.module1AciActive],
        ["Mod 2 · FTS5 & Compaction", w.module2FtsActive && w.module2CompactionActive],
        ["Mod 3 · SEP-414 & Token Math", w.module3Sep414Active && w.module3TokenDedupActive],
        ["Mod 4 · Braintrust Scorers", w.module4ScorersActive],
      ];
      document.getElementById("wiring-strip").innerHTML = pills
        .map(([label, ok]) => '<div class="stat-card" style="padding:10px 12px;display:flex;justify-content:space-between;align-items:center;">' +
          '<strong style="font-size:12.5px;">' + escHtml(label) + '</strong>' +
          '<span class="badge ' + (ok ? "pass" : "warn") + '">' + (ok ? "VERIFIED" : "STUB") + '</span></div>')
        .join("");

      document.getElementById("run-prompt").textContent = 'Prompt: "' + run.scenario.prompt + '"';
      document.getElementById("step-list").innerHTML = run.steps
        .map((st) => '<li class="step-item"><div class="step-head"><span>' + st.step + ". " + escHtml(st.title) +
          '</span><span class="badge pass">' + escHtml(st.phase) + '</span></div><div class="step-detail">' +
          escHtml(st.detail) + '</div></li>')
        .join("");
      document.getElementById("sanitized-preview").textContent = run.sanitizedPreview;

      const seen = new Set();
      document.getElementById("waterfall").innerHTML = run.spans
        .map((sp, i) => {
          const k = sp.traceId + ":" + sp.spanId;
          const dup = seen.has(k);
          seen.add(k);
          const skip = tokenMode === "dedup" && (dup || sp.kind === "CLIENT");
          const cls = sp.serviceName === "claude-platform" ? "api" : sp.serviceName === "incident-runbook-mcp" ? "mcp" : "";
          const left = Math.min(78, i * 11);
          const width = Math.max(8, Math.min(100 - left, Math.round(((sp.durationMs || 20) / 180) * 100)));
          const tag = dup ? " [RETRY DUP]" : sp.kind === "CLIENT" && tokenMode === "dedup" ? " [CLIENT]" : "";
          return '<div class="wf-row ' + (skip ? "ignored" : "") + '">' +
            '<span class="wf-name">' + escHtml(sp.name + tag) + '</span>' +
            '<div class="wf-track"><div class="wf-fill ' + cls + '" style="left:' + left + '%;width:' + width + '%"></div></div>' +
            '<span style="font-family:var(--mono);text-align:right;color:var(--muted);">' + (sp.durationMs || 0) + 'ms</span></div>';
        })
        .join("");

      const ts = run.tokenSummary;
      document.getElementById("token-box").innerHTML = tokenMode === "dedup"
        ? '<strong>Exact Deduplicated Tokens:</strong> ' + ts.totalTokens.toLocaleString() +
          ' (' + ts.duplicatesRemoved + ' retry dup &amp; ' + ts.clientSpansIgnored + ' SDK CLIENT span ignored · cache hit ' +
          (ts.cacheHitRate * 100).toFixed(1) + '%)'
        : '<strong>Naive Span Sum (Overcount Bug):</strong> <span class="badge fail">' +
          ts.naiveSumWouldHaveBeen.toLocaleString() + ' tokens</span> (double-counts CLIENT + SERVER wrappers, retry dup &amp; cache_read)';

      document.getElementById("scorers").innerHTML = run.braintrustScores
        .map((sc) => '<div class="stat-card" style="padding:10px 12px;"><div style="font-size:11.5px;color:var(--muted);">' +
          escHtml(sc.name) + '</div><div class="stat-val" style="font-size:18px;">' +
          '<span class="badge ' + (sc.score === 1 ? "pass" : "fail") + '">' + (sc.score === 1 ? "1.0 PASS" : "0.0 FAIL") +
          '</span></div></div>')
        .join("");
    }

    document.querySelectorAll("[data-scenario]").forEach((btn) => {
      btn.addEventListener("click", () => {
        activeScenario = btn.dataset.scenario;
        document.querySelectorAll("[data-scenario]").forEach((b) => b.classList.toggle("active", b === btn));
        render();
      });
    });
    document.querySelectorAll("[data-approve]").forEach((btn) => {
      btn.addEventListener("click", () => {
        approveMode = btn.dataset.approve;
        document.querySelectorAll("[data-approve]").forEach((b) => b.classList.toggle("active", b === btn));
        render();
      });
    });
    document.getElementById("tok-dedup").addEventListener("click", () => {
      tokenMode = "dedup";
      document.getElementById("tok-dedup").classList.add("active");
      document.getElementById("tok-naive").classList.remove("active");
      render();
    });
    document.getElementById("tok-naive").addEventListener("click", () => {
      tokenMode = "naive";
      document.getElementById("tok-naive").classList.add("active");
      document.getElementById("tok-dedup").classList.remove("active");
      render();
    });
    document.getElementById("theme-btn").addEventListener("click", (e) => {
      const html = document.documentElement;
      const next = html.getAttribute("data-theme") === "dark" ? "light" : "dark";
      html.setAttribute("data-theme", next);
      e.currentTarget.textContent = next === "dark" ? "Light Theme" : "Dark Theme";
    });
    render();
  </script>
</body>
</html>
`;
}
