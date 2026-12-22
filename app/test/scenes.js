const { sleep } = require('./h');
exports.DEV = { tl: { w: 1280, h: 800 }, td: { w: 1280, h: 800, dark: true }, tp: { w: 800, h: 1280 }, ph: { page: 'app-phone.html', w: 390, h: 844, mob: true, dpr: 1 }, pd: { page: 'app-phone.html', w: 390, h: 844, mob: true, dark: true }, pl: { page: 'app-phone.html', w: 844, h: 390, mob: true } };
const tab = async (a, t) => { await a.pg.evaluate(t => [...document.querySelectorAll('button')].find(b => b.textContent.trim() === t || b.title === t || b.getAttribute('aria-label') === t || b.id === t).click(), t); await sleep(1800); };
exports.tab = tab; exports.learn = {}; exports.notes = { go: a => tab(a, '筆記') }; exports.files = { go: a => tab(a, '檔案') }; exports.split = { go: a => tab(a, '並排筆記') };
exports.lesson = { go: async a => { await a.L().evaluate(() => document.querySelector('#vbtn').click()); await sleep(2500); a.say('我想學導數'); await sleep(9000); } };
exports.text = { go: async a => { await a.L().evaluate(() => { const b = document.querySelector('#mxKb'); (b && b.checkVisibility() ? b : document.querySelector('#agPlus')).click(); }); await sleep(1500); } };
