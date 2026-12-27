import json,requests,websocket,subprocess,time
pg=[p for p in requests.get('http://localhost:9222/json').json() if p['type']=='page'][0];print(pg['url'])
ws=websocket.create_connection(pg['webSocketDebuggerUrl'],suppress_origin=True,timeout=90);n=0
def ev(x):
    global n;n+=1;ws.send(json.dumps({'id':n,'method':'Runtime.evaluate','params':{'expression':x,'awaitPromise':True,'returnByValue':True}}))
    while True:
        r=json.loads(ws.recv())
        if r.get('id')==n: return r['result'].get('result',{}).get('value',r['result'])
def top(): return [l.strip() for l in subprocess.run(['adb','shell','dumpsys activity activities | grep -E "topResumedActivity|ResumedActivity:"'],capture_output=True,text=True).stdout.splitlines()]
shot=lambda f:subprocess.run('adb exec-out screencap -p > shots/%s.png'%f,shell=True)
print('frames',ev("[...document.querySelectorAll('iframe')].map(f=>f.id+' '+f.src).join()"));print('SDK',subprocess.run(['adb','shell','getprop ro.build.version.sdk'],capture_output=True,text=True).stdout)
shot('0')
# 舊做法：選資料夾
print('pick',ev("(()=>{window.__r=null;window.__t=Date.now();window.__ntFolderResult=(o,v)=>window.__r=[o,v,Date.now()-window.__t];NTFolder.pick();return 1})()"));time.sleep(6);print(top(),ev('JSON.stringify(window.__r)'));shot('pick')
subprocess.run(['adb','shell','input keyevent 4']);time.sleep(2);print('back',top(),ev('JSON.stringify(window.__r)'))
if 'documentsui' in str(top()).lower(): subprocess.run(['adb','shell','input keyevent 4']);time.sleep(2);print(top(),ev('JSON.stringify(window.__r)'))
# 新做法
print('auto',ev('NTFolder.auto()'),ev('NTFolder.name()'))
print('write 7MB',ev("(()=>{window.__b=btoa('筆記'.length+'x'.repeat(7e6));return NTFolder.write('Note Things 筆記備份.json','application/json',window.__b)})()"))
print('overwrite',ev("NTFolder.write('Note Things 筆記備份.json','application/json',btoa('{\"a\":1}'))"))
print('list',ev('NTFolder.list()'));print('read',ev("atob(NTFolder.read(JSON.parse(NTFolder.list())[0].id))"))
print('pdf',ev("NTFolder.write('講義.pdf','application/pdf',btoa('%PDF-1.4'))"));print(ev('NTFolder.list()'))
# 真的按那張卡（筆記頁）
W="(()=>{const f=[...document.querySelectorAll('iframe')].map(f=>f.contentWindow).find(w=>{try{return w.__ntDev}catch(e){}});return f})()"
print('notes frame',ev("!!"+W))
print(ev("(async()=>{const w="+W+";if(!w)return 'none';NTFolder.clear();document.querySelector('#bFolder')&&document.querySelector('#bFolder').click();await new Promise(r=>setTimeout(r,4000));w.__ntFilesApi.go('sync');await new Promise(r=>setTimeout(r,2500));const c=()=>w.document.querySelector('.mgCup[data-s=dev]');const a=c()&&c().innerText;c()&&c().click();await new Promise(r=>setTimeout(r,8000));return a+' => '+(c()&&c().innerText)+' '+NTFolder.list()})()"));shot('cup')
