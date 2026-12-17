import json, subprocess, os, sys, concurrent.futures as cf
# 考試題（模型與引擎沒見過的題目）：python3 exam.py 起 迄 輸出資料夾 ；金鑰從環境變數 CINE_KEY 讀，只取第一版判一次過
q=json.load(open('/mnt/project-files/cine-runs/heldout/pool.json'))[int(sys.argv[1]):int(sys.argv[2])]
base=int(sys.argv[1]); out=sys.argv[3]
env=dict(os.environ); env['ANTHROPIC_API_KEY']=env['CINE_KEY']
def run(k):
    i=base+k; d=f'{out}/{i:03d}'
    with open(d+'.log','w') as f:
        subprocess.run(['timeout','420','node','run.js',d,'claude-sonnet-5-5',q[k]['q']],cwd=os.path.dirname(os.path.abspath(__file__)),stdout=f,stderr=subprocess.STDOUT,env=env)
    return i
with cf.ThreadPoolExecutor(2) as ex: list(ex.map(run, range(len(q))))
open(out+'/done','w').write('1')
