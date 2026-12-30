# Note Things：把「筆記」(notes/index.html) 和「學習」(根目錄 index.html，語音家教) 包進 APK 的 assets。
# 用法：python3 android/bundle.py   （在 repo 根目錄執行）
# 兩邊都在同一個來源 https://appassets.androidplatform.net 底下，各自一個 WebView，由外殼切換／並排。
# App 專用的程式都在 android/web/，這裡只負責把它們接進兩個網頁（用錨點替換；錨點對不上就報錯，不會默默壞掉）。
import os, shutil, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
WEB = os.path.join(ROOT, 'android', 'web')
OUT = os.path.join(ROOT, 'android', 'app', 'src', 'main', 'assets')
rd = lambda p: open(os.path.join(ROOT, p), encoding='utf-8').read()
web = lambda f: open(os.path.join(WEB, f), encoding='utf-8').read()


def rep(s, old, new, what):
    n = s.count(old)
    if n != 1:
        sys.exit('bundle.py: 錨點「%s」出現 %d 次（應為 1 次），主程式改過了，請更新 android/bundle.py' % (what, n))
    return s.replace(old, new)


def SVG(body, size=18, sw='1.9'):
    return ('<svg aria-hidden="true" width="%d" height="%d" viewBox="0 0 24 24" fill="none" stroke="currentColor" '
            'stroke-width="%s" stroke-linecap="round" stroke-linejoin="round">%s</svg>') % (size, size, sw, body)


ICONS = {
    '@@ICON_LEARN@@': SVG('<path d="M3 15c1-5 4-6 4-3s-3 3-2 0 4-2 6 0"/><path d="M11 12l4-4 4 2-2 5M15 8l5-3"/><circle cx="11" cy="12" r="1.3" fill="currentColor"/><circle cx="15" cy="8" r="1.3" fill="currentColor"/><circle cx="19" cy="10" r="1.3" fill="currentColor"/><circle cx="17" cy="15" r="1.3" fill="currentColor"/><circle cx="20" cy="5" r="1.3" fill="currentColor"/>', 16, '2'),
    '@@ICON_NOTES@@': SVG('<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>', 20, '1.8'),
    '@@ICON_HOME@@': SVG('<path d="M4 11l8-7 8 7"/><path d="M6 10v9h12v-9"/>', 18, '2'),
    '@@ICON_SPLIT@@': SVG('<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M12 4v16"/>', 18, '1.9'),
    '@@ICON_AGENT@@': SVG('<path d="M11 4c.5 4.2 2.8 6.5 7 7-4.2.5-6.5 2.8-7 7-.5-4.2-2.8-6.5-7-7 4.2-.5 6.5-2.8 7-7z"/><path d="M19 3v4M21 5h-4"/>', 20, '1.7'),
}


def icons(s):
    for k, v in ICONS.items():
        s = s.replace(k, v)
    return s


def build_notes():
    n = rd('notes/index.html')
    # 1) 家教／代理人直接把題組寫進出題頁（和雲端中轉收題走同一條路：nq-projects 加一個專案）
    ingest = '''window.__ntIngest = async (q) => { if (!q || !Array.isArray(q.items) || !q.items.length) throw new Error("沒有題目"); if (!(await dbInit())) throw new Error("筆記資料庫還沒準備好");
      const at = new Date().toISOString(), d0 = new Date(); const stamp = `${d0.getMonth() + 1}/${d0.getDate()}`;
      const key = "tutor-" + Date.now(); const subj = String(q.subject || "AI 出題").slice(0, 20); const title = (String(q.title || "家教練習").slice(0, 28) + " " + stamp).trim();
      if (window.__nqpTutorImgs) await window.__nqpTutorImgs(q); const qq = { title: q.title || "家教練習", id: key, start: 0, updatedAt: at, items: q.items };
      const pref = dbDoc("nq-projects"); const ps = await pref.get().catch(() => null); const cur = ps?.exists ? JSON.parse(JSON.stringify(ps.data())) : { projects: [] }; cur.projects = Array.isArray(cur.projects) ? cur.projects : [];
      cur.projects.push({ key, title, subject: subj, description: String(q.description || "語音家教出的練習").slice(0, 40), q: qq }); if (cur.projects.length > 40) cur.projects = cur.projects.slice(-40);
      await pref.set(cur); await dbDoc("nq-mode").set({ mode: "quiz", at }); await pullMode(); await pullQuestions(true); toast("新檔案：" + title + "（" + q.items.length + " 題）"); return { title, n: q.items.length }; };
  '''
    n = rep(n, 'setTimeout(tutorPull, 4000); setInterval(tutorPull, 12000);', ingest + 'setTimeout(tutorPull, 4000); setInterval(tutorPull, 12000);', 'notes tutorPull')
    # 2) 紙飛機：學習那邊開著就直接送過去
    n = rep(n, 'const jb = await new Promise((r) => c2.toBlob(r, "image/jpeg", 0.8)); const mcp =',
            'if (window.__ntDirect && await window.__ntDirect(c2, i + 1)) { toast("已傳給家教批改"); return; } const jb = await new Promise((r) => c2.toBlob(r, "image/jpeg", 0.8)); const mcp =', 'notes 紙飛機')
    # 檔案頁的「AI 整理」：把筆記程式原有的 AI 整理面板開關露出來
    n = rep(n, 'async function Kv(){Iv({...Pv,open:!0,picked:nqOrgInit()})', 'window.__ntOrganize=()=>Kv();async function Kv(){Iv({...Pv,open:!0,picked:nqOrgInit()})', 'notes AI 整理')
    # 檔案頁的「匯入備份」：把筆記程式的匯入函式露出來（講義圖片由 files.js 先還原再交給它）
    n = rep(n, 'async function _v(e){let t=zs();if(t)try{let n=await hv(', 'window.__ntImportBackup=e=>_v(e);async function _v(e){let t=zs();if(t)try{let n=await hv(', 'notes 匯入備份')
    # 還原到最後會問「也要套用備份裡的設定嗎」，那個視窗在檔案頁底下看不到，還原就停在那裡，設定、印章、行事曆都沒回來（12/25）→ 用檔案頁的視窗問
    n = rep(n, 'await Xu(`也要套用備份裡的設定嗎？`', 'await (window.__ntAsk||Xu)(`也要套用備份裡的設定嗎？`', 'notes 匯入備份的設定')
    # 檔案頁同時列出筆記與出題兩個筆記庫：唯讀讀另一個庫的索引（不切換、不寫入）
    n = rep(n, 'window.__hnqLibApi={key:()=>us?.lk,', 'window.__hnqLibApi={peek:async k=>Ii(await us.kv.get(k)),key:()=>us?.lk,', 'notes 讀另一個筆記庫')
    # 筆記模式的強調色對齊學習模式（青藍）；出題模式的橘色不動
    n = rep(n, 'note: ["#0a84ff", "10,132,255", "#64d2ff", "#0058c6", "#5eb0ff"]', 'note: ["#a8884c", "168,136,76", "#c9a96a", "#7a5e2c", "#d9c29a"]', 'notes accent')
    # 講義畫質（12/20 Richard：一鍵講義太糊）：筆記程式把匯入的 PDF／圖片底圖縮到最長邊 1800、JPEG 0.8 再存，
    # 平板全寬顯示約 2400 像素寬，等於放大將近兩倍。改成最長邊 2560、JPEG 0.9。
    n = rep(n, '_1=1800,v1=.8', '_1=2560,v1=.9', 'notes 講義底圖解析度')
    tail = ('<style id="ntCss">\n' + web('skin.css') + web('notes.css') + web('files.css') + web('handout.css') + '</style>\n'
            # 筆記程式會改寫頁面上所有樣式表（透明度 0 一律改成縮到 0、轉場加上縮放），檔案頁的遮罩因此變成「暗色方塊縮放」。
            # 把 App 自己的樣式改放進 adoptedStyleSheets（它只掃 document.styleSheets，碰不到）
            + '<script>(function(){var e=document.getElementById("ntCss");try{var s=new CSSStyleSheet();s.replaceSync(e.textContent);document.adoptedStyleSheets=document.adoptedStyleSheets.concat([s]);e.remove();}catch(x){}})();</script>\n<script>\n' + web('seed.js') + '\n</script>\n<script>\n' + web('rpc.js') + '\n</script>\n<script>\n' + icons(web('notes.js'))
            + '\n</script>\n<script>\n' + icons(web('files.js')) + '\n</script>\n<script>\n' + web('handout.js') + '\n</script>\n<script>\n' + web('inbox.js') + '\n</script>\n<script>\n' + web('control.js') + '\n</script>\n<script>\n' + web('lesvid.js') + '\n</script>\n')
    n = rep(n, '</body>\n</html>', tail + '</body>\n</html>', 'notes </body>')
    return n


def build_tutor():
    t = rd('index.html')
    # App 裡不需要 service worker（檔案本來就在 App 裡，更新靠裝新版 APK）
    t = rep(t, "if('serviceWorker' in navigator&&okOrigin&&window.isSecureContext){",
            "if(!window.__ntApk&&'serviceWorker' in navigator&&okOrigin&&window.isSecureContext){", 'tutor serviceWorker')
    # 資料庫交給代理人唯讀使用
    t = rep(t, 'window.__main=function(KB){', 'window.__main=function(KB){window.__ntKB=KB;', 'tutor __main')
    # push_question：一個檔案可放到 40 題，直接寫進筆記（不經雲端中轉、不用輪詢）
    t = rep(t, ".slice(0,5).map((x,i)=>({tag:cl(", ".slice(0,window.__ntApk?40:5).map((x,i)=>({tag:cl(", 'tutor push 題數')
    old = "try{const r=await fetch(url(),{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify({s:sec(),op:'push',data})});const j=await r.json();if(!j.ok)return '送出失敗：'+(j.err||r.status);}catch(e){return '送出失敗：'+e.message;}"
    t = rep(t, old, "if(window.__ntApk&&window.__ntSend){const er=await window.__ntSend(data);if(er)return '送出失敗：'+er;}else{" + old + "}", 'tutor push 送出')
    t = rep(t, "since=Date.now()-3000;until=Date.now()+40*60000;first=true;poll();", "if(!window.__ntApk){since=Date.now()-3000;until=Date.now()+40*60000;first=true;poll();}", 'tutor push 輪詢')
    t = rep(t, "items:items.map(x=>({tag:x.tag,q:x.q}))});", "items:items.slice(0,window.__ntApk?3:99).map(x=>({tag:x.tag,q:x.q}))});", 'tutor push 畫板')
    t = rep(t, "return figNote+'已送到平板（約 10～20 秒後出現在手寫筆記 App 出題模式）。",
            "return figNote+(window.__ntApk?'已在檔案頁「出題」資料夾建立新檔案「'+data.title+'」（'+items.length+' 題），畫面已並排顯示手寫頁。':'已送到平板（約 10～20 秒後出現在手寫筆記 App 出題模式）。')+'", 'tutor push 回覆')
    t = rep(t, "return {push};})();", "window.__ntGot=got;window.__ntBoard=Board;window.__ntCur=()=>cur?cur.name:'';window.__ntFeed=t=>{if(live&&ws&&ws.readyState===1){feed([{t}]);return true;}return false;};return {push};})();", 'tutor Tablet 匯出')
    # 新工具 agent_task：交給背景的 Claude 代理人
    t = rep(t, "else if(fc.name==='push_question'){result=await Tablet.push(a);",
            "else if(fc.name==='agent_task'&&window.NTAgent){result=NTAgent.fromTutor(a);drewThisTurn=true;}else if(fc.name==='push_question'){result=await Tablet.push(a);", 'tutor 工具分派')
    tool = (" {name:'agent_task',description:'把較大的工作交給背景的 Claude 代理人：一次出很多題（例如「出十題計概期末模擬考」）、整份重點卡或公式表、老師強調考點整理、"
            "排到考試日的讀書計畫、「幫我準備某科期末」這種要規劃的目標。它會自己查資料庫、規劃，並在學生平板筆記的出題頁建立新檔案（學生說幾題就幾題，都在同一個檔案）。"
            "goal 用一句完整的話寫清楚：科目、範圍、題數、學生的特別要求。呼叫後立刻回來，做完你會收到系統通知；等待時告訴學生正在準備，然後繼續上課。"
            "只出 1～3 題的小練習用 push_question 就好。',parameters:O({goal:{type:S}},['goal'])},\n")
    t = rep(t, " {name:'push_question',description:", tool + " {name:'push_question',description:", 'tutor 工具清單')
    t = rep(t, "每次出題平板會開一本新的練習筆記本。", "每次出題平板會開一本新的練習筆記本（一個檔案最多 40 題；學生指定題數時全部放在同一次呼叫）。", 'tutor push 說明')
    # 動畫引擎：Kinema.maxFps（App 並排時設 60）。120Hz 螢幕上每兩次螢幕更新畫一格；90Hz 以下不受影響（避免不整齊的節拍）
    t = rep(t, "else if (this.last && ++this._tick < this.pace) { this.kick(); return; }",
            "else if (this.last && ++this._tick < Math.max(this.pace, this._cap = (K.maxFps > 0 && vs < 10 ? Math.max(1, Math.round(1000 / K.maxFps / vs)) : 1))) { this.kick(); return; }", 'Kinema 節拍上限')
    t = rep(t, "const want = Q.fps < 31 ? 1000 / Q.fps : vs * this.pace, late",
            "const want = Q.fps < 31 ? 1000 / Q.fps : vs * Math.max(this.pace, this._cap || 1), late", 'Kinema 節拍上限 want')
    # 畫板因為視窗大小改變（切換並排、拖分隔線、轉方向）整塊重畫時：正在播的動畫從原本的進度接著播（原本會直接跳到結尾），
    # 舊的播放器確實停掉（原本拆下來後還會在背景繼續畫，白白多一份運算）
    t = rep(t, "function rebuild(list){pendClear=false;const saved=list||ops.slice();anim=false;[...stage.children].forEach(c=>c.remove());",
            "function rebuild(list){pendClear=false;const saved=list||ops.slice();const __kk=list?[]:[...stage.children].filter(c=>c.__kin).map(c=>{const p=c.__kin;const r={t:+p.t||0,on:!!(p.playing||p.wantPlay),rel:p.released?[...p.released]:[]};try{p.destroy();}catch(e){}return r;});anim=false;[...stage.children].forEach(c=>c.remove());", 'tutor rebuild 動畫保存')
    t = rep(t, "requestAnimationFrame(()=>stage.style.transition='');anim=true;}",
            "requestAnimationFrame(()=>stage.style.transition='');anim=true;if(__kk.length){const nk=[...stage.children].filter(c=>c.__kin);if(nk.length===__kk.length)nk.forEach((c,i)=>{const k=__kk[i],p=c.__kin;try{if(k.t<(+p.duration||0)-0.05){p.seek(k.t);k.rel.forEach(x=>p.released.add(x));if(k.on||!k.t)p.play();}}catch(e){}});}}", 'tutor rebuild 動畫接續')
    # 啟動：資料庫解密前的 base64 解碼改用一般迴圈（原本每個字元呼叫一次函式，1 MB 多的資料在平板上要幾十毫秒）
    t = rep(t, "const b64=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));",
            "const b64=s=>{const b=atob(s.replace(/-/g,'+').replace(/_/g,'/')),n=b.length,u=new Uint8Array(n);for(let i=0;i<n;i++)u[i]=b.charCodeAt(i);return u;};", 'tutor b64')
    # 動畫引擎預熱原本做兩次（3.5 秒、4 秒各一次，第二次白做）：只留一次，而且等主執行緒有空檔才做，不跟剛開 App 時的點擊搶
    if 'window.requestIdleCallback?requestIdleCallback(w,{timeout:4000})' not in t:  # 1.5 主程式（v15/build.py）已經改過就跳過
     t = rep(t, "setTimeout(()=>{try{Kinema.warm&&Kinema.warm();}catch(e){}},3500);}catch(e){}", "}catch(e){}", 'Kinema 預熱 1')
     t = rep(t, "try{setTimeout(()=>{try{window.Kinema&&Kinema.warm&&Kinema.warm();}catch(e){}},4000);}catch(e){}",
            "try{setTimeout(()=>{const w=()=>{try{window.Kinema&&Kinema.warm&&Kinema.warm();}catch(e){}};window.requestIdleCallback?requestIdleCallback(w,{timeout:4000}):w();},3500);}catch(e){}", 'Kinema 預熱 2')
    # 流暢度偵測每 10 秒連跑 1.5 秒動畫格（整個 App 被迫重畫 90 格）：App 裡改成每 30 秒
    t = rep(t, "setTimeout(probe,5000);setInterval(probe,10000);", "setTimeout(probe,5000);setInterval(probe,window.__ntApk?30000:10000);", 'tutor 流暢度偵測')
    head = ('<style id="ntCss">\n' + web('tutor.css') + '</style>\n<script>\n' + web('rpc.js') + '\n</script>\n<script>\n'
            + icons(web('tutor.js')) + '\n</script>\n<script>\n' + web('agent.js') + '\n</script>\n')
    body = '<body data-theme="ntd">' if '<body data-theme="ntd">' in t else '<body data-theme="deep">'  # main 12/13 起預設主題 ntd（黑白灰）
    t = rep(t, body, body + head, 'tutor <body>')
    return t


def main():
    shutil.rmtree(OUT, ignore_errors=True)
    os.makedirs(os.path.join(OUT, 'notes'))
    os.makedirs(os.path.join(OUT, 'tutor', 'music'))
    n, t = build_notes(), build_tutor()
    open(os.path.join(OUT, 'notes', 'index.html'), 'w', encoding='utf-8').write(n)
    open(os.path.join(OUT, 'tutor', 'index.html'), 'w', encoding='utf-8').write(t)
    for f in ('icon-192.png', 'icon-512.png'):
        shutil.copy(os.path.join(ROOT, 'notes', f), os.path.join(OUT, 'notes', f))
        shutil.copy(os.path.join(ROOT, f), os.path.join(OUT, 'tutor', f))
    os.makedirs(os.path.join(OUT, 'home'))
    shutil.copy(os.path.join(WEB, 'home', 'index.html'), os.path.join(OUT, 'home', 'index.html'))
    # 12/15 他要拿掉所有背景音樂：APK 不再內建鋼琴曲（tutor/music 留空資料夾）
    # 動畫引擎的 3D（Three.js）：引擎從相對路徑 vendor/three.min.js 載入，沒包進來就只剩簡易投影
    v = os.path.join(ROOT, 'vendor')
    if not os.path.isfile(os.path.join(v, 'three.min.js')):
        sys.exit('bundle.py: 找不到 vendor/three.min.js（學習模式的 3D 需要）')
    shutil.copytree(v, os.path.join(OUT, 'tutor', 'vendor'))
    # 教案庫（mixa/shelf.js 用到哪一份才抓哪一份）：只包教案，不包寫作指南和工具
    sh = os.path.join(ROOT, 'mixa', 'shelf')
    shutil.copytree(sh, os.path.join(OUT, 'mixa', 'shelf'), ignore=lambda d, fs: [f for f in fs if f in ('tool', 'catalog') or os.path.isfile(os.path.join(d, f)) and not f.endswith('.json')])
    if not os.path.isfile(os.path.join(OUT, 'mixa', 'shelf', 'index.json')):
        sys.exit('bundle.py: 教案庫沒包到')
    # 上課圖用到的圖檔和字型：歷史人物、舊照片、毛筆字（mixa/people.js、press.js、ink.js 用相對路徑抓）
    for d in ('people', 'press', 'fonts'):
        shutil.copytree(os.path.join(ROOT, 'mixa', d), os.path.join(OUT, 'mixa', d))
    print('bundled: notes %d chars, tutor %d chars' % (len(n), len(t)))


main()
