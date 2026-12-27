// 產生 office.js（app/build.py 會放進 mixa/v/）。平常不用跑，只有改 engine.js 或升級套件才要：
//   cd vendor/office && npm install --ignore-scripts && node node_modules/esbuild/install.js && node build.js
const fs = require('fs'), path = require('path'), es = require('esbuild');
/* docx-preview 有幾個地方跟 Word 不一樣，打包時改掉。找不到原句就停下來（升級後要重看） */
const FIX = [
  // 分節：原本是「這一節後面」換頁，而且忽略「下一頁／接續本頁」。改成照這一節自己的設定決定要不要從新的一頁開始
  [`            current.push(s);
            if (this.options.ignoreLastRenderedPageBreak || s.pageBreak || this.isPageBreakSection(prev, s.sectProps))
                result.push(current = []);
            prev = s.sectProps;`,
   `            if (prev && (prev.pageBreak || (prev.sectProps !== s.sectProps && (s.sectProps.type !== 'continuous' || this.isPageBreakSection(prev.sectProps, s.sectProps)))))
                result.push(current = []);
            current.push(s);
            prev = s;`],
  // 頁尾用這一頁第一節的，跟頁首一樣
  ['this.renderHeaderFooter(props.footerRefs, props, result.length', 'this.renderHeaderFooter(section.sectProps.footerRefs, section.sectProps, result.length'],
  // 段落中間換頁：後半段不可以再編一次號、再縮排一次
  ['var newParagraph = { ...elem, children: children.slice(pBreakIndex) };', 'var newParagraph = { ...elem, children: children.slice(pBreakIndex), className: ((elem.className || "") + " ofC").trim() };'],
  // 單行間距是「字型自己的行高」，不是剛好一個字高
  ['style["line-height"] = `${(line / 240).toFixed(2)}`;', 'style["line-height"] = `${(line / 200).toFixed(3)}`;'],
  ['style["line-height"] = `calc(100% + ${line / 20}pt)`;', 'style["line-height"] = `max(1.2em, ${line / 20}pt)`;'],
  // 版面格線（中文版 Word 預設開著）：記下來，engine.js 排的時候用
  [`            case "titlePg":
                section.titlePage`, `            case "docGrid":
                section.grid = /^lines/.test(xml.attr(e, "type") || "") ? xml.intAttr(e, "linePitch") / 15 : 0;
                break;
            case "titlePg":
                section.titlePage`],
  ['return this.h({ tagName: "article", style });', 'const art = this.h({ tagName: "article", style }); art.dataset.grid = props.grid || 0; return art;'],
];
es.build({ entryPoints: [path.join(__dirname, 'engine.js')], bundle: true, minify: true, format: 'iife', target: ['chrome100', 'safari16'], banner: { js: '/*! pptx-renderer 1.4.0 (Apache-2.0), docx-preview 0.4.1 modified (Apache-2.0), jszip 3.10.2 (MIT), wmf-emf-renderer 0.2.1 (MIT), Apache ECharts (Apache-2.0), zrender (BSD-3-Clause), pako (MIT/Zlib), tslib (0BSD), mtx-decompressor 1.4.2 (MPL-2.0, source: github.com/ChristopherVR/mtx-decompressor/tree/v1.4.2). Texts: vendor/office/LICENSES.txt */' }, legalComments: 'none', charset: 'utf8', outfile: path.join(__dirname, 'office.js'), nodePaths: (process.env.NODE_PATH || '').split(':').filter(Boolean),
  define: { 'process.env.NODE_ENV': '"production"' }, plugins: [{ name: 'fix', setup(b) { b.onLoad({ filter: /docx-preview\.mjs$/ }, a => { let s = fs.readFileSync(a.path, 'utf8'); for (const [x, y] of FIX) { if (s.split(x).length !== 2) throw new Error('docx-preview 改過了，找不到：' + x.slice(0, 80)); s = s.replace(x, () => y); } return { contents: s, loader: 'js' }; }); } }] })
  .then(() => { const f = path.join(__dirname, 'office.js'), s = fs.readFileSync(f, 'utf8').replace(/<\/script/gi, '<\\/script').replace(/<!--/g, '<\\!--'); fs.writeFileSync(f, s); console.log('office.js', (s.length / 1e6).toFixed(2), 'MB'); }).catch(e => { console.error(e.message); process.exit(1); });
