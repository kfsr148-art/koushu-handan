import { findClaims } from "./work/src/claims/extract.ts";
import { classifyTestCommand } from "./work/src/session/testruns.ts";
const s = [
  "検査は通った。", "試しが通りました。", "構文検査を通しました", "check.js は全部合格。", "外れ 0 件。", "誤止め 0 件でした。",
  "残り0件", "済んだ。", "納品済み", "動いた。", "動くようにします", "テストを通す", "確認しました。テストは通りました。",
  "検査が通ったら押します", "失敗 0 件", "失敗しました", "20 件中 0 件", "まだ動いていない", "push が済みました", "テストが通ります",
];
for (const x of s) console.log(JSON.stringify(x), findClaims(x).map((c) => c.label + "/" + c.strength).join(",") || "-");
for (const c of ["timeout 10 node --check a.js", "timeout 25 node check.js", "node tools/split-build.js check koushu-handan", "node serifu-extract.js --check", "gh run view 123 --log", "timeout 5 git log", "node -e 'x'"]) console.log(c, "=>", JSON.stringify(classifyTestCommand(c)));
