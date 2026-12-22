/* 還沒有「依你學過的內容準備好的開場」時用的通用開場（第一次用、或剛好用完）。
   不分科目、不用先學過什麼，先讓人猜，答案留給老師接著講。數字都查算過：0.1 mm × 2^42 ≈ 44 萬公里，月球平均約 38 萬公里。
   clips 對應每一格要念的話；最後一格是問題。 */
window.__opStarters = [
  { id: 'ice', subject: '物理', topic: '浮冰融化後的水位', question: '冰塊全部融化之後，水會滿出來嗎？',
    fact: '不會。浮著的冰排開的水重等於冰重，融化後剛好補滿原本排開的體積（淡水冰浮在淡水）。',
    frames: [
      { say: '這杯水，已經裝到不能再滿了。', show: { a: { kind: 'svg', src: '<path d="M60 40 L80 300 L240 300 L260 40" fill="none" stroke="#333" stroke-width="5" stroke-linejoin="round"/><path id="w" d="M61 48 L79 297 L241 297 L259 48 Z" fill="#bfe0f7"/><path d="M61 48 L259 48" stroke="#4a9bd1" stroke-width="3"/>' } } },
      { say: '上面還浮著一塊冰，露出來一小截。', show: { a: { kind: 'svg', src: '<path d="M60 40 L80 300 L240 300 L260 40" fill="none" stroke="#333" stroke-width="5" stroke-linejoin="round"/><path id="w" d="M61 48 L79 297 L241 297 L259 48 Z" fill="#bfe0f7"/><path d="M61 48 L259 48" stroke="#4a9bd1" stroke-width="3"/><rect id="ice" x="120" y="36" width="80" height="80" rx="8" fill="#f3fbff" stroke="#6fb3dc" stroke-width="3"/><text x="160" y="84" font-size="22" text-anchor="middle" fill="#2b6f9b">冰</text>' } } }] },
  { id: 'doors', subject: '機率', topic: '三扇門要不要換', question: '現在讓你換到二號門，你換不換？',
    fact: '該換：不換中獎機率 1/3，換了 2/3（主持人知道獎品在哪、一定打開沒獎的門）。',
    frames: [
      { say: '三扇門，只有一扇後面有獎品。你選了一號門。', show: { a: { kind: 'cells', cells: ['1 號門', '2 號門', '3 號門'], hl: { 0: 'key' }, marks: { 0: '你選的' } } } },
      { say: '主持人知道獎品在哪，他打開三號門，裡面是空的。', show: { a: { kind: 'cells', cells: ['1 號門', '2 號門', '空的'], hl: { 0: 'key', 2: 'dim' }, marks: { 0: '你選的', 2: '打開了' } } } }] },
  { id: 'fold', subject: '數學', topic: '一直對摺會多厚', question: '如果真的能對摺四十二次，會有多厚？',
    fact: '0.1 mm × 2^42 約 44 萬公里，比地球到月球（約 38 萬公里）還遠；重點是每次加倍的指數成長。',
    frames: [
      { say: '一張紙很薄，大約零點一毫米。', show: { a: { kind: 'cells', cells: ['1 層'], marks: { 0: '0.1 毫米' } } } },
      { say: '對摺一次變兩層，再摺變四層，每次都加倍。', show: { a: { kind: 'cells', cells: ['1 層', '2 層', '4 層', '8 層', '16 層'], hl: { 4: 'hot' }, marks: { 0: '沒摺', 4: '摺 4 次' } } } }] },
  { id: 'sky', subject: '物理', topic: '天空的顏色', question: '同一個太陽，為什麼中午天空是藍的，傍晚卻變紅？',
    fact: '瑞利散射：短波長（藍）較容易被空氣分子散射；傍晚光走的空氣更厚，藍光多被散掉，剩下偏紅的光。',
    frames: [
      { say: '太陽光看起來是白的，其實混了很多顏色。', show: { a: { kind: 'scene', layout: 'row', items: [{ id: 's', icon: 'sun', label: '太陽' }, { id: 'e', icon: 'person', label: '你' }], arrows: [{ from: 's', to: 'e', label: '混在一起的光' }] } } },
      { say: '這些光要先穿過空氣，才會到你的眼睛。', show: { a: { kind: 'scene', layout: 'row', items: [{ id: 's', icon: 'sun', label: '太陽' }, { id: 'c', label: '空氣' }, { id: 'e', icon: 'person', label: '你' }], arrows: [{ from: 's', to: 'c', label: '' }, { from: 'c', to: 'e', label: '' }] } } }] }
];
