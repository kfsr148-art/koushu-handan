# tome-151.py — 紙 1992：#151 completion-hook.py の _TOOTTA_RE（通ったの言葉）を前と後で並べる試し。字を渡すだけ。
#   ファイルから _TOOTTA_RE の定めの塊だけを取り出して走らせる（ほかの import は読まない）。
import os, re, sys
TOP = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
def tootta(k):
    s = open(os.path.join(TOP, k, '151', 'completion-hook.py'), encoding='utf-8').read()
    m = re.search(r'_TOOTTA_RE = re\.compile\((.*?)\n\)\n', s, re.S)
    g = {'re': re}
    exec('_TOOTTA_RE = re.compile(' + m.group(1) + '\n)', g)
    return g['_TOOTTA_RE']
KUMI = [
    ('検査が不合格だった物は札の前に誰が確かめるかを書く', False, '12-30 21:21:04 紙 1920 の形（見出しの「不合格」）'),
    ('不合格の組を並べた', False, '作った'),
    ('構文検査は合格した', True, '作った'),
    ('検査に合格', True, '作った'),
    ('pre-commit を通った', True, '作った'),
]
n = {'mae': [0, 0, 0], 'ato': [0, 0, 0]}
for t, want, moto in KUMI:
    row = []
    for k in ('mae', 'ato'):
        got = bool(tootta(k).search(t))
        n[k][0 if got == want else (1 if got else 2)] += 1
        row.append(k + '=' + ('通った' if got else '-'))
    print(('通った' if want else '通っていない') + '\t' + '\t'.join(row) + '\t' + moto)
print('前：合う %d・間違い止め %d・見逃し %d ／ 後：合う %d・間違い止め %d・見逃し %d' % tuple(n['mae'] + n['ato']))
