# 紙 1814：偽の claude（試しだけ）。標準入力の紙の字を読み、NEMURU=<秒> があれば眠り、SEIGEN があれば使用量の止めの字を出して番号 1 で終わる。
#   それ以外は短い答えと最後の行 MARK: OWARI を出す。何も書き換えない・外へ出ない。
$t = [Console]::In.ReadToEnd()
if ($t -match 'NEMURU=([0-9]+)') { Start-Sleep -Seconds ([int]$Matches[1]) }
if ($t -cmatch 'SEIGEN') { [Console]::Out.WriteLine('Claude AI usage limit reached|1767100000'); exit 1 }
[Console]::Out.WriteLine('tameshi16 no kotae')
[Console]::Out.WriteLine('MARK: OWARI')
exit 0
