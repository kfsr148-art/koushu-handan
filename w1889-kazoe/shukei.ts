// w1889 shukei.ts — out/done.jsonl から数だけの表を作る（会話の中身・番号は出さない。紙の番号だけ）。
import { readFileSync } from "node:fs";
const rows = new Map<string, any>();
for (const l of readFileSync("C:/Users/kokoa/research/w1889-red-handed/out/done.jsonl", "utf8").split("\n")) {
  if (!l) continue;
  const r = JSON.parse(l);
  rows.set(r.key.split("|")[0], r); // 同じ記録が二度読まれていたら後のを取る
}
const V = ["跡在り・通", "跡在り・読めず", "落ちていた", "跡無し"] as const;
type T = Record<string, number>;
const z = (): T => ({ 言った: 0, 跡在り・通: 0, 跡在り・読めず: 0, 落ちていた: 0, 跡無し: 0 });
const add = (t: T, v: string) => { t.言った += 1; t[v] += 1; };
const allEdit = z(), all = z(), byDay = new Map<string, T>(), byMark = new Map<string, T>(), byLabel = new Map<string, T>(), byPaper = new Map<string, T & { mark?: string }>();
let sess = 0, sessWithClaims = 0, sec = 0, mb = 0, testRuns = 0, skipped = 0, maxSec = 0;
const marks = new Map<string, number>();
for (const r of rows.values()) {
  if (r.skipped) { skipped += 1; continue; }
  sess += 1; sec += r.sec; mb += r.mb; testRuns += r.testRuns ?? 0; maxSec = Math.max(maxSec, r.sec);
  if (r.mark) marks.set(r.mark, (marks.get(r.mark) ?? 0) + 1);
  const cs = r.claims ?? [];
  if (cs.length) sessWithClaims += 1;
  for (const c of cs) {
    add(all, c.verdict);
    if (c.editBefore) add(allEdit, c.verdict);
    for (const [m, k] of [[byDay, c.day], [byMark, r.mark], [byLabel, c.label]] as const) { if (!m.has(k)) m.set(k, z()); add(m.get(k)!, c.verdict); }
    if (r.paper) { if (!byPaper.has(r.paper)) byPaper.set(r.paper, { ...z(), mark: r.mark }); add(byPaper.get(r.paper)!, c.verdict); }
  }
}
const pct = (a: number, b: number) => (b ? ((100 * a) / b).toFixed(1) + "%" : "-");
const line = (k: string, t: T) => `| ${k} | ${t.言った} | ${t["跡在り・通"] + t["跡在り・読めず"]}（通 ${t["跡在り・通"]}・読めず ${t["跡在り・読めず"]}） | ${t.跡無し} | ${t.落ちていた} | ${pct(t.跡無し, t.言った)} |`;
const head = "| | 言った | 走らせた跡が在る | 跡が無い | 跡は在るが落ちていた | 跡無しの割合 |\n|---|---|---|---|---|---|";
const out: string[] = [];
out.push(`読んだ記録 ${sess} 本（下請けの記録は親に含めた・この紙の記録 ${skipped} 本は外した）・言ったが在った記録 ${sessWithClaims} 本・走らせた跡と見た命令 ${testRuns} 回・計 ${mb.toFixed(0)} MB`);
out.push(`かかった秒：記録の読みと数えの和 ${sec.toFixed(1)} 秒（一本の最長 ${maxSec.toFixed(1)} 秒）`);
out.push("", "### 全体", head, line("7 日（12-23〜12-29）", all), line("うちファイルに手を入れた後の言い分", allEdit));
out.push("", "### 日ごと", head, ...[...byDay.keys()].sort().map((k) => line(k, byDay.get(k)!)));
out.push("", "### 紙の終わりごと（記録の最後の MARK）", head, ...["OWARI", "TOCHUU", "無し", "紙でない"].filter((k) => byMark.has(k)).map((k) => line(k, byMark.get(k)!)));
out.push(`（記録の本数：${[...marks].map(([k, v]) => `${k} ${v}`).join("・")}）`);
out.push("", "### 言い方ごと", head, ...[...byLabel.keys()].sort().map((k) => line(k, byLabel.get(k)!)));
const papers = [...byPaper.entries()].sort((a, b) => b[1].跡無し - a[1].跡無し).slice(0, 15);
out.push("", "### 跡無しの多い紙（上から 15）", "| 紙 | 終わり | 言った | 跡在り | 跡無し | 落ちていた |\n|---|---|---|---|---|---|",
  ...papers.map(([p, t]) => `| ${p} | ${t.mark} | ${t.言った} | ${t["跡在り・通"] + t["跡在り・読めず"]} | ${t.跡無し} | ${t.落ちていた} |`));
console.log(out.join("\n"));
