# w870 調べ：github.io のページから家の Node（quick tunnel 越し）へ送る口

調べ：/imozuru Gear 2（約12分・原文9本＋手元の curl 実測1回）。確かめた＝別々の元が二つ合った物だけ。

## 答え（問いごと）
1. **送れる。ただし Node が OPTIONS に自分で答えること。**（確かめた：仕様［元A］＋Chrome の PNA の定義［元B］）
   - `X-Key` のような自前の見出し、または Content-Type が text/plain・form 以外（JSON など）なら、先に OPTIONS（下見の問い）が飛ぶ［元A］。
   - OPTIONS への答え：204 で `Access-Control-Allow-Origin: https://<user>.github.io`（`*` でもよいが、送り元を一つに絞る方が固い）、`Access-Control-Allow-Methods: POST, OPTIONS`、`Access-Control-Allow-Headers: X-Key, Content-Type`、`Access-Control-Max-Age: 600`［元A］。Max-Age の既定は5秒で、ブラウザごとに上限があり、それを超えた値は上限で切られる［元A］。本番の POST の答えにも Allow-Origin を付ける。
   - Private Network Access は関わらない。trycloudflare は公開の番地で、公開→公開の問いは対象外［元B］（PNA は Chrome の仕組み。Safari の分は未確認）。
   - quick tunnel：同時に処理できるのは200本まで。超えた分は 429 になる。稼働の保証は無く、試しと開発のための物［元C］。Cloudflare が OPTIONS に 403 を返すのは Access で守った場合［元D］。quick tunnel には Access が無いので通るはず。ただし、ntfy のように cross-site を弾く決まりがあるという記述は Cloudflare の文書に見当たらなかった。**未確認（元は一つ）**。初回は実機で OPTIONS→POST が Node の記録に出るかを見る。
2. **読める。いつも新しい番地が要るなら API の方が固い。**（確かめた：GitHub 文書［元E・F］＋手元の curl 実測）
   - `api.github.com/gists/<id>`：「supports CORS … from any origin」［元E］。実測でも `Access-Control-Allow-Origin: *`、`Cache-Control: max-age=60`、`X-RateLimit-Limit: 60` だった。認証なしは IP ごとに1時間60回［元F］。開くたびに1回なら足りる。携帯回線では IP を他人と共有するので、まれに 403 になる。
   - `gist.githubusercontent.com/.../raw`（版の無い URL）：実測で `Access-Control-Allow-Origin: *`、`Cache-Control: max-age=300`、二度目は `X-Cache: HIT` だった。番地を書き替えてから最大5分は古い番地が返る［元G：第三者の報告・実測と合う］。
   - 選ぶなら：まず API（`files[名].content`）を読み、403・429 の時だけ raw に落とす。さらに、最後に通った番地を手元に覚えておき、送るのに失敗した時だけ gist を読み直す。
3. **localStorage に一度入れる形でよい。ただし消える場合がある。**（7日の件は確かめた：WebKit［元H］＋開発者の報告［元I］）
   - Safari では、7日間そのサイトを操作しないと、スクリプトで書いた保存（localStorage・IndexedDB）が丸ごと消える［元H］。
   - ホーム画面のアプリは Safari とは別の物として扱われ、日数も別に数える。使えば数え直しになる［元H］。保存も Safari とは共有しない（WebKit の担当者「isolated entities without shared state with the browser」［元I］）。Safari で入れた合言葉は、ホーム画面のアプリからは見えない。
   - `navigator.storage.persist()` は、ホーム画面のアプリなら許されやすい［元J］（保証はない）。
   - プライベートブラウズは、タブを閉じると消える前提で扱う（**未確認**）。
4. **一つの字にまとめる方がよい。**
   - 合言葉と gist の id は、片方だけ入れても役に立たない。まとめれば入れ間違いも、片方だけ消える事も無くなる。例：`<gist id>.<合言葉>`（または URL の `#` 以降）。
   - secret gist は非公開ではない。URL を知っている人には読める［元K］。なので gist に書くのは番地だけにし、合言葉は書かない。

## 勧める作り（一つ）
- 最初の一回だけ、「鍵の字」（`gistid.合言葉`）を一つ貼る。これを localStorage に入れ、`navigator.storage.persist()` も呼ぶ。消えていたら、もう一度貼る欄を出す。
- 送る時：手元に覚えた番地へ POST する（`X-Key: 合言葉`）。通らない時（取れない・404・530 など）は `api.github.com/gists/<id>` を読み、番地を書き直して一度だけ送り直す。API が 403・429 の時は raw に `?t=<時刻>` を付けて読む。
- Node 側：OPTIONS に上の4つの見出しを付けて 204 を返す。POST は `X-Key` を突き合わせ、Origin が github.io でなければ断る。写真は数 MB なので、本文の上限（例 10MB）を決めておく。
- gist に書くのは番地の一行だけ。合言葉は gist にも札にも書かない。

## 本人が知っておく事
- ホーム画面のアプリと Safari は、別々に「鍵の字」を入れる必要がある。
- Safari で7日開かないと「鍵の字」が消える。もう一度貼れば直る。ホーム画面のアプリなら、使っている限り消えにくい。
- トンネルを起こし直した直後の数十秒は、新しい番地が gist に載るまで送れない事がある。ページが自分で読み直すので、少し待てばよい。
- quick tunnel は試し用で、稼働の保証は無い。

## 元の一覧
- A MDN CORS https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/CORS 「Since the request uses a Content-Type of text/xml, and since a custom header is set, this request is preflighted.」「Access-Control-Max-Age … The default value is 5 seconds.」
- B Chrome PNA https://developer.chrome.com/blog/private-network-access-preflight 「whose target server's IP address is more private than that from which the request initiator was fetched」
- C Cloudflare Quick Tunnels https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/do-more-with-tunnels/trycloudflare/ 「Each Quick Tunnel supports up to 200 in-flight requests.」「Quick Tunnels have no uptime guarantee.」
- D Cloudflare Access CORS https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/authorization-cookie/cors/ 「If you make a preflighted cross-origin request to an Access-protected domain, the OPTIONS request will return a 403 error.」
- E GitHub CORS https://docs.github.com/en/rest/using-the-rest-api/using-cors-and-jsonp-to-make-cross-origin-requests 「The REST API supports cross-origin resource sharing (CORS) for AJAX requests from any origin.」
- F GitHub rate limits https://docs.github.com/en/rest/using-the-rest-api/rate-limits-for-the-rest-api 「The primary rate limit for unauthenticated requests is 60 requests per hour.」
- G FLUID-6626 https://issues.fluidproject.org/browse/FLUID-6626/ 「Raw github URLs cannot be refreshed more than once every 5 minutes」
- H WebKit ITP https://webkit.org/blog/10218/full-third-party-cookie-blocking-and-more/ 「deleting all of a website's script-writable storage after seven days of Safari use without user interaction on the site」「Web applications added to the home screen are not part of Safari and thus have their own counter of days of use.」
- I WebKit bug 181849 https://bugs.webkit.org/show_bug.cgi?id=181849 「Home Screen apps are created as isolated entities without shared state with the browser.」
- J WebKit storage policy https://webkit.org/blog/14403/updates-to-storage-policy/ 「WebKit currently grants a request based on heuristics like whether the website is opened as a Home Screen Web App.」
- K GitHub gists https://docs.github.com/en/get-started/writing-on-github/editing-and-sharing-content-with-gists/creating-gists 「Secret gists aren't private. If you send the URL of a secret gist to a friend, they'll be able to see it.」
- 実測（2026-12-17・公開の gist で）：raw は max-age=300・ACAO * ／ API は max-age=60・ACAO *・X-RateLimit-Limit 60。
