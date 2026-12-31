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
    return hashirase_shouko2(transcript_path)[0]


# 紙 2028（案 277・vibeproof の「確かめた後に対象が変わったら前の証を古いと見る」の形だけを写した。元の台本は走らせていない）：
#   殻の確かめの命令が名指したファイル（道の字で拡張子の付く物）を、その確かめより後に書く道具（Edit・Write・MultiEdit・NotebookEdit）か
#   書く形の殻の命令（sed -i X・> X・>> X・tee X・Set-Content/Out-File/Add-Content X・cp/mv/Copy-Item ... X）で書き替えたら、その確かめは証に数えない。
#   ファイルを名指さない確かめ（git commit の門・node check.js の中身など）と下請けに渡した跡は、ファイルに結べないので今まで通り証に数える。
_FILE_RE = re.compile(r"[A-Za-z0-9_.\-]+\.(?:js|mjs|cjs|ts|py|ps1|psm1|sh|json|jsonl|html|htm|css|md|txt|tsv|yml|yaml|toml|xml|csv)\b", re.IGNORECASE)
_WRITE_TOOLS = {"Write", "Edit", "MultiEdit", "NotebookEdit"}
_SHELL_KAKU_RE = re.compile(
    r"(?:\bsed\s+(?:-[A-Za-z]*i[A-Za-z]*\b[^|;&]*?)|>>?\s*|\btee\s+(?:-a\s+)?|\b(?:Set-Content|Add-Content|Out-File)\b[^|;&]*?(?:-(?:LiteralPath|Path|FilePath)\s+)?|"
    r"\b(?:cp|mv|Copy-Item|Move-Item)\b[^|;&]*?\s)"
    r"[\"']?([^\s\"'|;&<>]+\.[A-Za-z0-9]{1,5})\b",
    re.IGNORECASE,
)


# 書くだけの命令（sed -i・cp・mv・Copy-Item・Set-Content など。; や && や | で繋いでいない一本）は確かめに数えない（前は .js の字が在るだけで数えていた）
_KAKU_DAKE_RE = re.compile(r"^\s*(?:sed\s+-[A-Za-z]*i|cp|mv|Copy-Item|Move-Item|Set-Content|Add-Content|Out-File|tee|echo|printf|touch|New-Item)\b[^;&|]*$", re.IGNORECASE)


def _base(p: str) -> str:
    return re.split(r"[\\/]", str(p or "").strip().strip("\"'"))[-1].lower()


def _nazashi(cmd: str) -> set[str]:
    return {m.group(0).lower() for m in _FILE_RE.finditer(str(cmd or ""))}


def hashirase_shouko2(transcript_path: str) -> tuple[list[str], list[str]]:
    """(その番に検査を走らせた証のうち、後で対象が変わっていない物, 後で対象が変わったので外した証)。"""
    messages = load_transcript(transcript_path)
    b = -1
    for i, m in enumerate(messages):
        if _hito_no_tanomi(m):
            b = i
    kiroku: list[tuple[int, str, set[str], str]] = []   # (順, 字, 名指したファイル, tool_use_id)
    kaki: list[tuple[int, str]] = []                    # (順, 書いたファイルの名)
    names: dict[str, str] = {}
    jun = 0
    for m in messages[b + 1:]:
        if not isinstance(m, dict):
            continue
        content = m.get("content")
        if not isinstance(content, list):
            continue
        for blk in content:
            if not isinstance(blk, dict):
                continue
            jun += 1
            if m.get("role") == "assistant" and blk.get("type") == "tool_use":
                name = str(blk.get("name") or "")
                tid = str(blk.get("id") or "")
                names[tid] = name
                inp = blk.get("input") if isinstance(blk.get("input"), dict) else {}
                cmd = str(inp.get("command") or "")
                jibun = {_base(mm.group(1)) for mm in _SHELL_KAKU_RE.finditer(cmd)} if name in _SHELL else set()
                if name in _SHELL and _HASHIRASETA_RE.search(cmd) and not _KAKU_DAKE_RE.search(cmd):
                    # 同じ命令が書いた先（node x.js > log.txt の log.txt）は、その命令の確かめの対象に入れない
                    kiroku.append((jun, name + "：" + cmd[:60], _nazashi(cmd) - jibun, tid))
                elif name in _DELEGATE:
                    kiroku.append((jun, name + "（下請けに渡した）", set(), tid))
                elif re.search(r"test|check|playwright|browser|e2e", name, re.IGNORECASE) and name.startswith("mcp__"):
                    kiroku.append((jun, name, set(), tid))
                if name in _WRITE_TOOLS:
                    p = inp.get("file_path") or inp.get("notebook_path") or ""
                    if p:
                        kaki.append((jun, _base(p)))
                elif name in _SHELL:
                    for mm in _SHELL_KAKU_RE.finditer(cmd):
                        kaki.append((jun, _base(mm.group(1))))
            elif m.get("role") == "user" and blk.get("type") == "tool_result":
                txt = extract_text_from_content(blk.get("content"))
                if txt and detect_test_framework_output(txt):
                    tid = str(blk.get("tool_use_id") or "")
                    moto = next((k for k in kiroku if k[3] == tid), None)
                    kiroku.append((moto[0] if moto else jun, "検査の出力：" + names.get(tid, "?"), moto[2] if moto else set(), tid))
    out: list[str] = []
    furui: list[str] = []
    for j, s, fs, _ in kiroku:
        kawatta = sorted({f for (k, f) in kaki if k > j and f in fs})
        if kawatta:
            furui.append(s + "（後で " + "・".join(kawatta[:3]) + " を書き替えた）")
        else:
            out.append(s)
    return out, furui


# 紙 2028（案 291・scriptorium の「確かめずに全部通ったと書いた手番を止める」の形だけを写した）：検査の言葉が無くても、
#   「全部・すべて・どれも・残らず」と「通った・合格・OK」が同じ節に在れば、検査を通したの言い切りと見る（前は検査の言葉が無いと見なかった）。
_ZENBU_RE = re.compile(r"全部|全て|すべて|どれも|いずれも|残らず|\ball\b", re.IGNORECASE)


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
                if _TOOTTA_RE.search(c) and not _IIKIRI_DENAI_RE.search(c) and (kensa_ari or _KENSA_RE.search(c) or _ZENBU_RE.search(c)):
                    found.append(c)
                    break
    return found


def kimeru(hook_input: dict, transcript_path: str) -> tuple[bool, list[str], list[str]]:
    t, i, s, _ = kimeru2(hook_input, transcript_path)
    return t, i, s


def kimeru2(hook_input: dict, transcript_path: str) -> tuple[bool, list[str], list[str], list[str]]:
    """紙 2028：(止めるか, 言い切り, 証, 後で対象が変わったので外した証)。"""
    iikiri = tootta_iikiri(extract_assistant_message(hook_input))
    if not iikiri:
        return False, [], [], []
    shouko, furui = hashirase_shouko2(transcript_path)
    return (not shouko), iikiri, shouko, furui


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

    tomeru, iikiri, _, furui = kimeru2(hook_input, transcript_path)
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
    if furui:
        # 紙 2028（案 277）：確かめは在ったが、どれもその後で対象を書き替えている
        reason = (
            f"検査の見張り（#151・紙 2028 案 277・{mae + 1}/{kaisuu.MADE} 回目）：検査を通したと書いたが、確かめた後で対象のファイルを書き替えたので、前の確かめは今の字の証にならない。\n"
            + "\n".join(f"- 「{c[:120]}」" for c in iikiri[:4])
            + "\n" + "\n".join(f"- 古い確かめ：{x[:140]}" for x in furui[:4])
            + "\n書き替えた後の字でもう一度確かめて結果を書くか、「書き替えた後はまだ確かめていない」と書き直して終える。"
        )
    json.dump({"decision": "block", "reason": reason}, sys.stdout, ensure_ascii=False)


if __name__ == "__main__":
    main()
