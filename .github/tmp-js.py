import json,sys,urllib.request,websocket
t=[x for x in json.load(urllib.request.urlopen('http://127.0.0.1:9222/json')) if 'app.html' in x['url']][0]
w=websocket.create_connection(t['webSocketDebuggerUrl'],suppress_origin=True,timeout=30)
w.send(json.dumps({'id':1,'method':'Runtime.evaluate','params':{'expression':sys.argv[1],'returnByValue':True,'awaitPromise':True}}))
while 1:
    r=json.loads(w.recv())
    if r.get('id')==1: print(r['result'].get('result',{}).get('value',r['result'].get('exceptionDetails',''))); break
