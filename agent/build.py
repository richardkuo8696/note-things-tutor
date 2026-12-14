#!/usr/bin/env python3
"""日常助理＋無語音模式：由 v15/build.py 呼叫 apply()，正式版 index.html 與 v15.html 都會帶上（12/15 Richard：這些都是正式版）。

engine.js 本身已有助理的掛鉤（老師提示詞與工具、assistant／confirm 工具呼叫、__agentSay、__v15draw），這裡只做主程式（classic）裡的替換：
1. 無語音模式（原本的安靜模式改名）：不連 Live、不出聲；老師改由文字模型回覆（agent.js 的 Text），動畫照舊。
2. 畫面上不顯示模型名稱；不用 Opus。
3. 不要任何音樂與音樂選項。
4. 放入 agent.css 與 agent.js。
"""
import pathlib, sys

HERE = pathlib.Path(__file__).resolve().parent


def sub1(s, old, new, label):
    n = s.count(old)
    if n != 1:
        sys.exit(f'[agent] 找不到唯一的錨點（{label}）：出現 {n} 次')
    return s.replace(old, new)


def apply(s):
    js = (HERE / 'agent.js').read_text(encoding='utf-8')
    css = (HERE / 'agent.css').read_text(encoding='utf-8')
    for name, t in (('agent.js', js), ('agent.css', css)):
        if '</script' in t or '</style' in t:
            sys.exit(f'[agent] {name} 不可含 </script 或 </style')
    # 4. 無語音模式：不播放老師的聲音（逐字稿照樣會到，顯示成文字）
    s = sub1(s, "function play(b64s,rate){if(!pctx)return;",
             "function play(b64s,rate){if(window.__agMute&&window.__agMute())return;if(!pctx)return;", '無語音不播放')
    s = sub1(s, "tog.innerHTML='<svg aria-hidden=\"true\" width=\"16\" height=\"16\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M3 18v-6a9 9 0 0 1 18 0v6\"/><path d=\"M21 19a2 2 0 0 1-2 2h-1v-6h3zM3 19a2 2 0 0 0 2 2h1v-6H3z\"/></svg><span>安靜模式</span>",
             "tog.innerHTML='<svg aria-hidden=\"true\" width=\"16\" height=\"16\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M11 5L6 9H3v6h3l5 4z\"/><path d=\"M22 9l-6 6M16 9l6 6\"/></svg><span>無語音模式</span>",
             '無語音模式開關')
    s = sub1(s, "tog.title='安靜模式：不開麥克風，用點選或打字回答老師（戴耳機聽老師講）';",
             "tog.title='無語音模式：不開麥克風、不出聲，老師和助理都用動畫加文字回覆，你用點選或打字回答';", '無語音說明')
    # 5. 不用 Opus；畫面上不顯示模型名稱
    s = sub1(s, "if((task==='draw'||system===drawSys)&&!window.__fineDraw)m='claude-haiku-5-5';",
             "if((task==='draw'||system===drawSys)&&!window.__fineDraw)m='claude-haiku-5-5';if(/opus/.test(m))m='claude-sonnet-5-5';", '不用 Opus')
    s = sub1(s, "function tag0(t){", "function tag0(t){return String(t||'').replace(/・(Opus|Sonnet|Haiku) [\\d.]+/g,'');", '不顯示模型名')
    # 6. 不要任何音樂與音樂選項（他 12/15 01:34 說的，所有模式）
    s = sub1(s, "async function load(){if(!/^https?:/.test(location.protocol))return false;", "async function load(){return false;", '音樂不載入')
    s = sub1(s, "mu.onclick=e=>{e.stopPropagation();Music.toggle();};r.append(mu);", "void mu;", '左欄音樂鍵')
    s = sub1(s, '<label for="mvol">背景鋼琴音量</label><select id="mvol">', '<select id="mvol" hidden aria-hidden="true">', '設定音量')
    s = sub1(s, '<small>鋼琴曲已內建在 App 裡（5 首平穩鋼琴），打開後第一次點畫面就小聲循環播放；老師說話時會自動更小聲。左邊欄的音符可以開關。</small>', '', '設定音樂說明')
    # 樣式放在 </head> 前，程式放在 </body> 前（主程式跑完之後）
    i = s.find('</head>')
    s = s[:i] + '<style id="agentCss">\n' + css + '\n</style>\n' + s[i:]
    i = s.rfind('</body>')
    if i < 0:
        sys.exit('[agent] 找不到 </body>')
    s = s[:i] + '<script id="agentJs">\n' + js + '\n</script>\n' + s[i:]
    return s

