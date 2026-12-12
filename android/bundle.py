# Note Things：把「筆記」(notes/index.html) 和「學習」(根目錄 index.html，語音家教) 包進 APK 的 assets。
# 用法：python3 android/bundle.py   （在 repo 根目錄執行）
# 兩邊都在同一個來源 https://appassets.androidplatform.net 底下，各自一個 WebView，由外殼切換。
import os, shutil, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'android', 'app', 'src', 'main', 'assets')
rd = lambda p: open(os.path.join(ROOT, p), encoding='utf-8').read()


def rep(s, old, new, what):
    n = s.count(old)
    if n != 1:
        sys.exit('bundle.py: 錨點「%s」出現 %d 次（應為 1 次），主程式改過了，請更新 android/bundle.py' % (what, n))
    return s.replace(old, new)


# 兩邊共用：Claude 金鑰互相帶過去（同一把金鑰不用填兩次）
SHARE = """
try{var a=localStorage.getItem('nqp:key'),b=localStorage.getItem('ntut_claude_key');
if(a&&!b)localStorage.setItem('ntut_claude_key',a);else if(b&&!a)localStorage.setItem('nqp:key',b);}catch(e){}
"""

ICON_LEARN = '<svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 15c1-5 4-6 4-3s-3 3-2 0 4-2 6 0"/><path d="M11 12l4-4 4 2-2 5M15 8l5-3"/><circle cx="11" cy="12" r="1.3" fill="currentColor"/><circle cx="15" cy="8" r="1.3" fill="currentColor"/><circle cx="19" cy="10" r="1.3" fill="currentColor"/><circle cx="17" cy="15" r="1.3" fill="currentColor"/><circle cx="20" cy="5" r="1.3" fill="currentColor"/></svg>'
ICON_NOTES = '<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg>'

# 筆記這邊：筆記庫標題列（「筆記｜出題」旁）多一顆「學習」
NOTES_JS = """
<style id="ntModeCss">
#ntGoLearn{display:inline-flex;align-items:center;gap:6px;height:32px;padding:0 14px 0 11px;margin:0 auto 0 12px;border:0;border-radius:999px;
 font:600 13px/1 inherit;color:#fff;cursor:pointer;flex:0 0 auto;white-space:nowrap;
 background:linear-gradient(135deg,#1d2a66,#0b1030);box-shadow:0 1px 3px rgba(11,16,48,.35);-webkit-tap-highlight-color:transparent;
 transition:transform .18s cubic-bezier(.2,.9,.25,1),box-shadow .18s}
#ntGoLearn:active{transform:scale(.95)}
#ntGoLearn svg{color:#7fd8ff}
</style>
<script>
(function(){
  window.__ntApk=1;@@SHARE@@
  var go=function(){try{window.NativeMode&&window.NativeMode.go('tutor');}catch(e){}};
  var mk=function(){var b=document.createElement('button');b.id='ntGoLearn';b.type='button';b.title='切換到學習（語音家教）';
    b.innerHTML='@@ICON@@<span>學習</span>';b.addEventListener('click',function(e){e.stopPropagation();go();});return b;};
  var place=function(){
    var row=document.querySelector('header[class*="_head_"] [class*="_titleRow_"]');
    var cur=document.getElementById('ntGoLearn');
    if(row){
      if(cur&&cur.parentElement===row)return;
      if(cur)cur.remove();
      var b=mk();var h=row.firstElementChild;
      if(h&&h.nextSibling)row.insertBefore(b,h.nextSibling);else row.appendChild(b);
      return;
    }
    if(cur)cur.remove();
  };
  var t=0;new MutationObserver(function(){if(t)return;t=setTimeout(function(){t=0;place();},60);}).observe(document.documentElement,{childList:true,subtree:true});
  document.addEventListener('DOMContentLoaded',place);
})();
</script>
""".replace("@@SHARE@@", SHARE).replace("@@ICON@@", ICON_LEARN)

# 學習這邊：左側欄最上面多一顆「筆記」
TUTOR_JS = """
<script>
(function(){
  window.__ntApk=1;@@SHARE@@
  var go=function(){try{window.NativeMode&&window.NativeMode.go('notes');}catch(e){}};
  var place=function(){
    var rail=document.getElementById('rail');if(!rail||document.getElementById('ntGoNotes'))return;
    var b=document.createElement('button');b.id='ntGoNotes';b.type='button';b.title='切換到筆記';
    b.innerHTML='<span class="ic">@@ICON@@</span><span class="nm">筆記</span>';
    b.addEventListener('click',function(e){e.stopPropagation();go();});
    rail.insertBefore(b,rail.firstChild);
  };
  var start=function(){var rail=document.getElementById('rail');if(!rail)return;place();
    new MutationObserver(place).observe(rail,{childList:true});};
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();
})();
</script>
""".replace("@@SHARE@@", SHARE).replace("@@ICON@@", ICON_NOTES)


def main():
    shutil.rmtree(OUT, ignore_errors=True)
    os.makedirs(os.path.join(OUT, 'notes'))
    os.makedirs(os.path.join(OUT, 'tutor', 'music'))

    n = rd('notes/index.html')
    n = rep(n, '</body>\n</html>', NOTES_JS + '</body>\n</html>', 'notes </body>')
    open(os.path.join(OUT, 'notes', 'index.html'), 'w', encoding='utf-8').write(n)
    for f in ('icon-192.png', 'icon-512.png'):
        shutil.copy(os.path.join(ROOT, 'notes', f), os.path.join(OUT, 'notes', f))

    t = rd('index.html')
    # App 裡不需要 service worker（檔案本來就在 App 裡，更新靠裝新版 APK）
    t = rep(t, "if('serviceWorker' in navigator&&okOrigin&&window.isSecureContext){",
            "if(!window.__ntApk&&'serviceWorker' in navigator&&okOrigin&&window.isSecureContext){", 'tutor serviceWorker')
    t = rep(t, '<body data-theme="deep">', '<body data-theme="deep">' + TUTOR_JS, 'tutor <body>')
    open(os.path.join(OUT, 'tutor', 'index.html'), 'w', encoding='utf-8').write(t)
    for f in ('icon-192.png', 'icon-512.png'):
        shutil.copy(os.path.join(ROOT, f), os.path.join(OUT, 'tutor', f))
    for f in sorted(os.listdir(os.path.join(ROOT, 'music'))):
        if f.endswith('.mp3'):
            shutil.copy(os.path.join(ROOT, 'music', f), os.path.join(OUT, 'tutor', 'music', f))
    print('bundled: notes %d bytes, tutor %d bytes' % (len(n), len(t)))


main()
