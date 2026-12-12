/* 由引擎的登錄表自動產生 CATALOG.md（演員與動作清單），確保文件跟程式一致。
   用法：node engine/tools/gen-catalog.js   （先跑 python3 engine/build.py） */
const fs = require('fs'), path = require('path'), ROOT = path.join(__dirname, '..');
globalThis.window = globalThis;
require(path.join(ROOT, 'dist', 'kinema.js'));
const K = globalThis.Kinema;
const head = '<!-- 這個檔案由 engine/tools/gen-catalog.js 自動產生，請勿手改 -->\n# Kinema 演員與動作清單（v' + K.version + '）\n\n這份內容也可以在執行時用 `Kinema.describe()`（全部）或 `Kinema.describe(\'physics\')`（單科＋通用）取得，直接放進模型的系統提示。\n\n';
fs.writeFileSync(path.join(ROOT, 'CATALOG.md'), head + K.describe() + '\n');
const c = K.catalog();
console.log('CATALOG.md：', Object.keys(c.actors).length, '種演員，', Object.keys(c.verbs).length, '種動作');
