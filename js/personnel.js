// 人材プール生成・履歴書・隠しパラメータ・ビビッド言動エンジン
window.CIC = window.CIC || {};

window.CIC.Personnel = (function () {
  const LAST_NAMES = [
    '佐藤', '鈴木', '高橋', '田中', '伊藤', '渡辺', '山本', '中村', '小林', '加藤',
    '吉田', '山田', '佐々木', '山口', '松本', '井上', '木村', '林', '斎藤', '清水',
    '山崎', '森', '池田', '橋本', '阿部', '石川', '山下', '中島', '石井', '小川',
    '前田', '岡田', '長谷川', '藤田', '後藤', '近藤', '村上', '遠藤', '青木', '坂本',
    '黒田', '白石', '真田', '神崎', '橘', '桐生', '氷室', '鷹司', '九条', '伊達'
  ];

  const FIRST_NAMES = [
    '健一', '誠', '大輔', '翔太', '拓也', '直樹', '隆', '浩二', '雄一', '剛',
    '美咲', '彩香', '真由美', '由紀', '玲奈', '沙織', '千尋', '涼子', '智子', '陽子',
    '修', '哲也', '正人', '和也', '亮', '聡', '悟', '達也', '信吾', '竜馬',
    '凛', '葵', '杏奈', '優花', '菜々子', '麻衣', '恵', '瞳', '香織', '遥'
  ];

  const FEMALE_FIRST_NAMES = [
    '美咲', '彩香', '真由美', '由紀', '玲奈', '沙織', '千尋', '涼子', '智子', '陽子',
    '凛', '葵', '杏奈', '優花', '菜々子', '麻衣', '恵', '瞳', '香織', '遥'
  ];

  // 名前から女性将校かどうかを判定
  function isFemaleOfficer(officerOrName) {
    const name = typeof officerOrName === 'string' ? officerOrName : (officerOrName && officerOrName.name) || '';
    return FEMALE_FIRST_NAMES.some(fn => name.includes(fn));
  }

  // 性別・性格・階級・年齢から自然な口調タイプを判定
  // 戻り値: 'nepo' | 'female_polite' | 'female_firm' | 'male_stern' | 'male_casual' | 'male_polite'
  function getSpeechStyle(officer) {
    if (!officer) return 'male_polite';
    if (officer.isNepotismSon) return 'nepo';
    const h = officer._h || {};
    const fem = isFemaleOfficer(officer);
    if (fem) {
      if ((h.courage || 50) <= 42 || (h.autonomy || 50) <= 38) return 'female_polite';
      return 'female_firm';
    }
    // 陽気なお調子者（高楽観×低分析：前田浩二・真田竜馬など）は年齢に関わらずカジュアル口調を優先
    if ((h.optimism || 50) >= 72 && (h.analysis || 50) <= 55) return 'male_casual';
    const isHighRank = officer.rank === '中佐' || officer.rank === '大佐';
    const isOlder = (officer.age || 32) >= 37;
    const isStern = isHighRank || isOlder || ((h.tactics || 50) >= 78 && (h.optimism || 50) >= 58) || (h.autonomy || 50) >= 72 || (h.courage || 50) >= 80;
    if (isStern) return 'male_stern';
    if ((officer.age || 32) <= 34 && (h.optimism || 50) >= 62 && (h.analysis || 50) <= 65) return 'male_casual';
    return 'male_polite';
  }

  const RANKS_FIELD = ['大尉', '少佐', '中尉'];
  const RANKS_HQ = ['少佐', '中佐', '大尉'];

  // プレイヤーが閻魔帳で貼れる付箋タグ候補
  const NOTE_TAGS = [
    { id: 'calm_accurate', label: '冷静・正確', color: '#0ea5e9' },
    { id: 'intel_pro', label: '分析◎', color: '#2563eb' },
    { id: 'field_ace', label: '現場力◎', color: '#16a34a' },
    { id: 'field_unfit', label: '現場×', color: '#e11d48' },
    { id: 'reliable', label: '信頼◎', color: '#22c55e' },
    { id: 'quick_decider', label: '即断', color: '#14b8a6' },
    { id: 'slow_thinker', label: '熟考', color: '#8b5cf6' },
    { id: 'exaggerate', label: '誇張グセ', color: '#f59e0b' },
    { id: 'bluff', label: '強がり', color: '#ef4444' },
    { id: 'rogue', label: '独断注意', color: '#ec4899' },
    { id: 'panic', label: 'パニック系', color: '#f97316' },
    { id: 'optimist', label: '楽観・握り潰し', color: '#a855f7' },
    { id: 'elite', label: '俺ならできた型', color: '#06b6d4' },
    { id: 'ambitious', label: '野心家', color: '#eab308' },
    { id: 'mole_suspect', label: '内通疑惑', color: '#be123c' },
    { id: 'watch', label: '要監視', color: '#dc2626' }
  ];

  function rand(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
  }

  function pick(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
  }

  // 過去の所属・査定（S/A/B/C/D/E）・賞罰履歴を隠しパラメータから「それっぽく（でも確定はできないように）」生成
  function generateCareerHistory(hidden) {
    const posts = ['前線部隊', '師団本部', '後方兵站', '教導隊', '情報部'];
    const history = [];
    const grades = ['S', 'A', 'B', 'C', 'D', 'E'];

    for (let i = 0; i < 3; i++) {
      const post = pick(posts);
      let score = 50;
      if (post === '前線部隊' || post === '教導隊') {
        score = hidden.tactics * 0.6 + hidden.courage * 0.4 + rand(-18, 18);
      } else if (post === '師団本部' || post === '情報部') {
        score = hidden.analysis * 0.7 + (100 - hidden.autonomy) * 0.3 + rand(-18, 18);
      } else {
        score = hidden.analysis * 0.5 + hidden.ambition * 0.3 + rand(-15, 20);
      }
      let gIdx = 2;
      if (score >= 82) gIdx = 0;
      else if (score >= 68) gIdx = 1;
      else if (score >= 52) gIdx = 2;
      else if (score >= 38) gIdx = 3;
      else if (score >= 24) gIdx = 4;
      else gIdx = 5;

      const awards = (score > 70 && Math.random() < 0.6) ? rand(1, 2) : (Math.random() < 0.15 ? 1 : 0);
      const penalties = (hidden.autonomy > 68 && Math.random() < 0.65) ? rand(1, 2) : (Math.random() < 0.1 ? 1 : 0);
      history.push({
        year: `${2022 + i}年度`,
        post: post,
        grade: grades[gIdx],
        awards: awards,
        penalties: penalties
      });
    }
    return history;
  }

  // 怪しい（建前混じりの）前任地上官コメントを生成
  function generateBossComment(hidden) {
    if (hidden.analysis >= 70 && (hidden.reflex || 50) <= 44) {
      return '「綿密に考え抜いて最適解を導く頭脳派。ただ初動の決断に時間がかかるため、前線より本部向きかもしれません」';
    }
    if ((hidden.reflex || 50) >= 78 && hidden.tactics >= 65) {
      return '「状況変化への反応が異常に速い即断即決型。前線での切り返しはピカイチですが、じっくり書類を読むのは苦手です」';
    }
    if ((hidden.reflex || 50) <= 40 && hidden.analysis < 60) {
      return '「物腰が穏やかでマイペースな性格。急な予定変更には少し弱いですが、慌てず自分のペースで準備するタイプです」';
    }
    if (hidden.autonomy >= 72 && hidden.tactics >= 65) {
      return '「非常に意欲的で、上官の指示を待たずに自ら動ける逸材です。是非そちらで活かしてください」';
    }
    if (hidden.courage <= 32) {
      return '「危機管理意識が極めて高く、些細な脅威も見逃さない慎重派。演習では無難にまとめました」';
    }
    if (hidden.optimism >= 74) {
      return '「常に前向きで部隊を明るくするムードメーカー。『無理』という言葉を嫌う根性の持ち主です」';
    }
    if (hidden.tactics >= 78 && hidden.optimism >= 55) {
      return '「士官学校時代から抜群の戦術眼を誇るエリート。部下にも高い水準を求める厳格な指導者です」';
    }
    if (hidden.ambition >= 75) {
      return '「強い向上心を持ち、軍団司令部からの評価にも敏感。大舞台を与えれば必ず結果を出します」';
    }
    if (hidden.analysis >= 78) {
      return '「データの裏付けを重んじる理詰めの頭脳派。報告書は細かいが信頼に足る人物です」';
    }
    if (hidden.analysis <= 35) {
      return '「細かい書類仕事より現場の空気を大事にするタイプ。人当たりは悪くありません」';
    }
    return '「標準的な勤務態度で大きな問題はありません。適材適所で堅実に働いてくれるでしょう」';
  }

  // ランダム人材を1名生成（大量人材プール用）
  function createRandomOfficer(id, preset) {
    const p = preset || {};
    const hidden = {
      courage: p.courage !== undefined ? p.courage : rand(18, 92),     // 胆力（低いとパニック過大誤認）
      optimism: p.optimism !== undefined ? p.optimism : rand(15, 92),  // 楽観・見栄（高いと損害過小/握りつぶし）
      autonomy: p.autonomy !== undefined ? p.autonomy : rand(15, 90),  // 独断性（高いと独断専行/越権）
      tactics: p.tactics !== undefined ? p.tactics : rand(25, 94),     // 戦術眼（現場戦闘力/俺ならできた発言）
      analysis: p.analysis !== undefined ? p.analysis : rand(22, 94),  // 分析力（事務・偽無線/矛盾発見）
      ambition: p.ambition !== undefined ? p.ambition : rand(20, 92),  // 向上心・野心（高信頼でエース/低信頼で危険）
      reflex: p.reflex !== undefined ? p.reflex : rand(20, 92)         // 反射速度（低い×高分析＝熟考・遅報型！）
    };

    return {
      id: id,
      name: p.name || `${pick(LAST_NAMES)} ${pick(FIRST_NAMES)}`,
      rank: p.rank || pick(RANKS_FIELD),
      age: p.age || rand(26, 48),
      roleType: p.roleType || 'field', // 'field' | 'hq'
      slotId: p.slotId || null,        // 担当部隊ID or 本部役職ID
      slotLabel: p.slotLabel || '',
      portraitStyle: p.portraitStyle || null,
      // 動的パラメータ（非公開、ただし態度や言動に滲む）
      trust: p.trust !== undefined ? p.trust : rand(58, 76), // 0..100
      stress: 10,
      // 新政権内通者フラグ（0:通常 / 1:初期1名ランダム・妨害弱め / 2:プール地雷・妨害しっかり）※非公開
      moleLevel: p.moleLevel || 0,
      // 隠しパラメータ（プレイヤーには一生非公開）
      _h: hidden,
      // プレイヤーが見られる人事ファイル（建前・過去履歴）
      bio: {
        academy: p.academy || pick(['陸軍士官学校（仏語課程）首席卒', '陸軍士官学校（仏語課程）卒', '一般幹部候補生（海外大・英語課程卒）', '一般幹部候補生（私立大・仏英課程卒）', '一般幹部候補生（公立大・CIC語課程卒）', '下士官叩き上げ']),
        history: generateCareerHistory(hidden),
        bossComment: p.bossComment || generateBossComment(hidden)
      },
      // プレイヤーが自由に書き込む閻魔帳データ
      notes: {
        tags: [],
        rating: 0, // 0=未評価, 1..5
        memo: ''
      }
    };
  }

  // MVPステージ1用の「人間ドラマが必ず起きる」初期10名＋予備人材プール30名を生成
  function createInitialRosterAndPool(difficulty) {
    // 現場6名（クセの強い人間模様を仕込む）
    const fieldPresets = [
      {
        name: '黒田 剛', rank: '少佐', age: 38, roleType: 'field', slotId: 'u1', slotLabel: '第1戦車中隊',
        academy: '下士官叩き上げ',
        portraitStyle: { bg: '#2d1a1a', skin: '#d89b72', hair: '#3f3f46', uniform: '#3b4a3f', gear: 'shades', eye: '#0f172a', accent: '#f97316', beard: true },
        // 高野心×高戦術眼×高信頼：信頼を保てば大手柄を狙うエース、冷遇すると独断突撃（即断型）
        courage: 82, optimism: 58, autonomy: 68, tactics: 86, analysis: 55, ambition: 88, reflex: 84, trust: 72,
        bossComment: '「強い向上心と確かな腕を持つ現場の切り込み隊長。判断も速く、手柄を立てる場を与えれば鬼神の働きをします」'
      },
      {
        name: '鈴木 翔太', rank: '中尉', age: 27, roleType: 'field', slotId: 'u2', slotLabel: '第2歩兵中隊',
        academy: '陸軍士官学校（仏語課程）首席卒',
        portraitStyle: { bg: '#16283f', skin: '#f7d2b4', hair: '#1e293b', uniform: '#3b5249', gear: 'cap', eye: '#0f172a', accent: '#38bdf8' },
        // 士官学校首席だが低胆力×低反射（机上は優秀だが実戦でパニック＆初動が遅い）
        courage: 22, optimism: 25, autonomy: 35, tactics: 52, analysis: 68, ambition: 60, reflex: 38, trust: 68,
        bossComment: '「士官学校を首席で卒業した模範的青年将校。図上演習では完璧な指揮を見せました（※実戦経験なし）」'
      },
      {
        name: '真田 竜馬', rank: '大尉', age: 34, roleType: 'field', slotId: 'u3', slotLabel: '第3機械化歩兵',
        academy: '一般幹部候補生（私立大・仏英課程卒）',
        portraitStyle: { bg: '#262818', skin: '#eab990', hair: '#451a03', uniform: '#4d5d42', gear: 'goggles', eye: '#0f172a', accent: '#facc15' },
        // 高楽観・根性論（「無理は嘘つきの言葉」タイプ！損害を過小報告して限界まで突っ張る）
        courage: 76, optimism: 90, autonomy: 62, tactics: 66, analysis: 34, ambition: 65, reflex: 72, trust: 70,
        bossComment: '「どんな逆境でも笑顔を絶やさない根性の塊。『無理は嘘つきの言葉』が口癖で部下の士気は高いです」'
      },
      {
        name: '橘 凛', rank: '大尉', age: 31, roleType: 'field', slotId: 'u4', slotLabel: '第4偵察中隊',
        academy: '陸軍士官学校（仏語課程）卒',
        portraitStyle: { bg: '#122c2a', skin: '#f8d6bc', hair: '#0f766e', uniform: '#1f2937', gear: 'headset', eye: '#0f172a', accent: '#22c55e', longHair: true },
        // 高胆力×高分析力：寡黙だが報告の精度が極めて高い名偵察隊長
        courage: 84, optimism: 32, autonomy: 40, tactics: 76, analysis: 88, ambition: 42, reflex: 66, trust: 65,
        bossComment: '「口数は少なく愛想もないが、視認報告の正確さだけは折り紙付き。黙って仕事をするタイプです」'
      },
      {
        name: '阿部 健一', rank: '少佐', age: 41, roleType: 'field', slotId: 'u5', slotLabel: '第5自走砲中隊',
        academy: '陸軍士官学校（仏語課程）卒',
        portraitStyle: { bg: '#2e1d16', skin: '#dfa67c', hair: '#52525b', uniform: '#3f4a3c', gear: 'beret', eye: '#0f172a', accent: '#ef4444', beard: true },
        // 高独断性×高反射：命令待ちを嫌い、即断で勝手に撃つ・動く
        courage: 70, optimism: 64, autonomy: 84, tactics: 72, analysis: 46, ambition: 70, reflex: 78, trust: 60,
        bossComment: '「非常に意欲的で、指示を待たずに自ら火力を発揮できる逸材です。少し気が短いのが玉に瑕」'
      },
      {
        name: '白石 悠真', rank: '大尉', age: 29, roleType: 'field', slotId: 'u6', slotLabel: '第6防空・機動隊',
        academy: '一般幹部候補生（海外大・英語課程卒）',
        portraitStyle: { bg: '#1e2436', skin: '#f5d2b6', hair: '#334155', uniform: '#334155', gear: 'glasses', eye: '#0f172a', accent: '#94a3b8' },
        // 一見すると礼儀正しく堅実な優等生だが、実は新政権シンパ（弱内通者：moleLevel=1）！
        courage: 64, optimism: 48, autonomy: 46, tactics: 72, analysis: 70, ambition: 62, reflex: 64, trust: 72,
        moleLevel: difficulty === 'hard' ? 0 : 1,
        bossComment: '「規律正しく報告も丁寧な近代的指揮官。民間配慮や省エネ意識も高く、上層部からの覚えもめでたい優等生です」'
      }
    ];

    // 本部スタッフ4名
    const hqPresets = [
      {
        name: '桐生 悟', rank: '中佐', age: 39, roleType: 'hq', slotId: 'ops', slotLabel: '作戦参謀',
        academy: '陸軍士官学校（仏語課程）首席卒',
        portraitStyle: { bg: '#132a36', skin: '#f4cba8', hair: '#1e3a5f', uniform: '#1e293b', gear: 'glasses', eye: '#0f172a', accent: '#38bdf8' },
        // 高戦術眼×高反射×高楽観（即断エリート！「俺ならできたからお前もできるはずだ」）
        courage: 86, optimism: 78, autonomy: 76, tactics: 90, analysis: 66, ambition: 82, reflex: 82, trust: 66,
        bossComment: '「抜群の戦術眼と即断力を誇るエリート参謀。前線指揮官に対しても極めて高い基準を求める厳格な完璧主義者です」'
      },
      {
        name: '神崎 玲奈', rank: '少佐', age: 33, roleType: 'hq', slotId: 'intel', slotLabel: '情報分析官',
        academy: '陸軍士官学校（仏語課程）卒',
        portraitStyle: { bg: '#18243a', skin: '#f7d3b7', hair: '#4c1d95', uniform: '#1e293b', gear: 'glasses', eye: '#0f172a', accent: '#a855f7', longHair: true },
        // 高分析力×低反射（熟考型）：本部では最強だが、前線に出すと考え込んでいる間に撃たれて危険！
        courage: 72, optimism: 28, autonomy: 42, tactics: 60, analysis: 92, ambition: 52, reflex: 34, trust: 70,
        bossComment: '「細かい矛盾を決して見逃さない分析の鬼。考え込むと初動が遅れますが、本部での分析精度は圧倒的です」'
      },
      {
        name: '前田 浩二', rank: '少佐', age: 44, roleType: 'hq', slotId: 'ew', slotLabel: '電子・偵察担当',
        academy: '一般幹部候補生（公立大・CIC語課程卒）',
        portraitStyle: { bg: '#26231c', skin: '#dfa77d', hair: '#94a3b8', uniform: '#334155', gear: 'beret', eye: '#0f172a', accent: '#fbbf24' },
        // 高楽観×低分析×低反射：のんびりマイペースで現場のSOSを握りつぶしがち
        courage: 55, optimism: 84, autonomy: 48, tactics: 40, analysis: 34, ambition: 74, reflex: 35, trust: 68,
        bossComment: '「司令室の空気を和ませるベテラン。些細なノイズで司令官を煩わせない気配りが好評でした」'
      },
      {
        name: '伊達 正人', rank: '大尉', age: 35, roleType: 'hq', slotId: 'fire', slotLabel: '火力・兵站参謀',
        academy: '陸軍士官学校（仏語課程）卒',
        portraitStyle: { bg: '#132440', skin: '#f2c7a2', hair: '#111827', uniform: '#1e3a5f', gear: 'visor', eye: '#0f172a', accent: '#f59e0b' },
        // 高向上心×高反射×やや高独断：決断が速すぎる即断型（前線適性◎、本部だと早とちりリスク）
        courage: 75, optimism: 60, autonomy: 72, tactics: 76, analysis: 62, ambition: 84, reflex: 86, trust: 70,
        bossComment: '「決断が速く火力運用のセンスは抜群。司令官の手間を省こうと先回りして動く癖があります」'
      }
    ];

    const fieldOfficers = fieldPresets.map((p, idx) => createRandomOfficer(`f${idx + 1}`, p));
    const hqOfficers = hqPresets.map((p, idx) => createRandomOfficer(`h${idx + 1}`, p));

    // ハードモード時：初期メンバー10名の中からランダム1名が「強内通者(moleLevel=2)」かつ「OP-05まで政治判断で強制参戦（外せない）」！
    if (difficulty === 'hard') {
      const initialAll = fieldOfficers.concat(hqOfficers);
      const initialMole = pick(initialAll);
      if (initialMole) {
        initialMole.moleLevel = 2;
        initialMole.lockedUntilOp5 = true;
      }
    }

    // 大量人材プール（予備30名を自動生成。先頭に優良な堅実派「清水 沙織」を配置！）
    const pool = [
      createRandomOfficer('p_shimizu', {
        name: '清水 沙織', rank: '大尉', age: 30, roleType: 'field',
        academy: '一般幹部候補生（私立大・仏英課程卒）',
        portraitStyle: { bg: '#1f2238', skin: '#f7d3b7', hair: '#312e81', uniform: '#334155', gear: 'helmet', eye: '#0f172a', accent: '#60a5fa', longHair: true },
        courage: 68, optimism: 44, autonomy: 32, tactics: 74, analysis: 72, ambition: 50, reflex: 62, trust: 74,
        bossComment: '「規律正しく報告も丁寧。派手さはありませんが、防衛戦では最も計算できる指揮官です」'
      })
    ];
    // 初期メンバー＋清水沙織の姓・名を記録し、予備プールでの同姓・同名被りを可能な限り回避する
    const usedLast = new Set(fieldOfficers.concat(hqOfficers, pool).map(o => (o.name || '').split(' ')[0]));
    const usedFirst = new Set(fieldOfficers.concat(hqOfficers, pool).map(o => (o.name || '').split(' ')[1]));
    const usedFull = new Set(fieldOfficers.concat(hqOfficers, pool).map(o => o.name));
    function pickUniqueOfficerName() {
      const availLast = LAST_NAMES.filter(n => !usedLast.has(n));
      const availFirst = FIRST_NAMES.filter(n => !usedFirst.has(n));
      for (let attempt = 0; attempt < 20; attempt++) {
        const ln = availLast.length > 0 ? pick(availLast) : pick(LAST_NAMES);
        const fn = availFirst.length > 0 ? pick(availFirst) : pick(FIRST_NAMES);
        const full = `${ln} ${fn}`;
        if (!usedFull.has(full)) {
          usedLast.add(ln);
          usedFirst.add(fn);
          usedFull.add(full);
          return full;
        }
      }
      return `${pick(LAST_NAMES)} ${pick(FIRST_NAMES)}`;
    }
    for (let i = 0; i < 29; i++) {
      pool.push(createRandomOfficer(`p${i + 1}`, {
        name: pickUniqueOfficerName(),
        roleType: i % 3 === 0 ? 'hq' : 'field',
        rank: i % 3 === 0 ? pick(RANKS_HQ) : pick(RANKS_FIELD)
      }));
    }

    // 予備プールの中に「優秀そうに見えるガチ内通者（地雷：moleLevel=2）」を2名（本部1名・現場1名）紛れ込ませる！
    const moleHqIdx = 1 + rand(0, 8) * 3; // pool[0]は清水沙織なので1以降から選出
    const moleFieldIdx = 1 + rand(0, 8) * 3 + 1; // field
    const moleSpecs = [
      {
        idx: moleHqIdx,
        roleType: 'hq',
        rank: '少佐',
        academy: pick(['陸軍士官学校（仏語課程）首席卒', '陸軍士官学校（仏語課程）卒', '一般幹部候補生（海外大・英語課程卒）']),
        bossComment: '「綿密なデータ分析と的確な状況整理に定評のある優秀な将校。上層部との調整能力も高く、即戦力として期待できます」'
      },
      {
        idx: moleFieldIdx,
        roleType: 'field',
        rank: '大尉',
        academy: pick(['陸軍士官学校（仏語課程）卒', '一般幹部候補生（私立大・仏英課程卒）', '一般幹部候補生（海外大・英語課程卒）']),
        bossComment: '「規律を重んじ、無駄のない堅実な指揮を心がける近代的指揮官。民間被害の抑制や資源効率への意識も高く評価されています」'
      }
    ];
    moleSpecs.forEach((ms) => {
      const target = pool[ms.idx];
      if (!target) return;
      target.moleLevel = 2;
      target.rank = ms.rank;
      target._h.tactics = rand(76, 88);
      target._h.analysis = rand(74, 88);
      target._h.courage = rand(58, 74);
      target._h.optimism = rand(48, 62);
      target._h.autonomy = rand(66, 80);
      target.bio.academy = ms.academy;
      target.bio.history = generateCareerHistory(target._h);
      target.bio.bossComment = generateBossComment(target._h);
    });

    return {
      fieldOfficers: fieldOfficers,
      hqOfficers: hqOfficers,
      pool: pool
    };
  }

  // 性格の掛け合わせから「ビビッドな台詞」を生成するヘルパー
  function getVividLine(officer, situation, ctx) {
    const h = officer._h;
    const c = ctx || {};

    if (situation === 'panic_overreport') {
      return pick([
        `敵、敵の重戦車大隊です！！ 正面に${c.fakeCount || 8}両以上！ もう持ちません、今すぐ全砲兵を！！`,
        `囲まれた！ 敵機甲師団の主力です！ ${c.sectorName}は壊滅寸前です、至急援軍を！！`,
        `だめだ、数が多すぎる！ 重戦車が押し寄せてきます！ 撤退許可をください！！`
      ]);
    }
    if (situation === 'optimist_underreport') {
      return pick([
        `損害？ かすり傷ですよ。『無理』は嘘つきの言葉なんです、まだ全然押せます！`,
        `弾薬残量ですか？ 気合いで何とかなります！ ${c.sectorName}は盤石です、ご安心を！`,
        `軽微な接触のみ。心配無用です司令官、この程度で弱音は吐きませんよ！`
      ]);
    }
    if (situation === 'elite_dismiss') {
      const isFemale = isFemaleOfficer(officer);
      // 慎重派・低楽観の参謀は性格通りに「後退承認」を推奨する！
      if (h.optimism <= 45) {
        return pick([
          `無理をさせて${c.targetUnit}を失うより、一度HQへ下げて再編した方が合理的です。承認を推奨します。`,
          `${c.targetUnit}の消耗が気になります。防衛線に穴が空かない範囲で後退を許可すべきかと。`
        ]);
      }
      // 高戦術眼×高楽観のエリート参謀だけが「俺/私ならできた」発言をする！
      if (h.tactics >= 78 && h.optimism >= 62) {
        const me = isFemale ? '私' : '俺';
        return pick([
          `司令官、${c.targetUnit}の撤退要請は却下すべきです。私が現場にいればこの地形であと20分は維持できますよ。`,
          `『弾が足りない』？ 射撃規律が甘いだけです。${me}ならできたんですから、あいつらにもできるはずです。`,
          `現場の泣き言をいちいち聞いていては作戦が成り立ちません。死守を厳命しましょう。`
        ]);
      }
      return `現場から後退具申が上がっています。戦況を見てご判断ください司令官。`;
    }
    if (situation === 'ambitious_ace') {
      return pick([
        `司令官、今なら${c.sectorName}の敵主力を叩いて大手柄を立てられます！ 戦果ポイント倍増を狙わせてください！`,
        `上層部は「市街地の無傷確保」を重視しています。ここを抑えれば次期予算が跳ね上がりますよ！`,
        `絶好の好機です！ 私が先陣を切って敵の指揮車両を潰してきます、お任せを！`
      ]);
    }
    if (situation === 'rogue_action') {
      const fem = isFemaleOfficer(officer);
      const rawAct = c.actionText || '独断行動';
      const plainAct = rawAct.replace(/^独断/, '') || '先制対処';
      if (fem) {
        return pick([
          `本部からの応答が遅すぎます！ 現場の判断で${rawAct}に移行します！`,
          `どうせ待っても援軍は来ないんでしょう！？ これ以上部下を危険に晒せません、独自に動きます！`,
          `司令官はお忙しいと思い、私の判断で${plainAct}を実施しました。事後報告で失礼します！`
        ]);
      }
      return pick([
        `本部からの応答が遅すぎる！ 現場の判断で${rawAct}に移行する！`,
        `どうせ待っても援軍は来ないんだろう！？ これ以上部下を殺せるか、独自に動く！`,
        `司令官はお忙しいと思い、私の独断で${plainAct}を実施しました。事後報告で失礼します！`
      ]);
    }
    if (situation === 'intel_contradiction') {
      const sec = c.sectorName || '当該エリア';
      const cnt = c.realCount !== undefined ? c.realCount : 2;
      const uName = c.targetUnit || '現場中隊';
      return pick([
        `待ってください司令官！ 30秒前のレーダーでは${sec}の熱源は${cnt}個だけです。${uName}の過大誤認の可能性が高いです！`,
        `おかしいです…${uName}は重戦車大隊と言っていますが、${sec}の音響・熱源データは小規模（推定${cnt}隊）に過ぎません。パニックによる誇張報告の疑いがあります！`,
        `司令官、今すぐ砲撃を承認するのは危険です！ ${sec}の最新センサー照合では敵反応は${cnt}隊前後で、味方との距離も近すぎます。裏取りを推奨します！`
      ]);
    }
    if (situation === 'fake_radio_caught') {
      return pick([
        `司令官、今の砲撃要請は罠です！ ${c.targetUnit}の${c.officerName}は普段こんな丁寧な敬語を使いません。敵の偽無線です！`,
        `暗号ヘッダに微細なズレを検出！ 今の通信は敵のなりすまし（偽無線）です、絶対に承認しないでください！`
      ]);
    }
    if (situation === 'swallow_sos') {
      return pick([
        `${c.targetUnit}からの報告はノイズ混じりで軽微な接触と判断しました。司令官を煩わせるほどではないかと。`,
        `レーダーに微弱な反応がありましたが、地形反響（クラッター）でしょう。気にしなくて大丈夫です。`
      ]);
    }
    return `状況了解、引き続き任務を継続します。`;
  }

  return {
    NOTE_TAGS: NOTE_TAGS,
    isFemaleOfficer: isFemaleOfficer,
    getSpeechStyle: getSpeechStyle,
    createInitialRosterAndPool: createInitialRosterAndPool,
    createRandomOfficer: createRandomOfficer,
    getVividLine: getVividLine
  };
})();
