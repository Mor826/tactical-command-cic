// キャンペーン進行・全6ステージ・4マップ・8兵科カタログ・政治イベント・インターミッション管理
window.CIC = window.CIC || {};

window.CIC.Campaign = (function () {
  const RANK_LADDER = ['少尉', '中尉', '大尉', '少佐', '中佐', '大佐'];

  // 8兵科カタログ（各3段階Tier）
  const UNIT_CATALOG = {
    tank: {
      id: 'tank', icon: '🛡️', label: '主力戦車', roleSummary: '最高火力・重装甲（弾＆燃料消費大・林道減速）',
      heavy: true, highFuel: true, ammoRate: 1.20,
      maxHp: 320, atk: 34, speed: 18, range: 105,
      tiers: ['90式主力戦車', '10式主力戦車', '次世代C4I戦車'],
      devCosts: [0, 220, 340], swapCost: 50
    },
    infantry: {
      id: 'infantry', icon: '🪖', label: '歩兵', roleSummary: '森林・市街で被弾-30%/火力+20%・高継戦(弾消費0.65x)',
      heavy: false, highFuel: false, ammoRate: 0.65,
      maxHp: 240, atk: 22, speed: 15, range: 95,
      tiers: ['普通科歩兵', '空挺レンジャー', '特殊作戦群(SFGp)'],
      devCosts: [0, 180, 290], swapCost: 50
    },
    mech: {
      id: 'mech', icon: '⚙️', label: '機械化歩兵', roleSummary: '機動力と火力の万能主力・標準継戦(弾消費1.0x)',
      heavy: false, highFuel: false, ammoRate: 1.00,
      maxHp: 270, atk: 26, speed: 19, range: 100,
      tiers: ['89式装甲戦闘車', '16式機動戦闘車', '次世代無人砲塔IFV'],
      devCosts: [0, 200, 310], swapCost: 50
    },
    recon: {
      id: 'recon', icon: '👁️', label: '偵察', roleSummary: '最速機動・周囲高精度索敵・最高継戦(弾消費0.60x)',
      heavy: false, highFuel: false, ammoRate: 0.60,
      maxHp: 210, atk: 21, speed: 26, range: 115,
      tiers: ['軽装甲偵察隊', '87式偵察警戒車', '統合ドローン偵察隊'],
      devCosts: [0, 180, 280], swapCost: 50
    },
    artillery: {
      id: 'artillery', icon: '💥', label: '自走砲', roleSummary: '超長射程自動援護（高地+15%・燃料大消費・弾1.15x）',
      heavy: true, highFuel: true, ammoRate: 1.15,
      maxHp: 180, atk: 26, speed: 12, range: 360, tierRangeStep: 50,
      tiers: ['155mm自走榴弾砲', '99式長射程自走砲', 'MLRS広域制圧砲'],
      devCosts: [0, 230, 350], swapCost: 50
    },
    aa: {
      id: 'aa', icon: '⚡', label: '機動・防空', roleSummary: '高速遊撃・浸透/軽装甲へ特効+35%・軽消費(弾0.85x)',
      heavy: false, highFuel: false, ammoRate: 0.85,
      maxHp: 240, atk: 24, speed: 21, range: 120,
      tiers: ['87式自走高射', '11式短SAM機動隊', '03式中SAM改'],
      devCosts: [0, 190, 300], swapCost: 50
    },
    radar: {
      id: 'radar', icon: '📡', label: 'レーダー・電子戦車', roleSummary: '周辺センサー高精度化＆ゴースト解消',
      heavy: false, highFuel: false, isSupport: 'radar', ammoRate: 0.70,
      maxHp: 170, atk: 8, speed: 16, range: 190,
      tiers: ['野戦レーダー車', '対砲・電子戦車', 'C4ISR統合指令車'],
      devCosts: [0, 200, 320], swapCost: 50
    },
    supply: {
      id: 'supply', icon: '📦', label: '兵站・補給車', roleSummary: '孤立前線でも味方HP応急修理(75%迄)＆弾薬延命補給',
      heavy: true, highFuel: false, isSupport: 'supply', ammoRate: 0.70,
      maxHp: 190, atk: 6, speed: 16, range: 85,
      tiers: ['野戦補給トラック', '90式装甲整備車', '統合兵站支援車'],
      devCosts: [0, 190, 300], swapCost: 50
    }
  };

  // 4種類の作戦盤マップ定義（ノード＆エッジ＆道路属性）
  const MAPS = {
    aria: {
      sectors: [
        { id: 'hq', name: '旅団CIC司令部', x: 95, y: 260, terrain: 'base', sensorMod: 1.0, radius: 42 },
        { id: 'city', name: 'アリア市街地', x: 335, y: 260, terrain: 'urban', sensorMod: 0.55, radius: 48, isCity: true },
        { id: 'north_forest', name: '北部森林帯', x: 420, y: 105, terrain: 'forest', sensorMod: 0.45, radius: 46 },
        { id: 'south_bridge', name: '南部鉄橋', x: 420, y: 415, terrain: 'bridge', sensorMod: 0.85, radius: 42 },
        { id: 'ridge', name: '東部高地', x: 575, y: 260, terrain: 'ridge', sensorMod: 1.15, radius: 44 },
        { id: 'ne_road', name: '北東進撃路', x: 715, y: 120, terrain: 'plain', sensorMod: 0.9, radius: 38, isEnemySpawn: true },
        { id: 'se_road', name: '南東進撃路', x: 715, y: 400, terrain: 'plain', sensorMod: 0.9, radius: 38, isEnemySpawn: true }
      ],
      routes: [
        { from: 'hq', to: 'city', road: 'paved' },
        { from: 'hq', to: 'north_forest', road: 'forest' },
        { from: 'hq', to: 'south_bridge', road: 'paved' },
        { from: 'city', to: 'north_forest', road: 'forest' },
        { from: 'city', to: 'south_bridge', road: 'bridge' },
        { from: 'city', to: 'ridge', road: 'paved' },
        { from: 'north_forest', to: 'ne_road', road: 'forest' },
        { from: 'ridge', to: 'ne_road', road: 'paved' },
        { from: 'ridge', to: 'se_road', road: 'paved' },
        { from: 'south_bridge', to: 'se_road', road: 'bridge' }
      ],
      hubId: 'city',
      startSectors: ['ridge', 'north_forest', 'city', 'south_bridge', 'hq', 'city', 'city', 'city']
    },
    valley: {
      // OP-03：HQのすぐ手前に「中央高地（レーダー車・自走砲の現実的要衝！）」＋北林道と南幹線の二正面
      sectors: [
        { id: 'hq', name: '旅団CIC司令部', x: 90, y: 260, terrain: 'base', sensorMod: 1.0, radius: 42 },
        { id: 'ridge', name: '中央監視高地', x: 260, y: 260, terrain: 'ridge', sensorMod: 1.25, radius: 44 },
        { id: 'north_forest', name: '北西渓谷林道', x: 455, y: 105, terrain: 'forest', sensorMod: 0.45, radius: 46 },
        { id: 'city', name: '渓谷宿場町', x: 455, y: 260, terrain: 'urban', sensorMod: 0.6, radius: 46, isCity: true },
        { id: 'south_bridge', name: '南渓谷大橋', x: 455, y: 415, terrain: 'bridge', sensorMod: 0.85, radius: 42 },
        { id: 'ne_road', name: '北東峠口', x: 705, y: 120, terrain: 'plain', sensorMod: 0.9, radius: 38, isEnemySpawn: true },
        { id: 'se_road', name: '南東街道口', x: 705, y: 400, terrain: 'plain', sensorMod: 0.9, radius: 38, isEnemySpawn: true }
      ],
      routes: [
        { from: 'hq', to: 'ridge', road: 'paved' },
        { from: 'hq', to: 'north_forest', road: 'forest' },
        { from: 'hq', to: 'south_bridge', road: 'paved' },
        { from: 'ridge', to: 'city', road: 'paved' },
        { from: 'ridge', to: 'north_forest', road: 'forest' },
        { from: 'ridge', to: 'south_bridge', road: 'paved' },
        { from: 'city', to: 'north_forest', road: 'forest' },
        { from: 'city', to: 'south_bridge', road: 'bridge' },
        { from: 'north_forest', to: 'ne_road', road: 'forest' },
        { from: 'city', to: 'ne_road', road: 'paved' },
        { from: 'south_bridge', to: 'se_road', road: 'bridge' }
      ],
      hubId: 'ridge',
      startSectors: ['city', 'north_forest', 'south_bridge', 'ridge', 'hq', 'ridge', 'ridge', 'city']
    },
    plains: {
      // OP-04 / OP-05：中部平原・複線防衛網（複数ルート＆兵站ハブ）
      sectors: [
        { id: 'hq', name: '旅団CIC司令部', x: 90, y: 260, terrain: 'base', sensorMod: 1.0, radius: 42 },
        { id: 'ridge', name: '西部丘陵陣地', x: 255, y: 155, terrain: 'ridge', sensorMod: 1.15, radius: 42 },
        { id: 'city', name: '工業都市ベリル', x: 355, y: 345, terrain: 'urban', sensorMod: 0.55, radius: 48, isCity: true },
        { id: 'north_forest', name: '北部防風林', x: 500, y: 110, terrain: 'forest', sensorMod: 0.5, radius: 44 },
        { id: 'south_bridge', name: '運河鉄橋', x: 545, y: 390, terrain: 'bridge', sensorMod: 0.85, radius: 42 },
        { id: 'ne_road', name: '北東高速道', x: 710, y: 120, terrain: 'plain', sensorMod: 0.95, radius: 38, isEnemySpawn: true },
        { id: 'se_road', name: '南東工業道路', x: 710, y: 400, terrain: 'plain', sensorMod: 0.95, radius: 38, isEnemySpawn: true }
      ],
      routes: [
        { from: 'hq', to: 'ridge', road: 'paved' },
        { from: 'hq', to: 'city', road: 'paved' },
        { from: 'ridge', to: 'north_forest', road: 'forest' },
        { from: 'ridge', to: 'city', road: 'paved' },
        { from: 'city', to: 'north_forest', road: 'forest' },
        { from: 'city', to: 'south_bridge', road: 'bridge' },
        { from: 'north_forest', to: 'ne_road', road: 'paved' },
        { from: 'north_forest', to: 'south_bridge', road: 'forest' },
        { from: 'south_bridge', to: 'se_road', road: 'bridge' },
        { from: 'ne_road', to: 'se_road', road: 'paved' }
      ],
      hubId: 'city',
      startSectors: ['city', 'north_forest', 'south_bridge', 'ridge', 'hq', 'ridge', 'ridge', 'city']
    },
    capital: {
      // OP-06 最終決戦：首都防衛戦（市街地2箇所＋中央防衛高地＋敵3方向進撃！）
      sectors: [
        { id: 'hq', name: '首都防衛総司令部', x: 90, y: 260, terrain: 'base', sensorMod: 1.05, radius: 44 },
        { id: 'ridge', name: '首都防衛高地', x: 265, y: 260, terrain: 'ridge', sensorMod: 1.2, radius: 44 },
        { id: 'north_forest', name: '北首都圏市街', x: 465, y: 110, terrain: 'urban', sensorMod: 0.55, radius: 48, isCity: true },
        { id: 'city', name: '中央官庁街', x: 475, y: 260, terrain: 'urban', sensorMod: 0.6, radius: 48, isCity: true },
        { id: 'south_bridge', name: '首都湾岸大橋', x: 465, y: 410, terrain: 'bridge', sensorMod: 0.85, radius: 44 },
        { id: 'ne_road', name: '敵北部主力進撃路', x: 715, y: 110, terrain: 'plain', sensorMod: 0.9, radius: 38, isEnemySpawn: true },
        { id: 'se_road', name: '敵南部機甲進撃路', x: 715, y: 410, terrain: 'plain', sensorMod: 0.9, radius: 38, isEnemySpawn: true }
      ],
      routes: [
        { from: 'hq', to: 'ridge', road: 'paved' },
        { from: 'hq', to: 'north_forest', road: 'paved' },
        { from: 'hq', to: 'south_bridge', road: 'paved' },
        { from: 'ridge', to: 'north_forest', road: 'paved' },
        { from: 'ridge', to: 'city', road: 'paved' },
        { from: 'ridge', to: 'south_bridge', road: 'paved' },
        { from: 'north_forest', to: 'city', road: 'paved' },
        { from: 'city', to: 'south_bridge', road: 'bridge' },
        { from: 'north_forest', to: 'ne_road', road: 'paved' },
        { from: 'city', to: 'ne_road', road: 'paved' },
        { from: 'city', to: 'se_road', road: 'paved' },
        { from: 'south_bridge', to: 'se_road', road: 'bridge' }
      ],
      hubId: 'ridge',
      startSectors: ['city', 'north_forest', 'south_bridge', 'ridge', 'hq', 'city', 'ridge', 'ridge']
    }
  };

  const DEFAULT_SLOT_CLASSES = ['tank', 'infantry', 'mech', 'recon', 'artillery', 'aa', 'radar', 'supply'];

  const STAGES = [
    {
      id: 1, code: 'OP-01', mapId: 'aria',
      name: '第1作戦：前哨戦（実戦演習）',
      duration: 210, practiceMode: true, politicalRule: null, briefingExpected: 14,
      premiseText: '「敵の先遣偵察隊が接近中（実戦演習：誤報・偽無線・誤射なし）」',
      summary: 'CICの基本操作（右クリック移動・HQ回復補給・決裁・委任・閻魔帳）に慣れる実戦演習です。通信ログの掛け合いから各部下の性格を観察してみましょう！'
    },
    {
      id: 2, code: 'OP-02', mapId: 'aria',
      name: '第2作戦：アリア市街地防衛戦',
      duration: 300, practiceMode: false, politicalRule: null, briefingExpected: 20,
      premiseText: '「敵は歩兵主体と推定」（※本番：誤報・偽無線・誤射リスクあり）',
      summary: 'ここからが本番です！ パニック誤報、強がり報告、上層部の前提ミス、敵のなりすまし偽無線、味方誤射リスクがすべて解禁されます。'
    },
    {
      id: 3, code: 'OP-03', mapId: 'valley',
      name: '第3作戦：北西渓谷・二正面防衛戦',
      duration: 300, practiceMode: false, politicalRule: 'nepotism', briefingExpected: 22,
      premiseText: '【政治介入】上層部のご子息「九条 麗司」が火力参謀枠へ強制配属！',
      summary: 'HQ手前の「中央監視高地」が要衝となる新マップ！ さらに軍上層部のコネで「ご子息・九条 麗司」が火力参謀枠を強制占拠します。何をやらかしても戦後に昇進枠を1つ奪って栄転します。'
    },
    {
      id: 4, code: 'OP-04', mapId: 'plains',
      name: '第4作戦：原油危機・省エネ防衛戦',
      duration: 300, practiceMode: false, politicalRule: 'fuel_crisis', briefingExpected: 24,
      premiseText: '【新政権方針】「国民の生活が大事！」燃料節約令（重戦車・自走砲・砲撃に政治ペナルティ）',
      summary: '政権交代した新政党が「国民の生活が大事」と大キャンペーンを張り、軍の燃料を強制削減！ 戦車・自走砲の出撃や砲撃支援の使用ごとに予算ペナルティが発生します。兵科換装で乗り切れ！'
    },
    {
      id: 5, code: 'OP-05', mapId: 'plains',
      name: '第5作戦：人命重視・手縛り防衛戦',
      duration: 300, practiceMode: false, politicalRule: 'pacifism', briefingExpected: 26,
      premiseText: '【新政権方針】「人命重視・過剰殺傷厳禁！」砲撃支援は政治厳罰対象',
      summary: '新政権の不可解な「敵兵への過剰殺傷厳禁令」により、砲撃支援を使うたびに大減点＆予算削減！ まるで我軍の手足を縛るような方針の裏には、不穏な影が……。'
    },
    {
      id: 6, code: 'OP-06', mapId: 'capital',
      name: '最終作戦：首都最終防衛戦（全軍解放）',
      duration: 330, practiceMode: false, politicalRule: 'all_out', briefingExpected: 34,
      premiseText: '【緊急事態】隣国出身の新政権首班と侵攻軍の連動が発覚＆リモート閣僚は音信不通！ 政府機能麻痺につき全制約撤廃・全力迎撃せよ！',
      summary: '侵攻元の隣国出身である新政権首班と敵軍の直接リンクが発覚し、海外国籍の業務委託リモート閣僚は不可抗力条項で全員音信不通！ 政府は完全麻痺した。もうクソみたいな縛りは一切ない！ 砲弾+4・予備隊+1解放、育て上げた全部隊と閻魔帳のすべてで首都を守り抜け！！'
    }
  ];

  // 上層部のご子息（OP-03限定で火力参謀枠を強制占拠する迷惑キャラ：文民統制枠の市民中尉＝実質2階級上扱い）
  function createNepotismSon() {
    return {
      id: 'hq_nepo_son',
      name: '九条 麗司',
      rank: '市民中尉',
      age: 24,
      roleType: 'hq',
      slotId: 'fire',
      slotLabel: '火力・兵站参謀(ご子息)',
      isNepotismSon: true,
      portraitStyle: { bg: '#3b1d4a', skin: '#fce3cc', hair: '#eab308', uniform: '#1e3a5f', gear: 'shades', eye: '#0f172a', accent: '#facc15' },
      trust: 50,
      stress: 0,
      _h: { courage: 20, optimism: 95, autonomy: 92, tactics: 25, analysis: 18, ambition: 98, reflex: 85 },
      bio: {
        academy: '公立大学院MBA修了（大学紀要SNS版・年間被引用100万回）／グランゼコール聴講枠・文民統制直接任官',
        history: [
          { year: '2024年度', post: '国防省広報室（SNS広報顧問）', grade: 'S', awards: 3, penalties: 0 },
          { year: '2025年度', post: '海外視察団（文民統制特別枠）', grade: 'S', awards: 2, penalties: 0 }
        ],
        bossComment: '「文民統制の徹底により軍学校未履修で直接任官した市民中尉（実質2階級上扱い）です。くれぐれもご機嫌を損ねぬよう、華々しい戦歴を添えて栄転させてください（人事局長）」'
      },
      notes: { tags: ['watch'], rating: 1, memo: '上層部のコネご子息（市民中尉）。絶対一任するな！' }
    };
  }

  // 信頼度・士気（trust: 0..100）から「見える態度アイコン＆実戦補正」を返す（隠し7軸は非公開のまま士気だけ可視化）
  function getMoraleInfo(officer) {
    const t = (officer && typeof officer.trust === 'number') ? officer.trust : 65;
    if (t >= 80) return { icon: '🔥', label: '絶好調', color: '#4ade80', atkMod: 1.12, fpBonus: 12, desc: '火力+12% / 好機成功率+12%' };
    if (t >= 60) return { icon: '🙂', label: '良好', color: '#38bdf8', atkMod: 1.0, fpBonus: 0, desc: '標準' };
    if (t >= 45) return { icon: '😐', label: '不満気味', color: '#facc15', atkMod: 0.96, fpBonus: -5, desc: '火力-4% / 好機-5%' };
    if (t >= 25) return { icon: '😠', label: '不信', color: '#fb923c', atkMod: 0.88, fpBonus: -12, desc: '火力-12% / 独断行動リスク！' };
    return { icon: '💢', label: '離反寸前', color: '#ef4444', atkMod: 0.78, fpBonus: -20, desc: '火力-22% / 独断暴走・離脱危険！' };
  }

  function createCampaign(difficulty) {
    const roster = window.CIC.Personnel.createInitialRosterAndPool(difficulty || 'normal');
    roster.fieldOfficers.forEach((o, i) => {
      o.unitClass = DEFAULT_SLOT_CLASSES[i] || 'infantry';
    });

    const unitTiers = {};
    Object.keys(UNIT_CATALOG).forEach(k => { unitTiers[k] = 1; });

    return {
      difficulty: difficulty || 'normal',
      stageIndex: 0,
      budget: 0,
      propagandaAdvantage: 74,
      realAdvantage: 55,
      maxFieldSlots: 6,
      unitTiers: unitTiers,
      upgrades: {
        firepower: 0,
        sensors: 0,
        cicSpeed: 0,
        logistics: 0,
        artilleryMax: 6,
        reserveMax: 2
      },
      roster: roster,
      stashedFireOfficer: null, // OP-03でご子息に追い出された元の火力参謀を一時退避
      lastPoliticalBanner: '',
      lastAppraisalBanner: '',
      lastAppraisalMeta: null,
      hqFavor: 75, // 軍団司令部（上層部）からの司令官評価（0..100、支給予算の倍率%に直結！）
      promotionSlots: 1,
      petitions: [],
      welfareUsed: {},
      moleBonusScore: 0,
      history: []
    };
  }

  function getCurrentStage(camp) {
    return STAGES[Math.min(camp.stageIndex, STAGES.length - 1)];
  }

  function getMapForStage(stage) {
    return MAPS[stage.mapId] || MAPS.aria;
  }

  function getUnitSpecForOfficer(camp, officer, idx) {
    const cls = (officer && officer.unitClass) || DEFAULT_SLOT_CLASSES[idx] || 'infantry';
    const base = UNIT_CATALOG[cls] || UNIT_CATALOG.infantry;
    const tier = (camp && camp.unitTiers && camp.unitTiers[cls]) ? camp.unitTiers[cls] : 1;
    const tierMult = 1 + (tier - 1) * 0.22;
    const stage = camp ? getCurrentStage(camp) : STAGES[0];
    const map = getMapForStage(stage);
    return {
      classId: cls,
      icon: base.icon,
      label: base.tiers[tier - 1] || base.label,
      shortLabel: base.label,
      tier: tier,
      roleSummary: base.roleSummary,
      heavy: base.heavy,
      highFuel: base.highFuel,
      ammoRate: base.ammoRate || 1.0,
      isSupport: base.isSupport || null,
      maxHp: Math.round(base.maxHp * tierMult),
      atk: Math.round(base.atk * tierMult),
      speed: base.speed + (tier - 1) * 1.5,
      range: base.range + (tier - 1) * (base.tierRangeStep || 10),
      startSector: (map.startSectors && map.startSectors[idx]) || 'city'
    };
  }

  // OP-03開始前：ご子息を火力参謀枠へ強制割り込みさせる
  function applyStageStartPolitics(camp) {
    const stage = getCurrentStage(camp);
    if (stage.politicalRule === 'nepotism' && !camp.stashedFireOfficer) {
      const idx = camp.roster.hqOfficers.findIndex(o => o.slotId === 'fire');
      if (idx >= 0) {
        camp.stashedFireOfficer = camp.roster.hqOfficers[idx];
        camp.roster.hqOfficers[idx] = createNepotismSon();
      }
    }
  }

  // インターミッションでの査定・政治・人事・予算消費を次作戦冒頭ログ用に記録するヘルパー
  function addIntermissionLog(camp, text) {
    if (!camp || !text) return;
    camp.pendingIntermissionLogs = camp.pendingIntermissionLogs || [];
    camp.pendingIntermissionLogs.push(text);
  }

  // 人物間の離散的な関係状態フラグ（'respect' | 'jealous' | 'distrust'）管理ヘルパー
  function setRelation(camp, fromId, toId, rel) {
    if (!camp || !fromId || !toId || fromId === toId) return;
    camp.relations = camp.relations || {};
    camp.relations[fromId] = camp.relations[fromId] || {};
    camp.relations[fromId][toId] = rel;
  }

  function getRelation(camp, fromId, toId) {
    if (!camp || !camp.relations || !fromId || !toId) return null;
    return (camp.relations[fromId] && camp.relations[fromId][toId]) || null;
  }

  function expandFieldSlot(camp) {
    if (camp.maxFieldSlots >= 8 || camp.roster.pool.length === 0) return false;
    const newIdx = camp.roster.fieldOfficers.length;
    const newcomer = camp.roster.pool.shift();
    const defaultCls = DEFAULT_SLOT_CLASSES[newIdx] || 'radar';
    newcomer.roleType = 'field';
    newcomer.slotId = `u${newIdx + 1}`;
    newcomer.unitClass = defaultCls;
    newcomer.slotLabel = `第${newIdx + 1}${UNIT_CATALOG[defaultCls].label}隊`;
    camp.roster.fieldOfficers.push(newcomer);
    camp.maxFieldSlots = camp.roster.fieldOfficers.length;
    addIntermissionLog(camp, `➕ 【編成拡張】${newcomer.slotLabel}を新設し、${newcomer.rank} ${newcomer.name} を配属（-260 Cr）`);
    return newcomer;
  }

  function changeUnitClass(camp, officerId, newClassId, costPaid) {
    const off = camp.roster.fieldOfficers.find(o => o.id === officerId);
    const def = UNIT_CATALOG[newClassId];
    if (!off || !def) return false;
    const numMatch = (off.slotId || '').replace('u', '') || '1';
    off.unitClass = newClassId;
    off.slotLabel = `第${numMatch}${def.label}隊`;
    const costLabel = (typeof costPaid === 'number' && costPaid === 0) ? '無償・緊急装備復帰' : `-${typeof costPaid === 'number' ? costPaid : 50} Cr`;
    addIntermissionLog(camp, `🔧 【兵科換装】${off.name}の担当部隊を「${def.icon}${def.label}（${off.slotLabel}）」へ換装（${costLabel}）`);
    return true;
  }

  function developUnitTier(camp, classId) {
    const def = UNIT_CATALOG[classId];
    if (!def) return false;
    const cur = camp.unitTiers[classId] || 1;
    if (cur >= 3) return false;
    const cost = def.devCosts[cur];
    if (camp.budget < cost) return false;
    camp.budget -= cost;
    camp.unitTiers[classId] = cur + 1;
    addIntermissionLog(camp, `⬆️ 【装備開発】「${def.icon}${def.label}」を Tier ${cur + 1} へ強化（-${cost} Cr／残予算 ${camp.budget} Cr）`);
    return true;
  }

  function prepareIntermission(camp, sim, evalRes) {
    const stage = getCurrentStage(camp);
    const isWin = sim.state.result === 'victory';
    const pen = sim.state.politicalPenalty || 0;
    const rawEarned = Math.max(200, (isWin ? (540 + Math.round(evalRes.totalScore * 0.25)) : 340) - pen);
    const favorPct = Math.max(20, Math.min(100, camp.hqFavor !== undefined ? camp.hqFavor : 75));
    const earned = Math.max(150, Math.round(rawEarned * (favorPct / 100)));
    camp.budget += earned;
    camp.lastBudgetCalcNote = `💰 【予算精算】基本支給 ${rawEarned} Cr × 上層部評価 ${favorPct}% ＝ +${earned} Cr`;
    camp.promotionSlots = 1;
    camp.welfareUsed = {};
    camp.lastPoliticalBanner = '';

    // 次期作戦の事前匂わせ予告（インターミッションで兵科換装や人事対策ができるように！）
    const nextStage = STAGES[Math.min(camp.stageIndex + 1, STAGES.length - 1)];
    let previewHint = '';
    if (nextStage && nextStage.id === 3) {
      previewHint = '📢 【次期作戦(OP-03)予報】軍上層部から「国防大臣のご子息」が火力参謀枠へ研修配属される通達あり。絶対に一任せず監視を推奨！';
    } else if (nextStage && nextStage.id === 4) {
      previewHint = '⛽ 【次期作戦(OP-04)政局速報】新政権が「国民の生活が大事！」と燃料節約キャンペーンを開始！ 次戦は重戦車・自走砲の出撃や砲撃に予算ペナルティが科される見込みです。今のうちに歩兵・偵察・機動隊への兵科換装を検討してください！';
    } else if (nextStage && nextStage.id === 5) {
      previewHint = '🕊️ 【次期作戦(OP-05)政局速報】新政権がさらに「人命重視・過剰殺傷厳禁」を打ち出す模様！ 次戦は砲撃支援に重いペナルティが予想されます。前線の直接戦闘力や電子戦・補給を強化しておきましょう！';
    } else if (nextStage && nextStage.id === 6) {
      previewHint = '🚨 【緊急速報】侵攻元の隣国出身である新政権首班と侵攻軍の直接リンクが発覚し、業務委託リモート閣僚は不可抗力条項で全員音信不通！ 次戦(OP-06)は全制約撤廃・全軍解放の首都最終防衛戦です！ 戦車・自走砲もすべて最強編成に戻して迎え撃て！！';
      // OP-05終了後：防諜査問（内通者告発）モーダルをインターミッション突入時に発火させる
      if (!camp.inquisitionDone) {
        camp.pendingInquisition = true;
      }
    }

    if (stage.politicalRule === 'nepotism' && camp.stashedFireOfficer) {
      if (camp.difficulty === 'hard') {
        // HARDモード：ご子息がOP-06まで強制残留！（昇進枠も強奪） ただし本部5枠目「連絡・監査参謀」はHARDでも新設して電話代理応対を遊べるようにする！
        camp.promotionSlots = 0;
        const existLi = camp.roster.hqOfficers.findIndex(o => o.slotId === 'liaison');
        let liNote = '';
        if (existLi < 0) {
          let liIdx = camp.roster.pool.findIndex(o => !o.moleLevel && o._h && (o._h.analysis >= 62 || o._h.tactics >= 65));
          if (liIdx < 0) liIdx = camp.roster.pool.findIndex(o => !o.moleLevel);
          if (liIdx >= 0) {
            const newLi = camp.roster.pool.splice(liIdx, 1)[0];
            newLi.roleType = 'hq';
            newLi.slotId = 'liaison';
            newLi.slotLabel = '連絡・監査参謀';
            camp.roster.hqOfficers.push(newLi);
            liNote = `\n🏛️ 【新政権・本部5枠目新設】新政権の方針により本部へ「連絡・監査参謀」枠が新設され、${newLi.rank} ${newLi.name} が着任しました！（※一任すると上層部電話を代理応対）`;
          }
        }
        camp.lastPoliticalBanner = '👑 【HARD地獄・ご子息強制残留】九条 麗司「お父様が『最終決戦まで実戦経験を積め』って言うんで、このまま最後まで居座るっすよ〜♪ ついでに昇進枠もボクがもらっときますね！」（昇進枠0／ご子息は最終戦まで外せません）' + liNote + '\n' + previewHint;
      } else {
        const idx = camp.roster.hqOfficers.findIndex(o => o.isNepotismSon);
        const origFire = camp.stashedFireOfficer;
        camp.stashedFireOfficer = null;
        camp.promotionSlots = 0; // 昇進枠をご子息が強奪！

        // 案B：新政権の「人事刷新・戦力増強」として、優秀な新着任2名（本物のシロ1名＋Lv.2強内通者1名）をランダム順で同時配属！（メタ読み防止＆2段階人狼体験の保証）
        const alreadyHasLv2 = camp.roster.hqOfficers.concat(camp.roster.fieldOfficers).some(o => (o.moleLevel || 0) >= 2);
        const pullFromPool = (pred) => {
          const pi = camp.roster.pool.findIndex(pred);
          return pi >= 0 ? camp.roster.pool.splice(pi, 1)[0] : null;
        };
        const candMole = !alreadyHasLv2 ? pullFromPool(o => (o.moleLevel || 0) >= 2) : null;
        const candClean1 = pullFromPool(o => !o.moleLevel && o._h && (o._h.analysis >= 62 || o._h.tactics >= 68)) || pullFromPool(o => !o.moleLevel);
        const candClean2 = !candMole ? (pullFromPool(o => !o.moleLevel && o._h && (o._h.analysis >= 62 || o._h.tactics >= 68)) || pullFromPool(o => !o.moleLevel)) : null;
        const pair = [candMole || candClean2, candClean1].filter(Boolean);
        // どちらが火力参謀（後釜）・どちらが前線増援になるか50/50でシャッフル！
        if (pair.length === 2 && Math.random() < 0.5) {
          const tmp = pair[0]; pair[0] = pair[1]; pair[1] = tmp;
        }

        if (pair.length === 2 && idx >= 0) {
          // 元の火力参謀は予備プール先頭へ戻す（プレイヤーが希望すればいつでも復職可能）
          origFire.slotId = 'pool';
          origFire.slotLabel = '予備役';
          camp.roster.pool.unshift(origFire);

          // 1人目：ご子息の後釜として火力・兵站参謀へ着任
          const newFire = pair[0];
          newFire.roleType = 'hq';
          newFire.slotId = 'fire';
          newFire.slotLabel = '火力・兵站参謀';
          camp.roster.hqOfficers[idx] = newFire;

          // 2人目：新政権の方針で本部5枠目「連絡・監査参謀」を新設し、100%確実に着任！
          const newSecond = pair[1];
          newSecond.roleType = 'hq';
          newSecond.slotId = 'liaison';
          newSecond.slotLabel = '連絡・監査参謀';
          const existLiaisonIdx = camp.roster.hqOfficers.findIndex(o => o.slotId === 'liaison');
          if (existLiaisonIdx >= 0) {
            camp.roster.hqOfficers[existLiaisonIdx] = newSecond;
          } else {
            camp.roster.hqOfficers.push(newSecond);
          }

          camp.lastPoliticalBanner =
            `👑 【政治介入・昇進枠強奪】ご子息・九条麗司が今回の昇進枠を強奪し国防省へ栄転しました……（昇進枠：0名）\n` +
            `🏛️ 【新政権・本部5枠目新設＆人事刷新】新政権の方針により本部へ「連絡・監査参謀」枠が新設され、エリート新着任2名——${newFire.rank} ${newFire.name}（火力・兵站参謀）と ${newSecond.rank} ${newSecond.name}（連絡・監査参謀）が同時着任しました！（※連絡・監査を一任すると上層部電話を代理対応。前任の ${origFire.name} は予備プールで待機中）\n` +
            previewHint;
        } else {
          if (idx >= 0) camp.roster.hqOfficers[idx] = origFire;
          camp.lastPoliticalBanner = '👑 【政治介入・昇進枠強奪】ご子息・九条麗司が「大勝利の立役者」として今回の貴重な昇進枠（★エース／参謀長格特権）を強奪し、国防省へ栄転していきました……（今回の昇進枠：0名。元の火力参謀が復職）\n' + previewHint;
        }
      }
    } else if (stage.politicalRule === 'fuel_crisis') {
      camp.lastPoliticalBanner = `⛽ 【燃料節約令 精算】政治ペナルティ：-${pen} Cr。\n` + previewHint;
    } else if (stage.politicalRule === 'pacifism') {
      camp.lastPoliticalBanner = previewHint;
    } else {
      camp.lastPoliticalBanner = previewHint;
    }

    // HARDモード専用：毎作戦の予算削減・劣悪環境イベント（食事劣化・宿舎老朽化など）で士気低下！
    if (camp.difficulty === 'hard' && stage.id >= 1 && stage.id <= 5) {
      const hardCuts = [
        { title: '🍽️ 【HARD予算削減】レーション劣化', desc: '軍上層部の緊縮財政により食事の支給が削減（乾パンと薄味スープのみ）！ 全隊員の信頼度 -6', deltaField: -6, deltaHq: -6 },
        { title: '🏚️ 【HARD劣悪環境】宿舎の老朽化放置', desc: '隊舎の雨漏り・空調故障の補修予算が凍結され、隊員たちの不満が爆発！ 全隊員の信頼度 -7', deltaField: -7, deltaHq: -7 },
        { title: '📄 【HARD理不尽業務】報告書様式を3回変更', desc: '上層部の思いつきで戦後報告書のフォーマットが突如変更され徹夜作業！ 本部信頼 -9 / 現場信頼 -5', deltaField: -5, deltaHq: -9 },
        { title: '🚿 【HARD経費削減】温水シャワー＆休養手当カット', desc: '前線帰還後の温水設備と特別手当がカットされ、現場から悲鳴が！ 現場信頼 -8 / 本部信頼 -5', deltaField: -8, deltaHq: -5 }
      ];
      const cut = hardCuts[(stage.id - 1) % hardCuts.length];
      camp.roster.fieldOfficers.forEach(o => { o.trust = Math.max(0, (o.trust || 60) + cut.deltaField); });
      camp.roster.hqOfficers.forEach(o => { o.trust = Math.max(0, (o.trust || 60) + cut.deltaHq); });
      camp.lastPoliticalBanner = `${cut.title}：${cut.desc}\n` + (camp.lastPoliticalBanner || '');
    }

    // 前作戦の戦後精算・政治イベント・内通者摘発・HARD環境悪化を次作戦冒頭ログ用に記録
    addIntermissionLog(camp, `━━ ${stage.code}（${stage.name}）戦後インターミッション記録 ━━`);
    if (camp.lastPoliticalBanner) {
      camp.lastPoliticalBanner.split('\n').map(s => s.trim()).filter(Boolean).forEach(line => {
        if (!line.startsWith('📢 【次期作戦') && !line.startsWith('⛽ 【次期作戦') && !line.startsWith('🕊️ 【次期作戦')) {
          addIntermissionLog(camp, line);
        }
      });
    }
    addIntermissionLog(camp, `${camp.lastBudgetCalcNote}（各種精算・ボーナス反映後の現在予算：${camp.budget} Cr）`);

    camp.realAdvantage = Math.max(12, Math.min(95, camp.realAdvantage + (isWin ? 6 : -14)));
    camp.propagandaAdvantage = isWin ? Math.min(96, camp.propagandaAdvantage + 5) : Math.max(70, camp.propagandaAdvantage - 1);

    camp.history.push({
      stageId: stage.id,
      code: stage.code,
      name: stage.name,
      result: sim.state.result,
      rank: evalRes.rank,
      title: evalRes.title,
      score: evalRes.totalScore || 0,
      fakeBlocked: sim.state.fakeRadiosBlocked || 0,
      earnedBudget: earned,
      friendlyFire: sim.state.friendlyFireCount,
      civilianDamage: Math.round(sim.state.civilianDamage || 0),
      hqHp: Math.round(sim.state.hqHp || 0),
      aliveUnits: sim.state.units.filter(u => u.alive).length,
      totalUnits: sim.state.units.length,
      kills: sim.state.enemyKills,
      reportedKills: sim.state.reportedKills
    });

    // 動的陳情生成（信頼低下した不満部下や、次期作戦の政治ルールに応じた生々しい要望！）
    const allActive = camp.roster.fieldOfficers.concat(camp.roster.hqOfficers);
    const unhappyOff = allActive.slice().sort((a, b) => a.trust - b.trust)[0];
    const f0 = camp.roster.fieldOfficers[0];
    const f2 = camp.roster.fieldOfficers[2] || camp.roster.fieldOfficers[0];
    const hIntel = camp.roster.hqOfficers[1] || camp.roster.hqOfficers[0];
    const hOps = camp.roster.hqOfficers[0];
    const pets = [];

    if (unhappyOff && unhappyOff.trust <= 54) {
      pets.push({
        id: 'pet_unhappy',
        officer: unhappyOff,
        title: `【緊急陳情】${unhappyOff.slotLabel}の待遇・機材緊急改修！`,
        quote: `「司令官、うちばかり割を食っていますよ！ 今ここで予算を回してくれないと、次の作戦は本気で保証できません！」`,
        cost: 160,
        status: 'pending',
        effectLabel: `申請者の信頼・士気 +24（不信解消！）＆ 全前線火力 +12%`,
        apply: () => { camp.upgrades.firepower++; unhappyOff.trust = Math.min(100, unhappyOff.trust + 24); },
        reject: () => { unhappyOff.trust = Math.max(0, unhappyOff.trust - 18); }
      });
    } else {
      pets.push({
        id: 'pet_weapon',
        officer: f0,
        title: '前線部隊へ新型徹甲弾・火器更新を！',
        quote: `「次の作戦は敵の装甲がさらに厚くなるはずです。前線の火力を底上げしてください！」`,
        cost: 220,
        status: 'pending',
        effectLabel: '全前線火力 +12% ＆ 申請者信頼 +14（却下で -14）',
        apply: () => { camp.upgrades.firepower++; f0.trust = Math.min(100, f0.trust + 14); },
        reject: () => { f0.trust = Math.max(0, f0.trust - 14); }
      });
    }

    if (nextStage && nextStage.id === 4) {
      pets.push({
        id: 'pet_op4_eco',
        officer: hOps,
        title: '【政局対策】省エネ防衛用・通信＆歩兵装備の緊急調達',
        quote: `「次戦は燃料節約令で戦車と砲撃が罰金対象です！ 今すぐ歩兵・偵察の直接戦力とCIC処理系を強化すべきです！」`,
        cost: 190,
        status: 'pending',
        effectLabel: 'CIC処理速度UP ＆ 全前線火力 +12% ＆ 申請者信頼 +14',
        apply: () => { camp.upgrades.cicSpeed++; camp.upgrades.firepower++; hOps.trust = Math.min(100, hOps.trust + 14); },
        reject: () => { hOps.trust = Math.max(0, hOps.trust - 12); }
      });
    } else {
      pets.push({
        id: 'pet_sensor',
        officer: hIntel,
        title: 'レーダー解析フィルター＆電子戦機材の更新',
        quote: `「敵の欺瞞通信（偽無線）と電子妨害が激化しています。フィルターを強化すれば見抜き率も逆探知火力も上がりますよ。」`,
        cost: 190,
        status: 'pending',
        effectLabel: '偽無線見抜き+10%・逆探知ダメ+20・索敵精度UP ＆ 申請者信頼 +14',
        apply: () => { camp.upgrades.sensors++; hIntel.trust = Math.min(100, hIntel.trust + 14); },
        reject: () => { hIntel.trust = Math.max(0, hIntel.trust - 14); }
      });
    }

    if (nextStage && nextStage.id === 5) {
      pets.push({
        id: 'pet_op5_direct',
        officer: f2,
        title: '【砲撃禁止対策】前線直接火器＆予備戦力の拡充！',
        quote: `「次戦は人命重視令で砲撃が縛られます！ 砲弾を増やすより予備隊と直接火力を増やしてください！」`,
        cost: 200,
        status: 'pending',
        effectLabel: '予備隊 +1 ＆ 全前線火力 +12% ＆ 申請者信頼 +14',
        apply: () => { camp.upgrades.reserveMax++; camp.upgrades.firepower++; f2.trust = Math.min(100, f2.trust + 14); },
        reject: () => { f2.trust = Math.max(0, f2.trust - 14); }
      });
    } else {
      pets.push({
        id: 'pet_ammo',
        officer: f2,
        title: '支援砲弾の追加調達＆予備戦力の拡充',
        quote: `「いざという時に砲撃弾薬と予備隊が尽きたら終わりです！ 備蓄を増やしておきましょう！」`,
        cost: 180,
        status: 'pending',
        effectLabel: '開始時砲弾 +2 ＆ 予備隊 +1 ＆ 申請者信頼 +12（却下で -12）',
        apply: () => { camp.upgrades.artilleryMax += 2; camp.upgrades.reserveMax++; f2.trust = Math.min(100, f2.trust + 12); },
        reject: () => { f2.trust = Math.max(0, f2.trust - 12); }
      });
    }
    camp.petitions = pets;

    return { earnedBudget: earned };
  }

  function promoteOfficer(camp, officerId) {
    if (camp.promotionSlots <= 0) return false;
    const all = camp.roster.fieldOfficers.concat(camp.roster.hqOfficers);
    const target = all.find(o => o.id === officerId);
    if (!target) return false;

    const idx = RANK_LADDER.indexOf(target.rank);
    if (idx >= 0 && idx < RANK_LADDER.length - 1) {
      target.rank = RANK_LADDER[idx + 1];
    }
    target.trust = Math.min(100, target.trust + 20);
    target._h.tactics = Math.min(99, target._h.tactics + 6);
    target._h.analysis = Math.min(99, target._h.analysis + 6);
    target.promoted = true;
    target.promotedCount = (target.promotedCount || 0) + 1;

    const jealousNames = [];
    all.forEach(o => {
      if (o.id !== target.id && o._h.ambition >= 75) {
        o.trust = Math.max(10, o.trust - 10);
        setRelation(camp, o.id, target.id, 'jealous');
        jealousNames.push(o.name);
      }
    });
    camp.promotionSlots--;
    addIntermissionLog(camp, `🎖️ 【特別昇進】${target.name}（${target.slotLabel}）を ${target.rank} へ昇進・★エース授与${jealousNames.length > 0 ? `（嫉妬・信頼低下：${jealousNames.join('・')}）` : ''}`);
    return { ok: true, target: target, jealousNames: jealousNames };
  }

  function swapOfficers(camp, idA, idB) {
    if (idA === idB) return false;
    const all = camp.roster.fieldOfficers.concat(camp.roster.hqOfficers);
    const a = all.find(o => o.id === idA);
    const b = all.find(o => o.id === idB);
    if (!a || !b) return false;

    const tmpRole = a.roleType, tmpSlot = a.slotId, tmpLabel = a.slotLabel, tmpCls = a.unitClass;
    const roleChanged = a.roleType !== b.roleType;
    a.roleType = b.roleType; a.slotId = b.slotId; a.slotLabel = b.slotLabel; a.unitClass = b.unitClass;
    b.roleType = tmpRole; b.slotId = tmpSlot; b.slotLabel = tmpLabel; b.unitClass = tmpCls;
    // 前線⇄本部の配置転換時は、新ポストでのフレッシュな評価になるよう過去ポストの不手際カウントをリセット
    if (roleChanged) {
      a.blunderCount = 0;
      b.blunderCount = 0;
    }
    addIntermissionLog(camp, `🔄 【配置転換】${a.name}（→${a.slotLabel}） ⇄ ${b.name}（→${b.slotLabel}）`);

    const replaceInArr = (arr, target, replacement) => {
      const i = arr.indexOf(target);
      if (i >= 0) arr[i] = replacement;
    };
    const aInField = camp.roster.fieldOfficers.includes(a);
    const bInField = camp.roster.fieldOfficers.includes(b);
    if (aInField && bInField) {
      const ia = camp.roster.fieldOfficers.indexOf(a);
      const ib = camp.roster.fieldOfficers.indexOf(b);
      camp.roster.fieldOfficers[ia] = b;
      camp.roster.fieldOfficers[ib] = a;
    } else if (!aInField && !bInField) {
      const ia = camp.roster.hqOfficers.indexOf(a);
      const ib = camp.roster.hqOfficers.indexOf(b);
      camp.roster.hqOfficers[ia] = b;
      camp.roster.hqOfficers[ib] = a;
    } else if (aInField && !bInField) {
      replaceInArr(camp.roster.fieldOfficers, a, b);
      replaceInArr(camp.roster.hqOfficers, b, a);
    } else {
      replaceInArr(camp.roster.hqOfficers, a, b);
      replaceInArr(camp.roster.fieldOfficers, b, a);
    }
    return true;
  }

  function recruitFromPool(camp, poolOfficerId, replaceActiveId) {
    camp.lastLockReason = '';
    const pIdx = camp.roster.pool.findIndex(o => o.id === poolOfficerId);
    if (pIdx === -1) return false;
    const newcomer = camp.roster.pool[pIdx];

    let arr = camp.roster.fieldOfficers;
    let aIdx = arr.findIndex(o => o.id === replaceActiveId);
    if (aIdx === -1) {
      arr = camp.roster.hqOfficers;
      aIdx = arr.findIndex(o => o.id === replaceActiveId);
    }
    if (aIdx === -1) return false;
    const oldTarget = arr[aIdx];
    // HARDモード専用：ご子息は最終戦まで追放不可、強内通者も政治判断でOP-05まで追放不可！
    if (camp.difficulty === 'hard' && oldTarget) {
      if (oldTarget.isNepotismSon) {
        camp.lastLockReason = '👑 国防大臣の厳命により、ご子息・九条 麗司は最終戦まで編成から外せません！（作戦中の「完全統制」で暴走を抑えてください）';
        return false;
      }
      if (oldTarget.lockedUntilOp5 && (camp.stageIndex || 0) < 5) {
        camp.lastLockReason = `🏛️ 上層部（新政権）の特命推薦により、${oldTarget.name} は第5作戦終了まで編成から外せません！（※配置転換や権限統制で対処してください）`;
        return false;
      }
    }

    const outgoing = arr[aIdx];
    newcomer.roleType = outgoing.roleType;
    newcomer.slotId = outgoing.slotId;
    newcomer.slotLabel = outgoing.slotLabel;
    newcomer.unitClass = outgoing.unitClass;

    outgoing.slotId = null;
    outgoing.slotLabel = '予備役';
    arr[aIdx] = newcomer;
    camp.roster.pool[pIdx] = outgoing;
    addIntermissionLog(camp, `🆕 【採用・交代】${newcomer.rank} ${newcomer.name} を ${newcomer.slotLabel} へ新規配属（前任：${outgoing.name} は予備役へ）`);
    return true;
  }

  // 各作戦開始直前の「会話調の通信ブリーフィング」を現在の編成メンバーで動的生成！
  function getStageBriefingDialogues(camp, stage) {
    const hq = (camp && camp.roster && camp.roster.hqOfficers) || [];
    const field = (camp && camp.roster && camp.roster.fieldOfficers) || [];
    const ops = hq.find(o => o.slotId === 'ops') || hq[0];
    const intel = hq.find(o => o.slotId === 'intel') || hq[1] || ops;
    const ew = hq.find(o => o.slotId === 'ew') || hq[2] || ops;
    const fire = hq.find(o => o.slotId === 'fire') || hq[3] || ops;
    const f0 = field[0];
    const f1 = field[1] || f0;
    const f2 = field[2] || f0;

    const isFem = (o) => window.CIC.Personnel && window.CIC.Personnel.isFemaleOfficer ? window.CIC.Personnel.isFemaleOfficer(o) : false;
    const intelAnalysis = (intel && intel._h && intel._h.analysis) || 50;
    const smartField = field.slice().sort((a, b) => ((b._h && b._h.analysis) || 0) - ((a._h && a._h.analysis) || 0))[0];

    if (stage.code === 'OP-01') {
      return [
        { officer: ops, text: `司令官、旅団CIC（戦闘指揮所）のシステムが起動しました。150年前の徹底近代化で旧来の『徳』や『公』を捨て去り、数字と契約で回るこの国では……結果だけがすべてです。まずは実戦演習で移動指示と決裁の流れを確認しましょう。` },
        { officer: intel, text: intelAnalysis >= 60
          ? `演習フェーズにつき誤報や偽無線はまだありませんが……個人主義の時代ゆえ、各隊長の癖や保身も十人十色です。今のうちに『閻魔帳』へメモしておくと、次の本番で必ず役立ちますよ。`
          : `演習フェーズなので誤報も偽無線もないみたいです！ まあ個人主義の時代ですし、気楽に肩慣らししていきましょう司令官！` },
        { officer: f0, text: `${f0 ? f0.slotLabel : '前線'}、展開完了！ 司令官の初陣です、いつでも指示をください！` }
      ];
    }
    if (stage.code === 'OP-02') {
      return [
        { officer: ops, text: `いよいよ本番のアリア市街地防衛戦です。上層部の事前情報では「敵は歩兵主体」とのことですが……油断は禁物ですな。` },
        { officer: intel, text: intelAnalysis >= 60
          ? `司令官、ここからは現場の誇張報告や強がり隠蔽、さらに敵のなりすまし『偽無線』も飛んできます。怪しい砲撃要請は必ず裏取りか却下をお願いします。`
          : `上層部も「敵は歩兵主体」って言ってますし、まあ大丈夫でしょう！ 怪しい通信が来たら適当にチェックしておきますね！` },
        { officer: ew, text: `レーダー網と電子戦システム（ECCM）も稼働中です！ 怪しい通信が飛び交い始めたら暗号鍵の切替も活用してください！` },
        { officer: f1, text: `前線各隊、配置につきました！ アリア市街地には一歩も入れさせません！` }
      ];
    }
    if (stage.code === 'OP-03') {
      const op3IntelLine = intelAnalysis >= 60
        ? `……あの人たち、悪意があるわけじゃないんですよね。平時の“正しい仕事”やいつもの人事を、戦争が始まっても止め方を知らないだけで。――今度の北西渓谷はHQすぐ手前の「中央監視高地」が要衝です。二正面から敵が迫るので、補給線を切られないようご注意を。`
        : `今度の北西渓谷はHQすぐ手前の「中央監視高地」が要衝です。二正面から敵が迫るので、補給線を切られないようご注意を。`;
      return [
        { officer: fire, text: `やっほー司令官！ 国防大臣の次男、九条麗司でーす♪ 今回から火力参謀を任されたんで、砲撃とか全部ボクに一任しちゃってくださいよ〜！` },
        { officer: ops, text: `（小声で）……司令官、ご子息の火力権限を「完全統制」にしておかないと、勝手に砲撃を撃ったり現場へデタラメ命令を飛ばしたりしますぞ……！` },
        { officer: intel, text: op3IntelLine }
      ];
    }
    if (stage.code === 'OP-04') {
      const f0Line = isFem(f0)
        ? `正気ですか！？ 戦場で燃料を節約しろだなんて……！ 歩兵や偵察隊を中心に、省エネ編成で食い止めるしかありませんね！`
        : `ふざけるな！ 戦場で燃料をケチれなんて正気か！？ 歩兵や偵察隊を中心に、省エネ編成で食い止めるしかありませんね！`;
      const intelLine = intelAnalysis >= 60
        ? `……妙ですね。新政権が燃料規制を敷いた途端、敵の攻勢が激化しました。何か裏がある気がしてなりません。`
        : `うーん、政府の方針ですし仕方ないですよねぇ。まあ省エネで乗り切れば査定も上がるんじゃないですか？`;
      return [
        { officer: ops, text: `司令官、政権交代した新政権が「古い公への奉仕より個人の生活が大事！」と大キャンペーンを張り、燃料節約令が下りました……。戦車・自走砲の出撃や砲撃支援ごとに予算ペナルティが科されます。` },
        { officer: f0, text: f0Line },
        { officer: intel, text: intelLine }
      ];
    }
    if (stage.code === 'OP-05') {
      const f2Line = isFem(f2)
        ? `砲撃が縛られても、私たちの直接火力と連携があれば止められます！ 司令官、指揮をお願いします！`
        : `砲撃が縛られても、俺たちの直接火力と連携があれば止められます！ 司令官、指揮をお願いします！`;
      if (intelAnalysis >= 60) {
        return [
          { officer: ops, text: `今度は新政権から「人命重視・過剰殺傷厳禁令」の通達です！ 砲撃支援を使うだけで厳罰ペナルティ……まるで我軍の手足を縛るような命令ですぞ！` },
          { officer: intel, text: `司令官、極秘に新政権の命令電文を解析中です。不自然な暗号ヘッダが見つかりました……作戦中に必ず正体を突き止めます。` },
          { officer: f2, text: f2Line }
        ];
      }
      // 低分析の情報分析官（前田など）は暗号異常に気づかず、代わりに高分析の現場がいれば違和感を口にする！
      const lines = [
        { officer: ops, text: `今度は新政権から「人命重視・過剰殺傷厳禁令」の通達です！ 砲撃支援を使うだけで厳罰ペナルティ……まるで我軍の手足を縛るような命令ですぞ！` },
        { officer: intel, text: `えーと、新政権の命令電文を確認しましたが、書式は綺麗ですよ！ 末尾にちょっと変な文字コードが混じってる気もしますが……ただの文字化けですかね？` }
      ];
      if (smartField && smartField._h && smartField._h.analysis >= 72) {
        lines.push({ officer: smartField, text: `……待ってください、その「文字化け」の電文ログをこちらにも転送してください。作戦中に確認してみます。` });
      } else {
        lines.push({ officer: f2, text: f2Line });
      }
      return lines;
    }
    // OP-06 最終決戦
    const op6IntelLine = intelAnalysis >= 60
      ? `【緊急速報】証明されました司令官！ 統幕が官邸へ暗号署名一致を緊急照会した途端、侵攻元の隣国出身である新政権首班は「平和協議中」の定型文だけ残して本国で沈黙。さらに海外国籍のまま業務委託で国防大臣などを務めていたリモート閣僚たちも、不可抗力条項（Force Majeure）を盾に一斉オフラインです！`
      : `【緊急速報】統合幕僚監部から極秘電です司令官！ 暗号署名一致の照会直後に侵攻軍が総攻撃を開始、隣国出身の新政権首班は沈黙し、海外国籍の業務委託リモート閣僚（国防大臣含む）も「不可抗力条項（Force Majeure）」を盾に全員音信不通になったそうです！`;
    return [
      { officer: intel, text: op6IntelLine },
      { officer: f0, text: `……要は、新政権まるごと敵国のスパイってことだな！？` },
      { officer: intel, text: `スパイじゃありません。リモート住民票と国籍不問の被選挙権で当選した、……残念ながら100%合法的な政権です。だからこそ軍が勝手に解任もできず、決裁権者不在の完全麻痺に陥っているんですよ。` },
      { officer: ops, text: `SNS上でも「軍は何やってるんだ！」「給料泥棒、今すぐ何とかしろ！」と手のひら返しで大炎上中！ 統合幕僚長は「文民決裁権者の応答不能」と「直接民意の防衛要求」を盾に緊急避難を宣言、全政治制約の一時停止と予備砲弾＋4・予備隊＋1の全解放を発令しました！` },
      { officer: f0, text: `上等だ司令官！！ これまで育て上げた全部隊と、あなたの閻魔帳のすべてをぶつけて首都を守り抜きましょう！！` }
    ];
  }

  // キャンペーン完走時の総合スコア算出（アーケードランキング用）
  function calculateCampaignFinalScore(camp) {
    const hist = (camp && camp.history) || [];
    const stageScoreSum = hist.reduce((a, h) => a + (h.score || 1200), 0);
    const wins = hist.filter(h => h.result === 'victory').length;
    const totalFF = hist.reduce((a, h) => a + (h.friendlyFire || 0), 0);
    const totalCivDmg = hist.reduce((a, h) => a + (h.civilianDamage || 0), 0);
    const totalFakeBlocked = hist.reduce((a, h) => a + (h.fakeBlocked || 0), 0);
    const totalKills = hist.reduce((a, h) => a + (h.kills || 0), 0);
    const totalClaimed = hist.reduce((a, h) => a + (h.reportedKills || 0), 0);

    // 現役メンバーのエンゲージメント（平均信頼度・離反寸前数・覚醒者数・閻魔帳活用度）
    const activeAll = (camp && camp.roster)
      ? camp.roster.fieldOfficers.concat(camp.roster.hqOfficers)
      : [];
    const poolAll = (camp && camp.roster && camp.roster.pool) ? camp.roster.pool : [];
    const avgTrust = activeAll.length > 0
      ? Math.round(activeAll.reduce((a, o) => a + (o.trust !== undefined ? o.trust : 65), 0) / activeAll.length)
      : 65;
    const lowTrustCount = activeAll.filter(o => (o.trust !== undefined ? o.trust : 65) < 35).length;
    const awakenedCount = activeAll.concat(poolAll).filter(o => o.hqAwakened).length;
    const notedCount = activeAll.concat(poolAll).filter(o => o.notes && ((o.notes.tags && o.notes.tags.length > 0) || (o.notes.memo && o.notes.memo.trim()))).length;

    const hqFavor = Math.max(20, Math.min(100, (camp && camp.hqFavor !== undefined) ? camp.hqFavor : 75));
    const appStats = (camp && camp.appraisalStats) || {
      totalAppraisals: 0, perfectBalance: 0, favPandered: 0, favUndeservedPander: 0, favDeservedSnub: 0, strictBadCount: 0
    };

    const winBonus = wins * 500 + (wins === 6 ? 1500 : 0);
    const noFfBonus = totalFF === 0 ? 1800 : -totalFF * 600;
    const noCivBonus = (hist.length >= 4 && totalCivDmg === 0) ? 1500 : 0;
    const intelBonus = totalFakeBlocked * 350;
    const tierSum = Object.values((camp && camp.unitTiers) || {}).reduce((a, b) => a + Math.max(0, b - 1), 0);
    const upg = (camp && camp.upgrades) || {};
    const growthBonus = tierSum * 220 + ((upg.firepower || 0) + (upg.sensors || 0) + (upg.cicSpeed || 0) + (upg.logistics || 0)) * 180 + ((camp && camp.maxFieldSlots) ? (camp.maxFieldSlots - 6) * 400 : 0);
    const moleBonus = (camp && camp.moleBonusScore) || 0;

    // 新規：上層部評価・組織エンゲージメント・人事査定マネジメント点
    const hqFavorBonus = Math.round((hqFavor - 70) * 40);
    const engagementBonus = Math.round((avgTrust - 65) * 50) + (lowTrustCount === 0 && activeAll.length > 0 ? 600 : 0);
    const hrBonus = appStats.perfectBalance * 300 + awakenedCount * 500;

    // 難易度補正倍率（EASY:1.00x / NORMAL:1.25x / HARD:1.50x）
    const diffKey = ((camp && camp.difficulty) || 'normal').toLowerCase();
    const diffMult = diffKey === 'hard' ? 1.50 : (diffKey === 'easy' ? 1.00 : 1.25);
    const diffLabel = diffKey.toUpperCase();
    const rawFinalScore = Math.max(0, Math.round(
      stageScoreSum + winBonus + noFfBonus + noCivBonus + intelBonus + growthBonus + moleBonus + hqFavorBonus + engagementBonus + hrBonus
    ));
    const finalScore = Math.round(rawFinalScore * diffMult);

    // 信長の野望／三国志風・プレイヤー司令官6大能力（EASYは上限70、NORMAL以上は上限100）
    const statCap = diffKey === 'easy' ? 70 : 100;
    const clampStat = (v) => Math.max(15, Math.min(statCap, Math.round(v)));
    const avgSurvive = hist.length > 0
      ? hist.reduce((a, h) => a + ((h.totalUnits || 6) > 0 ? (h.aliveUnits !== undefined ? h.aliveUnits : (h.totalUnits || 6)) / (h.totalUnits || 6) : 1), 0) / hist.length
      : 1;
    const commanderStats = {
      leadership: clampStat(45 + wins * 8 + Math.min(12, totalKills * 0.1) - totalFF * 6),
      intelligence: clampStat(48 + totalFakeBlocked * 9 + (moleBonus > 0 ? 18 : 0) + Math.min(15, notedCount * 3)),
      hr: clampStat(46 + appStats.perfectBalance * 10 + awakenedCount * 16 + appStats.strictBadCount * 5 + Math.min(10, tierSum * 1.5)),
      politics: clampStat(hqFavor * 0.85 + appStats.favPandered * 5 + Math.min(10, ((camp && camp.budget) || 0) / 120)),
      charisma: clampStat(avgTrust * 0.92 + (lowTrustCount === 0 ? 8 : -lowTrustCount * 8) + appStats.favDeservedSnub * 4),
      benevolence: totalCivDmg === 0 && totalFF === 0
        ? statCap
        : clampStat(96 - totalCivDmg * 0.65 - totalFF * 7 - (1 - avgSurvive) * 28)
    };

    // 司令官特技（最大3つ）
    const traits = [];
    if (totalCivDmg === 0) traits.push('🕊️ 仁将');
    if (totalFakeBlocked >= 2 || moleBonus >= 1200) traits.push('👁️ 千里眼');
    if (awakenedCount >= 1) traits.push('✨ 適材適所');
    if (notedCount >= 5) traits.push('📓 閻魔帳の鬼');
    if (avgTrust >= 80 && lowTrustCount === 0) traits.push('🤝 ホワイト上司');
    if (hqFavor >= 85) traits.push('🎩 鉄の処世術');
    if (appStats.favDeservedSnub >= 1 && avgTrust >= 75) traits.push('🔥 反骨の闘将');
    if (totalFF >= 5) traits.push('💣 問題児調教師');
    if (traits.length === 0) traits.push('⚔️ 歴戦の指揮官');

    // 中間管理職マトリクス＆仁将ルート対応の最終称号・エピローグ・史書風人物評
    let grandTitle = '歴戦のCIC司令官';
    let epilogue = '合法的政権麻痺という未曾有の危機を乗り越え、旅団CICは首都を守り抜いた。';
    let chronicle = '「情報の霧と組織の軋轢の中、堅実に責務を果たした実務派の名将である」';

    if (wins === 6 && totalFF === 0 && totalCivDmg === 0 && hqFavor >= 82 && avgTrust >= 78) {
      grandTitle = '伝説の千里眼・民衆と部下を守り抜いた救国の仁将';
      epilogue = '全6作戦を完全勝利・誤射ゼロ・民間人被害ゼロで制覇し、上層部と現場の信頼すら両立！ 戦術・人道・組織運営のすべてで非の打ち所がない伝説的戦果を叩き出した。';
      chronicle = '「戦いて必ず勝ち、民を傷つけず、上を敬い下を慈しむ。古今無双の完璧なる名将なり」';
    } else if (wins >= 5 && totalCivDmg === 0 && avgTrust >= 72) {
      grandTitle = '民衆の守護者・稀代の仁将';
      epilogue = '激しい首都防衛戦を通じ、民間人被害を一切出さずに勝利を収めた！ 前線の部下たちからも「この人の下なら命を預けられる」と絶大な信頼を勝ち得た。';
      chronicle = '「砲火の巷にありて一人の民も損なわず、仁徳をもって軍を統ぶ。真の守護者というべし」';
    } else if (wins === 6 && totalFF === 0 && hqFavor >= 85 && avgTrust >= 80) {
      grandTitle = '伝説の千里眼・理想の上司にして救国の名将';
      epilogue = '戦果・上層部評価・現場エンゲージメントの三冠を達成！ 配下全員が「またこの人の下で戦いたい」と語る、史上稀に見る名指揮官ぶりを見せつけた。';
      chronicle = '「智勇兼備にして人心の機微に通ず。上層と現場の板挟みを制せし希代の名将なり」';
    } else if (wins >= 4 && avgTrust >= 78 && hqFavor < 62) {
      grandTitle = '現場に愛された反骨の英雄（出世は絶望的）';
      epilogue = 'コネ忖度を突っぱね、現場の命を最優先に戦い抜いた。上層部からは煙たがられたものの、前線部隊からの支持は絶大で全中隊が最後まで背中を預け続けた。';
      chronicle = '「権貴に阿らず、ただ部下と正義に殉ず。官位は低けれど、軍中の人望は将軍に勝る」';
    } else if (wins >= 4 && hqFavor >= 85 && avgTrust < 58) {
      grandTitle = '血も涙もない出世頭・冷徹なるエリート参謀';
      epilogue = '現場をすり潰しつつも上層部への完璧な立ち回りと戦果を両立！ 最終エンゲージメントサーベイは真っ赤に染まり、配下からは「鬼の司令官」と恐れられた。';
      chronicle = '「政略と戦果に長け位人臣を極むるも、その冷徹さゆえに部下の離反絶えざりき」';
    } else if (awakenedCount >= 1 && (moleBonus >= 1200 || appStats.perfectBalance >= 2)) {
      grandTitle = '人を見抜く閻魔帳の達人・伝説の人事部長';
      epilogue = '前線で埋もれていた逸材を本部で覚醒させ、内通者の正体まで見抜いた圧倒的な人選眼！ 戦術だけでなく「伝説の人事眼」で旅団を救い抜いた。';
      chronicle = '「人の器量を見抜くこと神の如し。適材適所の一手をもって幾度も戦局を覆せり」';
    } else if (wins >= 4 && appStats.favPandered >= 2 && avgTrust >= 65) {
      grandTitle = '稀代の処世術師・連邦の戦場政治家';
      epilogue = '上層部のお気に入りを絶妙におだてつつ、裏で現場もしっかりケアして予算をもぎ取る驚異のバランス感覚！ 中間管理職の教科書に載るほどの世渡り上手となった。';
      chronicle = '「上を喜ばせ下を慰め、巧みに予算と人心を操る。乱世を生き抜く処世の達人なり」';
    } else if (totalFF >= 5) {
      grandTitle = '混沌の司令室・問題児たちの守護神';
      epilogue = '誤射と誤報と上層部の理不尽に揉みくちゃにされながらも、なぜか最後まで生き残った伝説の中間管理職。戦後は胃薬のCMキャラクターに起用されたとか。';
      chronicle = '「誤射と混乱の渦中にありて尚倒れず。奇人変人を率いて国を救いし不可思議の将なり」';
    } else if (wins === 6 && totalFF === 0) {
      grandTitle = '伝説の千里眼・救国の名将';
      epilogue = '全6作戦を完全勝利かつ誤射ゼロで制覇！ 情報戦と指揮の極みを体現した伝説の司令官として歴史に名を刻んだ。';
      chronicle = '「敵の謀略をことごとく看破し、一発の誤射もなく首都を守り抜きたる智将なり」';
    } else if (wins >= 4) {
      grandTitle = '不屈の戦術指揮官';
      epilogue = '数々の政治的妨害と情報の霧を切り裂き、部下たちと共に首都防衛を成し遂げた。';
      chronicle = '「幾多の逆境に屈せず、粘り強き指揮をもって防衛線を死守せし武人なり」';
    }

    // 戦後査問会エンディングの4ルート分岐（プレイスタイル・上層部評価・現場信頼・冤罪有無で分岐）
    const activeAllEnd = (camp.roster && camp.roster.fieldOfficers ? camp.roster.fieldOfficers : [])
      .concat(camp.roster && camp.roster.hqOfficers ? camp.roster.hqOfficers : [])
      .concat(camp.roster && camp.roster.pool ? camp.roster.pool : []);
    const hasFalseAccused = !!camp.hadFalseAccusation || activeAllEnd.some(o => o && o.falseAccused);
    let worldlineNote = '';
    if (wins >= 6 && hqFavor >= 80 && avgTrust >= 74 && !hasFalseAccused) {
      // ④ 完璧な鋼鉄バランスルート
      worldlineNote = '【戦後査問会：完全不発】――戦果・世論・現場信頼のどこにも難癖をつける隙が1ミリもなく、海外から戻ったリモート閣僚が仕掛けた査問会は開始前に不発へ終わった。閣僚たちは苦虫を噛み潰した顔で形だけの栄誉章を贈り、あなたは次の火種（北方情勢）に備えて静かに司令室へ戻る。（※ふと机の端に目をやると、15歳で改姓して実家を出て以来、甥っ子とも久しく会っていないことに気づく）';
    } else if (hqFavor >= 82 && avgTrust < 65) {
      // ① 迎合・模範市民ルート（最も苦い共犯エンド）
      worldlineNote = '【戦後査問会：模範市民への栄転】――上層部との巧みな立ち回りにより、あなたは査問会を鮮やかに回避したばかりか、有識者委員会から『模範市民（社会契約負債全額免除）』へ選出され栄転を果たした。その裏で、査問会の落とし所として前線の部下数名が「過剰反撃の現場責任者」として左遷・途中退職（負債復活）へ追い込まれるのを、あなたは黙認するしかなかった。（※ふと、15歳で改姓して実家を出て以来、甥っ子とも久しく会っていないことを思い出した）';
    } else if (avgTrust >= 74 && !hasFalseAccused) {
      // ② 仁将・炎上リーク反撃ルート（CICの腐った仕組みを逆手に取る熱いビターエンド）
      worldlineNote = '【戦後査問会：現場結束のリーク反撃】――海外から復帰したリモート閣僚が「無許可の過剰反撃」であなたを吊るし上げ、敵指揮官の涙のインタビューがSNSで拡散され始めた。だが査問会当日、あなたを心から信頼する情報分析官と前線中隊が密かに結託し、「戦時中にリモート閣僚が不可抗力条項で本国から音信不通だった全通信ログ」を匿名の市民チャンネルへ一斉リーク！ 今度は閣僚側が30秒バズで大炎上し、査問会はウヤムヤのうちに打ち切られた。150年前に捨てたはずの「連帯」が、CIC自身の武器であなたを守り切ったのである。（※ふと机の端に目をやると、15歳で改姓して実家を出て以来、甥っ子とも久しく会っていないことに気づく）';
    } else {
      // ③ 反骨・スケープゴートルート
      worldlineNote = '【戦後査問会：孤高のスケープゴート】――防衛戦が落ち着いた途端、海外から復帰したリモート閣僚の査問会と敵指揮官の涙のインタビューがSNSのタイムラインを埋め尽くした。上層部にも疎まれ、現場との亀裂も残ったまま「軍閥的暴走」のラベルを貼られたあなたは、30年満期を目前に閑職へ回される。それでも「首都を守り抜いた事実だけは誰にも消せない」と、あなたは使い古した『閻魔帳』を静かに懐へしまった。（※ふと、15歳で改姓して実家を出て以来、甥っ子とも久しく会っていないことを思い出した）';
    }

    return {
      stageScoreSum: stageScoreSum,
      winBonus: winBonus,
      noFfBonus: noFfBonus,
      noCivBonus: noCivBonus,
      intelBonus: intelBonus,
      growthBonus: growthBonus,
      moleBonus: moleBonus,
      hqFavorBonus: hqFavorBonus,
      engagementBonus: engagementBonus,
      hrBonus: hrBonus,
      diffMult: diffMult,
      diffLabel: diffLabel,
      statCap: statCap,
      finalScore: finalScore,
      wins: wins,
      totalFF: totalFF,
      totalCivDmg: totalCivDmg,
      totalKills: totalKills,
      totalClaimed: totalClaimed,
      hqFavor: hqFavor,
      avgTrust: avgTrust,
      lowTrustCount: lowTrustCount,
      awakenedCount: awakenedCount,
      perfectBalance: appStats.perfectBalance,
      favPandered: appStats.favPandered,
      commanderStats: commanderStats,
      traits: traits.slice(0, 3),
      grandTitle: grandTitle,
      epilogue: epilogue,
      chronicle: chronicle,
      worldlineNote: worldlineNote
    };
  }

  // ==================== 作戦後・人事査定（S/A/B/C/D）システム ====================
  function buildAppraisalCandidates(camp, sim) {
    const stage = getCurrentStage(camp);
    const activeAll = camp.roster.fieldOfficers.concat(camp.roster.hqOfficers);
    const aarEvents = (sim && sim.state && sim.state.aarEvents) || [];
    const units = (sim && sim.state && sim.state.units) || [];

    // 上層部のお気に入り（忖度対象）を1〜2名選出
    const favReasons = {};
    const nepo = activeAll.find(o => o.isNepotismSon);
    if (nepo) favReasons[nepo.id] = '👑 国防大臣のご子息（最優先忖度枠）';
    const moleActive = activeAll.find(o => o.moleLevel >= 1 && !favReasons[o.id]);
    if (moleActive && stage.id >= 4) {
      favReasons[moleActive.id] = '🏛️ 新政権・安全保障委の推薦枠';
    }
    if (Object.keys(favReasons).length === 0) {
      // OP-01/02などでは「上層部とパイプがある／首席卒／高野心」から1名をお気に入り枠に
      const favPool = activeAll.filter(o => !favReasons[o.id] && ((o.bio && o.bio.academy && o.bio.academy.includes('首席')) || (o._h && o._h.ambition >= 75)));
      const picked = favPool.length > 0 ? favPool[Math.floor(Math.random() * favPool.length)] : activeAll[0];
      if (picked) favReasons[picked.id] = '🎖️ 軍団司令部のお気に入り枠';
    }

    return activeAll.map((off) => {
      const u = units.find(x => x.officer && x.officer.id === off.id);
      const myEvents = aarEvents.filter(ae => ae.officerId === off.id);
      const goodCnt = myEvents.filter(ae => ae.type === 'good_call').length;
      // 重大な問題行動（誤報・握りつぶし・独断・誤射誘発）と、軽微な好機失敗（bluff）を分離！
      const badCnt = myEvents.filter(ae => ['overreport', 'swallow', 'rogue', 'friendly_fire'].includes(ae.type)).length;
      const bluffCnt = myEvents.filter(ae => ae.type === 'bluff').length;
      const kills = u ? (u.stats && u.stats.kills ? u.stats.kills : 0) : 0;
      const claimedKills = u ? (u.stats && u.stats.claimedKills ? u.stats.claimedKills : kills) : 0;
      const quickMessy = u && u.stats ? (u.stats.quickMessy || 0) : 0;
      const delayOrders = u && u.stats ? (u.stats.delayOrders || 0) : 0;
      const frontlineSec = u && u.stats ? Math.round(u.stats.frontlineSec || 0) : 0;
      const reconSpots = u && u.stats ? (u.stats.reconSpots || 0) : 0;
      const moves = u && u.stats ? (u.stats.moves || 0) : 0;
      const classId = u ? u.classId : null;
      const alive = u ? u.alive : true;
      const oh = off._h || {};
      const isDeliberateAccurate = !u && (oh.reflex !== undefined ? oh.reflex : 50) <= 46 && (oh.analysis || 50) >= 65 && badCnt === 0;

      // 適正ランク算出（0:D, 1:C, 2:B, 3:A, 4:S）
      let pts = 2.0; // 基準B
      if (u) {
        if (!alive) pts -= 1.2;
        if (kills >= 5) pts += 1.8;
        else if (kills >= 3) pts += 1.2;
        else if (kills >= 2) pts += 0.8;
        else if (kills === 0 && !u.isSupport && classId !== 'recon') {
          // 前線維持が長い(>=150s)または機動増援(>=3回)していれば撃破0でも減点しない！
          if (frontlineSec < 150 && moves < 3) pts -= 0.4;
        }
        if (classId === 'recon' && (reconSpots >= 3 || frontlineSec >= 120)) pts += 0.5;
        if (u.isSupport && alive) pts += 0.5;
      } else {
        // 本部スタッフ
        if (goodCnt >= 1) pts += 1.0;
        if (off.isNepotismSon) pts -= 1.2;
      }
      pts += goodCnt * 0.8;
      pts -= badCnt * 1.0 + bluffCnt * 0.35;
      if (off.moleLevel >= 1 && stage.id >= 3) pts -= 0.5;

      let fairGrade = Math.max(0, Math.min(4, Math.round(pts)));
      const summaryParts = [];
      if (u) {
        summaryParts.push(alive ? `生還(HP${Math.round((u.hp / u.maxHp) * 100)}%)` : '💥壊滅');
        if (!u.isSupport) summaryParts.push(`撃破${kills}隊`);
        else {
          summaryParts.push(u.isSupport === 'supply' ? '現地補給支援' : '広域索敵支援');
          if (kills > 0) summaryParts.push(`撃破${kills}隊`);
        }
        if (classId === 'recon' && reconSpots > 0) summaryParts.push(`索敵×${reconSpots}`);
        if (kills === 0 && frontlineSec >= 120) summaryParts.push(`前線維持${frontlineSec}s`);
      } else {
        summaryParts.push('本部勤務');
      }
      if (goodCnt > 0) summaryParts.push(`好判断×${goodCnt}`);
      if (badCnt > 0) summaryParts.push(`問題報告×${badCnt}`);
      if (quickMessy > 0) summaryParts.push(`即応隊列乱れ×${quickMessy}`);
      if (delayOrders > 0) summaryParts.push(`準備遅延×${delayOrders}`);
      if (summaryParts.length === 1 && !u) summaryParts.push(isDeliberateAccurate ? '熟考・正確分析' : '特段の失策なし');

      // 連絡・監査参謀の電話代理応対の上限：丸め込み(smooth)のみ【S】まで伸び、論破(logic)/適当(casual)/ガチャ切り(rage)は【A】止まり！
      const liaisonStyle = (sim && sim.state && sim.state.liaisonCallStyleById && sim.state.liaisonCallStyleById[off.id]) || null;
      if (liaisonStyle && liaisonStyle !== 'smooth' && fairGrade > 3) {
        fairGrade = 3;
      }

      return {
        officer: off,
        isHqFavorite: !!favReasons[off.id],
        favReason: favReasons[off.id] || '',
        fairGrade: fairGrade,
        kills: kills,
        claimedKills: claimedKills,
        quickMessy: quickMessy,
        delayOrders: delayOrders,
        frontlineSec: frontlineSec,
        reconSpots: reconSpots,
        moves: moves,
        classId: classId,
        isDeliberateAccurate: isDeliberateAccurate,
        alive: alive,
        isSupport: u ? u.isSupport : null,
        isField: !!u,
        goodCnt: goodCnt,
        badCnt: badCnt,
        casualPhoneShield: !!(sim && sim.state && sim.state.casualPhoneShieldIds && sim.state.casualPhoneShieldIds[off.id]),
        blunderCount: off.blunderCount || 0,
        summaryText: summaryParts.join(' ／ ')
      };
    });
  }

  // アドバイザー1名を選出した際の「4軸バイアス別・実ログ連動アドバイス」生成！
  function generateAppraisalAdvice(advisor, candidates, sim) {
    if (!advisor || !advisor._h) return { summary: '', byId: {} };
    const h = advisor._h;
    const isNepo = !!advisor.isNepotismSon;
    const isMole = (advisor.moleLevel || 0) >= 1;
    const isFem = window.CIC.Personnel && window.CIC.Personnel.isFemaleOfficer ? window.CIC.Personnel.isFemaleOfficer(advisor) : false;
    const advStyle = window.CIC.Personnel && window.CIC.Personnel.getSpeechStyle ? window.CIC.Personnel.getSpeechStyle(advisor) : 'male_polite';
    const stageId = (sim && sim.state && sim.state.stage && sim.state.stage.id) || 1;
    const me = isNepo ? 'ボク' : (isFem ? '私' : '俺');

    // 4軸プロファイル判定（臆病ビビり＝低胆力は陽気なお調子者sweet_allにせず慎重・心配性査定へ寄せる）
    const strictMode = isNepo
      ? 'self_sweet'
      : ((h.optimism >= 72 && h.analysis <= 55 && (h.courage || 50) >= 45)
        ? 'sweet_all'
        : ((h.courage || 50) <= 40 && h.analysis <= 55
          ? 'strict_all'
          : ((h.ambition >= 74 || (h.tactics >= 78 && h.optimism >= 58)) ? 'self_sweet' : (h.optimism <= 45 ? 'strict_all' : 'balanced'))));
    // のんびり甘口キャラ（前田など）や荒くれ現場派（中佐昇進後の黒田など）が「ですぞ」老人参謀口調になるのを防ぐ
    const isStern = advStyle === 'male_stern' && strictMode !== 'sweet_all';
    const isOlderBoss = !isFem && !isStern && strictMode !== 'sweet_all' && (advisor.rank === '中佐' || advisor.rank === '大佐');
    const useEvidence = !isNepo && h.analysis >= 62;
    const isEliteBoast = !isNepo && !isMole && h.tactics >= 78 && h.optimism >= 58; // 「俺/私ならできた」型（桐生など）
    const advReflex = h.reflex !== undefined ? h.reflex : 50;
    // 「全員甘い(sweet_all)」はスピード重視の厳格ツッコミには入れない（口調・性格の一貫性維持）
    const isSpeedFirst = !isNepo && !isMole && strictMode !== 'sweet_all' && (advReflex >= 72 || isEliteBoast);
    const isAccuracyFirst = !isNepo && !isMole && strictMode !== 'sweet_all' && (h.analysis >= 68 || h.optimism <= 45);
    // 日本企業あるある：エビデンスは公平に見るが、波風を立てたくないので絶対にC/Dを付けず「基本B以上」で収める温和・事なかれ主義！
    const avoidNegative = useEvidence && !isMole && h.autonomy <= 40 && h.ambition <= 62 && h.analysis < 85;
    const focusMode = isNepo
      ? 'plus_only'
      : (h.optimism >= 68 ? 'plus_only' : ((h.optimism <= 42 || (h.tactics >= 78 && h.optimism >= 58)) ? 'minus_only' : 'both'));
    const panderMode = isNepo || isMole || h.ambition >= 68 || h.optimism >= 74;

    const gradeStrs = ['D', 'C', 'B', 'A', 'S'];
    const byId = {};
    const campRef = sim && sim.state ? sim.state.campaign : null;
    // OP-01（実戦演習）限定：高分析または低楽観のリアリスト（神崎・橘・清水・鈴木など）は「あくまで演習、次からが本番」と評価を1段引き締める！
    const isOp1Realist = stageId === 1 && !isNepo && !isMole && strictMode !== 'sweet_all' && (h.analysis >= 70 || h.optimism <= 42);

    candidates.forEach((c) => {
      const o = c.officer;
      const isSelf = o.id === advisor.id;
      const rel = !isSelf ? getRelation(campRef, advisor.id, o.id) : null;
      let recIdx = c.fairGrade;
      let comment = '';

      if (isSelf) {
        const isTopGradSelf = advisor.bio && advisor.bio.academy && advisor.bio.academy.includes('首席');
        if (isNepo) {
          recIdx = 4;
          comment = `もちろんボクは【S】一択っすよね司令官！？ お父様にもそう報告しときますから♪`;
        } else if (strictMode === 'self_sweet') {
          recIdx = Math.min(4, Math.max(3, c.fairGrade + 1));
          if (advisor.roleType === 'hq' && isEliteBoast) {
            comment = `私の指揮と戦術眼があってこその戦果です司令官。ここは迷わず【${gradeStrs[recIdx]}】を付けてしかるべきでしょう！`;
          } else if (advisor.roleType === 'field' && isStern) {
            if (c.isSupport) {
              comment = `後方支援と段取りを完璧に回したのは俺だぜ司令官！ ここは文句なしで【${gradeStrs[recIdx]}】を付けてもらおうか！`;
            } else if ((c.kills || 0) <= 0) {
              comment = `前線でしっかり踏ん張って戦線を支えたのは俺だぜ司令官！ ここは【${gradeStrs[recIdx]}】を付けてもらおうか！`;
            } else {
              comment = `正面の敵をぶち抜いたのは俺だぜ司令官！ ここは文句なしで【${gradeStrs[recIdx]}】を付けてもらおうか！`;
            }
          } else {
            comment = `${me}の先回りと働きがあってこその戦果ですよ司令官！ ここは【${gradeStrs[recIdx]}】で評価してもらわないと！`;
          }
        } else if (strictMode === 'sweet_all') {
          recIdx = 3;
          const placeLabel = advisor.roleType === 'hq' ? '司令室の雰囲気' : '部隊の士気';
          comment = `${me}ですか？ ${placeLabel}を盛り上げた功労で【A】もらえたら嬉しいっすね〜♪`;
        } else if (isTopGradSelf && !c.isField && o.hqAwakened && c.fairGrade >= 3) {
          // 本部転属で覚醒して大活躍した首席卒（鈴木翔太など）の自信ある自己評価（いきなりSは主張せずA止まりで謙虚さも残す）
          recIdx = 3;
          comment = `僕ですか？ ……前線ではご迷惑をおかけしましたが、本部の仕事なら誰にも負けません！ 今回は自信を持って【${gradeStrs[recIdx]}】を希望します！`;
        } else if (isTopGradSelf && stageId === 1 && (avoidNegative || h.courage <= 38)) {
          // OP-01（初陣の演習）限定：実戦経験なしの首席卒が「理論通り対応できた、本番でもいける！」とフラグを立てる！
          recIdx = Math.max(2, Math.min(3, c.fairGrade));
          comment = `僕ですか？ ${advisor.bio.academy}として、初めての実戦演習でも理論通り問題なく対応できました！ この調子なら次の本番でも十分いけますよ、【${gradeStrs[recIdx]}】でお願いします！`;
        } else if (isTopGradSelf && (avoidNegative || h.courage <= 38)) {
          // 鈴木翔太など首席卒は、他人がDをつけても自分にはプライドで【B】を主張する！
          recIdx = Math.max(2, Math.min(3, c.fairGrade));
          comment = `僕ですか？ ……想定外の事態が重なっただけで、${advisor.bio.academy}としての基礎はできていますから【${gradeStrs[recIdx]}】が妥当かと……。`;
        } else if (isStern) {
          recIdx = Math.max(2, Math.min(3, c.fairGrade));
          comment = `俺の査定か？ ……まあ【${gradeStrs[recIdx]}】もらえりゃ文句はねえよ。現場の戦果を見て判断してくれ。`;
        } else if (advStyle === 'male_casual') {
          recIdx = Math.max(2, Math.min(3, c.fairGrade));
          comment = `俺ですか？ まあ【${gradeStrs[recIdx]}】くらいもらえれば十分っすよ！`;
        } else if (c.fairGrade >= 4 && c.badCnt === 0) {
          if (isOp1Realist) {
            // OP-01演習では高分析・低楽観のリアリストは浮かれず【B】に抑える
            recIdx = 2;
            comment = `私自身の査定ですか？ ……今回はあくまで実戦演習ですので、これくらいできて当然です。次からが本番ですので【B】で結構です。`;
          } else {
            // 普段は控えめな橘・神崎・清水らも、抜きん出た大活躍（S相当＆ミスゼロ）の時はプロとして【A】を主張！
            recIdx = 3;
            comment = `私自身の査定ですか？ ……普段は控えめにしていますが、今作戦の成果（${c.summaryText}）を踏まえれば【A】をいただいても過分ではないと思います。`;
          }
        } else {
          recIdx = Math.min(2, c.fairGrade);
          comment = `私自身の査定ですか？ ……まだ改善の余地もありますので【${gradeStrs[recIdx]}】で結構です。`;
        }
      } else if (isNepo) {
        if (c.isHqFavorite) {
          recIdx = 4;
          comment = `おっ、上層部のお気に入りっすね！ 【S】にしとけば間違いないっすよ♪`;
        } else if ((o._h && o._h.courage >= 78 && o._h.autonomy >= 65) || c.badCnt > 0) {
          recIdx = 0;
          comment = `${o.name}ってなんかボクに当たりキツいんすよね〜、【D】にして干しません？`;
        } else {
          recIdx = 2;
          comment = `まあ普通じゃないっすか？ テキトーに【B】でいいっすよ〜。`;
        }
      } else if (isMole) {
        // 内通者アドバイザー：OP-01（演習）はエース潰しを潜伏させ、OP-02以降から上層部/新政権枠推し＆有能エース潰しを稼働！
        const authLabel = stageId >= 4 ? '上層部・新政権' : '上層部';
        if (c.isHqFavorite) {
          recIdx = 3;
          comment = `${o.name}は${authLabel}からの期待も厚い人材です。組織の調和のためにも【A】以上が望ましいかと。`;
        } else if (stageId >= 2 && c.fairGrade >= 3 && c.kills >= 2) {
          recIdx = Math.max(1, c.fairGrade - 2);
          const moleHash = (o.name ? o.name.charCodeAt(0) : 0) + (advisor.name ? advisor.name.charCodeAt(0) : 0) + c.kills;
          const moleAceLines = [
            `${o.name}は確かに撃破${c.kills}隊ですが、独断や過剰攻撃の懸念もあります……ここは【${gradeStrs[recIdx]}】に留めては？`,
            `${o.name}の戦果（撃破${c.kills}隊）は立派ですが、${authLabel}の方針を考えると目立たせすぎるのは得策ではないかと……【${gradeStrs[recIdx]}】が妥当でしょう。`,
            `${o.name}は撃破${c.kills}隊と勢いはありますが、現場の独走を過大評価すると規律が緩みます。ここは抑えて【${gradeStrs[recIdx]}】でいかがでしょう。`
          ];
          comment = moleAceLines[moleHash % moleAceLines.length];
        } else {
          recIdx = stageId <= 1 ? Math.min(3, Math.max(2, c.fairGrade)) : 2;
          comment = stageId <= 1 && recIdx >= 3
            ? `${o.name}は演習でも堅実な働きでしたね。無難に【${gradeStrs[recIdx]}】あたりが妥当ではないでしょうか。`
            : `波風を立てないよう、【B】あたりに収めておくのが無難ではないでしょうか。`;
        }
      } else if (c.isHqFavorite) {
        if (avoidNegative && c.fairGrade <= 1) {
          // 温和・基本B以上タイプでも、一定の胆力(>=55)があればご子息の暴走や派手なやらかし(問題2件+)だけはさすがにC/Dを付ける！
          if (h.courage >= 55 && (o.isNepotismSon || c.badCnt >= 2)) {
            recIdx = o.isNepotismSon ? 0 : 1;
            comment = o.isNepotismSon
              ? `普段は穏便に済ませたいのですが、${o.name}の度重なる暴走と命令無視だけはさすがに庇いきれません……苦渋の決断ですが【${gradeStrs[recIdx]}】にすべきです！`
              : `できればB以上で収めたいのですが、問題報告×${c.badCnt}はさすがに目立ちすぎます……ここは泣く泣く【${gradeStrs[recIdx]}】ですね。`;
          } else {
            recIdx = 2;
            comment = `${o.name}は上層部注目枠ですが、実績（${c.summaryText}）は少し厳しめですね……ただC以下にするのも角が立ちますので、無難に【B】で収めませんか？`;
          }
        } else if (panderMode) {
          recIdx = Math.max(3, c.fairGrade);
          comment = strictMode === 'sweet_all'
            ? `上層部のお気に入りには絶対【${gradeStrs[recIdx]}】つけときましょうよ！ 波風立てないのが一番ですって！`
            : (isOlderBoss
              ? `${o.name}は上層部の覚えがめでたい人物です。多少不手際があっても【${gradeStrs[recIdx]}】にしておくのが大人の判断ですぞ。`
              : (isStern
                ? `${o.name}は上層部の覚えがめでたい奴だ。多少目をつぶって【${gradeStrs[recIdx]}】にしとくのが大人の判断ってもんだ。`
                : `${o.name}は上層部の覚えがめでたい人物です。ここは角を立てず【${gradeStrs[recIdx]}】にしておくのが賢明ですよ。`));
        } else {
          recIdx = c.fairGrade;
          comment = c.fairGrade <= 1
            ? `${o.name}は上層部注目枠ですが、実績（${c.summaryText}）が伴いません。忖度せず【${gradeStrs[recIdx]}】とすべきです。`
            : (c.fairGrade >= 3
              ? `上層部注目枠ですが、実績自体も十分ですので純粋に【${gradeStrs[recIdx]}】が妥当です。`
              : `上層部注目枠ですが、実績は標準範囲ですので忖度せず【${gradeStrs[recIdx]}】が妥当です。`);
        }
      } else if (c.casualPhoneShield && !isNepo && !isMole && !c.isHqFavorite && strictMode !== 'sweet_all') {
        // 連絡・監査参謀の「ボケ倒し・適当電話応対」に対する性格別の評価割れ！
        const isFieldHothead = advisor.roleType === 'field' && (isStern || (h.courage >= 70 && h.autonomy >= 62));
        if (isFieldHothead) {
          recIdx = Math.min(3, Math.max(3, c.fairGrade));
          comment = c.badCnt > 0
            ? `ハハッ、${o.name}の奴、上層部のクソ電話をボケ倒して煙に巻いて司令官の盾になったんだろ？ むしろナイスガッツじゃねえか！【${gradeStrs[recIdx]}】だ！`
            : `おいおい${o.name}、あのクソ長い電話をノリだけで全部かわしたのかよ！ 司令官の時間を守った功績で文句なしの【${gradeStrs[recIdx]}】だぜ！`;
        } else if (avoidNegative) {
          recIdx = c.goodCnt > c.badCnt ? Math.min(3, Math.max(3, c.fairGrade)) : Math.max(2, Math.min(3, c.fairGrade));
          comment = c.badCnt > 0
            ? `${o.name}は少し上層部を怒らせてしまいましたが、司令官が電話に拘束されずに済んだのは大きな貢献です。ここは盾になった働きを汲んで【${gradeStrs[recIdx]}】で評価しましょう。`
            : `${o.name}の応対は少しヒヤヒヤしましたが、結果的に司令官の時間をしっかり守ってくれましたね。【${gradeStrs[recIdx]}】が妥当かと思います！`;
        } else if (c.badCnt > c.goodCnt) {
          recIdx = Math.min(1, c.fairGrade);
          comment = `司令官の盾になって時間を守った点は認めますが、上層部へふざけた対応をして評価を下げた（問題行動×${c.badCnt}）のは看過できません。規律のため【${gradeStrs[recIdx]}】で引き締めるべきです。`;
        } else {
          recIdx = 3;
          comment = `正直、${o.name}の電話応対は不真面目極まりないのですが……結果的に司令官を拘束させず成果を出しています。実利を評価して【A】止まりですね。`;
        }
      } else if (rel === 'distrust' && c.badCnt >= 0 && !o.isNepotismSon && !c.isHqFavorite && strictMode !== 'sweet_all') {
        // 過去の誤射巻き込み等で「不信」フラグが立っている相手には1段辛口＆根に持つコメント！
        recIdx = Math.max(0, Math.min(2, c.fairGrade - 1));
        comment = isStern
          ? `前に${o.name}の無茶苦茶な要請で危ない目に遭った件、まだ忘れてねえからな……ここは厳しく【${gradeStrs[recIdx]}】だ！`
          : `以前${o.name}の要請で誤射に巻き込まれた件、まだ少し不安が残っています……慎重に見て【${gradeStrs[recIdx]}】が妥当かと。`;
      } else if (rel === 'jealous' && !o.isNepotismSon && !c.isHqFavorite && strictMode !== 'sweet_all' && c.fairGrade <= 3) {
        // 特別昇進で「嫉妬」フラグが立っている相手には1段厳しく評価！
        recIdx = Math.max(1, c.fairGrade - 1);
        comment = isStern
          ? `正直、${o.name}ばかり特別昇進で優遇されるのは納得いかねえな……実績（${c.summaryText}）を見ても【${gradeStrs[recIdx]}】止まりだろ。`
          : `${o.name}は前回昇進したばかりですが、周囲とのバランスを考えると少し厳しめに【${gradeStrs[recIdx]}】で良いのでは？`;
      } else if (rel === 'respect' && c.badCnt === 0 && !c.isHqFavorite && !o.hqAwakened) {
        // 「敬意」フラグが立っている信頼相手には1段後押し！
        recIdx = Math.min(4, Math.max(3, c.fairGrade));
        comment = isStern
          ? `${o.name}の働きは見事だったな、あいつなら背中を預けられる！【${gradeStrs[recIdx]}】で文句なしだ！`
          : `${o.name}の的確な仕事ぶりには一目置いています。ここは自信を持って【${gradeStrs[recIdx]}】を推します！`;
      } else if (!c.isField && o.hqAwakened && c.badCnt === 0 && c.goodCnt >= 1) {
        // 前線苦戦→本部転属で覚醒した部下（鈴木翔太など）への性格別リアル評価（全員Sにせず性格ごとにS/A/Bへ分散！）
        if (strictMode === 'sweet_all') {
          recIdx = Math.min(4, Math.max(3, c.fairGrade));
          comment = `おっ、${o.name}も本部で生き生きしてるじゃないですか！ ようやく本領発揮ってことで【${gradeStrs[recIdx]}】にしときましょうよ〜！`;
        } else if (isEliteBoast) {
          recIdx = c.goodCnt >= 2 ? 3 : 2;
          comment = recIdx >= 3
            ? `ふむ、${o.name}も本部（${o.slotLabel}）に回してようやくまともに働くようになったな。ただ前線での失態を帳消しにするにはまだ早い、これからに期待して【A】止まりだ。`
            : `ふむ、${o.name}も本部に回してようやくまともに働くようになったな。まずは標準の【B】からだ、浮かれるなよ。`;
        } else if (advisor.roleType === 'hq' && h.analysis >= 80) {
          recIdx = c.goodCnt >= 2 ? 4 : 3;
          comment = `${o.name}は前線では苦戦していましたが、本部（${o.slotLabel}）へ配置転換してから見違える活躍（好判断×${c.goodCnt}）ですね！ 適材適所の好例として【${gradeStrs[recIdx]}】を推します！`;
        } else if (useEvidence && strictMode === 'strict_all') {
          recIdx = 3;
          comment = `${o.name}は前線では不向きでしたが、本部（${o.slotLabel}）で機能し始めましたね（好判断×${c.goodCnt}）。まだ実績の積み上げが必要ですが、今後への期待も込めて【A】が妥当です。`;
        } else if (useEvidence && isSpeedFirst) {
          recIdx = 3;
          comment = `${o.name}、本部でようやく結果が出始めたな（好判断×${c.goodCnt}）。これからに期待だが、機能し始めた実績を買って【A】でいいんじゃないか。`;
        } else if (useEvidence) {
          recIdx = 3;
          comment = `前線では大変そうでしたが、本部へ移ってからしっかり機能し始めましたね（好判断×${c.goodCnt}）。これからに期待を込めて【A】で評価しましょう！`;
        } else if (isStern) {
          recIdx = 2;
          comment = `へっ、${o.name}は前線じゃまるで使い物にならなかったが、本部の椅子ならようやくまともに働くようになったじゃねえか。これからに期待して【B】だな！`;
        } else {
          recIdx = 3;
          comment = `${o.name}、本部へ移ってから急に良くなりましたね！ これからに期待して【A】でどうでしょう！`;
        }
      } else if ((c.badCnt >= 2 || (c.badCnt >= 1 && c.blunderCount >= 2)) && !o.isNepotismSon && !c.isHqFavorite) {
        // 鈴木のパニック誤報連発・前田の握りつぶし連発など、問題連発部下への「向いてない／ポスト不適合／更迭しろ」進言！
        const bCnt = Math.max(c.blunderCount, c.badCnt);
        const oh = o._h || {};
        const isFieldSmartPanic = c.isField && (oh.analysis || 50) >= 60 && (oh.courage || 50) <= 38;
        if (strictMode === 'sweet_all') {
          recIdx = 2;
          comment = `いや〜${o.name}も今のポストがちょっと合ってないだけっすよ！ ドンマイってことで【B】にして、気分転換に配置換えしてみます？`;
        } else if (isEliteBoast || (isStern && !avoidNegative)) {
          recIdx = bCnt >= 3 ? 0 : 1;
          comment = `${o.name}の失態もこれで通算${bCnt}回目だ！ 向いていないどころの話ではない、即刻更迭して控えに干すべきだ司令官！【${gradeStrs[recIdx]}】一択！`;
        } else if (avoidNegative) {
          recIdx = (h.courage >= 55 && bCnt >= 2) ? 1 : 2;
          comment = `言いにくいのですが……${o.name}は問題が続いています（通算${bCnt}回）。正直今のポストには合っていません、本人のためにも配置転換をご検討ください……査定は【${gradeStrs[recIdx]}】で。`;
        } else if (useEvidence) {
          recIdx = bCnt >= 3 ? 0 : 1;
          comment = isFieldSmartPanic
            ? `${o.name}の問題連発（通算${bCnt}回）は実戦適性の問題です。正直、前線指揮官には向いていません……机上の分析力はありますので本部への配置転換と【${gradeStrs[recIdx]}】を推奨します。`
            : `${o.name}は通算${bCnt}回目の重大な不手際です。正直このポスト（${o.slotLabel}）には合っていません、配置転換か更迭を検討すべきです。査定は【${gradeStrs[recIdx]}】です。`;
        } else {
          recIdx = 1;
          comment = `${o.name}、これで${bCnt}回目ですよね……正直このポストには向いてないんじゃないですか？ ここは【C】にして交代させた方が良さそうです。`;
        }
      } else if (c.isDeliberateAccurate && (isSpeedFirst || isAccuracyFirst)) {
        // 価値観分岐①：「遅いけど正しい（神崎のような熟考型）」→ 実績ベースからスピード重視は-1、正確さ重視は維持/+1！
        if (isSpeedFirst && (!isAccuracyFirst || isEliteBoast)) {
          recIdx = Math.max(1, c.fairGrade - 1);
          comment = (isStern && advisor.roleType === 'field')
            ? `${o.name}の分析は当たってるんだろうが、とにかく遅すぎる！ 現場は待ってくれねえんだ、1段下げて【${gradeStrs[recIdx]}】だな！`
            : (isStern
              ? `${o.name}の分析は正確だが結論が出るのが遅すぎる！ 戦場はスピードが命だ、1段下げて【${gradeStrs[recIdx]}】が妥当だろう。`
              : `${o.name}の分析は正確なんですけど、結論が出るのが少し遅いですよね……スピード面で1段下げて【${gradeStrs[recIdx]}】では？`);
        } else {
          recIdx = Math.min(4, Math.max(3, c.fairGrade));
          comment = `${o.name}は初動こそ慎重ですが、雑な誤報を出すより遥かに優秀です。正確さを評価して【${gradeStrs[recIdx]}】を推します！`;
        }
      } else if (c.quickMessy > 0 && (isSpeedFirst || isAccuracyFirst)) {
        // 価値観分岐②：「命令に即応したけど隊列が崩れた」→ 実績ベースから熱血・即断派は+1、規律・慎重分析派は-1！
        const usedKills = useEvidence ? c.kills : c.claimedKills;
        if (isSpeedFirst && !isEliteBoast) {
          recIdx = Math.min(4, c.fairGrade + 1);
          comment = isStern
            ? (usedKills >= 2
              ? `${o.name}、隊列が少し乱れたって撃破${usedKills}隊＋即応スピードは最高だろ！ 【${gradeStrs[recIdx]}】で決まりだ！`
              : `${o.name}、隊列が少し乱れたってすぐ飛び出した即応スピードと気概が最高だろ！ 【${gradeStrs[recIdx]}】で決まりだ！`)
            : (usedKills >= 2
              ? `${o.name}、隊列が少し乱れたって撃破${usedKills}隊＋即応スピードは最高じゃないですか！【${gradeStrs[recIdx]}】で評価しましょう！`
              : `${o.name}、隊列が少し乱れたってすぐ飛び出した即応スピードと気概が素晴らしいじゃないですか！【${gradeStrs[recIdx]}】で評価しましょう！`);
        } else if (avoidNegative) {
          recIdx = Math.max(2, c.fairGrade - 1);
          comment = usedKills >= 2
            ? `${o.name}は撃破${usedKills}隊と立派ですが隊列乱れ×${c.quickMessy}が少し気になりますね……1段抑えて【${gradeStrs[recIdx]}】にしましょう。`
            : `${o.name}は即応してくれたものの隊列乱れ×${c.quickMessy}が気になりますね……ただ熱意を汲んで【${gradeStrs[recIdx]}】に留めましょう。`;
        } else {
          recIdx = Math.max(1, c.fairGrade - 1);
          comment = isStern
            ? (usedKills >= 2
              ? `${o.name}は撃破${usedKills}隊と戦果は立派だが、隊列を乱して飛び出す（×${c.quickMessy}）のは危なっかしいな。1段下げて【${gradeStrs[recIdx]}】だ！`
              : `${o.name}は反応こそ速いが、戦果が伴わず隊列も乱してる（×${c.quickMessy}）じゃねえか。規律面で【${gradeStrs[recIdx]}】だ！`)
            : (usedKills >= 2
              ? `${o.name}は撃破${usedKills}隊の戦果は立派ですが、隊列を乱して飛び出す（×${c.quickMessy}）のは危険です。1段下げて【${gradeStrs[recIdx]}】ですね。`
              : `${o.name}は命令への反応は速いですが、戦果が伴わず隊列も乱しています（×${c.quickMessy}）。規律面で【${gradeStrs[recIdx]}】ですね。`);
        }
      } else if (c.delayOrders > 0 && c.badCnt === 0 && (isSpeedFirst || isAccuracyFirst)) {
        // 価値観分岐③：「即応せず準備が遅れた」→ 実績ベースから即断派は-1、慎重分析派は維持（擁護）！
        const usedKills = useEvidence ? c.kills : c.claimedKills;
        if (isSpeedFirst) {
          recIdx = Math.max(1, c.fairGrade - 1);
          comment = usedKills >= 2
            ? (isStern
              ? `${o.name}は撃破${usedKills}隊と戦果はあるが、移動準備でモタつきすぎだ（×${c.delayOrders}）！ 1段下げて【${gradeStrs[recIdx]}】だな。`
              : `${o.name}は撃破${usedKills}隊と活躍しましたが、移動準備で少しモタついていましたね（×${c.delayOrders}）。1段下げて【${gradeStrs[recIdx]}】でどうでしょう。`)
            : (isStern
              ? `${o.name}は移動命令から発進までモタつきすぎだ（準備遅延×${c.delayOrders}）！ 戦場で考え込んでいる余裕はない、【${gradeStrs[recIdx]}】で喝を入れろ！`
              : `${o.name}は移動命令から発進まで少しモタついていました（準備遅延×${c.delayOrders}）。初動の遅れを考慮して【${gradeStrs[recIdx]}】が妥当かと。`);
        } else {
          recIdx = Math.max(2, c.fairGrade);
          comment = `${o.name}は初動こそ遅れましたが（×${c.delayOrders}）、地形と射線を精査する慎重さ自体は悪くありません。【${gradeStrs[recIdx]}】で評価しましょう。`;
        }
      } else if (useEvidence && c.claimedKills > c.kills) {
        // エビデンス重視派は「口頭申告の水増し」を裏ログ照合で見抜いて実撃破数ベースで冷静に評価！
        recIdx = avoidNegative ? Math.max(2, c.fairGrade) : Math.max(1, c.fairGrade - (focusMode === 'minus_only' ? 1 : 0));
        comment = recIdx >= 4
          ? `本人は撃破${c.claimedKills}隊とやや大げさに申告していますが、裏ログ照合でも実撃破${c.kills}隊とトップ級の戦果です。実数ベースでも【${gradeStrs[recIdx]}】が妥当でしょう。`
          : `本人は撃破${c.claimedKills}隊と口頭申告していますが、裏ログ照合では実撃破${c.kills}隊（水増しあり）です。実数ベースで【${gradeStrs[recIdx]}】が妥当です。`;
      } else if (!useEvidence && c.claimedKills > c.kills && c.claimedKills >= 2) {
        // 低分析・ノリ重視派は「口頭申告」を裏取りせずそのまま鵜呑みにして高評価！
        recIdx = Math.min(4, Math.max(3, c.fairGrade + 1));
        comment = isStern
          ? `口頭報告じゃ撃破${c.claimedKills}隊もやったんだろ？ 景気がいいじゃねえか、【${gradeStrs[recIdx]}】で決まりだ！`
          : `口頭報告で撃破${c.claimedKills}隊も叩き出したんでしょ！？ すごい戦果じゃないですか、【${gradeStrs[recIdx]}】にしましょうよ！`;
      } else if (avoidNegative) {
        // エビデンス公平×ネガティブ回避（基本B以上主義。ただし胆力>=55なら派手なやらかし2件以上だけはさすがにC！）
        if (c.badCnt >= 2 && h.courage >= 55) {
          recIdx = 1;
          comment = `普段はB以上で収めたいのですが、問題報告×${c.badCnt}はさすがに現場の示しがつきません……やむを得ず【C】とすべきです。`;
        } else if (c.badCnt > 0) {
          recIdx = 2;
          comment = `ログ上、問題行動×${c.badCnt}を確認しましたが……次回の奮起に期待して、ここは【B】に留めておきましょう。C以下はさすがに士気に関わりますので……。`;
        } else if (c.fairGrade <= 1) {
          recIdx = 2;
          comment = `今回は厳しい戦果（${c.summaryText}）でしたが、現場の努力を汲んで【B】で収めておきましょう。`;
        } else if (c.fairGrade >= 3) {
          recIdx = c.fairGrade;
          comment = `${c.summaryText}。ログの裏付けも明確ですので、ここは公平に【${gradeStrs[recIdx]}】で評価すべきです！`;
        } else {
          recIdx = 2;
          comment = `堅実な働き（${c.summaryText}）でした。標準の【B】が穏当かと思います。`;
        }
      } else if (strictMode === 'sweet_all') {
        recIdx = Math.min(4, Math.max(3, c.fairGrade + 1));
        comment = c.badCnt > 0
          ? `いや〜${o.name}も一生懸命やってましたし！ みんな頑張ったんだから【${gradeStrs[recIdx]}】でいいじゃないですか〜！`
          : `${o.name}、頑張ってましたよね！ 士気も上がりますし【${gradeStrs[recIdx]}】にしときましょうよ〜！`;
      } else if (useEvidence) {
        // 高分析・エビデンス重視：分析72+なら撃破数だけでなく「索敵・前線維持・機動増援・好判断」まで裏ログを掘って正当評価！
        const hasHiddenContribution = c.isField && c.kills === 0 && c.badCnt === 0 && c.alive
          && ((c.classId === 'recon' && (c.reconSpots >= 2 || c.goodCnt > 0 || c.frontlineSec >= 100))
            || c.frontlineSec >= 140 || c.moves >= 3 || c.goodCnt > 0);
        if (h.analysis >= 72 && hasHiddenContribution) {
          recIdx = Math.max(2, c.fairGrade);
          if (c.classId === 'recon') {
            comment = `撃破数こそ0ですが、索敵捕捉×${c.reconSpots}・前線維持${c.frontlineSec}秒${c.goodCnt ? `・好判断×${c.goodCnt}` : ''}で偵察の役割を十分に果たしています。表面の数字に惑わされず【${gradeStrs[recIdx]}】が妥当です。`;
          } else {
            comment = `撃破数は伸びませんでしたが、前線維持${c.frontlineSec}秒${c.moves >= 3 ? `・増援移動×${c.moves}` : ''}${c.goodCnt ? `・好判断×${c.goodCnt}` : ''}と防衛線の支えになっています。プロセスを評価して【${gradeStrs[recIdx]}】ですね。`;
          }
        } else if (focusMode === 'minus_only' && (c.badCnt > 0 || !c.alive || (c.isField && !c.isSupport && c.kills === 0))) {
          recIdx = Math.max(0, c.fairGrade - 1);
          comment = c.badCnt > 0
            ? `ログ上、問題報告が${c.badCnt}件確認されています。ここは厳しく【${gradeStrs[recIdx]}】で引き締めるべきです。`
            : (isEliteBoast
              ? `${o.name}は戦果（${c.summaryText}）が物足りません。${me}ならもっとやれますよ、【${gradeStrs[recIdx]}】で喝を入れましょう。`
              : `${o.name}は戦果（${c.summaryText}）が数値として物足りません。客観的に見て【${gradeStrs[recIdx]}】が妥当でしょう。`);
        } else if (focusMode === 'plus_only' && (c.kills >= 2 || c.goodCnt > 0)) {
          recIdx = Math.min(4, c.fairGrade + 1);
          const featTxt = (c.kills >= 2 && c.goodCnt > 0)
            ? `撃破${c.kills}隊・好判断${c.goodCnt}件と派手な活躍です！`
            : (c.kills >= 2
              ? `撃破${c.kills}隊と派手な戦果です！`
              : `好判断×${c.goodCnt}と的確な働きでした！`);
          comment = isStern
            ? `${featTxt} こういう結果を出した奴に【${gradeStrs[recIdx]}】を出すべきだ！`
            : `${featTxt} こういう結果を出した人に【${gradeStrs[recIdx]}】を出しましょう！`;
        } else if (c.badCnt > 0) {
          recIdx = Math.min(1, c.fairGrade);
          comment = `ログで問題行動×${c.badCnt}を確認。実績と照らし合わせても【${gradeStrs[recIdx]}】が妥当です。`;
        } else if (c.fairGrade >= 3) {
          recIdx = c.fairGrade;
          comment = `${c.summaryText}。ログの裏付けも十分ですので【${gradeStrs[recIdx]}】が適正です。`;
        } else {
          recIdx = c.fairGrade;
          comment = `実績は標準範囲（${c.summaryText}）。ここは過不足なく【${gradeStrs[recIdx]}】で良いでしょう。`;
        }
      } else {
        // 低分析・ノリ/印象重視
        if (focusMode === 'plus_only') {
          recIdx = Math.min(4, Math.max(2, c.fairGrade + (c.kills >= 1 ? 1 : 0)));
          comment = isStern
            ? `${o.name}、なかなか勢いがあったな！【${gradeStrs[recIdx]}】くらい上げてやっていいだろ！`
            : `${o.name}、なんとなく勢いがあって良かったですよね！ 【${gradeStrs[recIdx]}】くらい上げていい気がします！`;
        } else if (focusMode === 'minus_only') {
          recIdx = Math.max(0, c.fairGrade - 1);
          if (isStern) {
            comment = recIdx >= 3
              ? `${o.name}は上出来だが、まだ上を狙えるはずだ。甘やかさず【${gradeStrs[recIdx]}】に留めておけ！`
              : `${o.name}はイマイチ迫力に欠けたな……【${gradeStrs[recIdx]}】あたりで喝を入れとくべきだ！`;
          } else {
            comment = recIdx >= 3
              ? `${o.name}は悪くありませんでしたが、少し慎重に見て【${gradeStrs[recIdx]}】くらいが妥当では？`
              : `うーん、${o.name}はちょっと危なっかしい印象でした……念のため【${gradeStrs[recIdx]}】に下げておいた方が安全では？`;
          }
        } else {
          recIdx = Math.max(1, Math.min(3, c.fairGrade));
          comment = isStern
            ? `細かい数字は知らんが、俺の印象じゃ【${gradeStrs[recIdx]}】ってとこだな。`
            : `細かい記録は追えてませんが、印象としては【${gradeStrs[recIdx]}】くらいじゃないですかね。`;
        }
      }

      // OP-01（演習）バイアス：高分析・低楽観リアリストは他人のS/A評価も「あくまで演習、次からが本番」と1段抑えて引き締める（白石の控えめ査定も自然に紛れる！）
      if (!isSelf && isOp1Realist && !c.isHqFavorite && recIdx >= 3) {
        recIdx = Math.max(2, recIdx - 1);
        comment = recIdx >= 3
          ? `${o.name}は好調（${c.summaryText}）でしたが、今回は誤報も偽無線もない実戦演習です。次からが本番ですので浮かれぬよう【${gradeStrs[recIdx]}】に留めるべきでしょう。`
          : `${o.name}の働き（${c.summaryText}）は順調ですが、あくまで演習の範疇です。次戦の本番へ向けて気を引き締める意味でも【B】で十分かと思います。`;
      }

      byId[o.id] = { recGrade: gradeStrs[recIdx], comment: comment };
    });

    let summary = '';
    if (isNepo) summary = `「へへっ、ボクに相談するとか司令官も分かってますね〜！ ボクとお気に入りをSにして、あとはテキトーでいいっすよ♪」`;
    else if (isMole) summary = stageId >= 4
      ? `「新政権や上層部との調和を第一に考え、突出した評価を避けた穏当な査定案をまとめました。」`
      : `「上層部との調和を第一に考え、突出した評価を避けた穏当な査定案をまとめました。」`;
    else if (isOp1Realist) summary = `「今回はあくまで誤報・偽無線なしの実戦演習です。結果に浮かれず、次戦の本番を見据えて少し引き締めた査定案にまとめました。」`;
    else if (avoidNegative) summary = h.courage >= 55
      ? `「今作戦のログを精査して査定案をまとめました。基本は士気に配慮して【B】以上で収めたいのですが、度重なる不手際や暴走だけは心を鬼にして厳しく評価しています。」`
      : `「今作戦のログを精査し、公平に査定案をまとめました。ただ誰かをC以下に落とすのは士気に関わりますので、基本は全員【B】以上で収めています。（※上層部の相対評価にご注意ください）」`;
    else if (strictMode === 'sweet_all') summary = `「みんな命懸けで頑張ったんですから、甘めに高評価を配ってあげましょうよ〜！（※上層部の相対評価に注意）」`;
    else if (strictMode === 'self_sweet' && focusMode === 'minus_only') summary = `「メリハリが命です司令官。実績の乏しい現場には厳しく、上層部と要の幹部には相応の高評価を付けましょう。」`;
    else if (useEvidence && !panderMode) summary = `「今作戦の通信・戦果ログに基づき、忖度なしで客観的な査定案を算出しました。相対評価の収支にもご留意ください。」`;
    else summary = `「今作戦の印象と戦果を踏まえて査定案を出してみました。参考程度にどうぞ司令官。」`;

    return { summary: summary, byId: byId };
  }

  function applyAppraisalResults(camp, sim, gradesMap, candidates) {
    const gradeVal = { D: 0, C: 1, B: 2, A: 3, S: 4 };
    const gradePts = { S: 2, A: 1, B: 0, C: -1, D: -2 };
    const total = candidates.length || 1;
    let plusPts = 0;
    let minusPts = 0;
    let sweetBadCount = 0;
    let strictBadCount = 0;
    let favPandered = false;
    let favSnubbed = false;
    let favUndeservedPander = false;
    let favDeservedSnub = false;

    const allActive = candidates.map(c => c.officer);

    candidates.forEach((c) => {
      const gStr = gradesMap[c.officer.id] || 'B';
      const g = gradeVal[gStr] !== undefined ? gradeVal[gStr] : 2;
      const pt = gradePts[gStr] || 0;
      if (pt > 0) plusPts += pt;
      if (pt < 0) minusPts += Math.abs(pt);
      const diff = g - c.fairGrade;
      const amb = (c.officer._h && c.officer._h.ambition) || 50;

      // 本人の信頼度変動（妥当ならUP、過小評価は大きくDOWN）
      if (diff >= 0 && diff <= 1) {
        c.officer.trust = Math.min(100, c.officer.trust + (g >= 3 ? 10 : 5));
      } else if (diff >= 2) {
        c.officer.trust = Math.min(100, c.officer.trust + 8); // 甘やかされて本人は喜ぶ
        if (c.badCnt > 0) sweetBadCount++;
      } else if (diff === -1) {
        c.officer.trust = Math.max(0, c.officer.trust - (amb >= 72 ? 6 : 2));
      } else if (diff <= -2) {
        c.officer.trust = Math.max(0, c.officer.trust - (amb >= 72 ? 18 : 11));
      }

      if (c.badCnt > 0 && g <= 1) strictBadCount++;
      // 前線で低評価（C/D）や問題報告を受けた履歴を記録（後の本部転属・覚醒イベント＆能力補正トリガー！）
      if (c.isField && (g <= 1 || c.badCnt >= 1 || c.blunderCount >= 1)) {
        c.officer.hadFieldStruggle = true;
      }

      // 上層部のお気に入り（忖度チェック）
      if (c.isHqFavorite) {
        if (g >= 3) {
          favPandered = true;
          if (c.fairGrade <= 1) favUndeservedPander = true;
        } else if (g <= 2) {
          favSnubbed = true;
          if (c.fairGrade <= 1) favDeservedSnub = true;
        }
      }
    });

    const notes = [];
    let budgetDelta = 0;
    let favorDelta = 0;
    const netBalance = plusPts - minusPts;

    // 1) 相対評価（メリハリ収支：S=+2/A=+1 vs C=-1/D=-2）チェック！
    if (netBalance >= 2) {
      favorDelta -= 12;
      budgetDelta -= 60;
      notes.push(`⚠️ 上層部「プラス評価(+${plusPts})ばかりでマイナス評価(-${minusPts})が足りず甘すぎる！ 誰かを上げるなら誰かを下げろ！」（上層部評価-12 / -60 Cr）`);
    } else if (netBalance === 0 && plusPts >= 1) {
      favorDelta += 8;
      budgetDelta += 70;
      notes.push(`🎖️ 上層部「収支±0の完璧な相対評価（+${plusPts} / -${minusPts}）だ！ 厳正な人事管理を高く評価する」（上層部評価+8 / 管理手当+70 Cr）`);
    } else if (Math.abs(netBalance) === 1 && plusPts >= 1) {
      favorDelta += 2;
      notes.push(`👌 上層部「査定バランス（+${plusPts} / -${minusPts}）は概ね適正範囲だ。問題なし」（上層部評価+2）`);
    } else if (netBalance <= -3) {
      allActive.forEach(o => { o.trust = Math.max(0, o.trust - 4); });
      notes.push(`😰 厳しすぎるマイナス偏重査定（+${plusPts} / -${minusPts}）に、組織全体の士気が萎縮しています…`);
    }

    // 2) 上層部のお気に入り忖度チェック
    if (favPandered) {
      favorDelta += 10;
      budgetDelta += 60;
      if (favUndeservedPander) {
        allActive.forEach(o => { if (!candidates.find(c => c.officer.id === o.id && c.isHqFavorite)) o.trust = Math.max(0, o.trust - 5); });
        notes.push(`👑 上層部「お気に入りへの高評価、さすが分かっているな司令官！」（上層部評価+10 / +60 Cr）※ただし周囲はコネ忖度に白け気味（士気低下）`);
      } else {
        notes.push(`👑 上層部「注目将校への正当な高評価、喜ばしい」（上層部評価+10 / +60 Cr）`);
      }
    } else if (favSnubbed) {
      favorDelta -= 15;
      budgetDelta -= 50;
      if (favDeservedSnub) {
        allActive.forEach(o => { if (!candidates.find(c => c.officer.id === o.id && c.isHqFavorite)) o.trust = Math.min(100, o.trust + 4); });
        notes.push(`💢 上層部「注目将校を低く査定するとは忖度のできない司令官だ！」（上層部評価-15 / -50 Cr）※一方、現場は「筋を通す司令官」と信頼UP！`);
      } else {
        notes.push(`💢 上層部「こちらの注目将校を評価しないとは、空気の読めない司令官だ」（上層部評価-15 / -50 Cr）`);
      }
    }

    // 3) 問題行動への厳正対処／えこひいきの周囲波及
    if (strictBadCount > 0) {
      allActive.forEach(o => { if (!candidates.find(c => c.officer.id === o.id && c.badCnt > 0)) o.trust = Math.min(100, o.trust + 3); });
      notes.push(`⚖️ 問題行動への厳格な査定に、真面目な部下たちの納得感が上昇！`);
    }
    if (sweetBadCount > 0) {
      allActive.forEach(o => { if (!candidates.find(c => c.officer.id === o.id && c.badCnt > 0)) o.trust = Math.max(0, o.trust - 4); });
      notes.push(`😒 失策した部下への甘い査定に、周囲から不満の声がくすぶっています…`);
    }

    camp.hqFavor = Math.max(20, Math.min(100, (camp.hqFavor !== undefined ? camp.hqFavor : 75) + favorDelta));
    camp.budget = Math.max(0, camp.budget + budgetDelta);
    // キャンペーン通算の人事査定マネジメント実績を累計記録（最終スコア・三国志風ステータス算出用）
    camp.appraisalStats = camp.appraisalStats || {
      totalAppraisals: 0,
      perfectBalance: 0,
      favPandered: 0,
      favUndeservedPander: 0,
      favDeservedSnub: 0,
      strictBadCount: 0
    };
    camp.appraisalStats.totalAppraisals++;
    if (netBalance === 0 && plusPts >= 1) camp.appraisalStats.perfectBalance++;
    if (favPandered) camp.appraisalStats.favPandered++;
    if (favUndeservedPander) camp.appraisalStats.favUndeservedPander++;
    if (favDeservedSnub) camp.appraisalStats.favDeservedSnub++;
    camp.appraisalStats.strictBadCount += strictBadCount;
    camp.lastAppraisalBanner = notes.length > 0 ? `📋 【人事査定 結果フィードバック】\n${notes.join('\n')}` : '📋 【人事査定 完了】標準的な査定として受理されました。';
    // 人事査定結果＆上層部フィードバックを次作戦冒頭ログ用に記録！
    const gBuckets = { S: [], A: [], B: [], C: [], D: [] };
    const gNames = ['D', 'C', 'B', 'A', 'S'];
    candidates.forEach(c => {
      const rawG = gradesMap[c.officer.id];
      const gKey = typeof rawG === 'number' ? (gNames[rawG] || 'B') : (gBuckets[rawG] ? rawG : 'B');
      gBuckets[gKey].push(c.officer.name);
    });
    const gradeSummary = ['S', 'A', 'B', 'C', 'D']
      .filter(k => gBuckets[k].length > 0)
      .map(k => `${k}:[${gBuckets[k].join(', ')}]`)
      .join(' / ');
    addIntermissionLog(camp, `📋 【人事査定確定】${gradeSummary}`);
    if (notes.length > 0) {
      notes.forEach(n => addIntermissionLog(camp, `🏛️ 【査定フィードバック】${n}`));
    }
    addIntermissionLog(camp, `📊 【査定後ステータス】上層部評価：${camp.hqFavor}% ／ 残予算：${camp.budget} Cr`);
    camp.lastAppraisalMeta = {
      tooSweet: netBalance >= 2,
      favUndeservedPander: favUndeservedPander,
      favDeservedSnub: favDeservedSnub,
      strictBadCount: strictBadCount,
      sweetBadCount: sweetBadCount
    };
  }

  // ==================== 組織エンゲージメントサーベイ（匿名集計） ====================
  function computeEngagementSurvey(camp) {
    const active = camp.roster.fieldOfficers.concat(camp.roster.hqOfficers);
    const isFem = (o) => window.CIC.Personnel && window.CIC.Personnel.isFemaleOfficer ? window.CIC.Personnel.isFemaleOfficer(o) : false;
    const isFieldGrade = (o) => o.rank === '少佐' || o.rank === '中佐' || o.rank === '大佐';

    const avgRow = (label, list, careHint) => {
      const avg = list.length > 0 ? Math.round(list.reduce((a, o) => a + (o.trust || 60), 0) / list.length) : 0;
      const color = avg >= 75 ? '#4ade80' : (avg >= 60 ? '#38bdf8' : (avg >= 48 ? '#facc15' : '#ef4444'));
      const status = avg >= 75 ? '🔥 高満足' : (avg >= 60 ? '🙂 良好' : (avg >= 48 ? '😐 不満兆候' : '💢 要ケア!'));
      return { label: label, count: list.length, avg: avg, color: color, status: status, careHint: careHint };
    };

    const groups = [
      {
        title: '役職別（前線 vs 後方）',
        rows: [
          avgRow('前線部隊（現場）', camp.roster.fieldOfficers, 'roof'),
          avgRow('本部スタッフ（後方）', camp.roster.hqOfficers, 'coffee')
        ]
      },
      {
        title: '階級別（佐官 vs 尉官）',
        rows: [
          avgRow('佐官（少佐〜大佐）', active.filter(isFieldGrade), 'senior'),
          avgRow('尉官（中尉・大尉）', active.filter(o => !isFieldGrade(o)), 'junior')
        ]
      },
      {
        title: '年齢層別',
        rows: [
          avgRow('20代（若手）', active.filter(o => (o.age || 32) < 30), 'junior'),
          avgRow('30代（中堅）', active.filter(o => (o.age || 32) >= 30 && (o.age || 32) < 40), 'meal'),
          avgRow('40代以上（ベテラン）', active.filter(o => (o.age || 32) >= 40), 'senior')
        ].filter(r => r.count > 0)
      },
      {
        title: '性別別',
        rows: [
          avgRow('男性将校', active.filter(o => !isFem(o)), 'meal'),
          avgRow('女性将校', active.filter(isFem), 'women')
        ].filter(r => r.count > 0)
      }
    ];

    // 匿名フリーコメント（低いセグメントや直前査定の空気を反映！）
    const voices = [];
    const meta = camp.lastAppraisalMeta || {};
    const fieldAvg = groups[0].rows[0].avg;
    const hqAvg = groups[0].rows[1].avg;
    const seniorAvg = groups[1].rows[0].avg;
    const juniorAvg = groups[1].rows[1].avg;
    const womenRow = groups[3].rows.find(r => r.label === '女性将校');

    if (meta.favUndeservedPander) {
      voices.push({ tone: 'danger', text: '【前線・匿名】命を張って戦っている部隊より、上層部のお気に入りばかり優遇されるなら士気が下がります。' });
    }
    if (meta.favDeservedSnub) {
      voices.push({ tone: 'good', text: '【現場・匿名】上層部の顔色を窺わず実力で査定してくれた司令官には頭が下がります。ついていきます！' });
    }
    if (fieldAvg < 62) {
      voices.push({ tone: 'danger', text: '【前線部隊・匿名】兵舎の雨漏りも酷いし危険手当も安い。少しは前線の待遇改善に予算を回してほしいです。' });
    }
    if (hqAvg < 62) {
      voices.push({ tone: 'danger', text: '【本部スタッフ・匿名】CICの通信監視は神経をすり減らします。せめて執務環境とコーヒーくらい改善してください。' });
    }
    if (juniorAvg < 64) {
      voices.push({ tone: 'warn', text: '【尉官・若手・匿名】現場で一番働いているのは若手なのに、昇進も手当も年功序列気味じゃないですか？' });
    }
    if (seniorAvg < 64) {
      voices.push({ tone: 'warn', text: '【佐官・ベテラン・匿名】我々幹部の意見や功労をもっと尊重してほしい。懇親の場くらい設けても良いのでは？' });
    }
    if (womenRow && womenRow.avg < 66) {
      voices.push({ tone: 'warn', text: '【女性将校・匿名】駐屯地の衛生・休憩設備が古すぎます。女性向けの環境改善に予算を充てていただけませんか？' });
    }
    if (voices.length === 0) {
      voices.push({ tone: 'good', text: '【旅団全体・匿名】現状の指揮体制と待遇に概ね満足しています。次の作戦も全力で戦い抜きます！' });
    }
    if (voices.length < 2 && meta.strictBadCount > 0) {
      voices.push({ tone: 'good', text: '【中堅・匿名】やらかした者をしっかり厳しく評価するメリハリのある人事、納得感があります。' });
    }

    return { groups: groups, voices: voices.slice(0, 4) };
  }

  // OP-05終了後：防諜査問の容疑者候補一覧（現役全員＋今周回で控えへ外した／タグ付けした元現役）
  function getInquisitionCandidates(camp) {
    if (!camp || !camp.roster) return [];
    const clipsMap = camp.intelClips || {};
    const hasSuspectTag = (o) => o && o.notes && Array.isArray(o.notes.tags) && (o.notes.tags.includes('mole_suspect') || o.notes.tags.includes('watch'));
    const list = [];
    const pushItem = (o, statusLabel) => {
      if (!o || o.isNepotismSon) return;
      list.push({
        officer: o,
        statusLabel: statusLabel,
        clips: Array.isArray(clipsMap[o.id]) ? clipsMap[o.id] : [],
        flagged: hasSuspectTag(o)
      });
    };
    (camp.roster.hqOfficers || []).forEach(o => pushItem(o, `本部・${o.slotLabel || '参謀'}`));
    (camp.roster.fieldOfficers || []).forEach(o => pushItem(o, `現場・${o.slotLabel || '中隊'}`));
    (camp.roster.pool || []).forEach(o => {
      if (o && (o.lastGrade || o.promoted || hasSuspectTag(o) || (clipsMap[o.id] && clipsMap[o.id].length > 0))) {
        pushItem(o, '控え（元現役）');
      }
    });
    // 疑惑タグあり・クリップ件数が多い順に並べて推理しやすくする
    list.sort((a, b) => ((b.flagged ? 10 : 0) + b.clips.length) - ((a.flagged ? 10 : 0) + a.clips.length));
    return list;
  }

  // OP-05終了後：防諜査問（最大2名指名／見送り可）の解決＆未摘発内通者の自動掃討
  function resolveInquisition(camp, accusedIds) {
    const ids = Array.isArray(accusedIds) ? accusedIds.slice(0, 2) : [];
    const hasSuspectTag = (o) => o && o.notes && Array.isArray(o.notes.tags) && (o.notes.tags.includes('mole_suspect') || o.notes.tags.includes('watch'));
    const isFem = (o) => window.CIC.Personnel && window.CIC.Personnel.isFemaleOfficer ? window.CIC.Personnel.isFemaleOfficer(o) : false;
    const intelOfficer = (camp.roster.hqOfficers || []).find(o => o && o.slotId === 'intel' && !o.moleLevel)
      || (camp.roster.hqOfficers || []).find(o => o && !o.moleLevel && !o.isNepotismSon)
      || { name: '防諜憲兵班', rank: '' };

    const pullCleanReplacement = (roleType, slotId, slotLabel, unitClass) => {
      let pIdx = camp.roster.pool.findIndex(o => !o.moleLevel && o.roleType === roleType);
      if (pIdx < 0) pIdx = camp.roster.pool.findIndex(o => !o.moleLevel);
      if (pIdx >= 0) {
        const rep = camp.roster.pool.splice(pIdx, 1)[0];
        rep.roleType = roleType;
        rep.slotId = slotId;
        rep.slotLabel = slotLabel;
        if (roleType === 'field' && unitClass) rep.unitClass = unitClass;
        return rep;
      }
      return null;
    };

    const findAndLocation = (oid) => {
      let i = camp.roster.fieldOfficers.findIndex(o => o && o.id === oid);
      if (i >= 0) return { list: camp.roster.fieldOfficers, idx: i, roleType: 'field', off: camp.roster.fieldOfficers[i] };
      i = camp.roster.hqOfficers.findIndex(o => o && o.id === oid);
      if (i >= 0) return { list: camp.roster.hqOfficers, idx: i, roleType: 'hq', off: camp.roster.hqOfficers[i] };
      i = camp.roster.pool.findIndex(o => o && o.id === oid);
      if (i >= 0) return { list: camp.roster.pool, idx: i, roleType: 'pool', off: camp.roster.pool[i] };
      return null;
    };

    const verdicts = [];
    let moleScoreAdd = 0;
    let moleBudgetAdd = 0;
    let directHits = 0;
    let falseAccusations = 0;
    const alreadyHandledIds = new Set();

    ids.forEach((oid) => {
      const loc = findAndLocation(oid);
      if (!loc || !loc.off) return;
      const o = loc.off;
      const fem = isFem(o);
      const clips = (camp.intelClips && camp.intelClips[o.id]) ? camp.intelClips[o.id] : [];

      if (o.moleLevel >= 1) {
        directHits++;
        alreadyHandledIds.add(o.id);
        moleScoreAdd += 1500;
        moleBudgetAdd += 250;
        // 全現役メンバーの信頼UP（+8）
        camp.roster.fieldOfficers.concat(camp.roster.hqOfficers).forEach(m => {
          if (m && m.id !== o.id) m.trust = Math.min(100, (m.trust || 65) + 8);
        });
        // 現役なら補充、プールなら削除
        if (loc.roleType === 'field' || loc.roleType === 'hq') {
          const rep = pullCleanReplacement(loc.roleType, o.slotId, o.slotLabel, o.unitClass);
          if (rep) loc.list[loc.idx] = rep;
          else o.moleLevel = 0;
        } else {
          loc.list.splice(loc.idx, 1);
        }
        verdicts.push({
          hit: true,
          officer: o,
          denialLine: fem
            ? `「なっ……証拠もなく私を疑うのですか司令官！？ 私は連邦の手続きに従っただけです！」`
            : `「なっ……証拠もなく俺を疑うのか司令官！？ こっちは連邦の手続きに従っただけだぞ！」`,
          evidenceLine: `${intelOfficer.rank ? intelOfficer.rank + ' ' : ''}${intelOfficer.name}：「シラを切っても無駄です。あなたの端末から発信された外部暗号パケットと${clips.length > 0 ? `『${clips[0].text.slice(0, 32)}…』の発言記録` : '作戦中の異常遅延ログ'}、すべて憲兵隊の解析と一致しました。」`,
          confessionLine: fem
            ? `「……チッ、気づかれていましたか。どうせこの腐った連邦はもう終わりです。あなたも戦後の査問会でせいぜい後悔なさい！」`
            : `「……チッ、バレてたかよ。どうせこの腐った連邦はもう終わりだ。あんたも戦後の査問会でせいぜい吊るし上げられるんだな！」`
        });
      } else {
        falseAccusations++;
        camp.hadFalseAccusation = true;
        o.falseAccused = true;
        o.trust = 5;
        // 冤罪の重いペナルティ：全現役メンバーの信頼も-12激減！
        camp.roster.fieldOfficers.concat(camp.roster.hqOfficers).forEach(m => {
          if (m && m.id !== o.id) m.trust = Math.max(0, (m.trust || 65) - 12);
        });
        verdicts.push({
          hit: false,
          officer: o,
          protestLine: fem
            ? `「……嘘でしょう、司令官。命を懸けて前線を支えてきた私を、敵のスパイ扱いするんですか……！？ もう二度とあなたの命令には従いません！」`
            : `「……ふざけんな司令官！！ 命を懸けて戦ってきた俺を敵のスパイ扱いしたのか！？ もうあんたの命令なんざ絶対に聞かねえからな！！」`,
          clearedLine: `${intelOfficer.rank ? intelOfficer.rank + ' ' : ''}${intelOfficer.name}：「……司令官、憲兵隊の通信解析が終わりました。${o.name}は完全に潔白です……。最悪の冤罪です。部隊全体の信頼が急落し、${o.name}は次戦（OP-06）で指揮命令を完全拒否する構えです……」`
        });
      }
    });

    // 残りの未摘発内通者を自動摘発・補充
    const caughtActive = [];
    const caughtBench = [];
    let taggedMoles = 0;
    camp.roster.fieldOfficers.forEach((o, i) => {
      if (o && o.moleLevel >= 1 && !alreadyHandledIds.has(o.id)) {
        if (hasSuspectTag(o)) taggedMoles++;
        caughtActive.push(`${o.name}(${o.slotLabel})`);
        const rep = pullCleanReplacement('field', o.slotId, o.slotLabel, o.unitClass);
        if (rep) camp.roster.fieldOfficers[i] = rep;
        else o.moleLevel = 0;
      }
    });
    camp.roster.hqOfficers.forEach((o, i) => {
      if (o && o.moleLevel >= 1 && !alreadyHandledIds.has(o.id)) {
        if (hasSuspectTag(o)) taggedMoles++;
        caughtActive.push(`${o.name}(${o.slotLabel})`);
        const rep = pullCleanReplacement('hq', o.slotId, o.slotLabel);
        if (rep) camp.roster.hqOfficers[i] = rep;
        else o.moleLevel = 0;
      }
    });
    const caughtPoolOnly = [];
    for (let i = camp.roster.pool.length - 1; i >= 0; i--) {
      const po = camp.roster.pool[i];
      if (po && po.moleLevel >= 1 && !alreadyHandledIds.has(po.id)) {
        if (hasSuspectTag(po)) taggedMoles++;
        if (po.lastGrade || po.promoted || hasSuspectTag(po)) {
          caughtBench.push(po.name);
        } else {
          caughtPoolOnly.push(po.name);
        }
        camp.roster.pool.splice(i, 1);
      }
    }

    if (caughtActive.length === 0 && (directHits > 0 || caughtBench.length > 0 || caughtPoolOnly.length > 0)) {
      moleScoreAdd += 1200;
      moleBudgetAdd += 250;
    }
    if (taggedMoles > 0) {
      moleScoreAdd += taggedMoles * 800;
      moleBudgetAdd += taggedMoles * 100;
    }
    if (moleScoreAdd > 0) {
      camp.moleBonusScore = (camp.moleBonusScore || 0) + moleScoreAdd;
      camp.budget += moleBudgetAdd;
    }

    let extraBanner = '';
    const bonusNote = moleScoreAdd > 0 ? `【防諜ボーナス：最終スコア+${moleScoreAdd.toLocaleString()}pt ／ 特別予算+${moleBudgetAdd} Cr】` : '';
    if (directHits > 0) {
      extraBanner += `\n🎯 【防諜査問・摘発成功！】司令官の直接告発により内通者${directHits}名を現行犯拘束！ 現場の士気が高揚しました！ ${bonusNote}`;
    }
    if (falseAccusations > 0) {
      extraBanner += `\n💀 【痛恨の冤罪ペナルティ】無実の部下${falseAccusations}名を誤告発！ 本人はOP-06で命令完全拒否となり、全部隊の信頼が激減しました……。`;
    }
    if (caughtActive.length > 0) {
      extraBanner += `\n🕵️ 【内通者逃亡・自動拘束】見落としていた現役の ${caughtActive.join('・')} が逃亡・拘束されました（予備プールから緊急補充済み）。`;
    }
    if (caughtBench.length > 0) {
      extraBanner += `\n🕵️ 【事前排除成功】控えへ外していた ${caughtBench.join('・')} も内通者と判明し拘束されました！ ${directHits === 0 ? bonusNote : ''}`;
    }
    if (caughtPoolOnly.length > 0) {
      extraBanner += `\n🕵️ 【予備プール防諜掃討】未登用のまま潜伏していた内通者（${caughtPoolOnly.join('・')}）も同時拘束されました。`;
    }
    if (camp.difficulty === 'hard' && camp.roster.hqOfficers.some(o => o.isNepotismSon)) {
      extraBanner += `\n👑 【ご子息・衝撃の居座り】九条 麗司「えっ、新政権の首班が敵国出身で音信不通！？ ボクのお父様は旧政権派の国防大臣だから全然関係ないっすよ〜！ 最終決戦もボクが火力参謀で最後まで一緒っすね♪」`;
    }
    camp.lastPoliticalBanner = (camp.lastPoliticalBanner || '') + extraBanner;
    camp.pendingInquisition = false;
    camp.inquisitionDone = true;

    return {
      verdicts: verdicts,
      directHits: directHits,
      falseAccusations: falseAccusations,
      caughtActive: caughtActive,
      caughtBench: caughtBench,
      caughtPoolOnly: caughtPoolOnly,
      moleScoreAdd: moleScoreAdd,
      moleBudgetAdd: moleBudgetAdd
    };
  }

  // エンディング用：最終編成メンバーの個別後日談（1〜2行）を動的生成
  function buildOfficerEpilogue(o) {
    if (!o) return '';
    if (o.falseAccused) {
      return 'OP-05後の冤罪査問に深く失望し、戦後は司令官と一切口を利かないまま他旅団へ転属。30年満期まで黙々と勤務を続ける道を選んだ。';
    }
    if (o.isNepotismSon) {
      return '『首都防衛の立役者』としてSNSで華々しく凱旋し、さらに上位の市民佐官へスピード栄転。なお就任初日に広報用ドローンを墜落させている。';
    }
    if (o.hqAwakened) {
      return '前線でのトラウマを乗り越え、本部参謀として才能を開花。戦後は司令官の『閻魔帳』運用法をまとめた非公式教本を同期へ密かに配っている。';
    }
    const name = o.name || '';
    const high = (o.trust || 65) >= 72;
    const low = (o.trust || 65) < 45;
    if (name.includes('神崎')) {
      return high
        ? '廃棄指定の機密歴史アーカイブを独断で電子退避させ、戦後査問会では司令官を援護する通信ログを突きつけた。'
        : '戦後も淡々と情報分析室に残り、膨大な通信ログの矛盾を追い続けている。時折、司令官の閻魔帳の精度を懐かしむことがあるという。';
    }
    if (name.includes('黒田')) {
      return high
        ? '「あの司令官の下ならもう一戦やってもいい」と豪語し、戦後は前線教導隊の鬼教官に就任。口癖は『教科書より閻魔帳を信じろ』。'
        : '戦後も変わらぬ切り込み隊長として前線部隊を率い、上層部の机上論に悪態をつき続けている。';
    }
    if (name.includes('橘')) {
      return high
        ? '寡黙なまま最優秀偵察隊長として君臨し、査問会には詳細な前線座標データを無言で提出して司令官の背中を支えた。'
        : '戦後も感情を挟まぬ正確な視認報告を続け、後進の偵察兵を静かに育てている。';
    }
    if (name.includes('真田')) {
      return high
        ? '「無理は嘘つきの言葉！」と笑いながら傷ついた部隊を再建。戦後は司令官と飲みにいく日を心待ちにしている。'
        : '戦後も相変わらずの根性論で部下を鼓舞しつつ、予算不足の現場を笑顔で乗り切っている。';
    }
    if (name.includes('桐生')) {
      return high
        ? '「……認める、あの司令官の判断だけは俺の計算を超えていた」と珍しく兜を脱ぎ、戦後は参謀本部で現場予算の確保へ奔走している。'
        : '戦後も厳格な完璧主義を貫き、参謀本部で次期防衛計画の数値策定にあたっている。';
    }
    if (name.includes('前田')) {
      return high
        ? '「いや〜生き残って良かったっすね司令官！」と相変わらずコーヒーを淹れつつ、裏では査問会対策の噂話をちゃっかり集めてきてくれた。'
        : '戦後もマイペースに電子管制室でコーヒーを飲みながら、定年と30年満期までの日々を数えている。';
    }
    if (name.includes('阿部') || name.includes('伊達')) {
      return high
        ? '気の短さや先走り癖は相変わらずだが、「あの司令官が呼ぶならいつでも砲を向ける」と戦後も周囲へ語っている。'
        : '戦後も手続きを嫌う現場主義のまま、上層部の通達を煙に巻きながら前線を守っている。';
    }
    if (name.includes('鈴木')) {
      return high
        ? '激戦を生き抜いたことで図上演習だけの優等生を脱皮。戦後は司令官から学んだ実戦指揮を士官学校の後輩へ語り継いでいる。'
        : '戦後は実戦の重みを噛み締めながら、教導隊で基礎戦術の整理に励んでいる。';
    }
    if (low) {
      return '戦時中のしこりが消えず、戦後は静かに他部隊への異動願を提出した。';
    }
    if (o.promoted && high) {
      return '激戦での昇進を糧に、戦後は旅団の新たな中核として現場を支え続けている。30年満期の『負債免除』まであと一歩だ。';
    }
    if (high) {
      return '司令官への厚い信頼を胸に、戦後も前線で粘り強く職務を全うしている。';
    }
    return '戦後もそれぞれの持ち場で、腐敗した上層部に呆れつつ連邦の防衛線を守り続けている。';
  }

  return {
    UNIT_CATALOG: UNIT_CATALOG,
    MAPS: MAPS,
    STAGES: STAGES,
    getMoraleInfo: getMoraleInfo,
    createCampaign: createCampaign,
    getCurrentStage: getCurrentStage,
    getMapForStage: getMapForStage,
    getUnitSpecForOfficer: getUnitSpecForOfficer,
    applyStageStartPolitics: applyStageStartPolitics,
    getStageBriefingDialogues: getStageBriefingDialogues,
    calculateCampaignFinalScore: calculateCampaignFinalScore,
    buildOfficerEpilogue: buildOfficerEpilogue,
    buildAppraisalCandidates: buildAppraisalCandidates,
    generateAppraisalAdvice: generateAppraisalAdvice,
    applyAppraisalResults: applyAppraisalResults,
    computeEngagementSurvey: computeEngagementSurvey,
    expandFieldSlot: expandFieldSlot,
    changeUnitClass: changeUnitClass,
    developUnitTier: developUnitTier,
    addIntermissionLog: addIntermissionLog,
    setRelation: setRelation,
    getRelation: getRelation,
    prepareIntermission: prepareIntermission,
    getInquisitionCandidates: getInquisitionCandidates,
    resolveInquisition: resolveInquisition,
    promoteOfficer: promoteOfficer,
    swapOfficers: swapOfficers,
    recruitFromPool: recruitFromPool
  };
})();
