# 只給少數元件用的變數，不再寫在 html／body 上。
# 根因：寫在根元素的變數會往下傳給整頁，值一變，頁面裡每個元素的樣式都要重算（慢 4 倍時一次約 40～60 ms），
# 切換並排時會連續發生十幾次。改成登記為「不往下傳」，並且用一條樣式規則直接寫在用到它的元件上。
# 建置時會檢查每一個讀取的地方都在名單裡；以後別人在新的元件用到同一個變數，建置會停下來提醒。
import re, sys

HELPER = """<script id="ntVarJs">window.__ntVar=(()=>{const R={};return(k,v,sel)=>{let r=R[k];if(!r){const s=document.createElement('style');s.textContent='@property '+k+'{syntax:"*";inherits:false}'+sel+'{'+k+':'+v+'}';document.head.append(s);const c=s.sheet.cssRules;R[k]={s:c[c.length-1].style,v};return;}if(r.v!==v){r.v=v;r.s.setProperty(k,v);}};})();</script>"""

# 變數: (寫入的原本寫法開頭, 用到它的元件)
LEARN = {
    '--v15tr': ('document.documentElement.style', '#board'),
    '--v15kbh': ('document.body.style', '#qPanel,#agv,#idle,#agMenu,#v15mcap'),
    '--lnCapB': ('document.documentElement.style', '#v15mcap'),
    '--lnLY': ('H.style', '#nttBtn,.mxCard'),
}
NOTES = {
    '--v5ft': ('r', 'main > nav.glass,aside'),
    '--v5fx': ('r', 'main > nav.glass'),
    '--v5fh': ('r', 'main > nav.glass'),
    '--lnF': ('H.style', '#lnPg i'),
    '--lnP': ('H.style', '#lnPg::before,#lnPg i,#nqThumb'),
}


def apply(h, table):
    for k, (who, sel) in table.items():
        w2 = who + ".setProperty('" + k + "',"
        n = h.count(w2)
        if n != 1 or len(re.findall(r"setProperty\(\s*['\"`]" + k + r"['\"`]", h)) != 1:
            sys.exit('app/root_vars.py: %s 應該剛好寫入一處，現在 %d 處' % (k, n))
        i = h.index(w2) + len(w2)
        d, q, j = 1, '', i                      # 找到這次呼叫的右括號
        while d:
            c = h[j]
            if q:
                if c == '\\': j += 1
                elif c == q: q = ''
            elif c in '\'"`': q = c
            elif c == '(': d += 1
            elif c == ')': d -= 1
            j += 1
        want = [x.split(' ')[-1].replace('::before', '') for x in sel.split(',')]
        for m in re.finditer(r'var\(' + k + r'\s*[,)]', h):
            a = h.rfind('{', 0, m.start())
            b = max(h.rfind(c, 0, a) for c in '{}')
            s = re.sub(r"/\*.*?\*/", '', h[b + 1:a], flags=re.S)
            for part in re.split(r',(?![^(]*\))', s):
                tail = re.sub(r":(is|not|has)\([^()]*(\([^()]*\)[^()]*)*\)", '', part).strip(" '+\n\t⏎").split(' ')[-1].split('>')[-1]
                base = [x for x in want if re.search(re.escape(x) + r'(?![\w-])', tail)]
                if not base:
                    sys.exit('app/root_vars.py: %s 還有別的元件在用（%s），請加進名單' % (k, tail[-80:]))
        h = h[:i - len(w2)] + "window.__ntVar('" + k + "'," + h[i:j - 1] + ",'" + sel + "')" + h[j:]
    i = h.index('<head>') + 6
    return h[:i] + HELPER + h[i:]
