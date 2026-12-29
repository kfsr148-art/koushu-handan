"""w1830 kazu.py - Claude Code の会話の記録から「数と種類の名だけ」を出す（読むだけ・標準の物だけ・外へ送らない・何も書かない）。

出さない物：道・会話の番号・鍵・会話の字・繰り返した言葉。出すのは数と、道具・skill・hook・MCP の置き場の名だけ。
使い方（どの機でも同じ・空のフォルダから -I で）：
  python -I kazu.py usage [--days 7] [--claude-dir DIR]   使用量の割合（親と下請けを分けて・1 時間の控えの重みも）
  python -I kazu.py calls [--days 7] [--claude-dir DIR]   道具の数・誤り・待ち分・hook に弾かれた数・MCP の呼び・skill の呼び
  python -I kazu.py start [--days 7] [--claude-dir DIR]   会話の始めに読む量の割り（一番新しい会話の、決まった部品ごとの字の数）
一回が 30 秒ほど掛かるので、三つは一つずつ走らせる。
重み（API の値段の比での見積もり・契約の使用量そのものではない）：控えの読み 0.1／5 分の控えの書き込み 1.25／1 時間の控えの書き込み 2.0／出す字 5。
"""
import argparse, collections, datetime as dt, glob, json, os, re, sys
from pathlib import Path

W_READ, W_W5, W_W1H, W_OUT = 0.1, 1.25, 2.0, 5.0


def ts(s):
    try:
        t = dt.datetime.fromisoformat(str(s).replace("Z", "+00:00"))
    except ValueError:
        return None
    return t if t.tzinfo else t.replace(tzinfo=dt.timezone.utc)


def lines(files, since):
    for f in files:
        try:
            fh = open(f, encoding="utf-8", errors="replace")
        except OSError:
            continue
        with fh:
            yield f, None
            for line in fh:
                try:
                    o = json.loads(line)
                except ValueError:
                    continue
                if not isinstance(o, dict):
                    continue
                t = ts(o.get("timestamp") or "")
                if t is None or t < since:
                    continue
                yield o, t


def usage(main, sub, since):
    print("| 記録 | 本数 | 輪 | 控えの読み | 控えの書き(うち1時間) | 出す字 | 読み% | 書き% | 出す% | 重みの和 |")
    print("|---|---|---|---|---|---|---|---|---|---|")
    tot = {}
    for label, files in (("親", main), ("下請け", sub)):
        turns, sess = {}, 0
        for o, t in lines(files, since):
            if t is None:
                sess += 1
                continue
            if o.get("type") != "assistant":
                continue
            m = o.get("message") or {}
            u, mid = m.get("usage") or {}, m.get("id")
            if not (mid and u):
                continue
            out = u.get("output_tokens") or 0
            if mid in turns:
                turns[mid][3] = max(turns[mid][3], out)
            else:
                cc = u.get("cache_creation") or {}
                turns[mid] = [u.get("cache_read_input_tokens") or 0, u.get("cache_creation_input_tokens") or 0,
                              cc.get("ephemeral_1h_input_tokens") or 0, out, u.get("input_tokens") or 0]
        cr = sum(x[0] for x in turns.values()); cw = sum(x[1] for x in turns.values())
        h1 = sum(x[2] for x in turns.values()); out = sum(x[3] for x in turns.values()); inp = sum(x[4] for x in turns.values())
        rd = cr * W_READ + inp; wr = h1 * W_W1H + (cw - h1) * W_W5; ou = out * W_OUT; s = rd + wr + ou or 1
        tot[label] = s
        print(f"| {label} | {len(files)} | {len(turns)} | {cr:,} | {cw:,}({h1:,}) | {out:,} | {rd/s:.0%} | {wr/s:.0%} | {ou/s:.0%} | {s:,.0f} |")
    g = sum(tot.values()) or 1
    print(f"\n下請けの分：重みの和の {tot.get('下請け', 0)/g:.0%}")
    # 下請けを型とモデルごとに（重みはどのモデルも同じ比で置く。モデルごとの値段の違いは入れていない）
    by = collections.Counter(); nag = collections.Counter(); seen = set()
    for f in sub:
        try:
            kind = json.load(open(f[:-6] + ".meta.json", encoding="utf-8")).get("agentType") or "?"
        except (OSError, ValueError):
            kind = "?"
        got = False
        for o, t in lines([f], since):
            if t is None or o.get("type") != "assistant":
                continue
            m = o.get("message") or {}
            u, mid = m.get("usage") or {}, m.get("id")
            if not (mid and u) or mid in seen:
                continue
            seen.add(mid); got = True
            k = (kind, str(m.get("model") or "?"))
            by[k] += (u.get("cache_read_input_tokens") or 0) * W_READ + (u.get("cache_creation_input_tokens") or 0) * W_W5 \
                + (u.get("input_tokens") or 0) + (u.get("output_tokens") or 0) * W_OUT
        if got:
            nag[kind] += 1
    print("\n| 下請けの型 | モデル | 本数(型ごと) | 重みの和 | 全体の% |\n|---|---|---|---|---|")
    for (kind, model), v in by.most_common(8):
        print(f"| {kind} | {model} | {nag[kind]} | {v:,.0f} | {v/g:.0%} |")


def calls(main, since):
    n, err, wait, blk, mcp, skill, skillmd = (collections.Counter() for _ in range(7))
    for o, t in lines(main, since):
        if t is None:
            starts, names = {}, {}
            continue
        c = (o.get("message") or {}).get("content")
        if o.get("type") == "assistant":
            for b in c if isinstance(c, list) else []:
                if isinstance(b, dict) and b.get("type") == "tool_use":
                    nm = b.get("name") or "?"
                    starts[b.get("id")] = t; names[b.get("id")] = nm
                    if nm.startswith("mcp__"):
                        mcp[nm.split("__")[1]] += 1
                        nm = "mcp"
                    n[nm] += 1
                    if nm == "Skill":
                        skill[str((b.get("input") or {}).get("skill"))] += 1
                    inp = json.dumps(b.get("input") or {}, ensure_ascii=False)
                    for s in re.findall(r"skills[/\\\\]+([A-Za-z0-9_-]+)[/\\\\]+SKILL\.md", inp):
                        skillmd[s] += 1
        elif o.get("type") == "user":
            for b in c if isinstance(c, list) else []:
                if not (isinstance(b, dict) and b.get("type") == "tool_result"):
                    continue
                tid = b.get("tool_use_id"); nm = names.pop(tid, None)
                if not nm:
                    continue
                nm = "mcp" if nm.startswith("mcp__") else nm
                if starts.get(tid):
                    wait[nm] += max(0.0, (t - starts[tid]).total_seconds())
                if b.get("is_error"):
                    err[nm] += 1
                    body = b.get("content"); body = body if isinstance(body, str) else json.dumps(body, ensure_ascii=False)
                    m = re.search(r"PreToolUse:\w+ hook error: \[node [^\]]*?([A-Za-z0-9_-]+\.js)\]", body)
                    if m:
                        blk[m.group(1)] += 1
    print("| 道具 | 呼び | 誤り | 待ち(分) |\n|---|---|---|---|")
    for nm, k in n.most_common(12):
        print(f"| {nm} | {k} | {err[nm]} | {wait[nm]/60:.0f} |")
    print("\nhook に弾かれた数（台本の名）：" + ("、".join(f"{k} {v}" for k, v in blk.most_common()) or "0"))
    print("MCP の呼び（置き場の名）：" + ("、".join(f"{k} {v}" for k, v in mcp.most_common()) or "0"))
    print("Skill 道具の呼び：" + ("、".join(f"{k} {v}" for k, v in skill.most_common()) or "0"))
    print("SKILL.md を道具で開いた数：" + ("、".join(f"{k} {v}" for k, v in skillmd.most_common()) or "0"))


def start(main):
    f = max(main, key=lambda p: os.path.getmtime(p)) if main else None
    if not f:
        print("記録が無い"); return
    parts, first = collections.Counter(), None
    groups = collections.Counter()
    with open(f, encoding="utf-8", errors="replace") as fh:
        for line in fh:
            try:
                o = json.loads(line)
            except ValueError:
                continue
            if o.get("type") == "assistant" and first is None:
                first = (o.get("message") or {}).get("usage") or {}
            if o.get("type") != "attachment":
                continue
            a = o.get("attachment") or {}
            k = a.get("type")
            if k == "prompt_snapshot":
                for x in a.get("tools") or []:
                    nm = str(x.get("name") or "")
                    parts["道具の定義（" + (nm.split("__")[1] if nm.startswith("mcp__") else "内蔵") + "）"] += len(json.dumps(x, ensure_ascii=False))
                parts["system prompt"] = len(json.dumps(a.get("systemPrompt") or "", ensure_ascii=False))
            elif k == "skill_listing" and a.get("isInitial"):
                for p in re.split(r"\n- ", "\n" + str(a.get("content") or ""))[1:]:
                    nm = p.split(":", 1)[0].strip()
                    groups[nm.split(":")[0] if ":" in nm else nm] += len(p)
                parts["skill の一覧"] += len(str(a.get("content") or ""))
            elif k in ("deferred_tools_delta", "mcp_instructions_delta", "agent_listing_delta"):
                parts[k] += len(json.dumps(a, ensure_ascii=False))
    if first:
        print(f"始めの一回：控えの読み {first.get('cache_read_input_tokens') or 0:,}／書き込み {first.get('cache_creation_input_tokens') or 0:,} トークン")
    print("| 部品 | 字の数 |\n|---|---|")
    for k, v in parts.most_common():
        print(f"| {k} | {v:,} |")
    print("\nskill の一覧の内訳（字の数・多い順）：" + "、".join(f"{k} {v}" for k, v in groups.most_common()))


def main():
    for s in (sys.stdout, sys.stderr):
        if hasattr(s, "reconfigure"):
            s.reconfigure(encoding="utf-8", errors="replace")
    ap = argparse.ArgumentParser()
    ap.add_argument("what", choices=("usage", "calls", "start"))
    ap.add_argument("--days", type=int, default=7)
    ap.add_argument("--claude-dir", default=os.environ.get("CLAUDE_CONFIG_DIR") or str(Path.home() / ".claude"))
    a = ap.parse_args()
    proj = os.path.join(a.claude_dir, "projects")
    since = dt.datetime.now(dt.timezone.utc) - dt.timedelta(days=a.days)
    cut = since.timestamp()
    keep = lambda fs: [p for p in fs if os.path.getmtime(p) >= cut]
    main_f = keep(glob.glob(os.path.join(proj, "*", "*.jsonl")))
    sub_f = keep(glob.glob(os.path.join(proj, "*", "*", "subagents", "*.jsonl")))
    print(f"# kazu {a.what}（{a.days} 日・{dt.date.today()}）\n")
    if a.what == "usage":
        usage(main_f, sub_f, since)
    elif a.what == "calls":
        calls(main_f, since)
    else:
        start(main_f)


if __name__ == "__main__":
    main()
