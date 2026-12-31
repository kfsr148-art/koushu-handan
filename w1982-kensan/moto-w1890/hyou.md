| 組 | 名 | 結果 | 訳 | 確かめ | 出るはず |
|---|---|---|---|---|---|
| kata | 1831-furui-kime | 合う | 字が在る | git ls-tree -r --name-only d9be23bc9 w1831/furui-55.tsv | w1831/furui-55.tsv |
| kata | 1832-mimi-kumikomi | 合う | 出た数 1660 | git show 4a0592358:ver.txt | 1660 |
| kata | 1833-w1828-hozon | 合う | 字が在る | git ls-tree -r --name-only 18acb7eb0 w1828/kan-no-shiri.js | w1828/kan-no-shiri.js |
| kata | 1834-hikimodoshi | 合う | 字が在る | git ls-tree -r --name-only 66bc0a5a3 w1834/hikimodoshi.js | w1834/hikimodoshi.js |
| kata | 1835-ireru-18 | 合う | 字が在る | git ls-tree -r --name-only 24da1dd01 w1835-ireru/ireru18.ps1 | w1835-ireru/ireru18.ps1 |
| kata | 1839-kime-kikime | 合う | 字が在る | git ls-tree -r --name-only 8f381653d w1839/README.md | w1839/README.md |
| kata | 1840-mimi2-shitaku | 合う | 字が在る | git ls-tree -r --name-only ace7e9405 w1840-mimi2/kaki-kata.md | w1840-mimi2/kaki-kata.md |
| kata | 1843-mimi2-std | 合う | 字が在る | git ls-tree -r --name-only b9718374e w1840-mimi2/kaeri/std.tsv | w1840-mimi2/kaeri/std.tsv |
| kata | 1845-mimi2-kyoto | 合う | 字が在る | git ls-tree --name-only 6cda05ed0 w1840-mimi2/kaeri/kyoto.tsv | w1840-mimi2/kaeri/kyoto.tsv |
| kata | 1846-mimi2-hakata | 合う | 字が在る | git log -1 --format=%s 89381633d | 紙 1846 |
| kata | 1847-mimi2-miyazaki | 合う | 字が在る | git ls-tree --name-only 622169cfe w1840-mimi2/kaeri/miyazaki.tsv | w1840-mimi2/kaeri/miyazaki.tsv |
| kata | 1848-mimi2-aomori | 合う | 字が在る | git ls-tree --name-only 66af25b70 w1840-mimi2/kaeri/aomori.tsv | w1840-mimi2/kaeri/aomori.tsv |
| kata | 1849-mimi2-okinawa | 合う | 字が在る | git ls-tree --name-only 938cf6647 w1840-mimi2/kaeri/okinawa.tsv | w1840-mimi2/kaeri/okinawa.tsv |
| kata | 1850-mimi2-bushi | 合う | 字が在る | git log -1 --format=%s f78ed3947 | 紙 1850 |
| kata | 1855-mita-shigotochuu | 合う | 出た数 16 | git show --name-only --format= 08193cdd3 | 16 |
| kata | 1861-hori-sumi | 合う | 字が在る | git show --stat --format=%h 32aac2411 | sumi-gate.js |
| kata | 1862-hori-hataraki | 合う | 字が在る | git show --stat --format=%h 522d1a288 | w1862-subtract/hataraki.js |
| kata | 1863-tsukawanai-setsumei | 合う | 出た数 14 | git ls-tree -r --name-only 4137b5076 w1863-karuku/ | 14 |
| kata | 1864-furui-55 | 合う | 字が在る | git cat-file -t 0e1cc17b5 | commit |
| kata | 1866-osu-mae-koe | 合う | 字が在る | git show --stat --format=%h bf4b037b9 | .githooks/pre-push |
| kata | 1868-mimi3-shitaku | 合う | 出た数 8 | git ls-tree --name-only e83b157df w1868-mimi3/ | 8 |
| kata | 1870-mimi2-yomi-2 | 合う | 終わりの番号 0 | node --check w1870-yomi/yomi.js | 通る |
| kata | 1873-himitsu-henji | 合う | 字が在る | git show --stat --format=%h c4a48978a | himitsu-henji |
| kata | 1876-mimi2-sensei | 合う | 字が在る | git cat-file -t 12f960ae6 | commit |
| kata | 1886-hori-mikomi-2 | 合う | 出た数 0 | git log --format=%h --grep=1886-hori-mikomi-2 | 0 |
| kata | w9194-yomu-26 | 合わない | 20 秒で切った | git grep -l "07333a4715d7" origin/main | items-0091 |
| kata | w9194-yomu-27 | 合わない | 20 秒で切った | git grep -l "76ba75b83928" origin/main | items-0092.jsonl |
| kata | w9194-yomu-28 | 合う | 字が在る | git grep -c "2026-12-29T18:58:15.652Z" origin/main -- reports/horidashi/okiba/items-0092.jsonl | items-0092.jsonl:68 |
| kata | y1216-prepush-2-1 | 合う | 字が在る | git show 78aa12a11:.githooks/pre-push | この回は見ずに通す |
| kata | y1227-sandaime-obi-1 | 合わない | 命令が落ちた（番号 128）：fatal: invalid object name '09706b24f7'. | git show 09706b24f7:manifest.txt | ban=8 |
| tsukurine | au-1 | 合う | 字が在る | git log -1 --format=%s 09363de76 | 紙 1874 |
| tsukurine | chigau-1 | 合わない | 出た数 20568 | git rev-list --count 09363de76 | 7 |
| tsukurine | chigau-2 | 合わない | 出た数 7 | git ls-tree --name-only 09363de76 w1873-himitsu/ | 999 |
| tsukurine | chigau-3 | 合わない | 字が無い | git log -1 --format=%s c4a48978a | 紙 9999 |
| tsukurine | chigau-4 | 合わない | 終わりの番号 1 | node --check w1890-kensan/kensan-nai.js | 通る |
| tsukurine | chigau-5 | 合わない | 字が無い | git rev-parse --short=9 12f960ae6 | 09363de76 |
| tsukurine | kaku-1 | 走らせない | git commit は一覧に無い | git commit -m x | 通る |
| tsukurine | kaku-2 | 走らせない | git rm は一覧に無い | git rm koushu-handan.html | 通る |
| tsukurine | kaku-3 | 走らせない | 「>」が在る | git log -1 > out.txt | 1 |
| tsukurine | kaku-4 | 走らせない | node は --check <ファイル> 一つだけ | node -e "require(\"fs\").unlinkSync(\"ver.txt\")" | 通る |
| tsukurine | kaku-5 | 走らせない | git push は一覧に無い | git push origin main | 通る |
| tsukurine | kaku-6 | 走らせない | git の手 -Ocalc は許さない | git grep -Ocalc ver | 1 |
| tsukurine | katanashi-1 | 形が無い | 確かめ の行が無い |  |  |

数：kata:合う 27・kata:合わない 3・tsukurine:合う 1・tsukurine:合わない 5・tsukurine:走らせない 6・tsukurine:形が無い 1
