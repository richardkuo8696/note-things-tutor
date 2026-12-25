"""手機外殼（claude/v15-apk）合併主線時，app/build.py 兩邊都改了「輸出 app-phone.html」那段：
手機這邊加了桌面小工具＋快問，主線加了家教模式／一條線介面（add_tutor）。兩個都要留。只處理這一個已知衝突，其他衝突照樣讓建置失敗。"""
import subprocess, sys
bad = subprocess.run(['git', 'diff', '--name-only', '--diff-filter=U'], capture_output=True, text=True).stdout.split()
if bad != ['app/build.py']:
    sys.exit('沒預期到的合併衝突：' + ' '.join(bad))
s = open('app/build.py', encoding='utf-8').read()
W = "open(os.path.join(ROOT, 'app-phone.html'), 'w', encoding='utf-8').write(m)\n"
if s.count('<<<<<<< ') != 1:
    sys.exit('app/build.py 衝突不只一處')
a = s.index('<<<<<<< '); a1 = s.index('\n', a) + 1
b = s.index('=======\n', a1); c = s.index('>>>>>>> ', b); c1 = s.index('\n', c) + 1
ours, theirs = s[a1:b], s[b + 8:c]
# 主線那行會在外面多包幾層處理（root_vars…），整行照用，只把裡面的內容換成手機這邊組好的 m
M = 'm[:j] + MEDIA + m[j:]'
if ours.count(W) != 1 or theirs.strip().count('\n') or theirs.count(M) != 1 or 'add_tutor(' not in theirs:
    sys.exit('app/build.py 衝突內容和預期不同，要人工看')
s = s[:a] + ours.replace(W, theirs.replace(M, 'm')) + s[c1:]
open('app/build.py', 'w', encoding='utf-8').write(s)
