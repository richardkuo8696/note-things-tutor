# 只給少數元件用的變數，不再寫在 html／body 上。
# 根因：寫在根元素的變數會往下傳給整頁，值一變，頁面裡每個元素的樣式都要重算（慢 4 倍時一次約 40～60 ms），
# 切換並排時會連續發生十幾次。改成登記為「不往下傳」，並且用一條樣式規則直接寫在用到它的元件上。
# 建置時會檢查每一個讀取的地方都在名單裡；以後別人在新的元件用到同一個變數，那個變數就照原樣寫在根元素（只是比較慢），並印出提醒。
import re


def warn(msg):
    print('[app/root_vars.py] 提醒：' + msg)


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


def others(h, k, sel):
    '''名單以外還有誰在用這個變數（沒有就回傳空字串）'''
    want = [x.split(' ')[-1].replace('::before', '') for x in sel.split(',')]
    for m in re.finditer(r'var\(' + k + r'\s*[,)]', h):
        a = h.rfind('{', 0, m.start())
        b = max(h.rfind(c, 0, a) for c in '{}')
        s = re.sub(r"/\*.*?\*/", '', h[b + 1:a], flags=re.S)
        for part in re.split(r',(?![^(]*\))', s):
            tail = re.sub(r":(is|not|has)\([^()]*(\([^()]*\)[^()]*)*\)", '', part).strip(" '+\n\t").split(' ')[-1].split('>')[-1]
            if not any(re.search(re.escape(x) + r'(?![\w-])', tail) for x in want):
                return tail[-80:] or '?'
    return ''


def apply(h, table):
    for k, (who, sel) in table.items():
        w2 = who + ".setProperty('" + k + "',"
        n = h.count(w2)
        if n != 1 or len(re.findall(r"setProperty\(\s*['\"`]" + k + r"['\"`]", h)) != 1:
            warn('%s 應該剛好寫入一處，現在 %d 處，照原樣' % (k, n))
            continue
        o = others(h, k, sel)
        if o:
            warn('%s 還有別的元件在用（%s），照原樣；要加速請加進名單' % (k, o))
            continue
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
        h = h[:i - len(w2)] + "window.__ntVar('" + k + "'," + h[i:j - 1] + ",'" + sel + "')" + h[j:]
    i = h.index('<head>') + 6
    return h[:i] + HELPER + h[i:]


# body:has(#settings.show) 這種寫法：頁面上任何地方多一個元素、換一個 class，瀏覽器都要回頭檢查整頁 → 上課中樣式時間有一半花在這裡。
# 改成由一小段程式看著那幾個元件，狀態寫在 body 的 data-hs-* 上。:not(#zz) 是為了讓優先順序跟原本的 :has(#id.class) 完全一樣。
HAS = {   # :has() 裡的寫法 → body 上的屬性
    '#settings.show,#clov.show': 'data-hs-set',
    ':is(#settings,#clov).show': 'data-hs-set',
    '#themes.show': 'data-hs-th',
    '#idle.off': 'data-hs-io',
    '#v15mcap.on': 'data-hs-mc',
    '#lnTell.on': 'data-hs-tl',
    '#v15kb.has': 'data-hs-kb',
    '#agTx:not(:empty)': 'data-hs-tx',
}
HASJS = """<script id="ntHasJs">(()=>{const W=[['set',['settings','clov'],'show'],['th',['themes'],'show'],['io',['idle'],'off'],['mc',['v15mcap'],'on'],['tl',['lnTell'],'on'],['kb',['v15kb'],'has'],['tx',['agTx'],0]],E={},$=i=>document.getElementById(i);
const put=w=>{const on=w[1].some(i=>{const e=E[i];return e&&e.isConnected&&(w[2]?e.classList.contains(w[2]):e.childNodes.length>0)}),k='data-hs-'+w[0],B=document.body;if(B.hasAttribute(k)!==on)B.toggleAttribute(k,on)};
const see=()=>{for(const w of W){for(const i of w[1]){const e=$(i);if(e&&e!==E[i]){E[i]=e;new MutationObserver(()=>put(w)).observe(e,w[2]?{attributes:true,attributeFilter:['class']}:{childList:true})}}put(w)}const q=$('qPanel');if(q&&!q.__hs){q.__hs=1;new MutationObserver(see).observe(q,{childList:true})}};
const go=()=>{see();new MutationObserver(see).observe(document.body,{childList:true})};document.body?go():new MutationObserver((m,o)=>{if(document.body){o.disconnect();go()}}).observe(document.documentElement,{childList:true})})();</script>"""


def body_has(h):
    a = "body:has(#rail:is(:hover,:focus-within,.peek)) #idle"      # #rail 和 #idle 是同一層的前後兩個，不用 :has
    h = h.replace(a, "body > #rail:is(:hover,:focus-within,.peek) ~ #idle")
    for k, v in HAS.items():
        h = h.replace(':has(' + k + ')', '[' + v + ']:not(#zz)')
    left = set(re.findall(r"(?:html|body)[\w.#-]*:(?:not\(:)?has\([^{]{0,60}", h))
    if left:
        warn('還有寫在整頁上的 :has，上課會變慢：' + '｜'.join(sorted(left)))
    i = h.index('<head>') + 6
    return h[:i] + HASJS + h[i:]
