# 同一種手感（12/26 Richard：「讓整個 UI 界面更流暢、更順暢」）：開關、滑塊、分頁、面板、清單都用同一條彈簧。
# 根因：每一輪介面各寫各的曲線（量到五十多種：有的彈過頭、有的越走越快才停），擺在一起就一個急、一個慢、一個抖。
# 一個一個改，下次新加的又會不一樣 → 建置最後統一換：
#   走到定位、彈過頭、先慢後快的曲線 → SPRING（app/fluid.js 滑動用的彈簧 [.42,1] 壓成一條貝茲，最多差 2%，不會衝過頭；WebKit 也能用）
#   時間只收樣式表裡的：0.28～0.8 秒 → 0.55 秒；0.16～0.28 秒 → 0.28 秒。更短的是變色，更長的是等待、呼吸，不動
#   程式裡寫的（easing:…）只換曲線、不換時間：後面常跟著同樣長的計時器
# 不動：老師畫的圖（引擎在另一個 iframe；學習頁自己的圖用 easing 寫的、KEEP 名單的動畫）、按下去的縮放（tap.js）、面板彈簧（fluid.js）、開場引導（water.js）
import re

SPRING = 'cubic-bezier(.28,.4,.1,1)'
SKIP = ('ntTap', 'ntWaterJs', 'ntFeel')                       # 自己有整套手感的
KEEP = re.compile(r'(catIn|lbSwap|stIn|draw|stroke)\b')   # 上課的圖和字幕
CB = re.compile(r'cubic-bezier\(\s*([\d.-]+)\s*,\s*([\d.-]+)\s*,\s*([\d.-]+)\s*,\s*([\d.-]+)\s*\)')
T0 = re.compile(r'(?<![\w.-])(\d*\.?\d+)(ms|s)(\s+)$')   # 時間寫在曲線前面
T1 = re.compile(r'^(\s+)(\d*\.?\d+)(ms|s)\b')            # 時間寫在曲線後面


# 會移動的屬性配瀏覽器內建的 ease → 一樣換掉（變色、變淡的 ease 不動）
MV = re.compile(r'(?<![\w-])(transform|translate|scale|rotate|width|height|left|right|top|bottom|max-height)(\s+)(\d*\.?\d+)(ms|s)\s+ease(?:-in-out|-in|-out)?(?![\w-])')


def _t(v, u):
    s = float(v) * (.001 if u == 'ms' else 1)
    n = .55 if .28 <= s <= .8 else .28 if .16 <= s < .28 else s
    return None if n == s else ('%g' % n).lstrip('0') + 's'


def _body(b, js_skip):
    b = MV.sub(lambda m: m[0] if not .16 <= float(m[3]) * (.001 if m[4] == 'ms' else 1) <= .8 else '%s%s%s %s' % (m[1], m[2], _t(m[3], m[4]) or m[3] + m[4], SPRING), b)
    out, i = [], 0
    for m in CB.finditer(b):
        if m.start() < i:
            continue
        pre, post = b[max(0, m.start() - 60):m.start()], b[m.end():m.end() + 12]
        a, d = T0.search(pre), T1.match(post)
        if (not a and not d and js_skip) or KEEP.search(re.split(r'[,;:{]', pre)[-1]):
            continue
        s, e, new, tail = m.start(), m.end(), SPRING, ''
        if a:
            n = _t(a[1], a[2])
            if n:
                s, new = m.start() - len(a[0]), n + a[3] + SPRING
        elif d:
            n = _t(d[2], d[3])
            if n:
                e, tail = m.end() + d.end(), d[1] + n
        out += [b[i:s], new, tail]
        i = e
    return ''.join(out) + b[i:]


# 12/30 Richard：「不用有那種彈跳的效果，看起來就很廉價，而是所有內容都是以最有質感的動畫來做的」
# → 最後不管哪一段（連 SKIP 的按鍵、開場引導也算），會衝過頭的曲線一律換成 SPRING（只換曲線、不動時間）；先放大過頭再縮回來的進場，改成直接長到定位
POP = (('nlPop', '1.14', '1'), ('nqToolPop', '1.14', '1'), ('v15pop', '1.15', '1'), ('nqGulp', '1.12', '1.04'))


# 12/30 Richard：「不要讓按任何按鈕有那種晃動的感覺」（原版也有）→ 所有 :active 的縮放一律拿掉，新加的也會被拿掉；回饋只用光（feel.js、玻璃的亮）
# 滑鼠移上去（:hover、.uxHov）的上移、放大也拿掉：移上去放大、按下又縮回來，合起來就是晃
ACT = re.compile(r'((?::active|:hover|\.uxHov)(?![^{}]*(?:slider-thumb|nqImgBox))[^{}]*)\{([^{}]*)\}')
def still(m):
    b = re.sub(r'(?<![\w-])scale:\s*(?!1[;}\s!]|1$)[\d.]+(?:!important)?;?', '', m[2])
    b = re.sub(r'(?<![\w-])translate:\s*(?:0|-?[\d.]+px)\s+-?[\d.]+px;?', '', b)
    b = re.sub(r'(?<![\w-])transform:(?:\s*(?:scale|rotate|translate|translateY|translateX)\((?!-?50%)[^)]*\))+(?:!important)?;?', '', b)
    b = re.sub(r'(transform:[^;}]*?)\s*scale\([^)]*\)', r'\1', b)
    return m[1] + '{' + b + '}'


def calm(h):
    h = ACT.sub(still, h)
    h = re.sub(r'--(press|lift):\s*(?:scale|translateY|translate)\([^)]*\)', r'--\1:none', h)
    h = h.replace('function icoTap(sv, fam) {', 'function icoTap(sv, fam) { return;')   # 筆記的圖示按下會縮、轉、過頭
    h = re.sub(r"\{ transform: \"scale\(\.7\)\" \}, \{ transform: \"scale\(1\.08\)\" \}", '{ opacity: .5 }, { opacity: 1 }', h)   # 選顏色
    h = re.sub(r'@keyframes nqToolPop\{(?:[^{}]*\{[^{}]*\})*\s*\}', '@keyframes nqToolPop{from{opacity:.55}to{opacity:1}}', h)
    h = CB.sub(lambda m: SPRING if not (0 <= float(m[2]) <= 1 and 0 <= float(m[4]) <= 1) else m[0], h)
    for n, a, b in POP:
        h = re.sub(r'(@keyframes %s\{(?:[^{}]*\{[^{}]*\})*?[^{}]*\{[^{}]*scale\()%s\)' % (n, re.escape(a)), lambda m: m[1] + b + ')', h)
    return h


def one(h):
    def tag(m):
        k = re.search(r'\bid="?([\w-]+)', m[2])
        return m[0] if k and k[1] in SKIP else '<%s%s>%s</%s>' % (m[1], m[2], _body(m[3], 'window.__main=' in m[3]), m[1])
    return calm(re.sub(r'<(script|style)([^>]*)>(.*?)</\1>', tag, h, flags=re.S))


# 1/1 Richard：平板切換「學習／筆記／檔案」很卡。整頁淡入淡出時，新舊兩整頁都要先各畫一張再疊起來，是切換時顯示卡最重的工作。
# SPRING 在七成時間就走到 97%，後面三成幾乎看不出來、卻照樣每格畫兩整頁 → 前七成同一條曲線（最多差 3.3%），走到就收，時間縮成 .711 倍。
# 只用在整頁的淡入淡出（外框的 .fr、檔案頁整頁和它的兩大塊），其他動畫不動
def _bez(t, x1=.28, y1=.4, x2=.1, y2=1.):
    a, b = 0., 1.
    for _ in range(50):
        m = (a + b) / 2
        a, b = (m, b) if 3 * (1 - m) ** 2 * m * x1 + 3 * (1 - m) * m * m * x2 + m ** 3 < t else (a, m)
    return 3 * (1 - m) ** 2 * m * y1 + 3 * (1 - m) * m * m * y2 + m ** 3


CUT = .711


def _cut():
    o = []
    for i in range(25):
        u = i / 24
        v = _bez(u * CUT)
        k = max(0., (u - .7) / .3)
        o.append('%g' % round(v + (1 - v) * k * k * (3 - 2 * k), 4))
    return 'linear(' + ','.join(o) + ')'


SHORT = _cut()


def page(css, name, sec):
    """某一條整頁動畫換成收得早的那條；沒找到就讓建置停下來"""
    old = '%s %ss %s' % (name, ('%g' % sec).lstrip('0'), SPRING)
    if old not in css:
        raise SystemExit('app/spring.py: 找不到 ' + old)
    return css.replace(old, '%s %ss %s' % (name, ('%.3g' % (sec * CUT)).lstrip('0'), SHORT))
