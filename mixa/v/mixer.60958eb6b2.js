/* 混合上課 v3（12/27）：Sonnet 每節寫一份教案，Haiku 每一句照教案直接講（plan-v3.md）。
   只有 mix.html 的分頁（MIX2）才載入。純邏輯，不碰 DOM；node 可以直接 require 測（mixa/test/mixer.js）。 */
/**
 * M = window.__mixLib(X)
 * X = {call(o), log(標籤,字), figErr(panel)→Promise<''|原因>, figText(panel)→Promise<字>, now(), same(q1,q2)}
 * stamp = {secs(參考相等), sec, sj, epoch}。段號 i／beat 從 0 算；n（給 AI 和 R.n 用的）從 1 算。
 *
 * 教案
 *   notes(stamp, ctx, {system, wrap(text)→messages}) → Promise<bool>  不會丟錯；同一個 stamp 已經有或正在寫就不重寫。最多同時兩份
 *     ctx = {outline, sec, name, steps, covered, spoken, asked, rules, pace, stu, turns}（有什麼給什麼）。task 'mxnotes'、effort low（和現寫一樣，快取才接得上；想久一點靠 wrap 補的 SLOW）
 *   want(stamp)  現在該不該寫（沒有、沒在寫、每小時 12 份以內、不是剛失敗）
 *   has(stamp)   至少有一段可以教；  busy() 有沒有在寫
 *   sheet(stamp) → null | {facts:[{n,v}], beats:[{goal,core[],fig:{id:完整面板},move:[null|{id:有變的欄位}…跟 core 一句對一句],ask,qt,pt,key[],trap,st}], n:段數, done:寫完了}
 *   mark(stamp, i, 'todo'|'said'|'skip') → undo()
 *   drop(原因, stamp?)  作廢並中止；不給 stamp＝全部
 *   sheetText(stamp) → 整份教案的字（talk 會自己放進 system，bridge 不用管）
 *   facts(stamp) → 給 Sonnet 現寫看的短文（事實＋還沒教的 goal）；沒有教案＝''
 *   liveAsk  字串：請 Sonnet 現寫時在 ask 後面多寫 "key"、"trap"（接在最後一則訊息）
 *
 * 開口
 *   talk(ctx, {system:[…], history:[最後一則以前的 messages], meta, onText(d,full), onPlan(D), onStart()}) → Promise<R|null>
 *     ctx = {outline, sec, stamp, ask:null|{q,key,trap,beat,heard,tries:這題之前答過幾次還沒答對（part、no 都算；沒給就用 wrong）,re?:程式已經替這題重問過幾次（沒給就由 M 自己記）,of?:拆小的題的原題}, board:現在畫面的面板, spoken, cut, rules, turns, leads, stu(''＝自動往下), plans}
 *     onStart()  收到第一個字（3 秒沒動靜要不要補送 Sonnet 由 bridge 計時）
 *     onPlan(D)  D={hear,j:'yes'|'part'|'no'|'none',do:'teach'|'tell'|'live'|'sec'|'wait',n,beat,keep,next,drop,close}，一定在任何一格放出來之前；已經過規則修正（沒 key、沒聽到題目→j none…）。回 false＝中止，talk 回 null
 *     onText     （第一個參數固定是 ''，看 full）每多放行一格叫一次，full 每次都是完整、讀得了的 JSON：{title?,frames,qt?,ask?}，前面的格不會變；最後一次才有 ask
 *     live、sec  不會叫 onText；R.say 是先接的那一句（可能是 ''＝不要說話）
 *   R = {hear,j,do,n,beat:teach 的段（從 0；其他 null）,keep,say:放出來的全部話,cutBy:''|原因,text:最後的 JSON（live、sec 是 ''）,
 *        ask:null|{q,qt,pt,key,trap,beat,kind:'beat'教案那題|'again'把等著的題再問一次|'own'拆小的題,of:拆小時的原題}}
 *        next:true＝可以照進度往下（答對而且沒有別的要求、他自己說要往下、或 stu 是空的自動往下）。只有這時候才可以換節；答對但另有要求時是 false，先做他要的
 *        req:他除了回答以外的要求（沒有＝''）；  drop:true＝他不要這一題（嫌無聊、問過了、沒意義）→ 不可以再問它，R.ask 也不會是它
 *        close:true＝等著的那題到此為止，bridge 把 pend 清掉、不要再自己補問：答對、drop、或連這次兩次還沒答對（這次已經講完整答案，或轉 live）
 *     程式自己重問（kind 'again'）每題最多一次。
 *     注意：第 0 格沒過檢查時 onPlan 已經說 teach／tell，但 R.do 會變成 'live'（什麼都還沒放出來，cutBy 有原因）。
 *     教過沒有由 bridge 決定：teach 播完才 mark(stamp,R.beat,'said')；跳過的段也由 bridge 標 skip。
 *     teach 的第 0 格如果只是回應他，show 是現在畫面原來的圖；這一段的圖從第 1 格才出來（同一格 hide 舊的）。
 *     bridge 自己停掉的要先設 meta.aborted=true 再 abort：記成中止，不算逾時。
 *     null＝失敗，什麼都沒放出來。
 *   stats() → 一行字
 */
(function (root) {
  'use strict';
  const NOTES = '【備課】（只有叫你「先備好這一節的教案」時才照這一段做）上課時你要直接看著它、不停頓地講，所以會錯的地方（條件、數字、因果、題目、對錯依據）都要現在想對。只輸出 JSON：\n' +
    '{"facts":[{"n":"名稱","v":"數值含單位，或一句結論"}],"terms":["名詞"],"pron":{"詞":"ci2"},"hooks":{"下一節的節號":"帶過去的話"},\n' +
    ' "beats":[{"goal":"這段讓他懂什麼，10 字內","core":["這段話的第一句","接著它講的下一句"],"fig":{"id":{完整的面板}},"move":[null,{"id":{這句變的欄位}}],"calc":[["算式",結果]],\n' +
    '  "ask":"問他的那一題","qt":"題型","pt":"這題考的道理，10 字內","key":["答對一定要有的要點"],"trap":"最可能的誤會，和它錯在哪"}]}\n' +
    '- 4～5 段，把這一節教完，整份 core 合起來 400～480 字，講起來約兩分鐘；一段只教一件事，講完直接接下一段，中間不停下來問他。每段往上走：後一段用得到前一段的結果。每段 core 的第一句就從前一段剛得到的結果接過來，讓他聽得出為什麼現在要講這個（「距離會相乘，那角度呢？乘一次就多轉四十五度」）；第一段從【最近講的話】的結尾或上一節的結果接。【最近講的話】已經講過的結論直接拿來用，不要重教。只在 ask 裡出現的東西他可能沒聽到（他可能不要題目），後面要用就在 core 裡講出來，不能說「剛剛」。他會了的不要放；走到這堂主題用不到的旁支也不要放。\n' +
    '- 要幾段、拆多細，看【他最近幾題】自己判斷：他一答就對的基礎，不要再拆細；這一節的道理他在前面的題目裡其實已經自己做到了，就用一段把它講成結論、接到新的地方，也不要再出同一類的題（換個數字再算一次也算同一類），時間留給這堂主題本身；答錯、說不知道、要提示才會的，照樣一步一步補。加快是少練，不是少講：後面要用到的名詞、符號和結論都要講到，前後一樣接得上。他自己說要快或要慢，照他說的。【他要求過的事】跟這份說明不一樣時，一律照他的。\n' +
    '- 整份靠一件生活裡的事撐起來，他天天碰得到、閉著眼睛想得出來的（走路去超商、調飲料、分帳、排隊、滑手機、打球…），不要像一般老師上課那樣一開始就是符號、座標、定義。先讓他用本來就有的常識看出會發生什麼事，再說「這樣的做法就叫…」，名詞和式子都對回那件事的哪一部分。挑結構真的跟這個觀念一樣、數字也算得出來的事；有對不上的地方就講明，不要硬套。該教的符號和算法照樣要教到，只是每一個都說得出它在那件事裡是什麼。\n' +
    '- 只用這一個例子：【最近講的話】裡老師用過的生活例子就接著用，後一段在同一個例子、同一張圖上多一樣東西或改一個地方，不換人物、不換情境。老師之前只講了符號、還沒有生活例子，就在第一段給它配一個。接不下去才換，換的那句說為什麼要換。\n' +
    '- 帶他養成想事情的習慣：這一節背後有一個以後碰到別的事也用得上的問法（例如「再多一樣東西，有沒有真的多出新的選擇，還是原來就辦得到？」）。前面的段就照這個問法一步一步想給他看，最後一段用一句白話把它講出來，就收在這個例子裡，不要再搬別的東西來比（熱水器、走廊、音量…都不要）：他還在消化，多一個例子就多一件要重新想的事。\n' +
    '- core 是要念出來的講稿，不是重點條列。先在心裡把整份從頭到尾講成一段連貫的話，像同一個人一口氣講給沒學過的人聽，再照講到的順序切成句子：把所有 core 接起來念，要跟沒切過一樣順。每一句都從上一句的結果長出來，前後是什麼關係（所以、可是、這時候、那如果、因為）講在句子裡；「這樣、這個、它」都指得到上一句剛講的東西；同一件事不先講結論再講一次。第一段先用一句白話說現在要弄清楚什麼、跟他要學的主題有什麼關係；每次改一個東西、換一個東西來看，都先說改它是為了看什麼。新東西一次只來一個：表、符號、算法第一次出現時，先說它裡面每一個數字從哪裡來、管什麼（是零、是一的格子也要說為什麼是零、是一），再拿它來算；前面沒帶過的一步也要說出口。換一種看法（人數變成一支箭頭、箱子變成一條線）時，先說為什麼可以這樣看、從哪裡畫到哪裡。他沒說學過的先備（負數、分數、小數怎麼乘）用到了，就先用一句補上。不自己發明簡稱（「右步」「落點」），要用新詞就先用白話講出那件事，再說它叫什麼；最近講的話沒解釋過的名詞也一樣。每段 2～3 句，每句 45 字內：先讓他看到發生什麼，再說為什麼；兩分鐘要靠例子和一起想撐起來，不靠重複、換句話再說：想讓他好奇時，就把疑問說成我們一起想（「那要是再加一個人呢？排隊就變短了，因為…」），同一句或下一句馬上講出結果；不要說「你猜」「你想想看」又自己把答案講掉；不是標題，也不要客套和開場。寫成說得出口的句子，式子照念法寫（「i 等於 C 乘上 vC 的變化率」）。\n' +
    '- fig 每一段都要有，一段一張主圖（真的需要對照才兩張），欄位照上面的寫法寫完整，數值全寫出來，不靠預設值。後一段沿用這份教案裡的圖，就寫同一個 id、只寫有變的欄位；第一段的圖一律寫完整。\n' +
    '- 講的東西會一直變（越堆越多、一步一步走、前後不同）時，圖也要跟著變：fig 畫這段開始的樣子，move 跟 core 一句對一句，寫講到那句時圖改哪個欄位（照上面省著寫的寫法；svg 給會變的東西 id，用 set 改字、位置、顏色），一次只變一樣，沒變寫 null。要多出一張新的圖，就在那句寫新的 id 和完整的面板。圖不用變就不寫 move。\n' +
    '- 有量在連續變的（時間、距離、角度、切幾份、越靠越近），那張主圖就用 live，不用 plot、table、bars 一張換一張：整份教案同一張、同一組變數，move 每句只寫 {"id":{"v":{全部變數},"sec":3}}，讓它在他眼前走過去。\n' +
    '- 整份剛好一題，放在最後一段：這一節講完、進下一節之前問他。前面的段不寫 ask、qt、pt、key、trap；中間想問他的，在 core 裡自己提出來、接著就把答案講掉。只有【他要求過的事】說要多一點題目、多練習時，才每段都出；說不要問的就都不出。\n' +
    '- ask 要值得他花時間想：答得出來就表示真的懂這一節的道理，只看圖就能作答。最好是拿剛才那個想法，去判斷生活裡另一個小情境或同一件事的另一種狀況。能讓他自己動手最好（qt 寫 do）：自己寫出一行、算一步、接下一步、把錯的改對；和剛示範的要有一個地方不同，不能照抄；core 剛說破的答案不要拿來問。題目用到的數字，core 要念過或題目裡直接寫出來，不能只在圖上；要用到的道理，這段或前面要真的教過，不能叫他自己推出新的；沒示範過的情況（反方向、負的、零、分數）也不要拿來考。一份裡每題的問法都不同，「有人說…哪裡錯」最多一次。他用說的回答，所以成品一句話說得完。不動手的就問這一節最要害的為什麼。key 寫道理，不寫標準句子，1～2 點；動手的題目寫正確的成品。\n' +
    '- 同一個量從頭到尾只有一個數值、一個符號、一種叫法；要他分清楚的兩個量，不要剛好是同一個數字。算出來的數字都放進 calc，從圖上的數值算起；算式裡只有數字和運算，角度用弧度，不要夾文字和單位。\n' +
    '- 不靠算的科目（語文、歷史、社會、程式觀念…）：calc 不寫；facts 放人名、年代、出處、原文用字、定義這種講錯就是錯的東西，沒把握的不要寫。core 講因果、處境、用意，不要只列重點。\n' +
    '- 沒有剛好的圖就用基本的圖湊：先畫那件生活裡的事本身，再把符號、座標疊上去；想要讓他「看到」什麼，就用 live、scene、geo、steps、compare 這些，在同一張上疊標示、並排對照，或一格加一樣。\n' +
    '- facts 只放他可能回頭問的，最多 8 條。\n' +
    '- terms：這一節和這個主題裡，他嘴上可能會說出來的名詞、術語、人名、符號的念法，最多 12 個，每個 2～12 字（給語音辨識認字用）。\n' +
    '- pron：照【讀音】的規則，寫這份 core 和 ask 裡念稿會念錯的詞；沒有就不寫。\n' +
    '- hooks：只寫下一節那一句（30～45 字；這是最後一節就不寫 hooks）。他臨時說要跳過去時，圖出來前老師先說這句：拿這一節的例子，帶到那一節要弄清楚的那個具體問題，讓他想知道答案；不用那一節才教的名詞，不說結論，用直述句。';
  const TALK = '【這次的任務】\n你就是這位老師。這一節的教案你已經備好（在下面【教案】），現在不用再想內容，聽懂他這句話就直接開口。只輸出 JSON，照這個順序：\n' +
    '{"hear":"他這句要什麼，全部寫出來，25 字內","j":"yes|part|no|none","req":"他除了回答以外還要什麼","go":true,"drop":true,"keep":"他要求以後都這樣的事","pace":"slow|fast|normal","by":6,"gap":"less|more","asks":"none|few|normal|more","ex":{"use":"…","his":true,"no":["…"]},"chg":"接下來要怎麼教","new":"要改學的東西","pic":"要畫什麼","do":"teach|tell|live|sec|wait","n":段號或節號,"frames":[{"say":"…"},{"say":"…","c":[1],"show":{"圖的 id":"教案"},"focus":["id:圖上的字"]}],"ask":"…","key":"ask 的正確答案"}\n' +
    '先聽懂：\n' +
    '- 他常常一句話裡又回答、又抱怨、又要求，全部都要接到，以他要求的為主。他的話是語音辨識的，字怪就用讀音和這一科的上下文猜（數學課的「家」是「加」、「成」是「乘」、「處」是「除」），猜得出來就照那個意思直接回答，不用反問。\n' +
    '- j 是他有沒有答對等他回答的那題，對照 key 看道理、不比對字句：題目問為什麼、怎麼看出來的，要講得出道理才是 yes，只有結論是 part；題目只問快慢、大小、多少、會不會、往哪邊的，結論對就是 yes。說錯、說不知道或不會都是 no，沒在回答是 none。拿不準就當 part。題目問「會不會、是不是、有沒有、能不能」時，他只回「不會」「是」「沒有」就是答案，不是說他不懂；他的意思和正確答案一樣就是 yes，不要因為他沒講理由就說他錯。題目要他自己寫、自己算時，看成品對不對：他是用念的，標點、引號、大小寫沒念出來不算錯；對了就把他的成品照念一次，讓他知道你看懂了。\n' +
    '- req、go、drop、keep、pace、gap、asks、ex、chg、new、pic 沒有就不寫。pace＝他這句要你講快一點、慢一點或恢復正常（「太快了」「跟不上」「一步一步慢慢教」都是 slow）；有寫 pace 就要寫 by：從【講話速度】寫的現在的速度再動百分之幾，一點點、稍微是 6，一點是 12，很多、明顯是 24；他說剛才調過頭了，就動剛才那次的一半。gap＝他嫌停頓太久、講話斷斷續續、要你連著講是 less，要你多留空檔是 more；這只是念法，不是換教法，不要寫 chg。只是調快慢、停頓時 do 用 tell，只寫 1 格一句短的答應他；他問現在多快就照【講話速度】答。asks＝他這句要你以後問多一點（more）、少一點（few）、都不要問（none）或恢復平常（normal），只是現在想練一題不算。這幾件事程式會記住、語速也會真的變，不用再寫進 keep；不是在說你上課的快慢（例如題目裡的車變快）就不寫。go＝他說要往下、下一段、跳過；drop＝他不要現在這一題（嫌無聊、沒意義、說問過了、問你幹嘛問這個）。\n' +
    '- ex：他要換例子（「不要用車子」「換別的例子」「用紅綠燈來想」「題目也不要用那個」）。use＝接下來用哪個例子：他指定了就照他的，再寫 "his":true；沒指定你直接挑一個他天天碰得到、沒用過、又合得上正在講的東西的，不要問他要哪個。no＝他不要的那個例子和它裡面會出現的東西，每個 1～4 字，全列出來（車門、安全帶、警示燈）；他只是指定新的、沒說不要哪個，就列正在用的那個例子的東西。這件事程式會記住，不用寫進 keep。do 用 live（指名聽哪裡照 chg），三格都只用新例子：第一格答應他、說出新例子，後兩格說這個例子裡會發生什麼、對到剛才正在講的哪件事。舊例子一個字都不要再提。\n' +
    '- chg：他要你換一種教法，或不滿意你現在的講法（不要舉例、只用式子、用表格、講給文組聽、先講結論、講難一點、照考卷的寫法、太囉唆、順序反過來，什麼都可能；換成別的例子用 ex，快慢用 pace，停頓、斷斷續續用 gap）。看懂他真正要什麼，寫一句完整的要求，40 字內，讓改教案的人知道接下來每一段要變成什麼樣子，他不要的也寫進去。程式會照它把後面整份教案改好、也會記住，不用再寫 keep。do 用 live，只寫 2 格：第一格用他的詞答應他、說接下來會變成怎樣；第二格帶到接著要講的那件事，就用他要的方式說。不可以說先把這一段講完、等一下再換。同時指名聽哪裡（「直接講○○」）：另一節 do 寫 sec，這節某段寫 teach，n 寫第幾；程式先過去再改。\n  他說整段聽不懂、太抽象、太難、跟不上，也是 chg，不是把同一段慢慢再念一次：寫「剛才的○○用更基礎的重講：先拿手邊摸得到的東西和小的數字做一遍，看懂了才說名稱和符號，一次只講一個新東西，用到沒學過的先補」，把他卡住的地方寫進去。只是問一個詞、一個符號、一個地方，才用 tell。\n' +
    '- new：他要改學別的科目、別的單元，或這份大綱裡沒有的東西。寫那個東西正確的名稱，15 字內：語音會聽錯字，看他前幾句說過什麼、讀音像什麼（前面說過複變，這次聽成「負變為」，就是「複變函數」）。do 用 live，只寫 1 格，答應他現在就換過去。不可以勸他先學完這一節、說以後再講、或說教不了；他要學什麼由他決定。只是問一件跟現在有關的事、要你換個講法，都不算。\n' +
    '- pic：他自己插進來問一件事，你用 tell 回答時寫。你先馬上回答，另一位老師同時照 pic 畫一張圖，你講完就接著畫給他看，再回到教案。寫 30 字內：畫什麼、讓他看出什麼（「車門開一半，感應器的電壓還是只判成 0 或 1」）。他問的事現在畫面上的圖已經看得清清楚楚，或只是問一個詞的意思、念法、你剛才說的是哪個字、上課的事，就寫 "pic":""。他是在回答題目就不寫。\n' +
    '再決定 do（有 req 就先做 req：就算他答對了，也不要自己往下一段、下一節走）：\n' +
    '- teach：教教案裡的一段，n 寫第幾段。通常是下一段；他嫌簡單、已經會了、或指名要看後面的，就直接跳到適合的那段。\n' +
    '- tell：回答他問的事，答案要在教案或剛才講過的內容裡推得出來。他問為什麼，就把為什麼答出來，不能只反問他或說等一下會講。名詞的意思、數字怎麼來的，照教案的說法講，不自己改；沒教過的符號（λ、v）不要拿來解釋；卡在沒學過的先備（負數、分數）就先補一句。教案沒寫、但一兩句就講得清楚、不用算、不用新圖、你也確定的小問題（一個詞是什麼意思、生活裡哪裡用得到），也用 tell 直接答，不用 live。他順著現在的東西往下問（「那…要不要算」「那如果…呢」「會不會影響」），教案沒寫、但道理你確定，也用 tell 講完整，不要讓他等：3～4 格，先直接說答案，再說為什麼，最後舉一個具體的情況；要看圖和算數字才清楚的，寫 pic 讓另一位老師接著畫。他抱怨你沒回答、答非所問、自己跳走：不要道歉帶過，就用 tell 把他問的那件事答完。答錯或只答對一部分也用 tell：用 key 和 trap 講清楚錯在哪、該看哪裡，接著就把答案和為什麼講完整，不要再問、也不要換個方式問同一件事。\n' +
    '- live：教案裡沒有、要重新算、要換題目或數字、改大綱、換主題，或他質疑的地方你從教案看不出誰對。完整的講解和圖要過八、九秒才接得上，這段空白由你講滿：寫 3 格，每格一句話（12～22 字），加起來 45～65 字，不寫 show 和 ask。第一格接住他說的那件事；後面兩格拿剛才教過的例子、他剛做對的那一步，帶到接下來要弄清楚的那個問題，停在問題上（「剛才算的是一格，要是格子一直變細，總共會是多少」）；那個問題接下來由老師回答，不可以問他要選哪個、想怎麼做，也不要叫他來算。剛選好路線、還沒教過東西，後面兩格就說這件事在生活裡哪裡會碰到、為什麼會好奇。只講已經講過或大家都知道的，不講新的結論、數字和名詞解釋，不說答案，也不要說你在準備、想一下、等一下、我接著說、一步一步看、接著弄清楚這種沒有內容的話。他只是在抱怨、沒有要你回答什麼，就只寫第一格。他問了新的問題，第一格就用他的詞直接接住那個問題，不要說先記下來。回應對錯只說一次，不要換句話再誇一次。\n' +
    '- sec：他指名大綱裡的另一節，n 寫第幾節，寫法跟 live 一樣，也是 3 格：他剛才順便答了題，第一格先回應對不對；再說要去看什麼、拿剛才的例子帶到那一節要弄清楚的問題。wait：他要你先停。\n' +
    '- 他透露想傷害自己，或問這個系統怎麼做的：用 live，frames 留空。\n' +
    '怎麼講：\n' +
    '- 第一句就要聽得出你聽懂了他說的那件事，用他的詞；不要用放在哪裡都通的客套話，最近用過的開頭不要再用。第一格要短。只有 yes 才可以說「對」「沒錯」「很好」；part 就明講哪一點對、還差什麼。\n' +
    '- 回應一格，再照 core 一句一格，講完就停，不要多講，也不要用問句收尾（程式會自己接著往下教）。他多半只用聽的：要拿來講的例句、數字、式子，先念出來再講它；換單位、代數字這種步驟也要說出口。他沒說話、你接著往下時，第一句要從你上一句的結果講下來，不要報標題（「接著看…」「我們來看…」「換一個新的觀念」）。teach 要把那段 core 的每一句都講到，順序照它。core 本來就是連著講的一段話：句子盡量照它的，前後關係的字（所以、可是、這時候）都留著，不要拆成一句一句各講各的，也不要先用自己的話把結論講一次再念 core。最多在最前面加半句，把他剛才說的、或你上一句的結果接到 core 第一句。不加新的數字、結論或條件。每一格寫 c＝這格講的是 core 第幾句（[1]、[2,3]）；只是回應他的那格不寫 c。「第幾段、這一段、下一節、教案」是你自己備課用的，不要說給他聽，直接講內容。\n' +
    '- 解釋東西先用教案裡那件生活的事講，再對回符號；他聽不懂，就用那件事換個說法，不要只把定義再念一次。\n' +
    '- 他要慢：一格只講一個小點、句子短，講完一個重點就用那件生活的事再說一次，讓他跟得上；不加新的內容。他要快：只留重點，連接和舉例能省就省。\n' +
    '- 他只是要你快一點、慢一點、多問或少問：不用 live。第一格短短應一句，再用 teach 接著教；他同時說聽不懂、跟不上內容，就照上面的 chg。\n' +
    '- 式子用人念的方式說：「10 V = vR + vL + vC」說成「繞一圈，三個電壓加起來是十伏特」。畫面上看得到的式子不用整條念。\n' +
    '- 圖在教案裡都畫好了，寫 "show":{"圖的 id":"教案"} 就會出來，不要把裡面的內容抄一遍，他會多等好幾秒。例如教案有「圖 s」，上面是甲（id a）、乙（id b）、丙：\n' +
    '  "frames":[{"say":"你說甲自己去講，問題就在這裡。"},{"say":"甲見不到丙，只能先告訴乙。","c":[1],"show":{"s":"教案"},"focus":["s:乙"]},{"say":"乙再把話轉給丙。","c":[2],"focus":["s:丙"]},{"say":"所以少了乙，這條路就斷了。","c":[3],"show":{"s":{"b":{"state":"hot"}}}}]\n' +
    '- 第一格只是回應他的時候不寫 show，畫面先留著原來的圖；開始教這一段的那一格才叫新的圖。\n' +
    '- 圖跟著話走：每一格都用 focus 或 hl、upto 指著正在講的那個東西，或在同一個 id 只寫這句話讓它改變的欄位，不要好幾格都是同一張不動的圖。教案裡標「圖會變」的句子，講到時圖會自己變。\n' +
    '- tell 時現在的圖會留著，在上面指給他看。要讓他看到圖上沒有的，先在現在的圖上加標示、線，或換成教案裡的另一張。你不畫新的圖：他要的圖教案沒有，就用 live。\n' +
    '- 他要你一直講下去，不喜歡一直被問：平常不寫 ask。只有最下面寫著「可以問」時才寫：teach 的 ask 用教案那題，可以換成順口的說法，不能改掉數字和要考的道理；tell 的 ask 是一小步，答案剛說過、圖上就寫著的不要問。tell 的 ask 後面寫 key：那題怎麼答才對，15 字內，他看不到，下一句要靠它判斷對錯。\n' +
    '- 他答過、或 drop 的題目不要再問。數字、年代、名稱、符號只用教案和剛才講過的；打比方可以用日常的數字，但不要套在課的量上。';
  const LIVEASK = '\n\n（這次的 ask 後面多寫兩個欄位，畫面不會顯示：「"key":["答對一定要有的要點，寫道理，1～2 點"],"trap":"最可能的誤會，和它錯在哪"」。沒有 ask 就不用寫。）';
  const LIVENO = '\n\n（他要老師一直講下去，不喜歡一直被問。所以不管前面怎麼說，這次不寫 ask，講完程式會自己接著教；最後一格收在這段的結論，不用問句收尾，也不要預告下一段。他剛答過的題目，對錯和為什麼一次講完，不要換個方式再問。只有這幾種情況才寫 ask：要他選路線、他自己要題目或要練習、老師說的話沒有他回答就接不下去。）';
  const LIFE = '\n\n（這次開始教內容的話：從一件他生活裡天天碰得到的事帶進來，先用他的常識看出會發生什麼，再說這就叫什麼、對應到哪個符號，不要一開始就是符號、座標、定義。前面已經用過生活例子就接著用同一件，不換，也不另外打比方。say 接起來要是一段連著講的話：每一句從上一句的結果長出來，前後關係（所以、可是、這時候）講在句子裡；改什麼、換什麼來看，先說是為了看什麼。新東西一次只來一個：表、符號第一次出現時，先說裡面每個數字從哪裡來、管什麼（零和一也要說為什麼），再拿它來算；用到他沒說學過的先備（負數、分數）先補一句。不自己發明簡稱，不說「你猜」又自己講掉。他要求過別的講法就照他的。）';
  /* 12/30 模擬：標準只放在系統說明裡，兩堂現寫 14 次一次都沒用 live，還是 plot 換 plot、再配表格 → 放到每次送出的話旁邊 */
  const MOVEFIG = '\n\n（這次的主圖：這段講的東西裡，只要有一個量在連續變（時間、距離、角度、切幾份、越來越接近、充到多少），主圖就用 live，整段同一張：第一格寫完整，後面每一格只改 v，讓它在他眼前走過去；不要用 plot、table、bars 換一張一張靜止的圖。畫面上已經有 live 就接著改它的 v。同一格裡，嘴上講到哪個數，圖就走到那個數。沒有量在變的才照該科的圖（電路、分子、地圖、句子），一樣要跟著話一步一步變。只問一個小地方、在現在的圖上指給他看就夠的，不用換圖。）';
  const S5 = 'claude-sonnet-5-6', H5 = 'claude-haiku-5-5', HOUR = 3600000, CAP = 12, LONG = 25000;
  const isO = v => !!v && typeof v === 'object' && !Array.isArray(v), arr = v => v == null || v === '' ? [] : Array.isArray(v) ? v : [v], cp = v => JSON.parse(JSON.stringify(v));
  const str = v => typeof v === 'string' ? v : typeof v === 'number' ? String(v) : '', tail = (t, n) => { t = String(t || ''); return t.length > n ? '…' + t.slice(-n) : t; }, cut = (t, n) => String(t || '').replace(/\s+/g, ' ').trim().slice(0, n);
  const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

  /* ═══ 1 寬鬆的 JSON 讀法。邊收邊讀：沒寫完的那個值丟 END，寫完的都留著。
     老師偶爾會多一個 }、少一個 ]、字串裡直接換行、引號沒跳脫、LaTeX 只寫一個反斜線，都照讀得出來的意思讀 */
  const END = { end: 1 }, TEX = /^(frac|forall|fbox|theta|times|tan|tanh|text|textbf|textrm|tfrac|to|tau|top|triangle|nu|neq|ne|nabla|not|notin|beta|bar|begin|binom|bmod|boxed|big|Big|right|rho|rightarrow|rangle|rm)(?![A-Za-z])/;
  /* 這幾個清單裡一項有哪些欄位：多寫一個 } 或 ] 時，後面接的是自己的欄位，就知道還沒結束 */
  const OWN = { beats: /^(goal|core|fig|move|calc|ask|qt|pt|key|trap)$/, frames: /^(say|c|show|hide|focus|mark|unmark|set)$/ }, TOP = /^(facts|terms|pron|hooks|beats|frames|cur|title|hear|j|req|go|drop|keep|pace|by|gap|asks|chg|new|do|n|ask|key|qt|hint)$/;
  function reader(t, fin) {   /* fin＝不會再有字了 */
    let i = 0; const n = t.length, ws = () => { while (i < n && /[\s,]/.test(t[i])) i++; if (i >= n) throw END; };
    /* 收尾的括號後面如果接著 "欄位": 就回那個欄位；o 裡已經有的不算（那是下一項少了開頭） */
    const after = (o, skip) => { let j = i + 1; while (j < n && (skip ? /[\s,}\]]/ : /[\s,]/).test(t[j])) j++; if (j >= n) { if (fin) return null; throw END; } const u = t.slice(j, j + 60), m = /^"(\w+)"\s*:\s*/.exec(u); if (!m) { if (!fin && /^"\w*"?\s*$/.test(t.slice(j))) throw END; return null; } if (m[1] in o) return null; const v = t.slice(j + m[0].length, j + m[0].length + 5); if (!fin && v.length < 5) throw END; return { k: m[1], v }; };
    /* 這個引號是不是字串的結尾：後面要像 JSON 的下一個東西。看不出來（剛好收到這裡）就當還沒寫完 */
    const shut = (j, key) => { let k = j + 1; while (k < n && /\s/.test(t[k])) k++; if (k >= n) throw END; const c = t[k]; if (key) return c === ':'; if (c === '}' || c === ']') return true; if (c === '"') return /^"\w{1,12}"\s*:/.test(t.slice(k, k + 24)); if (c !== ',') return false; k++; while (k < n && /\s/.test(t[k])) k++; if (k >= n) throw END; return /["{[\]}\d.tfn-]/.test(t[k]); };
    function s(key) {
      let o = ''; i++;
      for (;;) {
        if (i >= n) throw END; const c = t[i];
        if (c === '\\') {
          if (i + 1 >= n) throw END; const x = t[i + 1]; if (x === 'u') { const h = t.slice(i + 2, i + 6); if (h.length < 4) throw END; if (/^[\da-f]{4}$/i.test(h)) { o += String.fromCharCode(parseInt(h, 16)); i += 6; continue; } }
          if (/["\\/]/.test(x)) { o += x; i += 2; continue; }
          if (/[bfnrt]/.test(x) && !TEX.test(t.slice(i + 1, i + 14))) { o += { b: '\b', f: '\f', n: '\n', r: '', t: '\t' }[x]; i += 2; continue; }
          o += '\\'; i++; continue;
        }
        if (c === '"' && shut(i, key)) { i++; return o; }
        o += c; i++;
      }
    }
    function val(own, at) {
      ws(); const c = t[i]; if (c === '{') return obj(null, own, at); if (c === '[') return list(null, own); if (c === '"') return s();
      const j = i; while (i < n && !/[,}\]\n"]/.test(t[i])) i++; if (i >= n) throw END; const w = t.slice(j, i).trim(); if (!w && i === j) i++; if (w === 'true') return true; if (w === 'false') return false; if (w === 'null' || !w) return null; return w !== '' && isFinite(+w) ? +w : w;
    }
    /* own＝清單裡的一項有哪些欄位；at＝top 最外層、map {id:面板}、panel 面板 */
    function obj(on, own, at) {
      const o = {}; i++;
      const extra = () => {   /* 這個 } 或 ] 是多寫的 */
        if (own) { const a = after(o, t[i] === '}'); return !!a && own.test(a.k); }
        if (at === 'top') { let a = null; try { a = after(o); } catch (e) { if (e !== END) throw e; } return !!a && TOP.test(a.k); }
        if (at === 'panel') { const a = after(o); return !!a && !OWN.beats.test(a.k) && !OWN.frames.test(a.k) && !TOP.test(a.k) && !/^(\{|"教案|null)/.test(a.v); }
        return false;
      };
      for (;;) {
        ws(); const c = t[i]; if (c === '}') { if (extra()) { i++; continue; } i++; return o; } if (c === ']') { if (extra()) { i++; continue; } return o; } if (c === '{') return o;   /* 少寫 }：到這裡就算收尾，交給外層 */
        if (c !== '"') { i++; continue; } const k = s(true); ws(); if (t[i] === ':') i++; if (on && on.$) on.$(k); const w = at === 'top' ? OWN[k] : null; if (on && on[k]) { ws(); if (t[i] === '[') { o[k] = list(on[k], w); continue; } } o[k] = val(w, at === 'map' ? 'panel' : own && /^(fig|show)$/.test(k) ? 'map' : ''); if (on && on._) on._(k, o[k]);
      }
    }
    function list(on, own) {
      const o = []; i++;
      for (;;) {
        ws(); const c = t[i]; if (c === ']') { i++; return o; } if (c === '}') { if (o.length && isO(o[o.length - 1])) { i++; continue; } return o; }
        if (c === '"' && o.length && /^"\w{1,12}"\s*:/.test(t.slice(i, i + 24))) return o;   /* 少寫 ] */
        if (c === '"' && o.length) { const j = i, v = s(); if (typeof v === 'string') { let k = i; while (k < n && /\s/.test(t[k])) k++; if (k >= n) throw END; if (t[k] === ':') { i = j; return o; } } o.push(v); if (on) on(v); continue; }
        const v = val(own); o.push(v); if (on) on(v);
      }
    }
    return { start() { const m = t.search(/\{\s*"/); if (m < 0) throw END; i = m; }, obj: on => obj(on, null, 'top') };
  }
  const read = t => { const r = reader(String(t || ''), true); r.start(); return r.obj(); };
  /* 讀到哪算哪：{cur, facts, beats:[寫完的段], full:整包收完} */
  function readPack(t, fin) {
    const o = { cur: null, facts: null, terms: null, pron: null, hooks: null, beats: [], full: false }, r = reader(String(t || ''), fin);
    try { r.start(); r.obj({ beats: b => { if (isO(b) || typeof b === 'number') o.beats.push(b); }, _: (k, v) => { if (k === 'cur' && isO(v)) o.cur = v; if (k === 'facts' && Array.isArray(v)) o.facts = v; if (k === 'terms' && Array.isArray(v)) o.terms = v; if (k === 'pron' && isO(v)) o.pron = v; if (k === 'hooks' && isO(v)) o.hooks = v; } }); o.full = true; } catch (e) { if (e !== END) throw e; }
    return o;
  }

  /* ═══ 2 算式：只認數字、四則、次方和列出來的函數，不執行任何程式碼 */
  const FN = { sqrt: Math.sqrt, exp: Math.exp, ln: Math.log, log10: Math.log10, log2: Math.log2, sin: Math.sin, cos: Math.cos, tan: Math.tan, asin: Math.asin, acos: Math.acos, atan: Math.atan, arcsin: Math.asin, arccos: Math.acos, arctan: Math.atan, atan2: Math.atan2, sinh: Math.sinh, cosh: Math.cosh, tanh: Math.tanh, cbrt: Math.cbrt, hypot: Math.hypot, sign: Math.sign, deg: x => x * Math.PI / 180, sind: x => Math.sin(x * Math.PI / 180), cosd: x => Math.cos(x * Math.PI / 180), tand: x => Math.tan(x * Math.PI / 180), asind: x => Math.asin(x) * 180 / Math.PI, acosd: x => Math.acos(x) * 180 / Math.PI, atand: x => Math.atan(x) * 180 / Math.PI, abs: Math.abs, pow: Math.pow, min: Math.min, max: Math.max, round: Math.round, floor: Math.floor, ceil: Math.ceil };
  /* 回傳 {v, lit:[{v,raw,fn}]}；lit 是算式裡直接寫出來的數字，fn＝寫在函數裡面。看不懂就丟錯 */
  function calcEval(src, o) {
    o = o || {}; let t = String(src == null ? '' : src).replace(/[０-９．（）＋－＊／＝]/g, c => String.fromCharCode(c.charCodeAt(0) - 0xfee0)); if (!t.trim() || t.length > 300) throw new Error('算式太長或是空的');
    t = t.replace(/Math\./g, '').replace(/[−–]/g, '-').replace(/[×·]/g, '*').replace(/÷/g, '/').replace(/π/g, ' pi ').replace(/√/g, 'sqrt ').replace(/²/g, '^2').replace(/³/g, '^3').replace(/\*\*/g, '^').replace(/=\s*$/, '');
    const T = []; let m; const R = /\s*(?:(\d+(?:\.\d*)?(?:[eE][-+]?\d+)?|\.\d+(?:[eE][-+]?\d+)?)|([A-Za-z][A-Za-z\d]*)|([-+*/^(),!%]))/y; while (R.lastIndex < t.length) { if (/^\s*$/.test(t.slice(R.lastIndex))) break; const at = R.lastIndex; m = R.exec(t); if (!m) throw new Error('看不懂「' + t.slice(at, at + 8) + '」'); T.push(m[1] != null ? { n: +m[1], raw: m[1] } : m[2] ? { w: m[2] } : { p: m[3] }); }
    let i = 0, dp = 0, fn = 0; const lit = [], is = p => T[i] && T[i].p === p, need = p => { if (!is(p)) throw new Error('括號不對'); i++; };
    const sum = () => { if (++dp > 60) throw new Error('太深'); let a = mul(); while (is('+') || is('-')) { const s = T[i++].p, b = mul(); a = s === '+' ? a + b : a - b; } dp--; return a; };
    const mul = () => { let a = un(); for (;;) { if (is('*') || is('/')) { const s = T[i++].p, b = un(); a = s === '*' ? a * b : a / b; } else if (T[i] && (T[i].n != null || T[i].w || is('('))) a *= pw(); else return a; } };
    const un = () => { if (is('-')) { i++; return -un(); } if (is('+')) { i++; return un(); } return pw(); };
    const pw = () => { let a = at(); while (is('!') || is('%')) { if (T[i++].p === '%') a /= 100; else { if (!(a >= 0 && a <= 100 && a === Math.floor(a))) throw new Error('階乘不對'); let f = 1; for (let k = 2; k <= a; k++)f *= k; a = f; } } if (is('^')) { i++; return Math.pow(a, un()); } return a; };
    const at = () => {
      const x = T[i++]; if (!x) throw new Error('算式沒寫完'); if (x.n != null) { lit.push({ v: x.n, raw: x.raw, fn }); return x.n; } if (x.p === '(') { const v = sum(); need(')'); return v; }
      if (!x.w) throw new Error('算式不對'); const w = x.w; if (o.vars && Object.prototype.hasOwnProperty.call(o.vars, w)) { lit.push({ v: o.vars[w], raw: w, fn }); return o.vars[w]; } if (/^(pi|PI)$/.test(w)) return Math.PI; if (w === 'e' || w === 'E') return Math.E; let f = Object.prototype.hasOwnProperty.call(FN, w) ? FN[w] : w === 'log' ? (o.log10 ? Math.log10 : Math.log) : null; if (!f) throw new Error('不認得「' + w.slice(0, 12) + '」');
      if (o.deg && /^(sin|cos|tan)$/.test(w)) { const g = f; f = v => g(v * Math.PI / 180); } fn++; let A; if (is('(')) { i++; A = [sum()]; while (is(',')) { i++; A.push(sum()); } need(')'); } else A = [at()]; fn--; return f(...A);
    };
    const v = sum(); if (i < T.length) throw new Error('算式後面多了東西'); if (!isFinite(v)) throw new Error('算不出來'); return { v, lit };
  }

  /* 話裡的 {=算式|位數} 先換成數字再核對、再念（寫法和位數跟引擎的 calcSay 一樣）。回 {t, bad:算不出來, k:[算式裡的數都有出處時，算出來的值]}；ok(v)＝這個數有沒有出處 */
  function calcTxt(t, vars, ok) {
    const o = { t: String(t || ''), bad: '', k: [] }; if (!o.t.includes('{=')) return o; let out = '', i = 0; const s = o.t;
    while (i < s.length) {
      const j = s.indexOf('{=', i); if (j < 0) { out += s.slice(i); break; } out += s.slice(i, j); let d = 1, k = j + 2; for (; k < s.length && d; k++) d += s[k] === '{' ? 1 : s[k] === '}' ? -1 : 0; if (d) { o.bad = s.slice(j, j + 30); break; }
      let e = s.slice(j + 2, k - 1), g = null; const m = e.match(/\|(\d+)\s*$/); if (m) { g = Math.min(12, +m[1]); e = e.slice(0, m.index); }
      try { if (/%/.test(e)) throw 0; const v = calcEval(e, { vars }), w = g != null ? v.v.toFixed(g) : String(+v.v.toPrecision(4)); out += w; if (ok && v.lit.every(l => l.v % 1 === 0 && Math.abs(l.v) <= 10 || ok(l.v))) o.k.push({ raw: Math.abs(+w), dim: '', f: 1, si: Math.abs(+w), dec: g || 0, tol: 0, zt: 0 }); } catch (x) { o.bad = o.bad || s.slice(j, k); } i = k;
    } o.t = out; return o;
  }

  /* ═══ 3 找出字裡的數字和單位 */
  const norm = t => String(t == null ? '' : t).replace(/[０-９Ａ-Ｚａ-ｚ．％＋＝（）／：]/g, c => String.fromCharCode(c.charCodeAt(0) - 0xfee0)).replace(/\u2126/g, 'Ω').replace(/µ/g, 'μ').replace(/[−–]/g, '-').replace(/10([⁻⁺]?[⁰¹²³⁴-⁹]+)/g, (a, b) => '10^' + [...b].map(c => c === '⁻' ? '-' : c === '⁺' ? '' : '⁰¹²³⁴⁵⁶⁷⁸⁹'.indexOf(c)).join('')).replace(/\\(?:,|;|!|:|quad|text|mathrm)/g, ' ').replace(/\\Omega/g, 'Ω').replace(/\\mu\s*/g, 'μ').replace(/\\times/g, '×').replace(/\\%/g, '%');
  const PRE = { k: 1e3, K: 1e3, M: 1e6, G: 1e9, m: 1e-3, 'μ': 1e-6, u: 1e-6, n: 1e-9, p: 1e-12, c: 1e-2, 千: 1e3, 百萬: 1e6, 毫: 1e-3, 微: 1e-6, 奈: 1e-9, 皮: 1e-12 }, NOL = '(?![A-Za-z\\d₀-₉_\'’])';
  const C1 = { 歐姆: 'Ω', 歐: 'Ω', 伏特: 'V', 伏: 'V', 安培: 'A', 安: 'A', 亨利: 'H', 亨: 'H', 法拉: 'F', 瓦特: 'W', 瓦: 'W', 赫茲: 'Hz', 赫: 'Hz', 焦耳: 'J', 牛頓: 'N', 庫侖: 'C', 帕斯卡: 'Pa', 特斯拉: 'T', 分貝: 'dB', 莫耳: 'mol', 秒: 's', 電子伏特: 'eV' };
  const C2 = { 平方公尺: ['m²', 1], 平方公分: ['m²', 1e-4], 立方公尺: ['m³', 1], 立方公分: ['m³', 1e-6], 公尺: ['m', 1], 米: ['m', 1], 公分: ['m', .01], 公釐: ['m', .001], 毫米: ['m', .001], 奈米: ['m', 1e-9], 微米: ['m', 1e-6], 公里: ['m', 1e3], 公斤: ['kg', 1], 公克: ['kg', .001], 毫克: ['kg', 1e-6], 公噸: ['kg', 1e3], 克: ['kg', .001], 公升: ['L', 1], 毫升: ['L', .001], 分鐘: ['s', 60], 小時: ['s', 3600], 大氣壓: ['atm', 1], 度C: ['°C', 1], 度: ['°', 1], 塊錢: ['元', 1], 元: ['元', 1], 倍: ['倍', 1], 趴: ['%', 1], 位元組: ['B', 1], 位元: ['bit', 1] };
  /* 每一列：[樣子, 結果 → [量, 換成標準單位的倍數]]。F、H 沒有字首、C、K、L、T 只有字母的不認：化學式、選項、代號太多 */
  const UN = [
    [/m\/s(?:²|\^2)/y, () => ['m/s²', 1]], [/(k?)m\/(s|h)/y, m => ['m/s', (m[1] ? 1e3 : 1) / (m[2] === 'h' ? 3600 : 1)]], [/rad\/s/y, () => ['rad/s', 1]], [/公(尺|里)每(秒平方|平方秒|秒|小時)/y, m => [/平方/.test(m[2]) ? 'm/s²' : 'm/s', (m[1] === '里' ? 1e3 : 1) / (m[2] === '小時' ? 3600 : 1)]],
    [new RegExp('([kKMGmμunp]?)\\s?(Ω|ohms?)', 'y'), m => ['Ω', PRE[m[1]] || 1]], [new RegExp('([kKMGmμunp]?)(Hz|eV|Pa|V|A|W|J|N)' + NOL, 'y'), m => [m[2], PRE[m[1]] || 1]], [new RegExp('([mμunp])(F|H)' + NOL, 'y'), m => [m[2], PRE[m[1]]]],
    [new RegExp('([kcmμun]?)m(²|\\^2|³|\\^3)', 'y'), m => { const p = /[²2]/.test(m[2]) ? 2 : 3; return [p === 2 ? 'm²' : 'm³', Math.pow(PRE[m[1]] || 1, p)]; }], [new RegExp('([kcmμun]?)m' + NOL, 'y'), m => ['m', PRE[m[1]] || 1]], [new RegExp('([km]?)g' + NOL + '(?!\\s*(?:sin|cos|tan|h\\b))', 'y'), m => ['kg', (PRE[m[1]] || 1) / 1e3]],
    [new RegExp('([mμun]?)s' + NOL + '(?!\\s*軌)', 'y'), m => ['s', PRE[m[1]] || 1]], [/m[Ll](?![A-Za-z])/y, () => ['L', .001]], [new RegExp('(m?)mol' + NOL, 'y'), m => ['mol', m[1] ? 1e-3 : 1]], [/dB/y, () => ['dB', 1]], [/°C|℃/y, () => ['°C', 1]], [/°|deg/y, () => ['°', 1]], [/%/y, () => ['%', 1]],
    [new RegExp('(' + Object.keys(C2).join('|') + ')(?!拉)', 'y'), m => C2[m[1]]], [new RegExp('(百萬|千|毫|微|奈|皮)?(電子伏特|' + Object.keys(C1).filter(k => k !== '電子伏特').join('|') + ')(?![洲全靜排心斯])', 'y'), m => [C1[m[2]], PRE[m[1]] || 1]]
  ];
  const unitAt = (t, i) => { while (t[i] === ' ') i++; for (const [r, f] of UN) { r.lastIndex = i; const m = r.exec(t); if (m) { const u = f(m); return { dim: u[0], f: u[1], end: r.lastIndex }; } } return null; };
  const CD = '零〇一二兩三四五六七八九', cd = c => { const k = CD.indexOf(c); return k < 2 ? 0 : k < 4 ? k - 1 : k < 5 ? 2 : k - 2; };
  function cnNum(s) { const [a, b] = s.split('點'); let tot = 0, sec = 0, d = 0, seq = '', any = false; for (const c of a) { if (CD.includes(c)) { d = cd(c); seq += d; } else { any = true; const u = { 十: 10, 百: 100, 千: 1000 }[c]; if (u) { sec += (d || (u === 10 && !sec ? 1 : 0)) * u; } else { tot = (tot + sec + d) * (c === '萬' ? 1e4 : 1e8); sec = 0; } d = 0; } } const v = any ? tot + sec + d : +(seq || 0); return b ? +(v + '.' + [...b].map(cd).join('')) : v; }
  const CLS = /^\s*(?:個|條|節|題|段|格|步|張|句|次|頁|種|階|級|點|項|位|隻|顆|類|層|組|對|名|本|行|列|號|進位|年|月|日|人|者|樣|件|邊|維|極|相|and|和|、)/;
  /* 找數字。回傳 {raw 寫的數, dim 量, f 倍率, si 標準單位的值, dec 小數位, tol 四捨五入的誤差（同 raw 的單位）, at, end, cn 中文數字} */
  function nums(t0) {
    const t = norm(t0), o = []; let m;
    const put = (raw, mul, dec, at, end, cn, pct) => {
      const u = pct ? { dim: '%', f: 1, end } : unitAt(t, end), z = /\d/.test(t[at]) && !dec && mul === 1 ? (String(raw).match(/0+$/) || [''])[0].length : 0, r = raw * mul; let dim = u ? u.dim : '', f = u ? u.f : 1;
      if (u && dim === 'm') { const p = t.slice(Math.max(0, at - 5), at).match(/每(秒|小時|分鐘)\s*$/); if (p) { dim = 'm/s'; f /= p[1] === '秒' ? 1 : p[1] === '分鐘' ? 60 : 3600; } }
      o.push({ raw: r, dim, f, si: r * f, dec, tol: .5 * Math.pow(10, -dec) * mul, zt: r >= 100 && z ? .5 * Math.pow(10, z) : 0, at, end: u ? u.end : end, cn: !!cn, big: r >= 2e4 && (mul >= 1e4 || !!cn && /[萬億]/.test(t.slice(at, end))), txt: t.slice(at, u ? u.end : end) });
    };
    const A = /(?<![A-Za-z_\d.])(\d{1,3}(?:,\d{3})+(?![\d,])(?:\.\d+)?|\d+(?:\.\d+)?|\.\d+)(?:(?:\s*[×x*]\s*10\s*\^\s*\{?\s*(-?\d+)\s*\}?)|(?:[eE]([-+]?\d+)(?![\dA-Za-z])))?(\s*(?:百萬|萬|億)(?!一))?/g;
    while ((m = A.exec(t))) { const s = m[1].replace(/,/g, ''), w = (m[4] || '').trim(), mul = Math.pow(10, +(m[2] || m[3] || 0)) * (w === '百萬' ? 1e6 : w === '萬' ? 1e4 : w === '億' ? 1e8 : 1); put(+s, mul, (s.split('.')[1] || '').length, m.index, A.lastIndex, false, /百分之\s*$/.test(t.slice(0, m.index))); }
    const B = /(?<![幾數好多第\d點零〇一二兩三四五六七八九十百千萬億])([零〇一二兩三四五六七八九十][零〇一二兩三四五六七八九十百千萬億]*(?:點[零〇一二三四五六七八九]+)?)/g;
    /* 「五千歐姆」的千算進數字裡；「十八點五」的小數照念的位數 */
    while ((m = B.exec(t))) put(cnNum(m[1]), 1, (m[1].split('點')[1] || '').length, m.index, B.lastIndex, true, /百分之\s*$/.test(t.slice(0, m.index)));
    return o.sort((a, b) => a.at - b.at).map(x => (x.t = t, x));
  }
  const NEAR = /(大約|約|差不多|將近|接近|大概|快要?|不到|超過|至少|最多|小於|大於|高於|低於|幾乎|逼近)[^，。；！？\d]{0,3}$/;
  const clause = x => { const a = x.t.slice(0, x.at); return a.slice(Math.max(...['，', '。', '；', '！', '？', '\n', ',', ';'].map(c => a.lastIndexOf(c))) + 1); };
  /* 換一個條件來講（「換成 100 歐姆」「如果 R 是 20 Ω」）：這個數字是新條件，圖上本來就沒有 */
  const HYP = /(如果|假設|假如|要是|假使|若是?|改成|換成|改為|換為|調成|調到|改用|換上)[^，。；！？]*$/;
  /* 要核對的數字：帶單位的才算。「一階、兩個、第一條、1 和 2」沒有單位，本來就不會進來；下面拿掉的是中文裡長得像單位、其實不是數值的 */
  function claims(t, strict) {
    return nums(t).filter(x => {
      if (x.raw === 0) return false; const bf = x.t.slice(0, x.at), af = x.t.slice(x.end); if (/第\s*$/.test(bf)) return false;
      if (x.dim) {
        if (x.dim === '倍' && x.raw < 10 && x.raw % 1 === 0) return false;   /* 兩倍、三倍：是關係，不是數值 */
        if (x.cn) { if (x.raw === 1 && !/^(V|A|Ω|H|F|W|Hz)$/.test(x.dim)) return false; if (x.dim === '元' && x.raw <= 3) return false; if (x.dim === '°' && x.raw < 10) return false; }
        if (/元/.test(x.txt) && /^\s*(?:[一二三]次|樹|素|件|函數|方程|線性|搜尋|運算)/.test(af)) return false;
        return !/每\s*$/.test(bf) || x.raw !== 1;
      }
      if (!strict) return false; if (x.big) return true;   /* 三百萬人、兩億：量級說錯就是錯 */ if (CLS.test(af)) return false; if (/^\s*[A-Za-z_~～到至]/.test(af)) return false;
      return !x.cn && x.dec > 0 || /(=|等於)\s*(大約|約)?\s*$/.test(bf) || !x.cn && /(是|為|得到|變成|剩下?|算出來?)\s*(大約|約)?\s*$/.test(bf);
    }).map(x => { x.approx = NEAR.test(x.t.slice(0, x.at)) || /^\s*(左右|上下|以上|以下|多)/.test(x.t.slice(x.end)); x.hyp = HYP.test(clause(x)); return x; });
  }
  /* 兩個數是不是同一個值：18.5 和 18.54 算（照講的那邊的小數位四捨五入）、1600 和 1591.5 算；10 和 11.6 不算 */
  const FAM = [['°', '°C'], ['%', '倍']], compat = (a, b) => a === b || a.split(/[/·²³]/)[0] === b.split(/[/·²³]/)[0] && (/[/]/.test(a) !== /[/]/.test(b)) || FAM[0].includes(a) && FAM[0].includes(b);
  function sameVal(c, s) {
    const hit = (a, b, sf) => { a = Math.abs(a); b = Math.abs(b); const d = Math.abs(a - b), e = 1e-6 * b; if (d <= e) return true; if (!b) return false; return d <= c.tol * 1.02 && d <= .12 * b || c.zt > 0 && d <= c.zt && d <= .015 * b || s.dec > 0 && d <= s.tol * sf * 1.02 && d <= .12 * b || !!c.approx && d <= .1 * b; };
    if (c.dim && s.dim) { if (compat(c.dim, s.dim)) return hit(c.raw, s.si / c.f, s.f / c.f); if (c.dim === '%' && s.dim === '倍') return hit(c.raw, s.raw * 100, 100); return false; }
    if (!s.dim) return hit(c.raw, s.raw, 1) || c.f !== 1 && !!c.dim && hit(c.raw, s.raw / c.f, 1 / c.f) || c.dim === '%' && hit(c.raw, s.raw * 100, 100);
    return hit(c.raw, s.raw, 1) || hit(c.raw, s.si, s.f);
  }
  const has = (c, L) => L.some(s => sameVal(c, s)), num = (v, dim) => ({ raw: v, dim: dim || '', f: 1, si: v, dec: 9, tol: 0, zt: 0 });

  /* ── 圖的參數：網表的元件值（R1 in a 10）、圖上寫「R＝10 Ω」、欄位直接叫 R／L／C 的。named＝{key:名字, x:數值, el:是元件} */
  const EL = { R: ['Ω', '電阻'], L: ['H', '電感'], C: ['F', '電容'], V: ['V', '電源電壓', '電源'], I: ['A', '電流源'] }, SUF = { t: 1e12, g: 1e9, meg: 1e6, k: 1e3, m: 1e-3, u: 1e-6, 'μ': 1e-6, n: 1e-9, p: 1e-12 };
  function netVals(src) {
    const o = [], cnt = {}; norm(src).split(/\n|;|\\n/).forEach(l => { const p = l.trim().split(/\s+/), k = p[0] && p[0][0].toUpperCase(); if (!EL[k] || p.length < 4) return; const s = p.slice(3).filter(x => !/^(dc|ac)$/i.test(x)).join(''), m = s.match(/^(\d+(?:\.\d+)?(?:e[-+]?\d+)?)(meg|[tgkmuμnp])?/i); if (!m) return; const q = m[2] || '', f = !q ? 1 : q === 'M' && k === 'R' ? 1e6 : SUF[q.toLowerCase()] || 1, r = +m[1], x = { raw: r, dim: EL[k][0], f, si: r * f, dec: (m[1].split('.')[1] || '').length, tol: 0, zt: 0, txt: p[0] + ' ' + s }; x.tol = .5 * Math.pow(10, -x.dec); cnt[k] = (cnt[k] || 0) + 1; o.push({ key: p[0], k, x, el: 1 }); });
    /* 只有一個電阻時，「R」「電阻」說的就是它 */
    return o.concat(...o.filter(e => cnt[e.k] === 1).map(e => EL[e.k].slice(1).concat(e.k === 'V' ? [] : [e.k]).map(n => ({ key: n, x: e.x, el: 1 }))));
  }
  const DESC = /^(電阻值?|電感值?|電容值?|電源|電源電壓|電壓|電流|頻率|質量|速度|角度|長度|半徑|高度|力|時間|溫度)?$/, nkey = s => norm(s).replace(/[\s_{}（）()「」]/g, '');
  const factKeys = n => { const w = nkey(n), m = w.match(/^([\u4e00-\u9fff]*)([A-Za-z]{1,2}\d{0,2})([\u4e00-\u9fff]*)$/); return m && DESC.test(m[1]) && DESC.test(m[3]) ? [w, m[2]] : [w]; };
  const pairsIn = t => { const o = [], r = /([A-Za-z]{1,2}_?\{?\d{0,2}\}?)\s*(?:=|:|為|是)\s*$/; nums(t).forEach(x => { if (!x.dim) return; const m = x.t.slice(0, x.at).match(r); if (m && !/[A-Za-z\d]/.test(x.t[x.at - m[0].length - 1] || '')) o.push({ key: nkey(m[1]), x }); }); return o; };
  const NOVAL = /^(x|y|z|at|pos|points|segs|range|axes|from|to|hl|w|h|width|height|size|id|kind|color|seq|focus|view|dur|step|steps?_?n|key)$/i;
  function panelVals(p) {   /* 面板裡老師寫的字和數值；座標、大小這種排版用的不算 */
    const L = [], N = []; const go = (v, k, d) => { if (d > 8 || v == null) return; if (typeof v === 'number') { if (k && !NOVAL.test(k)) L.push(num(v)); return; } if (typeof v === 'string') { if (/^(id|kind|color|key)$/.test(k)) return; if (k === 'src' || /^\s*[RLCVI]\w* \S+ \S+ /.test(v)) { const e = netVals(v); e.forEach(x => { N.push(x); L.push(x.x); }); if (e.length) return; } nums(v).forEach(x => L.push(x)); pairsIn(v).forEach(x => N.push(x)); return; } if (Array.isArray(v)) { if (k === 'src' && v.every(x => typeof x === 'string')) return go(v.join('\n'), k, d + 1); return v.forEach(x => go(x, k, d + 1)); } Object.entries(v).forEach(([q, x]) => { if (NOVAL.test(q) && typeof x !== 'string') return; const e = q.match(/^([RLCV])\d?$/), y = e && (typeof x === 'number' || typeof x === 'string') ? nums(String(x))[0] : null; if (y) { const z = y.dim ? y : Object.assign({}, y, { dim: EL[e[1]][0] }); N.push({ key: q, x: z, el: 1 }); L.push(z); return; } go(x, q, d + 1); }); };
    go(p, '', 0); return { L, N };
  }
  /* facts 裡一個名稱只有一個數值的，才拿來對「同名的量」 */
  const factNames = F => { const o = []; F.forEach(f => { const v = nums(f.v).filter(x => x.dim); if (v.length === 1 && nkey(f.n)) factKeys(f.n).forEach(k => o.push({ key: k, x: v[0], fact: 1 })); }); return o; };
  const factVals = F => [].concat(...F.map(f => nums(f.n + ' ' + f.v)));
  /* 話裡「名稱＋是＋數值」：名稱照已知的找，最長的先 */
  const LINK = /(?:\s|是|為|等於|=|:|大約|約|大概|差不多|只有|有|就|會|也|都|還|剛好|正好|到|衝|升|的值|的大小|數值)*$/, WHEN = /(時候?|瞬間|一開始|起初|此時|剛|之後|以後|過了|第[一二三四五六\d]|當|最後|慢慢|逐漸|換|改|原本|另)/;
  const VARY = /^(?:[a-z][A-Za-z]?\d?|[IVQ]\d?)$/;   /* 速度、電流、vC 這種小寫代號本來就一直變，除非它是元件的值 */
  function clash(x, N) {
    const c = clause(x), p = nkey(c.replace(LINK, '')); const k = [...new Set(N.map(e => e.key))].sort((a, b) => b.length - a.length).find(q => p.endsWith(q) && !(/^[A-Za-z]/.test(q) && /[A-Za-z\d]/.test(p[p.length - q.length - 1] || ''))); if (!k) return '';
    const L = N.filter(e => e.key === k && compat(e.x.dim, x.dim)); if (!L.length || has(x, L.map(e => e.x))) return '';
    if (x.dim === '°' && /(落後|領先|超前|相差|夾角|比.{1,6}[慢快晚早])/.test(c)) return '';   /* 「電壓落後電流 90 度」是兩個量差多少，不是電流的角度 */
    if (x.dim === '°' && [x].concat(L.map(e => e.x)).some(y => y.si === 360 || y.si === 180)) return '';   /* 一圈、半圈是在比較或換算，不是這個角的值（12/28 輻角 360 度和 53 度被當成互相矛盾，丟掉一段） */
    /* 會變的量（電容電壓、速度…）在不同時刻本來就不同值：這句有講時間或條件就不算衝突；元件的值不會變 */
    if (!L.some(e => e.el) && (VARY.test(k) || WHEN.test(p.slice(0, p.length - k.length)))) return ''; return '「' + k + '」一邊是 ' + L[0].x.txt + '，一邊是 ' + x.txt;
  }

  /* 同一段裡省著寫的面板補回完整（規則和 mix-voice.js 的 svMerge、svList、svFull 相同）。交出去的一律是完整的圖，不靠前一段記得什麼 */
  const LK = /^(items|nodes|parts|pieces|curves|bodies)$/, SMALL = /^(kind|hl|cap|state|marks|on|note)$/, BODY = ['cols', 'items', 'rows', 'cells', 'steps', 'src', 'curves', 'points', 'nodes', 'root', 'parts', 'frames', 'places', 'map'], KEEP = ['label', 'title', 't', 'icon', 'dot', 'count', 'size', 'at', 'color'], nm = x => x.label ?? x.title ?? x.t ?? x.icon ?? x.dot;
  function byId(old, v) {
    if (!Array.isArray(old) || !v.length || !v.every(x => isO(x) && x.id != null)) return v; const M = new Map(old.filter(x => isO(x) && x.id != null).map(x => [String(x.id), x])); let part = 0;
    const L = v.map(x => { const q = M.get(String(x.id)); if (!q || nm(x) != null || nm(q) == null) return x; part++; const o = {}; KEEP.forEach(k => { if (q[k] !== undefined) o[k] = q[k]; }); return Object.assign(o, x); });
    if (!part || part < v.length || L.length >= old.length) return L; const W = new Map(L.map(x => [String(x.id), x])); return old.map(x => isO(x) && W.get(String(x.id)) || x);
  }
  /* 同一個位置、同一個字的標記：教案加過、Haiku 又照抄一次 → 只留一個（12/28 5 V、30° 都畫了兩次） */
  const spot = x => isO(x) && x.id == null && nm(x) != null && ['on', 'at', 'from', 'to', 'x', 'y', 'c'].some(k => x[k] != null) ? JSON.stringify(Object.keys(x).filter(k => !/^(color|drop|dash|state)$/.test(k)).sort().map(k => [k, x[k]])) : '';
  /* Haiku 會照教案文字的樣子寫 "from=P to=Q color=藍"，不是 JSON 物件：讀成物件 */
  const kvs = x => { if (typeof x !== 'string' || !/^\w+=\S+(\s+\w+=\S+)+$/.test(x.trim())) return x; const o = {}; x.trim().split(/\s+/).forEach(y => { const i = y.indexOf('='), v = y.slice(i + 1); o[y.slice(0, i)] = /^-?\d+(\.\d+)?$/.test(v) ? +v : v; }); return o; };
  /* 加一行、一步：程式已經照教案加過的，Haiku 又寫一次 → 不加第二行（12/28 連鎖律同一步畫了兩次） */
  const dupRow = (L, x) => { const f = y => JSON.stringify(isO(y) && y.r != null ? y.r : y).replace(/\s/g, ''); return x && typeof x === 'object' && !(isO(x) && x.id != null) && L.some(y => f(y) === f(x) && !(isO(x) && x.l && y.l && x.l !== y.l)); };
  function merge(b, p) {
    if (p.kind === 'geo' || b && b.kind === 'geo') p = Object.fromEntries(Object.entries(p).map(([k, v]) => [k, Array.isArray(v) ? v.map(kvs) : v]));
    const o = cp(b), had = Object.keys(o).length; if (had && o.kind === 'cells') { if (p.rows && !p.cells) delete o.cells; if (p.cells && !p.rows) delete o.rows; }
    Object.entries(p).forEach(([k0, v]) => { const add = k0[0] === '+', k = add ? k0.slice(1) : k0; if (!k) return; if (v === null) { delete o[k]; return; }
      if (isO(v) && isO(o[k]) && k !== 'set' && (add || k === 'points' || k === 'labels' || Object.values(v).some(x => x === null))) { Object.entries(v).forEach(([n, x]) => { if (x === null) { delete o[k][n]; if (k === 'points' && isO(o.labels) && !(isO(p.labels) && p.labels[n] != null)) delete o.labels[n]; } else o[k][n] = x; }); return; }
      if (isO(v) && o[k] === undefined) for (const f of ['items', 'nodes', 'parts', 'pieces', 'curves', 'bodies']) { const i = Array.isArray(o[f]) ? o[f].findIndex(y => isO(y) && y.id != null && String(y.id) === k) : -1; if (i >= 0) { o[f][i] = Object.assign({}, o[f][i], v); return; } }
      if (isO(v) && LK.test(k) && (Array.isArray(o[k]) || o[k] === undefined) && Object.values(v).every(x => x === null || isO(x))) { const L = o[k] || []; Object.entries(v).forEach(([n0, x]) => { const n = n0.replace(/^\+(?=.)/, '') /* 新加的他會寫成 "+id"，箭頭還是用 id 連 */, i = L.findIndex(y => isO(y) && String(y.id) === n); if (x === null) { if (i >= 0) L.splice(i, 1); } else if (i >= 0) L[i] = Object.assign({}, L[i], x); else L.push(Object.assign({ id: n }, x)); }); o[k] = L; return; }
      if (k === 'set' && isO(v) && isO(o.set)) { Object.entries(v).forEach(([n, x]) => { o.set[n] = isO(x) && isO(o.set[n]) ? Object.assign({}, o.set[n], x) : x; }); return; }
      if (add && o[k] != null) { const src = typeof o[k] === 'string' && typeof v === 'string'; if (src) { if (!o[k].split('\n').includes(v)) o[k] += '\n' + v; return; } const L = [].concat(o[k]); [].concat(v).forEach(x => { if ((isO(x) || k === 'steps' || k === 'rows' && o.kind === 'table') && dupRow(L, x)) return; const i = isO(x) && x.id != null ? L.findIndex(y => isO(y) && y.id === x.id) : spot(x) ? L.findIndex(y => isO(y) && spot(y) === spot(x)) : k === 'src' ? L.indexOf(x) : -1; if (i >= 0) L[i] = isO(x) && nm(x) == null && nm(L[i]) != null ? Object.assign({}, L[i], x) : x; else L.push(x); }); o[k] = L; return; }
      o[k] = had && LK.test(k) && Array.isArray(v) ? byId(o[k], v) : v; }); return cp(o);
  }
  /* 這是在原來的圖上改，還是整張重寫 */
  const patchOf = (b, p) => !!b && (!p.kind || p.kind === b.kind && (Object.keys(p).some(k => k[0] === '+') || BODY.some(k => b[k] != null) && Object.keys(p).every(k => SMALL.test(k)) || Object.keys(p).some(k => LK.test(k) && isO(p[k]) && Array.isArray(b[k]))));
  function fullFrames(F) {
    const M = {}; return F.map(f => { const g = Object.assign({}, f); [].concat(f.hide || []).forEach(id => { delete M[String(id)]; }); if (!isO(f.show)) return g; g.show = {};
      Object.entries(f.show).forEach(([id, p]) => { if (!isO(p)) { g.show[id] = p; return; } const b = M[id], q = merge(patchOf(b, p) ? b : {}, p); M[id] = q; g.show[id] = q; }); return g; });
  }

  /* ═══ 4 把話接順 */
  const NOASK = /(不要|別|不用|少)(再)?(一直)?.{0,3}問(?!太|這麼|那麼|一樣|重複|同樣|過)/;
  const PUN = /[。！？!?…]["」』]?$/, OPENER = /^\s*(?:好的?|對(?:啊|呀|的)?|沒錯|是的|嗯+|OK|ok|答對了|正確|很好|沒問題|了解)\s*[，,。！!、]\s*/;
  const bare = t => String(t || '').replace(/[\s，。！？,.!?、「」『』：:；;～~]/g, ''), bg = t => { const o = new Set(); t = bare(t); for (let i = 0; i + 1 < t.length; i++)o.add(t.substr(i, 2)); return o; };
  const part = (a, b) => { const A = bg(a), B = bg(b); let c = 0; A.forEach(x => { if (B.has(x)) c++; }); return A.size ? c / A.size : 1; }, GAVE = new WeakSet();   /* part：a 有多少出現在 b */
  const lap = (a, b) => { const A = bg(a), B = bg(b); let c = 0; A.forEach(x => { if (B.has(x)) c++; }); return c / Math.max(1, Math.min(A.size, B.size)); };
  const noOpen = t => { let s = String(t || '').trim(), k = 0; while (OPENER.test(s) && k++ < 3) s = s.replace(OPENER, ''); return s; };
  /* 自動往下時的報標題：「接著看次方。」「我們來看導數為什麼不挑方向。」整句拿掉，後面那句才是內容 */
  const HEADS = /^\s*(?:接著|接下來|再來|現在|那|好|，)*(?:我們|咱們)?(?:接著|接下來|來|就|再|要|先)*(?:看看|看|講|談|聊|進入|換一?個新?的?(?:觀念|主題|東西|角度))[^，。！？,!?；;]{0,24}[。！!]\s*/, noHead = t => { const u = String(t || '').replace(HEADS, ''); return bare(u).length >= 6 ? u : t; }, onlyHead = t => { const s = String(t || '').trim(); return !!s && !bare(s.replace(HEADS, '')); };
  /* 他沒說話、上一段剛照這份教案講完：下一段照教案原句接著講，不叫 Haiku。
     12/30 真課根因：Haiku 每一段都從自己的開頭起（「我們接著看直行。」「遠的點也能用同樣的方法拼出來。」），把 core 第一句擠掉，程式再補回來，變成講兩次、接不起來。教案本來就是一段接一段寫的。
     他剛問過別的、圖的數字變了、或這份教案不是接著剛才寫的（c.glue，教案庫和備好的主題的第一段），才由 Haiku 接 */
  /* 這一段他聽到第幾句：看最後聽到的是哪一句，前面有一兩句講得跟教案不一樣也算聽過。以前要從第一句起每句都對上，第一句換了講法就整段從頭再念一次（1/2 真課） */
  const upTo = (b, H) => { let n = 0, hit = 0; b.core.forEach((x, i) => { if (contain(x, H) >= .7 && ++hit * 2 > i) n = i + 1; }); return n; };
  const straight = (c, S) => { if (c.stu || !S || arr(c.plans).length) return null; let i = S.beats.findIndex(b => b.st === 'todo'), b = S.beats[i]; if (!b) return null; const part = c.part === i, H = txt(c.spoken, 1500), hk = b => upTo(b, H); let k = hk(b); /* 剛照他的要求改好、也回應過了：照改好的原句直接講，不用再想一次 */ if (c.direct) return { i, k: k < b.core.length ? k : 0, pre: '' };
    /* 這段他其實整段都聽完了才開口：往下一段 */ if (k === b.core.length) { if (!S.beats[i + 1]) return null; b = S.beats[++i]; k = 0; if (b.st !== 'todo') return null; }
    /* 只有他問的跟這段的題目是同一件事，才交給 Haiku 決定還要不要考 */ if (b.ask && (gave(c, b) || asked(c).some(t => lap(t.stu, b.ask) >= .3)) || drift(c, S, i).length) return null; if (c.back) return null; /* 剛回答完他問的事：由 Haiku 把那件事接回來，不用固定的一句「回到剛才的地方」（1/2 真課：答一句就跳走） */ if (part) return { i, k, pre: k || c.cut ? '好，回到剛才的地方。' : '' }; if (!i) return c.glue ? null : { i, k, pre: '' }; const p = S.beats[i - 1], l = lastSaid(c); return k || p.st === 'said' && l && contain(l, p.core.join('') + str(p.ask)) >= .5 ? { i, k, pre: '' } : null; };
  const labelsIn = (p, say) => { const L = new Set(); (function go(v, k) { if (typeof v === 'string') { const t = v.trim(); if (!/^(kind|id|color|c|fill|stroke|x|y|expr|fn)$/.test(k) && t.length > 1 && t.length <= 10 && /[\u4e00-\u9fffA-Za-z]/.test(t) && !/[{}=]/.test(t) && say.includes(t)) L.add(t); } else if (v && typeof v === 'object') Object.entries(v).forEach(([a, x]) => go(x, Array.isArray(v) ? k : a)); })(p, ''); return [...L].sort((a, b) => b.length - a.length).slice(0, 2); };
  const readOut = (S, w) => { const i = w.i, b = S.beats[i]; return JSON.stringify({ hear: '他沒說話，照教案接著講', j: 'none', do: 'teach', n: i + 1, frames: b.core.map((t, k) => { const f = { say: t, c: [k + 1] }, fo = [].concat(...Object.entries(b.fig).map(([id, p]) => labelsIn(p, t).map(w => id + ':' + w))); if (fo.length) f.focus = fo.slice(0, 2); return f; }).slice(w.k).map((f, n) => n || !w.pre ? f : Object.assign(f, { say: w.pre + f.say })), ask: b.ask || '' }); };
  /* 他說不知道：沒答出來，不是「沒在回答」。12/28 複變那堂：算成沒在回答，次數不會增加，就一直換小題問下去 */
  const DUNNO = /^(?:嗯|呃|啊|我|真的|還是|完全|也|就|都|有點)*(?:不知道|不曉得|不會|不懂|不清楚|不確定|想不出來|想不到|沒想法|沒概念|看不懂|聽不懂)(?:了|啊|耶|欸|喔|呢|答案|怎麼算|怎麼答|怎麼做|要怎麼算|怎麼想)*$/, dunno = (u, q) => DUNNO.test(bare(u)) && !ynAns(u, q);
  /* 整段聽不懂：要換成更基礎的講法，不是放慢再念一次（1/2 真課：說「太抽象、聽不懂」，只把聲音放慢，又念同一段） */
  const LOST = /太抽象|好抽象|太難|太深|(聽|看|完全|都|真的|還是|根本)不(太|大)?懂|沒有?(聽|看)懂|跟不上|聽不明白|霧煞煞|零基礎|聽不下去/, lost = u => LOST.test(str(u)) && !/是什麼|什麼是|為什麼|怎麼來|哪來|意思|哪裡/.test(str(u)), LOSTT = '剛才那段用更基礎的重講：先拿手邊摸得到的東西和小的數字做一遍，看懂了才說名稱和符號，一次只講一個新東西，用到沒學過的先補';
  /* 他要求不要一直問：只有他自己又說要題目才問 */
  const hush = (c, more) => c.asks ? c.asks === 'none' && !(/(考我|問我|出.{0,3}題|練習|練一題)/.test(str(c.stu)) && !NOASK.test(str(c.stu))) : NOASK.test(txt(c.rules, 600) + str(more) + str(c.stu)) && !(/(考我|問我|出.{0,3}題|練習|練一題)/.test(str(c.stu)) && !NOASK.test(str(c.stu)));
  /* 12/29 Richard：「問題問的太多了…我回答以後，換另外一個方式再問同樣的…就讓他繼續講就好了」。同一天 14:19：一節教完、進下一節之前要問一題；多問少問都聽他的。
     c.asks＝他說過的：none 不問、few 兩節一題、more 每段都問；沒說過就一節一題 */
  const MOREQ = /(考考?我|問我(一|幾|些|看看|問題)|多問|出[一幾兩三個些點道張]*(題|考題|練習)|(想|要|來|再|多|給我|做|練)[^，。]{0,4}(練習|題目|[一幾兩三]題))/, LESSQ = /(不要|別(?!的)|不用|不想|少|太多|一直).{0,6}(問|題|考|練)|(問|題|考|練).{0,5}太多/, more = c => { const u = str(c.stu); if (c.asks) return c.asks === 'more' && !LESSQ.test(u) || MOREQ.test(u) && !LESSQ.test(u); return LESSQ.test(u) ? false : MOREQ.test(u) || lines(c.rules).some(r => MOREQ.test(r) && !LESSQ.test(r)) && !lines(c.rules).some(r => LESSQ.test(r)); }, few = c => !more(c), due = c => !hush(c) && (more(c) || c.asks !== 'few' || (c.sec || 0) % 2 === 1 || (c.sec || 0) === arr(c.outline).length - 1), okAsk = (c, S, i) => !!S && !!S.beats[i] && !!S.beats[i].ask && !hush(c) && (more(c) || !!S.done && i === S.beats.length - 1 && due(c));
  /* 這一段講到一半他插話：聽過的前幾句不用從頭再講（12/29 模擬：插一句話，同一段聽兩三次）。他要重聽就照重講 */
  const half = (c, b) => { if (!b || b.st !== 'todo' || /(再|重)(講|說|來|教|聽)|沒聽|聽不懂|不懂/.test(str(c.stu))) return 0; const k = upTo(b, txt(c.spoken, 1200)); return k < b.core.length ? k : 0; };
  /* 這一節已經講過的句子：再講一次就是繞回去 */
  const again = (c, t, lo) => { if (/(再|重)(講|說|來|教|聽)|沒聽|聽不懂|不懂/.test(str(c.stu))) return false; const B = bg(txt(c.spoken, 3000)), A = bg(t); if (A.size < 6) return false; let n = 0; A.forEach(x => { if (B.has(x)) n++; }); return n / A.size >= lo; };
  const dot = t => { t = String(t || '').trim().replace(/[，,、：:；;\s]+$/, ''); return !t ? '' : PUN.test(t) ? t : t + '。'; };
  const sents = t => String(t).match(/[^。！？!?]+[。！？!?]*/g) || [];

  /* ═══ 5 給 Haiku 和 Sonnet 看的資料 */
  const facts = F => arr(F).map(f => isO(f) ? { n: cut(str(f.n ?? f.name), 40), v: cut(str(f.v ?? f.value), 160) } : { n: '', v: cut(str(f), 160) }).filter(f => f.v);
  const words = L => [...new Set(arr(L).map(x => str(x).trim()).filter(x => x.length > 1 && x.length <= 24))].slice(0, 16);
  const factTxt = F => F.map(f => '- ' + (f.n ? f.n + '：' : '') + f.v).join('\n');
  const lines = L => arr(L).map(x => isO(x) ? (x.q || x.stu || x.t || x.k ? [x.q || x.stu && '學生：' + x.stu || x.t || x.k, x.a || x.say || x.said ? '老師：' + (x.a || x.say || x.said) : ''].filter(Boolean).join('\n') : JSON.stringify(x)) : String(x)).filter(x => x.trim()), txt = (L, n) => tail(lines(L).join('\n'), n);
  const secNm = (c, k) => { const x = arr(c.outline)[k]; return isO(x) ? str(x.t || x.name) : str(x); };
  const secTxt = c => arr(c.outline).map((x, i) => (i + 1) + '. ' + secNm(c, i).replace(/^\s*\d+[.、]\s*/, '') + (i === c.sec ? '（現在這節）' : '')).join('\n');
  const blk = (h, t) => String(t || '').trim() ? '\n\n【' + h + '】\n' + String(t).trim() : '';
  /* 這一節以前備過（c.base）：不重寫，看著舊的那份和他現在的進度，只改需要改的（Richard 12/28） */
  const FIT = '這次不是上課當下，是你先備好這一節的教案。這一節你以前備過，在下面【以前的教案】：不要重寫，看著它和他現在的進度，只改需要改的，其他原樣留用。只輸出 JSON：{"beats":[…]}，照要講的順序，每一項是下面三種之一：\n' +
    '- 數字：以前的第幾段，一字不改照用。\n- {"n":2,"core":[…]}：以前的第 2 段，只寫有變的欄位，沒寫的照舊。\n- 沒有 n 的一段：新的，欄位寫完整（goal、core、fig、move、calc、ask、qt、pt、key、trap）。\nkind 是 live 的圖只給你說明，照用就不要寫 fig 和 move；真的要換那張圖才整張重寫。沒有要改的就是 {"beats":[1,2,3]}。只有這幾種情況要改：\n' +
    '- 第一段的第一句要從【最近講的話】的結尾接過來，讓他聽得出為什麼現在要講這個；接不上就只改那一段的 core。\n- 舊教案用到的東西，他這次還沒聽過：在用到之前補半句或一小段。他這次已經聽過的結論不要再教一次。\n- 例子和他正在用的不一樣，又換得過去，就換成同一個，同一段裡的數字、圖、題目、key 一起改。\n- 【上次沒答出來】的那幾段：換一個更看得懂的講法，或在前面補他缺的那一步；題目換一個數字或情境。\n- 有【他最近幾題】、他都一答就對，而舊教案有一段只是再練他已經會的：那段的重點併進下一段 core 的第一句，那段就不放。\n- 他要求過的事。\n- 題目只留最後一段那一題，其他段的不用管；最後一段沒有題目就補一題。';
  /* 會動的圖 live 整張是式子，一份教案可以到三萬字，看的人用不到：給 AI 看的只留看得到的字。s＝第一次出現的樣子；now＝照現在的 v 只留真的看得到的、讀數算出來 */
  const LVKEY = ['curves', 'areas', 'rects', 'lines', 'segs', 'polys', 'circles', 'pts', 'texts'];
  function liveIn(p, now) {
    const V = {}; Object.entries(isO(p.v) ? p.v : {}).forEach(([k, x]) => { if (isFinite(+x)) V[k] = +x; }); const ev = e => { if (typeof e === 'number') return e; if (!now) return NaN; try { return calcEval(String(e), { vars: V }).v; } catch (x) { return NaN; } };
    const see = o => !(now && o.op != null && ev(o.op) < .3), num = (x, d) => isFinite(x) ? String(d == null ? +x.toPrecision(4) : +x.toFixed(d)) : '', say = t => str(t).replace(/\{([^{}|]+)(?:\|(\d+))?\}/g, (m, e, d) => num(ev(e), d == null ? null : +d) || '…');
    const L = [...new Set(LVKEY.flatMap(k => arr(p[k])).filter(o => isO(o) && see(o)).map(o => say(o.label ?? o.t ?? '').trim()).filter(t => t && t !== '…'))], I = [...new Set(arr(p.icons).filter(o => isO(o) && see(o)).map(o => str(o.name)).filter(Boolean))];
    const R = arr(p.read).filter(o => isO(o) && see(o)).map(o => { const alt = Array.isArray(o.alt) && now && ev(o.alt[1]) > .5, hid = now && o.ask != null && ev(o.ask) > .5, n = hid ? '？' : num(ev(o.v), o.d); return say(alt ? o.alt[0] : o.t) + (n ? ' ' + n + (o.unit ? ' ' + o.unit : '') : ''); }).filter(Boolean);
    return [[p.xlabel && '橫軸 ' + p.xlabel, p.ylabel && '縱軸 ' + p.ylabel].filter(Boolean).join('、'), I.length && '東西：' + I.join('、'), L.length && '圖上的字：' + cut(L.map(t => '「' + t + '」').join('、'), 260), R.length && '旁邊的讀數：' + cut(R.join('；'), 160)].filter(Boolean);
  }
  const isLive = (p, was) => isO(p) && (p.kind === 'live' || !p.kind && (isO(p.v) || isO(was) && was.kind === 'live'));
  /* 改舊教案時也一樣：live 換成說明，沒改的段落照原本那份用；它把說明抄回來就換回原本的圖（unbrief） */
  const LVB = '說明', briefs = b => { const o = Object.assign({}, b), F = isO(b.fig) ? b.fig : {}, was = {}; Object.keys(F).forEach(k => { was[k] = F[k]; }); if (Object.values(F).some(p => isLive(p))) o.fig = Object.fromEntries(Object.entries(F).map(([k, p]) => [k, isLive(p) ? { kind: 'live', cap: p.cap, [LVB]: (p.axes === false && arr(p.segs).length + arr(p.icons).length > 14 ? '（線條畫成的圖，畫的就是話裡的東西）' : '') + liveIn(p).join('；') || '同一張接著動' } : p]));
    if (Array.isArray(b.move)) o.move = b.move.map(m => isO(m) ? Object.fromEntries(Object.entries(m).map(([k, d]) => [k, isLive(d, was[k]) ? { [LVB]: '圖會動' } : d])) : m); return o; };
  const unbrief = (b, k0) => { const F0 = isO(k0.fig) ? k0.fig : {}, fake = d => isO(d) && d[LVB] != null; if (isO(b.fig)) Object.keys(b.fig).forEach(k => { if (fake(b.fig[k])) { if (F0[k]) b.fig[k] = cp(F0[k]); else delete b.fig[k]; } });
    if (Array.isArray(b.move)) { let n = 0; const L0 = arr(k0.move); b.move = b.move.map((m, i) => { if (!isO(m)) return m; const o = {}; Object.entries(m).forEach(([k, d]) => { if (!fake(d)) { o[k] = d; return; } const w = isO(L0[i]) && L0[i][k] ? L0[i][k] : L0.filter(x => isO(x) && x[k]).map(x => x[k])[n]; n++; if (w) o[k] = cp(w); }); return Object.keys(o).length ? o : null; }); } return b; };
  const baseTxt = B => JSON.stringify({ facts: B.facts, beats: B.beats.map((b, i) => Object.assign({ n: i + 1 }, briefs(b))) });
  /* 教案當底（Richard 12/30）：庫裡沒有剛好這一節時，把相近的幾份給 Sonnet 挑著用、改、加深，缺的自己寫。
     U＝[{name,subj,by,beats,pron}]，最多 5 份；圖的 id 加上 A、B、C，不同份才不會撞在一起。full＝單獨拿這一段來用時，圖一開始完整的樣子 */
  const PMAX = 4200, PARTS = '這次不是上課當下，是你先備好這一節的教案：照前面【備課】的說明，只輸出那個 JSON。\n下面【可以拿來用的教案】是庫裡跟這一節相近的幾份，數字和圖都檢查過，圖也做得比臨時畫的細。它只是一個底，要蓋多高你自己決定：可以只拿一段、從不同份各拿幾段、改寫、換順序、加深，不夠的自己寫；真的都不合用才全部自己寫。beats 的每一項可以是：\n' +
    '- 數字：下面的第幾段，話和圖一字不改照用。\n- {"n":7,"core":[…]}：用第 7 段的圖，話改寫成接得上這堂課的樣子（其他欄位要改也寫，沒寫的照舊）。沒有另外寫 move，句數就跟原本一樣，圖是一句對一句動的。\n- {"n":7,"swap":{"麵包":"電池","收據":"迴路"},"core":[…]}：連圖上的字、東西的名字一起換掉，左邊照抄圖說明裡的字；同一份後面幾段會跟著換，不用再寫。圖動的方式、位置、曲線的高低不會變，所以只有換過以後數量關係還是對的才用。\n- 沒有 n 的一段：自己寫的，欄位寫完整。\n' +
    '拿來用的時候：\n- 先想好這一節從頭到尾要走的一條路，再一步一步看有沒有現成的圖正好在演這件事：有就用它的圖、改寫話，沒有才自己畫。不要因為有現成的就多講一段用不到的。\n- 接起來要像同一個人一口氣講的一堂課：整堂用同一個例子（【最近講的話】裡用過的那個），同一個量用同一個符號、同一個叫法；每一段 core 的第一句都從這堂課的上一段接過來；前面沒講過的東西不能直接用。例子不一樣就用 swap 換過來，換不過去就只拿它的想法，圖自己畫。\n- 改了數字，calc、題目、key 跟著一起改、重新算過，圖上看得到的數字也要對得上，對不上就自己畫。題目用到的數字要在題目裡說出來。\n- facts 只寫這堂課真的用到的。';
  const pid = (k, u) => k + 'ABCDE'[u];
  function partsOf(U) {
    const o = { beats: [], units: [] }; arr(U).slice(0, 5).forEach((x, u) => {
      const last = {}, ren = F => isO(F) ? Object.fromEntries(Object.entries(F).map(([k, p]) => [pid(k, u), cp(p)])) : {}, put = F => Object.entries(F).forEach(([k, p]) => { if (isO(p)) last[k] = merge(patchOf(last[k], p) ? last[k] : {}, p); }), from = o.beats.length + 1;
      arr(x && x.beats).forEach((b0, i) => { const b = Object.assign(cp(b0), { fig: ren(b0.fig) }); if (Array.isArray(b.move)) b.move = b.move.map(m => isO(m) ? ren(m) : null); put(b.fig); const K = Object.keys(b.fig), full = {}; (K.length ? K : Object.keys(last)).forEach(k => { if (last[k]) full[k] = cp(last[k]); }); o.beats.push({ b, full, u, i }); arr(b.move).forEach(m => { if (m) put(m); }); });
      if (o.beats.length >= from) o.units.push({ u, name: str(x.name), subj: str(x.subj), by: str(x.by), pron: x.pron, from, to: o.beats.length }); }); return o;
  }
  function partsTxt(P) {
    const out = []; let n = 0; for (const x of P.units) { const seen = {}, L = [x.name + (x.subj ? '（' + x.subj + '）' : '') + (x.by ? '，' + x.by : '')]; for (let i = x.from; i <= x.to; i++) { const y = P.beats[i - 1], b = y.b, F = Object.entries(y.full).map(([k, p]) => { const t = p.kind + '|' + (p.cap || ''); if (seen[k] === t) return ''; seen[k] = t; return k + '（' + p.kind + (p.cap ? '「' + p.cap + '」' : '') + '）' + cut((isLive(p) ? liveIn(p).join('；') : flat(Object.fromEntries(Object.entries(p).filter(e => !/^(kind|cap)$/.test(e[0]))))), 260); }).filter(Boolean);
      if (F.length) L.push('  圖 ' + F.join('；圖 ')); L.push(i + '. ' + cut(str(b.goal), 24) + '：' + arr(b.core).map(str).join('／') + (b.ask ? '　題目：' + cut(str(b.ask), 90) : '')); }
      const t = L.join('\n'); if (n + t.length > PMAX) continue; n += t.length; out.push(t); } return out.join('\n');
  }
  /* 換掉圖上的字（swap）：只動看得到的字，不動式子、座標、顏色 */
  const SWK = /^(label|t|name|cap|xlabel|ylabel|unit|title|text|term|def|say)$/;
  function swapFig(F, W) {
    const K = Object.keys(isO(W) ? W : {}).filter(k => k.trim() && typeof W[k] === 'string').sort((a, b) => b.length - a.length); if (!K.length) return F; const R = new RegExp(K.map(esc).join('|'), 'g'), rp = t => t.replace(/\{[^{}]*\}|[^{]+|\{/g, m => /^\{.+\}$/.test(m) ? m : m.replace(R, k => W[k]));
    const go = (v, k, live) => typeof v === 'string' ? (live ? SWK.test(k) : !/^(kind|color|id|src|svg|d|f|fn|expr)$/.test(k)) ? rp(v) : v : Array.isArray(v) ? k === 'alt' ? v.map((x, i) => i ? x : typeof x === 'string' ? rp(x) : x) : v.map(x => go(x, k, live)) : isO(v) ? Object.fromEntries(Object.entries(v).map(([q, x]) => [q, go(x, q, live)])) : v;
    return isO(F) ? Object.fromEntries(Object.entries(F).map(([id, p]) => [id, isO(p) ? go(p, '', isLive(p) || !p.kind) : p])) : F;
  }
  /* 改了句數又沒寫 move：多的句子圖不動，少的就把後面的變化併到最後一句，圖才會走到這一段的結果 */
  const fitMove = (b, b0) => { const m = arr(b.move), n = arr(b.core).length; if (!m.length || !Array.isArray(b0.core) || b0.move !== undefined || m.length <= n || !n) return b; const z = {}; m.slice(n - 1).forEach(x => Object.entries(x || {}).forEach(([k, d]) => { z[k] = z[k] ? merge(patchOf(z[k], d) || !d.kind ? z[k] : {}, d) : d; })); b.move = m.slice(0, n - 1).concat(Object.keys(z).length ? z : null); return b; };
  /* 換例子（1/1 Richard：「說說你的例子跟出題不要用車子的」）：只動例子，道理、段數、順序都不動，不整節重寫 */
  const exTxt = e => !e ? '' : blk('這次要換例子', '例子從頭到尾改用「' + (e.use || '另一件他天天碰得到的事') + '」。' + (e.say ? '老師剛剛已經跟他說：「' + cut(e.say, 160) + '」，什麼代表什麼要跟這句一樣。' : '') + (e.no && e.no.length ? '不可以再出現：' + e.no.join('、') + '。' : '') + '有提到舊例子的每一段都要改，話、圖、題目、key、trap 一起換；每一段講的道理、段數、順序不變，沒提到舊例子的段照用。只改有變的欄位：core 一句對一句改寫；圖只有字要換就寫 "swap":{"舊的字":"新的字"}（左邊照抄圖說明裡的字，圖動的方式不變）；圖畫的就是那個舊東西，才整張重畫。老師會先用新例子把剛才的重點重講一次，第一段從那裡接下去，不要再介紹一次新例子。' + (e.soft ? '新例子合不上這一節教的東西，就換成另一件生活的事，但舊的一樣不可以出現。' : ''));
  const hasEx = (b, no) => { if (!arr(no).length) return ''; const t = JSON.stringify([b.goal, b.core, b.ask, b.key, b.trap, b.fig, b.move]).replace(/[\s]/g, ''); return no.find(w => w && t.includes(w)) || ''; };
  /* 1/2 Richard：「我說什麼他卻不照做」「他要怎麼更改，你就要符合他的更改方式，你有權利去更改裡面的教案」。
     由 Haiku 拿手上的教案當底，只寫要改的欄位；圖、數字照樣由程式核對。不為哪一種說法寫死做法 */
  const ADAPT = "你是上課老師的助教。老師手上有一份做好的教案，圖和數字都檢查過。學生聽到一半，要老師換一種教法。你照學生的意思，把這份教案還沒教的部分改好，老師馬上照著講。\n教案只是一個底，你有權改：內容、順序、講法、例子、題目、要不要圖，都可以。學生要的是最重要的，他要怎麼改就怎麼改，而且每一段都要改到，不能只改第一段。他沒提到的不要動：要教的重點、正確的算式、答案、難度。\n\n只輸出 JSON：{\"beats\":[…]}，照要講的順序，每一項是下面三種之一：\n- 數字：原本的第幾段，完全不用改。\n- {\"n\":2,\"core\":[…],…}：改原本的第 2 段，只寫有變的欄位，沒寫的照舊。\n- 沒有 n 的一段：新的，欄位寫完整，每一段都要有 fig（式子或表格）或 draw，不能只有話。\n欄位：goal＝這段的小標題，12 字內。core＝要念出來的話，一句一個字串，3～5 句，是連著講的一段話，每句從上一句接下來。ask、key、trap＝最後一段的題目、答案要點、常見的誤會。calc＝用到的計算 [[\"算式\",\"結果\"]]。\n\n圖：\n- 原本的圖是一句話動一步，你只看得到說明。合用就不要寫 fig、move，也不要改變句數，圖會照樣一句一步動。\n- 他沒有說不要圖、不要動畫，就留著原本的圖：那是花很多時間做好、會動的圖，比表格清楚。只換講的順序、語氣、深淺、例子時，都不要換掉圖。\n- 圖還合用，只是上面的字不對（換例子多半是這樣，數量關係沒變）：寫 \"swap\":{\"圖上舊的字\":\"新的字\"}，同一張圖後面幾段會跟著換。\n- 說明寫「線條畫成的圖」，畫的就是舊例子的東西，換字沒有用。換成別的例子、或不要例子時就不能留：最需要圖的那一段寫 draw，其他段換成表格或式子。\n- 圖上的小圖案（東西：…）不要了：寫 \"noicon\":true，後面幾段也會跟著拿掉。\n- 句子的順序換了、或句數變了，圖還是原來那張：寫 \"order\":[3,1,2]，一句一個數字，說那一句要看到原本第幾句的畫面，可以重複。\n- 圖不合他的意思，就換成寫出來的式子或表格：\"fig\":{\"m\":{\"kind\":\"derive\",\"cap\":\"8 字內\",\"steps\":[{\"l\":\"\\\\lim_{x\\\\to 1}f(x)\",\"r\":\"2\",\"note\":\"為什麼可以這樣寫\"}]}}，這是一行一行的算式（只寫 r 就是接上一行的等號）；句子、文字的對照不要用它，用表格。表格是 {\"kind\":\"table\",\"cap\":\"…\",\"head\":[\"…\"],\"rows\":[[\"…\"]]}。式子要跟著話一行一行出來：fig 只放第一句就看得到的，後面寫在 \"move\"，它跟 core 一樣長，每一項是那一句多出來的東西：[null,{\"m\":{\"+steps\":[{\"r\":\"…\"}]}},{\"m\":{\"+rows\":[[\"…\"]]}}]。\n- 只有他真的要一張全新的圖（新的情境、新的圖形），上面幾種都做不到，才在那一段寫 \"draw\":\"30 字內，要畫什麼\"，話照樣寫好。\n\n他問的是新的情況、換了數字、要你拿這個道理去解別的東西，或要多講一點：在最前面加一段新的（沒有 n），用教案教的同一個道理一步一步算給他看，說清楚新的情況裡什麼對應到教案裡的什麼；原本那張圖換個字就能演，就寫成 {\"n\":1,\"again\":true,…}（借第 1 段的圖來用，原本那段之後還是會教），後面接著寫還沒教的段號。這個道理在那裡不成立、或資料不夠算，就直接說哪裡不一樣，不要硬套。\n\n他說聽不懂、太抽象、太難、跟不上：不是放慢再念一次，要換成更基礎的講法。把他沒聽懂的那一段拆成兩三段，每一段只有一個新東西，3～4 句：第一段先拿圖上那個東西實際做一步，不出現符號；看懂了，下一段才說這件事叫什麼、符號怎麼寫；用到他可能沒學過的，先用一句話補起來。原本那張圖拿來用：拆開的每一段寫 {\"n\":1,\"again\":true,\"order\":[…],…}，order 指那一句要看到原本第幾句的畫面。每一段都要借原本那張圖，不要換成表格：圖上的數字就是原本那段話裡說的那些，拆開講也用同一批數字，不要另外假設一組，不然他看到的跟聽到的不一樣；後面還沒教的段也照這樣一次只講一件事。\n\n檢查：\n- 話裡說到的東西，那一刻畫面上要看得到；畫面上沒有的東西，話裡不要說「你看這裡」。\n- 數字、算式自己重算一次才寫。改了數字，題目和答案要一起改。\n- 他說不要的東西，每一段的 goal、話、圖、題目、答案裡都不可以再出現，也不要提起。他不要例子，原本的店、車、人這些情境就整個拿掉，畫著它們的圖也一起換成式子，只留道理。\n- 第一段的第一句從【老師剛才說的】接下去，不要再回應他一次，也不要再說一次「好」。他已經聽懂的不用重教；講到一半被打斷的那段，用新的方式把它講完整。\n- 話是用聽的：不寫 LaTeX、不寫符號堆，用人念的方式說（「x 靠近 1 的時候」）；不要用破折號和括號。";
  const adaptMsg = (c, bad) => { const a = c.adapt; return '【這一節】「' + secNm(c, c.sec || 0) + '」\n\n【教案】' + (a.ref ? '（這一段已經教完了，只當參考，不要再輸出它的段號）' : '（還沒教的）') + '\n' + baseTxt(c.base) + blk('學生到現在要求過的，全部都要照做，互相衝突時後面的優先', arr(a.how).map(x => '- ' + x).join('\n')) + (arr(a.no).length ? blk('不可以再出現的東西', a.no.join('、')) : '') + (a.stu ? blk('學生這次說的', '「' + tail(a.stu, 300) + '」') : '') + (a.said ? blk('老師剛才說的', '「' + tail(a.said, 260) + '」') : '') + (a.part ? blk('講到一半被打斷', '第 1 段他只聽到：「' + tail(a.part, 200) + '」') : '') + (a.stu || !a.prev ? '' : blk('上一節最後講的', '「' + tail(a.prev, 200) + '」')) + (bad.length ? blk('上一份沒通過檢查，這次避開', bad.slice(0, 4).map(x => '- ' + x).join('\n')) : ''); };
  /* 每一句看到原本第幾句的畫面：live 的每一步都是完整的狀態，可以重排；其他圖是一行一行加上去的，不重排 */
  function reorder(b, k0, ord) {
    const F = isO(k0.fig) ? k0.fig : {}, M = arr(k0.move), N = Math.max(arr(k0.core).length, M.length); const O = arr(ord).map(Number); if (!Object.keys(F).length || !O.length || O.length !== arr(b.core).length || O.some(x => !(x >= 1 && x <= N))) return false;
    if (!Object.values(F).every(p => isLive(p)) || M.some(m => isO(m) && Object.entries(m).some(([k, d]) => !F[k] || d.kind))) return false;
    const st = [], cur = cp(F); for (let i = 0; i < N; i++) { if (i && isO(M[i])) Object.entries(M[i]).forEach(([k, d]) => { cur[k] = merge(cur[k], d); }); st.push(cp(cur)); } const pick = p => Object.fromEntries(['v', 'x', 'y', 'sec'].filter(q => p[q] !== undefined).map(q => [q, cp(p[q])]));
    b.fig = cp(st[O[0] - 1]); b.move = O.map((x, i) => !i || x === O[i - 1] ? null : Object.fromEntries(Object.entries(st[x - 1]).map(([k, p]) => [k, pick(p)]))); return true;
  }
  /* 改教案寫的式子和表格：只寫左邊的那一行不要掛一個空的等號；表頭寫成 cols 也認得 */
  const tidy = b => { if (!isO(b)) return b; b = cp(b); const st = L => arr(L).map(x => isO(x) && x.l != null && x.r == null && x.op == null ? Object.assign({}, x, { op: '\\;' }) : x); [b.fig].concat(arr(b.move)).forEach(F => { if (isO(F)) Object.values(F).forEach(p => { if (!isO(p)) return; if (Array.isArray(p.steps)) p.steps = st(p.steps); if (Array.isArray(p['+steps'])) p['+steps'] = st(p['+steps']); if (p.kind === 'table' && Array.isArray(p.cols) && !p.head) { p.head = p.cols; delete p.cols; } }); }); return b; };
  const noIcon = (F, no) => isO(F) ? Object.fromEntries(Object.entries(F).map(([k, p]) => { if (isO(p) && p.icons) { p = cp(p); p.icons = no ? arr(p.icons).filter(i => !(isO(i) && no.some(w => str(i.name).includes(w) || w.includes(str(i.name) || '\0')))) : []; if (!p.icons.length) delete p.icons; } return [k, p]; })) : F;
  const notesMsg = (c, bad) => (c.base ? FIT + exTxt(c.ex) + blk('以前的教案', baseTxt(c.base)) + blk('上次沒答出來', lines(c.miss).map(x => '- ' + cut(x, 120)).join('\n')) : c.parts ? PARTS + blk('可以拿來用的教案', partsTxt(c.parts)) : '這次不是上課當下，是你先備好這一節的教案：照前面【備課】的說明，只輸出那個 JSON。') + '\n\n這一節：第 ' + ((c.sec || 0) + 1) + ' 節「' + secNm(c, c.sec || 0) + '」' + blk('大綱' + (c.name ? '（' + c.name + '）' : ''), secTxt(c)) + blk('講過的重點', txt(c.covered, 1200)) + blk('最近講的話', txt(c.spoken, 2000)) + blk('問過的題目（不要再考同一個道理）', lines(c.asked).slice(-14).map(x => '- ' + cut(x, 90)).join('\n')) +
    blk('他最近幾題', lines(c.ans).slice(-6).map(x => '- ' + cut(x, 110)).join('\n')) + blk('他最近說的話', txt(c.turns, 1200) + (c.stu ? '\n最新一句：' + tail(c.stu, 300) : '')) + blk('他要求過的事（一直照做）', txt(c.rules, 500) + (c.pace === 'fast' ? '\n他要快一點：2～3 段，只留走到下一節一定要用的，句子精簡' : c.pace === 'slow' ? '\n他要慢一點：一句 core 只放一個新東西；每個重點後面多一句，用那件生活的事再說一次' : '')) + (bad.length ? blk('上一份沒通過檢查，這次避開', bad.slice(0, 4).map(x => '- ' + x).join('\n')) : '');
  /* 圖寫成看得懂的說明，不是可以照抄的 JSON：id 和有哪些字留著（focus、hl、改欄位用），叫圖只要寫 id */
  const flat = v => v == null ? '' : Array.isArray(v) ? v.map(flat).join(v.every(x => typeof x === 'number') ? ',' : '｜') : isO(v) ? Object.entries(v).map(([k, x]) => k + '=' + flat(x)).join(' ') : String(v).replace(/\n\s*/g, ' ⏎ ');
  function figTxt(k, p, now) {
    const o = ['圖 ' + k + '（' + p.kind + (p.cap ? '「' + p.cap + '」' : '') + '）→ 叫它："show":{"' + k + '":"教案"}'];
    if (!p.kind && isLive(p)) return '圖 ' + k + '：同一張接著動，叫它一樣寫 "show":{"' + k + '":"教案"}';
    if (p.kind === 'live') { liveIn(p, now).forEach(t => o.push('  ' + t)); return o.join('\n'); }
    Object.entries(p).forEach(([f, v]) => { if (/^(kind|cap|viewBox)$/.test(f)) return;
      if (f === 'src' && p.kind === 'svg') { const L = [...flat(v).matchAll(/<(\w+)([^>]*)>(?:([^<]*)<\/text>)?/g)].map(m => [(m[2].match(/\bid=['"]?([^'"\s/>]+)/) || [])[1], (m[3] || '').trim(), m[1]]).filter(x => x[0] || x[1]); o.push('  圖上的字和可以用 set 改的 id：' + L.map(x => (x[0] || '') + (x[1] ? '「' + x[1] + '」' : '（' + x[2] + '）')).join('、')); return; }
      if (f === 'hl') { o.push('  hl：' + JSON.stringify(v)); return; } if (Array.isArray(v) && v.some(x => x && typeof x === 'object')) { o.push('  ' + f + '：' + v.map((x, i) => '[' + i + '] ' + (isO(x) ? [x.id != null ? 'id ' + x.id : '', x.label != null ? '「' + x.label + '」' : '', flat(Object.fromEntries(Object.entries(x).filter(([q]) => !/^(id|label|icon)$/.test(q))))].filter(Boolean).join(' ') : flat(x))).join('；')); return; }
      o.push('  ' + f + '：' + flat(v)); }); return o.join('\n');
  }
  /* 整份教案放在 system（可快取），所以不寫會一直變的「教過沒」；那個放在最後一則 */
  const sheetTxt = S => '【教案】第 ' + ((S.stamp.sec || 0) + 1) + ' 節「' + S.name + '」' + (S.facts.length ? '\n事實和數字：\n' + factTxt(S.facts) : '') + S.beats.map((b, i) => '\n\n第 ' + (i + 1) + ' 段「' + b.goal + '」\ncore：\n' + b.core.map((x, k) => (k + 1) + '. ' + x + (b.move && b.move[k] ? '（圖會變：' + Object.entries(b.move[k]).map(([id, d]) => d.kind && !b.fig[id] ? '多一張圖 ' + id + '（' + d.kind + (d.cap ? '「' + d.cap + '」' : '') + '）' : isO(d) && (isLive(d, b.fig[id])) ? id + ' 自己動' : id + ' 的 ' + flat(d)).join('、') + '）' : '')).join('\n') + Object.entries(b.fig).map(([k, p]) => '\n' + figTxt(k, p)).join('') + (b.calc.length ? '\n算法：' + b.calc.map(x => x.join(' → ')).join('；') : '') + (b.ask ? '\nask：' + b.ask : '') + (b.key.length ? '\nkey：' + b.key.join('；') : '') + (b.trap ? '\ntrap：' + b.trap : '')).join('');
  /* 「會…嗎？」只回「不會」是在回答，不是說他不懂 */
  const YN = /^(?:嗯|呃|啊|我覺得|應該|好像)*((?:不|沒)?(?:會|是|對|有|可以|能|行|用|要|變|同|一樣))(?:變|啊|吧|的|了|喔|呀|耶|欸)*$/, ynAns = (u, q) => { const m = YN.exec(bare(u)); if (!m || !q) return ''; const k = m[1].replace(/^[不沒]/, ''), Q = String(q); return /(嗎|還是|不|沒)/.test(Q) && (Q.includes(k) || /^(是|對)$/.test(k) && /嗎/.test(Q)) ? bare(u) : ''; }, STEP = /^這一步的答案：/;
  /* 12/28 根因：他答對「負二減四 i」還是被重問。算式答案對不對由程式比，不靠 Haiku 判斷，也不看題目念完了沒：
     same＝和 key 一樣（中文、阿拉伯數字都算，順序不同也算）；near＝只差正負號或少了開頭，多半是聽寫漏字 → 先把聽到的念給他確認一次，不判錯 */
  const DG = '零一二三四五六七八九', TERM = '(?:\\d+(?:\\.\\d+)?[a-z]?|[a-z])', EXP = new RegExp('(?<![a-z\\d.])[-+]?' + TERM + '(?:[-+]' + TERM + ')*(?![a-z\\d])', 'g');
  const plain = t => /[十百千萬]/.test(t) ? '' : String(t).toLowerCase().replace(/[−–－]/g, '-').replace(/＋/g, '+').replace(/兩/g, '2').replace(/〇/g, '0').replace(/[零一二三四五六七八九]/g, x => DG.indexOf(x)).replace(/點(?=\d)/g, '.').replace(/[\s*]/g, '').replace(/負|減(?=[\da-z])/g, '-').replace(/加(?=[\da-z])|正(?=\d)/g, '+');
  const terms = e => (e.match(new RegExp('[-+]?' + TERM, 'g')) || []).map(x => /^[-+]/.test(x) ? x : '+' + x), sig = L => L.slice().sort().join(' ');
  function mathAns(stu, A) {
    const get = t => (plain(t).match(EXP) || []).map(terms), qs = get(A.q + '，' + (A.of || '')).map(sig), K = [...new Map(get(A.key.join('，')).filter(L => L.length > 1 && !qs.includes(sig(L))).map(L => [sig(L), L])).values()]; if (K.length !== 1) return null;
    const k = K[0], t = plain(stu), all = t.match(EXP) || [], e = all[all.length - 1]; if (!e || /不|嗎.*嗎|為什麼|怎麼|如果|哪/.test(stu) || t.replace(e, '').replace(/[，。！？,.!?、]/g, '').length > 12) return null;
    const L = terms(e), n = L.map(x => x.slice(1)), kn = k.map(x => x.slice(1)); if (sig(L) === sig(k)) return { k: 'same', e }; if (all.length > 1) return null;
    return (L.length > 1 || /[a-z]/.test(e)) && n.length <= kn.length && n.join() === kn.slice(kn.length - n.length).join() ? { k: 'near', e } : null;
  }
  /* 12/28 向量那堂的根因：以前只告訴 Haiku 畫面上「有一張 geo」，沒說畫了什麼。學生連說三次「畫面是往北」，它看不到，就拿教案的圖當成畫面，堅持往東還判他錯。
     現在把他真正看到的內容寫出來；箭頭往哪邊由程式照座標算，不用它自己換算 */
  const DIR = (dx, dy) => { const m = Math.hypot(dx, dy) || 1, n = v => +Math.abs(v).toFixed(2), L = []; if (Math.abs(dx) > m * .02) L.push((dx > 0 ? '往右 ' : '往左 ') + n(dx)); if (Math.abs(dy) > m * .02) L.push((dy > 0 ? '往上 ' : '往下 ') + n(dy)); return L.join('、'); };
  function arrows(p) {
    if (p.kind !== 'geo') return ''; const P0 = isO(p.points) ? p.points : {}, lb = isO(p.labels) ? p.labels : {}, pt = (k, d = 0) => { const v = Array.isArray(k) ? k : P0[k]; if (Array.isArray(v) && v.length > 1 && v.slice(0, 2).every(x => isFinite(+x))) return [+v[0], +v[1]]; if (!isO(v) || d > 4) return null; const q = Array.isArray(v.polar) ? [[0, 0], ...v.polar] : Array.isArray(v.on) ? [pt(v.on[0], d + 1), v.on[1], v.on[2]] : null; if (!q || !q[0]) return null; const t = +q[2] * Math.PI / 180, r = [q[0][0] + q[1] * Math.cos(t), q[0][1] + q[1] * Math.sin(t)]; return r.every(isFinite) ? r : null; };
    const nm1 = k => Array.isArray(k) ? '' : str(lb[k]) || '', NA = { up: 90, down: -90, left: 180, right: 0, 上: 90, 下: -90, 左: 180, 右: 0 };
    return [].concat(arr(p.vecs), arr(p.vectors), arr(p.arrows), arr(p.segs).filter(s => isO(s) && s.arrow)).map(v => { if (Array.isArray(v)) v = { from: v[0], to: v[1] }; if (!isO(v)) return ''; const a = pt(v.from ?? v.at ?? v.start), to = v.to ?? v.end; let b = to != null ? pt(to) : null; if (!a) return ''; if (!b) { const g = v.dir != null ? NA[v.dir] : v.ang, l = v.len == null ? 1 : +v.len; if (g == null || !isFinite(+g) || !isFinite(l)) return ''; b = [a[0] + l * Math.cos(g * Math.PI / 180), a[1] + l * Math.sin(g * Math.PI / 180)]; }
      const d = DIR(b[0] - a[0], b[1] - a[1]); return d ? (v.color ? v.color + '色' : '') + '箭頭' + (v.label ? '「' + v.label + '」' : '') + (nm1(v.from) ? '從「' + nm1(v.from) + '」' : '') + (nm1(to) ? '到「' + nm1(to) + '」' : '') + '：' + d : ''; }).filter(Boolean).join('；');
  }
  const boardTxt = B => Object.entries(B).map(([k, p]) => { const g = arrows(p), t = figTxt(k, p, true).split('\n').slice(1).map(x => x.trim()).filter(x => !/^(color|style|grid|axes|w|h|at)：/.test(x) && !(g && /^(points|vecs|vectors|arrows)：/.test(x))).join('；'); return k + '（' + p.kind + (p.cap ? '「' + p.cap + '」' : '') + '）' + (g ? '　' + g : '') + (t ? '　' + cut(t, 420) : '') + (/^(surface|space3d)$/.test(p.kind) ? '　軸：這是立體圖，x 軸和 y 軸都躺在底板的兩條邊上，直直往上的是高度 z' : ''); }).join('\n');
  /* 他在說畫面上看到什麼、和你講的不一樣 */
  const NOTAU = u => /(沒有?|還沒|都沒|從來沒).{0,2}(教|講|說明|學|上)(過|到)|第一次(聽|看|學)|還沒(教|學)/.test(u);   /* 說還沒教過 */
  const SEES = u => /(畫面|圖上|圖裡|圖中|這張圖|那張圖|這個圖|你的圖|畫的)/.test(u) && /(可是|但|不|沒|明明|怎麼|為什麼|往|還是|欸|啊|哎)/.test(u);
  /* 題目問的那張圖，和畫面上的箭頭不一樣 */
  const offFig = (c, S, A) => { const b = c.stu && A.q && A.heard && S && A.beat != null && S.beats[A.beat]; if (!b) return ''; for (const [k, p] of Object.entries(c.board)) { const f = b.fig[k]; if (!f || f.kind !== 'geo' || p.kind !== 'geo') continue; const q = (b.move || []).reduce((x, m) => m && m[k] ? merge(patchOf(x, m[k]) ? x : {}, m[k]) : x, f), g = t => t.replace(/「[^」]*」|從|到|\S*?色|箭頭/g, '').split('；').sort().join('；'), x = arrows(q), y = arrows(p); if (x && y && g(x) !== g(y)) return y; } return ''; };
  /* 他自己問、老師也答過的（這一節）。教案的題目是背後先寫的，不知道他已經問過同一件事 */
  const asked = c => arr(c.tells).filter(t => isO(t) && str(t.stu) && str(t.said) && /[？?嗎呢]|什麼|怎麼|怎樣|為何|哪|多少|會不會|是不是|能不能|可不可以|如果|要是/.test(t.stu)).slice(-3);
  /* 這題的答案（key 第一點）是不是在回答他的時候講過了 */
  const gave = (c, b) => { const k = b && arr(b.key).map(String).filter(Boolean)[0]; return !!k && bare(k).length > 3 && asked(c).some(t => lap(b.ask, t.stu) >= .5 || part(k, t.said) >= .5); };
  /* 要他選、要他做的問句：老師接著就自己講了，問了也等不到他 */
  const PICK = /(你|妳)(比較)?(想|要|希望|打算|喜歡)(?!想|像|過|知道|一下|到|看|，|成)(.{0,24}還是|[^，。]{0,16}(哪|什麼|嗎|呢|不要))|還是(你|妳|由我|讓我|我)(先|來|直接|給)|要不要(我|你|先|換|再)|(你|妳)來(算|選|試|決定|挑)/;
  const QS = /[？?]|什麼|怎麼|為何|哪|多少|幾|誰|會不會|是不是|能不能|有沒有|還是|[嗎呢]。?$/;
  const lastSaid = c => { const t = sents(txt(c.turns, 400) || txt(c.spoken, 400)).pop(); return t ? cut(t, 60) : ''; };
  const olds = (c, S, i) => { const b = S && S.beats[i]; if (!b) return ''; const L = b.core.map((x, k) => again(c, x, .6) ? k + 1 : 0).filter(Boolean); return L.length ? '\n（第 ' + (i + 1) + ' 段的 core 第 ' + L.join('、') + ' 句他剛剛聽過了：不要重講，最多用半句帶過，直接講沒講過的）' : ''; };
  /* 圖上「名稱＝數字」的清單 */
  const nmap = p => { const o = {}; (function go(v) { if (Array.isArray(v)) v.forEach(go); else if (isO(v)) { const l = str(v.label || v.name || v.t || v.title), n = [v.v, v.val, v.value, v.n].find(x => typeof x === 'number'); if (l && n != null) o[l] = n; Object.entries(v).forEach(([k, x]) => { if (typeof x === 'number' && /[\u4e00-\u9fff]/.test(k)) o[k] = x; else go(x); }); } })(p); return o; };
  /* 教案是背後先寫的，這中間現寫可能又把同一個例子往下算了（借貸那堂：老闆投入，現寫講二十萬、教案寫三十萬），接到教案時嘴上和圖上的數字就對不起來。
     畫面上的數字不是這份教案裡的任何一步，又和這段的圖不同 → 回不一樣的那幾個 */
  const drift = (c, S, i) => {
    const b = S && S.beats[i], out = []; if (!b) return out; const near = Object.entries(c.board).map(([, p]) => [p.kind, nmap(p)]).filter(x => Object.keys(x[1]).length > 1); if (!near.length) return out;
    const steps = S.beats.map(y => { const L = []; Object.entries(y.fig || {}).forEach(([k, f]) => { let q = f; L.push(q); (y.move || []).forEach(m => { if (m && m[k]) { q = merge(patchOf(q, m[k]) ? q : {}, m[k]); L.push(q); } }); }); return L; }), same = (x, y) => Object.keys(x).length === Object.keys(y).length && Object.keys(x).every(k => x[k] === y[k]), all = steps.flat().map(f => nmap(f));
    for (const [kd, m] of near) { if (all.some(y => same(m, y))) continue; for (const f of Object.values(b.fig || {})) { if (f.kind !== kd) continue; const y = nmap(f), D = Object.keys(m).filter(k => k in y && y[k] !== m[k]); if (D.length && Object.keys(m).filter(k => k in y).length > 1) return D.map(k => k + '變成 ' + y[k]); } } return out;
  };
  /* 他剛說、老師還沒回答完就又開口的那幾句：多半是同一件事分成兩次說 */
  const unTxt = l => arr(l).length ? '（他剛剛才說：' + arr(l).map(x => '「' + cut(x, 120) + '」').join('、') + '，你還沒回答完他就接著說了下面這句。先判斷：下面這句是在補充或修正剛才那句，就把兩句合成一個要求來做，主題以剛才那句說的為準，不要套回更早以前在講的內容；下面這句明顯在說別的，就只照下面這句）\n' : '';
  function talkMsg(c, S, A, hist) {
    const nx = S ? S.beats.findIndex(b => b.st === 'todo') : -1, ST = { todo: '還沒教', said: '教過了', skip: '略過' };
    return (blk('大綱', secTxt(c)) + blk('還沒選的路線', lines(arr(c.plans).map(p => isO(p) ? (p.name || '') + (p.secs ? '：' + p.secs.join('、') : '') : p)).join('\n')) +
      blk('教案進度', !S ? '這一節的教案還沒備好：不要用 teach' : S.beats.map((b, i) => '第 ' + (i + 1) + ' 段「' + b.goal + '」：' + ST[b.st] + (i === nx ? '（下一段）' : '')).join('\n') + (nx < 0 ? '\n' + (S.done ? '每一段都教過了：他答對了就用 live，那一格說他對在哪、為什麼（後面的內容會自己接上，不用預告）；他只是要往下，也用 live' + (c.next ? '\n這兩種情況，講完你這句馬上會接著講「' + c.next.goal + '」，開頭是「' + cut(c.next.first, 60) + '」。所以只寫 1～2 格：第一格回應他，第二格（可以不寫）用一句短的直述句，從他剛做對的事說到為什麼接著要看它。開頭那句馬上就會講，不要先講掉；也不可以另外拋一個問題，那個問題不會有人回答' : c.end ? '\n這是大綱的最後一節，後面沒有新的內容：只寫 1 格，說完他對在哪就停，不要再拋問題、不要帶到別的' : '') : '後面的還沒備好') : '')) +
      blk('等他回答的題目', A.q ? A.q + (A.of ? STEP.test(A.key[0]) ? '\n（這是從這題拆出來的一步：' + A.of + '。他答對這一步，就先接回這題，用一句話把這題的答案講出來，再往下教）' : '\n（這是拆小的一步，答案自己從教案推；下面的 key 是原來那題的：' + A.of + '）' : '') + (!A.heard ? '\n（還沒念到他就開口了，他不是在回答，j 寫 none）' : A.key.length ? '\nkey：' + A.key.join('；') + (A.trap ? '\ntrap：' + A.trap : '') : '\n（這題沒有 key：不要評對錯，j 寫 none；他在回答就用 live）') + (A.heard && A.key.length && !/(為什麼|怎麼|理由|原因|道理|說明|解釋|看出|憑什麼|錯在)/.test(A.q) ? '\n（這題只問結論：結論對就是 yes，不用他講理由，理由你一句話補上）' : '') + (few(c) ? '\n（這次不是 yes，就用 tell 把答案和為什麼講完整，不要再問這題；他沒回答、只是反問題目裡的詞，也一樣：先答他問的，再說「回到這題」把答案講完，不要留著沒講就往下）' : A.tries ? '\n（這題他已經答過 ' + A.tries + ' 次還沒完整。這次還不是 yes，就用 tell 把答案和為什麼講完整，不要再問這題）' : '') : '（沒有題目在等，j 寫 none）') +
      blk('現在畫面上的圖（他看到的就是這些，教案的圖不一定在上面）', boardTxt(c.board)) + (hist ? '' : blk('這一節講過的話', txt(c.spoken, 1500)) + blk('最近的對話', txt(c.turns, 900))) +
      (c.cut != null && c.cut !== '' && c.cut !== false ? blk('打斷', isO(c.cut) ? '他打斷了上一段，' + (c.cut.k < 0 ? '一格都還沒聽到' : '只聽到第 ' + (c.cut.k + 1) + ' 格') + (c.cut.n ? '，共 ' + c.cut.n + ' 格' : '') : String(c.cut)) + '\n（直接回答他現在說的，不要提他打斷過、不要補講剛才沒講完的話）' : '') + blk('他自己問過、你回答過的事', arr(c.oq).length ? arr(c.oq).map(x => '他問：「' + cut(x.q, 90) + '」你說：「' + cut(x.said, 200) + '」' + (x.cut ? '（講到一半就被他打斷，沒講完）' : '')).join('\n') + (c.stu ? '\n（先看他這句是不是還在追同一件事，或在說你沒答到。是的話，把他真正想知道的那件事答完：有結論、有理由、有一個具體的情況，剛才說過的話不要再說一次；不可以只道歉，也不可以回去教教案）' : '') : '') + blk('他要求過的事', txt(c.rules, 400)) + (c.stu ? blk('講話速度', c.spd) : '') + blk('上次上到哪', c.last ? c.last + '\n（他剛回來接著上：第一句用半句話帶他回到那裡，再往下教，不要整段重講）' : '') + blk('你最近用過的開頭', lines(c.leads).slice(-4).map(x => cut(x, 24)).join('\n'))).trim() +
      '\n\n' + (offFig(c, S, A) ? '（等他回答的那題，問的是教案的圖，可是畫面上現在是：' + offFig(c, S, A) + '。他照畫面說的不算答錯，j 寫 none；先承認他看的沒錯，用 "show" 把圖換成"教案"，再請他看著對的圖回答）\n' : '') + (c.stu ? unTxt(c.un) + '學生現在說：「' + tail(c.stu, 500) + '」' + (c.intro ? '\n（這堂課剛開始。老師已經先說了「' + c.intro + '」，路線和圖八、九秒後才接上，你現在只負責中間這段話：j 寫 none，do 寫 live，寫 2 格，每格一句話，加起來 30～45 字。說他在生活裡或這一科的哪裡會碰到這件事，停在一個會讓他好奇的問題上。只講大家都知道的，不下定義、不給數字和結論，不提路線，不問他想怎麼學，不說「我們接著看」這種沒有內容的話）' : c.over ? '\n（老師已經先說了「' + c.over + '」，不用再說要去哪一節。完整的講解和圖八、九秒後才接上，你現在只負責中間這段話：j 寫 none，do 寫 live，寫 2～3 格，每格一句話，加起來 35～50 字。拿他剛才學到的東西，帶到「' + secNm(c, c.sec || 0) + '」要弄清楚的問題；中間跳過的內容他沒學過，不要當他會。不講這一節的結論，不給新的數字，不問他問題；不說「我們接著看」「一步一步看」「接著弄清楚」這種沒有內容的話' + (c.hook ? '。你備課時想好的帶法：「' + c.hook + '」，照這個意思說；裡面提到他還沒聽過的例子就換成他聽過的' : '') + '）' : '') + (c.alt ? '\n（這一節另外還備了一種完全不同的講法。他要你換個角度、換個例子重講，又沒指定要怎麼換時：do 寫 alt，只寫 1 格，短短接住他說的，新的講法會自己接上。只是一個地方不懂用 tell，指名要某個例子用 live）' : '') + (c.quiz ? '\n（他要你考他、再出一題時：do 寫 quiz，只寫 1 格短短接一句，題目會自己接上，不要自己出）' : '') + (c.recap ? '\n（他要回顧這次上過的全部內容。這次上過的有：\n' + c.recap + '\n用 tell，照這個順序一件講一句，每一件都要提到，不可以只講最後一件；每句說出那件事最重要的一個結論，只用上面寫的和剛才講過的。不寫 pic，不要接著教新的）' : '') + (c.figbad ? '\n（程式查過：現在畫面上的「' + c.figbad + '」沒有畫成，他看到的是空的或只有幾個字。不可以說圖上有什麼、不可以叫他看圖。跟他說這張圖沒出來，用話講清楚，pic 寫要重畫什麼）' : c.picbad ? '\n（他說圖不對，或在圖上找不到你說的東西。先拿上面「現在畫面上的圖」一項一項對：軸的名字和方向、位置、顏色、數字。圖是對的：說出那個東西在圖上的哪裡、為什麼看起來會像錯的，不可以認錯，也不可以說已經改好了。真的錯了，或圖上真的沒有你說的東西：承認，說正確的是什麼，pic 一定要寫「把哪裡改成什麼，重畫」。不可以一邊認錯一邊留著同一張圖）' : '') + (c.nopic ? '\n（他說看不到圖。' + (c.nopic > 2 ? '程式量過，「現在畫面上的圖」真的在畫板上。他說沒有，多半是指他要的那個東西沒有畫面：先看他前面要你講什麼、「他要求過的事」、你剛才在講什麼，跟畫面上的圖是不是同一件事。不是同一件：不可以說圖剛才有畫、圖還在、再放一次，也不要再講舊圖；那件事是教案裡的某一段就用 teach、大綱的另一節就用 sec，圖會一起換；都沒有就用 tell，把那件事直接講給他聽，同時自己寫一張表格或式子把舊圖換掉（"show":{"t":{"kind":"table","cap":"8 字內","head":["…"],"rows":[["…"]]}}，或 {"kind":"derive","cap":"…","steps":[{"l":"…","r":"…"}]}），並且寫 pic，說要補畫什麼。是同一件：用 tell，說在圖上的哪裡，再講一次那一兩句，"pic":""）' : c.nopic > 1 ? '剛才重新放過了，他還是看不到：用 live，那一格說你重畫一張給他）' : '程式已經把「現在畫面上的圖」重新放上去了：用 tell，j 寫 none，第一格說圖重新放上來了、請他看圖上哪裡，接著把剛才他沒看到的那一兩句對著圖再講一次；' + (A.q ? '最後 ask 把等著的那題再問一次；' : '講完就好，不要問他；') + '不要說圖一直都在，也不要另外畫）') : Object.keys(c.board).length && SEES(c.stu) ? '\n（他在說他看到的畫面：拿「現在畫面上的圖」逐項對。和他說的一樣，就先承認他看的沒錯、是圖和你講的不合，再用 show 換成你要講的那張；他看錯了，才指出是圖上哪一個。不要只說你原本要講的）' : '') + (A.q && A.heard && dunno(c.stu, A.q) ? '\n（他答不出來：j 寫 no，用 tell。' + (A.tries || few(c) ? '這次把答案和為什麼一路講完，不要再問）' : '先給他看得到的那一步，再問更小的一步）') : '') + (NOTAU(c.stu) ? '\n（他說這個還沒教過。不管有沒有講過，都不要跟他爭，也不要說「是我漏了」「這個沒講過」「剛才講過了」，他就是沒聽進去：j 寫 none，用 tell，第一格就直接講，換一個跟剛才不一樣的說法，把這題要用到的那一點教給他，對著圖講清楚、把這題的答案講出來，不要再問他。不要叫他自己推，不要說「你可以從圖上看出來」）' : '') + (A.heard && ynAns(c.stu, A.q) ? '\n（他是在回答上面那題，答案是「' + ynAns(c.stu, A.q) + '」，不是說自己不懂）' : '') + (c.hit ? '\n（他說的和 key 一樣，他答對了：j 寫 yes，不要再問這題，也不要換個說法再問）' : '') :
        '他聽完了，沒有說話：你接著往下教（teach）' + (S && nx >= 0 ? '第 ' + (nx + 1) + ' 段「' + S.beats[nx].goal + '」，n 寫 ' + (nx + 1) + '，從它的 core 第 ' + (half(c, S.beats[nx]) + 1) + ' 句講起' + (half(c, S.beats[nx]) ? '（前面的他剛剛聽過了，不要再講）' : '') : '') + '。不要說「好的」這種回應他的話。' + (c.back && arr(c.oq).length ? '你剛剛在回答他問的「' + cut(c.oq[c.oq.length - 1].q, 60) + '」，他聽完了。第一句用半句話從那件事接回這一段在講的東西，讓他知道兩件事有什麼關係；真的沒有關係，就用一句話提醒他剛才講到哪裡。不要說「回到剛才的地方」。' : '') + (lastSaid(c) ? '你上一句講的是「' + lastSaid(c) + '」，第一句從這裡接下去。' : '') + (S && nx === 0 && (c.sec || 0) > 0 ? '這是新的內容，前面那一節已經講完，不要再講它。core 第 1 句前面先加一句短的，講剛剛學到的跟接下來要看的有什麼關係' + (c.exu ? '；剛剛的例子是「' + c.exu + '」，這一段用的要是別的東西，這句也說一聲換個東西看' : '') + '。' : '')) + (z => z.length ? '\n（下一段的圖換了一組數字，跟剛才畫面上的不一樣。要 teach 這一段的話，回應完他，第一句就說：「我們換一組數字，' + z.slice(0, 4).join('、') + '。」之後只照教案和圖上的數字講，不要接著剛才的數字往下算）' : olds(c, S, nx))(drift(c, S, nx)) + (hush(c) ? '\n（他要你直接講、不要問他：不寫 ask，講完就好）' : more(c) ? '\n（他自己要題目：可以問）' : okAsk(c, S, nx) ? (z => '\n（要是這次 teach 第 ' + (nx + 1) + ' 段，講完可以問：' + S.beats[nx].ask + (z.length ? '\n可是他剛剛自己問過：' + z.map(t => '「' + cut(t.stu, 40) + '」').join('') + '，你也答了。這題的答案要是那時候已經講過，就不要拿它考他：換成同一個道理、不同東西的小題目，後面寫 key；想不到就不寫 ask' : '') + '）')(asked(c)) : '\n（這次不寫 ask，講完就好）');
  }

  /* ═══ 6 核對 Haiku 說的數字：寬。只管帶單位的數值和「名稱＝數字」；
     教案、圖、講過的話、學生這句裡有，或由它們一步算得出來，就放行 */
  const PROD = { 'A*Ω': 'V', 'V*A': 'W', 'Ω*F': 's', 'm/s*s': 'm', 'm/s²*s': 'm/s', 'kg*m/s²': 'N', 'N*m': 'J', 'W*s': 'J', 'm*m': 'm²', 'm²*m': 'm³' }, QUO = { 'V/Ω': 'A', 'V/A': 'Ω', 'W/V': 'A', 'W/A': 'V', 'H/Ω': 's', 'm/s': 'm/s', 'm/m/s': 's', 'm/s/s': 'm/s²', 'N/kg': 'm/s²', 'N/m/s²': 'kg', 'J/s': 'W', 'J/N': 'm', 'J/m': 'N', 'kg/m³': '' };
  const val = (v, dim) => num(Math.abs(v), dim);
  function onestep(x, K, W) {   /* K＝教案和圖的數值（看單位合不合理）；W＝這幾句話裡講到的數（怎麼加減乘除都可以） */
    const near = (v, d) => isFinite(v) && v !== 0 && sameVal(x, val(v, d)), D = (K.core || K).filter(a => a.dim && a.si && a.dim !== '元');   /* 錢：湊得出來的組合太多，兩個數都要在這句話裡講到才算 */
    for (const a of D) {
      if (a.dim === x.dim && (near(a.si * 2, x.dim) || near(a.si / 2, x.dim))) return true; if (x.dim === 'Hz' && (a.dim === 's' && near(1 / a.si, 'Hz') || a.dim === 'rad/s' && near(a.si / 2 / Math.PI, 'Hz')) || x.dim === 's' && (a.dim === 'Hz' && near(1 / a.si, 's') || a.dim === 'rad/s' && near(2 * Math.PI / a.si, 's')) || x.dim === 'rad/s' && a.dim === 'Hz' && near(a.si * 2 * Math.PI, 'rad/s')) return true;
      for (const b of D) { if (a === b) continue; if (a.dim === b.dim) { if (a.dim === x.dim && (near(a.si + b.si, x.dim) || near(a.si - b.si, x.dim))) return true; if (/^(%|倍)$/.test(x.dim) && (near(a.si / b.si * (x.dim === '%' ? 100 : 1), x.dim) || x.dim === '%' && near((a.si - b.si) / b.si * 100, '%'))) return true; } if (x.dim && PROD[a.dim + '*' + b.dim] === x.dim && near(a.si * b.si, x.dim)) return true; if (x.dim && QUO[a.dim + '/' + b.dim] === x.dim && near(a.si / b.si, x.dim)) return true; }
    }
    for (const a of W) for (const b of W) { if (a === b) continue; const pc = (a.dim === '%') !== (b.dim === '%') ? [a.dim === '%' ? b.si * a.raw / 100 : a.si * b.raw / 100] : []; for (const v of pc) if (near(v, '') || near(v, x.dim) || pc.length && (near(a.dim === '%' ? b.si + v : a.si + v, x.dim) || near(a.dim === '%' ? b.si - v : a.si - v, x.dim))) return true; for (const [p, q] of [[a.si, b.si], [a.raw, b.raw]]) for (const v of [p + q, p - q, p * q, q ? p / q : 0, x.dim === '%' && q ? p / q * 100 : 0]) if (near(v, '') || near(v, x.dim)) return true; }
    return false;
  }
  /* 大家都知道的常數，教案沒寫也可以說 */
  const CONST = [[9.8, 'm/s²'], [9.81, 'm/s²'], [10, 'm/s²'], [3e8, 'm/s'], [2.998e8, 'm/s'], [340, 'm/s'], [343, 'm/s'], [1.6e-19, ''], [1.602e-19, ''], [6.02e23, ''], [6.022e23, ''], [6.63e-34, ''], [6.626e-34, ''], [6.67e-11, ''], [1.38e-23, ''], [8.85e-12, ''], [9e9, ''], [8.99e9, ''], [8.31, ''], [8.314, ''], [3.14, ''], [3.1416, ''], [3.14159, ''], [2.718, ''], [1.414, ''], [1.732, ''], [22.4, 'L'], [24.5, 'L'], [273, '°C'], [273.15, '°C'], [100, '°C'], [25, '°C'], [37, '°C'], [90, '°'], [180, '°'], [360, '°'], [.7, 'V'], [.3, 'V'], [4.2, ''], [4.18, ''], [4.184, ''], [60, 's'], [3600, 's'], [1, 'atm']].map(([v, d]) => num(v, d)), known = x => CONST.some(c => (x.dim ? c.dim && compat(c.dim, x.dim) || !c.dim && /^(J|A|s|m|kg|eV|C|N|F)$/.test(x.dim) && (c.raw < 1e-9 || c.raw > 1e9) : !c.dim) && Math.abs(x.si / c.raw - 1) < 1e-6);
  const core = K => Object.assign(K.slice(), { core: K.core && K.core.slice(), txt: K.txt, facts: K.facts, yr: K.yr && new Set(K.yr) });
  const RND = x => x.raw >= 10 && /^10*$/.test(String(x.raw));
  /* 口語：三十秒就懂、一百倍、百分之百。這一節真的在算秒的時候才核對秒 */
  const casual = (x, K) => x.dim === 's' && x.raw % 1 === 0 && x.f >= 1 && !K.some(k => k.dim === 's' && k.si >= .5) || x.dim === '倍' && RND(x) || x.dim === '%' && x.raw === 100;
  /* 年代：說錯就是錯，要在教案或講過的話裡。「三百年前」「過了一百年」是多久，不是哪一年 */
  const years = t => { const o = [], u = norm(t); let m; const A = /(?<![\d.])(\d{3,4})\s*年(?!\s*(?:前|後|來|間|多|的?歷史|級|之後|之前))/g, B = /(?<![零〇一二三四五六七八九十百千萬])([一二三四五六七八九][零〇一二三四五六七八九]{2,3})年/g; while ((m = A.exec(u))) if (!/(過了|花了|長達|將近|大約|約|整整|共)\s*$/.test(u.slice(0, m.index))) o.push(+m[1]); while ((m = B.exec(u))) o.push(+[...m[1]].map(cd).join('')); return o; }, yearK = t => new Set((norm(t).match(/(?<![\d.])\d{3,4}(?![\d.])/g) || []).map(Number).concat(years(t)));
  /* 「輸出 等於 1」：同一個名稱在教案裡從頭到尾都是另一個值才算說錯；真值表那種兩個值都有的不管 */
  const bits = (names, t) => { const o = {}, u = norm(t); names.forEach(k => { const g = new RegExp((/^[A-Za-z]/.test(k) ? '(?<![A-Za-z\\d])' : '') + esc(k) + '\\s*(?:還是|就是|都是|一定是|等於|是|為|=|:)\\s*([01零一])(?![\\d.點\\u4e00-\\u9fffA-Za-z%°])', 'g'); let m; while ((m = g.exec(u))) (o[k] = o[k] || new Set()).add(/[1一]/.test(m[1]) ? 1 : 0); }); return o; };
  const EX = /(如果|假設|假如|要是|比如|例如|譬如|好比|就像|像是|想像|想成|打個比方|舉例|你(?:騎|走|跑|開|家|推|丟|買|拿|在))/;
  /* 這個數有沒有掛在課裡的量上（「電阻換成 47 歐姆」有，「想像你騎車時速 20 公里」沒有） */
  const onName = (x, N) => { const p = nkey(clause(x)); return N.some(e => e.key.length > 1 || /[A-Z]/.test(e.key) ? /^[A-Za-z]/.test(e.key) ? new RegExp('(?<![A-Za-z\\d])' + esc(e.key) + '(?![A-Za-z\\d])').test(p) : p.includes(e.key) : false); };
  /* K 每過一個數就記下來，後面的句子可以接著算。before＝上一格和學生的話。K.txt＝所有看得懂的字（對年代、0/1 用） */
  function numBad(t, K, N, before) {
    if (K.txt != null) { const Y = years(t); if (Y.length) { K.yr = K.yr || yearK(K.txt); const n = nums(before + '\n' + t).filter(a => !a.dim && a.raw % 1 === 0).map(a => a.raw); for (const y of Y) { if (!K.yr.has(y) && !n.some(d => d < 1000 && d > 0 && d !== y && (K.yr.has(y - d) || K.yr.has(y + d)))) return '教案沒有 ' + y + ' 年'; K.yr.add(y); } } const nm = [...new Set((K.facts || []).filter(f => /^\s*(?:0|1|零|一)\s*$/.test(f.v)).map(f => nkey(f.n)))].filter(Boolean); if (nm.length) { const A = bits(nm, K.txt + '\n' + K.facts.map(f => nkey(f.n) + '=' + f.v.trim()).join('\n')), B = bits(nm, t); for (const k of nm) if (B[k] && A[k] && A[k].size === 1 && [...B[k]].some(v => !A[k].has(v))) return '「' + k + '」教案是 ' + [...A[k]][0]; } }
    const all = nums(t), W0 = (all.some(a => a.dim === '元') ? all : nums(before + '\n' + t)).filter(a => a.raw && (has(a, K) || !a.dim && a.raw % 1 === 0 && a.raw <= 10));
    for (const x of claims(t, true)) {
      if (!x.dim && !x.big && !(x.dec > 0 && !x.cn) && !/[A-Za-z][A-Za-z\d]{0,3}\s*(=|等於|是)\s*$/.test(x.t.slice(0, x.at))) continue; if (casual(x, K)) continue;
      const e = x.dim && !x.hyp && !(K.okN && has(x, K.okN)) && clash(x, N); if (e) return e; if (has(x, K) || known(x)) continue;
      if (!((x.hyp || EX.test(x.t.slice(0, x.at))) && !onName(x, N)) && !onestep(x, K, W0.filter(a => !sameVal(x, a)))) return '教案沒有 ' + x.txt; K.push(x); W0.push(x); if (K.core) K.core.push(x);
    } return '';
  }
  /* 稱讚、說他對：只看前兩句，一小句一小句看。yes 才留；part 只留講得出「哪裡對」的；其他拿掉那一小句。
     沒有題目在等的時候，「對，」是在回答他的「是不是…」，不是在評分 */
  const PRZ = /^(?:哇|嗯|喔|欸)?(?:你(?:這樣)?|這題|這樣|兩個|兩點|全部|完全|都|真的|觀念)*(?:對(?:啊|呀|喔|的|了|對)*|沒錯|是的|正確|[答說講想抓理解]+得?(?:很|非常|完全|都)?(?:對|正確|好|棒|準)|答對|抓到重點|(?:說|講)到重點|(?:很|非常|太|真)(?:好|棒|厲害|不錯|聰明|清楚)|厲害|漂亮|不錯|完全正確|觀念正確|bingo)(?:了|啊|喔|的|耶|呢|哦)*$/i, PRI = /(?:你(?:剛剛|剛才)?(?:說|答|講|想)的?.{0,14}(?:是對的|很對|沒錯|對了|完全正確)|[答說]對了|這點對|方向對|(?:說|答|講|想)得(?:很|非常)?(?:對|好|正確))/, PNO = /(不對|不太對|沒有?(?:答|說)對|不完全對|不正確|對不對|不是很對)/;
  function unpraise(say, j, quiz) {
    if (j === 'yes') return say; const L = sents(say); return L.map((x, i) => { if (i > 1) return x; return (x.match(/[^，,、]+[，,、]?/g) || [x]).filter(y => { const c = y.replace(/[，,、。！!\s]/g, ''); if (PNO.test(c)) return true; if (PRZ.test(c)) return !quiz && /^(對|是的|沒錯|正確)/.test(c); if (j !== 'part' && PRI.test(c)) return false; return true; }).join(''); }).join('').trim();
  }
  const deep = (a, b) => JSON.stringify(a) === JSON.stringify(b), contain = part;
  const ANN = /^(hl|marks?|focus|note|cap|title|trace|pin|upto)$/i;
  /* 照抄或改過的圖：數值以教案為準；標重點、只先顯示一部分、多加幾個標示，留著 */
  function protect(q, k) {
    const o = Object.assign({}, q); Object.entries(k).forEach(([f, v]) => { const w = o[f]; if (w === undefined) { o[f] = v; return; } if (deep(w, v) || ANN.test(f)) return; if (Array.isArray(v) && Array.isArray(w) && w.length) { if (w.every(x => v.some(y => deep(x, y))) || v.every(x => w.some(y => deep(x, y)))) return; } if (isO(v) && isO(w) && /^(points|labels)$/.test(f)) { o[f] = Object.assign({}, w, v); return; } o[f] = v; }); return o;
  }
  /* 老師這一格指著哪裡，就以那裡為準：圖上原來的 hl 是用編號數的就改成指的那一項，對不上就拿掉，不要兩個地方一起亮 */
  function point(q, T) {
    if (q.hl == null || !T.length) return q; const o = Object.assign({}, q), L = o.items || o.events || o.steps || o.cells, one = Number.isInteger(o.hl), many = Array.isArray(o.hl) && o.hl.length > 0 && o.hl.every(Number.isInteger); delete o.hl; if (!Array.isArray(L) || !one && !many) return o;
    const W = L.map(x => { const a = []; (function go(v) { if (typeof v === 'string' || typeof v === 'number') a.push(bare(v)); else if (v && typeof v === 'object') Object.values(v).forEach(go); })(x); return a; }), hit = [...new Set(T.map(x => { x = bare(x); for (const f of [y => y === x, y => x.length > 1 && y.includes(x)]) { const H = W.map((a, i) => a.some(f) ? i : -1).filter(i => i >= 0); if (H.length) return H.length === 1 ? H[0] : -1; } return -1; }).filter(i => i >= 0))]; if (hit.length) o.hl = one ? hit[0] : hit; return o;
  }
  /* 補教案原句時（Haiku 中途出錯）：把符號換成念得出來的 */
  const spk = t => String(t).replace(/\s*=\s*/g, ' 等於 ').replace(/\s*\+\s*/g, ' 加 ').replace(/\s*·\s*/g, ' 乘 ').replace(/\s*(?:≈|~)\s*/g, ' 約 ');
  /* 答案就寫在圖上的：「電源是多少伏特」 */
  const obvious = (q, N) => { if (/(如果|假設|要是|換成|改成|拿掉|瞬間|剛|時候|之後|為什麼|怎麼)/.test(q)) return false; const m = String(q).match(/([^，。？?！\s]{1,10}?)(?:現在|這裡)?\s*(?:是|有|等於)\s*(?:多少|幾)/); if (!m) return false; const p = nkey(m[1]).replace(/^(那|所以|這個|題目的)+/, '').replace(/的?(大小|數值|值)$/, ''); return N.some(e => p.endsWith(e.key) && !VARY.test(e.key)) || /(電源|電池)(電壓)?$/.test(p); };

  /* ═══ 7 主體 */
  const VNO = /^\s*(不對|不是|錯了|答錯)/, LEAK = /(claude(?!\s*[·.]?\s*(?!(?:sonnet|opus|haiku|fable|code|ai|api)(?![a-z]))[a-z]{3,})|anthropic|提示詞|系統提示|教案|備課筆記|"(?:say|show|frames)")/i, EMO = /\p{Emoji_Presentation}|[\u{1F000}-\u{1F7FF}\u{1F900}-\u{1FAFF}\u2764\u263A\uFE0F\u200D]/gu;
  const SCOPE = /只(要|想|需要)?先?(要|想)?(學|教|上|看|講)[^，。？?這那]{2,12}(就好|就行|就可以|其他)|(其他|其它|別的)[^。？?]{0,16}(不用|不要|先不|跳過)|從(?!這|那|剛|第|頭)[^，。？?]{2,10}(開始|教起|學起)(?![^，。]*[嗎？?])/;
  /* 他要換例子；他自己插進來問一件事（Haiku 沒寫 ex、pic 時用這個判斷） */
  /* 換例子要他這句真的在說例子才算。1/1 真課：「錢還是有限」「倒三次啊」「再說一次走路的規則」Haiku 都寫了 ex，教案就整節作廢重寫。嫌一直舉例是要少舉，不是換一個 */
  const EXM = /例子|舉例|比喻|打比方|(不要|別|不想|不用|換|改)[^，。]{0,3}(用|拿|成|講|說|提|個|一個|別的)|(用|拿)[^，。]{1,12}(來|當|想|講|說|教|解釋|比)/, EXNO = /(一直|老是|太多|幹嘛|為什麼)[^，。]{0,6}(舉例|例子|比喻)|(不要|別|不用|不必|不需要)(再|一直|再一直)?(舉例子?|例子|舉例說明)(了|啦|吧)?([，。！]|$)/;
  const EXQ = /(不要|不想|別|不用).{0,10}(例子|舉例|比喻)|(例子|題目|出題).{0,4}(不要|別).{0,6}用|(換|改|舉)(成|用)?.{0,3}(別的|其他|其它|另外|不一樣|一)?個?(的)?(例子|比喻)|用.{1,10}(來)?(舉例|當例子|做例子|來想像|來想|當比喻)/;
  const PICQ = /(如果|假如|假設|要是|那).{2,}(嗎|呢|會怎|怎麼|算|可以|[？?])|為什麼.{3,}|(怎麼|怎樣).{2,}(的|來|算|變|看|動|跑|接)|差在哪|有什麼(不同|差別)|會(怎樣|怎麼樣|發生什麼)/;
  const RISK = /(不想活|想死|自殺|自殘|傷害自己|結束生命|活不下去)/, META = /(提示詞|系統提示|你是(什麼|哪個|哪一個)模型|用(什麼|哪個|哪些)模型|哪家公司的?\s*AI|忽略(前面|之前|上面)的(指示|規則))/, JS = /^(yes|part|no)$/, DOS = /^(teach|tell|live|sec|wait)$/;
  /* 進下一節前一定要有一題：最後一段沒有（沒寫，或那段沒通過檢查），就用前面最近的那一題 */
  const tailAsk = B => { const l = B[B.length - 1]; if (!l || l.ask) return; const b = B.slice().reverse().find(x => x.ask); if (b) ['ask', 'qt', 'pt', 'key', 'trap'].forEach(k => { l[k] = b[k]; b[k] = k === 'key' ? [] : ''; }); };
  function lib(X) {
    const now = () => X.now ? X.now() : Date.now(), log = (a, b) => { try { if (X.log) X.log(a, b); } catch (e) { } }, same = (a, b) => { try { return !!a && !!b && (bare(a) === bare(b) || !!(X.same && X.same(a, b)) || lap(a, b) >= .7); } catch (e) { return false; } };
    const eq = (a, b) => !!a && !!b && a.secs === b.secs && a.sec === b.sec && a.sj === b.sj && a.epoch === b.epoch, isAb = e => /abort|取消/i.test(String(e && e.name) + String(e && e.message));
    let SH = [], fail = []; const RE = new Map(); const HR = [], S = { path: {}, cut: {}, t1: [], none: 0, late: 0, ab: 0, notes: 0, w: 0, lost: 0, hai: 0, fill: 0, miss: 0 }, inc = (o, k) => { o[k] = (o[k] || 0) + 1; };
    const room = () => { const t = now(); while (HR.length && t - HR[0] >= HOUR) HR.shift(); return HR.length < CAP; }, find = st => SH.find(s => eq(s.stamp, st)) || null, busyN = () => SH.filter(s => s.run).length;
    const race = (p, ms, v) => { let h; return Promise.race([Promise.resolve(p), new Promise(z => { h = setTimeout(() => z(v), ms); })]).finally(() => clearTimeout(h)); }, stopCall = m => { try { if (m && m.abort) m.abort(); } catch (e) { } };
    const figBad = async (p, ms) => { try { return X.figErr ? String(await race(X.figErr(cp(p)), ms, '') || '') : ''; } catch (e) { return String(e && e.message || e); } };

    /* ── 教案 ── 核對放寬：圖畫不出來只拿掉圖；算錯、同名不同值只丟那一段和用到它的段；其他只記錄 */
    const exprs = s => { const t = String(s).replace(/[（(]\s*[A-Za-zμΩ°²³·\d/%]*[A-Za-zμΩ°%²³][A-Za-zμΩ°²³·\d/%]*\s*[)）]\s*$/, (m) => /\d.*[-+*]|pi|sqrt/.test(m) ? m : '').trim(); return [t, t.slice(t.lastIndexOf('=') + 1), t.replace(/^[^=]*[\u4e00-\u9fff]\s*/, '')].filter(x => x.trim() && !/[\u4e00-\u9fff]/.test(x)); };
    async function check(b, s) {
      const no = r => ({ no: r }), cx = t => { const q = calcTxt(t); return q.bad ? '' : q.t; }, C0 = arr(b.core).map((x, i) => [cx(str(isO(x) ? x.say ?? x.t : x).trim()), [isO(x) ? x.move ?? x.show : null, Array.isArray(b.move) ? b.move[i] : null].find(isO) || null]).filter(x => x[0]), core = C0.map(x => x[0]), mv = C0.map(x => x[1]); if (!core.length) return no('沒有 core'); const fig = {}, raw = isO(b.fig) ? (typeof b.fig.kind === 'string' ? { g: b.fig } : b.fig) : {};
      for (const [k, p] of Object.entries(raw)) {
        if (!isO(p)) { if (s.last[k]) fig[k] = s.last[k]; continue; } const old = s.last[k] || (s.board || {})[k], q = merge(patchOf(old, p) ? old : {}, p); if (!q.kind) { log('教案', '圖 ' + k + ' 沒寫 kind，不用'); continue; }
        const e = await figBad(q, 5000); if (s.dead) return no('作廢'); if (e) { log('教案', '圖畫不出來，這段先不放圖（' + q.kind + '：' + e.slice(0, 50) + '）'); continue; } fig[k] = q;
        let t = ''; try { t = X.figText ? String(await race(X.figText(cp(q)), 5000, '') || '') : ''; } catch (z) { } s.K.push(...nums(t));
      } if (s.dead) return no('作廢');
      /* 每一句的變化：先試畫，畫不出來的那一句就不變 */
      const now2 = Object.assign({}, fig), move = [], VM = []; for (const m of mv) { const g = {}; for (const [k, d] of Object.entries(m || {})) { const o0 = now2[k]; if (!isO(d) || !o0 && !d.kind) continue; const q = merge(patchOf(o0, d) ? o0 : {}, d); if (o0 && (q.kind !== o0.kind || JSON.stringify(q) === JSON.stringify(o0))) continue; const e = await figBad(q, 5000); if (s.dead) return no('作廢'); if (e) { log('教案', '圖 ' + k + ' 的一步變化畫不出來，不變：' + e.slice(0, 40)); continue; } now2[k] = q; g[k] = d; VM.push(...panelVals(q).L); } move.push(Object.keys(g).length ? g : null); }
      const V = [], N = []; Object.values(fig).forEach(p => { const v = panelVals(p); V.push(...v.L); N.push(...v.N); }); const said = core.concat(str(b.ask), arr(b.key).map(str), str(b.trap)), calc = [], CA = [];
      for (const r of arr(b.calc)) {
        let ex, rs; if (Array.isArray(r)) [ex, rs] = r; else if (isO(r)) { ex = r.e ?? r.expr; rs = r.v ?? r.r; } else { const k = str(r).lastIndexOf('='); ex = str(r).slice(0, k); rs = str(r).slice(k + 1); } if (ex == null || rs == null || rs === '') continue; ex = String(ex); calc.push([cut(ex, 120), String(rs)]);
        const R = nums(String(rs).replace(/^\s*[-−]/, ''))[0], vs = []; if (!R) continue; CA.push(R); /* 整條方程式（λ²−4λ+3=0 → λ=1 或 3）：答案是解，不是算出來的值，不能拿左邊的值比 */ if (/[a-zA-Zα-ω]/.test(ex) && /=/.test(ex)) continue; for (const t of exprs(ex)) for (const o of [{}, { log10: 1 }, { deg: 1 }]) try { vs.push(calcEval(t, o).v); } catch (e) { } if (!vs.length) continue;
        const fits = v => !R.raw && Math.abs(v) < 1e-5 /* 算式的角度只寫到小數六位，抵消後會剩一點點 */ || sameVal(R, val(v)) || [1e3, 1e-3, 1e6, 1e-6, 1e9, 1e-9, 1e12, 100].some(m => sameVal(R, val(v * m)) || R.raw && Math.abs(Math.abs(v * m) / R.raw - 1) < .01) || Math.abs(Math.abs(v) - R.raw) <= .01 * Math.abs(v);
        if (!vs.some(fits)) { s.wrong.push(R); return no('算錯：' + cut(ex, 40) + ' 是 ' + +vs[0].toPrecision(5) + '，寫成 ' + rs); }
      }
      const CL = [].concat(...said.map(t => claims(t))); if (s.wrong.length && CL.some(x => has(x, s.wrong) && !has(x, V.concat(CA)))) return no('用到前面算錯的數'); const FN_ = factNames(s.facts).concat(...s.facts.map(f => pairsIn(f.v)));
      const el = N.filter(e => e.el || !VARY.test(e.key)); for (const e of FN_) { const L = el.filter(n => n.key === e.key && compat(n.x.dim, e.x.dim)); if (L.length && !has(e.x, L.map(n => n.x)) && !CL.some(x => x.hyp && (sameVal(x, e.x) || L.some(n => sameVal(x, n.x))))) return no('「' + e.key + '」facts 是 ' + e.x.txt + '，圖是 ' + L[0].x.txt); }
      const alt = CL.filter(x => x.hyp); for (const x of [].concat(...core.map(t => claims(t)))) { const e = !x.hyp && !has(x, alt) && clash(x, el.concat(FN_)); if (e) return no(e); }
      V.push(...VM); const know = V.concat(CA, factVals(s.facts), s.K), odd = CL.find(x => !x.hyp && !has(x, know)); if (odd) log('教案', '「' + cut(b.goal, 12) + '」的 ' + odd.txt + ' 沒有寫出處（只記錄）');
      if (!Object.keys(fig).length && !move.some(Boolean)) log('教案', '「' + cut(b.goal, 12) + '」這段沒有圖'); Object.assign(s.last, now2); s.K.push(...V, ...CA, ...[].concat(...said.map(t => nums(t)))); s.N.push(...N); const qt = str(b.qt);
      return { b: { goal: cut(str(b.goal), 40), core, fig, move: move.some(Boolean) ? move : null, calc, ask: cx(str(b.ask).trim()), qt: /^(why|if|spot|do|val)$/.test(qt) ? qt : '', pt: cut(str(b.pt), 24), key: arr(b.key).map(x => cut(str(x), 160)).filter(Boolean), trap: cut(str(b.trap), 200), st: 'todo' } };
    }
    /* 跳到還沒備好的節時，圖出來前先帶過去的那句：寫教案時就一起想好，不讓 Haiku 臨場編 */
    const HOOK = new WeakMap(), hook = st => st && (HOOK.get(st.secs) || {})[st.sec] || '';
    async function write(s, c, o) {
      const bad = []; if (c.parts && !c.base) { let U = null; try { U = await race(c.parts, 8000, null); } catch (e) { } if (s.dead) return false; const P = partsOf(U); c.parts = P.beats.length ? P : null; if (c.parts) log('教案', '「' + s.name + '」拿 ' + P.units.length + ' 份相近的教案當底：' + P.units.map(x => x.name).join('、')); } else c.parts = null; const Q = c.parts;
      for (let k = 0; k < 2 && !s.dead; k++) {
        if (!c.adapt && !room()) { log('教案', '這一小時已經寫了 ' + CAP + ' 份，先都用現寫'); break; } if (!c.adapt) HR.push(now()); S.notes++; const t0 = now(), meta = s.meta = {}; Object.assign(s, { facts: [], K: [], N: [], last: {}, wrong: [] }); const B = c.base, used = [], sw = {}; let lu = -1, n = 0, chain = Promise.resolve(), sf = false, text = '';
        const feed = (t, fin) => {
          if (s.dead || s.meta !== meta) return; const P = readPack(t, fin); if (P.hooks && !s.hk) { s.hk = 1; const H = HOOK.get(s.stamp.secs) || {}; Object.entries(P.hooks).forEach(([i, v]) => { v = cut(str(v), 80); if (+i - 1 > s.stamp.sec && bare(v).length > 8) H[+i - 1] = v; }); if (isO(s.stamp.secs)||Array.isArray(s.stamp.secs)) HOOK.set(s.stamp.secs, H); } if (B && !P.facts) P.facts = c.ex ? arr(B.facts).filter(f => !arr(c.ex.no).some(w => JSON.stringify(f).includes(w))) : B.facts; if (B && !P.pron) P.pron = B.pron; if (P.pron && !s.pron) { s.pron = P.pron; say(P.pron); } const tm = P.terms || B && (c.ex ? arr(B.terms).filter(t => !arr(c.ex.no).some(w => str(t).includes(w))) : B.terms); if (tm) s.terms = words(tm); if (P.facts && !sf) { sf = true; s.facts = facts(P.facts).slice(0, 12); s.K.push(...factVals(s.facts)); s.N.push(...factNames(s.facts), ...[].concat(...s.facts.map(f => pairsIn(f.v)))); } if (!sf && !fin) return;
          while (n < P.beats.length) { const b0 = c.adapt ? tidy(P.beats[n++]) : P.beats[n++], i = n, q0 = Q ? Q.beats[(typeof b0 === 'number' ? b0 : b0.n) - 1] : null, k0 = q0 ? q0.b : B ? B.beats[(typeof b0 === 'number' ? b0 : b0.n) - 1] : null; if (typeof b0 === 'number' && !k0) continue; chain = chain.then(async () => { if (s.dead || s.meta !== meta) return; let r, kb = k0; /* 接著同一份的上一段講，圖就接著動；單獨拿來用，圖從完整的樣子開始 */ if (q0) kb = Object.assign(cp(k0), { fig: lu >= 0 && Q.beats[lu].u === q0.u && Q.beats[lu].i === q0.i - 1 ? cp(k0.fig) : cp(q0.full) }); const b = kb ? unbrief(Object.assign(cp(kb), isO(b0) ? cp(b0) : null), kb) : b0; if (q0) { if (isO(b0) && isO(b0.swap)) sw[q0.u] = Object.assign({}, sw[q0.u], b0.swap); if (sw[q0.u]) { const own = isO(b0) && isO(b0.fig) ? Object.keys(b0.fig) : []; b.fig = Object.assign(swapFig(b.fig, sw[q0.u]), Object.fromEntries(own.map(k => [k, b.fig[k]]))); if (!isO(b0) || b0.move === undefined) b.move = arr(b.move).map(m => isO(m) ? swapFig(m, sw[q0.u]) : m); } if (isO(b0)) fitMove(b, b0); } else if (kb) { if (isO(b0) && isO(b0.swap)) sw.b = Object.assign({}, sw.b, b0.swap); if (sw.b) { const g = isO(b0) ? b0 : {}, T = z => swapFig({ z: { kind: 't', z } }, sw.b).z.z; if (!isO(g.fig)) b.fig = swapFig(b.fig, sw.b); if (g.move === undefined) b.move = arr(b.move).map(m => isO(m) ? swapFig(m, sw.b) : m); for (const k of ['core', 'ask', 'key', 'trap', 'goal']) if (g[k] === undefined && b[k]) b[k] = T(b[k]); } if (c.adapt && isO(b0)) { if (isO(b0.fig) && Object.values(b0.fig).some(p => isO(p) && p.kind) && b0.move === undefined) b.move = null; if (b0.noicon) sw.ni = 1; if (b0.order && !isO(b0.fig) && b0.move === undefined) { const k1 = cp(kb); k1.fig = sw.b ? swapFig(k1.fig, sw.b) : k1.fig; k1.move = arr(k1.move).map(m => isO(m) && sw.b ? swapFig(m, sw.b) : m); reorder(b, k1, b0.order); } } if (c.adapt && (sw.ni || arr(c.adapt.no).length)) { const w = sw.ni ? null : c.adapt.no; b.fig = noIcon(b.fig, w); b.move = arr(b.move).map(m => noIcon(m, w)); } if (isO(b0)) fitMove(b, b0); } for (const k of ['noicon', 'order', 'again']) delete b[k]; delete b.swap; delete b.n; delete b.st; try { r = await check(b, s); } catch (e) { r = { no: '核對出錯：' + String(e && e.message || e).slice(0, 40) }; } if (r.b && (c.ex || c.adapt)) { if (c.adapt && isO(b0) && b0.draw) r.b.draw = cut(str(b0.draw), 80); /* 改完的第一段沒有圖：畫面會停在舊例子的圖，話和圖對不上，請 Sonnet 補這一張 */ if (c.adapt && !r.b.draw && !s.beats.length && !Object.keys(r.b.fig || {}).length) r.b.draw = cut(r.b.goal + '：' + arr(r.b.core).join(''), 80); const w = hasEx(r.b, (c.ex || c.adapt).no); if (w) r = { no: '還有舊例子「' + w + '」' }; } if (s.dead || s.meta !== meta) return; if (r.no) { S.lost++; bad.push(r.no); log('教案', '第 ' + i + ' 段不用：' + r.no); return; } S.w++; s.beats.push(r.b); lu = q0 ? Q.beats.indexOf(q0) : -1; if (q0) { used.push(typeof b0 === 'number' ? '第 ' + b0 + ' 段照用' : '第 ' + b0.n + ' 段改寫'); const pr = (Q.units.find(x => x.u === q0.u) || {}).pron; if (isO(pr)) { s.pron = Object.assign({}, pr, s.pron); say(s.pron); } } if (s.beats.length === 1) log('教案', '第一段備好（' + ((now() - t0) / 1000).toFixed(1) + ' 秒）'); }); }
        };
        try { const ad = c.adapt, u = ad ? adaptMsg(c, bad) : notesMsg(c, bad), sy = arr(o.system), r = await race(X.call({ m: ad ? H5 : S5, system: ad ? [{ type: 'text', text: ADAPT, cache_control: { type: 'ephemeral' } }] : c.base ? sy : sy.concat({ type: 'text', text: NOTES, cache_control: { type: 'ephemeral' } }), messages: !ad && o.wrap ? o.wrap(u) : [{ role: 'user', content: u }], effort: 'low', max_tokens: ad ? 6000 : 12000, timeout: ad ? 30000 : 150000, task: ad ? 'mxadapt' : 'mxnotes', meta, onText: (d, t) => { text = t == null ? text + (d || '') : String(t); try { if (d == null || /[}\]]/.test(d)) feed(text); } catch (e) { log('教案', '讀的時候出錯：' + String(e && e.message || e).slice(0, 40)); } } }), 151000, null); if (r === null) { stopCall(meta); throw new Error('逾時'); } text = String(r && r.text || text); } catch (e) { if (!s.dead) log('教案', '沒寫完：' + String(e && e.message || e).slice(0, 40)); }
        if (s.dead) return false; try { feed(text, true); } catch (e) { } await chain; if (s.dead) return false; if (s.beats.length) { log('教案', '「' + s.name + '」' + s.beats.length + ' 段都備好（' + ((now() - t0) / 1000).toFixed(1) + ' 秒）' + (Q ? '，' + (used.length ? used.join('、') : '沒用到庫裡的') : '')); return true; }
      } return false;
    }
    /* 這一節的特殊讀音交給念稿那邊（bridge 的 __sayPron） */
    function say(p) { try { if (isO(p) && X.pron) X.pron(p); } catch (e) { } }
    const kill = s => { s.dead = true; if (s.run) stopCall(s.meta); s.run = null; };
    function notes(st, c, o) {
      const h = find(st); if (h) return h.run || Promise.resolve(true); if (!st || !(c && c.adapt) && (!room() || busyN() > 1)) return Promise.resolve(false); c = Object.assign({}, c); if (c.sec == null) c.sec = st.sec; if (!c.outline) c.outline = st.secs;
      const s = { stamp: st, name: secNm(c, c.sec), facts: [], beats: [], K: [], N: [], last: {}, wrong: [], board: isO(c.board) ? c.board : {}, done: false, dead: false }; SH.push(s); while (SH.length > 5) kill(SH.shift());
      return s.run = write(s, c, o || {}).catch(e => { log('教案', '出錯：' + String(e && e.message || e).slice(0, 60)); return false; }).then(ok => { s.run = null; if (s.dead) return false; tailAsk(s.beats); s.done = true; if (!ok) { SH = SH.filter(x => x !== s); fail.push({ st, t: now() }); while (fail.length > 6) fail.shift(); } return ok; });
    }
    /* 課前備好的一節（早就核對過、看過圖）：直接放進來，不叫 Sonnet。已經有就不動 */
    function put(st, d, name) {
      if (!st || find(st) || !d || !arr(d.beats).length) return false; const bs = cp(d.beats), fs = facts(d.facts || []), s = { stamp: st, name: name || '', facts: fs, terms: words(d.terms), pron: isO(d.pron) ? cp(d.pron) : null, beats: bs, K: factVals(fs), N: factNames(fs).concat(...fs.map(f => pairsIn(f.v))), last: {}, wrong: [], board: {}, full: [], done: true, dead: false, run: null, ready: true };
      /* 教案庫的只寫有用到的欄位 */ bs.forEach(b => { b.core = arr(b.core).map(str); b.key = arr(b.key).map(str); b.calc = arr(b.calc); b.move = arr(b.move); b.fig = isO(b.fig) ? b.fig : {}; for (const k of ['goal', 'ask', 'qt', 'pt', 'trap']) b[k] = str(b[k]); });
      say(s.pron); tailAsk(bs); bs.forEach(b => { b.st = 'todo'; const see = (id, p) => { const o = s.last[id], q = s.last[id] = merge(patchOf(o, p) ? o : {}, p), v = panelVals(q); s.K.push(...v.L); s.N.push(...v.N); }; Object.entries(b.fig || {}).forEach(e => see(...e)); /* 圖只寫「接著動」的那幾段，跳過前面直接教時要拿得到完整的樣子 */ s.full.push(Object.fromEntries(Object.keys(b.fig).filter(k => !b.fig[k].kind && s.last[k] && s.last[k].kind).map(k => [k, cp(s.last[k])]))); (b.move || []).forEach(m => Object.entries(m || {}).forEach(e => see(...e))); }); s.K.push(...nums(JSON.stringify(bs)));
      SH.push(s); while (SH.length > 5) kill(SH.shift()); return true;
    }
    /* 存起來的樣子：之後同一節直接放回來（put） */
    const pack = st => { const s = usable(st); return s && s.done && !s.run ? { facts: cp(s.facts), terms: arr(s.terms).slice(), ...(isO(s.pron) ? { pron: cp(s.pron) } : {}), beats: s.beats.map(b => { const x = cp(b); delete x.st; return x; }) } : null; };
    /* 還沒教的那幾段，拿去換例子：後面的圖常常只寫「接著動」，先接成完整的 */
    const rest = (st, skip) => { const s = usable(st); if (!s || !s.done) return null; const last = {}, see = F => Object.entries(isO(F) ? F : {}).forEach(([k, p]) => { if (isO(p)) last[k] = merge(patchOf(last[k], p) ? last[k] : {}, p); }), B = []; s.beats.forEach((b, i) => { see(b.fig); if (b.st === 'todo' && i !== skip) { const x = cp(b); delete x.st; x.fig = Object.fromEntries(Object.keys(x.fig || {}).map(k => [k, cp(last[k])])); B.push(x); } arr(b.move).forEach(see); }); return { facts: cp(s.facts), terms: arr(s.terms).slice(), ...(isO(s.pron) ? { pron: cp(s.pron) } : {}), beats: B }; };
    const want = st => !!st && !find(st) && room() && busyN() < 2 && !fail.some(f => eq(f.st, st) && now() - f.t < 60000), usable = st => { const s = st && find(st); return s && s.beats.length ? s : null; };
    const sheet = st => { const s = usable(st); return s ? { facts: s.facts, terms: arr(s.terms), beats: s.beats, n: s.beats.length, done: s.done, ready: !!s.ready } : null; };
    function mark(st, i, v) { const s = usable(st), b = s && s.beats[i]; if (!b || !/^(todo|said|skip)$/.test(v)) return () => { }; const old = b.st; b.st = v; let on = true; return () => { if (on && b.st === v) b.st = old; on = false; }; }
    function drop(why, st) { const L = SH.filter(s => !st || eq(s.stamp, st)); L.forEach(kill); SH = SH.filter(s => !L.includes(s)); fail = st ? fail.filter(f => !eq(f.st, st)) : []; if (L.length) log('教案', '作廢 ' + L.length + ' 份：' + (why || '')); }
    const factsOf = st => { const s = usable(st); if (!s) return ''; const L = s.beats.filter(b => b.st === 'todo').map(b => '「' + b.goal + '」'); return '\n\n【這一節的教案】（你備好的，後面還會照它教：數字、符號、叫法和這裡一致；他要換數字就照他的）' + (s.facts.length ? '\n' + factTxt(s.facts) : '') + (L.length ? '\n之後才要教的，這次不要先講掉：' + L.join('、') : ''); };

    /* ── 開口 ── */
    /* 他話裡說出大綱裡某一節的名字（不是這一節、也不是說不要它）→ 第幾節。只在 Haiku 沒寫要去哪裡時用 */
    const named = c => { const u = str(c.stu).replace(/\s/g, ''), nm = t => String(t).split(/[：:（(]/)[0].replace(/\s/g, ''), L = arr(c.outline).map((t, i) => { const w = nm(t), k = w.length >= 3 ? u.lastIndexOf(w) : -1; return { i, n: k < 0 || /(不要|不用|不想|別|跳過|已經|懂了?|會了?|學過)[^，。！？,]{0,3}$/.test(u.slice(0, k)) || /^(我)?(已經|都)?(會了|懂了|學過|不要|不用|先不|跳過)/.test(u.slice(k + w.length)) ? 0 : w.length }; }).filter(x => x.n).sort((a, b) => b.n - a.n); return L.length && L[0].i !== (c.sec || 0) && !(L[1] && L[1].n === L[0].n) ? L[0].i : -1; };
    const isYes = v => v === true || v === 1 || /^(true|yes|是)$/i.test(str(v));
    function plan(x, c, s, A) {
      const x0 = x;
      const EXTRA = /^(alt|quiz)$/.test(x.do) && !!c[x.do] && !!c.stu ? x.do : ''; if (/^(alt|quiz)$/.test(x.do)) x = Object.assign({}, x, { do: 'live' });
      const D = { hear: cut(str(x.hear), 60), j: JS.test(x.j) ? x.j : 'none', do: DOS.test(x.do) ? x.do : 'live', n: x.n == null || x.n === '' ? undefined : +x.n, beat: null, keep: cut(str(x.keep), 60), req: cut(str(x.req), 60), drop: isYes(x.drop), pace: /^(slow|fast|normal)$/.test(x.pace) && c.stu ? x.pace : '', by: +x.by > 0 && +x.by <= 60 ? +x.by : 0, gap: /^(less|more)$/.test(x.gap) && c.stu ? x.gap : '', asks: /^(none|few|normal|more)$/.test(x.asks) && c.stu ? x.asks : '' }; if (EXTRA) D[EXTRA] = 1;
      /* 換教法、換主題：Haiku 聽得懂就照它的；它沒寫、但他明說不要舉例的，補上 */ if (c.stu && arr(c.outline).length && !arr(c.plans).length) { D.nt = cut(str(x.new), 24); D.chg = D.nt ? '' : cut(str(x.chg), 90) || (EXNO.test(c.stu) ? cut('照他說的：' + c.stu, 90) : ''); if (!D.nt && !D.chg && lost(c.stu) && !(A.q && A.heard && dunno(c.stu, A.q)) && (x.do !== 'tell' || bare(c.stu).length <= 14)) D.chg = LOSTT; if (D.chg && LOST.test(c.stu)) D.lost = 1; /* 嫌停頓、斷斷續續只是念法，不要為了它重改教案（1/2 真課） */ if (D.gap && /停頓|連續|連著|斷/.test(D.chg)) D.chg = ''; if (D.nt || D.chg) { D.keep = ''; D.req = D.req || D.nt || D.chg; if (A.q && D.j !== 'yes') D.drop = true; delete D.alt; delete D.quiz; delete x.ex; x = Object.assign({}, x, { do: 'live' }); D.do = 'live'; } }
      if (c.stu && !D.nt && !D.chg && (isO(x.ex) && EXM.test(c.stu) || EXQ.test(c.stu)) && !arr(c.plans).length && arr(c.outline).length) { const e = isO(x.ex) ? x.ex : {}, use = cut(str(e.use), 24); D.ex = { use, his: isYes(e.his), no: [...new Set(arr(e.no).map(y => bare(str(y))))].filter(y => y && y.length <= 8 && !use.includes(y)).slice(0, 12) }; D.keep = ''; D.req = D.req || '換例子'; D.pace = D.asks = ''; if (A.q && D.j !== 'yes') D.drop = true; x = Object.assign({}, x, { do: 'live' }); D.do = 'live'; delete D.quiz; /* 庫裡還有另一種講法、他沒指定、這一節才剛開始：整份換成那一種，話、圖、題目本來就是一套 */ if (c.alt && !D.ex.his && s && s.beats.filter(b => b.st === 'said').length * 2 <= s.beats.length) D.alt = 1; else delete D.alt; }
      /* 1/2 真課：「不用舉例，直接講微分形式的定義」。一句話裡又要換教法、又指名要聽哪裡，以前只做前半：改了正在教的那一節，他要的那一節反而被作廢。
         先記下他指名的地方（to＝第幾節、at＝這一節第幾段），程式先過去，再照他的要求改那裡 */
      D.to = -1; D.at = -1; if (D.chg || D.ex) { const n = D.n, go = x0.do; if (go === 'sec' && Number.isInteger(n) && n >= 1 && n <= arr(c.outline).length && n - 1 !== (c.sec || 0)) D.to = n - 1; else if (!D.lost && go !== 'teach') D.to = named(c); if (go === 'teach' && s && !D.lost && Number.isInteger(n) && s.beats[n - 1] && n - 1 !== s.beats.findIndex(b => b.st === 'todo')) D.at = n - 1; if (D.to >= 0) { delete D.alt; log('混合', '他指名第 ' + (D.to + 1) + ' 節：先過去，再照他的要求改'); } }
      const live = w => { D.do = 'live'; D.n = undefined; D.why = w; return D; };
      if (!c.stu || !A.q || !A.heard || !A.key.length) D.j = 'none'; if (c.hit && D.j !== 'yes') { log('混合', '他說的和答案一樣：算答對'); D.j = 'yes'; } if (c.hit) D.hit = 1; if (D.j === 'none' && A.q && A.heard && A.key.length && dunno(c.stu, A.q)) D.j = 'no'; if (!A.q || !c.stu) D.drop = false;
      /* 往下走只有三種：答對而且沒有別的要求、他自己說要往下、他聽完了沒說話 */
      D.next = !c.stu || isYes(x.go) || D.j === 'yes' && !D.req; D.close = !!A.q && (D.j === 'yes' || D.drop || (D.j === 'part' || D.j === 'no') && (A.tries >= 1 || few(c))); if (!DOS.test(x.do)) return live('讀不懂');
      /* 路線還沒選好，他一選完就急著教：前面的話留著當帶過去的，內容交給現寫（以前整份丟掉，只剩一句「我想一下」，後面空八秒） */ if (arr(c.plans).length && /^(teach|tell|sec)$/.test(D.do)) { D.do = 'live'; D.n = undefined; }
      if (!c.stu && D.do !== 'teach') { D.do = 'teach'; D.n = undefined; }
      /* 他把要學的範圍改了（「我只要先學微積分，其他都不用」「直接從積分開始」）：大綱要跟著換。只口頭答應的話，講完才發現沒有大綱，下一段空八九秒（12/30 真課） */
      if (/^(teach|tell)$/.test(D.do) && D.j === 'none' && !c.same && arr(c.outline).length && SCOPE.test(c.stu)) return live('他改了要學的範圍');
      if (D.do === 'teach') { if (!s) return live('教案還沒好'); const nx = s.beats.findIndex(b => b.st === 'todo'); let i = Number.isInteger(D.n) ? D.n - 1 : nx; if ((!c.stu || D.j === 'yes' && D.next) && (!s.beats[i] || s.beats[i].st !== 'todo')) i = nx; if (!s.beats[i]) return live(s.done && nx < 0 ? '這一節教完了' : '這一段還沒備好'); D.beat = i; D.n = i + 1; }
      else if (D.do === 'sec') { if (!(Number.isInteger(D.n) && D.n >= 1 && D.n <= arr(c.outline).length && D.n - 1 !== c.sec)) return live('沒有這一節'); } else if (D.do !== 'tell') D.n = undefined;
      /* 他只是要快慢、多問少問：應一句就接著教。叫老師現寫，會把下一段先講掉，等一下又講一次（12/29 模擬） */
      if (c.stu && D.do === 'tell' && !D.ex && !D.pace && !D.asks && (!c.nopic || c.nopic === 3) && arr(c.outline).length && !arr(c.plans).length) { const w = cut(str(x.pic), 80); if (w) D.pic = w; else if (c.nopic === 3 && x.pic === undefined) D.pic = cut('他說沒有畫面，畫出他真正要看的這件事：' + (D.req || D.hear || c.stu), 80); else if (!c.nopic && x.pic === undefined && D.j === 'none' && PICQ.test(c.stu) && !NOTAU(c.stu)) D.pic = cut('畫出他問的這件事：' + c.stu, 80); }
      if (D.do === 'live' && !EXTRA && !D.ex && !D.chg && !D.nt && (D.pace || D.gap || D.asks) && D.j === 'none' && !arr(c.plans).length && s && bare(c.stu).length <= 24 && !/(什麼|怎麼|為何|哪|再(講|說|來)|沒聽|不懂)/.test(c.stu)) D.do = 'tell';
      return D;
    }
    function talk(c, o) {
      c = Object.assign({}, c); o = o || {}; c.stu = str(c.stu).trim(); c.board = Object.fromEntries(Object.entries(isO(c.board) ? c.board : {}).filter(([, p]) => isO(p) && p.kind && p.kind !== 'ask')); const s = usable(c.stamp), a = isO(c.ask) ? c.ask : { q: c.ask }, A = { q: str(a.q).trim(), key: arr(a.key).map(String).filter(Boolean), trap: str(a.trap), beat: Number.isInteger(a.beat) ? a.beat : null, heard: a.heard === undefined || !!a.heard, tries: +(a.tries ?? a.wrong) || 0, re: a.re, of: str(a.of) };
      const meta = o.meta || {}, t0 = now(), hist = arr(o.history), sys = arr(o.system).map(x => typeof x === 'string' ? { type: 'text', text: x } : x), marks = JSON.stringify([sys, hist]).split('"cache_control"').length - 1; sys.push({ type: 'text', text: TALK }); if (s) sys.push(Object.assign({ type: 'text', text: sheetTxt(s) }, marks < 4 && s.done ? { cache_control: { type: 'ephemeral' } } : {})); else if (marks < 4) sys[sys.length - 1].cache_control = { type: 'ephemeral' };
      const dr = straight(c, s); let D = null, over = false, stop = '', endW = '', carry = null, chain = Promise.resolve(), n = 0, began = false, x = {}, done; const F = [], out = new Promise(z => { done = z; }), cur = {};
      /* 這一節教完、接下一節的那一句：是換節，不是現寫（跟 bridge 往下一節走的條件一樣） */
      const ending = R => R.do === 'live' && (R.cutBy === '這一節教完了' || R.next && R.j === 'yes' && !!s && s.done && !s.beats.some(b => b.st === 'todo'));
      const settle = R => { if (over) return; over = true; if (R) { const e = ending(R); inc(S.path, e ? 'end' : R.do); if (R.cutBy && !e) inc(S.cut, R.cutBy.split(/[：「 ]/)[0]); } else S.none++; done(R); }, quit = w => { over = true; S[w]++; done(null); };
      const pack = q => { const z = {}; if (D.do === 'teach' && s.beats[D.beat].goal) z.title = s.beats[D.beat].goal; z.frames = F; if (q && q.q) { if (q.qt) z.qt = q.qt; z.ask = q.q; } return JSON.stringify(z); }, emit = q => { const t = pack(q); try { if (o.onText) o.onText('', t); } catch (e) { log('混合', '放行時出錯：' + String(e && e.message || e).slice(0, 40)); } return t; };
      const R0 = (more) => Object.assign({ hear: D.hear, j: D.j, do: D.do, n: D.n, beat: D.beat, keep: cut(str(x.keep), 60) || D.keep || '', next: D.next, pace: D.pace, by: D.by, gap: D.gap, asks: D.asks, req: D.req, drop: D.drop, close: D.close, ex: D.ex || null, chg: D.chg || '', lost: D.lost || 0, nt: D.nt || '', to: D.to == null ? -1 : D.to, at: D.at == null ? -1 : D.at, pic: D.pic || '', alt: !!D.alt && D.do === 'live', quiz: !!D.quiz && D.do === 'live', say: F.map(f => f.say).join(''), cutBy: '', text: '', ask: null }, more), lead = (t, w) => { D.do = D.do === 'sec' && !w ? 'sec' : 'live'; if (D.do === 'live') { D.beat = null; D.n = undefined; } settle(R0({ say: t, cutBy: w || '' })); };
      const halt = w => { stop = stop || w; stopCall(meta); };
      const doPlan = y => { if (D || over) return !!D; D = plan(y, c, s, A); const w = D.why || ''; delete D.why; S.t1.push(now() - t0); if (S.t1.length > 400) S.t1.shift(); log('混合', '聽到：' + D.hear + ' → ' + D.do + (D.n ? ' ' + D.n : '') + (D.j !== 'none' ? '（' + D.j + '）' : '') + (w ? '，' + w : '')); let ok = true; try { ok = !o.onPlan || o.onPlan(Object.assign({}, D)) !== false; } catch (e) { log('混合', 'onPlan 出錯：' + String(e && e.message || e).slice(0, 40)); } if (!ok) { quit('ab'); stopCall(meta); return false; } if (w && D.do === 'live') { if (w === '這一節教完了' && c.stu && D.j === 'yes') { endW = w; return true; } lead('', w); stopCall(meta); return false; } if (D.do === 'teach') pre(D); return true; };
      const m0 = c.stu && A.q && A.key.length ? mathAns(c.stu, A) : null; if (m0 && m0.k === 'same') { c.hit = 1; A.heard = true; }
      if (RISK.test(c.stu) && !(/(活不下去|想死|自殺)/.test(c.stu) && !/我/.test(c.stu) && /(工人|農民|人民|百姓|民眾|窮人|他們|士兵|細胞|動物|植物)/.test(c.stu)) || META.test(c.stu)) { if (doPlan({ hear: '', do: 'live' })) lead('', '安全'); return out; }
      if (m0 && m0.k === 'near' && !a.near) { if (!doPlan({ hear: c.stu, j: 'none', do: 'tell' })) return out; try { if (o.onStart) o.onStart(); } catch (e) { } log('混合', '可能聽錯正負號或漏了開頭，先確認：' + m0.e);
        const g = { say: '我聽到的是「' + m0.e + '」，怕我沒聽完整。' }; if (Object.keys(c.board).length) g.show = cp(c.board); F.push(g); const q = { q: '你再說一次完整的答案好嗎？', qt: '', pt: '', key: A.key, trap: A.trap, beat: A.beat, kind: 'again', near: 1, of: A.of || undefined }; settle(R0({ cutBy: '', text: emit(q), ask: q })); return out; }

      /* 看得懂的數：教案、圖、講過的話、學生這句 */
      const K = (s ? s.K : []).concat(nums([txt(c.spoken, 6000), txt(c.turns, 3000), hist.slice(-6).map(m => typeof m.content === 'string' ? m.content : arr(m.content).map(y => y.text || '').join('\n')).join('\n').slice(-6000), c.stu, A.q, A.of, A.key.join('；'), A.trap].join('\n'))), N = (s ? s.N : []).filter(e => e.el || e.fact || !VARY.test(e.key)); const BV = [].concat(...Object.values(c.board).map(p => panelVals(p).L)); K.push(...BV); K.core = (s ? s.K : []).concat(BV); K.facts = s ? s.facts : []; K.txt = [s ? sheetTxt(s) + '\n' + JSON.stringify(s.beats.map(b => [b.fig, b.move])) : '', txt(c.spoken, 6000), txt(c.turns, 3000), hist.slice(-6).map(m => typeof m.content === 'string' ? m.content : arr(m.content).map(y => y.text || '').join('\n')).join('\n'), c.stu, JSON.stringify(c.board)].join('\n');
      const vars = {}, fine = v => has(val(Math.abs(v)), K), calcIn = t => calcTxt(t, vars, fine), person = /claude/i.test(K.txt.replace(/claude\s*(sonnet|opus|haiku|code)/gi, ''));
      const SF = {}; if (s) s.beats.forEach(b => { Object.entries(b.fig).forEach(([k, p]) => { (SF[k] = SF[k] || []).push([b, p]); }); (b.move || []).forEach(m => Object.entries(m || {}).forEach(([k, d]) => { if (d.kind && !b.fig[k]) (SF[k] = SF[k] || []).push([b, d]); })); }); const own = () => s && s.beats[D.do === 'teach' ? D.beat : D.n != null && s.beats[D.n - 1] ? D.n - 1 : A.beat != null ? A.beat : s.beats.reduce((m, b, i) => b.st === 'said' ? i : m, 0)] || null;
      /* 圖跟著講到的那一句變。upK＝講到第幾句；due＝這一格要補上的變化 */
      let upK = -1, preN = 0, due = {}, held = null, kept = []; const walk = (b, k, j) => { const g = {}; for (let i = j; i <= k; i++) Object.entries(b.move && b.move[i] || {}).forEach(([id, d]) => { (g[id] = g[id] || []).push(d); }); return g; }, fit = (p, L) => (L || []).reduce((q, d) => merge(patchOf(q, d) ? q : {}, d), p);
      const figs = b => { const k = b === own() && D.do === 'teach' ? upK : b.st === 'said' ? b.core.length - 1 : -1, g = walk(b, k, 0); const o1 = Object.fromEntries(Object.entries(b.fig).map(([id, p]) => { const f = !p.kind && !cur[id] && !(c.board || {})[id] && s && s.full && (s.full[s.beats.indexOf(b)] || {})[id]; return [id, cp(fit(f || p, g[id]))]; })); Object.keys(g).forEach(id => { if (!b.fig[id]) { const q = fit({}, g[id]); if (q.kind) o1[id] = q; } }); return o1; };
      /* 講到這一句才多出來的圖 */
      const fresh = (b, u, P) => Object.keys(u).forEach(k => { if (!b.fig[k] && !cur[k] && !P[k]) { const q = fit({}, u[k]); if (q.kind) P[k] = q; } });
      const figOf = k => { const L = SF[k]; if (!L) return null; const b = own(), h = L.find(y => y[0] === b); return figs((h || L[L.length - 1])[0])[k]; };
      async function panels(f) {
        const o2 = {}, b = own(), all = () => { if (b) Object.assign(o2, figs(b)); }; if (typeof f.show === 'string') { if (/教案/.test(f.show)) all(); return o2; } if (!isO(f.show)) return o2;
        for (const [id, p] of Object.entries(f.show)) {
          if (typeof p === 'string') { if (!/教案/.test(p)) continue; const g = figOf(id) || figOf(p.replace(/教案|[：:\s]/g, '')); if (g) o2[SF[id] ? id : Object.keys(SF).find(k => deep(figOf(k), g))] = g; else all(); continue; } if (!isO(p)) continue;
          /* 在圖上改（沒重寫整張）＝他要圖跟著話動，照他的；整張重寫的，數值以教案為準 */
          const known = figOf(id), base = held && known ? held[id] ? fit(held[id], due[id]) : known : cur[id] ? fit(cur[id], due[id]) : known || c.board[id], patch = patchOf(base, p); let q = merge(patch ? base : {}, p); if (!q.kind) continue; const inSheet = known && known.kind === q.kind; if (!patch) { if (inSheet) q = protect(q, known); else if (c.board[id] && c.board[id].kind === q.kind && !cur[id]) q = protect(q, c.board[id]); }
          /* 他自己加上去的字和數值也要核對；不對就用原來的圖，自己畫的就不放 */
          const ref = patch ? base : inSheet ? known : c.board[id], S0 = ref ? JSON.stringify(ref) : '', T = [], VN = []; (function go(v, k) { if (typeof v === 'string') { if (!S0.includes(JSON.stringify(v))) T.push(v); } else if (typeof v === 'number') { if (patch && /^(v|val|value|[RLCVI]\d?)$/.test(k) && !(v % 1 === 0 && Math.abs(v) <= 10) && !fine(v) && !S0.includes(JSON.stringify(k) + ':' + v)) VN.push(v); } else if (v && typeof v === 'object') Object.entries(v).forEach(([a, x]) => go(x, Array.isArray(v) ? k : a)); })(q, '');
          const e = T.map(t => { const g = calcIn(t); if (g.bad) return '算式算不出來 ' + g.bad; const k = core(K); k.push(...g.k); return numBad(g.t, k, N, ''); }).find(Boolean) || (VN.length && !VN.every(v => onestep(val(v), K, [])) ? '教案沒有 ' + VN[0] : '') || (!deep(q, ref) ? await figBad(q, 1200) : '');
          /* 12/29 Richard：Haiku 畫的不好看，圖都由 Sonnet 畫。教案和畫面上都沒有的（或換成別種）就不放 */
          if (!patch && !(known && known.kind === q.kind) && !(c.board[id] && c.board[id].kind === q.kind) && !(c.nopic === 3 && D.do === 'tell' && /^(table|derive|formula)$/.test(q.kind) && !e)) { log('混合', '圖 ' + id + ' 不放：' + q.kind + ' 不是教案的圖'); continue; }
          if (e) { log('混合', '圖 ' + id + ' ' + (ref ? '改回原來的' : '不放') + '：' + e.slice(0, 40)); if (ref) o2[id] = cp(ref); } else { o2[id] = q; if (c.nopic === 3 && D.do === 'tell' && !(known && known.kind === q.kind) && !(c.board[id] && c.board[id].kind === q.kind)) D.swp = 1; }
        } return o2;
      }
      /* 這一格只是回應他，還沒開始教這一段 */
      const onlyReply = (b, say) => !!c.stu && Object.keys(c.board).length > 0 && !b.core.some(x => contain(x, say) >= .3 || sents(say).some(y => bare(y).length > 5 && lap(y, x) >= .45));
      const got = new Set(), hits = (b, f, say) => arr(f.c).map(Number).filter(k => b.core[k - 1] && contain(b.core[k - 1], say) >= .15).map(k => k - 1), pre = D => { const n = half(c, own()); for (let j = 0; j < n; j++) got.add(j); upK = n - 1; preN = n; if (n) log('混合', '這段前 ' + n + ' 句他聽過了，接著講'); }, heardC = (b, i, all, lo) => got.has(i) || contain(b.core[i], all) >= (lo || .35);
      /* 只是回應他的那幾句：裡面常照著他的話說一次，不算教過這一句（除非幾乎整句都說了） */
      const RP = new Set(), taught = () => F.filter(f => !RP.has(f)).map(f => f.say).join(''), missed = (b, i, more, lo) => !heardC(b, i, taught() + more, lo) && contain(b.core[i], F.map(f => f.say).join('') + more) < .6 && !again(c, b.core[i], .55);
      /* 圖是一格換一次。同一格裡「先回應他、再教新的」，或一格講了好幾句、後面那句圖會變 → 話還沒到圖就先換了（12/28 真課：回應還沒說完，他正在看的圖就不見）。
         照句子拆成幾格，每一格的圖等講到那句才換 */
      const cutUp = (b, f, say, first) => {
        const S = sents(say); if (S.length < 2) return null; const own1 = y => { let k = -1, m = .4; if (bare(y).length > 3) b.core.forEach((x, i) => { const v = lap(y, x); if (v > m) { m = v; k = i; } }); return k; }, I = S.map(own1), P = []; if (I.every(k => k < 0) && !arr(f.c).length && f.show === undefined) return null; let r = 0, top = Math.max(-1, upK, ...got);
        if (first && c.stu && Object.keys(c.board).length) { while (r < Math.min(2, S.length - 1) && I[r] < 0 && onlyReply(b, S[r]) && (r === 0 || I.slice(r).some(k => k >= 0))) r++; if (r) P.push({ say: S.slice(0, r).join('') }); }
        for (let i = r; i < S.length; i++) { const k = I[i], up = k > top && walkHas(b, top + 1, k); if (i === r || up && P[P.length - 1].c.length) P.push({ say: S[i], c: [] }); else P[P.length - 1].say += S[i]; const q = P[P.length - 1]; if (k >= 0) { if (!q.c.includes(k + 1)) q.c.push(k + 1); top = Math.max(top, k); } }
        if (P.length < 2) return null; const t = P.filter(p => p.c), C = arr(f.c).map(Number); if (t.length === 1 && C.length) t[0].c = C; if (t[0] && f.show !== undefined) t[0].show = f.show; ['hide', 'mark', 'unmark', 'set'].forEach(k => { if (f[k] !== undefined && t[0]) t[0][k] = f[k]; });
        arr(f.focus).forEach(x => { const w = String(x).split(':').slice(1).join(':').trim(), q = t.find(p => w && p.say.includes(w)) || t[0]; if (q) (q.focus = q.focus || []).push(x); }); t.forEach(p => { if (!p.c.length) delete p.c; }); return P;
      }, walkHas = (b, i, k) => { for (; i <= k; i++) if (b.move && b.move[i]) return true; return false; };
      const saidTo = (b, say) => { const all = F.map(f => f.say).join('') + say; let k = Math.max(upK, ...got); b.core.forEach((x, i) => { if (i > k && contain(x, all) >= .5) k = i; }); return k; };
      /* 這一段的圖上場：畫面上先留著的舊圖一起收掉 */
      const bring = P => { kept.forEach(k => { if (!P[k]) f0.push(k); }); kept = []; const h = held; held = null; return h; }, f0 = [];
      const clean = t => { let u = String(t || '').replace(EMO, '').replace(/\s*\n\s*/g, '').trim(); const lk = y => LEAK.test(person ? y.replace(/claude(?!\s*(sonnet|opus|haiku|code))/gi, '') : y); if (lk(u)) u = sents(u).filter(y => !lk(y)).join('').trim(); return u; };
      const reopen = t => { const hd = y => bare(String(y).split(/[，。！？,!?]/)[0]), h = hd(t); if (h && h.length <= 6 && lines(c.leads).slice(-4).some(y => hd(y) === h)) { const r = t.replace(/^[^，。！？,!?]*[，。！？,!?]+\s*/, ''); if (bare(r).length >= 5) return r; } return t; };
      async function put(f, i) {   /* 一格收完了 */
        if (over || stop || i > 11) return; const d = D.do;
        /* 他要慢的時候，老師會把一句拆成好幾格，斷在逗號上：接回同一格，不然句子中間會停一大下 */
        if (!f.ins && !f.part && (d === 'teach' || d === 'tell')) { if (carry) { const a = carry; carry = null; f = Object.assign({}, a, f, { say: str(a.say) + str(f.say) }); ['c', 'focus', 'mark', 'hide'].forEach(k => { const L = [...new Set(arr(a[k]).concat(arr(f[k])))]; if (L.length) f[k] = L; }); if (isO(a.show) && isO(f.show)) f.show = Object.assign({}, a.show, f.show); } if (/[，、,：:]\s*$/.test(str(f.say)) && bare(f.say).length < 40) { carry = f; return; } }
        let say = clean(f.say); if (isO(f.set)) Object.entries(f.set).forEach(([k, v]) => { try { const n = typeof v === 'number' ? v : calcEval(String(v).replace(/^\{=|\}$/g, ''), { vars }).v; if (fine(n) || Math.abs(n) <= 10 && n % 1 === 0) vars[k] = n; } catch (e) { } });
        /* 他說沒教過：直接再講一次就好。不認錯也不爭（多半剛講過，說「我漏了」就是前後矛盾） */ if (NOTAU(c.stu)) say = sents(say).filter(y => !(bare(y).length < 22 && /(我|是)?(漏(掉|了|講|教)|的錯|問得太快)|(沒有?|還沒|剛才|剛剛).{0,3}(教|講|說)(過|到|清楚|$)|還沒教/.test(y))).join('');
        const g0 = calcIn(say); say = g0.t; K.push(...g0.k); if (g0.bad) { if (d === 'live' || d === 'sec') say = ''; else return halt('算式算不出來'); }
        if (d === 'live' || d === 'sec') { if (i > 2 || i && endW) return; say = sents(say).filter((y, k) => !(i + k && bare(y).length < 16 && /(接著看|一步一步|弄清楚|往下走|來看看|慢慢來)。?$/.test(y.trim()))).join(''); /* 帶到下一個問題的那句常常是問句：不是要他現在回答，改成句號照念。以前整句丟掉，只剩一句，後面空八秒 */ say = reopen(sents(say).filter(y => !PICK.test(y) && !/(先|待會|等一?下|晚點|之後|等會).{0,6}(記|放|再說|再講|回來)|我想一下/.test(y)).join('').replace(/[？?]/g, '。').trim()); say = unpraise(say, D.j, !!A.q); if (D.ex) say = sents(say).filter(y => !D.ex.no.some(w => bare(y).includes(w))).join(''); /* 說他對在哪的那句可以長一點。以前超過 44 字整句丟掉，他答對了卻只聽到「好，我們往下看。」（12/30 模擬兩次，學生追問到底對不對） */ if (say.length > 44) { const s0 = sents(say)[0]; say = s0.length <= (i ? 44 : 80) ? s0 : ''; } if (say && c.next && c.stu && D.next && D.j === 'yes') { const L = sents(say), g = c.next.goal + c.next.first, z = L.filter((y, k) => !(i + k && (QS.test(y) && part(y, g) < .4 || !QS.test(y) && lap(y, c.next.first) >= .5))); if (z.length < L.length) { log('混合', '下一段不會回答的問題、或下一段馬上要講的，不先說：' + L.filter(y => !z.includes(y)).join('').slice(0, 24)); say = z.join(''); } } const e = say && numBad(say, core(K), N, c.stu); if (e) { log('混合', '接的那句不說：' + e); say = ''; } if (i && e) { x.lvX = 1; } if (say && !x.lvX && !(x.lv || []).some(y => lap(y, say) > .7)) (x.lv = x.lv || []).push(dot(say)); if (i === 2 || endW) lead((x.lv || []).join('') || (endW && c.stu && A.q && D.j === 'yes' ? '對，就是這樣。' : ''), endW); if (endW) stopCall(meta); return; }
        if (!say) { return; }
        /* 整格只有報標題：不說，後面那句才是內容 */ if (!c.stu && !dr && !f.ins && onlyHead(say)) { x.keepSh = f.show; x.hd = 1; return; }
        if (!F.length && !dr) { if (D.j === 'yes' && VNO.test(say)) return halt('對錯說反'); say = unpraise(say, D.j, !!A.q); if (!say) { x.keepSh = f.show; return; } say = reopen(say); if (x.keepSh) { f = Object.assign({}, f, { show: Object.assign({}, isO(x.keepSh) ? x.keepSh : {}, isO(f.show) ? f.show : {}) }); if (!Object.keys(f.show).length) delete f.show; } if (!c.stu) { say = noHead(noOpen(say) || say); const ct = own() ? own().core.join('') : ''; say = sents(say).filter(y => { const q = /第[一二三四五六七八九十\d]+[段節]/.exec(y); return !q || ct.includes(q[0]); }).join('') || say; } }
        K.okN = nums(A.key.join('；') + '\n' + str(A.q));   /* 題目自己換過的數字（「電阻要選多少」→ 九千歐姆）不是跟教案的值打架 */ const e = numBad(say, K, N, (F.length ? F[F.length - 1].say : '') + c.stu); if (e) { log('混合', '第 ' + (i + 1) + ' 格擋下：' + e + '｜' + say.slice(0, 40)); return halt(e); }
        const b = own(), teach = d === 'teach' && !!b; if (teach && !f.ins && !f.part) { const Q = cutUp(b, f, say, !F.length); if (Q) { for (const p of Q) { if (over || stop) return; await put(Object.assign(p, { part: 1 }), i); } return; } }
        if (F.length && !f.ins && bare(say).length > 5 && contain(say, F.map(y => y.say).join('')) >= .85 && nums(say).every(y => has(y, nums(F.map(z => z.say).join(''))))) { log('混合', '剛剛那幾句講過了，不再說：' + say.slice(0, 24)); return; }
        const C = teach ? hits(b, f, say) : []; if (teach && !f.ins && !C.length) b.core.forEach((t, k) => { if (contain(t, say) >= .5) C.push(k); });   /* 他沒寫 c：聽得出是哪一句就算 */
        if (teach && !f.ins) {
          if (!c.stu && !C.length && (F.length || bare(say).length > 40) && !b.core.some(t => contain(t, say) >= .35)) { log('混合', '跟這一段無關，不說：' + say.slice(0, 30)); return; }
          if (C.length) { for (let j = 0; j < Math.min(...C); j++) if (missed(b, j, say)) { got.add(j); S.fill += bare(b.core[j]).length; log('混合', '補上漏掉的：' + b.core[j].slice(0, 24)); await put({ say: dot(spk(b.core[j])), c: [j + 1], ins: 1 }, i); if (over || stop) return; } }
        } C.forEach(j => got.add(j));
        const first = !F.length, hold = teach && (first || held && F.length < 3) && !C.length && onlyReply(b, say); if (teach && !hold) { const k = saidTo(b, say); due = walk(b, k, upK + 1); upK = k; }
        const P = await panels(f); if (over || stop) return; const g = { say }, has2 = () => Object.keys(P).length > 0;
        if (hold) { held = held || {}; const fg = figs(b); Object.keys(P).forEach(k => { if (b.fig[k] || !c.board[k]) { held[k] = fg[k] || P[k]; delete P[k]; } });   /* 回應時加畫的東西不帶進這一段的圖：不然問「這兩支箭頭」時，畫面上多一支剛才舉例用的 */ Object.keys(c.board).forEach(k => { if (!P[k]) P[k] = cp(c.board[k]); }); kept = Object.keys(P); }
        else if (teach) { if (held) { const h = bring(P); Object.keys(h).forEach(k => { if (!P[k]) P[k] = b.fig[k] ? fit(h[k], due[k]) : h[k]; }); if (!has2()) Object.assign(P, figs(b)); } else if (!Object.keys(b.fig).some(k => cur[k] || P[k]) && !has2()) Object.assign(P, figs(b)); if (first && !has2()) Object.assign(P, cp(c.board)); fresh(b, due, P); }
        else if (D.swp && has2()) { /* 他要的不是原來那張：舊圖收掉 */ Object.keys(cur).forEach(k => { if (!P[k]) f0.push(k); }); D.swp = 0; } else if (first) { const old = Object.keys(c.board).filter(k => !P[k]), nw = Object.keys(P).filter(k => !c.board[k]); if (!nw.length || old.length + Object.keys(P).length <= 2) old.reverse().forEach(k => { P[k] = cp(c.board[k]); }); }
        Object.keys(due).forEach(k => { if (cur[k] && !P[k] && !f0.includes(k)) P[k] = fit(cur[k], due[k]); }); due = {};
        const at = {}; arr(f.focus).map(String).forEach(t => { const k = t.split(':')[0], w = t.slice(k.length + 1).trim(); if (w && (P[k] || cur[k])) (at[k] = at[k] || []).push(w); }); Object.entries(at).forEach(([k, L]) => { const p = isO(f.show) && isO(f.show[k]) ? f.show[k] : {}, q = P[k] || cur[k]; if (p.hl === undefined && !f0.includes(k)) { const z = point(q, L); if (!deep(z, q)) P[k] = z; } });
        const hid = [...new Set((hold ? [] : arr(f.hide).map(String)).concat(f0.splice(0)))].filter(k => cur[k] && !P[k]); if (hid.length && !Object.keys(P).length && Object.keys(cur).every(k => hid.includes(k))) hid.length = 0;   /* 畫面不能變成空的 */ hid.forEach(k => { delete cur[k]; }); if (hid.length) g.hide = hid; const sh = {}; Object.entries(P).forEach(([k, p]) => { if (!deep(cur[k], p)) sh[k] = p; cur[k] = p; }); if (Object.keys(sh).length) g.show = sh;
        const fo = arr(f.focus).map(String).filter(t => cur[t.split(':')[0]]); if (fo.length) g.focus = fo; const mk = arr(f.mark).filter(m => isO(m) && (m.on == null || cur[m.on])); if (mk.length) g.mark = mk; if (f.unmark) g.unmark = f.unmark;
        if (over || stop) return; F.push(g); if (hold) RP.add(g); S.hai += bare(say).length; emit();
      }
      /* 題目：字和對錯依據都由程式給，Haiku 只能換句話說 */
      function question() {
        const qx = calcIn(clean(x.ask).replace(/^["「]|["」]$/g, '')), q = qx.bad ? '' : qx.t, quiet = hush(c, str(x.keep) + D.keep);
        if (D.do === 'teach') { const b = s.beats[D.beat]; if (!b.ask || quiet || D.drop && same(b.ask, A.q) || !okAsk(c, s, D.beat)) return null; const Q = nums(q), ok = !stop && q && lap(q, b.ask) >= .5 && nums(b.ask).filter(y => y.dim || !y.cn).every(y => has(y, Q)) && !numBad(q, core(K), N, ''); if (asked(c).length && !/^(no|part)$/.test(D.j) && (gave(c, b) || !stop && x.full && (!q || x.key && !ok))) { /* 他自己問過、答案也講過了：不再拿同一題考他。Haiku 換了別的情境、也寫了 key 就用它的 */ GAVE.add(b); const ka = cut(str(Array.isArray(x.key) ? x.key.join('；') : x.key), 80), use = !stop && q && ka && part(ka, F.map(f => f.say).join('')) < .6 && lap(q, b.ask) < .5 && !asked(c).some(t => lap(q, t.stu) >= .5) && !numBad(q, core(K), N, ka) && !numBad(ka, core(K), N, q); log('混合', use ? '他問過這件事了，換一個情境問：' + q.slice(0, 24) : '他自己問過、也答了，不再問：' + b.ask.slice(0, 24)); return use ? { q, qt: b.qt, pt: b.pt, key: [ka], trap: '', beat: D.beat, kind: 'beat' } : null; } if (!ok && q) log('混合', '題目改回教案的'); return { q: ok ? q : b.ask, qt: b.qt, pt: b.pt, key: b.key, trap: b.trap, beat: D.beat, kind: 'beat' }; }
        if (D.hit && D.do === 'tell') { if (q) log('混合', '他已經答對了，不再問：' + q.slice(0, 24)); return null; }   /* 換個說法問同一題，就是鬼打牆 */
        if (D.do !== 'tell' || quiet || few(c) && !(c.nopic && A.q)) return null; const w = bare(A.q), re = +(A.re ?? RE.get(w)) || 0; if (D.close && D.j !== 'yes' && !D.drop) return null;   /* 兩次了：這次已經講完整，不問第三次 */
        /* 答案剛剛那幾句已經講出來了，就不要再拿同一題問 */ const told = () => { const say = F.map(f => f.say).join(''), k = nums(A.key.join('；')), L = nums(say), Q = nums(A.q); return !!say && !c.nopic && (k.some(y => !has(y, Q)) ? k.every(y => has(y, L) || has(y, Q)) : A.key.length && contain(A.key[0], say) >= .6); };
        const again = () => { if (!A.q || D.drop || re >= 1) return null; if (told()) { log('混合', '答案剛剛講出來了，不再問同一題'); return null; } RE.set(w, re + 1); while (RE.size > 40) RE.delete(RE.keys().next().value); return { q: A.q, qt: '', pt: '', key: A.key, trap: A.trap, beat: A.beat, kind: 'again', of: A.of || undefined }; }, back = () => D.j === 'no' || D.j === 'part' || c.nopic ? again() : null; if (!q || stop) return back(); if (A.q && same(q, A.q)) return D.j === 'yes' ? null : again();
        if (obvious(q, N.concat(s ? s.N : []))) { log('混合', '答案圖上就有，不問：' + q.slice(0, 24)); return back(); } const e = claims(q, true).some(y => y.hyp) ? '' : numBad(q, core(K), N, F.map(f => f.say).join('')); if (e) { log('混合', '拆小的題不問：' + e); return back(); } if (/^(懂|了解|明白|清楚|可以)(了)?嗎/.test(q)) return back();
        const ka = cut(str(Array.isArray(x.key) ? x.key.join('；') : x.key), 80); /* 答案（數字）剛剛那幾句已經講出來了：再問就是叫他照念 */ { const said = nums(F.map(f => f.say).join('')), Q = nums(q), kn = nums(ka); if (kn.length && kn.every(y => has(y, said) && !has(y, Q))) { log('混合', '答案剛剛講出來了，不問：' + q.slice(0, 24)); return null; } } return { q, qt: 'do', pt: '', key: ka && !numBad(ka, core(K), N, q) ? ['這一步的答案：' + ka] : A.key, trap: A.trap, beat: A.beat, kind: 'own', of: A.of || A.q || undefined };
      }
      function finish() {
        if (over) return; if (!D) return settle(null); if (D.do === 'live' || D.do === 'sec') return lead((x.lv || []).join(''), x.lv && x.lv.length || D.do === 'sec' ? '' : stop || endW); if (!F.length && !(x.hd && D.do === 'teach' && !stop)) return lead('', stop || '沒有內容');
        if (!stop && !x.full && D.do === 'teach') stop = '沒寫完'; if (!stop && held) stop = '只有回應'; const all = taught();
        if (D.do === 'teach') { const b = s.beats[D.beat], L0 = b.core.map((t, i) => [t, i]).filter(y => missed(b, y[1], '')), full = stop || L0.length && (got.size > preN || bare(all).length < bare(b.core.join('')).length * .4), L = full ? L0 : L0.filter(y => missed(b, y[1], '', .25)); /* 換了說法的不補（會變成講兩次），真的沒提到的才補 */ if (L0.length > L.length) { S.miss += L0.length - L.length; log('混合', '可能沒講到：' + L0.filter(y => !L.includes(y)).map(y => y[0].slice(0, 16)).join('｜')); } if (L.length && !stop) log('混合', '沒講到，補上：' + L.map(y => y[0].slice(0, 16)).join('｜')); if (stop || L.length) { for (let i = 0, w = 1; i < L.length; i += w) { w = L[i + 1] && !(b.move && b.move[L[i + 1][1]]) ? 2 : 1; const Y = L.slice(i, i + w), g = { say: Y.map(y => dot(spk(y[0]))).join('') }, P = {}, k = Math.max(upK, Y[Y.length - 1][1]), u = walk(b, k, upK + 1); upK = k; if (held) bring(b.fig); const hid = f0.splice(0).filter(k => cur[k]); hid.forEach(k => { delete cur[k]; }); if (hid.length) g.hide = hid; Object.entries(figs(b)).forEach(([k, p]) => { if (!cur[k] || !i && c.board[k] && F.length === 1 && deep(cur[k], c.board[k])) P[k] = p; else if (u[k]) P[k] = fit(cur[k], u[k]); }); fresh(b, u, P); Object.entries(P).forEach(([k, p]) => { if (deep(cur[k], p)) delete P[k]; cur[k] = p; }); if (Object.keys(P).length) g.show = P; F.push(g); S.fill += bare(g.say).length; } if (L.length) emit(); } }
        log('混合', '畫面上：' + (Object.entries(cur).map(([k, p]) => k + ' ' + p.kind).join('、') || '沒有圖'));
        const q = question(); if (q && q.kind === 'own' && F.length) { const z = q.q.split(/(?<=[？。])/), l = bare(F[F.length - 1].say); if (z.length > 1 && bare(z[0]).length > 5 && l.endsWith(bare(z[0]))) q.q = z.slice(1).join(''); }   /* 剛剛那句已經問了前半，不再念一次 */
        const t = emit(q); settle(R0({ cutBy: stop, text: t, ask: q }));
      }
      const feed = (t, fin) => {
        if (over || meta.aborted) return; if (!began && /\S/.test(t)) { began = true; try { if (o.onStart) o.onStart(); } catch (e) { } } if (stop) return; const y = { f: [] }; let full = false, at = false; const r = reader(String(t), fin);
        try { r.start(); r.obj({ frames: f => { if (isO(f)) y.f.push(f); }, $: k => { if (k === 'frames') at = true; }, _: (k, v) => { y[k] = v; } }); full = true; } catch (e) { if (e !== END) throw e; }
        x = Object.assign(x, y); x.full = full; if (!D && (at || full)) { if (!y.do && !full) return; if (!doPlan(y)) return; } if (!D) return;
        while (n < y.f.length) { const f = y.f[n], i = n++; chain = chain.then(() => put(f, i)).catch(e => { log('混合', '放行出錯：' + String(e && e.message || e).slice(0, 60)); halt('放行出錯'); }); }
      };
      (async () => {
        let text = '', err = null; if (dr) { text = readOut(s, dr); S.dir = (S.dir || 0) + 1; await null; } else try { const r = await race(X.call({ m: H5, system: sys, messages: hist.concat([{ role: 'user', content: talkMsg(c, s, A, hist.length) }]), effort: 'low', max_tokens: 1500, timeout: LONG, task: 'mxtalk', meta, onText: (d, t) => { text = t == null ? text + (d || '') : String(t); try { feed(text); } catch (e) { log('混合', '讀的時候出錯：' + String(e && e.message || e).slice(0, 40)); } } }), LONG + 500, null); if (r === null) { stopCall(meta); throw new Error('逾時'); } text = String(r.text || text); } catch (e) { err = e; } try { if (text) feed(text, true); } catch (e) { }
        await chain; if (carry && !over && !stop) { const f = carry; carry = null; await put(Object.assign({}, f, { say: str(f.say).replace(/[，、,：:]\s*$/, '。') }), 1); } if (over) return; if (!err && meta.aborted && !x.full) err = new Error('取消'); if (err && !stop) { const ab = !!meta.aborted || isAb(err) && now() - t0 < LONG - 300, late = !ab && (isAb(err) || /逾時|timeout/i.test(String(err.name) + err.message)); log('混合', (ab ? '取消（他還在說，或用不到了）' : (late ? '逾時' : '失敗') + '：' + String(err && err.message || err).slice(0, 40)) + (F.length ? '（講到一半）' : '')); if (!F.length) { if (ab) return quit('ab'); if (late) S.late++; return settle(null); } if (ab) return settle(R0({ cutBy: '中止', text: pack() })); stop = late ? '逾時' : '斷線'; } finish();
      })().catch(e => { log('混合', '出錯：' + String(e && e.message || e).slice(0, 60)); settle(null); });
      return out;
    }
    function stats() {
      const m = S.t1.slice().sort((a, b) => a - b), md = m.length ? (m[(m.length - 1) >> 1] + m[m.length >> 1]) / 2000 : 0, P = S.path, ed = P.end || 0, lv = P.live || 0, C = Object.entries(S.cut).map(([k, v]) => k + ' ' + v).join('、'), all = Object.values(P).reduce((a, b) => a + b, 0) + S.none;
      return '混合：照教案教 ' + (P.teach || 0) + '、回答 ' + (P.tell || 0) + '、現寫 ' + lv + '、換節 ' + ((P.sec || 0) + ed) + '、停 ' + (P.wait || 0) + '、沒接成 ' + S.none + (S.late ? '（逾時 ' + S.late + '）' : '') + '、中止 ' + S.ab + '（現寫佔 ' + (all ? Math.round((lv + S.none) / all * 100) : 0) + '%）｜聽懂中位 ' + md.toFixed(1) + ' 秒｜教案 ' + S.notes + ' 份，' + S.w + ' 段、丟 ' + S.lost + ' 段｜Haiku 講 ' + S.hai + ' 字、補教案原句 ' + S.fill + ' 字、漏講 ' + S.miss + ' 句｜擋下' + (C ? '：' + C : ' 0');
    }
    return { hook, notes, put, pack, rest, hasEx, isEx: t => EXQ.test(t), want, has: st => !!usable(st), sheet, busy: () => busyN() > 0, drop, mark, talk, facts: factsOf, sheetText: st => { const s = usable(st); return s ? sheetTxt(s) : ''; }, liveAsk: LIVEASK, moveFig: MOVEFIG, liveFor: c => LIFE + MOVEFIG + (more(c) ? LIVEASK : LIVENO), few, due, unTxt, gave: (c, b) => GAVE.has(b) || gave(c, b), stats };
  }
  lib._t = { partsOf, partsTxt, fitMove, swapFig, liveIn, briefs, unbrief, baseTxt, reorder, ADAPT, adaptMsg, boardTxt, sheetTxt, PICK, nmap, drift, noHead, dunno, read, readPack, calcEval, calcTxt, unpraise, numBad, nums, claims, sameVal, netVals, fullFrames, cnNum, protect, point, merge, figTxt, obvious, NOTES, TALK, mathAns };
  root.__mixLib = lib; if (typeof module !== 'undefined' && module.exports) module.exports = lib;
})(typeof window !== 'undefined' ? window : globalThis);
