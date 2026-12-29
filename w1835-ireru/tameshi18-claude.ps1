# 紙 1835：偽の claude（試しだけ）。標準入力の紙の字を読み、一行目の「# <紙の名>」と NEMURU=<秒> を取り、
#   tameshi18-te.js で入った形の写しの家（env T18_IE）の hook を字のとおりに走らせながら、共有の写しの git（env T18_CLONE）に
#   自分の一つのファイルを書いて名指しで commit する。結果は env T18_OUT に。止められた数が 0 で commit が入れば MARK: OWARI。
$t = [Console]::In.ReadToEnd()
$name = 'nanashi'; $pp = $t; $ix = $t.IndexOf('----- paper -----'); if ($ix -ge 0) { $pp = $t.Substring($ix) }; if ($pp -match '(w[0-9]{4}-[a-z0-9-]+\.md)') { $name = $Matches[1] }
$nemu = 0; if ($t -match 'NEMURU=([0-9]+)') { $nemu = [int]$Matches[1] }
$te = Join-Path (Split-Path -Parent $MyInvocation.MyCommand.Path) 'tameshi18-te.js'
$r = & node $te $env:T18_IE $env:T18_CLONE $name $env:T18_OUT $nemu 2>&1 | ForEach-Object { [string]$_ }
[Console]::Out.WriteLine('tameshi18 ' + $name + ' ' + (@($r) -join ' '))
if ((@($r) -join ' ') -match 'ok') { [Console]::Out.WriteLine('MARK: OWARI'); exit 0 }
[Console]::Out.WriteLine('MARK: TOCHUU')
exit 0
