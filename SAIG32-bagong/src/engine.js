/* 巴公房子住客助手 · 数据与匹配引擎（离线，无外部依赖）
 * 公开史实来自 SOURCES；住宿须知为题目允许的“自拟演示口径”，已逐条标注。
 * UMD：浏览器挂到 window.BGH，Node 里 module.exports（测试与构建用）。
 */
(function (root, factory) {
  var api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.BGH = api;
})(typeof window !== 'undefined' ? window : null, function () {
  'use strict';

  // 所有可改的运营参数集中在 CONFIG；占位符【待问：…】在酒店确认前不要当成事实。
  var CONFIG = {
    hotelName: { zh: '巴公房子', en: 'Bagong House' },
    propertyName: { zh: '武汉风貌巴公邸酒店', en: 'Wuhan Hospitality Bagong House' },
    address: { zh: '武汉市江岸区鄱阳街、洞庭街与兰陵路交会处', en: 'Where Poyang St, Dongting St and Lanling Rd meet, Jiang\u2019an District, Wuhan' },
    frontDesk: {
      phone: '【待问：前台电话】',          // 填入真实号码后，“拨打前台”才会变成 tel: 链接
      extension: '0',                        // 客房电话拨 0（通用约定，以现场为准）
      hours: { zh: '24 小时', en: '24 hours' }
    },
    checkin: { zh: '15:00 后', en: 'from 3:00 pm' },
    checkout: { zh: '12:00 前', en: 'by 12:00 noon' },
    breakfast: { zh: '07:00–10:00', en: '7:00–10:00 am', place: { zh: '一楼餐厅', en: 'the ground-floor restaurant' } },
    wifiSsid: 'BagongHouse-Guest',
    wifiPassword: '【待酒店确认】',          // 不显示假密码；客人向前台索取
    demoNote: {
      zh: '页内住宿须知为本题自拟演示口径，实际以酒店与预订确认信息为准。',
      en: 'Lodging policies here are self-drafted demo defaults; the hotel and your booking confirmation prevail.'
    }
  };

  var SOURCES = [
    {
      id: 'S1', primary: true, short: '武汉市人民政府门户网站 · 长江日报（2024-12-06）', shortEn: 'Wuhan gov.cn · Changjiang Daily (2024-12-06)',
      title: '百年巴公房子变身酒店对外开放 门窗上的五金构件专门定制',
      publisher: { zh: '武汉市人民政府门户网站（转载长江日报）', en: 'Wuhan Municipal People\u2019s Government portal (via Changjiang Daily)' },
      date: '2024-12-06',
      url: 'https://www.wuhan.gov.cn/sy/whyw/202412/t20241206_2494358.shtml',
      supports: '建成于 1910 年、巴诺夫兄弟、古典复兴式红砖建筑、2019 预备名单、2021 省级文保、2024-12-05 开业、45 间客房与 3 间巴公套房、10 座木楼梯、万里茶道展览馆、1910 Bar、巴公小酒馆 Le Marchand',
      supportsEn: 'Built in 1910 for the Panov brothers; classical-revival red-brick building; 2019 World Heritage Tentative List; 2021 provincial heritage site; opened 5 December 2024; 45 rooms including 3 Bagong suites; 10 timber staircases; Tea Road exhibition hall; 1910 Bar; Le Marchand bistro.',
      accessed: '2026-12-18'
    },
    {
      id: 'S2', primary: true, short: '武汉市人民政府门户网站 · 长江日报（2022-05-25）', shortEn: 'Wuhan gov.cn · Changjiang Daily (2022-05-25)',
      title: '巴公房子复活记',
      publisher: { zh: '武汉市人民政府门户网站（转载长江日报）', en: 'Wuhan Municipal People\u2019s Government portal (via Changjiang Daily)' },
      date: '2022-05-25',
      url: 'https://www.wuhan.gov.cn/sy/whyw/202205/t20220525_1976737.shtml',
      supports: '位置在鄱阳街、洞庭街与兰陵路交会处；整体性修缮接近完工',
      supportsEn: 'Located where Poyang Street, Dongting Street and Lanling Road meet; the comprehensive restoration was nearly complete.',
      accessed: '2026-12-18'
    },
    {
      id: 'S3', primary: true, short: '武汉市文化和旅游局（2021-12-27）', shortEn: 'Wuhan Culture & Tourism Bureau (2021-12-27)',
      title: '武汉市新增6处省级文物保护单位',
      publisher: { zh: '武汉市文化和旅游局', en: 'Wuhan Municipal Bureau of Culture and Tourism' },
      date: '2021-12-27',
      url: 'https://wlj.wuhan.gov.cn/whly/wbsy/202112/t20211227_1882211.shtml',
      supports: '巴公房子列入第八批湖北省文物保护单位（原为优秀历史建筑）',
      supportsEn: 'Bagong House was listed in the 8th batch of Hubei provincial cultural heritage protection sites (previously an excellent historic building).',
      accessed: '2026-12-18'
    },
    {
      id: 'S4', primary: true, short: '武汉文明网（2024-06-27）', shortEn: 'Wuhan Civilization Net (2024-06-27)',
      title: '“万里茶道”的故事，在江岸续写',
      publisher: { zh: '武汉文明网', en: 'Wuhan Civilization Net' },
      date: '2024-06-27',
      url: 'http://hbwh.wenming.cn/rdjj/202406/t20240627_8580108.html',
      supports: '三角尖像乘风破浪的大船；2023 年保护修缮和再利用项目获柏林设计奖建筑类银奖',
      supportsEn: 'The pointed corner resembles a ship cutting through waves; the 2023 conservation and adaptive-reuse project won a Silver Award in the Berlin Design Awards (architecture).',
      accessed: '2026-12-18'
    },
    {
      id: 'S5', primary: true, short: '武汉地方志办公室（2018-11-19）', shortEn: 'Wuhan Local Chronicles Office (2018-11-19)',
      title: '“巴公房子”凝固的一段历史',
      publisher: { zh: '武汉地方志办公室', en: 'Wuhan Local Chronicles Office' },
      date: '2018-11-19',
      url: 'https://web.archive.org/web/20210417115736/http:/dfz.wuhan.gov.cn/lsmc/shgc/202001/t20200114_803621.shtml',
      supports: '百年历史；巴诺夫在汉口 52 年茶叶贸易；俄租界标志性建筑（经互联网档案馆存档访问）',
      supportsEn: 'More than a century of history; Panov spent 52 years in the Hankou tea trade; a landmark of the former Russian concession (read via an Internet Archive snapshot).',
      accessed: '2026-12-18'
    },
    {
      id: 'S6', primary: false, short: '维基百科《巴公房子》（二手资料）', shortEn: 'Wikipedia (secondary source)',
      title: '巴公房子',
      publisher: { zh: '维基百科（二手资料，用于补充细节）', en: 'Wikipedia (secondary source, supplementary detail only)' },
      date: '访问于 2026-12-18', dateEn: 'accessed 2026-12-18',
      url: 'https://zh.wikipedia.org/wiki/%E5%B7%B4%E5%85%AC%E6%88%BF%E5%AD%90',
      supports: '1869 年来汉口、1896 年俄租界市政会议常务董事；1909 出资 15 万两白银、广大昌营造厂施工；1918 年转给广东银行；2005 年 138 户约 500 人；220 个房间、地上 4 层地下 1 层、高约 15.8 米、建筑面积 4937 平方米；设计者有两说',
      supportsEn: 'Arrived in Hankou in 1869 and joined the Russian concession municipal council in 1896; 1909 cost of 150,000 taels, built by Guangdachang; transferred to the Bank of Canton in 1918; 138 households and about 500 residents in 2005; 220 rooms, four storeys plus basement, c. 15.8 m tall, 4,937 m²; two candidates for the architect.',
      accessed: '2026-12-18'
    }
  ];

  var CATEGORIES = [
    { id: 'stay', zh: '入住与前台', en: 'Stay & front desk' },
    { id: 'facility', zh: '客房与设施', en: 'Rooms & facilities' },
    { id: 'area', zh: '周边', en: 'Neighbourhood' },
    { id: 'transport', zh: '交通', en: 'Getting around' },
    { id: 'history', zh: '建筑历史', en: 'History' }
  ];

  // demo: true 表示答案含自拟住宿口径；src 为空表示非史实、无需外部出处。
  var QA = [
    // ───────────── 入住与前台 (11) ─────────────
    {
      id: 'checkin', cat: 'stay', demo: true, src: [],
      q: { zh: '几点可以入住？几点退房？', en: 'What time is check-in and check-out?' },
      a: {
        zh: '入住时间为 15:00 后，退房时间为 12:00 前（本页演示口径，实际以预订确认和前台安排为准）。办理入住由前台按公安规定查验，这个页面不填写、不保存任何证件信息。',
        en: 'Check-in starts at 3:00 pm and check-out is by 12:00 noon (demo policy shown here; your booking confirmation and the front desk take precedence). The front desk handles ID verification on arrival—this page never asks for or stores your ID.'
      },
      kw: {
        zh: ['入住', '退房', '几点入住', '几点退房', '办理入住', '退房时间', '入住时间', '几点可以入住'],
        en: ['check in', 'check out', 'check in time', 'check out time', 'what time is check in', 'what time is check out', 'arrival time', 'departure time']
      }
    },
    {
      id: 'early_late', cat: 'stay', demo: true, src: [],
      q: { zh: '可以提前入住或延迟退房吗？', en: 'Can I check in early or check out late?' },
      a: {
        zh: '可以向前台提出，视当天房态安排，可能产生费用（演示口径，以酒店实际政策为准）。如果早到，可先把行李寄存在前台，轻装出门，前台会给你一张行李牌。',
        en: 'Ask the front desk—we\u2019ll do our best based on availability that day, and a fee may apply (demo policy; the hotel\u2019s actual policy prevails). If you arrive early, leave your luggage at the front desk, get a tag, and head out light.'
      },
      kw: {
        zh: ['提前入住', '延迟退房', '晚点退房', '早到', '提前到', '晚退房', '延退', '可以晚点退房', '能提前入住'],
        en: ['early check in', 'check in early', 'early arrival', 'late check out', 'checkout late', 'late checkout', 'extend my stay', 'arrive early', 'stay later']
      }
    },
    {
      id: 'luggage', cat: 'stay', demo: true, src: [],
      q: { zh: '可以寄存行李吗？', en: 'Can I leave my luggage at the hotel?' },
      a: {
        zh: '入住前和退房当天都可以免费寄存在前台（演示口径）；贵重物品、证件和现金请随身携带。取行李时凭前台给的行李牌领取，具体以现场安排为准。',
        en: 'Yes—storage is free at the front desk before check-in and on your check-out day (demo policy). Keep valuables, travel documents and cash with you, and collect your bags with the tag you\u2019re given.'
      },
      kw: {
        zh: ['行李', '寄存', '行李寄存', '寄存行李', '存包', '箱子', '背包', '行李牌', '寄存箱子'],
        en: ['luggage', 'baggage', 'bags', 'store bags', 'leave my bags', 'leave my luggage', 'luggage storage', 'store luggage', 'suitcase']
      }
    },
    {
      id: 'breakfast', cat: 'stay', demo: true, src: [],
      q: { zh: '早餐几点？在哪里吃？', en: 'What time is breakfast, and where is it served?' },
      a: {
        zh: '早餐时间为 07:00–10:00，地点在一楼餐厅（演示口径）。是否含早、用餐方式以你的预订确认和入住时前台的说明为准。',
        en: 'Breakfast is served from 7:00 to 10:00 am in the ground-floor restaurant (demo policy). Whether it\u2019s included and how it\u2019s served depends on your booking and what the front desk confirms at check-in.'
      },
      kw: {
        zh: ['早餐', '早饭', '早点', '餐厅', '用餐', '包早餐', '含早', '几点吃早饭'],
        en: ['breakfast', 'morning meal', 'where to eat breakfast', 'breakfast time', 'breakfast included', 'eat breakfast', 'serve breakfast', 'what time is breakfast']
      }
    },
    {
      id: 'wifi', cat: 'stay', demo: true, src: [],
      q: { zh: 'Wi-Fi 怎么连？密码是多少？', en: 'How do I connect to Wi-Fi, and what\u2019s the password?' },
      a: {
        zh: 'Wi-Fi 名称是 BagongHouse-Guest（演示），密码请向前台索取（本页不显示密码，也不保存你的设备信息）。如果连不上，点右上角“转前台”，前台会记录并处理。',
        en: 'The network is called BagongHouse-Guest (demo). Ask the front desk for the current password—this page doesn\u2019t display or store it. If you can\u2019t get online, use “Front desk” at the top right and the team will follow up.'
      },
      kw: {
        zh: ['wifi', 'wi-fi', '无线', '无线网', '网络', '上网', '密码', '网速', '连不上', '网连不上'],
        en: ['wifi', 'wi fi', 'internet', 'password', 'network', 'connection', 'connect', 'online', 'wireless']
      }
    },
    {
      id: 'frontdesk', cat: 'stay', demo: true, src: [],
      q: { zh: '怎么联系前台？前台有人吗？', en: 'How do I reach the front desk? Is someone there 24 hours?' },
      a: {
        zh: '前台 24 小时有人。客房电话拨 0 可转前台；页面上点“转前台”可一键生成转接单，前台能看到你的问题、语言和留言。前台直线电话在 CONFIG 里填入真实号码后即可一键拨打（当前为占位）。',
        en: 'The front desk is staffed 24 hours. Dial 0 from your room phone, or tap “Front desk” on this page to create a handoff ticket with your question and language. The direct number stays a placeholder until the hotel adds it in CONFIG.'
      },
      kw: {
        zh: ['前台', '联系前台', '电话', '分机', '工作人员', '有人吗', '客服', '人工', '前台电话', '转人工', '找前台'],
        en: ['front desk', 'reception', 'call someone', 'phone number', 'extension', 'staff', 'human', 'talk to someone', 'operator', 'contact the hotel', 'reach the front desk']
      }
    },
    {
      id: 'quiet', cat: 'stay', demo: true, src: [],
      q: { zh: '晚上可以保持安静吗？', en: 'What are the quiet hours at night?' },
      a: {
        zh: '22:00–08:00 是安静时段，请在走廊、楼梯和客房内放低音量（演示口径）。这栋老建筑保留木楼梯，声音容易传开，请轻步慢行，也请随手轻声关门。',
        en: 'Quiet hours run from 10:00 pm to 8:00 am—please keep your voice down in corridors, on the stairs and in your room (demo policy). The original wooden staircases carry sound, so walk gently and close your door softly.'
      },
      kw: {
        zh: ['安静', '噪音', '吵', '声音', '小声', '晚上', '睡眠', '隔音', '很吵', '安静时段'],
        en: ['quiet', 'noise', 'noisy', 'sleep', 'silence', 'quiet hours', 'loud', 'keep it down']
      }
    },
    {
      id: 'invoice', cat: 'stay', demo: true, src: [],
      q: { zh: '可以开发票吗？', en: 'Can I get an invoice for my stay?' },
      a: {
        zh: '可以，请到前台办理（演示口径）。这个页面不收集邮箱、抬头等开票信息，也不保存任何证件；办理时请直接与前台确认抬头和接收方式。',
        en: 'Yes—please ask at the front desk (demo policy). This page doesn\u2019t collect billing details, email addresses or IDs; confirm the invoice title and delivery method with the team directly.'
      },
      kw: {
        zh: ['发票', '开票', '抬头', '报销', '水单', '开发票'],
        en: ['invoice', 'receipt', 'billing', 'tax invoice', 'bill', 'vat invoice']
      }
    },
    {
      id: 'visitors', cat: 'stay', demo: true, src: [],
      q: { zh: '朋友可以来房间吗？', en: 'Can my friends visit my room?' },
      a: {
        zh: '访客请先到前台说明（演示口径）。出于安全与安静考虑，22:00 后不建议访客进入客房楼层；在公共区域见面更合适，前台可协助安排会面空间。',
        en: 'Please have visitors check in at the front desk first (demo policy). For everyone\u2019s safety and quiet, we ask that guests don\u2019t bring visitors to room floors after 10:00 pm; meeting in the public areas is the better option, and the front desk can help arrange a space.'
      },
      kw: {
        zh: ['访客', '朋友', '客人', '来访', '找人', '带人', '朋友来访', '带朋友'],
        en: ['visitor', 'visitors', 'friend', 'friends', 'visit', 'guest coming', 'bring someone', 'bring a friend']
      }
    },
    {
      id: 'emergency', cat: 'stay', demo: false, src: [],
      q: { zh: '紧急情况怎么办？', en: 'What should I do in an emergency?' },
      a: {
        zh: '火警拨 119，急救拨 120，报警拨 110；同时联系前台（客房电话拨 0）。请按现场疏散指示撤离，不要乘坐电梯，不要返回取行李。前台 24 小时有人。',
        en: 'Call 119 for fire, 120 for an ambulance and 110 for police, and alert the front desk (dial 0 from your room phone). Follow the evacuation signs, don\u2019t use the lift, and don\u2019t go back for your luggage. Someone is at the front desk 24 hours a day.'
      },
      kw: {
        zh: ['紧急', '火警', '急救', '报警', '医院', '生病', '受伤', '救命', '119', '120', '110', '火灾', '医生', '急诊'],
        en: ['emergency', 'fire', 'ambulance', 'police', 'hospital', 'doctor', 'sick', 'hurt', 'help', '119', '120', '110', 'medical']
      }
    },
    {
      id: 'rates', cat: 'stay', demo: true, src: [],
      q: { zh: '房价多少？可以续住或改预订吗？', en: 'How much is a room? Can I extend or change my booking?' },
      a: {
        zh: '房价、余房和改订政策以官方预订渠道或前台为准，这个页面不报价、也不收集支付信息（演示口径）。需要具体报价、续住或改预订，请点“转前台”留下需求，前台会按当天房态回复。',
        en: 'Rates, availability and change policies come from the official booking channel or the front desk—this page doesn\u2019t quote prices or collect payment details (demo policy). For a quote, an extension or a change, tap “Front desk” and leave your request; the team will reply based on that day\u2019s availability.'
      },
      kw: {
        zh: ['房价', '报价', '预订', '订房', '房费', '续住', '改预订', '住一晚多少钱', '房价多少', '房费多少', '订酒店'],
        en: ['how much is a room', 'how much per night', 'room price', 'room rate', 'rate for a room', 'booking', 'reserve', 'stay another night', 'extend booking', 'change booking', 'price of a room']
      }
    },

    // ───────────── 客房与设施 (8) ─────────────
    {
      id: 'amenities', cat: 'facility', demo: true, src: [],
      q: { zh: '房间里有什么？有吹风机和拖鞋吗？', en: 'What\u2019s in the room? Is there a hairdryer and are slippers provided?' },
      a: {
        zh: '客房保留了老建筑的窗型和木楼梯，配有空调、热水、烧水壶、吹风机、拖鞋和基础洗漱用品（演示口径）。如需额外枕头、被子或儿童用品，打电话给前台即可。',
        en: 'Rooms keep the original windows and wooden stairs and come with air conditioning, hot water, a kettle, a hairdryer, slippers and basic toiletries (demo policy). Call the front desk if you need extra pillows, a blanket or items for children.'
      },
      kw: {
        zh: ['房间', '设施', '吹风机', '拖鞋', '洗漱', '牙具', '牙刷', '毛巾', '枕头', '被子', '烧水壶', '热水壶', '矿泉水', '客房用品', '房间里有什么'],
        en: ['amenity', 'amenities', 'hairdryer', 'hair dryer', 'slippers', 'toiletries', 'toothbrush', 'towel', 'pillow', 'blanket', 'kettle', 'what is in the room', 'what is in my room', 'room facilities', 'in my room']
      }
    },
    {
      id: 'extrabed', cat: 'facility', demo: true, src: [],
      q: { zh: '可以加床或提供婴儿床吗？', en: 'Can I add an extra bed or a crib?' },
      a: {
        zh: '可以向前台咨询，视房型和当天情况安排（演示口径）。巴公套房面积较大，更适合加床；婴儿床数量有限，建议入住前先和前台确认。加床可能产生费用。',
        en: 'Ask the front desk—it depends on the room type and availability (demo policy). The Bagong Suites are the roomiest for an extra bed, and cribs are limited, so it\u2019s best to check before you arrive. An extra bed may cost extra.'
      },
      kw: {
        zh: ['加床', '婴儿床', '宝宝床', '儿童床', '加被', '多人', '加枕头', '加被子'],
        en: ['extra bed', 'rollaway', 'crib', 'cot', 'baby bed', 'children', 'add a bed', 'extra pillow']
      }
    },
    {
      id: 'smoking', cat: 'facility', demo: true, src: [],
      q: { zh: '房间可以吸烟吗？', en: 'Can I smoke in the room?' },
      a: {
        zh: '全部客房和室内公共区域禁烟（演示口径），电子烟同样适用。请勿在房间、走廊和楼梯间吸烟；需要吸烟请先问前台室外指定位置。',
        en: 'All rooms and indoor public areas are non-smoking (demo policy), and that includes e-cigarettes. Please don\u2019t smoke in rooms, corridors or stairwells; ask the front desk where the designated outdoor spot is.'
      },
      kw: {
        zh: ['吸烟', '抽烟', '香烟', '电子烟', '烟', '无烟', '禁烟', '吸烟区', '房间可以吸烟', '房间抽烟', '可以吸烟吗'],
        en: ['smoke', 'smoking', 'cigarette', 'e cigarette', 'vape', 'non smoking', 'smokefree', 'smoke area', 'smoke in the room', 'smoking in the room', 'can i smoke']
      }
    },
    {
      id: 'pets', cat: 'facility', demo: true, src: [],
      q: { zh: '可以带宠物吗？', en: 'Are pets allowed?' },
      a: {
        zh: '导盲犬和辅助犬可以入住；其他宠物请先与前台确认（演示口径），酒店可能安排特定房型并收取清洁费。请不要让宠物单独留在房间。',
        en: 'Guide dogs and assistance dogs are welcome. For other pets, please check with the front desk first (demo policy)—we may assign a specific room type and charge a cleaning fee. Please don\u2019t leave pets alone in the room.'
      },
      kw: {
        zh: ['宠物', '狗', '猫', '带狗', '带猫', '导盲犬', '动物', '带宠物'],
        en: ['pet', 'pets', 'dog', 'dogs', 'cat', 'cats', 'animal', 'guide dog', 'support animal']
      }
    },
    {
      id: 'laundry', cat: 'facility', demo: true, src: [],
      q: { zh: '有洗衣服务吗？', en: 'Do you offer laundry service?' },
      a: {
        zh: '请向前台咨询洗衣和熨烫服务（演示口径），前台会告知当天是否可以收洗、送回时间与费用。这个页面不提供自助洗衣房信息。',
        en: 'Ask the front desk about laundry and pressing (demo policy)—they\u2019ll tell you whether same-day collection is available, when items come back and what it costs. This page doesn\u2019t list a self-service laundry room.'
      },
      kw: {
        zh: ['洗衣', '洗衣服', '干洗', '熨烫', '熨斗', '脏衣服', '清洁', '洗衣房'],
        en: ['laundry', 'wash clothes', 'dry cleaning', 'iron', 'ironing', 'clothes cleaning', 'laundromat']
      }
    },
    {
      id: 'ac', cat: 'facility', demo: true, src: [],
      q: { zh: '空调和热水怎么用？', en: 'How do the air conditioning and hot water work?' },
      a: {
        zh: '房内空调和热水按客房提示操作（演示口径）；老建筑管线独立，热水可能需要放一会儿才热。若空调不工作、热水不热或停水，请联系前台，工程人员会尽快处理。',
        en: 'Use the in-room instructions for the AC and hot water (demo policy). The historic building has its own plumbing, so hot water may take a moment to arrive. If the AC won\u2019t start, the water stays cold or goes off, call the front desk and maintenance will come as soon as they can.'
      },
      kw: {
        zh: ['空调', '热水', '暖气', '冷气', '温度', '热', '洗澡', '没热水', '停水', '工程', '空调怎么开', '热水不热'],
        en: ['air conditioning', 'ac', 'heating', 'hot water', 'shower', 'cold water', 'temperature', 'room too cold', 'room too hot', 'no hot water']
      }
    },
    {
      id: 'accessibility', cat: 'facility', demo: true, src: [],
      q: { zh: '有电梯吗？方便老人和轮椅吗？', en: 'Is there a lift, and is the hotel suitable for older guests or wheelchair users?' },
      a: {
        zh: '巴公房子是 1910 年的历史建筑，保留了原有木楼梯，无障碍通行条件有限；是否有电梯以及可用的无障碍客房，请提前与前台确认（以现场为准）。前台可协助搬运行李、安排低楼层房间。',
        en: 'Bagong House is a historic 1910 building with its original wooden staircases, so step-free access is limited. Please check with the front desk in advance about lift access and accessible rooms (subject to what\u2019s on site). Staff can help with luggage and arrange a lower-floor room.'
      },
      kw: {
        zh: ['电梯', '楼梯', '无障碍', '轮椅', '老人', '老年人', '行动不便', '楼层', '搬行李', '腿脚', '有没有电梯'],
        en: ['elevator', 'lift', 'stairs', 'wheelchair', 'accessible', 'accessibility', 'elderly', 'older', 'disabled', 'mobility', 'step free']
      }
    },
    {
      id: 'safety', cat: 'facility', demo: true, src: [],
      q: { zh: '贵重物品和房卡怎么保管？', en: 'How should I keep my valuables and room key safe?' },
      a: {
        zh: '请随身保管护照、钱包和贵重物品，不要留在公共区域；离开房间时关好门窗。房卡或钥匙遗失请立即联系前台（客房电话拨 0），前台会按酒店流程处理。这个页面不记录任何证件信息。',
        en: 'Keep your passport, wallet and valuables with you, and never leave them in public areas; close windows and lock the door when you go out. If you lose your key card, tell the front desk right away (dial 0 from your room phone). This page never records ID details.'
      },
      kw: {
        zh: ['贵重物品', '房卡', '钥匙', '遗失', '丢了', '安全', '保险箱', '护照', '小偷', '门锁', '房间安全'],
        en: ['valuables', 'safe', 'safety', 'key card', 'keycard', 'lost key', 'lock', 'locker', 'secure', 'lost key card']
      }
    },

    // ───────────── 周边 (7) ─────────────
    {
      id: 'lihuangpi', cat: 'area', demo: false, src: [],
      q: { zh: '周边有什么好逛的？', en: 'What\u2019s worth exploring nearby?' },
      a: {
        zh: '出门就是黎黄陂路历史街区，沿街是咖啡馆、小店和老建筑，适合慢慢散步；步行到汉口江滩约 10–15 分钟，到江汉路步行街约 15–20 分钟（均为地图估算，以导航为准）。傍晚出门最舒服。',
        en: 'You\u2019re right on the Lihuangpi Road historic block—cafés, small shops and old buildings make an easy stroll. Hankou Riverside Park is about a 10–15 minute walk and Jianghan Road Pedestrian Street 15–20 minutes (map estimates; trust your navigation). Late afternoon is the nicest time to head out.'
      },
      kw: {
        zh: ['附近', '周边', '好玩', '逛', '散步', '黎黄陂路', '景点', '老建筑', '去哪玩', '怎么玩', '附近有什么', '周边有什么'],
        en: ['nearby', 'around', 'explore', 'what to do', 'attractions', 'lihuangpi', 'walk', 'stroll', 'neighborhood', 'things to do', 'what is nearby']
      }
    },
    {
      id: 'river', cat: 'area', demo: false, src: [],
      q: { zh: '汉口江滩怎么走？', en: 'How do I get to Hankou Riverside Park?' },
      a: {
        zh: '出酒店沿洞庭街或沿江大道向长江方向步行约 10–15 分钟（地图估算）。江滩适合傍晚看江景和夜景，风大时带件外套；沿江大道一侧有多个入口，以导航为准。',
        en: 'Walk toward the Yangtze along Dongting Street or Yanjiang Avenue—about 10–15 minutes (map estimate). It\u2019s best at dusk for river and city views; bring a light jacket when it\u2019s windy. There are several entrances along Yanjiang Avenue; follow your map.'
      },
      kw: {
        zh: ['汉口江滩', '江滩', '长江', '江景', '江边', '看江', '夜景', '堤岸'],
        en: ['riverside', 'river', 'yangtze', 'riverside park', 'hankou riverside', 'waterfront', 'river view', 'promenade']
      }
    },
    {
      id: 'jianghan', cat: 'area', demo: false, src: [],
      q: { zh: '江汉路步行街远吗？', en: 'Is Jianghan Road Pedestrian Street within walking distance?' },
      a: {
        zh: '步行约 15–20 分钟（约 1.2–1.4 公里，地图估算），打车约 5 分钟。江汉路和黎黄陂路风格不同：这边是安静的老街区，江汉路更热闹，适合购物和吃小吃；回程可顺路看夜景。',
        en: 'It\u2019s a 15–20 minute walk (about 1.2–1.4 km, map estimate) or a 5-minute taxi ride. It\u2019s the livelier counterpart to Lihuangpi Road—better for shopping and street food—so go for dinner and stroll back past the old block at night.'
      },
      kw: {
        zh: ['江汉路', '步行街', '购物', '商场', '买东西', '热闹', '江汉路步行街'],
        en: ['jianghan road', 'jianghan', 'pedestrian street', 'shopping', 'shops', 'mall']
      }
    },
    {
      id: 'museum', cat: 'area', demo: false, src: [],
      q: { zh: '附近有什么博物馆或老建筑可以看？', en: 'Which museums or historic sites are nearby?' },
      a: {
        zh: '八七会议会址纪念馆在鄱阳街，步行可达；宋庆龄汉口旧居纪念馆沿沿江大道步行约 5–10 分钟；武汉美术馆（汉口馆）在中山大道，步行约 10 分钟（地图估算）。开放时间和预约要求以各馆官方公告为准，周一通常闭馆。',
        en: 'The August 7 Conference Site Museum is on Poyang Street, within walking distance; the Soong Ching-ling Hankou Residence is about a 5–10 minute walk along Yanjiang Avenue; and the Wuhan Art Museum (Hankou) on Zhongshan Avenue is roughly 10 minutes away (map estimates). Check opening hours and booking rules with each venue—many close on Mondays.'
      },
      kw: {
        zh: ['博物馆', '纪念馆', '八七会议', '宋庆龄', '美术馆', '展览', '历史建筑', '老建筑', '参观', '预约', '纪念馆在哪', '有什么博物馆', '博物馆或老建筑'],
        en: ['museum', 'museums', 'memorial', 'gallery', 'art museum', 'exhibition', 'historic site', 'soong', 'august 7']
      }
    },
    {
      id: 'food', cat: 'area', demo: false, src: [],
      q: { zh: '附近有什么好吃的？热干面去哪吃？', en: 'Where can I find good local food, like hot dry noodles?' },
      a: {
        zh: '黎黄陂路、兰陵路和胜利街一带小馆和咖啡馆集中：早上可以找热干面、豆皮、面窝和蛋酒，中午晚上有家常菜、面馆和西餐。想吃哪一类、预算多少，问前台要当天推荐更稳。',
        en: 'The lanes around Lihuangpi Road, Lanling Road and Shengli Street are packed with small restaurants and cafés. For breakfast, look for hot dry noodles, doupi, mianwo and egg rice wine; later in the day there are home-style kitchens, noodle shops and Western food. Ask the front desk for a same-day recommendation that fits your taste and budget.'
      },
      kw: {
        zh: ['美食', '好吃的', '吃饭', '餐厅', '热干面', '豆皮', '面窝', '蛋酒', '小吃', '推荐', '本地菜', '西餐', '吃早饭'],
        en: ['food', 'restaurant', 'restaurants', 'noodles', 'hot dry noodles', 'local food', 'lunch', 'dinner', 'where to eat', 'recommendation', 'good food']
      }
    },
    {
      id: 'night', cat: 'area', demo: false, src: [],
      q: { zh: '晚上去哪喝一杯或喝咖啡？', en: 'Where can I get a coffee or a drink in the evening?' },
      a: {
        zh: '黎黄陂路一带咖啡馆和酒吧不少，适合晚上散步后坐坐。酒店四楼有 1910 Bar，另有巴公小酒馆 Le Marchand（公开资料，营业时间以现场为准）；也可以请前台推荐当天的营业去处。',
        en: 'Lihuangpi Road has plenty of cafés and bars, good for a drink after an evening walk. In the hotel, 1910 Bar is on the fourth floor, along with the bistro Le Marchand (public information; check current hours on site). The front desk can also suggest places open that night.'
      },
      kw: {
        zh: ['酒吧', '咖啡', '咖啡馆', '喝一杯', '喝酒', '夜生活', '小酒馆', '咖啡厅', '晚上去哪', '晚上有什么'],
        en: ['bar', 'bars', 'coffee', 'cafe', 'café', 'drink', 'evening', 'nightlife', 'bistro', 'cocktail', 'evening drink']
      }
    },
    {
      id: 'convenience', cat: 'area', demo: false, src: [],
      q: { zh: '附近有便利店和药店吗？', en: 'Are there convenience stores and pharmacies nearby?' },
      a: {
        zh: '沿黎黄陂路、洞庭街和胜利街步行几分钟就有便利店和药店（地图估算，以实际营业为准）。需要处方药或特殊药品，建议先问前台最近的 24 小时药房；身体不适请拨 120 或让前台协助。',
        en: 'You\u2019ll find convenience stores and pharmacies a few minutes\u2019 walk away along Lihuangpi Road, Dongting Street and Shengli Street (map estimate; check that they\u2019re open). For prescription or specialist medicine, ask the front desk about the nearest 24-hour pharmacy; if you feel unwell, call 120 or ask the desk for help.'
      },
      kw: {
        zh: ['便利店', '超市', '药店', '买药', '饮料', '日用品', '买东西', '医务室', '药房', '商店'],
        en: ['convenience store', 'convenience', 'supermarket', 'pharmacy', 'drugstore', 'medicine', 'drug store', 'snacks', 'supplies']
      }
    },

    // ───────────── 交通 (6) ─────────────
    {
      id: 'metro', cat: 'transport', demo: false, src: [],
      q: { zh: '最近的地铁站怎么走？', en: 'How do I get to the nearest metro station?' },
      a: {
        zh: '最近的是地铁 2 号线与 6 号线的江汉路站，步行约 15–20 分钟（地图估算）；拖大件行李建议打车，约 5 分钟。江汉路站乘 2 号线可直达汉口火车站和天河机场，具体首末班车以武汉地铁官方为准。',
        en: 'Jianghan Road Station on Lines 2 and 6 is the closest, about a 15–20 minute walk (map estimate); with heavy luggage, a taxi takes around 5 minutes. Line 2 runs directly to Hankou Railway Station and Tianhe Airport—check first and last train times with Wuhan Metro.'
      },
      kw: {
        zh: ['地铁', '地铁站', '最近的地铁', '江汉路站', '2号线', '6号线', '轻轨', '乘车', '地铁怎么走', '坐地铁'],
        en: ['metro', 'subway', 'underground', 'tube', 'metro station', 'subway station', 'line 2', 'line 6', 'jianghan road station', 'train station']
      }
    },
    {
      id: 'airport', cat: 'transport', demo: false, src: [],
      q: { zh: '去天河机场怎么走？要多久？', en: 'How do I get to Tianhe Airport, and how long does it take?' },
      a: {
        zh: '天河机场距酒店约 25–30 公里（地图估算），打车约 45–60 分钟，视路况而定，建议至少提前 2 小时到机场。也可步行或打车到江汉路站，乘地铁 2 号线直达机场，约 50 分钟；国际航班请更早出发。',
        en: 'Tianhe Airport is roughly 25–30 km away (map estimate). A taxi takes about 45–60 minutes depending on traffic—allow at least two hours before departure. Alternatively, go to Jianghan Road Station and take Metro Line 2 straight to the airport, around 50 minutes. For international flights, leave earlier.'
      },
      kw: {
        zh: ['机场', '天河机场', '飞机', '航班', '坐飞机', '去机场', '多久', '乘机', '航站楼'],
        en: ['airport', 'tianhe airport', 'flight', 'flights', 'plane', 'fly out', 'how far is the airport', 'how long to airport', 'terminal']
      }
    },
    {
      id: 'station', cat: 'transport', demo: false, src: [],
      q: { zh: '去火车站怎么走？', en: 'How do I get to the railway stations?' },
      a: {
        zh: '汉口火车站约 6–7 公里，打车约 15–20 分钟，也可在江汉路站乘地铁 2 号线直达（地图估算）。武昌火车站约 10 公里、武汉火车站约 18–20 公里，打车约 25–45 分钟；乘高铁请把堵车时间算进去，提前出发。',
        en: 'Hankou Railway Station is about 6–7 km away—15–20 minutes by taxi, or a direct ride on Metro Line 2 from Jianghan Road (map estimates). Wuchang Station is roughly 10 km and Wuhan Station 18–20 km, around 25–45 minutes by taxi. If you\u2019re catching a high-speed train, allow extra time for traffic.'
      },
      kw: {
        zh: ['火车站', '汉口站', '汉口火车站', '武昌站', '武昌火车站', '武汉站', '高铁', '动车', '火车', '坐火车'],
        en: ['railway station', 'train station', 'railway', 'hankou station', 'wuchang station', 'wuhan station', 'high speed train', 'train', 'rail']
      }
    },
    {
      id: 'ferry', cat: 'transport', demo: false, src: [],
      q: { zh: '可以坐轮渡游长江吗？', en: 'Can I take the ferry across the Yangtze?' },
      a: {
        zh: '从酒店步行约 10–12 分钟可到粤汉码头（地图估算），有轮渡前往武昌中华路一带；班次、票价和天气停航信息以码头当天公告为准。傍晚乘船看两岸灯光很合适，提前 20 分钟到码头更稳妥。',
        en: 'Yuehan Wharf is about a 10–12 minute walk from the hotel (map estimate), with ferries across to the Zhonghua Road area in Wuchang. Check the day\u2019s timetable, fares and weather cancellations at the wharf. Dusk is a lovely time to cross for the lights on both banks—arrive 20 minutes early.'
      },
      kw: {
        zh: ['轮渡', '渡轮', '码头', '粤汉码头', '坐船', '游船', '中华路', '渡江'],
        en: ['ferry', 'ferry terminal', 'wharf', 'boat', 'river cruise', 'cruise', 'pier', 'cross the river']
      }
    },
    {
      id: 'taxi', cat: 'transport', demo: true, src: [],
      q: { zh: '好打车吗？可以帮我叫车吗？', en: 'Is it easy to get a taxi? Can the front desk call one for me?' },
      a: {
        zh: '可以请前台帮忙叫出租车（演示口径），也可以用手机叫车软件。黎黄陂路、洞庭街一带道路较窄，早晚高峰和周末容易堵车，建议错峰出门并预留 10–15 分钟；上车前确认目的地和计价方式。',
        en: 'Yes—ask the front desk to call a taxi (demo policy), or use a ride-hailing app. The streets around Lihuangpi Road and Dongting Street are narrow and get busy at rush hour and on weekends, so build in 10–15 extra minutes. Confirm your destination and the fare before you get in.'
      },
      kw: {
        zh: ['打车', '出租车', '叫车', '网约车', '滴滴', '交通', '帮我叫车', '打不到车'],
        en: ['taxi', 'cab', 'call a taxi', 'ride hailing', 'uber', 'didi', 'get a taxi', 'hailing']
      }
    },
    {
      id: 'parking', cat: 'transport', demo: true, src: [],
      q: { zh: '有停车场吗？怎么收费？', en: 'Is there parking? How much does it cost?' },
      a: {
        zh: '历史街区道路较窄，酒店停车位和合作停车场以现场安排为准；目前具体位置、车位数量和收费待酒店确认。请提前联系前台（或点“转前台”留单），我们会按当天情况回复，请不要直接把车停在路边。',
        en: 'The historic streets are narrow, and parking depends on what\u2019s available on site; the exact lot, number of spaces and rates still need confirming with the hotel. Contact the front desk in advance (or leave a request via “Front desk”) and we\u2019ll reply based on that day\u2019s availability. Please don\u2019t leave your car on the street.'
      },
      kw: {
        zh: ['停车', '停车场', '车位', '泊车', '自驾', '车停哪', '停车费', '有地方停车吗', '停车多少钱', '停车怎么收费'],
        en: ['parking', 'car park', 'park the car', 'garage', 'parking fee', 'parking lot', 'drive', 'where to park', 'is there parking', 'parking available', 'where can i park']
      }
    },

    // ───────────── 建筑历史 (8) ─────────────
    {
      id: 'building', cat: 'history', demo: false, src: ['S1', 'S2', 'S5'],
      q: { zh: '巴公房子有什么历史？', en: 'What\u2019s the history of Bagong House?' },
      a: {
        zh: '巴公房子由俄国茶商巴诺夫兄弟（俗称“巴公”）建于 1910 年，是近代古典复兴式红砖建筑，也是中俄万里茶道的重要遗存；最初是高端公寓，后来长期作为民居，2016 年腾退修缮，2024 年 12 月 5 日以“武汉风貌巴公邸酒店”重新开放。出处见文末来源 S1、S2、S5。',
        en: 'Built in 1910 for the Russian tea merchants the Panov brothers (known locally as “Bagong”), Bagong House is a red-brick apartment block in the classical revival style and an important relic of the China–Russia Tea Road. It began as upscale flats, served as homes for decades, was vacated for restoration in 2016 and reopened on 5 December 2024 as the Wuhan Hospitality Bagong House hotel. Sources: S1, S2, S5.'
      },
      kw: {
        zh: ['历史', '这栋楼', '巴公房子', '什么时候建', '哪年建', '哪一年建', '由来', '故事', '介绍', '简介', '前世今生', '老房子', '这栋建筑'],
        en: ['history', 'historic', 'story of the building', 'about the building', 'about bagong house', 'when was it built', 'background', 'old building', 'the history of this building', 'this building']
      }
    },
    {
      id: 'panov', cat: 'history', demo: false, src: ['S1', 'S5', 'S6'],
      q: { zh: '巴诺夫是谁？为什么叫“巴公房子”？', en: 'Who was Panov, and why is it called Bagong House?' },
      a: {
        zh: '巴诺夫是 19 世纪来汉口的俄国茶商，和兄弟一起经营茶叶贸易，人们称他们“巴公”，房子因此得名。地方志记载巴诺夫在汉口做了 52 年茶叶贸易；维基百科补充他 1869 年来汉口、1896 年任俄租界市政会议常务董事，这些细节属二手资料，正式讲解建议以官方资料为准（S1、S5、S6）。',
        en: 'Panov was a Russian tea merchant who came to Hankou in the 19th century and built his fortune in the tea trade with his brothers; locals called them “Bagong”, hence the name. The local chronicles say Panov spent 52 years trading tea in Hankou, while Wikipedia adds that he arrived in 1869 and joined the Russian concession\u2019s municipal council in 1896—useful details, but check them against official sources before presenting them as fact (S1, S5, S6).'
      },
      kw: {
        zh: ['巴诺夫', '巴公', '名字', '为什么叫', '俄国', '茶商', '兄弟', '商人', '谁建的', '谁设计', '阜昌'],
        en: ['panov', 'who was', 'who built', 'name', 'why called', 'russian', 'tea merchant', 'merchant', 'brothers', 'bagong']
      }
    },
    {
      id: 'style', cat: 'history', demo: false, src: ['S1', 'S2', 'S4'],
      q: { zh: '这栋楼为什么是三角形的？是什么建筑风格？', en: 'Why is the building triangular, and what style is it?' },
      a: {
        zh: '巴公房子立在鄱阳街、洞庭街和兰陵路交会的三角地块上，所以平面呈三角形，中间留出三角形天井，转角像船头，被称为乘风破浪的大船。建筑是近代古典复兴式红砖清水墙、砖木结构；长江日报提到清水墙约 8000 平方米、用砖约 56 万块（S1、S4）。',
        en: 'Bagong House stands on the wedge where Poyang Street, Dongting Street and Lanling Road meet, so the plan is triangular with a triangular courtyard in the middle; the pointed corner looks like the bow of a ship. It\u2019s a red-brick, brick-and-timber building in the classical revival style. Changjiang Daily cites around 8,000 square metres of exposed brickwork and roughly 560,000 bricks (S1, S4).'
      },
      kw: {
        zh: ['三角形', '为什么三角形', '风格', '建筑风格', '天井', '船', '红砖', '清水墙', '设计', '砖木', '造型', '外观', '为什么是三角'],
        en: ['triangle', 'triangular', 'why triangular', 'style', 'architecture', 'architectural style', 'courtyard', 'red brick', 'red brick building', 'brick', 'ship', 'shape']
      }
    },
    {
      id: 'bigsmall', cat: 'history', demo: false, src: ['S1', 'S4'],
      q: { zh: '大巴公和小巴公是什么？', en: 'What are “Big Bagong” and “Little Bagong”?' },
      a: {
        zh: '巴公房子由两座相邻建筑组成：靠兰陵路的是“大巴公”，靠黎黄陂路的是“小巴公”，两座楼之间是三角形天井。现在的酒店把两部分连成一个整体，公共区域和客房分布在不同位置，具体动线可问前台（S1）。',
        en: 'The property is made up of two adjoining blocks: the larger one along Lanling Road is known as “Big Bagong”, and the smaller one on Lihuangpi Road as “Little Bagong”, with a triangular courtyard between them. The hotel now links both, and the front desk can point you to the public areas and rooms (S1).'
      },
      kw: {
        zh: ['大巴公', '小巴公', '两栋', '两部分', '大小', '兰陵路', '合并'],
        en: ['big bagong', 'little bagong', 'two buildings', 'two parts', 'smaller', 'larger', 'lanling road']
      }
    },
    {
      id: 'heritage', cat: 'history', demo: false, src: ['S1', 'S2', 'S3', 'S4'],
      q: { zh: '巴公房子是文物吗？修缮过吗？', en: 'Is Bagong House a protected heritage building, and has it been restored?' },
      a: {
        zh: '是。2021 年巴公房子列入第八批湖北省文物保护单位，2019 年作为万里茶道相关遗产列入中国世界文化遗产预备名单；2016 年启动腾退，2022 年整体修缮接近完工，2023 年 5 月外立面亮相，保护修缮与再利用项目获 2023 年柏林设计奖建筑类银奖（S1、S2、S3、S4）。',
        en: 'Yes. In 2021 it was listed as a Hubei provincial cultural relic (eighth batch), and in 2019 it was included in China\u2019s Tentative List for World Heritage as part of the Tea Road. Residents were relocated from 2016, restoration was nearly complete in 2022 and the façade was unveiled in May 2023; the conservation and reuse project won a silver award in architecture at the 2023 Berlin Design Awards (S1, S2, S3, S4).'
      },
      kw: {
        zh: ['文物', '保护', '修缮', '修复', '获奖', '柏林', '省级', '世界遗产', '腾退', '改造', '银奖', '文保', '巴公房子是文物', '是文物保护单位', '是文物吗'],
        en: ['heritage', 'protected', 'cultural relic', 'restoration', 'restored', 'renovation', 'award', 'berlin design award', 'world heritage', 'silver', 'conserve', 'conservation']
      }
    },
    {
      id: 'hotel', cat: 'history', demo: false, src: ['S1'],
      q: { zh: '酒店什么时候开业？有多少间客房？', en: 'When did the hotel open, and how many rooms does it have?' },
      a: {
        zh: '武汉风貌巴公邸酒店于 2024 年 12 月 5 日开业，由原来的 200 多户民居改为 45 间客房，面积 45–170 平方米，其中 3 间巴公套房约 170 平方米；保留了 10 座木楼梯，一层设万里茶道展览馆，四层有 1910 Bar，另有巴公小酒馆 Le Marchand（S1）。',
        en: 'The Wuhan Hospitality Bagong House hotel opened on 5 December 2024. More than 200 former homes became 45 rooms ranging from 45 to 170 square metres, including three Bagong Suites of about 170 square metres. Ten original wooden staircases were kept, and the building now houses a Tea Road exhibition on the ground floor, 1910 Bar on the fourth floor and the bistro Le Marchand (S1).'
      },
      kw: {
        zh: ['酒店', '开业', '客房', '套房', '多少间', '多少房间', '几间房', '面积', '多大', '木楼梯', '巴公邸', '什么时候开业', '有多少间'],
        en: ['hotel', 'opened', 'rooms', 'how many rooms', 'suite', 'suites', 'size', 'wooden staircase', 'staircase', 'bagong house hotel', 'how many rooms does the hotel have']
      }
    },
    {
      id: 'exhibit', cat: 'history', demo: false, src: ['S1'],
      q: { zh: '楼里的万里茶道展览馆怎么参观？', en: 'How do I visit the Tea Road exhibition in the building?' },
      a: {
        zh: '展览馆位于一楼大巴公天井处，设 2 个展厅，展出青砖茶模板、清代茶刀和天平秤等与万里茶道有关的展品（长江日报 2024-12-06）。是否对非住客开放、如何预约和开放时间以酒店现场公告为准，建议先问前台（S1）。',
        en: 'The exhibition is on the ground floor by the Big Bagong courtyard and has two galleries with Tea Road objects such as a green-brick tea mould, a Qing-dynasty tea knife and a balance scale (Changjiang Daily, 6 Dec 2024). Whether non-guests can visit, how to book and the opening hours depend on the hotel\u2019s current notice—ask the front desk first (S1).'
      },
      kw: {
        zh: ['展览馆', '万里茶道', '茶道', '展览', '展厅', '青砖茶', '茶刀', '天平', '参观', '茶', '展品'],
        en: ['exhibition', 'tea road', 'tea', 'exhibit', 'museum', 'gallery', 'display', 'heritage exhibition', 'tea exhibition']
      }
    },
    {
      id: 'dining', cat: 'history', demo: false, src: ['S1'],
      q: { zh: '酒店里有什么餐厅和酒吧？', en: 'What restaurants and bars are in the hotel?' },
      a: {
        zh: '公开资料显示，四楼有 1910 Bar，一楼有巴公小酒馆 Le Marchand，由米其林星厨 Stefan Stiller 参与（长江日报 2024-12-06）。营业时间、菜单和是否接受非住客预订会调整，请以酒店当日信息为准，可以请前台帮忙预订（S1）。',
        en: 'Public reports list 1910 Bar on the fourth floor and the bistro Le Marchand on the ground floor, with Michelin-starred chef Stefan Stiller involved (Changjiang Daily, 6 Dec 2024). Opening hours, menus and availability for non-guests change, so check with the hotel on the day—the front desk can help with a booking (S1).'
      },
      kw: {
        zh: ['餐厅', '酒吧', '1910', '小酒馆', '米其林', '菜单', '预订', '营业时间', '酒店里有什么餐厅', '吃什么', 'le marchand'],
        en: ['restaurant', 'restaurants', 'bar', 'bistro', '1910 bar', 'le marchand', 'michelin', 'chef', 'menu', 'booking', 'dining', 'restaurants in the hotel']
      }
    }
  ];

  // 20 条验收自测（10 中 + 10 英），每条必须有唯一期望条目。
  var TEST20 = [
    { q: '几点可以入住？', id: 'checkin' },
    { q: '早饭几点在哪里吃', id: 'breakfast' },
    { q: '房间有拖鞋和吹风机吗', id: 'amenities' },
    { q: '附近有什么好逛的', id: 'lihuangpi' },
    { q: '去天河机场要多久', id: 'airport' },
    { q: '最近的地铁站怎么走', id: 'metro' },
    { q: '巴诺夫是谁？', id: 'panov' },
    { q: '这栋楼为什么是三角形', id: 'style' },
    { q: '巴公房子是文物吗', id: 'heritage' },
    { q: '怎么开发票', id: 'invoice' },
    { q: 'What time is check-in?', id: 'checkin' },
    { q: 'Is breakfast included and when is it served?', id: 'breakfast' },
    { q: 'Can I leave my luggage after checkout?', id: 'luggage' },
    { q: 'How do I get to the airport?', id: 'airport' },
    { q: 'Is there a lift?', id: 'accessibility' },
    { q: 'Tell me the history of this building', id: 'building' },
    { q: 'Who was Panov?', id: 'panov' },
    { q: 'Where can I find hot dry noodles nearby?', id: 'food' },
    { q: 'How do I connect to Wi-Fi?', id: 'wifi' },
    { q: 'Is parking available?', id: 'parking' }
  ];

  var POPULAR = {
    zh: ['checkin', 'breakfast', 'wifi', 'lihuangpi', 'metro', 'building'],
    en: ['checkin', 'breakfast', 'wifi', 'lihuangpi', 'metro', 'building']
  };

  var DEFAULT_QA = JSON.parse(JSON.stringify(QA));   // 出厂题库快照，供「恢复默认」使用
  var BY_ID = {};
  QA.forEach(function (e) { BY_ID[e.id] = e; });

  // 用企业自己的题库替换当前题库（原地替换，BGH.QA / BGH.BY_ID 引用保持不变）
  function setQA(list) {
    if (!Array.isArray(list)) return 0;
    QA.length = 0;
    list.forEach(function (e) { QA.push(e); });
    Object.keys(BY_ID).forEach(function (k) { delete BY_ID[k]; });
    QA.forEach(function (e) { BY_ID[e.id] = e; });
    return QA.length;
  }
  function resetQA() { return setQA(JSON.parse(JSON.stringify(DEFAULT_QA))); }
  var SOURCE_BY_ID = {};
  SOURCES.forEach(function (s) { SOURCE_BY_ID[s.id] = s; });

  function normalize(s) {
    var x = String(s == null ? '' : s).toLowerCase();
    x = x.replace(/[’']/g, '').replace(/[‐‑‒–—]/g, '-');
    x = x.replace(/wi-?fi/g, 'wifi');
    x = x.replace(/check-in/g, 'check in').replace(/\bcheckin\b/g, 'check in').replace(/\bcheckout\b/g, 'check out');
    x = x.replace(/e-cigarette/g, 'e cigarette');
    x = x.replace(/[^\p{L}\p{N}]+/gu, ' ').replace(/\s+/g, ' ').trim();
    return x;
  }

  function isCjk(s) { return /[\u3400-\u9fff]/.test(s); }

  function hasPhrase(text, phrase) {
    if (!phrase) return false;
    if (isCjk(phrase)) return text.indexOf(phrase) !== -1;
    var padded = ' ' + text + ' ';
    return padded.indexOf(' ' + phrase + ' ') !== -1;
  }

  function bigrams(s) {
    var t = s.replace(/\s+/g, '');
    var out = [];
    for (var i = 0; i < t.length - 1; i++) out.push(t.slice(i, i + 2));
    return out;
  }

  function dice(a, b) {
    var A = bigrams(a), B = bigrams(b);
    if (!A.length || !B.length) return 0;
    var pool = {};
    B.forEach(function (g) { pool[g] = (pool[g] || 0) + 1; });
    var hit = 0;
    A.forEach(function (g) { if (pool[g]) { hit++; pool[g]--; } });
    return (2 * hit) / (A.length + B.length);
  }

  function scoreEntry(queryNorm, entry) {
    var score = 0, hits = [];
    var langs = ['zh', 'en'];
    for (var l = 0; l < langs.length; l++) {
      var lang = langs[l];
      var list = entry.kw[lang] || [];
      for (var i = 0; i < list.length; i++) {
        var k = normalize(list[i]);
        if (!k) continue;
        if (hasPhrase(queryNorm, k)) {
          var w;
          if (isCjk(k)) w = 3 + 0.9 * Math.min(k.length, 5);
          else w = 3 + 1.5 * Math.min(k.split(' ').length, 4);
          score += w; hits.push(list[i]);
        }
      }
    }
    // 与中英文问句本身的字面相似度，权重很低，只用于同分时区分
    var sim = Math.max(dice(queryNorm, normalize(entry.q.zh)), dice(queryNorm, normalize(entry.q.en)));
    score += sim * 2.2;
    return { score: score, hits: hits, sim: sim };
  }

  var THRESHOLD = 4.4;
  function setThreshold(v) {
    var n = Number(v);
    if (!isFinite(n)) return THRESHOLD;
    n = Math.max(1.5, Math.min(10, Math.round(n * 100) / 100));
    THRESHOLD = n;
    return THRESHOLD;
  }
  function getThreshold() { return THRESHOLD; }

  function matchQuestion(query, lang) {
    var qn = normalize(query);
    if (!qn) return { entry: null, score: 0, alternatives: [], reason: 'empty' };
    var ranked = QA.map(function (entry) {
      var r = scoreEntry(qn, entry);
      return { entry: entry, score: r.score, hits: r.hits, sim: r.sim };
    }).sort(function (a, b) {
      if (b.score !== a.score) return b.score - a.score;
      if (b.hits.length !== a.hits.length) return b.hits.length - a.hits.length;
      return QA.indexOf(a.entry) - QA.indexOf(b.entry);
    });
    var best = ranked[0];
    var alternatives = ranked.slice(1, 4).filter(function (r) { return r.score > 3; }).map(function (r) { return r.entry; });
    if (!best || best.score < THRESHOLD) {
      return { entry: null, score: best ? best.score : 0, alternatives: alternatives, reason: 'no_match' };
    }
    return { entry: best.entry, score: Math.round(best.score * 10) / 10, hits: best.hits, alternatives: alternatives, reason: 'match' };
  }

  function runSelfTest() {
    var results = TEST20.map(function (t) {
      var r = matchQuestion(t.q);
      return { q: t.q, expect: t.id, got: r.entry ? r.entry.id : null, score: r.score, pass: !!r.entry && r.entry.id === t.id };
    });
    var selfTests = QA.map(function (e) {
      var r = matchQuestion(e.q.zh);
      var r2 = matchQuestion(e.q.en);
      return { id: e.id, passZh: !!r.entry && r.entry.id === e.id, passEn: !!r2.entry && r2.entry.id === e.id, gotZh: r.entry ? r.entry.id : null, gotEn: r2.entry ? r2.entry.id : null };
    });
    return {
      results: results,
      passed: results.filter(function (x) { return x.pass; }).length,
      total: results.length,
      selfPassed: selfTests.filter(function (x) { return x.passZh && x.passEn; }).length,
      selfTotal: selfTests.length,
      selfFailures: selfTests.filter(function (x) { return !(x.passZh && x.passEn); })
    };
  }

  function containsSensitiveId(text) {
    var raw = String(text || '');
    // 18 位居民身份证；15 位旧证；护照常见 1-2 位字母 + 7-9 位数字（E/G + 8 位）
    if (/\d{17}[\dXx]/.test(raw.replace(/\s+/g, ''))) return true;
    if (/(^|[^\d])\d{15}(?=$|[^\d])/.test(raw)) return true;
    if (/(^|[^A-Za-z0-9])[A-Za-z]{1,2}\d{7,9}(?=$|[^A-Za-z0-9])/.test(raw)) return true;
    return false;
  }

  return {
    CONFIG: CONFIG, SOURCES: SOURCES, CATEGORIES: CATEGORIES, QA: QA, TEST20: TEST20, POPULAR: POPULAR,
    BY_ID: BY_ID, SOURCE_BY_ID: SOURCE_BY_ID,
    normalize: normalize, matchQuestion: matchQuestion, runSelfTest: runSelfTest,
    containsSensitiveId: containsSensitiveId,
    setQA: setQA, resetQA: resetQA, setThreshold: setThreshold, getThreshold: getThreshold
  };
});
