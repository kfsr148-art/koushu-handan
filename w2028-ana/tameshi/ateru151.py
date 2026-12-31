# -*- coding: utf-8 -*-
# 紙 2028 する事 5：#151 completion の前の字（moto/151）と直した字（hooks-w1811/151）を、会話の記録の「終わり」ごとに当てて、止めが変わった所を出す。
#   読むだけ。会話の記録は開いて読むだけで、どこにも書かない。出すのは TSV（記録の名・刻・前・後・訳・言い切りの頭 60 字）だけ。
#   使い方：python -I -B ateru151.py <見張り 151 の在る所（hook_utils.py・kaisuu.py を借りる）> <記録の一覧のファイル> <出す TSV>
#   「終わり」＝人の頼みか Stop の断りの続きの直前と、記録の最後。返しの字＝その番の最後の道具より後の字（#150 の kiroku.js と同じ取り方）。
#   #150 が書いた・押したの証を見つけた返しは issho.js が #151 へ渡さないが、ここではその篩を掛けない（止めを多めに数える側）。
from __future__ import annotations

import importlib.util
import io
import json
import os
import re
import sys

KEEP = []   # 見張りの台本は読み込む時に sys.stdin・stdout を包み直すので、前の包みが捨てられて閉じないよう持っておく
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, sys.argv[1])


def load(name, path):
    spec = importlib.util.spec_from_file_location(name, path)
    m = importlib.util.module_from_spec(spec)
    KEEP.extend([sys.stdin, sys.stdout, sys.stderr])
    spec.loader.exec_module(m)
    KEEP.extend([sys.stdin, sys.stdout, sys.stderr])
    return m


MAE = load("c_mae", os.path.join(HERE, "..", "moto", "151", "completion-hook.py"))
ATO = load("c_ato", os.path.join(HERE, "..", "hooks-w1811", "151", "completion-hook.py"))


def rows(path):
    out = []
    with open(path, "r", encoding="utf-8", errors="replace") as f:
        for line in f:
            try:
                j = json.loads(line)
            except Exception:
                continue
            if isinstance(j, dict) and j.get("message") and j["message"].get("role") and not j.get("isSidechain"):
                out.append((j.get("timestamp") or "", {"role": j["message"]["role"], "content": j["message"].get("content")}))
    return out


def txt(m):
    return MAE.extract_text_from_content(m.get("content")) if isinstance(m, dict) else ""


def is_feedback(m):
    return m.get("role") == "user" and re.match(r"\s*Stop hook feedback", txt(m) or "") is not None


def kaeshi(msgs, b):
    last_tool = b
    for i in range(b + 1, len(msgs)):
        c = msgs[i].get("content")
        if msgs[i].get("role") == "assistant" and isinstance(c, list) and any(isinstance(x, dict) and x.get("type") == "tool_use" for x in c):
            last_tool = i
    parts = []
    for m in msgs[last_tool + 1:]:
        if m.get("role") != "assistant":
            continue
        c = m.get("content")
        if isinstance(c, str):
            parts.append(c)
        elif isinstance(c, list):
            parts += [x.get("text", "") for x in c if isinstance(x, dict) and x.get("type") == "text"]
    return "\n".join(parts)


def main():
    files = [l.strip() for l in open(sys.argv[2], encoding="utf-8") if l.strip()]
    o = open(sys.argv[3], "w", encoding="utf-8")
    n_owari = 0
    for p in files:
        try:
            r = rows(p)
        except OSError:
            continue
        msgs = [m for _, m in r]
        b = -1
        owari = []
        for i, m in enumerate(msgs):
            if MAE._hito_no_tanomi(m) and not is_feedback(m):
                if i > 0:
                    owari.append((i, b))
                b = i
            elif is_feedback(m):
                owari.append((i, b))
        owari.append((len(msgs), b))
        for k, bb in owari:
            if k <= bb + 1:
                continue
            n_owari += 1
            sl = msgs[:k]
            t = kaeshi(sl, bb)
            if not t.strip():
                continue
            i_mae = MAE.tootta_iikiri(t)
            i_ato = ATO.tootta_iikiri(t)
            if not i_mae and not i_ato:
                continue
            MAE.load_transcript = lambda _p, sl=sl: sl
            ATO.load_transcript = lambda _p, sl=sl: sl
            s_mae = MAE.hashirase_shouko("x") if i_mae else []
            s_ato, furui = ATO.hashirase_shouko2("x") if i_ato else ([], [])
            tm = bool(i_mae) and not s_mae
            ta = bool(i_ato) and not s_ato
            if tm == ta:
                why = "onaji-tome" if tm else "onaji-toosu"
            elif ta:
                why = "furui" if furui else "zenbu"
            else:
                why = "kieta"
            ts = r[k - 1][0] if k - 1 < len(r) else ""
            head = (i_ato or i_mae)[0][:60].replace("\t", " ").replace("\n", " ")
            o.write("\t".join([os.path.basename(p), ts, "tome" if tm else "toosu", "tome" if ta else "toosu", why, head, ("／".join(furui))[:160].replace("\t", " ").replace("\n", " ")]) + "\n")
    o.write("#owari\t" + str(n_owari) + "\n")
    o.close()


main()
