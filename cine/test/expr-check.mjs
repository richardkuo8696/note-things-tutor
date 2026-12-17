// 式子解析器自檢：node cine/test/expr-check.mjs
import { compileExpr } from '../cine-expr.js';
const cases = [['x^2', ['x'], [3], 9], ['2x+1', ['x'], [2], 5], ['sin(pi/2)', ['x'], [0], 1], ['|x-3|', ['x'], [1], 2], ['x²', ['x'], [4], 16],
  ['\\frac{1}{x}', ['x'], [4], 0.25], ['x<0?-x:x', ['x'], [-2], 2], ["d<10?'#d33':'#eee'", ['d'], [5], '#d33'], ["d<10?'#d33':'#eee'", ['d'], [20], '#eee'],
  ['c>=2 && c<=4 ? 1 : 0', ['c'], [3], 1], ['c==1 || c==5', ['c'], [5], true], ['max(1, x>2?5:0)', ['x'], [3], 5], ['3!', ['x'], [0], 6]];
let bad = 0; for (const [e, a, v, want] of cases) { let got; try { got = compileExpr(e, a)(...v); } catch (err) { got = 'ERR ' + err.message; } const ok = typeof want === 'number' ? Math.abs(got - want) < 1e-9 : got === want; if (!ok) { bad++; console.log('✗', e, '→', got, '應為', want); } }
for (const e of ["alert('x')", 'constructor', "'a;b'"]) { try { compileExpr(e, ['x']); bad++; console.log('✗ 應該拒絕', e); } catch (err) { /* 正確拒絕 */ } }
console.log(bad ? bad + ' 項失敗' : '全部通過（' + cases.length + ' 項）'); process.exit(bad ? 1 : 0);
