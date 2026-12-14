# usage: python3 fix1214/teach_fix.py <in html> <out html>
# 他 12/14 10:25 實測（安靜模式）：
# 1) 他打的字又被當成「系統講稿／回音」：安靜模式的選項是照老師的話寫的，和講稿字面很像 → 打的字一律不算回音
# 2) 把關把對的「B 的第 j 行」判成錯，老師來回更正：台灣用語列＝row、行＝column；叫法不同不算錯；不確定就算對
# 3) 卡片不連貫、名詞沒定義：第二張卡原本和第一張同時各自生成 → 改成等第一張好了，帶著它的內容生成，沿用同一套名詞
import sys
s = open(sys.argv[1], encoding='utf-8').read()
R = [
 ("    sent(u){try{const t=nm(u);if(t.length<12)return false;",
  "    typed(u){try{if(window.__quiet&&__quiet.on)return true;const a=nm(u),b=nm(window.__stuTx||'');return !!(a&&b&&(a===b||b.includes(a)||a.includes(b)));}catch(e){return false;}},\n    sent(u){try{if(X.typed(u))return false;const t=nm(u);if(t.length<12)return false;"),
 ("    is(u){const t=nm(u);if(t.length<5)return false;",
  "    is(u){if(X.typed(u))return false;const t=nm(u);if(t.length<5)return false;"),
 ("只檢查「有沒有錯」：計算、式子、符號、定義、事實。寫法簡略、不夠完整都不算錯。",
  "只檢查「有沒有錯」：計算、式子、符號、定義、事實。寫法簡略、不夠完整都不算錯。用語不同不算錯：台灣用語「列」是橫的一排（row）、「行」是直的一排（column），照這個判斷；同一個東西的不同叫法、翻譯或寫法也不算錯。只有確定是錯的才回報，不確定就輸出 {\"ok\":true}。"),
 ("const pB=(tree||whole)?Promise.resolve(null):call({system:ISYS2,messages:[{role:'user',content:uc}],",
  "const pB=(tree||whole)?Promise.resolve(null):pA.then(a=>call({system:ISYS2,messages:[{role:'user',content:uc+(a&&a.card&&Array.isArray(a.card.calls)?'\\n第一張卡（已經放上畫面，你這張接在它後面）：'+JSON.stringify(a.card.calls).slice(0,700)+'\\n第一張卡的講稿：'+String(a.card.say||'').slice(0,200)+'\\n你這張要沿用第一張卡已經定義過的名詞和說法，用一個具體例子把它演出來；不要換別的名詞、不要重講定義；第一張卡沒出現過的新名詞，第一次出現時先用白話說它是什麼。':'')}],"),
 ("tag:'第二張卡',timeout:15000}).then(r=>{const x=pj(r.text);return okc(x.card)?x.card:null;})",
  "tag:'第二張卡',timeout:15000})).then(r=>{const x=pj(r.text);return okc(x.card)?x.card:null;})"),
]
for a, b in R:
    if a not in s and b in s: print('already'); continue
    n = s.count(a)
    if n != 1: raise SystemExit('anchor count %d: %s' % (n, a[:70]))
    s = s.replace(a, b, 1)
open(sys.argv[2], 'w', encoding='utf-8').write(s); print('ok')
