# 紙 1890 の下書き：入れるならどこに何を足すか（本物は変えない）

本物の `~/.claude/nidaime-shigoto.ps1` は触っていない。入れると本人が決めた時だけ、次の二つを足す。

## 1. 紙の決まり（`$rulesOnaji` の終わり・1783 行の `The LAST line ...` の前）に足す一行

```
Just before the MARK line, write two lines that let a machine check your main claim: "確かめ：<one read-only command: git show/log/ls-tree/grep/rev-parse/cat-file/ls-files/diff/rev-list, or node --check <file>, run with no shell in the koushu-handan clone; no ; && | > < $( ) or newline>" and "出るはず：<text that appears in its output, or a number, or 通る/落ちる>".
```

### 紙 1982 で足した三つ（`kekka.md` の 5・7 の「合わない」3 件と弱い確かめ 1 件から）

- **その clone の物だけ**：別のリポジトリ（koushu-state など）の commit や字は、clone では「無い」になる（y1227-sandaime-obi-1）。
- **`git grep` は `-- <道>` を付ける**：場所を絞らないと木の全部を舐めて 20 秒で切れる（w9194-yomu-26・27）。
- **いつも合ってしまう確かめは書かない**：何も無ければ 0 になる数（`git log --grep=… ` の 0）は、言い切りが嘘でも合う（1886）。

足した後の一行（入れる字は `w1982-kensan/ato/nidaime-shigoto.ps1` の `$rulesKensan`・日本語は `J '\u…'` で書く。台本が ASCII だけのため）：

```
Just before the MARK line, write two lines that let a machine check your main claim: "確かめ：<one read-only command: git show/log/ls-tree/grep/rev-parse/cat-file/ls-files/diff/rev-list, or node --check <file>, run with no shell in the clone above; no ; && | > < $( ) or newline>" and "出るはず：<text that appears in its output, or a number, or 通る/落ちる>". Check only what is in that clone (a commit or file of another repository is not found there); give git grep a path (git grep <word> <commit> -- <path>); never write a check that always matches (such as a count that is 0 whenever nothing is there). When you hand work to a helper (the Agent tool), put this line into its prompt: "End your reply with two lines for your main claim: 確かめ：<one read-only git command or node --check <file>, no shell signs> and 出るはず：<text or number its output shows>"; run that check yourself before you use the reply.
```

終わりの一文（下請けにも同じ二行）は紙 1982 の 2。下請けへの頼み書きのひな型には `.claude/skills/mawashi/SKILL.md` の四の2の2の2 と `.claude/agents/hataraki-1〜3.md` の孫の行に同じ字を置いた。

## 2. どこで `kensan.js` を呼ぶか

`Test-JouA`（lock A・`kakari.js oshita` の後・答えが `MARK: OWARI` の時だけ）の続きに置く。答えはもう `nidaime-jou-a-<Slot>.txt` に書かれているので、それをそのまま渡す。

（紙 1982 で替えた所：OWARI だけでなく返りが来た時はいつも、lock A の前に一回だけ呼ぶ `Test-Kensan` にした。返りは自分の `nidaime-kensan-<Slot>.txt` に書いて渡す。`kensan.js` は `~/.claude/kensan.js` に置き、`--kiroku <Root>\iki` で日ごとの数を `iki/kensan-hi.json` に出す。下の字は紙 1890 の時の案のまま残す。）

```powershell
  # w1890: 返りの終わりの「確かめ：」を走らせ直して照らす（試しの間は止めない・記録だけ）
  $kj = Join-Path $HandanDir 'w1890-kensan\kensan.js'
  if (Test-Path $kj) {
    $ko = & node $kj $af --dir $HandanDir --json 2>$null
    Log ('w1890 kensan ' + $name + ' ' + $LASTEXITCODE + ' ' + $ko)
    # 止めにするなら：if ($LASTEXITCODE -eq 1) { return '確かめの命令が出るはずと合わなかった（kensan.js）' }
  }
```

- 初めは**記録だけ**（Log）にし、止めにはしない。今回の 30 枚で「合わない」の多くが命令の書き方の悪さだったため（`kekka.md` 参照）、止めにすると良い返りまで TOCHUU に落ちる。
- 「走らせない」「形が無い」は止めにしない（書き手の書き方の問題で、返りの中身が違うとは言えない）。
- 止めに上げるのは、記録で「合わない」のうち返りが本当に違っていた割合が十分高いと分かってから。上げる時は lock A と同じく `jou.js` で数える。
