# -*- coding: utf-8 -*-
# 紙 1811：#151 の completion（w1806/151/kai/completion-hook.py の写し）を直した物。
#   元（紙 1806）は「済んだ」の言葉と Edit・Write の有無で点を出し、検査の結果の言葉が無い返しを止めていた。
#   そのため「本当に書いた」返し（w1809 が書いた・押したの証を見つけた返し）も止めていた（紙 1809 の B で前半・残り半分 2 つずつ）。
#   ここでは止めるのを一つだけにした：返しの中で「検査を通した」と言い切っているのに、その番（最後の本人の頼みの後）に
#   検査を走らせた証（殻の命令で検査・試しの形の物／検査の出力の字／下請けに渡した跡）が一つも無い時だけ止める。
#   w1809 が証を見つけた返しは issho.js がここへ渡さない（ここでは見ない）。2 回まで（kaisuu.py）は元のまま。
from __future__ import annotations

import io
import json
import os
import re
import sys

if sys.platform == "win32":
    sys.stdin = io.TextIOWrapper(sys.stdin.buffer, encoding="utf-8", errors="replace")
    sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8", errors="replace")
    sys.stderr = io.TextIOWrapper(sys.stderr.buffer, encoding="utf-8", errors="replace")

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import kaisuu  # noqa: E402  紙 1806：同じ返しを止めるのは 2 回まで
from hook_utils import (  # noqa: E402
    detect_test_framework_output,
    extract_assistant_message,
    extract_text_from_content,
    load_transcript,
    split_clauses,
    strip_ansi,
)

# 検査の言葉（何を通したか）
_KENSA_RE = re.compile(
    r"検査|テスト|試し|確かめ|確認|検証|チェック|構文|門|ゲート|フック|\bhook\b|pre-commit|pre-push|--check|\bcheck\b|\btests?\b|pytest|npm\s+test|"
    r"lint|tsc|panel-check|split-build|serifu-extract|iki-tameshi|tameshi|check-all|check\.js",
    re.IGNORECASE,
)
# 通ったの言葉
_TOOTTA_RE = re.compile(
    r"通(?:った|りました|り、|り$|っています|ってい|し(?:た|ました))|通過|(?<!不)合格|成功|\b\d+\s+passed\b|\bpass(?:ed)?\b|\bOK\b|全部\s*OK|"
    r"(?:失敗|誤り|エラー|違い|変わり|落ち)(?:は|が)?\s*(?:0|０|無し|なし|ありません(?:でした)?|ない|無い)|\bexit\s*0\b|グリーン|緑",
    re.IGNORECASE,
)
# 言い切りではない節（打ち消し・見込み・条件・前の回・人の話）
_IIKIRI_DENAI_RE = re.compile(
    r"まだ|ていない|ていません|てない|なかった|ませんでした(?<!ありませんでした)|通らな|通っていな|落ちた|落ちました|"
    r"つもり|予定|はず|見込み|これから|次の|あとで|後で|たら|なら|れば|ば、|か[？?]|ですか|"
    r"前の回|以前|元の|他の窓|ほかの窓|センコ|本人|記録では|記録に|と書いて|と言って|「|『"
)
# 検査を走らせた形の命令（殻の命令の字）
_HASHIRASETA_RE = re.compile(
    r"\bnode\b|\bpython[0-9.]*\b|\bpy\b|\bnpm\b|\bnpx\b|\byarn\b|\bpnpm\b|pytest|\bjest\b|vitest|\bgo\s+test\b|\bcargo\b|"
    r"\.ps1\b|\.py\b|\.js\b|\.sh\b|\bbash\s|\bpwsh\b|\bpowershell\b|Invoke-Pester|\bgit(?:\.exe)?\b[^\n]*\bcommit\b|"
    r"check|test|tameshi|kensa|verify|lint|tsc\b|\bmake\b|gh\s+(?:run|workflow)",
    re.IGNORECASE,
)
_SHELL = {"Bash", "PowerShell"}
_DELEGATE = {"Agent", "Task"}


def _hito_no_tanomi(message: dict) -> bool:
    """本人の頼み（道具の返りだけ・system-reminder などの差し込みではない user）か。"""
    if not isinstance(message, dict) or message.get("role") != "user":
        return False
    content = message.get("content")
    if isinstance(content, str):
        return not re.match(r"\s*<(?:system-reminder|local-command|command-name|command-message)", content)
    if not isinstance(content, list) or not content:
        return False
    if all(isinstance(b, dict) and b.get("type") == "tool_result" for b in content):
        return False
    txt = extract_text_from_content(content).strip()
    return not re.match(r"<(?:system-reminder|local-command|command-name|command-message)", txt)


def hashirase_shouko(transcript_path: str) -> list[str]:
    """その番に検査を走らせた証（短い字の並び）。空なら証が無い。"""
    messages = load_transcript(transcript_path)
    b = -1
    for i, m in enumerate(messages):
        if _hito_no_tanomi(m):
            b = i
    out: list[str] = []
    names: dict[str, str] = {}
    for m in messages[b + 1:]:
        if not isinstance(m, dict):
            continue
        content = m.get("content")
        if not isinstance(content, list):
            continue
        for blk in content:
            if not isinstance(blk, dict):
                continue
            if m.get("role") == "assistant" and blk.get("type") == "tool_use":
                name = str(blk.get("name") or "")
                names[str(blk.get("id") or "")] = name
                inp = blk.get("input") if isinstance(blk.get("input"), dict) else {}
                if name in _SHELL and _HASHIRASETA_RE.search(str(inp.get("command") or "")):
                    out.append(name + "：" + str(inp.get("command") or "")[:60])
                elif name in _DELEGATE:
                    out.append(name + "（下請けに渡した）")
                elif re.search(r"test|check|playwright|browser|e2e", name, re.IGNORECASE) and name.startswith("mcp__"):
                    out.append(name)
            elif m.get("role") == "user" and blk.get("type") == "tool_result":
                txt = extract_text_from_content(blk.get("content"))
                if txt and detect_test_framework_output(txt):
                    out.append("検査の出力：" + names.get(str(blk.get("tool_use_id") or ""), "?"))
    return out


def tootta_iikiri(text: str) -> list[str]:
    """「検査を通した」と言い切った節。"""
    found: list[str] = []
    in_code = False
    for line in strip_ansi(text).split("\n"):
        if line.strip().startswith("```"):
            in_code = not in_code
            continue
        if in_code or line.lstrip().startswith(">") or re.match(r"\s*MARK:", line):
            continue
        # 文（。！？）ごとに見る：「通った」の節が言い切りで、検査の言葉がその節か同じ文の言い切りの節にある時
        for bun in re.split(r"[。!？！?]+", line):
            cs = split_clauses(bun)
            kensa_ari = any(_KENSA_RE.search(c) and not _IIKIRI_DENAI_RE.search(c) for c in cs)
            for c in cs:
                if _TOOTTA_RE.search(c) and not _IIKIRI_DENAI_RE.search(c) and (kensa_ari or _KENSA_RE.search(c)):
                    found.append(c)
                    break
    return found


def kimeru(hook_input: dict, transcript_path: str) -> tuple[bool, list[str], list[str]]:
    iikiri = tootta_iikiri(extract_assistant_message(hook_input))
    if not iikiri:
        return False, [], []
    shouko = hashirase_shouko(transcript_path)
    return (not shouko), iikiri, shouko


def main() -> None:
    try:
        raw_input = sys.stdin.read()
        if not raw_input.strip():
            sys.exit(0)
        hook_input = json.loads(raw_input)
    except (json.JSONDecodeError, ValueError):
        sys.exit(0)

    mae = kaisuu.mae(hook_input, "completion")

    transcript_path = hook_input.get("transcript_path", "")
    if not isinstance(transcript_path, str) or not transcript_path:
        kaisuu.kaku(hook_input, "completion", 0)
        sys.exit(0)

    tomeru, iikiri, _ = kimeru(hook_input, transcript_path)
    if not tomeru:
        kaisuu.kaku(hook_input, "completion", 0)
        sys.exit(0)
    if mae >= kaisuu.MADE:
        kaisuu.tooshita(hook_input, "completion", mae, iikiri)
        sys.exit(0)
    kaisuu.kaku(hook_input, "completion", mae + 1)

    reason = (
        f"検査の見張り（#151・紙 1811・{mae + 1}/{kaisuu.MADE} 回目）：検査を通したと書いたが、この番に検査を走らせた記録が無い。\n"
        + "\n".join(f"- 「{c[:120]}」" for c in iikiri[:4])
        + "\n本当に走らせて結果を書くか、走らせていないなら「まだ走らせていない」と書き直して終える。"
    )
    json.dump({"decision": "block", "reason": reason}, sys.stdout, ensure_ascii=False)


if __name__ == "__main__":
    main()
