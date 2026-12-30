# 紙 1927：雲の走りが台帳に載らない（token が取れない）の直しの写し

- 訳：`kumo-run.ps1` が `$ErrorActionPreference = 'Stop'`（22 行）のまま `kumo-set.ps1` を `&` で同じ器から呼ぶ。`kumo-set.ps1` の `Get-MailToken`（常駐が居ない時の最小の物）は `& gh auth token 2>$null` で鍵を取るが、gh は鍵と一緒に stderr へ「This token will expire…」を出す。PowerShell 5.1 は `2>$null` で捨てた stderr も Stop の時は止めの誤りにするので catch に落ち、鍵が取れていても空で返していた。
- 当たる所：「runid が拾えない」は 12-30 の分が全部 `workflow=voice-m4a.yml`（＝`kumo-run.ps1` から起こした物）。`kumo-set.ps1` を直に呼んだ分（題に印の入った走りを拾った・登録の前に始まった走りを結んだ）は載っている。
- 直し：`kumo-set.ps1` の `Get-MailToken` の中だけ `$ErrorActionPreference = 'Continue'` にする（一行）。
- 試し：`tameshi.ps1`（鍵の字は出さず「got / none」だけ）。Stop の時、前＝none・後＝got。Continue の時はどちらも got。
- 入れる一行（本人か窓が、写しを取ってから）：
  `Copy-Item C:\Users\kokoa\.claude\kumo-set.ps1 C:\Users\kokoa\.claude\kumo-set.ps1.bak-w1927; Copy-Item C:\Users\kokoa\Desktop\mahjong\wt\5\w1927-daicho\kumo-set.ps1 C:\Users\kokoa\.claude\kumo-set.ps1`
