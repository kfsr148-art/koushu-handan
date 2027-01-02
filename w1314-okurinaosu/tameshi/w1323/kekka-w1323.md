# 枠 1323 の結果：一代目の push-mine.ps1 に lock ref の送り直しを入れた前後を雲で測った

直した所：~/.claude/push-mine.ps1 の Get-PushReason に、遠くの断り「cannot lock ref 'refs/heads/…': is at … but expected …」「[remote rejected] … (incorrect old value provided)」を先を越されたと数える $lockR と、その二行をほかの訳の字に数えない所を入れた（枠 1322 の w1322/naoshi-push-mine.ps1 から）。この台だけの行（枠 1229 の fatal: Invalid revision range・secret-gate の除き）は残した。前の字は ~/.claude/push-mine.ps1.w1323-mae。
元の表：reports/w1323-kumo-mae-k2500-r53274259821.md（前・run 53274259821・success）／reports/w1323-kumo-ato-k2500-r53274262658.md（後・run 53274262658・success）。台は w1322/kumo1322.js を字のまま（表の見出しが「枠 1322 分け 2」なのはそのため）・形は clone・写しの倉だけに押した。

| 数 | mae | ato |
|---|---|---|
| 3 回り（本物の待ち）：断られた押し・origin に入った | 0・3/3 | 0・3/3 |
| 早回し 2 時間（12 回り）：断られた押し・origin に入った・済みの印 | 0・12/12・12/12 | 0・12/12・12/12 |
| 12 人同時二回：断られた押し・origin に入った・済みの印 | 0・24/24・24/24 | 0・24/24・24/24 |
| 12 人同時二回：取り込み直し | 28 | 29 |
| 残った commit・残った stash・二重に押した・消えた紙 | 0・0・0・0 | 0・0・0・0 |
| 表の中の「lock ref」「incorrect old value」の字 | 0 | 0 |

- 前の字でも lock ref の断りが一度も起きなかった。clone の形では同じ刻の押しの重なりがこの二つの字にならず、fetch first の形で断られて今までの送り直しで入っている。よってこの測りでは直しの効きは見えていない（悪くなった所も無い：数は前後で同じ）。
- 枠 1322 で 1/24→0/24 になったのは二代目の作業場の形（wt）。一代目にはその形が無いので測っていない。
