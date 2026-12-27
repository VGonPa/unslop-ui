#!/usr/bin/env node
/**
 * Trigger evaluation for the globally installed `unslop-ui` skill in local Claude Code.
 *
 * Usage:
 *   node evals/run-trigger-eval.mjs
 *   node evals/run-trigger-eval.mjs --model sonnet --concurrency 4
 *   node evals/run-trigger-eval.mjs --only pos-es-explicit-settings,neg-mobile-flutter
 */
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CASES_PATH = path.join(__dirname, "web-trigger-eval.json");
const OUT_PATH = path.join(__dirname, "last-results.json");

function parseArgs(argv) {
  const opts = {
    model: "sonnet",
    concurrency: 4,
    maxTurns: 2,
    timeoutSec: 120,
    only: null,
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--model" && argv[i + 1]) opts.model = argv[++i];
    else if (a === "--concurrency" && argv[i + 1]) opts.concurrency = Number(argv[++i]);
    else if (a === "--max-turns" && argv[i + 1]) opts.maxTurns = Number(argv[++i]);
    else if (a === "--timeout" && argv[i + 1]) opts.timeoutSec = Number(argv[++i]);
    else if (a === "--only" && argv[i + 1]) opts.only = new Set(argv[++i].split(",").map((s) => s.trim()).filter(Boolean));
  }
  return opts;
}

function runCase(tc, opts) {
  return new Promise((resolve) => {
    const baseTmp = fs.existsSync(os.tmpdir()) ? os.tmpdir() : "/tmp";
    const tmpDir = fs.mkdtempSync(path.join(baseTmp, `unslop-eval-${tc.id}-`));
    const startedAt = Date.now();
    try {
      for (const [relPath, content] of Object.entries(tc.files || {})) {
        const full = path.join(tmpDir, relPath);
        fs.mkdirSync(path.dirname(full), { recursive: true });
        fs.writeFileSync(full, content, "utf8");
      }

      const args = [
        "-p",
        "--output-format", "stream-json",
        "--verbose",
        "--permission-mode", "plan",
        "--disallowedTools", "Write", "Edit", "Bash", "WebFetch", "WebSearch",
        "--max-turns", String(opts.maxTurns),
      ];
      if (opts.model && opts.model !== "default") {
        args.push("--model", opts.model);
      }
      args.push(tc.query);

      const child = spawn("claude", args, {
        cwd: tmpDir,
        stdio: ["ignore", "pipe", "pipe"],
        env: process.env,
      });

      let stdout = "";
      let stderr = "";
      let timedOut = false;

      const timer = setTimeout(() => {
        timedOut = true;
        child.kill("SIGKILL");
      }, opts.timeoutSec * 1000);

      child.stdout.on("data", (d) => { stdout += d.toString("utf8"); });
      child.stderr.on("data", (d) => { stderr += d.toString("utf8"); });

      child.on("close", (code) => {
        clearTimeout(timer);
        fs.rmSync(tmpDir, { recursive: true, force: true });

        let skillDiscovered = false;
        let modelUsed = opts.model;
        let costUsd = null;
        const skillsCalled = [];
        const skillFilesRead = [];

        for (const line of stdout.split("\n")) {
          const trimmed = line.trim();
          if (!trimmed.startsWith("{")) continue;
          let obj;
          try { obj = JSON.parse(trimmed); } catch { continue; }

          if (obj.type === "system" && obj.subtype === "init") {
            modelUsed = obj.model || modelUsed;
            const skills = Array.isArray(obj.skills) ? obj.skills : [];
            skillDiscovered = skills.some((s) =>
              typeof s === "string" ? s === "unslop-ui" : s?.name === "unslop-ui"
            );
          } else if (obj.type === "assistant") {
            const blocks = obj.message?.content || [];
            for (const b of blocks) {
              if (b.type === "tool_use") {
                if (b.name === "Skill") {
                  const sk = b.input?.skill || "";
                  if (sk) skillsCalled.push(sk);
                } else if (b.name === "Read") {
                  const fp = b.input?.file_path || "";
                  if (fp.includes("unslop-ui") && fp.endsWith("SKILL.md")) {
                    skillFilesRead.push(fp);
                  }
                }
              }
            }
          } else if (obj.type === "result") {
            if (typeof obj.total_cost_usd === "number") costUsd = obj.total_cost_usd;
          }
        }

        const triggered =
          skillsCalled.some((s) => s === "unslop-ui" || s === "unslop-ui:unslop-ui") ||
          skillFilesRead.length > 0;
        const passed = !timedOut && triggered === tc.should_trigger;

        resolve({
          id: tc.id,
          category: tc.category,
          query: tc.query,
          expected: tc.should_trigger,
          triggered,
          passed,
          skillDiscovered,
          skillsCalled,
          skillFilesRead,
          modelUsed,
          costUsd,
          durationMs: Date.now() - startedAt,
          exitCode: code,
          timedOut,
          stderrExcerpt: stderr ? stderr.slice(0, 200) : "",
        });
      });
    } catch (err) {
      fs.rmSync(tmpDir, { recursive: true, force: true });
      resolve({
        id: tc.id,
        category: tc.category,
        query: tc.query,
        expected: tc.should_trigger,
        triggered: false,
        passed: false,
        error: String(err),
        durationMs: Date.now() - startedAt,
      });
    }
  });
}

async function runPool(items, concurrency, fn) {
  const results = new Array(items.length);
  let next = 0;
  async function worker() {
    while (next < items.length) {
      const idx = next++;
      results[idx] = await fn(items[idx]);
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, items.length) }, worker));
  return results;
}

const opts = parseArgs(process.argv.slice(2));
const allCases = JSON.parse(fs.readFileSync(CASES_PATH, "utf8"));
const cases = opts.only ? allCases.filter((c) => opts.only.has(c.id)) : allCases;

console.log(`Running ${cases.length} trigger eval cases (model=${opts.model}, concurrency=${opts.concurrency}, maxTurns=${opts.maxTurns})...`);
const results = await runPool(cases, opts.concurrency, (tc) => runCase(tc, opts));

let tp = 0, tn = 0, fp = 0, fn = 0;
let totalCost = 0;
for (const r of results) {
  if (r.expected && r.triggered) tp++;
  else if (!r.expected && !r.triggered) tn++;
  else if (!r.expected && r.triggered) fp++;
  else fn++;
  if (typeof r.costUsd === "number") totalCost += r.costUsd;

  const mark = r.passed ? "PASS" : "FAIL";
  const exp = r.expected ? "TRIGGER" : "NO-TRIG";
  const obs = r.triggered ? "TRIGGER" : "NO-TRIG";
  const other = r.skillsCalled?.length ? ` skills=[${r.skillsCalled.join(",")}]` : "";
  console.log(`[${mark}] ${r.id.padEnd(26)} exp=${exp} obs=${obs} (${(r.durationMs / 1000).toFixed(1)}s)${other}`);
}

const total = results.length;
const passed = tp + tn;
const precision = tp + fp > 0 ? tp / (tp + fp) : 1;
const recall = tp + fn > 0 ? tp / (tp + fn) : 1;
const summary = {
  runAt: new Date().toISOString(),
  model: opts.model,
  maxTurns: opts.maxTurns,
  total,
  passed,
  failed: total - passed,
  tp, tn, fp, fn,
  accuracy: Number((passed / total).toFixed(4)),
  precision: Number(precision.toFixed(4)),
  recall: Number(recall.toFixed(4)),
  totalCostUsd: Number(totalCost.toFixed(4)),
  results,
};

fs.writeFileSync(OUT_PATH, JSON.stringify(summary, null, 2) + "\n", "utf8");
console.log(`\nSummary: ${passed}/${total} passed | TP=${tp} TN=${tn} FP=${fp} FN=${fn} | Acc=${(summary.accuracy * 100).toFixed(1)}% Prec=${(precision * 100).toFixed(1)}% Rec=${(recall * 100).toFixed(1)}% | Cost=$${totalCost.toFixed(3)}`);
console.log(`Saved to ${OUT_PATH}`);
process.exit(passed === total ? 0 : 1);
