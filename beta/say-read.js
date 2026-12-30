/* 讀音表（12/30 Richard：線代的「行」念成刑；國文的破音字也要念對）
   根因：送去千問的只有字，每個破音字念哪個音都是它自己猜；課堂的句子短，常常猜成最常見的那個音。
   千問的 run-task 可以帶 hot_fix.pronunciation（詞 → 漢語拼音＋聲調，輕聲 5），照台灣教育部的音寫在這裡。只影響念出來的聲音，字幕和畫面的字不變。
   加詞的規則：
   1. 寫「詞」不寫單字，而且這個詞不會剛好出現在別的詞中間（「著手」會撞到「拿著手機」，「為零」會撞到「因為零」，都不可以放）；撞得到的情況很少時，把會撞的那個長詞也寫進來擋住（「成分數」擋「成分」）。
   2. 長的詞先比對；一樣長的照這裡的順序，所以會互相撞的，把該贏的那個寫在前面（測量在量測前面）。
   3. 只有這一課會用到的（冷門的人名、整句古文），寫在教案的 pron 欄位，不放這裡。
   「行」跟著上下文變，寫不成詞表，另外用 sayHang 判斷。
   檢查：node mixa/test/read.js ；看某一句怎麼送：node mixa/test/read.js "第二行減掉第一行" */
const SAY_READ = (() => { const T = `
三相電 san1 xiang4 dian4;三相負載 san1 xiang4 fu4 zai4;三相平衡 san1 xiang4 ping2 heng2;三相交流 san1 xiang4 jiao1 liu2;三相系統 san1 xiang4 xi4 tong3;單相電 dan1 xiang4 dian4;同相放大 tong2 xiang4 fang4 da4;反相放大 fan3 xiang4 fang4 da4;反相器 fan3 xiang4 qi4;相移振盪 xiang4 yi2 zhen4 dang4;相移電路 xiang4 yi2 dian4 lu4;度相移 du4 xiang4 yi2;相移角 xiang4 yi2 jiao3
時間接 shi2 jian1 jie1;中間接 zhong1 jian1 jie1;空間接 kong1 jian1 jie1;區間接 qu1 jian1 jie1;之間接 zhi1 jian1 jie1;中間斷 zhong1 jian1 duan4;還原本 hai2 yuan2 ben3;生命中 sheng1 ming4 zhong1;其中毒 qi2 zhong1 du2;成分數 cheng2 fen1 shu4;成分母 cheng2 fen1 mu3;成分子 cheng2 fen1 zi3;為什麼 wei4 shen2 me5;聲音調 sheng1 yin1 tiao2;多少年 duo1 shao3 nian2;往左傳 wang3 zuo3 chuan2;向左傳 xiang4 zuo3 chuan2;東西藏 dong1 xi1 cang2;倒數計時 dao4 shu3 ji4 shi2;量一量 liang2 yi5 liang2
虯髯客傳 qiu2 ran2 ke4 zhuan4;著我舊時裳 zhuo2 wo3 jiu4 shi2 chang2;千乘之國 qian1 sheng4 zhi1 guo2;萬乘之 wan4 sheng4 zhi1
體重 ti3 zhong4;重心 zhong4 xin1;比重 bi3 zhong4;二重積分 er4 chong2 ji1 fen1;三重積分 san1 chong2 ji1 fen1;重積分 chong2 ji1 fen1;重根 chong2 gen1;重數 chong2 shu4;重疊 chong2 die2;重複 chong2 fu4;重合 chong2 he2;雙重 shuang1 chong2;重新 chong2 xin1;重組 chong2 zu3;重寫 chong2 xie3;重做 chong2 zuo4;重來 chong2 lai2
相對位置 xiang1 dui4 wei4 zhi4;相位 xiang4 wei4;相量 xiang4 liang4;相角 xiang4 jiao3;相序 xiang4 xu4;相圖 xiang4 tu2;相電壓 xiang4 dian4 ya1;相電流 xiang4 dian4 liu2;相乘 xiang1 cheng2;相加 xiang1 jia1;相減 xiang1 jian3;相除 xiang1 chu2
差不多 cha4 bu4 duo1;等差 deng3 cha1;公差 gong1 cha1;標準差 biao1 zhun3 cha1;電位差 dian4 wei4 cha1;相位差 xiang4 wei4 cha1;誤差 wu4 cha1;溫差 wen1 cha1;落差 luo4 cha1;偏差 pian1 cha1;相差 xiang1 cha1;差集 cha1 ji2;差分 cha1 fen1;差值 cha1 zhi2;差距 cha1 ju4;差異 cha1 yi4;差額 cha1 e2
倒數 dao4 shu4;倒過來 dao4 guo4 lai2;倒置 dao4 zhi4;倒立 dao4 li4;倒影 dao4 ying3;顛倒 dian1 dao3
載子 zai4 zi3;載流 zai4 liu2;負載 fu4 zai4;載波 zai4 bo1;載入 zai4 ru4;下載 xia4 zai4;載重 zai4 zhong4;超載 chao1 zai4
單調 dan1 diao4;強調 qiang2 diao4;音調 yin1 diao4;聲調 sheng1 diao4;語調 yu3 diao4;調變 tiao2 bian4;調幅 tiao2 fu2;調頻 tiao2 pin2;調整 tiao2 zheng3
增長 zeng1 zhang3;波長 bo1 chang2;彈簧 tan2 huang2;彈性 tan2 xing4;彈力 tan2 li4;彈珠 dan4 zhu1;炸彈 zha4 dan4;飛彈 fei1 dan4
測量 ce4 liang2;丈量 zhang4 liang2;量測 liang2 ce4;量量看 liang2 liang2 kan4;量角器 liang2 jiao3 qi4;量筒 liang2 tong3;量杯 liang2 bei1;衡量 heng2 liang2
自轉 zi4 zhuan4;公轉 gong1 zhuan4;轉速 zhuan4 su4;旋轉 xuan2 zhuan3;翻轉 fan1 zhuan3
正應力 zheng4 ying4 li4;剪應力 jian3 ying4 li4;應力 ying4 li4;應變 ying4 bian4;響應 xiang3 ying4;反應 fan3 ying4;感應 gan3 ying4;效應 xiao4 ying4;供不應求 gong1 bu2 ying4 qiu2;應屆 ying1 jie4
處處 chu4 chu4;記為 ji4 wei2;設為 she4 wei2;化為 hua4 wei2;稱為 cheng1 wei2;視為 shi4 wei2;成為 cheng2 wei2;認為 ren4 wei2;附著 fu4 zhuo2;顯著 xian3 zhu4;執著 zhi2 zhuo2;沉著 chen2 zhuo2
還原 huan2 yuan2;歸還 gui1 huan2;償還 chang2 huan2;空格 kong4 ge2;填空 tian2 kong4;空白 kong4 bai2;空缺 kong4 que1;空集合 kong1 ji2 he2;空乏 kong1 fa2;降冪 jiang4 mi4;投降 tou2 xiang2
奇函數 ji1 han2 shu4;奇數 ji1 shu4;奇偶 ji1 ou3;奇次 ji1 ci4;切線 qie1 xian4;切點 qie1 dian3;切平面 qie1 ping2 mian4;正切 zheng4 qie1;餘切 yu2 qie1;相切 xiang1 qie1;切割 qie1 ge1
間接 jian4 jie1;間斷 jian4 duan4;間隔 jian4 ge2;累積 lei3 ji1;累加 lei3 jia1;累計 lei3 ji4;校正 jiao4 zheng4;校準 jiao4 zhun3;變更 bian4 geng1;更新 geng1 xin1;參數 can1 shu4
散開 san4 kai1;發散 fa1 san4;擴散 kuo4 san4;散射 san4 she4;分散 fen1 san4;率先 shuai4 xian1;率領 shuai4 ling3;勉強 mian3 qiang3;強迫 qiang3 po4;供給 gong1 ji3;給予 ji3 yu3;會計 kuai4 ji4;阻塞 zu3 se4;打中 da3 zhong4;命中 ming4 zhong4;中獎 zhong4 jiang3;中毒 zhong4 du2;知識分子 zhi1 shi4 fen4 zi3;犯罪分子 fan4 zui4 fen4 zi3;恐怖分子 kong3 bu4 fen4 zi3;激進分子 ji1 jin4 fen4 zi3;不良分子 bu4 liang2 fen4 zi3;異議分子 yi4 yi4 fen4 zi3;積極分子 ji1 ji2 fen4 zi3;部分子 bu4 fen4 zi3;分子 fen1 zi3;數一數 shu3 yi5 shu3;成分 cheng2 fen4;曲線 qu1 xian4;曲面 qu1 mian4;歌曲 ge1 qu3;厭惡 yan4 wu4;好惡 hao4 wu4
質量 zhi2 liang4;性質 xing4 zhi2;物質 wu4 zhi2;本質 ben3 zhi2;介質 jie4 zhi2;電解質 dian4 jie3 zhi2;蛋白質 dan4 bai2 zhi2;質數 zhi2 shu4;質點 zhi2 dian3;質心 zhi2 xin1;質子 zhi2 zi3;雜質 za2 zhi2;均質 jun1 zhi2;品質 pin3 zhi2;特質 te4 zhi2;實質 shi2 zhi2;質疑 zhi2 yi2
微積分 wei2 ji1 fen1;微分 wei2 fen1;微小 wei2 xiao3;微觀 wei2 guan1;稍微 shao1 wei2;微波 wei2 bo1;微處理 wei2 chu3 li3;微生物 wei2 sheng1 wu4;微弱 wei2 ruo4;微米 wei2 mi3;微秒 wei2 miao3
半衰期 ban4 shuai1 qi2;週期 zhou1 qi2;期末 qi2 mo4;期中 qi2 zhong1;期望 qi2 wang4;時期 shi2 qi2;初期 chu1 qi2;後期 hou4 qi2;長期 chang2 qi2;短期 duan3 qi2;學期 xue2 qi2;日期 ri4 qi2;預期 yu4 qi2;星期 xing1 qi2;定期 ding4 qi2
液體 yi4 ti3;溶液 rong2 yi4;液態 yi4 tai4;電解液 dian4 jie3 yi4;液面 yi4 mian4;液壓 yi4 ya1;血液 xie3 yi4;血管 xie3 guan3;血壓 xie3 ya1;血球 xie3 qiu2;血型 xie3 xing2;血糖 xie3 tang2
打擊 da3 ji2;攻擊 gong1 ji2;撞擊 zhuang4 ji2;衝擊 chong1 ji2;點擊 dian3 ji2;射擊 she4 ji2;研究 yan2 jiu4;究竟 jiu4 jing4;探究 tan4 jiu4;終究 zhong1 jiu4
暫時 zhan4 shi2;暫存 zhan4 cun2;暫停 zhan4 ting2;暫態 zhan4 tai4;短暫 duan3 zhan4;儲存 chu2 cun2;儲蓄 chu2 xu4;儲能 chu2 neng2;突然 tu2 ran2;衝突 chong1 tu2;突觸 tu2 chu4;突破 tu2 po4;突變 tu2 bian4
認識 ren4 shi4;知識 zhi1 shi4;意識 yi4 shi4;常識 chang2 shi4;識別 shi4 bie2;辨識 bian4 shi4;共識 gong4 shi4;細菌 xi4 jun4;真菌 zhen1 jun4;病菌 bing4 jun4;危險 wei2 xian3;危機 wei2 ji1;危害 wei2 hai4;休息 xiu1 xi2;訊息 xun4 xi2;消息 xiao1 xi2;利息 li4 xi2;可惜 ke3 xi2;夕陽 xi4 yang2;昔日 xi2 ri4;成績 cheng2 ji1;績效 ji1 xiao4;軌跡 gui3 ji1;痕跡 hen2 ji1;遺跡 yi2 ji1;寂寞 ji2 mo4;寂靜 ji2 jing4
拓撲 tuo4 pu1;檔案 dang3 an4;檔名 dang3 ming2;矽 xi4;殼層 ke2 ceng2;地殼 di4 ke2;外殼 wai4 ke2;薄膜 bo2 mo2;薄弱 bo2 ruo4;暴露 pu4 lu4;曝光 pu4 guang1;塑膠 su4 jiao1;綜合 zong4 he2;虛偽 xu1 wei4;偽裝 wei4 zhuang1;偽造 wei4 zao4;諷刺 feng4 ci4;法國 fa4 guo2;俄國 e4 guo2;俄羅斯 e4 luo2 si1;企業 qi4 ye4;企圖 qi4 tu2;治療 zhi4 liao2;醫療 yi1 liao2;垃圾 le4 se4;懸崖 xuan2 yai2;攜帶 xi1 dai4;剝削 bo1 xue4;削弱 xue4 ruo4;頭髮 tou2 fa3;角色 jue2 se4;主角 zhu3 jue2;模樣 mu2 yang4;宿舍 su4 she4;星宿 xing1 xiu4;首都 shou3 du1;西藏 xi1 zang4;少年 shao4 nian2;列傳 lie4 zhuan4;左傳 zuo3 zhuan4;水滸傳 shui3 hu3 zhuan4;假借 jia3 jie4;兒女情長 er2 nv3 qing2 chang2
不亦說乎 bu2 yi4 yue4 hu1;不亦樂乎 bu2 yi4 le4 hu1;仁者樂山 ren2 zhe3 yao4 shan1;智者樂水 zhi4 zhe3 yao4 shui3;三省吾身 san1 xing3 wu2 shen1;好學不倦 hao4 xue2 bu2 juan4;夫晉 fu2 jin4;秦伯說 qin2 bo2 yue4;朝濟而夕 zhao1 ji4 er2 xi4;共其乏困 gong1 qi2 fa2 kun4;失其所與 shi1 qi2 suo3 yu3
句讀 ju4 dou4;或不焉 huo4 fou3 yan1;郯子 tan2 zi3;老聃 lao3 dan1;萇弘 chang2 hong2;便要還家 bian4 yao1 huan2 jia1;屋舍 wu1 she4;舉酒屬客 ju3 jiu3 zhu3 ke4;馮虛御風 ping2 xu1 yu4 feng1;山川相繆 shan1 chuan1 xiang1 liao2;倚歌而和之 yi3 ge1 er2 he4 zhi1;浩浩湯湯 hao4 hao4 shang1 shang1;屬予作文 zhu3 yu2 zuo4 wen2;朝暉夕陰 zhao1 hui1 xi4 yin1
數目項王 shuo4 mu4 xiang4 wang2;沛公 pei4 gong1;參乘 can1 sheng4;樊噲 fan2 kuai4;為之奈何 wei2 zhi1 nai4 he2;鯫生 zou1 sheng1;可汗 ke4 han2;燕山 yan1 shan1;胡騎 hu2 ji4;鐵騎 tie3 ji4;臧否 zang1 pi3;行陣 hang2 zhen4;崩殂 beng1 cu2;先帝遺德 xian1 di4 yi2 de2;環滁 huan2 chu2;傴僂 yu3 lv3;觥籌 gong1 chou2;輒醉 zhe2 zui4;虯髯 qiu2 ran2;先妣 xian1 bi3;呱呱而泣 gu1 gu1 er2 qi4;扃牖 jiong1 you3
會稽 kuai4 ji1;修禊 xiu1 xi4;激湍 ji1 tuan1;流觴曲水 liu2 shang1 qu1 shui3;趣舍萬殊 qu1 she3 wan4 shu1;輮以為輪 rou2 yi3 wei2 lun2;其曲中規 qi2 qu1 zhong4 gui1;木直中繩 mu4 zhi2 zhong4 sheng2;槁暴 gao3 pu4;跬步 kui3 bu4;鍥而舍之 qie4 er2 she3 zhi1;鍥而不舍 qie4 er2 bu4 she3;鍥而不捨 qie4 er2 bu4 she3
選賢與能 xuan3 xian2 ju3 neng2;矜寡 guan1 gua3;男有分 nan2 you3 fen4;貨惡其 huo4 wu4 qi2;力惡其 li4 wu4 qi2;莞爾 wan3 er3;鼓枻 gu3 yi4;被髮 pi1 fa3;琵琶行 pi2 pa2 xing2;長干行 chang2 gan1 xing2;燕歌行 yan1 ge1 xing2;短歌行 duan3 ge1 xing2;兵車行 bing1 ju1 xing2;麗人行 li4 ren2 xing2;幽咽 you1 ye4;潯陽 xun2 yang2;樂府 yue4 fu3;行行重行行 xing2 xing2 chong2 xing2 xing2;呼兒將出 hu1 er2 jiang1 chu1;將進酒 qiang1 jin4 jiu3;鬢毛衰 bin4 mao2 cui1;石徑斜 shi2 jing4 xie2;朝辭白帝 zhao1 ci2 bai2 di4;朝如青絲 zhao1 ru2 qing1 si1;朝露 zhao1 lu4
單于 chan2 yu2;龜茲 qiu1 ci2;吐谷渾 tu3 yu4 hun2;月氏 yue4 zhi1;冒頓 mo4 du2;大宛 da4 yuan1;葉公好龍 she4 gong1 hao4 long2;葉公 she4 gong1;曾子 zeng1 zi3;曾參 zeng1 shen1;曾國藩 zeng1 guo2 fan1;曾鞏 zeng1 gong3;任少卿 ren2 shao4 qing1;華山 hua4 shan1;華佗 hua4 tuo2;典論論文 dian3 lun4 lun4 wen2;曹丕 cao2 pi1;嵇康 ji1 kang1;阮籍 ruan3 ji2;墨翟 mo4 di2;伍員 wu3 yun2;酈食其 li4 yi4 ji1;皋陶 gao1 yao2;樂毅 yue4 yi4;尉遲 yu4 chi2;番禺 pan1 yu2;孤鶩 gu1 wu4
否極泰來 pi3 ji2 tai4 lai2;心廣體胖 xin1 guang3 ti3 pan2;自怨自艾 zi4 yuan4 zi4 yi4;一曝十寒 yi2 pu4 shi2 han2;一暴十寒 yi2 pu4 shi2 han2;暴虎馮河 bao4 hu3 ping2 he2;虛與委蛇 xu1 yu3 wei1 yi2;曲高和寡 qu3 gao1 he4 gua3;量入為出 liang4 ru4 wei2 chu1;量力而為 liang4 li4 er2 wei2;安步當車 an1 bu4 dang4 ju1;乘興 cheng2 xing4;前倨後恭 qian2 ju4 hou4 gong1;奉為圭臬 feng4 wei2 gui1 nie4;罄竹難書 qing4 zhu2 nan2 shu1;良莠 liang2 you3;居心叵測 ju1 xin1 po3 ce4;參差 cen1 ci1;強詞奪理 qiang3 ci2 duo2 li3;牽強 qian1 qiang3;差強人意 cha1 qiang2 ren2 yi4;為虎作倀 wei4 hu3 zuo4 chang1;扛鼎 gang1 ding3`
  const o = {}; T.trim().split('\n').join(';').split(';').forEach(x => { const m = /^(\S+) (.+)$/.exec(x.trim()); if (m && !(m[1] in o)) o[m[1]] = m[2]; }); return o; })()
/* 一筆讀音能不能用：音節數要跟字數一樣（不一樣千問會吃掉或多念一個音） */
const sayReadOk = (w, p) => { const s = String(p || '').trim().split(/\s+/); return /^[\u3400-\u9fff]{1,12}$/.test(w) && s.length === w.length && s.every(x => /^[a-z]{1,6}[1-5]$/.test(x)); }
/* 送千問的格式：這一課教案寫的（more）比共用表優先，長的詞在前面 */
const sayReads = more => { const o = Object.assign({}, SAY_READ); Object.entries(more || {}).slice(0, 80).forEach(([w, p]) => { if (sayReadOk(w, p)) o[w] = String(p).trim().replace(/\s+/g, ' '); })
  const first = w => more && Object.prototype.hasOwnProperty.call(more, w) ? 0 : 1; return Object.keys(o).sort((a, b) => b.length - a.length || first(a) - first(b)).map(w => ({ [w]: o[w] })); }
/* 「行」：直行橫列的行念ㄏㄤˊ，進行、平行的行念ㄒㄧㄥˊ。念ㄏㄤˊ的換成同音的「航」再送，其他不動。
   cx＝前面念過的話和科目：在講矩陣、表格、程式碼時，認不出來的「行」多半是ㄏㄤˊ；平常就只換確定的 */
const HANG_CX = /線性代數|線代|矩陣|行列|行向量|行空間|行運算|列運算|高斯消去|[第這每那幾一二兩三四]列|直行|橫列|真值表|卡諾|表格|程式|試算表|二維陣列/
const sayHang = (t, cx) => { t = String(t || ''); if (!t.includes('行')) return t; const on = HANG_CX.test(String(cx || '').slice(-400) + t), D = '零一二三四五六七八九十百兩幾'
  return t.replace(/行/g, (m, i) => { const a = t.slice(Math.max(0, i - 6), i), b = t.slice(i + 1, i + 5)
    if (/琵琶$|長干$|[短燕]歌$|兵車$|麗人$/.test(a) || /^行?重行/.test(b) || /重行?$/.test(a)) return m;   /* 詩題的「行」；「行行重行行」 */
    if (/([銀洋]|五金|水果)$/.test(a) || /央$/.test(a) && !/^[政動使為]/.test(b) || /排$/.test(a) && /^(榜|老|第[一二三四五六七八九]|$|[，。])/.test(b) && !/[安編]排$/.test(a) || /[^火列]車$|改$|內$/.test(a) && /^($|[，。、；：？！的老裡買賣嗎])/.test(b)) return '航';
    if (/一$/.test(a) && /^一行/.test(b) || /一行一$/.test(a)) return '航'
    if (/^[列向空]/.test(b) && /^(列|向量|空間)/.test(b) && !/[進平執運並]$/.test(a)) return '航'
    if (new RegExp('第[' + D + ']+$').test(a)) return '航'
    if (/^(業|情|號|距)/.test(b) && !/[進執運流飛]$/.test(a)) return '航'
    if (new RegExp('[' + D + '每]$').test(a) && !/^(人|動|為|走|星|程(?!式)|政|使|車|善)/.test(b) && !(/(^|[^' + D + '第])五$/.test(a) && !on)) { if (on || /^(詩|字|文字|程式|指令|白鷺|清淚|淚|數字|減|加|乘|除|和|跟|與|的)/.test(b) || /^[兩每幾]$/.test(a.slice(-1))) return '航'; }
    if (!on && (/[這那下上後]一$|寫成一$/.test(a) || new RegExp('[' + D + '0-9] ?$').test(a) && !/五$/.test(a) && /^($|[，。、；：？！就要跟])/.test(b) || /這$/.test(a) && /^(是|的|字|要|寫|不能|，)/.test(b)) && !/^(人|動|為|走|星|程(?!式)|政|使|車|善)/.test(b)) return '航'
    if (!on) return /[換跳]$/.test(a) && !/^(動|為|走|車)/.test(b) ? '航' : m
    if (/[平進執可運旅流步飛並自另舉盛發實通爬滑言品遊繞履推施奉罪逆旁德善修先例]$/.test(a)) return m
    if (/^(為|動|走|星|程(?!式)|駛|人|李|政|使|事|銷|蹤|徑|書|車|得通|不通|進)/.test(b)) return m
    if (/[不才就也都還很]$/.test(a) && !/^(列|向|數|要|乘|加|減|跟|和|與|換|的)/.test(b) || /不$/.test(a) || /^(嗎|吧|啊|了)/.test(b) && !/[換一兩三幾這那]$/.test(a)) return m
    return '航'; }); }
