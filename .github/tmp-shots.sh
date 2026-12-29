A=$1; mkdir -p shots; P=tw.richard.notes
s(){ adb exec-out screencap -p > shots/$A-$1.png; echo "$1 $(adb shell dumpsys window | grep mCurrentFocus)" >> shots/$A-log.txt; }
back(){ adb shell input keyevent BACK; sleep 4; }
adb shell settings put secure immersive_mode_confirmations confirmed
adb install -r android/app/build/outputs/apk/debug/app-debug.apk
adb shell am start -W -n $P/.MainActivity; sleep 60; s 01first
pip install -q websocket-client
adb forward tcp:9222 localabstract:$(adb shell cat /proc/net/unix | grep -o 'webview_devtools_remote_[0-9]*' | head -1 | tr -d '\r')
js(){ python3 .github/tmp-js.py "$1" | tee -a shots/$A-log.txt; }
W='document.getElementById("fN").contentWindow'
AT="(()=>{const c=document.body.className,w=$W;try{return c+' files='+w.__ntFiles.shown()+' '+w.__ntFilesApi.sel()+' nb='+w.__hnqLib().get().currentId}catch(e){return c+' '+e}})()"
js "localStorage.setItem('nt_first','old');localStorage.setItem('nt_srv_sess',JSON.stringify({token:'x',exp:Date.now()+9e9}));location.reload()"; sleep 45; s 02ready; js "$AT"
js "document.querySelector('#seg button[data-m=L]').click()"; sleep 5
tap(){ xy=$(python3 .github/tmp-js.py "$1"); echo "tap $xy" >> shots/$A-log.txt; adb shell input tap $xy; sleep 6; }
tap "(()=>{const r=document.getElementById('bFolder').getBoundingClientRect();return Math.round((r.left+r.width/2)*devicePixelRatio)+' '+Math.round((r.top+r.height/2)*devicePixelRatio)})()" s 03files; js "$AT"
js "(async()=>{for(const t of ['微積分','電路學','國文'])await $W.__hnqNewNb({title:t,subjectId:null})})()"; sleep 5
# 真的用手指點（返回要先記住按下去之前在哪）
tap(){ xy=$(python3 .github/tmp-js.py "$1"); echo "tap $xy" >> shots/$A-log.txt; adb shell input tap $xy; sleep 6; }
tap "(()=>{const r=[...$W.document.querySelectorAll('#nfList .nfItem')].find(e=>/電路學/.test(e.textContent)).getBoundingClientRect();return Math.round((r.left+60)*devicePixelRatio)+' '+Math.round((r.top+r.height/2)*devicePixelRatio)})()"
s 04note; js "$AT"
back; s 05back-to-files; js "$AT"
back; s 06back-to-learn; js "$AT"
back; s 07toast; js "$AT"
adb shell input keyevent BACK; sleep 1; adb shell input keyevent BACK; sleep 4; s 08left
adb shell am start -W -n $P/.MainActivity; sleep 5; s 09again; js "$AT"
true
