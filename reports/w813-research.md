# w813 調べ：止まった訳を記録し、訳から直してから次を試す形（imozuru Gear 1）
原文の控え：C:/Users/user/research/retry-root-cause/sources/（4本。AWS の段上げの頁は 404 で取れず）

## 1. 止まった時に残す物の定番
- 影響・止めた/直した手・根の訳（複数可）・再発を防ぐ次の手を一件の書き物に。訳は「十分深いか」を見直す側が確かめる。人を責めず、寄与した訳に絞る。https://sre.google/sre-book/postmortem-culture/ （元一つ・Google の章本体）
- 書く引き金を先に決めておく：人の手が入った・解決が一定時間を超えた・見張りが見落として人が見つけた・誰かが求めた。同上（元一つ）
- 段の並び（時系列）・影響・根の訳・うまくいった事/いかなかった事・次の手、が型の定番。https://notes.kodekloud.com/docs/Fundamentals-of-SRE/Incident-Management/Blameless-Postmortem-Culture/page ／ https://incident.io/blog/sre-incident-postmortem-best-practices （二つ・どちらも二次）
- 機械の側の最小の記録は「何回受けたか（受信回数）」と、退けた先（DLQ）での元の中身。https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/sqs-dead-letter-queues.html （元一つ）

## 2. 訳の分け方と分けごとの次の手
- 一時的（時間切れ・混雑・相手の一時停止）→間を空けて回数を区切って試し直す／永続（中身の形が違う・版が合わない・作りの穴）→試し直さず即退ける。https://dev.to/rosgluk/dead-letter-queues-handling-poison-messages-in-distributed-systems-7p3 ／ https://oneuptime.com/blog/post/2026-08-14-poison-message-dead-letter-backoff/view （二つ・どちらも二次）
- 「試しても必ず無駄」と分かる訳だけを試し直さない型として名指し、残りは回数と時間で区切る。名指しは控えめに。https://docs.temporal.io/encyclopedia/retry-policies ／ https://docs.temporal.io/design-patterns/non-retryable-errors （二つ・同じ所の文書）
- テストの揺れの訳の定番：並行・未定義の振る舞い頼み・外の部品・土台（基盤）の不調。土台の不調だけ丸ごと試し直してよい。https://rwx.com/blog/strategies-for-handling-flaky-tests ／ https://testing.googleblog.com/2016/05/ （二つ）
- 「権限・人の決めが要る」を独立の分けとして挙げる元は見つからず（AWS は「手順書で直らない時は上の人へ」とだけ）。https://docs.aws.amazon.com/wellarchitected/latest/framework/ops10-bp04.html 相当（元一つ・頁取得は 404）
- 訳が分かって回避の手がある物は「既知の誤り」として台帳（KEDB）へ。次に同じ止まりが来たら、まず台帳を引き回避を当て、後で根の直しに替えて台帳から外す。https://www.pluralsight.com/resources/blog/tech-operations/known-error-database-example ／ https://www.ibm.com/think/topics/problem-management （二つ）

## 3. 同じ物が同じ訳でまた止まった時
- 回数に上限（AWS は受信回数 maxReceiveCount、目安5以上）を置き、超えたら退け場へ移して流れを止めない。退け場から戻して再び落ちた物は輪にせず別の保管へ。SQS 文書（上）／ oneuptime（上）（二つ）
- 試し直しは「隠す」だけ。揺れの多い物は隔離し、根の訳を特定・直して、多数回通るのを見てから戻す（GitLab は100回超の通り）。https://handbook.gitlab.com/handbook/engineering/testing/quarantine-process/ ／ https://blog.gradle.org/how-we-handle-flaky-tests-in-gradle （二つ）
- 前の訳を次の試しへ渡す形：失敗の信号を文に直して記憶に残し、次の試しの前置きに足す（Reflexion）。https://arxiv.org/abs/2303.11366 （元一つ・研究）

## 4. 訳が分からない時の決め
- 段上げの引き金は「手順書で直らない」か「決めた時間が過ぎた」。分数は重さ（深刻さ）ごとに各自で決める。https://docs.aws.amazon.com/wellarchitected/latest/framework/ops_event_response_define_escalation_paths.html ／ https://handbook.gitlab.com/handbook/eta/css/incidents/ （二つ）
- 一人で調べる時間に上限を置く「triage shot clock」。具体の分数を定めた元は無し。https://rootly.com/blog/the-triage-shot-clock-when-to-ask-for-help-during-an-incident.md （元一つ）
- 原因不明で仕事を塞ぐ時は、先に隔離して流れを戻し、調べは別立て（GitLab の fast quarantine）。GitLab 隔離（上）（元一つ）
- 五つのなぜの注意：訳を一本に絞り末端を直し所と決め込む癖があり、別の組は別の五つを出す。複数の訳の木（魚の骨）と併用。https://qualitysafety.bmj.com/content/qhc/early/2016/09/02/bmjqs-2016-005849.full.pdf ／ https://oreilly.com/ideas/the-infinite-hows （二つ）

## まとめ（こちらへの当てはめの候補・決めではない）
記録＝段・試した回・返った字・分け・次の手。分け＝一時的／入力不足／人の決め／作りの穴／不明。一時的だけ間を空けて上限つきで試し直し、他は試し直さず「既知の止まり」台帳を引いてから直す。同じ訳で2回目は台帳と前の訳を次の試しへ添える。不明は時間の上限で人へ。
