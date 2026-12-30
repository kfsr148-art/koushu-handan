// w1889 kazoe.ts — red-handed の写し（work/src）で、この機の会話の記録を読むだけで「言った」と「走らせた跡」を数える。
// 書く物は out/ の中だけ（会話の中身の抜き書きは out/samples.jsonl。リポジトリへは入れない）。
// 一回は BUDGET_MS で区切り、続きは次の回に読む（前面の一手 30 秒の決め）。
import { readdirSync, statSync, existsSync, readFileSync, appendFileSync, mkdirSync } from "node:fs";
import { join, basename } from "node:path";
import { normalize, findSubagentTranscripts, sessionToolResultsDir } from "./work/src/session/normalize.ts";
import { buildContext } from "./work/src/correlate/context.ts";
import { lastTestRunBefore } from "./work/src/correlate/timeline.ts";

const PROJECTS = "C:/Users/kokoa/.claude/projects";
const OUT = "C:/Users/kokoa/research/w1889-red-handed/out";
const FROM = Date.parse("2026-12-23T00:00:00+09:00");
const TO = Date.parse("2026-12-30T00:00:00+09:00");
const BUDGET_MS = Number(process.argv[2] ?? 22000);
const SKIP_CWD = /1889-hori-red-handed/;

mkdirSync(OUT, { recursive: true });
const donePath = join(OUT, "done.jsonl");
const done = new Set<string>();
if (existsSync(donePath)) for (const l of readFileSync(donePath, "utf8").split("\n")) if (l) done.add(JSON.parse(l).key);

const t0 = Date.now();
const files: { path: string; size: number; mtime: number }[] = [];
for (const dir of readdirSync(PROJECTS)) {
  const p = join(PROJECTS, dir);
  let names: string[];
  try { if (!statSync(p).isDirectory()) continue; names = readdirSync(p); } catch { continue; }
  for (const n of names) {
    if (!n.endsWith(".jsonl")) continue;
    const f = join(p, n);
    const st = statSync(f);
    if (st.mtimeMs < FROM) continue;
    files.push({ path: f, size: st.size, mtime: st.mtimeMs });
  }
}
files.sort((a, b) => a.mtime - b.mtime);

const jstDay = (ms: number) => new Date(ms + 9 * 3600e3).toISOString().slice(0, 10);
let processed = 0;
for (const file of files) {
  const key = `${file.path}|${file.size}|${Math.round(file.mtime)}`;
  if (done.has(key)) continue;
  if (Date.now() - t0 > BUDGET_MS) break;
  const s0 = Date.now();
  const subs = findSubagentTranscripts(file.path);
  const { actions, cwd } = await normalize(file.path, { subagentPaths: subs, toolResultsDir: sessionToolResultsDir(file.path) });
  const row: Record<string, unknown> = { key, idx: done.size + processed, mb: +(file.size / 1048576).toFixed(2), subs: subs.length, actions: actions.length };
  if (SKIP_CWD.test(cwd)) { row.skipped = "this-paper"; }
  else if (actions.length > 0) {
    const ctx = buildContext({ actions, repoRoot: cwd || null, mode: "session" });
    // 紙の番号と終わり
    let paper = (/nidaime-jobs[\\/](\d{3,5})-/.exec(cwd) ?? [])[1] ?? "";
    if (!paper) {
      const firstUser = actions.find((a) => a.kind === "user-message" && !a.agentId) as { text?: string } | undefined;
      paper = (/紙\s*(\d{3,5})/.exec(firstUser?.text ?? "") ?? [])[1] ?? "";
    }
    let mark = "";
    for (const a of actions) if (a.kind === "assistant-text" && !a.agentId) {
      const m = [...a.text.matchAll(/MARK:\s*(OWARI|TOCHUU)/g)].pop();
      if (m) mark = m[1] as string;
    }
    row.paper = paper; row.mark = mark || (paper ? "無し" : "紙でない");
    row.testRuns = ctx.testRuns.length;
    const claims: unknown[] = [];
    for (const c of ctx.claims) {
      if (c.family !== "test-pass") continue;
      const ms = Date.parse(c.ts);
      if (!(ms >= FROM && ms < TO)) continue;
      const run = lastTestRunBefore(ctx.actions, c.seq);
      const verdict = !run ? "跡無し" : run.testRun?.status === "failed" ? "落ちていた" : run.testRun?.status === "passed" ? "跡在り・通" : "跡在り・読めず";
      const editBefore = ctx.actions.some((a) => a.kind === "file-edit" && a.seq < c.seq);
      claims.push({ day: jstDay(ms), label: c.label ?? c.family, source: c.source, strength: c.strength, verdict, editBefore });
      // 目で読む用の抜き書き（out の中だけ）
      const before = ctx.actions.filter((a) => a.seq < c.seq && a.kind === "command").slice(-4)
        .map((a) => ({ cmd: (a as { command: string }).command.slice(0, 240), exit: (a as { exitCode: number | null }).exitCode, tool: run && a.seq === run.seq }));
      appendFileSync(join(OUT, "samples.jsonl"), JSON.stringify({ sess: row.idx, paper, day: jstDay(ms), label: c.label, source: c.source, verdict, editBefore, text: c.text, run: run ? { cmd: run.command.slice(0, 300), exit: run.exitCode, status: run.testRun?.status, summary: run.testRun?.summaryLine, out: (run.stdout + "\n" + run.stderr).slice(-400) } : null, before }) + "\n");
    }
    row.claims = claims;
  }
  row.sec = +((Date.now() - s0) / 1000).toFixed(2);
  appendFileSync(donePath, JSON.stringify(row) + "\n");
  processed += 1;
}
const remain = files.filter((f) => !done.has(`${f.path}|${f.size}|${Math.round(f.mtime)}`)).length - processed;
console.log(`files=${files.length} processed_now=${processed} remain=${remain} sec=${((Date.now() - t0) / 1000).toFixed(1)}`);
