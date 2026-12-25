# 只給少數元件用的變數，不再寫在 html／body 上。
# 根因：寫在根元素的變數會往下傳給整頁，值一變，頁面裡每個元素的樣式都要重算（慢 4 倍時一次約 40～60 ms），
# 切換並排時會連續發生十幾次。改成登記為「不往下傳」，並且用一條樣式規則直接寫在用到它的元件上。
# 建置時會檢查每一個讀取的地方都在名單裡；以後別人在新的元件用到同一個變數，那個變數就照原樣寫在根元素（只是比較慢），並印出提醒。
import json
import re


def warn(msg):
    print('[app/root_vars.py] 提醒：' + msg)


HELPER = """<script id="ntVarJs">window.__ntVar=(()=>{const R={};return(k,v,sel)=>{let r=R[k];if(!r){const s=document.createElement('style');s.textContent=sel+'{'+k+':'+v+'}';document.head.append(s);const c=s.sheet.cssRules;R[k]={s:c[c.length-1].style,v};return;}if(r.v!==v){r.v=v;r.s.setProperty(k,v);}};})();</script>"""

# 變數: (寫入的原本寫法開頭, 用到它的元件)
LEARN = {
    '--v15tr': ('document.documentElement.style', '#board'),
    '--v15kbh': ('document.body.style', '#qPanel,#agv,#idle,#agMenu,#v15mcap'),
    '--lnCapB': ('document.documentElement.style', '#v15mcap'),
    '--lnLY': ('H.style', '#nttBtn,.mxCard,#cvPanel'),
    '--lnPx': ('H.style', '#v15kb,#inkBar'),
    '--lnPy': ('H.style', '#v15kb,#inkBar'),
    '--lnTx': ('H.style', '#triThink'),
    '--lnTy': ('H.style', '#triThink'),
    '--lnNy': ('H.style', '#nttBtn'),
}
NOTES = {
    '--v5ft': ('r', 'main > nav.glass,aside'),
    '--v5fx': ('r', 'main > nav.glass'),
    '--lnAx': ('H.style', 'aside'),   # 每按一顆不同的工具鍵都會變：寫在根元素時第一次點要重算五百多個元件（慢 4 倍約 100～170 ms）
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
        if n < 1 or len(re.findall(r"setProperty\(\s*['\"`]" + k + r"['\"`]", h)) != n:
            warn('%s 有別的寫法在寫入（認得的 %d 處），照原樣' % (k, n))
            continue
        o = others(h, k, sel)
        if o:
            warn('%s 還有別的元件在用（%s），照原樣；要加速請加進名單' % (k, o))
            continue
        while w2 in h:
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
    # 登記要在最前面一次做完：載入途中才登記，瀏覽器會把整頁樣式重算一遍
    reg = '<style id="ntVarCss">' + ''.join('@property %s{syntax:"*";inherits:false}' % k for k in table if "__ntVar('%s'" % k in h) + '</style>'
    i = h.index('<head>') + 6
    return h[:i] + reg + HELPER + h[i:]


# body:has(#settings.show) 這種寫法：頁面上任何地方多一個元素、換一個 class，瀏覽器都要回頭檢查整頁 → 上課中樣式時間有一半花在這裡。
# 改成由一小段程式看著那幾個元件，狀態寫在 body 的 data-hs-* 上。:not(#zz) 是為了讓優先順序跟原本的 :has(#id.class) 完全一樣。
HAS = {   # :has() 裡的寫法 → body 上的屬性
    '#settings.show,#clov.show': 'data-hs-set',
    ':is(#settings,#clov).show': 'data-hs-set',
    '#settings.show': 'data-hs-se',
    '#themes.show': 'data-hs-th',
    '#idle.off': 'data-hs-io',
    '#v15mcap.on': 'data-hs-mc',
    '#lnTell.on': 'data-hs-tl',
    '#v15kb.has': 'data-hs-kb',
    '#agTx:not(:empty)': 'data-hs-tx',
    '#triThink.on': 'data-hs-tt',
    '#nttEnd': 'data-hs-ne',
    '#settings.show,#clov.show,#themes.show,#mxSkEd,.pop.show,#cvPanel.show,#ntt.on,#mxRec': 'data-hs-pn',   # .pop 只有前三個
}
# 每一項：[屬性, 要看的元件（id 或 id.class；id:x 是「裡面有東西」）]，只看 body 的直接子層和這幾個元件自己
HASJS = """<script id="ntHasJs">(()=>{const W=[['set',['settings.show','clov.show']],['se',['settings.show']],['th',['themes.show']],['io',['idle.off']],['mc',['v15mcap.on']],['tl',['lnTell.on']],['kb',['v15kb.has']],['tx',['agTx:x']],['tt',['triThink.on']],['ne',['nttEnd']],['pn',['settings.show','clov.show','themes.show','cvPanel.show','ntt.on','mxSkEd','mxRec']]].map(w=>[w[0],w[1].map(s=>{const m=s.split(/[.:]/);return{id:m[0],c:s.includes('.')?m[1]:'',x:s.includes(':')}})]),E={};
const put=w=>{const on=w[1].some(i=>{const e=E[i.id];return e&&e.isConnected&&(i.c?e.classList.contains(i.c):!i.x||e.childNodes.length>0)}),k='data-hs-'+w[0],B=document.body;if(B.hasAttribute(k)!==on)B.toggleAttribute(k,on)};
const see=()=>{const N=[];for(const w of W)for(const i of w[1]){const e=document.getElementById(i.id);if(e&&e!==E[i.id]){E[i.id]=e;N.push(i)}}
for(const i of N)new MutationObserver(()=>{for(const w of W)if(w[1].some(j=>j.id===i.id))put(w)}).observe(E[i.id],i.x?{childList:true}:{attributes:true,attributeFilter:['class']});
W.forEach(put);const q=document.getElementById('qPanel');if(q&&!q.__hs){q.__hs=1;new MutationObserver(see).observe(q,{childList:true})}};
const go=()=>{see();new MutationObserver(see).observe(document.body,{childList:true})};document.body?go():new MutationObserver((m,o)=>{if(document.body){o.disconnect();go()}}).observe(document.documentElement,{childList:true})})();</script>"""


def body_has(h):
    a = "body:has(#rail:is(:hover,:focus-within,.peek)) #idle"      # #rail 和 #idle 是同一層的前後兩個，不用 :has
    h = h.replace(a, "body > #rail:is(:hover,:focus-within,.peek) ~ #idle")
    for k, v in HAS.items():
        h = h.replace(':has(' + k + ')', '[' + v + ']:not(#zz)')
    left = set(re.findall(r"(?:html|body)[\w.#-]*:(?:not\(:)?has\([^{]{0,60}|body:is\([^{}]*:has\([^{]{0,60}", h))
    if left:
        warn('還有寫在整頁上的 :has，上課會變慢：' + '｜'.join(sorted(left)))
    i = h.index('<head>') + 6
    return h[:i] + HASJS + h[i:]


# 筆記頁：同樣的問題。html／body 上只要有一條 :has，頁面任何地方多一個元素，瀏覽器就把所有 :has 規則碰得到的按鍵全部重算一遍
# （工具列二十幾顆鍵，慢 4 倍時一次 40～60 ms；新增一頁會連續發生五六次）。改成 html 上的 data-nh-* 屬性，畫面更新前由一個觀察器寫好。
def notes_has(h):
    want, out, i = {}, [], 0
    for m in re.finditer(r'(html|body)([\w.]*):has\(', h):
        if m.start() < i or '#settings' in h[m.end():m.end() + 40]:      # 學習頁帶過來、筆記頁用不到的那條
            continue
        j, d = m.end(), 1
        while d:
            d += {'(': 1, ')': -1}.get(h[j], 0)
            j += 1
        q = h[m.end():j - 1]
        k = want.setdefault(q, 'data-nh-%d' % len(want))
        # :is() 的優先順序取裡面最高的，多放一個永遠對不到、但分量相同的選擇器，跟原本的 :has 一樣
        w = '#zz.zz' if re.search(r'#\w+\.', q) else '#zz' if '#' in q else 'zz.zz.zz' if ':not(' in q else 'zz.zz' if q.startswith('aside') else 'zz[zz]' if re.match(r'[a-z]+\[', q) else ''
        a = ':is([%s],%s)' % (k, w) if w else '[%s]' % k
        out += [h[i:m.start()], m[1] + m[2] + a]
        i = j
    h = ''.join(out) + h[i:]
    js = r"""<script id="ntHasJs">(()=>{const S=%s,U=S.map(x=>x[0]).join(','),R=document.documentElement;let was=0;
const T=new RegExp('(^| )('+[...new Set(U.match(/[#.][\w-]+/g))].filter(x=>x!=='.on').map(x=>x.slice(1)).join('|')+')( |$)');
// 只有「多了或少了元素」和「名單上的元件換 class」才需要重查，寫字和捲動時的小變動直接略過
const hit=m=>m.type==='attributes'?m.attributeName!=='class'||T.test(m.target.id)||T.test(m.target.getAttribute('class')||''):[...m.addedNodes,...m.removedNodes].some(n=>n.nodeType===1);
const f=M=>{if(!M.some(hit))return;const any=!!document.querySelector(U);if(!any&&!was)return;was=0;for(const[q,k]of S){const on=any&&!!document.querySelector(q);if(on)was=1;for(const e of[R,document.body])if(e&&e.hasAttribute(k)!==on)e.toggleAttribute(k,on)}};
new MutationObserver(f).observe(R,{childList:true,subtree:true,attributes:true,attributeFilter:['class','data-side']})})();</script>""" % json.dumps(list(want.items()), ensure_ascii=False)
    i = h.index('<head>') + 6
    return h[:i] + js + h[i:]


# 開啟時：後面的程式一支一支載入，每支都會加自己的樣式；前面程式排的計時器剛好插在中間跑、量位置，瀏覽器就得把整頁樣式重算一遍（慢 4 倍時一次 40～60 ms）。
# 機器快的時候這些計時器本來就排在全部載完之後才跑，這裡讓慢的機器也一樣：載完（DOMContentLoaded）以前到期的先排隊，載完一次照順序補跑。
HOLD = """<script id="ntHoldJs">(()=>{if(document.readyState!=='loading')return;const st=window.setTimeout,ct=window.clearTimeout,si=window.setInterval;let on=true,q=[];
window.setTimeout=function(f,ms,...a){if(!on||typeof f!=='function')return st.call(window,f,ms,...a);const id=st.call(window,()=>{on?q.push([id,f,a]):f(...a)},ms);return id};
window.clearTimeout=function(id){if(on)q=q.filter(x=>x[0]!==id);return ct.call(window,id)};
window.setInterval=function(f,ms,...a){return!on||typeof f!=='function'?si.call(window,f,ms,...a):si.call(window,()=>{if(!on)f(...a)},ms)};
const go=()=>{if(!on)return;on=false;const L=q;q=[];for(const[,f,a]of L)try{f(...a)}catch(e){console.error(e)}};
document.addEventListener('DOMContentLoaded',()=>st.call(window,go,0));st.call(window,go,4000)})();</script>"""


def early_keyframes(h):
    """程式加進來的樣式裡只要有 @keyframes，瀏覽器就把整頁每個元素都重算一遍，開啟時會發生七八次。
    把它們（裡面沒有變數的）從程式字串裡搬到頁首，一開始就登記好。gd 開頭的會加到別的頁面，不搬。"""
    names, L = re.findall(r'@keyframes ([\w-]+)', h), []
    for m in re.finditer(r'<script([^>]*)>(.*?)</script>', h, re.S):
        if 'src=' in m[1] or 'type="application' in m[1]:
            continue
        for k in re.finditer(r'@keyframes ([\w-]+)\{', m[2]):
            a = m.start(2) + k.start()
            j, d = m.start(2) + k.end(), 1
            while d and j < a + 3000:
                d += {'{': 1, '}': -1}.get(h[j], 0)
                j += 1
            if not (d or k[1].startswith('gd') or re.search(r'[\'"`$\\+]|//', h[a:j])):
                L.append((k[1], a, j))
    ok = [x[0] for x in L]
    L = [x for x in L if ok.count(x[0]) == names.count(x[0])]      # 同名的要全部一起搬（照原本先後，後面的蓋過前面的），不然就都不搬
    keep, out, i = [], [], 0
    for _, a, j in L:
        keep.append(h[a:j])
        out.append(h[i:a])
        i = j
    h = ''.join(out) + h[i:]
    i = h.index('<head>') + 6
    return h[:i] + '<style id="ntKeyCss">' + ''.join(keep) + '</style>' + h[i:]


# 瀏覽器的 classList.add／remove 就算沒有東西要改，也會通知所有在監看 class 的程式。定時檢查的程式每次都這樣呼叫一下，
# 沒人在用時八個監看程式和畫圖引擎也一秒被叫醒三次（12/25 量到）。沒變就不要叫。
SAME = r"""<script id="ntSameJs">(()=>{const P=DOMTokenList.prototype;for(const[m,has]of[['add',true],['remove',false]]){const o=P[m];P[m]=function(...a){for(let i=0;i<a.length;i++)if(a[i]===''||this.contains(a[i])!==has)return o.apply(this,a)}}})();</script>"""


def hold(h):
    # 整頁解析完之前瀏覽器不要畫這一頁（反正 boot.js 蓋著）：不然每載幾支程式就替還沒排好的畫面重算一次樣式。
    # 不支援 rel=expect 的舊版 WebView 會直接忽略這行。
    i, j = h.index('<head>') + 6, h.rindex('</body>')
    return h[:i] + '<link rel="expect" href="#ntEnd" blocking="render">' + SAME + HOLD + h[i:j] + '<i id="ntEnd" hidden></i>' + h[j:]


# 頁面一變寬或變窄（進出並排、轉向、鍵盤彈出），只要樣式表裡有一條跟尺寸有關的 @media 換了結果，瀏覽器就把「整張表」對到的元件全部重算。
# 大樣式表每張都夾著一兩條，等於每次整頁重算（慢 4 倍時一頁 45～60 ms）。把那幾條各自切成獨立的小樣式表，先後順序不變，重算降到三分之一。
SIZE_MEDIA = r'@media[^{]*(?:width|height|orientation|aspect)'


def cut(css):
    """照順序切成幾段：跟尺寸有關的 @media 自己一段，其他照舊。"""
    out, a, d, inside = [], 0, 0, False
    for m in re.finditer(r'/\*.*?\*/|"(?:\\.|[^"\\])*"|\'(?:\\.|[^\'\\])*\'|[{}]|@media[^{;]*', css, re.S):
        t = m[0]
        if t[0] == '@':
            if d == 0 and re.match(SIZE_MEDIA, t):
                out.append(css[a:m.start()])
                a, inside = m.start(), True
        elif t == '{':
            d += 1
        elif t == '}':
            d -= 1
            if d == 0 and inside:
                out.append(css[a:m.end()])
                a, inside = m.end(), False
    return [x for x in out + [css[a:]] if x.strip()] if d == 0 else [css]


# 程式後來才加的樣式表（名單上的都是加進去之後就不再改寫的）用同一個做法切。
# __ntCut 只切文字；「adoptedStyleSheets」那幾張由建置時改成呼叫它。
CUT = r"""<script id="ntCutJs">(()=>{const Z=/^@media[^{]*(?:width|height|orientation|aspect)/;
const cut=window.__ntCut=css=>{const out=[];let a=0,d=0,b=-1;for(const m of css.matchAll(/\/\*[^]*?\*\/|"(?:\\[^]|[^"\\])*"|'(?:\\[^]|[^'\\])*'|[{}]|@media[^{;]*/g)){const t=m[0],i=m.index;if(t[0]==='@'){if(!d&&Z.test(t)){out.push(css.slice(a,i));a=b=i}}else if(t==='{')d++;else if(t==='}'&&!--d&&b>=0){out.push(css.slice(a,i+1));a=i+1;b=-1}}out.push(css.slice(a));return d?[css]:out.filter(x=>x.trim())};
const ID=new Set(['ntLineCss','ntGoldCss','ntFilesUi','lnMenuCss','lnSetCss','lnTypeCss']);
new MutationObserver(M=>{for(const m of M)for(const e of m.addedNodes)if(e.tagName==='STYLE'&&ID.has(e.id)&&!e.__cut){e.__cut=1;const L=cut(e.textContent);if(L.length<2)continue;e.textContent=L[0];e.after(...L.slice(1).map(t=>{const s=document.createElement('style');s.textContent=t;return s}))}}).observe(document.head,{childList:true})})();</script>"""


def size_media(h):
    MOVED = '<script>(function(){var e=document.getElementById('

    def f(m):
        # 只動真的樣式標籤，程式字串裡的 <style> 不碰；馬上要搬進 adoptedStyleSheets 的那幾張改由 __ntCut 切
        if m[1] or h.startswith(MOVED, m.end()) or h.startswith('\n' + MOVED, m.end()):
            return m[0]
        return '<style%s>' % m[2] + '</style><style>'.join(cut(m[3])) + '</style>'
    h = re.sub(r'(<script[^>]*>.*?</script>|<!--.*?-->)|<style([^>]*)>(.*?)</style>', f, h, flags=re.S)
    h = h.replace('var s=new CSSStyleSheet();s.replaceSync(e.textContent);document.adoptedStyleSheets=document.adoptedStyleSheets.concat([s]);',
                  'document.adoptedStyleSheets=document.adoptedStyleSheets.concat(__ntCut(e.textContent).map(function(t){var s=new CSSStyleSheet();s.replaceSync(t);return s}));')
    i = h.index('<head>') + 6
    return h[:i] + CUT + h[i:]
