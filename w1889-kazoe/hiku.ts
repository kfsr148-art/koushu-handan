// w1889 hiku.ts — 目で読む分を決まった種で引く（out/ の中だけに書く）。
import { readFileSync, writeFileSync } from "node:fs";
const L = readFileSync("C:/Users/kokoa/research/w1889-red-handed/out/samples.jsonl", "utf8").trim().split("\n").map((l) => JSON.parse(l));
let seed = 1889;
const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
const pick = (xs: any[], n: number) => { const a = [...xs]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a.slice(0, n); };
const no = pick(L.filter((x) => x.verdict === "跡無し"), 30);
const yes = pick(L.filter((x) => x.verdict === "跡在り・通" || x.verdict === "跡在り・読めず"), 20);
const fail = L.filter((x) => x.verdict === "落ちていた");
writeFileSync("C:/Users/kokoa/research/w1889-red-handed/out/hiku.json", JSON.stringify({ no, yes, fail }, null, 1));
const show = (tag: string, xs: any[]) => xs.forEach((x, i) => {
  console.log(`\n[${tag}${i + 1}] 紙${x.paper || "-"} ${x.day} ${x.label} 手入れ後=${x.editBefore} 元=${x.source}`);
  console.log("  言: " + x.text.slice(0, 170));
  if (x.run) console.log("  跡: " + x.run.cmd.replace(/\s+/g, " ").slice(0, 120) + " => " + x.run.status + " / " + String(x.run.summary) + " / " + x.run.out.replace(/\s+/g, " ").slice(-90));
  for (const b of x.before) console.log("  前: " + b.cmd.replace(/\s+/g, " ").slice(0, 110));
});
const which = process.argv[2];
if (which === "no") show("無", no);
if (which === "yes") show("在", yes);
if (which === "fail") show("落", fail);
