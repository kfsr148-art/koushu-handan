# yomu.py — 紙 1853：書いた者が付けた読み（声の台本の読みの字。漢字が混じる）を、声を作る道具（VOICEVOX＝OpenJTalk）とは別の道具
#   SudachiPy（辞書 sudachidict_core）でかたかなに読む。tsukiawase.js が呼ぶ。
#   入れ方（一度だけ・どこか別の所へ）：python -m pip install --target <置き場> sudachipy sudachidict_core
#   呼び方：python -I yomu.py <置き場>  … 標準入力「名<TAB>字」の行 → 標準出力「名<TAB>読み<TAB>切れ（字/読み を | で繋ぐ）」
#   助詞の は・へ・を は ワ・エ・オ と読む（声の道具もそう読むので、ここで揃える）。
import sys, warnings
warnings.simplefilter("ignore")
if len(sys.argv) > 1:
    sys.path.insert(0, sys.argv[1])
from sudachipy import dictionary, tokenizer
tok = dictionary.Dictionary(dict='core').create()
MODE = tokenizer.Tokenizer.SplitMode.C
PART = {'は': 'ワ', 'へ': 'エ', 'を': 'オ'}
import re
KANA = re.compile('[\u3041-\u309f\u30a0-\u30ff\u4e00-\u9fff々〆]')
def kata(s):
    return ''.join(chr(ord(c) + 0x60) if 'ぁ' <= c <= 'ゖ' else c for c in s)
sys.stdin.reconfigure(encoding='utf-8')
sys.stdout.reconfigure(encoding='utf-8', newline='\n')
for line in sys.stdin:
    line = line.rstrip('\r\n')
    if not line or '\t' not in line:
        continue
    name, text = line.split('\t', 1)
    yomi, kire = [], []
    for m in tok.tokenize(text, MODE):
        s = m.surface()
        pos = m.part_of_speech()[0]
        if pos in ('補助記号', '空白'):
            if not KANA.search(s):   # ！？・〜 などは声に出ない（読み「キゴウ」を入れない）
                kire.append(s + '/')
                continue
            r = kata(s)              # 一字だけ切られた小さいかな（しぇ の ぇ）・ー はかなのまま
            yomi.append(r)
            kire.append(s + '/' + r)
            continue
        r = PART[s] if (s in PART and pos == '助詞') else m.reading_form()
        if not r:
            r = kata(s)
        yomi.append(r)
        kire.append(s + '/' + r)
    print(name + '\t' + ''.join(yomi) + '\t' + '|'.join(kire))
