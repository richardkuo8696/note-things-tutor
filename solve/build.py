#!/usr/bin/env python3
"""拍照解題模式：由 v15/build.py 呼叫 apply()，正式版 index.html 與 v15.html 都帶。
只放入 solve.css 與 solve.js（放在 agent.js 之後）；掛鉤都在 solve.js 裡包外層，不改主程式。"""
import pathlib, sys

HERE = pathlib.Path(__file__).resolve().parent


def apply(s):
    js = (HERE / 'solve.js').read_text(encoding='utf-8')
    css = (HERE / 'solve.css').read_text(encoding='utf-8')
    for name, t in (('solve.js', js), ('solve.css', css)):
        if '</script' in t or '</style' in t:
            sys.exit(f'[solve] {name} 不可含 </script 或 </style')
    i = s.find('</head>')
    s = s[:i] + '<style id="solveCss">\n' + css + '\n</style>\n' + s[i:]
    i = s.rfind('</body>')
    if i < 0:
        sys.exit('[solve] 找不到 </body>')
    return s[:i] + '<script id="solveJs">\n' + js + '\n</script>\n' + s[i:]
