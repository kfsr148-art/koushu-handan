# kire.py — 紙 1870：字を SudachiPy（辞書 sudachidict_core・w1853-mimi/yomu.py と同じ別の道具）で切って、語ごとの 字・読み・品詞 を返す。
#   yomi.js が呼ぶ。入れ方（一度だけ・リポジトリの外へ）：python -m pip install --target <置き場> sudachipy sudachidict_core
#   呼び方：python -I kire.py <置き場>  … 標準入力「鍵<TAB>字」の行 → 標準出力「鍵<TAB>JSON（[[字, 読み, 品詞1, 品詞2], …]）」
import sys, json, warnings
warnings.simplefilter("ignore")
if len(sys.argv) > 1:
    sys.path.insert(0, sys.argv[1])
from sudachipy import dictionary, tokenizer
tok = dictionary.Dictionary(dict='core').create()
MODE = tokenizer.Tokenizer.SplitMode.C
sys.stdin.reconfigure(encoding='utf-8')
sys.stdout.reconfigure(encoding='utf-8', newline='\n')
for line in sys.stdin:
    line = line.rstrip('\r\n')
    if not line or '\t' not in line:
        continue
    key, text = line.split('\t', 1)
    out = []
    for m in tok.tokenize(text, MODE):
        p = m.part_of_speech()
        out.append([m.surface(), m.reading_form(), p[0], p[1]])
    print(key + '\t' + json.dumps(out, ensure_ascii=False))
