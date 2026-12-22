// 檢查網頁裡每段內嵌 <script> 的語法：node night/syntax.js a.html b.html …（有錯結束碼 1）
const fs = require('fs'), vm = require('vm'); let bad = 0;
for (const f of process.argv.slice(2)) {
  const h = fs.readFileSync(f, 'utf8'), re = /<script\b([^>]*)>([\s\S]*?)<\/script>/gi; let m, n = 0;
  while ((m = re.exec(h))) {
    if (/\bsrc=|type=["'](module|application\/json|importmap|text\/)/i.test(m[1]) || !m[2].trim()) continue;
    n++; try { new vm.Script(m[2], { filename: f + '#' + n }); } catch (e) { bad++; console.log('語法錯誤', f, '第', n, '段', m[1].trim(), e.message); }
  }
  console.log(f, n, '段');
}
process.exit(bad ? 1 : 0);
