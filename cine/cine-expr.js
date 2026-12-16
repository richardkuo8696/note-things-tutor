/* 模型寫的式子：接受 Math.sin、pi、π、ln、x²、×、· 這些常見寫法，統一成 JS */
export function normExpr(expr) {
  return String(expr == null ? '0' : expr).replace(/Math\./g, '').replace(/π/g, 'PI').replace(/\bpi\b/g, 'PI').replace(/\bln\b/g, 'log').replace(/[×·]/g, '*').replace(/−/g, '-')
    .replace(/²/g, '**2').replace(/³/g, '**3').replace(/\^/g, '**').replace(/\bsinc\(/g, '_sinc(');
}
