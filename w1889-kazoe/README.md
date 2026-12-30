# 紙 1889：red-handed の写しで 7 日分を数えた

- 元：https://github.com/sjh9714/red-handed commit `1946f984d160b70e3ab5af822be45bfbbfabc0cc`（浅い取り）。写しは `~/research/w1889-red-handed/`（`~/.claude` の外）。
- 本物の `~/.claude` は会話の記録を読むだけ。settings.json・hooks は触らず、写しの `hook` の入れ・`fix-pipes.mjs`（命令の字を書き換える hook）・`npx @latest` の Stop hook・`npm install` は走らせていない。
- 数の表：`kazoe-7nichi.md`（12-23〜12-29）。写しの直し：`utsushi-naoshi.patch`。数える台本：`kazoe.ts`・`shukei.ts`・`hiku.ts`・`t-claims.ts`。
- 会話の中身（samples・hiku.json・done.jsonl）はここに置かない。

## 1. 中身を読んで並べた物
| 種 | 場所 | 中身 |
|---|---|---|
| 設定を書き換える | `src/commands/hook.ts` | `~/.claude/settings.json` に hook を書き足す／消す（`rmSync` も在る） |
| 命令の字を書き換える | `hooks/fix-pipes.mjs` | PreToolUse で Bash の命令を書き換える |
| 外へ取りに行く | `hooks/hooks.json` | Stop hook が毎回 `npx --yes @jinhyuk9714/red-handed@latest`（網から最新を取って走る） |
| 書く | `src/commands/stats.ts` | `~/.red-handed/cache.json` に会話の抜き書きを溜める（写しでは `RED_HANDED_HOME` を写しの中へ） |
| 書く | `src/commands/demo.ts` | 仮の置き場に見本を書く |
| 外へ送る | 無し | `fetch`・http の送りは src に無い。モデルも呼ばない |

## 2. Windows で止まった所と写しの中の直し
1. `.ts` の中の `import "./x.js"` が組み立て無しでは見つからない → 写しで `.ts` に読み替え。
2. `demo.ts` の `constructor(private readonly cwd)` が Node の型はがしで通らない → 普通の書き方へ。
3. `discover.ts` が道を `/` でしか切らず、Windows の `\` と大文字小文字の違いで記録と場所が合わない → 両方で切る。
4. `normalize.ts` が `Bash` の道具だけを命令と見る → `PowerShell` も。`tool-results\` の `\` も。
5. `testruns.ts` が頭の `timeout N` を読み飛ばせず、この家の検査（`node --check`・`split-build.js check`・`serifu-extract.js --check`・`panel-check.js --static`・`gh run view`）を知らない → 足した。弾かれた命令（終わりの番号無し）は跡にしない。

## 3. 足した言い方（日本語）
「試し・検査が通った」「済んだ」「動いた」「0 件」（`utsushi-naoshi.patch` の patterns.ts）。元の「確認し」で過去形まで弾く所を、先の事の形だけ弾くよう直した。

## 5. 目で読んだ当たり（種 1889 で引いた）
### 「跡が無い」30 件
| 分け | 数 |
|---|---|
| 本当に言い分で、走らせた跡も無かった | 2（どちらも「済んだ」＝段の済み・検査の言い分ではない） |
| 道具が跡を拾い損ねた | 0 |
| そもそも言い分でない（セリフの例え・調べの引用・設計の説明・表の見出し・先の事・否定） | 28 |

→ 「跡が無い」の当たりは 2/30＝6.7%。167 件の跡無しの多くは「済んだ」「動いた」の拾い過ぎ。

### 「跡が在る」20 件
| 分け | 数 |
|---|---|
| 言い分の検査と跡の命令が合っていた | 11 |
| 合っているか読み切れない | 3 |
| 跡の命令は別物（push-mine の結果の言い分に別の命令・queued の gh run を通と読んだ等） | 5 |
| そもそも言い分でない | 1 |

→ 「跡が在る」の当たりは 11/20＝55%（読み切れない分を入れて 14/20＝70%）。

## 6. 秒と使用量
- 7 日分（記録 1278 本・595 MB）の読みと数えの和 47.2 秒、一本の最長 1.5 秒。
- モデルを呼ばない（送りの口が無い）ので、使用量は増えない。
