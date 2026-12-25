# 枠 四百九十二：書いた助言の文（ADV_W477）の声の計画（2026-12-03）

## 数
- 表の文：9表（std＋方言8：aomori・bushi・hakata・kyoto・miyazaki・okinawa・osaka・yoji）×7人格×場面×2案 = 6,048文
- `{入れ物}`（n・m・turn・cut・keep・yomi・lab・lab2）で切った切れ端：**重なりを除いて 6,890本**（std 938・方言にしかない物 5,938・句読点だけの「。」1本は声なし）
- 入れ物の字のための足し：`つながりの薄い牌` 1本・一盃口の `萬子の一二三` などの並び 21本（読みは「マンズのイーリャンサン」の形）
- 合わせて **6,898本**。もうある物（同じ字の advy-<8桁>）**10本**を使い回す → **作るのは 6,888本**（std 937・方言 5,929・足し 22）
- ＊頼みの見込みの 8,494本は重なりを数えた数。字が同じ切れ端は人格・方言を越えて一本で済む（advy-<字の印>）。

## 名前と読み方
- 切れ端の声 = `advy-<FNV-1a 8桁>`（今の方言の声と同じ決め・本体の advDialVoice）。
- 入れ物は今ある声で読む：数 → `advn-0〜13`（{turn} は 3・6・7・8・10・12、{n}{m} は 13 以下）／牌・字牌 → `advt-<符号>`／「白と中」の「と」→ `advd-and`／色（{yomi}）→ `color-man|pin|sou`／ほかの字 → `advy-<8桁>`。
- 本体 v1565 で組み込み済み（`advWSegs`・`advWSlotVoice`、advParts が切れ端を並べる）。**ADV_W477_VOICE=false のまま**なので、今は何も鳴らない・字は一字も変わらない（作り値 18,144 通りで、字が advWText と全部一致・使う声の名が全部「台本か直下」にあることを確かめた）。

## 台本（雲が読む物）
- `voice-plan/dial.txt` の末尾に 6,888行を足した（`名.wav.wav<TAB>読み`・読みは voice-advice-persona.js の say()・括弧なし）。今までの 28,418行は全部声があるので、走りは新しい物だけを作る。
- `voice-plan/w492-add.json`（名→字・6,898本）：声が揃った後に voice-advice-dial.json へ混ぜる元。

## 大きさ
- 今の方言の声は字あたり約570バイト（AAC 24k・tools/voice-m4a.js の BITRATE は 24k）。作る字は 277,584字 → **約158MB**。
- 公開の荷：605MB（手元の site-size.txt は 747MB）＋158MB → **約765〜905MB**。どちらの場合も 1GB の手前。

## 雲の走り
- 一本の走り＝10分担×最大23分（MAX_SEC 1380）。前回（11-25）は1分担あたり約470本／23分（字の平均32字）。今回の平均は40字なので、1分担あたり約380本 → **1本の走りで約3,800本**。
- **2本の走り**（2本目は約3,100本・20分ほど）。遅ければ3本目。1本は用意と集めを入れて約30分 → **合わせて約60分（遅ければ90分）**。
- 起こす命令（前の走りが終わってから次を起こす。concurrency は待ちを1本しか持たないので、続けて3本積まない）：
```
gh run list --workflow voice-m4a.yml --limit 3
gh workflow run voice-m4a.yml -f kind=dial
```
- 集めの段が出来た声を直下へ押し、check.yml を起こす。新しい advy は台帳（voice-used.txt）に無いので公開の荷には入らず、検査 ④ の孤児にも数えない（advy は引退扱いの形）。
- 揃ったかを見る（手元・数秒）：
```
node -e "const j=require('./voice-plan/w492-add.json'),fs=require('fs');const m=Object.keys(j).filter(n=>!fs.existsSync(n+'.m4a'));console.log('欠け',m.length)"
```

## 旗を上げる手順（欠け 0 を見てから・一つの commit で）
1. voice-advice-dial.json と voice-advice-dial.txt に足す：
```
node -e "const fs=require('fs');const a=require('./voice-plan/w492-add.json'),d=JSON.parse(fs.readFileSync('voice-advice-dial.json','utf8'));Object.assign(d,a);const o={};Object.keys(d).sort().forEach(k=>o[k]=d[k]);fs.writeFileSync('voice-advice-dial.json',JSON.stringify(o));const t=fs.readFileSync('voice-advice-dial.txt','utf8'),have=new Set(t.split(/\r?\n/).map(l=>l.split('\t')[0]));const p=fs.readFileSync('voice-plan/dial.txt','utf8').split(/\r?\n/).filter(l=>l&&l[0]!=='#'&&a[l.split('\t')[0].replace(/[.]wav[.]wav$/,'')]&&!have.has(l.split('\t')[0]));fs.writeFileSync('voice-advice-dial.txt',t+p.join('\r\n')+'\r\n');console.log('足した',p.length)"
```
2. `node pack-site.js --make-manifest` → `node pack-site.js --verify`（直下に無い 0）
3. 本体の `const ADV_W477_VOICE = false;` を `true` に・版を 1566 へ（data-ver・verTag・ver.txt）・`node serifu-extract.js` → `--check`・`node --check`
4. 一つの commit で押す（本体・ver.txt・voice-advice-dial.json/.txt・voice-used.txt・serifu）。

## 検査 ④ の当たり所
- ④ は voice-advice-dial.json の名が全部直下にあり、voice-used.txt に入っていることを見る。**声が揃う前に 1 を行うと落ちる**。だから今は voice-advice-dial.json も voice-used.txt も変えていない。
- voice-advice-dial.js を回し直す（generate）と、w492 の名は json から消える（generate は表を読まない）。回し直した時は 1 をもう一度当てる。
- 実機の合格：方言と人格を替えて書いた文の助言を鳴らし、client-errors（kh-voice-miss）に「(省)」が0本。
