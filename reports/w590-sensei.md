# 枠 590：先生の一人の時の線を細かくした（雲・2,706局）

皿 … reports/cloud-shinpan-omomi-rec-20261123-104345.tsv（10824行）。analyze は core-probe.js の makeAnalyze（席・風なし・ドラ0）。偶数局＝決める用／奇数局＝確かめる用。
当て直した手 10824（analyze が落ちた 0／記録の判定と合わなかった 0／細かい値が組めなかった 0）
全員5（本体の revoteVerdict）で今の判定と食い違う手：0＝0 のはず
決める用 5408手／確かめる用 5416手

## 先生（一人だけ）：入れる前と入れた後

| 並べ | 並べる数 | 引いた線（攻め＝並び≧線） | 攻めの割合 決める用／確かめる用 | 48〜52% | 線ちょうどの手（決める用） | 今の線（6）との食い違い（0 のはず） | 当たり 決める用／確かめる用 |
|---|---|---|---|---|---|---|---|
| 今の数だけ | [oneSuitMax] | 5 | 65.4%／64.1% | 外れ／外れ | 2052 | 0 | 48.5%／48.1% |
| 入れる前（w580-a） | [oneSuitMax, 点の和, 大きい順に7つ] | 5,871,216,216,212,212,15,-1,-1 | 50.0%／47.6% | 入った／外れ | 13 | 0 | 53.9%／54.0% |
| 入れた後 A（本命） | [n, naki, −iso, acc, −sh] | 5,0,0,27,-4 | 50.0%／49.3% | 入った／入った | 79 | 0 | 53.6%／53.6% |
| 入れた後 B | [n, −iso, acc, −sh, naki] | 5,0,23,-3,0 | 50.1%／49.2% | 入った／入った | 44 | 0 | 53.5%／53.3% |
| 入れた後 C | [n, acc, −iso, −sh, naki] | 5,31,-1,-4,1 | 48.6%／47.5% | 入った／外れ | 26 | 0 | 53.2%／53.5% |
| 入れた後 D | [n, −sh, acc, −iso, naki] | 5,-4,31,0,0 | 51.0%／50.8% | 入った／入った | 323 | 0 | 53.9%／53.8% |
| 入れた後 E | [n, naki, −sh, acc, −iso] | 5,0,-4,31,0 | 51.8%／51.5% | 入った／入った | 323 | 0 | 53.7%／53.6% |
| 入れた後 F | [n, −iso, naki, acc, −sh] | 5,0,0,23,-3 | 50.1%／49.3% | 入った／入った | 44 | 0 | 53.5%／53.3% |

**選んだ並べ：A** ["naki","iso","acc","sh"]・線 [5,0,0,27,-4]（本命のまま）

## 他の10人と大元（変わらない事）

| 審判 | 引いた線 | 攻めの割合 決める用／確かめる用 | 本体の JUDGE_SOLO_LINE と同じ | 本体の線と攻めが食い違う手（0 のはず） |
|---|---|---|---|---|
| 執事 | 0,2 | 50.7%／51.6% | 同じ | 0 |
| 軍師 | -1 | 50.2%／49.7% | 同じ | 0 |
| ずんだ | 3,1207,807,200,200,-1,-1,-1,-1 | 50.1%／49.7% | 同じ | 0 |
| お嬢様 | 1,3 | 51.6%／50.4% | 同じ | 0 |
| マダム | -3,22,20,9,-4 | 50.0%／48.8% | 同じ | 0 |
| 一姫 | 2,0,0,4,7,0,2,71,-4 | 50.0%／51.1% | 同じ | 0 |
| 現場猫 | -2,-10 | 50.7%／50.0% | 同じ | 0 |
| 枝豆 | 2 | 50.3%／50.5% | 同じ | 0 |
| 紳士（AI） | -44 | 48.2%／48.2% | 同じ | 0 |
| 兎 | -2,4,8,4,-2,6,69 | 50.0%／49.9% | 同じ | 0 |
| 大元（analyze） | 0,1,-1,27,2,-3 | 49.9%／49.8% | 同じ | 0 |

＊他の審判の並べは w577-fine.js（w580-a〜c を含む）のまま。先生の並べは他の審判の数に入らない（ctx を読むだけ）ので、引き直した線は本体の線と同じ・攻めの食い違いは 0 のはず（大元・軍師などの線も同じ）。
＊「今の線との食い違い」＝並びで線を [6] に置いた時、今の tenLeans（oneSuitMax >= 6 で攻め）と攻めが違う手。先頭が oneSuitMax のままなら 0。
＊線は決める用で引き（fitLine：同点の塊の頭にだけ置く＝塊を割らない）、確かめる用にそのまま当てる。
＊鳴きが絡むか＝a.directions に「混一色／清一色／への染め」がある 2 ＋ a.yakuhaiPair 1（本体の軍師の naki の材料と同じ二つ。手の中の値だけ）。

## 本体へ入れる字

JUDGE_FINE580 の三つの読み込み（`})(); Object.keys(m.fine).forEach(function(k){ JUDGE_FINE580[k] = m.fine[k]; }); })();` の三つ目）のすぐ後、`  function judgeSoloNumber(` の前に一行：

```
  JUDGE_FINE580.sensei = function(ctx){
      /* 枠 590：先生＝いちばん多い色の厚さを、牌の数だけの5つ（枚数・鳴きが絡むか・孤立・受け入れ（残り込み）・向聴）で細かくした並べ。並べ順 ["naki","iso","acc","sh"] */
      var ORD = ["naki","iso","acc","sh"];
      var a = ctx.a, tiles = ctx.tiles;
      var cc = { man: [0,0,0,0,0,0,0,0,0,0], pin: [0,0,0,0,0,0,0,0,0,0], sou: [0,0,0,0,0,0,0,0,0,0] };
      tiles.forEach(function(t){ if(cc[t.suit]) cc[t.suit][t.num]++; });
      var tot = {}; ["man","pin","sou"].forEach(function(s){ tot[s] = cc[s].reduce(function(x, y){ return x + y; }, 0); });
      var mx = Math.max(tot.man, tot.pin, tot.sou);
      var naki = ((a.directions || []).some(function(d){ return /混一色|清一色|への染め/.test(d); }) ? 2 : 0) + (a.yakuhaiPair ? 1 : 0);
      var sh = -(a.baseShanten);
      function key(c){
        var iso = 0, acc = 0, n, k;
        for(n = 1; n <= 9; n++){
          if(c[n] === 1){ var near = 0; for(k = n - 2; k <= n + 2; k++){ if(k !== n && k >= 1 && k <= 9 && c[k] > 0) near++; } if(!near) iso++; }
          var reach = 0; for(k = n - 2; k <= n + 2; k++){ if(k >= 1 && k <= 9 && c[k] > 0) reach = 1; }
          if(reach) acc += Math.max(0, 4 - c[n]);
        }
        var v = { naki: naki, iso: -iso, acc: acc, sh: sh };
        return [mx].concat(ORD.map(function(q){ return v[q]; }));
      }
      var best = null;
      ["man","pin","sou"].forEach(function(s){
        if(tot[s] !== mx || mx === 0) return;
        var kk = key(cc[s]);
        if(!best){ best = kk; return; }
        for(var i = 0; i < kk.length; i++){ if(kk[i] !== best[i]){ if(kk[i] > best[i]) best = kk; break; } }
      });
      return best || [0].concat(ORD.map(function(q){ return (q === "naki") ? naki : (q === "sh" ? sh : 0); }));
    };   /* 枠 590 先生 */
```

JUDGE_SOLO_LINE に `sensei: [5, 0, 0, 27, -4]` を足す（一姫の後ろ・cat の前）。

かかった時間 37秒
