# -*- coding: utf-8 -*-
"""紙 1806（案 #151 の 5）：同じ返しを止めるのは 2 回まで。3 回目は通して記録に残す（止まりっぱなしを防ぐ）。

数は会話（session_id）と見張りの名ごとに一つのファイル（<置き場>/<session>.<名>.txt）に持つ。
置き場は環境の W1806_KAISUU_DIR、無ければこの台本の隣の kiroku/。
「同じ返し」＝ stop_hook_active が真（前の終わりを止められて続けている）の間。偽なら数は 0 から。
読めない・書けない時は数を 0 と見る（止める・通すの決めは元のまま）。
"""
from __future__ import annotations

import os
import re
from datetime import datetime

MADE = 2


def _oki() -> str:
    return os.environ.get("W1806_KAISUU_DIR") or os.path.join(os.path.dirname(os.path.abspath(__file__)), "kiroku")


def _michi(hook_input: dict, na: str) -> str:
    sid = re.sub(r"[^A-Za-z0-9_\-]", "_", str(hook_input.get("session_id") or "nashi"))[:80]
    return os.path.join(_oki(), f"{sid}.{na}.txt")


def mae(hook_input: dict, na: str) -> int:
    """この返しを今までに続けて止めた数。"""
    if not hook_input.get("stop_hook_active"):
        return 0
    try:
        with open(_michi(hook_input, na), "r", encoding="utf-8") as f:
            return int((f.read().strip() or "0"))
    except (OSError, ValueError):
        return 0


def kaku(hook_input: dict, na: str, n: int) -> None:
    try:
        os.makedirs(_oki(), exist_ok=True)
        with open(_michi(hook_input, na), "w", encoding="utf-8") as f:
            f.write(str(n))
    except OSError:
        pass


def tooshita(hook_input: dict, na: str, n: int, reasons) -> None:
    """3 回目：通して記録に一行残し、数を 0 に戻す。"""
    try:
        os.makedirs(_oki(), exist_ok=True)
        sid = str(hook_input.get("session_id") or "nashi")[:80]
        with open(os.path.join(_oki(), "tooshita.log"), "a", encoding="utf-8") as f:
            f.write(f"{datetime.now().strftime('%m-%d %H:%M:%S')}\t{na}\t{sid}\t{n} 回止めた後に通した\t{reasons}\n")
    except OSError:
        pass
    kaku(hook_input, na, 0)
