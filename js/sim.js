// 二重世界シミュレーションエンジン（Truth World vs Perceived World）
window.CIC = window.CIC || {};

window.CIC.Sim = (function () {
  const DURATION_SEC = 360; // 1ステージ 6分（360秒）高密度構成

  // 部隊ごとのセクター内オフセット（最大8中隊の重なり防止）
  const UNIT_SLOTS = {
    u1: { dx: -26, dy: -16 },
    u2: { dx: 26, dy: -16 },
    u3: { dx: -26, dy: 16 },
    u4: { dx: 26, dy: 16 },
    u5: { dx: 0, dy: -28 },
    u6: { dx: 0, dy: 28 },
    u7: { dx: -34, dy: 0 },
    u8: { dx: 34, dy: 0 }
  };

  // デフォルトセクター＆ルート（Campaign.MAPS からステージごとに差し替え可能）
  const DEFAULT_SECTORS = [
    { id: 'hq', name: '旅団CIC司令部', x: 95, y: 260, terrain: 'base', sensorMod: 1.0, radius: 42 },
    { id: 'city', name: 'アリア市街地', x: 335, y: 260, terrain: 'urban', sensorMod: 0.55, radius: 48, isCity: true },
    { id: 'north_forest', name: '北部森林帯', x: 420, y: 105, terrain: 'forest', sensorMod: 0.45, radius: 46 },
    { id: 'south_bridge', name: '南部鉄橋', x: 420, y: 415, terrain: 'bridge', sensorMod: 0.85, radius: 42 },
    { id: 'ridge', name: '東部高地', x: 575, y: 260, terrain: 'ridge', sensorMod: 1.15, radius: 44 },
    { id: 'ne_road', name: '北東進撃路', x: 715, y: 120, terrain: 'plain', sensorMod: 0.9, radius: 38 },
    { id: 'se_road', name: '南東進撃路', x: 715, y: 400, terrain: 'plain', sensorMod: 0.9, radius: 38 }
  ];

  const DEFAULT_ROUTES = [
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
  ];

  const ENEMY_TYPES = {
    infantry: { label: '歩兵中隊', hp: 100, atk: 13, speed: 12, score: 100 },
    light: { label: '軽装甲車隊', hp: 118, atk: 16, speed: 19, score: 140 },
    tank: { label: '主力戦車隊', hp: 205, atk: 27, speed: 13, score: 260 },
    recon: { label: '浸透偵察隊', hp: 75, atk: 14, speed: 22, score: 180 }
  };

  const UNIT_SPECS = {
    u1: { type: 'tank', icon: '🛡️', label: '主力戦車', roleSummary: '高火力・重装甲（主力迎撃）', maxHp: 320, atk: 34, speed: 18, range: 105, startSector: 'ridge' },
    u2: { type: 'infantry', icon: '🌲', label: '歩兵', roleSummary: '森林・市街の防衛が得意', maxHp: 240, atk: 22, speed: 14, range: 95, startSector: 'north_forest' },
    u3: { type: 'mech', icon: '⚙️', label: '機械化歩兵', roleSummary: '機動力と火力の万能中隊', maxHp: 270, atk: 26, speed: 19, range: 100, startSector: 'city' },
    u4: { type: 'recon', icon: '👁️', label: '偵察', roleSummary: '高速移動・索敵精度が高い', maxHp: 200, atk: 18, speed: 26, range: 115, startSector: 'south_bridge' },
    u5: { type: 'artillery', icon: '💥', label: '自走砲', roleSummary: 'HQから前線へ長射程支援', maxHp: 180, atk: 26, speed: 12, range: 380, startSector: 'hq' },
    u6: { type: 'aa', icon: '⚡', label: '防空機動', roleSummary: '高速遊撃・浸透敵の迎撃', maxHp: 240, atk: 23, speed: 20, range: 115, startSector: 'city' }
  };

  function getSector(id) {
    return DEFAULT_SECTORS.find(s => s.id === id) || DEFAULT_SECTORS[0];
  }

  function dist(ax, ay, bx, by) {
    return Math.hypot(ax - bx, ay - by);
  }

  function formatTime(sec) {
    const s = Math.max(0, Math.floor(sec));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
  }

  function createSimulation(campaign) {
    const stage = campaign ? window.CIC.Campaign.getCurrentStage(campaign) : {
      id: 2, code: 'OP-02', mapId: 'aria', name: '第2作戦：アリア市街地防衛戦', duration: DURATION_SEC, practiceMode: false, politicalRule: null, briefingExpected: 20, premiseText: '「敵は歩兵主体と推定」'
    };
    const mapDef = (window.CIC.Campaign && window.CIC.Campaign.getMapForStage) ? window.CIC.Campaign.getMapForStage(stage) : null;
    const SECTORS = mapDef ? mapDef.sectors : DEFAULT_SECTORS;
    const ROUTES = mapDef ? mapDef.routes : DEFAULT_ROUTES;
    const getSector = (id) => SECTORS.find(s => s.id === id) || SECTORS[0];
    const findNextSectorStep = (startId, goalId) => {
      if (startId === goalId) return goalId;
      const visited = new Set([startId]);
      const queue = [[startId]];
      while (queue.length > 0) {
        const path = queue.shift();
        const cur = path[path.length - 1];
        for (const r of ROUTES) {
          const next = r.from === cur ? r.to : (r.to === cur ? r.from : null);
          if (!next || visited.has(next)) continue;
          if (next === goalId) return path.length >= 2 ? path[1] : next;
          visited.add(next);
          queue.push(path.concat(next));
        }
      }
      return goalId;
    };
    const getEdgeBetween = (aId, bId) => ROUTES.find(r => (r.from === aId && r.to === bId) || (r.from === bId && r.to === aId)) || null;

    const roster = campaign ? campaign.roster : window.CIC.Personnel.createInitialRosterAndPool();
    const upgrades = campaign ? campaign.upgrades : { firepower: 0, sensors: 0, cicSpeed: 0, artilleryMax: 6, reserveMax: 2 };
    const isPractice = !!stage.practiceMode;
    const isAllOut = stage.politicalRule === 'all_out';
    // 新政権内通者の妨害露骨度（OP-02:気のせいか? 0.45x → OP-03:0.75x → OP-04:1.05x → OP-05:焦り全開 1.40x）
    const moleStageScale = isPractice ? 0 : (stage.id <= 2 ? 0.45 : (stage.id === 3 ? 0.75 : (stage.id === 4 ? 1.05 : 1.40)));
    let logSeq = 1;
    let decSeq = 1;
    let enemySeq = 1;
    let effectSeq = 1;

    // 味方部隊（6〜8中隊）のTruth & Perceived初期化（兵科カタログ＋Tier＋設備投資を反映）
    const fireMod = 1 + (upgrades.firepower || 0) * 0.12;
    const units = roster.fieldOfficers.map((officer, idx) => {
      const spec = (campaign && window.CIC.Campaign && window.CIC.Campaign.getUnitSpecForOfficer)
        ? window.CIC.Campaign.getUnitSpecForOfficer(campaign, officer, idx)
        : (UNIT_SPECS[officer.slotId] || UNIT_SPECS.u2);
      const sec = getSector(spec.startSector || 'city');
      const slot = UNIT_SLOTS[officer.slotId] || { dx: 0, dy: 0 };
      const ox = sec.x + slot.dx;
      const oy = sec.y + slot.dy;
      const promoMult = officer.promoted ? 1.15 : 1.0; // ★昇進特権（前線エース指揮官：HP/火力+15%）
      const unitMaxHp = Math.round(spec.maxHp * promoMult);
      return {
        id: officer.slotId,
        name: officer.slotLabel,
        classId: spec.classId || spec.type || 'infantry',
        icon: spec.icon || '🪖',
        typeLabel: spec.label,
        tier: spec.tier || 1,
        roleSummary: spec.roleSummary,
        heavy: !!spec.heavy,
        ammoRate: spec.ammoRate || 1.0,
        isSupport: spec.isSupport || null,
        range: spec.range || 100,
        officer: officer,
        // Truth World
        x: ox,
        y: oy,
        currentSectorId: spec.startSector || 'city',
        targetSectorId: spec.startSector || 'city',
        stance: 'defend',
        hp: unitMaxHp,
        maxHp: unitMaxHp,
        ammo: 100,
        atk: Math.round(spec.atk * fireMod * promoMult),
        speed: spec.speed,
        jammedUntil: 0,
        alive: true,
        arrivedHqAt: -999,
        // Perceived World（CICが見ている最終報告値）
        pX: ox,
        pY: oy,
        pHpPct: 100,
        pAmmoPct: 100,
        pStatus: 'calm', // 'advantage' | 'even' | 'disadvantage' | 'calm'（性格バイアス込みの自己申告戦況）
        lastReportTime: 0,
        reportInterval: 11 + Math.random() * 7,
        nextReportAt: 4 + Math.random() * 6,
        rogueCooldown: 25,
        rageSilenceUntil: 0,
        pendingOrder: null,
        lastReflexLogAt: -999,
        quickBoostUntil: 0,
        preparedBonusUntil: 0,
        lastDelayHitLogAt: -999,
        artyFiringUntil: 0,
        artyOnRidge: false,
        nextArtyFxAt: 0,
        lastAutoOrderAt: -999,
        nextSupportReportAt: 22 + Math.random() * 14,
        grievanceCount: 0, // 理不尽被害（誤爆・握りつぶし）の蓄積回数
        // 実績カウント（AAR用）
        stats: { overreports: 0, underreports: 0, rogueActs: 0, kills: 0, claimedKills: 0, quickMessy: 0, delayOrders: 0, frontlineSec: 0, reconSpots: 0, moves: 0 }
      };
    });

    // 本部スタッフ4名
    const hqMap = {};
    roster.hqOfficers.forEach((off) => {
      hqMap[off.slotId] = off;
    });

    const difficulty = (campaign && campaign.difficulty) || 'normal';
    const isNormalDiff = difficulty !== 'easy';
    const isHardDiff = difficulty === 'hard';

    const state = {
      campaign: campaign || null,
      difficulty: difficulty,
      stage: stage,
      practiceMode: isPractice,
      upgrades: upgrades,
      time: 0,
      duration: stage.duration || DURATION_SEC,
      paused: true,
      speed: 1,
      finished: false,
      result: null, // 'victory' | 'defeat' | 'retreat'
      hqHp: 100,
      hqMaxHp: 100,
      hqGuardLevel: (upgrades.reserveMax || 2) + (isAllOut ? 1 : 0),
      reserveCount: (upgrades.reserveMax || 2) + (isAllOut ? 1 : 0),
      artilleryAmmo: (upgrades.artilleryMax || 6) + (isAllOut ? 4 : 0),
      politicalPenalty: 0, // 政治制約違反の累計予算ペナルティ
      artilleryCooldown: 0,
      reconCooldown: 0,
      eccmActiveUntil: 0,
      eccmCooldown: 0,
      civilianDamage: 0, // 市街地民間人被害（0..100）
      enemyKills: 0,
      reportedKills: 0,
      briefingExpected: stage.briefingExpected || 20,
      friendlyFireCount: 0,
      fakeRadiosBlocked: 0,
      fakeRadiosTricked: 0,
      scorePoints: 0,

      // 領域別の委任設定（'delegate' | 'report' | 'manual'）
      // manual に切り替えると locked=true になり、このステージ中は戻せない
      delegation: Object.assign({
        ops: { mode: 'report', locked: false, label: '作戦指揮', officer: hqMap.ops },
        intel: { mode: 'report', locked: false, label: '情報分析', officer: hqMap.intel },
        ew: { mode: 'report', locked: false, label: '電子・偵察', officer: hqMap.ew },
        fire: { mode: 'report', locked: false, label: '火力・兵站', officer: hqMap.fire }
      }, hqMap.liaison ? {
        liaison: { mode: 'report', locked: false, label: '連絡・監査', officer: hqMap.liaison }
      } : {}),

      // 司令官の実行キュー（手動だと詰む帯域制限）
      commandQueue: [],
      activeCommand: null,

      // 部隊・敵・連絡
      units: units,
      hqOfficers: roster.hqOfficers,
      pool: roster.pool,
      // ノード支配＆補給線状態（毎秒更新）
      sectorStates: SECTORS.reduce((acc, s) => {
        acc[s.id] = { owner: (s.id === 'ne_road' || s.id === 'se_road') ? 'enemy' : 'ally', supplied: s.id !== 'ne_road' && s.id !== 'se_road' };
        return acc;
      }, {}),
      nextSupplyCheckAt: 1,
      enemies: [],           // Truth Worldの敵
      perceivedEnemies: [],  // Perceived Worldの推定敵コンタクト
      effects: [],           // 砲撃・偵察・交戦の視覚エフェクト
      radarAngle: 0,
      nextRadarSweep: 8,
      nextWaveIdx: 0,
      nextScriptedEventIdx: 0,
      nextDynamicDecisionAt: 26,
      nextChatterAt: 2.5,
      nextOpsAutoAt: 14,
      nextBanterAt: 16,
      usedBanterIds: new Set(),
      nextDelayedInsightAt: 64 + Math.floor(Math.random() * 20),
      delayedInsightCount: 0,
      nextMiniRogueAt: 58 + Math.floor(Math.random() * 24),
      lastRestGripeAt: -999,
      hqCallBusyUntil: 0,
      hqCallWasBusy: false,
      nextEwReportAt: 58 + Math.floor(Math.random() * 18),
      nextLiaisonReportAt: 76 + Math.floor(Math.random() * 22),
      lastChatterText: '',
      pendingDialogues: [],  // 時間差で流れる本部⇄現場の生々しい掛け合いキュー

      // ログ＆決裁トレイ
      logs: [],              // { id, time, channel:'raw'|'summary'|'system', unitId, officerId, sender, text, severity, isFake, hiddenTruth }
      decisions: [],         // 未処理の決裁カード
      selectedUnitId: 'u1',
      pendingMapAction: null, // 'artillery' | 'recon' | 'reserve' | 'move_advance' | 'move_defend' | 'move_retreat'

      // 敵軍の作戦ドクトリン（OP-02以降で作戦ごとにランダム抽選し、固定ウェーブ暗記を防止）
      enemyDoctrine: { id: 'practice', label: '標準演習パターン', desc: '実戦演習用の固定進軍パターン' },
      // 答え合わせAAR用
      aarEvents: [],         // { time, type, title, cicView, truthView, officerId }
      snapshots: [],         // 10秒ごとのTruth/Perceivedスナップショット
      nextSnapshotAt: 0,
      // 開発デバッグ用：AI思考過程＆内部状態ログ（コピペ用）
      debugLogs: [],
      nextDebugSummaryAt: 30,
      // 司令官の評価指標
      metrics: {
        decisionsApproved: 0,
        decisionsRejected: 0,
        manualOrders: 0,
        crossChecks: 0,
        revokedAuthorities: 0,
        swallowedReports: 0,
        rogueActions: 0,
        overreports: 0
      }
    };

    // タイムライン上の敵ウェーブ基準テーブル（練習戦 / 通常本番 / OP-06最終決戦）
    const BASE_WAVES = isPractice ? [
      { at: 6, sector: 'ne_road', type: 'infantry', count: 2, target: 'north_forest' },
      { at: 28, sector: 'se_road', type: 'infantry', count: 2, target: 'south_bridge' },
      { at: 65, sector: 'ne_road', type: 'light', count: 2, target: 'ridge' },
      { at: 105, sector: 'se_road', type: 'infantry', count: 3, target: 'city' },
      { at: 145, sector: 'ne_road', type: 'light', count: 2, target: 'north_forest' },
      { at: 175, sector: 'se_road', type: 'infantry', count: 3, target: 'ridge' }
    ] : isAllOut ? [
      // OP-06 首都最終防衛戦：敵の大部隊が波状侵攻！
      { at: 5, sector: 'ne_road', type: 'light', count: 3, target: 'north_forest' },
      { at: 16, sector: 'se_road', type: 'tank', count: 2, target: 'south_bridge' },
      { at: 40, sector: 'ne_road', type: 'tank', count: 3, target: 'city' },
      { at: 72, sector: 'se_road', type: 'infantry', count: 4, target: 'city' },
      { at: 105, sector: 'ne_road', type: 'recon', count: 3, target: 'hq' },
      { at: 138, sector: 'se_road', type: 'tank', count: 3, target: 'south_bridge' },
      { at: 170, sector: 'ne_road', type: 'tank', count: 3, target: 'north_forest' },
      { at: 205, sector: 'se_road', type: 'light', count: 4, target: 'city' },
      { at: 240, sector: 'ne_road', type: 'recon', count: 3, target: 'hq' },
      { at: 270, sector: 'se_road', type: 'tank', count: 4, target: 'city' },
      { at: 298, sector: 'ne_road', type: 'tank', count: 3, target: 'ridge' }
    ] : (stage.id === 3 ? [
      // OP-03（北西渓谷・二正面防衛戦）：北西林道と南大橋への同時二正面波状（計25隊）
      { at: 5, sector: 'ne_road', type: 'light', count: 2, target: 'north_forest' },
      { at: 14, sector: 'se_road', type: 'light', count: 2, target: 'south_bridge' },
      { at: 44, sector: 'ne_road', type: 'infantry', count: 3, target: 'north_forest' },
      { at: 56, sector: 'se_road', type: 'infantry', count: 3, target: 'south_bridge' },
      { at: 92, sector: 'ne_road', type: 'tank', count: 2, target: 'ridge', isSurpriseTank: true },
      { at: 124, sector: 'se_road', type: 'recon', count: 2, target: 'hq', isFlank: true },
      { at: 158, sector: 'ne_road', type: 'tank', count: 2, target: 'north_forest' },
      { at: 186, sector: 'se_road', type: 'tank', count: 2, target: 'south_bridge' },
      { at: 222, sector: 'ne_road', type: 'infantry', count: 4, target: 'city' },
      { at: 258, sector: 'se_road', type: 'tank', count: 3, target: 'city' }
    ] : (stage.id === 4 ? [
      // OP-04（燃料節約令・平原防衛戦）：軽装甲＆浸透偵察の高速機動波状（計25隊）
      { at: 5, sector: 'ne_road', type: 'light', count: 3, target: 'north_forest' },
      { at: 22, sector: 'se_road', type: 'recon', count: 2, target: 'south_bridge' },
      { at: 52, sector: 'ne_road', type: 'infantry', count: 3, target: 'ridge' },
      { at: 84, sector: 'se_road', type: 'tank', count: 2, target: 'ridge', isSurpriseTank: true },
      { at: 116, sector: 'ne_road', type: 'recon', count: 3, target: 'hq', isFlank: true },
      { at: 150, sector: 'se_road', type: 'light', count: 3, target: 'south_bridge' },
      { at: 186, sector: 'ne_road', type: 'light', count: 3, target: 'north_forest' },
      { at: 222, sector: 'se_road', type: 'tank', count: 3, target: 'city' },
      { at: 258, sector: 'ne_road', type: 'infantry', count: 3, target: 'city' }
    ] : (stage.id === 5 ? [
      // OP-05（過剰殺傷厳禁・手縛り防衛戦）：重戦車主体の重厚な機甲波状（計27隊）
      { at: 5, sector: 'ne_road', type: 'infantry', count: 3, target: 'north_forest' },
      { at: 22, sector: 'se_road', type: 'tank', count: 2, target: 'south_bridge' },
      { at: 54, sector: 'ne_road', type: 'tank', count: 3, target: 'ridge' },
      { at: 88, sector: 'se_road', type: 'tank', count: 3, target: 'ridge', isSurpriseTank: true },
      { at: 122, sector: 'ne_road', type: 'recon', count: 3, target: 'hq', isFlank: true },
      { at: 158, sector: 'se_road', type: 'infantry', count: 3, target: 'south_bridge' },
      { at: 192, sector: 'ne_road', type: 'tank', count: 3, target: 'city' },
      { at: 226, sector: 'se_road', type: 'light', count: 3, target: 'city' },
      { at: 260, sector: 'ne_road', type: 'tank', count: 4, target: 'city' }
    ] : [
      // OP-02（アリア市街地防衛戦）：歩兵主体→中盤から主力戦車サプライズ（計23隊）
      { at: 5, sector: 'ne_road', type: 'light', count: 2, target: 'north_forest' },
      { at: 20, sector: 'se_road', type: 'infantry', count: 3, target: 'south_bridge' },
      { at: 50, sector: 'ne_road', type: 'infantry', count: 3, target: 'ridge' },
      { at: 85, sector: 'se_road', type: 'tank', count: 2, target: 'ridge', isSurpriseTank: true },
      { at: 120, sector: 'ne_road', type: 'recon', count: 2, target: 'hq', isFlank: true },
      { at: 158, sector: 'ne_road', type: 'light', count: 3, target: 'north_forest' },
      { at: 192, sector: 'se_road', type: 'tank', count: 2, target: 'city' },
      { at: 228, sector: 'ne_road', type: 'infantry', count: 3, target: 'city' },
      { at: 262, sector: 'se_road', type: 'tank', count: 3, target: 'city' }
    ])));

    // OP-02〜OP-06では敵軍の作戦ドクトリン（4種）を抽選し、総戦力を保ったまま進軍ルート・主攻翼・タイミングを変動させる
    const WAVES = (() => {
      if (isPractice) return BASE_WAVES;
      const DOCTRINES = [
        { id: 'standard', label: '標準波状侵攻', desc: '南北から均衡の取れた波状攻撃を展開' },
        { id: 'feint_north', label: '北翼陽動・南翼主力突破', desc: '序盤に北東へ陽動を送り、中盤以降の主力機甲を南東から集中投入' },
        { id: 'feint_south', label: '南翼陽動・北翼主力突破', desc: '序盤に南東へ陽動を送り、中盤以降の主力機甲を北東から集中投入' },
        { id: 'infiltration', label: '浸透・後方強襲重視', desc: '南北反転と前倒し浸透を織り交ぜ、手薄な稜線・HQ裏を突く' }
      ];
      const doc = DOCTRINES[Math.floor(Math.random() * DOCTRINES.length)];
      state.enemyDoctrine = doc;
      const flipNorthSouth = (doc.id === 'infiltration' && Math.random() < 0.5);
      const swapSector = (s) => (s === 'ne_road' ? 'se_road' : (s === 'se_road' ? 'ne_road' : s));
      const swapTarget = (t) => (t === 'north_forest' ? 'south_bridge' : (t === 'south_bridge' ? 'north_forest' : t));

      const transformed = BASE_WAVES.map((w, idx) => {
        const nw = Object.assign({}, w);
        // タイミングに自然な揺らぎを付与（初動は最小5秒、終盤は最大312秒に収める）
        const jitter = (idx === 0) ? Math.floor(Math.random() * 5) : Math.floor((Math.random() - 0.5) * 14);
        nw.at = Math.max(5, Math.min(312, nw.at + jitter));

        if (doc.id === 'feint_north') {
          if (idx <= 1) {
            nw.sector = 'ne_road';
            if (nw.target === 'south_bridge') nw.target = 'north_forest';
          } else if (nw.type === 'tank' || idx >= 5) {
            nw.sector = 'se_road';
            if (nw.target === 'north_forest') nw.target = 'south_bridge';
            else if (nw.target === 'ridge' && Math.random() < 0.55) nw.target = 'south_bridge';
          }
        } else if (doc.id === 'feint_south') {
          if (idx <= 1) {
            nw.sector = 'se_road';
            if (nw.target === 'north_forest') nw.target = 'south_bridge';
          } else if (nw.type === 'tank' || idx >= 5) {
            nw.sector = 'ne_road';
            if (nw.target === 'south_bridge') nw.target = 'north_forest';
            else if (nw.target === 'city' && idx < BASE_WAVES.length - 1 && Math.random() < 0.45) nw.target = 'ridge';
          }
        } else if (doc.id === 'infiltration') {
          if (flipNorthSouth) {
            nw.sector = swapSector(nw.sector);
            nw.target = swapTarget(nw.target);
          }
          if (nw.isFlank || nw.type === 'recon') {
            nw.at = Math.max(24, nw.at - (12 + Math.floor(Math.random() * 14)));
            nw.target = 'hq';
          } else if (nw.type === 'light' && idx >= 2 && Math.random() < 0.5) {
            nw.target = 'ridge';
          }
        } else if (Math.random() < 0.35) {
          // 標準ドクトリンでも一部ウェーブの南北を入れ替えて固定暗記を防ぐ
          nw.sector = swapSector(nw.sector);
          nw.target = swapTarget(nw.target);
        }
        return nw;
      });
      transformed.sort((a, b) => a.at - b.at);
      return transformed;
    })();

    // ドラマを生むイベント（練習戦は3段階の実地体験チュートリアル！ OP-02〜05は偽無線を最低1回保証）
    const SCRIPTED_EVENTS = isPractice ? [
      { at: 12, type: 'op1_tut_decision' },
      { at: 36, type: 'op1_tut_enma' },
      { at: 62, type: 'op1_tut_move' },
      { at: 85, type: 'ambitious_proposal_event' }
    ] : (() => {
      const evs = [
        { at: 16 + Math.floor(Math.random() * 14), type: 'panic_overreport_event' },
        { at: 46 + Math.floor(Math.random() * 18), type: 'optimist_bluff_event' },
        { at: 88, type: 'stage_story_event' },
        { at: 158 + Math.floor(Math.random() * 24), type: 'ambitious_proposal_event' },
        { at: 198 + Math.floor(Math.random() * 24), type: 'swallow_sos_event' },
        { at: 295, type: 'elite_dismiss_event' }
      ];
      // OP-02〜05は100%最低1回は偽無線を発生させ運ゲーを防止（OP-06も75%で発生）
      if ((stage.id >= 2 && stage.id <= 5) || Math.random() < 0.75) {
        evs.push({ at: 105 + Math.floor(Math.random() * 140), type: 'fake_radio_event' });
      }
      // OP-02〜OP-05：上層部からの緊急照会・直電イベント（対応すると22秒間司令官が拘束され決裁・直接操作不可！）
      if (stage.id >= 2 && stage.id <= 5) {
        evs.push({ at: 122 + Math.floor(Math.random() * 28), type: 'hq_inquiry_event' });
      }
      // 鈴木 翔太（または前線苦戦→本部転属の頭脳派）が本部にいる場合、本領発揮イベント＆前線ダメ出し後の覚醒能力補正を適用！
      const hqShineCandidate = roster.hqOfficers.find(o =>
        (o.name === '鈴木 翔太') ||
        (o.hadFieldStruggle && o._h && o._h.analysis >= 62 && o._h.courage <= 38)
      );
      if (hqShineCandidate) {
        if (hqShineCandidate.hadFieldStruggle && !hqShineCandidate.hqAwakened && hqShineCandidate._h) {
          const oldAna = hqShineCandidate._h.analysis;
          const oldCou = hqShineCandidate._h.courage;
          hqShineCandidate._h.analysis = Math.min(96, oldAna + 14);
          hqShineCandidate._h.courage = Math.min(65, oldCou + 12);
          hqShineCandidate.trust = Math.min(100, (hqShineCandidate.trust || 65) + 12);
          hqShineCandidate.hqAwakened = true;
          addDebugLog('AI:AWAKEN', `適材適所覚醒: ${hqShineCandidate.name}(前線苦戦→本部配属) 分析:${oldAna}→${hqShineCandidate._h.analysis} / 胆力:${oldCou}→${hqShineCandidate._h.courage} / 信頼+12`);
          state.pendingDialogues.push({
            at: 6.5,
            off: hqShineCandidate,
            unitId: null,
            text: `司令官……前線では散々ダメ出しされてご迷惑をおかけしましたが、本部の仕事なら必ず期待に応えてみせます。今の僕なら頭が冴え渡っています！`,
            sev: 'intel'
          });
        }
        evs.push({ at: 112 + Math.floor(Math.random() * 18), type: 'suzuki_hq_shine_event' });
      }
      // OP-03 ご子息強制配属（およびHARDモードでご子息が最終戦まで居座っている場合）：権限剥奪(manual)しない限り暴走！
      if (stage.politicalRule === 'nepotism' || (isHardDiff && hqMap.fire && hqMap.fire.isNepotismSon)) {
        evs.push({ at: 52, type: 'nepotism_rogue_artillery' });
        evs.push({ at: 138, type: 'nepotism_rogue_charge' });
        evs.push({ at: 235, type: 'nepotism_steal_credit' });
      }
      // OP-06 首都最終防衛戦：空挺奇襲の20秒前に「野生の勘」事前フラグ → 本部空挺奇襲！
      if (stage.code === 'OP-06') {
        evs.push({ at: 135, type: 'hq_airborne_foreshadow_event' });
        evs.push({ at: 155, type: 'hq_airborne_raid_event' });
      }
      evs.sort((a, b) => a.at - b.at);
      return evs;
    })();

    // 性格の組み合わせに応じて動的に発生する掛け合い会話（今の編成に本当に該当ペアがいる会話だけを採用！）
    function scheduleBanter() {
      const aliveUnits = state.units.filter(u => u.alive);
      if (aliveUnits.length === 0) return;

      // 厳格マッチング（条件に合うキャラがいなければ null を返す＝無理に別性格の人に喋らせない！）
      const findField = (pred) => aliveUnits.find(u => pred(u.officer._h)) || null;
      const findHq = (pred) => state.hqOfficers.find(o => pred(o._h)) || null;

      const fPanic = findField(h => h.courage <= 40);
      const fOpt   = findField(h => h.optimism >= 72);
      const fAmb   = findField(h => h.ambition >= 75);
      const fCalm  = findField(h => h.courage >= 70 && h.analysis >= 68);
      const fRogue = findField(h => h.autonomy >= 72);
      const fSolid = findField(h => h.autonomy <= 50 && h.tactics >= 62 && h.courage >= 55 && h.analysis >= 55);
      const fAny1  = aliveUnits[0];
      const fAny2  = aliveUnits[1] || aliveUnits[0];

      const hElite = findHq(h => h.tactics >= 78 && h.optimism >= 58);
      const hIntel = findHq(h => h.analysis >= 75);
      const hRelax = findHq(h => h.optimism >= 72 && h.analysis <= 52);
      const hFire  = findHq(h => h.ambition >= 70);
      const hCalmHq = findHq(h => h.autonomy <= 65 && h.courage >= 55);
      const hSlow  = findHq(h => h.analysis >= 72 && (h.reflex || 50) <= 45);
      const hAny   = state.hqOfficers[0];

      // 現在のメンバー性格に合致する掛け合い候補だけをリストアップ
      const isFemaleName = (nameOrOff) => window.CIC.Personnel && window.CIC.Personnel.isFemaleOfficer
        ? window.CIC.Personnel.isFemaleOfficer(nameOrOff)
        : false;
      const candidates = [];
      const addIf = (id, cond, linesFn) => {
        if (cond && !state.usedBanterIds.has(id)) {
          candidates.push({ id: id, lines: linesFn() });
        }
      };

      addIf('panic_elite', fPanic && hElite, () => [
        { delay: 0, off: fPanic.officer, unitId: fPanic.id, text: `本部応答せよ！ 弾幕が激しくて頭も上げられません！ こっちの被害分かってますか！？`, sev: 'warn' },
        { delay: 2.2, off: hElite, text: `${fPanic.name}、泣き言を公用チャンネルに流すな。私が現場にいたならその程度で下がらんぞ。`, sev: 'intel' },
        { delay: 4.5, off: fPanic.officer, unitId: fPanic.id, text: isFemaleName(fPanic.officer)
          ? `安全な地下室でコーヒー飲みながら好き勝手言わないでください…！`
          : `安全な地下室でコーヒー飲みながら好き勝手言いやがって…！`, sev: 'warn' }
      ]);

      addIf('opt_fire_intel', fOpt && hFire && hIntel, () => [
        { delay: 0, off: fOpt.officer, unitId: fOpt.id, text: `弾薬残量？ 足りなきゃ銃剣でも押し切りますよ！ 『無理』は嘘つきの言葉ですからね！`, sev: 'intel' },
        { delay: 2.3, off: hFire, text: hFire.isNepotismSon
          ? `ハハッ、頼もしいっすね${fOpt.officer.name}！ 景気づけに花火が欲しけりゃいつでも呼んでくださいよ♪`
          : `ハハッ、頼もしいな${fOpt.officer.name}！ 景気づけに砲撃が欲しけりゃいつでも呼んでくれ！`, sev: 'intel' },
        { delay: 4.6, off: hIntel, text: `……二人とも楽観的すぎて胃が痛いです司令官。実戦データの裏取りを忘れずに。`, sev: 'intel' }
      ]);

      addIf('amb_relax', fAmb && hRelax, () => [
        { delay: 0, off: fAmb.officer, unitId: fAmb.id, text: `おい本部！ 正面の敵は俺が全部食って大手柄にしてやる！ 邪魔すんなよ！`, sev: 'intel' },
        { delay: 2.4, off: hRelax, text: `まあまあ${fAmb.officer.name}、あんまり飛ばすと戦後の報告書まとめるこっちが大変なんだからさ〜`, sev: 'intel' },
        { delay: 4.6, off: fAmb.officer, unitId: fAmb.id, text: `お前らの書類仕事のために戦ってるんじゃねえ！ 戦果が欲しけりゃ弾を回せ！`, sev: 'warn' }
      ]);

      addIf('calm_elite', fCalm && hElite, () => [
        { delay: 0, off: fCalm.officer, unitId: fCalm.id, text: `……敵車両の進路、データ送信完了。以上。`, sev: 'normal' },
        { delay: 2.1, off: hElite, text: `もう少し状況のニュアンスを言葉で報告できんのか、${fCalm.officer.name}。`, sev: 'normal' },
        { delay: 4.2, off: fCalm.officer, unitId: fCalm.id, text: `必要な数値と座標は全部送りました。感情論は不要です。読んでください。`, sev: 'intel' }
      ]);

      // 野心が低い（<=60）かつ事なかれ高楽観でない隊員の中から、野心が低いほど選ばれやすい重み付き確率でツッコミ役を選出
      const pickLowAmbitionField = () => {
        const list = aliveUnits.filter(u => u.officer._h.ambition <= 60 && u.officer._h.optimism < 68).sort((a, b) => a.officer._h.ambition - b.officer._h.ambition);
        if (list.length === 0) return null;
        const weights = list.map(u => Math.max(5, 70 - u.officer._h.ambition));
        const totalW = weights.reduce((a, b) => a + b, 0);
        let r = Math.random() * totalW;
        for (let i = 0; i < list.length; i++) {
          r -= weights[i];
          if (r <= 0) return list[i];
        }
        return list[0];
      };
      const fLowAmb = pickLowAmbitionField();

      addIf('rogue_fire', fRogue && hCalmHq, () => {
        const stopLine = isFemaleName(hCalmHq.name)
          ? `ちょっと待ってください${fRogue.officer.name}！ 味方が近くにいるかもしれないんです、勝手な発砲はやめてください！`
          : `おいおい待て${fRogue.officer.name}！ 味方が近くにいるかもしれないんだ、勝手な発砲はやめろ！`;
        return [
          { delay: 0, off: fRogue.officer, unitId: fRogue.id, text: `照準は完了してる！ 許可が降りないなら俺の判断で撃っちまうぞ！`, sev: 'warn' },
          { delay: 2.2, off: hCalmHq, text: stopLine, sev: 'warn' },
          { delay: 4.4, off: fRogue.officer, unitId: fRogue.id, text: `チッ…本部は手続きばかりで日が暮れるぜ。`, sev: 'normal' }
        ];
      });

      addIf('amb_hq_field', stage.code !== 'OP-06' && hFire && fLowAmb, () => {
        const lowFem = isFemaleName(fLowAmb.officer);
        const cutInLine = lowFem
          ? `（割り込み）聞こえていますよ${hFire.name}、現場の命を出世の踏み台みたいに言わないでください……！`
          : `（割り込み）おい${hFire.name}、現場の命を出世の踏み台みたいに言うなよ……！`;
        const fireBoast = hFire.isNepotismSon
          ? `司令官〜、この調子で派手な戦果を積み上げれば、軍団司令部からの次期昇進・人事査定は間違いなくトップ評価っすよ〜♪`
          : (isFemaleName(hFire)
            ? `司令官、この調子で派手な戦果を積み上げれば、軍団司令部からの次期昇進・人事査定は間違いなくトップ評価ですよ！`
            : `司令官、この調子で派手な戦果を積み上げれば、軍団司令部からの次期昇進・人事査定は間違いなくトップ評価ですぞ！`);
        const lines = [
          { delay: 0, off: hFire, text: fireBoast, sev: 'intel' },
          { delay: 2.3, off: fLowAmb.officer, unitId: fLowAmb.id, text: cutInLine, sev: 'warn' }
        ];
        // 別の中隊に事なかれ／体制寄り（非反骨＝低独断かつ高楽観or高野心）がいれば3人目として割り込ませる！
        const fenceSitter = aliveUnits.find(u => u.id !== fLowAmb.id && u.officer._h.autonomy <= 55 && (u.officer._h.optimism >= 62 || u.officer._h.ambition >= 65));
        if (fenceSitter) {
          const fsFem = isFemaleName(fenceSitter.officer);
          const fsLine = fsFem
            ? `まあまあ${fLowAmb.officer.name}、上層部の意向もありますし、波風立てずにやりましょうよ……`
            : `まあまあ${fLowAmb.officer.name}、政府や上層部の言うことだからさ〜、波風立てずにやろうぜ。`;
          const retortLine = lowFem ? `あなた、どっちの味方なんですか！！` : `お前どっちの味方だよ！！`;
          lines.push({ delay: 4.5, off: fenceSitter.officer, unitId: fenceSitter.id, text: fsLine, sev: 'intel' });
          lines.push({ delay: 6.7, off: fLowAmb.officer, unitId: fLowAmb.id, text: retortLine, sev: 'warn' });
        }
        return lines;
      });

      addIf('solid_intel', fSolid && hIntel, () => [
        { delay: 0, off: fSolid.officer, unitId: fSolid.id, text: `${fSolid.name}より本部へ。防衛ラインは維持していますが、予備隊の残数に留意願います。`, sev: 'intel' },
        { delay: 2.3, off: hIntel, text: `了解しました${fSolid.officer.name}。的確な報告助かります、他の中隊も見習ってほしいですね。`, sev: 'intel' }
      ]);

      addIf('relax_intel', hRelax && hRelax.slotId === 'ew' && hIntel, () => [
        { delay: 0, off: hRelax, text: `いや〜今日のレーダー、雲のせいかやけにノイズが多いですねぇ。コーヒーもう一杯いれてこようかな。`, sev: 'intel' },
        { delay: 2.2, off: hIntel, text: `${hRelax.name}！ それノイズじゃなくて敵の電子妨害かもしれません！ ちゃんと波形を見てください！`, sev: 'warn' },
        { delay: 4.5, off: hRelax, text: `はいはい、怖い怖い。真面目すぎると早死にするよ〜？`, sev: 'intel' }
      ]);

      addIf('elite_solid', stage.code !== 'OP-06' && hElite && fSolid, () => [
        { delay: 0, off: hElite, text: `司令官、今回の戦果次第では軍団司令部からの次期予算査定が変わります。綺麗事より数字を取りに行きましょう。`, sev: 'intel' },
        { delay: 2.5, off: fSolid.officer, unitId: fSolid.id, text: `（割り込み）聞こえていますよ参謀。現場の命を査定の数字と一緒にしないでください。`, sev: 'warn' }
      ]);

      addIf('panic_calm', fPanic && fCalm, () => [
        { delay: 0, off: fPanic.officer, unitId: fPanic.id, text: `す、すみません！ さっきの敵影、木立の影を見間違えたかもしれません…いや、でも確かに動いた気が！`, sev: 'normal' },
        { delay: 2.4, off: fCalm.officer, unitId: fCalm.id, text: isFemaleName(fCalm.officer)
          ? `${fPanic.name}、深呼吸してください。熱源反応がないならただの風です。`
          : `${fPanic.name}、深呼吸しろ。熱源反応がないならただの風だ。`, sev: 'intel' }
      ]);

      addIf('panic_opt', fPanic && fOpt, () => [
        { delay: 0, off: fPanic.officer, unitId: fPanic.id, text: `もうダメだ、敵の数が多すぎます…！ 応援はいつ来るんですか！？`, sev: 'warn' },
        { delay: 2.2, off: fOpt.officer, unitId: fOpt.id, text: `何言ってんだ${fPanic.officer.name}！ 敵が多いってことは、撃てば必ず当たるってことだぞ！ 気合いだ気合い！`, sev: 'normal' },
        { delay: 4.4, off: fPanic.officer, unitId: fPanic.id, text: `精神論で戦車の砲弾は止まらないんですよぉ！！`, sev: 'warn' }
      ]);

      addIf('slow_elite', hSlow && hElite, () => [
        { delay: 0, off: hElite, text: `${hSlow.name}、さっきの敵編成の解析はまだか？ 戦場は待ってくれんぞ！`, sev: 'warn' },
        { delay: 2.6, off: hSlow, text: `……少し待ってください。今、3つの可能性を同時に検証しているところです。雑な結論を出す方が危険ですので。`, sev: 'intel' },
        { delay: 4.8, off: hElite, text: `ちっ、これだから研究者気質は…。`, sev: 'normal' }
      ]);

      const campSeenBanters = (campaign && Array.isArray(campaign.seenBanterIds)) ? campaign.seenBanterIds : [];
      addIf('slow_relax', !isPractice && hSlow && hRelax, () => {
        const alreadySeen = campSeenBanters.includes('slow_relax');
        if (alreadySeen) {
          return [
            { delay: 0, off: hSlow, text: `……また前回の作戦と同じ電子欺瞞ノイズが出ていますね。敵の電子戦部隊、手口がワンパターンです。`, sev: 'intel' },
            { delay: 2.4, off: hRelax, text: `はいはい、詳しい人がいて助かりますよ〜。こっちはコーヒー飲んで待ってますね！`, sev: 'intel' }
          ];
        }
        return [
          { delay: 0, off: hSlow, text: `……うーん、さっきの通信のノイズ波形、どこかで見た覚えがあるんですよね……。`, sev: 'intel' },
          { delay: 2.4, off: hRelax, text: `考えすぎだって〜。戦が終わったら美味い飯でも食いに行こうよ！`, sev: 'intel' },
          { delay: 4.6, off: hSlow, text: `いえ、思い出しました。これ、前任地で食らった敵の電子欺瞞パターンに酷似しています。`, sev: 'intel' }
        ];
      });

      addIf('calm_slow', fCalm && hSlow, () => [
        { delay: 0, off: fCalm.officer, unitId: fCalm.id, text: `${hSlow.name}、さっき送った生データ、見てもらえたか。`, sev: 'normal' },
        { delay: 2.5, off: hSlow, text: `……はい、今ようやく精査が終わりました。${fCalm.officer.name}の報告はいつもブレがなくて助かります。`, sev: 'intel' }
      ]);

      addIf('amb_rogue', fAmb && fRogue && fAmb.id !== fRogue.id, () => [
        { delay: 0, off: fAmb.officer, unitId: fAmb.id, text: `おい${fRogue.officer.name}、こっちの獲物に横から砲弾を落とすなよ！ 戦果が被るだろうが！`, sev: 'normal' },
        { delay: 2.3, off: fRogue.officer, unitId: fRogue.id, text: `先に撃ち抜いたもん勝ちだろ！ 文句があるなら俺より速く撃て！`, sev: 'normal' }
      ]);

      // ─── 新規バリエーション掛け合い8本（人事査定・兵科対立・学歴/反射差・内通匂わせ）───
      const fArty = aliveUnits.find(u => u.classId === 'artillery') || null;
      const fFront = aliveUnits.find(u => u.classId !== 'artillery' && !u.isSupport) || null;
      const fTank = aliveUnits.find(u => u.classId === 'tank') || null;
      const fSupply = aliveUnits.find(u => u.isSupport === 'supply') || null;
      const fRadar = aliveUnits.find(u => u.isSupport === 'radar') || null;
      const fRough = aliveUnits.find(u => u.officer.bio && u.officer.bio.academy && u.officer.bio.academy.includes('叩き上げ')) || null;
      const fTopGrad = aliveUnits.find(u => u.officer.bio && u.officer.bio.academy && u.officer.bio.academy.includes('首席') && u.officer._h && u.officer._h.courage <= 45) || null;
      // 内通者ピックアップ用ヘルパー（Lv.2強内通者はLv.1の3倍の重みで選ばれる＝基本はLv.2が目立ち、たまにLv.1も「ん？」と1回だけ顔を出す！）
      const pickWeightedMole = (list) => {
        const moles = list.filter(x => x && ((x.off ? x.off.moleLevel : x.moleLevel) || 0) >= 1);
        if (moles.length === 0) return null;
        if (moles.length === 1) return moles[0];
        let totalW = 0;
        const weights = moles.map(x => {
          const ml = (x.off ? x.off.moleLevel : x.moleLevel) || 1;
          const w = ml >= 2 ? 3 : 1;
          totalW += w;
          return w;
        });
        let r = Math.random() * totalW;
        for (let wi = 0; wi < moles.length; wi++) {
          r -= weights[wi];
          if (r <= 0) return moles[wi];
        }
        return moles[moles.length - 1];
      };
      const fMole = pickWeightedMole(aliveUnits.map(u => ({ off: u.officer, unit: u })));
      const fMoleUnit = fMole ? fMole.unit : null;
      const hSnap = findHq(h => (h.reflex || 50) >= 74);

      // ① 査定へのボヤキ（OP-02以降：野心家 × 冷静派）
      addIf('banter_appraisal_gripe', !isPractice && fAmb && fCalm && fAmb.id !== fCalm.id, () => [
        { delay: 0, off: fAmb.officer, unitId: fAmb.id, text: `おい、前回の人事査定見たか？ あんだけ撃破してるのに納得いかねぇぞ！`, sev: 'intel' },
        { delay: 2.4, off: fCalm.officer, unitId: fCalm.id, text: `公用チャンネルで査定の愚痴を流さないでください。司令官も聞いていますよ。`, sev: 'intel' }
      ]);

      // ② メシ・予算の使い道論争（楽観派 × 厳格エリート ※特上レーション実施済みなら矛盾するので出さない）
      const hasRationUpgrade = !!(campaign && campaign.moraleBoosted && campaign.lastWelfareType === 'ration');
      addIf('banter_ration_budget', !hasRationUpgrade && fOpt && hElite, () => [
        { delay: 0, off: fOpt.officer, unitId: fOpt.id, text: `次の休養、司令官に特上レーション頼みません？ 今の乾パン硬すぎっすよ〜！`, sev: 'intel' },
        { delay: 2.3, off: hElite, text: `貴様、戦場で飯の話をするな！ 予算はすべて徹甲弾と装甲強化に回すべきだ！`, sev: 'intel' }
      ]);

      // ③ 自走砲の頭上スレスレ援護（前線 × 自走砲）
      addIf('banter_arty_overhead', fFront && fArty && fFront.id !== fArty.id, () => [
        { delay: 0, off: fFront.officer, unitId: fFront.id, text: `おい${fArty.name}！ さっきの援護砲撃、頭上ギリギリをかすめて行ったぞ！ もう少し奥に落とせ！`, sev: 'intel' },
        { delay: 2.3, off: fArty.officer, unitId: fArty.id, text: `当たってねえなら文句言うな！ ギリギリまで寄せてやってんだから感謝しろよ！`, sev: 'intel' }
      ]);

      // ④ 戦車（大飯食らい）への兵站クレーム（補給車 × 戦車 ＋ 内通者が別隊にいる時はさりげない「節約っぷり」匂わせ！）
      addIf('banter_supply_tank', fSupply && fTank && fSupply.id !== fTank.id, () => {
        const lines = [
          { delay: 0, off: fSupply.officer, unitId: fSupply.id, text: `${fTank.name}、弾と燃料の消費ペースが異常です！ うちは移動コンビニじゃないんですよ！`, sev: 'intel' },
          { delay: 2.4, off: fTank.officer, unitId: fTank.id, text: `うるせぇ、デカい砲積んでんだから食うのは当たり前だ！ とにかく早く持ってこい！`, sev: 'intel' }
        ];
        if (!isPractice && fMoleUnit && fMoleUnit.id !== fTank.id && fMoleUnit.id !== fSupply.id) {
          lines.push({
            delay: 4.8,
            off: fSupply.officer,
            unitId: fSupply.id,
            text: `まあ、${fMoleUnit.name}（${fMoleUnit.officer.name}）の節約っぷりを少しは見習ってほしいものですけどね。`,
            sev: 'intel'
          });
        }
        return lines;
      });

      // ⑤ レーダー車の冷静な鹿ツッコミ（パニック系 × 高分析レーダー車 ＋ 内通者レーダー車なら12秒後に本物の敵が接近！）
      addIf('banter_radar_deer', fPanic && fRadar && fRadar.officer._h.analysis >= 55 && fPanic.id !== fRadar.id, () => {
        const isRadarMole = !isPractice && (fRadar.officer.moleLevel || 0) >= 1;
        const lines = [
          { delay: 0, off: fPanic.officer, unitId: fPanic.id, text: `本部！ 目の前の森に敵の伏兵が潜んでる気がします！ 何か動きました！！`, sev: 'warn' },
          { delay: 2.4, off: fRadar.officer, unitId: fRadar.id, text: `こちら${fRadar.name}。光学・熱源センサーで確認しましたが、鹿の群れ3頭のみです。落ち着いてください。`, sev: 'intel' }
        ];
        if (isRadarMole) {
          const panicSecId = fPanic.targetSectorId;
          lines.push({
            delay: 12.0,
            off: null,
            text: null,
            onTrigger: () => {
              const aliveE = state.enemies.filter(e => e.alive && e.targetSectorId !== 'hq');
              if (aliveE.length > 0 && panicSecId && panicSecId !== 'hq') {
                const shifted = aliveE[Math.floor(Math.random() * aliveE.length)];
                shifted.targetSectorId = panicSecId;
                addDebugLog('AI:MOLE', `鹿誤魔化し連動: 内通レーダー車(${fRadar.officer.name})が鹿と報告した12秒後、敵${shifted.label}が${fPanic.name}方面(${panicSecId})へ接近！`);
              }
            }
          });
        }
        return lines;
      });

      // ⑥ 叩き上げ vs 士官学校首席（学歴ギャップ）
      addIf('banter_academy_clash', fRough && fTopGrad && fRough.id !== fTopGrad.id, () => [
        { delay: 0, off: fRough.officer, unitId: fRough.id, text: `机上の戦術論はもういいんだよ首席殿！ 弾が飛んでくる実戦じゃ教科書の3ページ目すら役に立たねえ！`, sev: 'intel' },
        { delay: 2.5, off: fTopGrad.officer, unitId: fTopGrad.id, text: `っ、基礎理論を軽視するから隊列が乱れるんです！ 僕だって計算通りに行けば……！`, sev: 'warn' }
      ]);

      // ⑦ 即断派 vs 熟考派のスピード論争（＋冷静実務派の「0秒で80点」論 ＆ 暗に沈黙する内通者へ刺さる締め！）
      const fSnap = aliveUnits.find(u => !u.officer.isNepotismSon && u.officer._h && (u.officer._h.reflex || 50) >= 74 && u.officer._h.courage >= 68) || null;
      const snapActor = hSnap ? { off: hSnap, unitId: null } : (fSnap ? { off: fSnap.officer, unitId: fSnap.id } : null);
      addIf('banter_speed_vs_think', snapActor && hSlow && snapActor.off.id !== hSlow.id, () => {
        const snapFem = isFemaleName(snapActor.off);
        const lines = [
          {
            delay: 0,
            off: snapActor.off,
            unitId: snapActor.unitId,
            text: snapFem
              ? `ねえ${hSlow.name}、さっきの件まだ決まらないんですか？ 考えている間に敵が抜けてきますよ！`
              : `おい${hSlow.name}、さっきの件まだ決まらないのか？ 考えている間に敵が抜けてくるぞ！`,
            sev: 'intel'
          },
          {
            delay: 2.4,
            off: hSlow,
            unitId: null,
            text: `3秒考えれば防げるミスを、急いで踏む方がよほど時間の無駄です。`,
            sev: 'intel'
          }
        ];
        // 3人目：冷静で前線適性が高い実務派（橘凛・清水沙織・山崎哲也など）が「0秒で80点／時と場合／何も言わないのが最悪」と本質を突く！
        const usedStIds = new Set([snapActor.off.id, hSlow.id]);
        const allActorsSt = aliveUnits.map(u => ({ off: u.officer, unitId: u.id })).concat(state.hqOfficers.map(o => ({ off: o, unitId: null })));
        const calmFront = allActorsSt.find(x =>
          !usedStIds.has(x.off.id) && (x.off.moleLevel || 0) === 0 && !x.off.isNepotismSon && x.off._h &&
          x.off._h.tactics >= 70 && x.off._h.courage >= 65 && x.off._h.analysis >= 65
        ) || null;
        let nextDelay = 4.9;
        if (calmFront) {
          usedStIds.add(calmFront.off.id);
          const cfFem = isFemaleName(calmFront.off);
          lines.push({
            delay: nextDelay,
            off: calmFront.off,
            unitId: calmFront.unitId,
            text: cfFem
              ? `……その3秒で部下が死ぬことを考えれば、3秒で100点を出すだけでなく、0秒で80点を出さなきゃいけない時もあります。早いか遅いかじゃなく、時と場合ですよ。`
              : `……その3秒で部下が死ぬことを考えれば、3秒で100点を出すだけでなく、0秒で80点を出さなきゃならん時もある。早いか遅いかじゃなく、時と場合だ。`,
            sev: 'intel'
          });
          nextDelay += 2.8;
          lines.push({
            delay: nextDelay,
            off: calmFront.off,
            unitId: calmFront.unitId,
            text: cfFem
              ? `ただ……意見が割れている横で何も言わず、当たり障りのないことしか言わないのが一番最悪ですけどね。`
              : `ただ……こういう時に自分の意見も出さず、何も言わないのが一番最悪なんだよな。`,
            sev: 'intel'
          });
          nextDelay += 2.6;
        }
        // 4人目：内通者がいればまさに「当たり障りのない返事」で墓穴（伏線）を掘り、いなければ楽観派がズレたツッコミ！
        const anyMoleSt = !isPractice ? pickWeightedMole(allActorsSt.filter(x => !usedStIds.has(x.off.id))) : null;
        const anyOptSt = allActorsSt.find(x => !usedStIds.has(x.off.id) && (x.off.moleLevel || 0) === 0 && !x.off.isNepotismSon && x.off._h && x.off._h.optimism >= 72 && x.off._h.analysis <= 55) || null;
        if (anyMoleSt && (!anyOptSt || Math.random() < 0.72)) {
          lines.push({
            delay: nextDelay,
            off: anyMoleSt.off,
            unitId: anyMoleSt.unitId,
            text: `……まあまあ、皆さん熱くならずに。それぞれ長所があるんですから、うまく噛み合えばそれでいいじゃないですか。`,
            sev: 'intel'
          });
        } else if (anyOptSt) {
          lines.push({
            delay: nextDelay,
            off: anyOptSt.off,
            unitId: anyOptSt.unitId,
            text: `えっ、今のって俺のことっすか！？ いや俺はほら、現場の空気を和ませる担当なんで〜！`,
            sev: 'intel'
          });
        }
        return lines;
      });

      // ⑦-2 先走り・野心家の火力参謀（伊達正人など：高野心×高独断×高反射）のキャラ立ち掛け合い
      const hProactive = state.hqOfficers.find(o => !o.isNepotismSon && o.slotId === 'fire' && o._h && o._h.ambition >= 75 && (o._h.reflex || 50) >= 75);
      addIf('banter_date_proactive', hProactive && hIntel && hProactive.id !== hIntel.id, () => [
        { delay: 0, off: hProactive, text: `司令官の手間を省くため、次の弾幕座標と補給ルートは俺の方で先回りして組んでおきましたよ！ 善は急げですからね！`, sev: 'intel' },
        { delay: 2.4, off: hIntel, text: `ちょっと${hProactive.name}、確認前に勝手に話を進めないでください……早とちりで誤射したらどうするんですか。`, sev: 'warn' },
        { delay: 4.6, off: hProactive, text: `ハハッ、結果さえ出せば上層部も文句は言いませんって！ 任せてくださいよ司令官！`, sev: 'intel' }
      ]);

      // ⑦-3 ゴマすり参謀（本部勤務：高野心×低独断、または内通者 ※低胆力首席の鈴木翔太は除外！）
      const hFlatter = state.hqOfficers.find(o => !o.isNepotismSon && o._h && ((o._h.ambition >= 65 && o._h.autonomy <= 55) || (o.moleLevel || 0) >= 1) && !(o.bio && o.bio.academy && o.bio.academy.includes('首席') && o._h.courage <= 45));
      const hCritic = (hIntel && (!hFlatter || hIntel.id !== hFlatter.id)) ? hIntel : ((hElite && (!hFlatter || hElite.id !== hFlatter.id)) ? hElite : null);
      addIf('banter_hq_souvenir', hFlatter && hCritic, () => {
        const flFem = isFemaleName(hFlatter);
        const isFlatterMole = (hFlatter.moleLevel || 0) >= 1;
        const giftLine = isFlatterMole
          ? `司令官、先日のお土産をデスクに置いておきました。休憩時間にでもぜひ召し上がってください。`
          : (flFem
            ? `あ、司令官！ 先日休暇で旅行に行った時のお土産、デスクに置いておきましたからね♪ ぜひ召し上がってください！（※小声：今度の査定もよろしくお願いしますね）`
            : `あ、司令官！ 先日旅行に行った時のお土産、デスクに置いておきましたからね〜！ ぜひ召し上がってください！（※小声：今度の査定もよろしくお願いしますね♪）`);
        if (stage.id >= 3 && stage.id <= 5) {
          const replyLine = isFlatterMole
            ? `古い在庫が売店で安く出ていたんですよ。賞味期限は大丈夫ですので。`
            : `えっ、そうなんですか！ 食べられなくなると困りますね〜！`;
          return [
            { delay: 0, off: hFlatter, text: giftLine, sev: 'intel' },
            { delay: 2.5, off: hCritic, text: `あれ、${hFlatter.name}、これ国境沿いの名物ですね。`, sev: 'intel' },
            { delay: 4.9, off: hFlatter, text: replyLine, sev: 'intel' }
          ];
        }
        const criticLine = (hCritic === hElite)
          ? `貴様、作戦中の司令室で土産話とゴマすりをするな！！ 仕事で評価を勝ち取れ！`
          : `……司令官、こういうのを公私混同と言います。一応ログに記録しておきますね。`;
        return [
          { delay: 0, off: hFlatter, text: giftLine, sev: 'intel' },
          { delay: 2.5, off: hCritic, text: criticLine, sev: 'intel' }
        ];
      });

      // ⑦-4 高級コーヒーの無邪気な質問（OP-03〜05：後から見返すと「ああ」となるさりげない伏線＆無実野心家のミスリード！）
      const coffeeAsker = fOpt ? { off: fOpt.officer, unitId: fOpt.id } : (hRelax ? { off: hRelax, unitId: null } : null);
      const allCoffeeTargets = state.hqOfficers.map(o => ({ off: o, unitId: null })).concat(aliveUnits.map(u => ({ off: u.officer, unitId: u.id })))
        .filter(x => coffeeAsker && x.off.id !== coffeeAsker.off.id && !x.off.isNepotismSon && x.off._h);
      const coffeeMole = pickWeightedMole(allCoffeeTargets);
      const coffeeAmb = allCoffeeTargets.find(x => (x.off.moleLevel || 0) === 0 && x.off._h.ambition >= 78) || null;
      const coffeeTarget = (coffeeMole && coffeeAmb) ? (Math.random() < 0.65 ? coffeeMole : coffeeAmb) : (coffeeMole || coffeeAmb);
      addIf('banter_luxury_coffee', stage.id >= 3 && stage.id <= 5 && coffeeAsker && coffeeTarget, () => {
        const isTargetMole = (coffeeTarget.off.moleLevel || 0) >= 1;
        return [
          {
            delay: 0,
            off: coffeeAsker.off,
            unitId: coffeeAsker.unitId,
            text: `そういえば${coffeeTarget.off.name}さん、休憩所で飲んでた首都の高級銘柄コーヒー、どこで手に入れたんすか？ めっちゃいい匂いしてましたよ〜！`,
            sev: 'intel'
          },
          {
            delay: 2.5,
            off: coffeeTarget.off,
            unitId: coffeeTarget.unitId,
            text: isTargetMole
              ? `実家からの仕送りですよ。大したものじゃありません。`
              : `フン、上層部の知り合いからの贈答品だよ。実績の差だな！`,
            sev: 'intel'
          }
        ];
      });

      addIf('banter_hq_flatter', hFlatter && (fAmb || fCalm), () => {
        const flFem = isFemaleName(hFlatter);
        const flatLine = flFem
          ? `いや〜それにしても司令官、今日の指揮のキレ、本当にお見事ですね！ さすが上層部からも一目置かれる名将は違います！`
          : `いや〜それにしても司令官、今日の指揮のキレ、最高にカッコいいっすね！ さすが上層部からも一目置かれる名将は違いますよ〜！`;
        const cutU = fAmb || fCalm;
        const cutLine = fAmb
          ? `おい本部、公用回線で気持ち悪いヨイショを垂れ流すんじゃねえ！！`
          : `……本部の私語が前線の戦術回線に漏れています。マイクを切ってください。`;
        return [
          { delay: 0, off: hFlatter, text: flatLine, sev: 'intel' },
          { delay: 2.5, off: cutU.officer, unitId: cutU.id, text: cutLine, sev: 'intel' }
        ];
      });

      // ⑦-5 幕末IF・世界線雑談（OP-02〜05：明治革命で律令・朝廷・古文書を廃棄した歴史の「もしも」）
      const bAsker = hRelax ? { off: hRelax, unitId: null } : (fOpt ? { off: fOpt.officer, unitId: fOpt.id } : null);
      const bHist = (hIntel && (!bAsker || hIntel.id !== bAsker.off.id)) ? { off: hIntel, unitId: null } : null;
      const bPunch = aliveUnits.find(u => (!bAsker || u.officer.id !== bAsker.off.id) && (!bHist || u.officer.id !== bHist.off.id));
      addIf('banter_bakumatsu_if', stage.id >= 2 && stage.id <= 5 && bAsker && bHist && bPunch, () => {
        const pFem = isFemaleName(bPunch.officer);
        return [
          {
            delay: 0,
            off: bAsker.off,
            unitId: bAsker.unitId,
            text: `そういえばこないだの歴史番組でやってたんすけど、150年前の明治革命のころ、「古い律令制も朝廷も捨てずに、そのままアップデートして近代化しよう」って本気で考えた大老がいたらしいっすよ？`,
            sev: 'intel'
          },
          {
            delay: 2.8,
            off: bHist.off,
            unitId: bHist.unitId,
            text: `……もっとも、保管費削減で明治以前の古文書も廃棄された今となっては、漢文を読める人間すらほとんど残っていませんが。もしそちらの道を選んでいたら、今のような支持率だのSNS炎上だのの電話攻撃はなかったのかもしれませんね。`,
            sev: 'intel'
          },
          {
            delay: 5.6,
            off: bPunch.officer,
            unitId: bPunch.id,
            text: pFem
              ? `いや、代わりに筆で漢文の稟議書を書かされていたんじゃないですかね……どっちにしろ現場が苦労するのは同じですよ。`
              : `いや、代わりに筆で漢文の稟議書を書かされてたんじゃないか……どっちにしろ現場が苦労するのは同じだよな。`,
            sev: 'intel'
          }
        ];
      });

      // ⑦-6 ポピュリズム個人主義社会の日常雑談（OP-02〜05：15歳自由改姓・社会契約負債・逃げられない現場）
      addIf('banter_populism_life', stage.id >= 2 && stage.id <= 5 && bAsker && bHist && bPunch, () => {
        const pFem = isFemaleName(bPunch.officer);
        return [
          {
            delay: 0,
            off: bAsker.off,
            unitId: bAsker.unitId,
            text: `そういえば俺、15歳で住民票の苗字を登録するとき電子約款なんて1行も読まずに「同意」押したんすよね〜！ まあ公立大のCIC語課程もラクだったし、ノリっすよノリ！`,
            sev: 'intel'
          },
          {
            delay: 2.8,
            off: bHist.off,
            unitId: bHist.unitId,
            text: `……私は隅々まで読みましたよ。拒否すれば15歳に払えるはずもない公教育費と生涯福祉費を一括請求される『社会契約負債』の約款ですから、結局押すしかなかったんです。最初から詰んでいるんですよ、この連邦は。`,
            sev: 'intel'
          },
          {
            delay: 5.6,
            off: bPunch.officer,
            unitId: bPunch.id,
            text: pFem
              ? `国外へ逃げる道すら借金で塞がれているわけですね……。どうせ選挙前の給付金と人気取りしか頭にない連中が作った制度です、私たちは目の前の戦線を守るだけです。`
              : `国外へ逃げる道すら借金で塞がれてるってわけか……。どうせ選挙前の給付金と人気取りしか頭にねえ連中が作った制度だ、俺たちは目の前の戦線を守るだけだな。`,
            sev: 'intel'
          }
        ];
      });

      // ⑦-7 教育格差の日常雑談（OP-02〜05：公立大CIC語課程 vs 私立大仏英課程 vs 陸軍士官学校特待）
      const allEduActors = state.hqOfficers.map(o => ({ off: o, unitId: null })).concat(aliveUnits.map(u => ({ off: u.officer, unitId: u.id })))
        .filter(x => x.off && !x.off.isNepotismSon && x.off.bio && x.off.bio.academy);
      const eduPub = allEduActors.find(x => x.off.bio.academy.includes('公立大'));
      const eduPriv = allEduActors.find(x => x.off.bio.academy.includes('私立大') && (!eduPub || x.off.id !== eduPub.off.id));
      const eduAcad = allEduActors.find(x => x.off.bio.academy.includes('陸軍士官学校') && (!eduPub || x.off.id !== eduPub.off.id) && (!eduPriv || x.off.id !== eduPriv.off.id));
      addIf('banter_edu_gap', stage.id >= 2 && stage.id <= 5 && eduPub && eduPriv && eduAcad, () => {
        const pubFem = isFemaleName(eduPub.off);
        const privFem = isFemaleName(eduPriv.off);
        return [
          {
            delay: 0,
            off: eduPub.off,
            unitId: eduPub.unitId,
            text: pubFem
              ? `そういえば私の出た公立大のCIC語課程なんて、授業中ずっと雑談してても落第ゼロで楽勝でしたよ〜♪ 卒業免状代だけ払えばOKですし！`
              : `いや〜俺の出た公立大のCIC語課程なんて、授業中ずっと雑談してても落第ゼロで楽勝だったんすよね〜！ 卒業免状代だけ払えばOKだし！`,
            sev: 'intel'
          },
          {
            delay: 2.8,
            off: eduPriv.off,
            unitId: eduPriv.unitId,
            text: privFem
              ? `うらやましくありませんよ！ 私は私立大だったので仏語と英語でちゃんと授業はありましたが、授業料が死ぬほど高くて本当に大変だったんですから！`
              : `うらやましくねえよ！ こっちは私立大だったから仏語と英語でちゃんと授業はあったけど、授業料が死ぬほど高くて地獄を見たんだぞ！`,
            sev: 'intel'
          },
          {
            delay: 5.6,
            off: eduAcad.off,
            unitId: eduAcad.unitId,
            text: `……学級崩壊した公立を避けるには高額な私立か、士官学校の特待枠に潜り込むしかない。これが平等を謳う連邦の現実ですからね。`,
            sev: 'intel'
          }
        ];
      });

      // ⑦-8 国際ランキング最上位＆「世界で最も清廉な契約国家」の闇（OP-03〜05：優等生/楽観派 × 情報分析官 × 叩き上げ/現場実務派）
      const rankAsker = fTopGrad ? { off: fTopGrad.officer, unitId: fTopGrad.id, isTopGrad: true } : (bAsker ? { off: bAsker.off, unitId: bAsker.unitId, isTopGrad: false } : null);
      const rankIntel = (hIntel && (!rankAsker || hIntel.id !== rankAsker.off.id)) ? { off: hIntel, unitId: null } : null;
      const rankPunchUnit = (fRough && (!rankAsker || fRough.officer.id !== rankAsker.off.id) && (!rankIntel || fRough.officer.id !== rankIntel.off.id))
        ? fRough
        : aliveUnits.find(u => (!rankAsker || u.officer.id !== rankAsker.off.id) && (!rankIntel || u.officer.id !== rankIntel.off.id));
      addIf('banter_clean_ranking', stage.id >= 3 && stage.id <= 5 && rankAsker && rankIntel && rankPunchUnit, () => {
        const askFem = isFemaleName(rankAsker.off);
        const punchFem = isFemaleName(rankPunchUnit.officer);
        const askLine = rankAsker.isTopGrad
          ? `……国際機関やNGOが毎年発表する世界ランキングでも常に最上位で、『世界で最も清廉な契約国家』って学校で習ったんですけどねぇ……今のこの上層部のコネやら政治介入、一体何なんですか……`
          : (askFem
            ? `そういえば、国際機関やNGOが毎年発表する世界ランキングでも常に最上位で、『世界で最も清廉な契約国家』って学校で習ったんですけどねぇ……現場のこの有様、どうなってるんでしょう？`
            : `いや〜、国際機関やNGOが毎年発表する世界ランキングでも常に最上位で、『世界で最も清廉な契約国家』って学校で習ったんすけどねぇ……現場のこの有様、どうなってんすか？`);
        return [
          {
            delay: 0,
            off: rankAsker.off,
            unitId: rankAsker.unitId,
            text: askLine,
            sev: 'intel'
          },
          {
            delay: 2.8,
            off: rankIntel.off,
            unitId: rankIntel.unitId,
            text: `……多国籍資本の免税ロビーも寄付金コネも『合法な契約』扱いで違法腐敗に計上されませんし、採点する国際NGO自体が『模範市民』の身内ですからね。フランス語の報告書の上では、我が国は今も世界で最も清廉な模範先進国ですよ。`,
            sev: 'intel'
          },
          {
            delay: 5.6,
            off: rankPunchUnit.officer,
            unitId: rankPunchUnit.id,
            text: punchFem
              ? `立派な国際ランキングですね。でも敵の戦車はランキング表では止まりませんよ。……弾薬の代わりに『人権アワード』を投げつけるわけにもいきませんしね。`
              : `ハッ、立派な国際ランキングだな。だが敵の戦車はランキング表じゃ止まらねえ。……弾薬の代わりに『人権アワード』でも投げつけるわけにゃいかねえしな。`,
            sev: 'intel'
          }
        ];
      });

      // ⑦-9 社会契約負債の完済脱出願望と「元本自動増加」の絶望（OP-03〜05：現場組［非内通者］ × 情報分析官）
      const debtRebel = [fRogue, fAmb, fRough].find(u => u && (u.officer.moleLevel || 0) === 0 && !u.officer.isNepotismSon) || null;
      const debtIntel = (hIntel && (!debtRebel || hIntel.id !== debtRebel.officer.id)) ? hIntel : null;
      addIf('banter_debt_escape', stage.id >= 3 && stage.id <= 5 && debtRebel && debtIntel, () => {
        const drFem = isFemaleName(debtRebel.officer);
        return [
          {
            delay: 0,
            off: debtRebel.officer,
            unitId: debtRebel.id,
            text: drFem
              ? `……この戦いで手柄を立てて『社会契約負債』を完済したら、こんな連邦とっとと出て行ってやりますよ！`
              : `チッ……この戦いで手柄を立てて『社会契約負債』を完済したら、こんな連邦とっとと出て行ってやるぜ！`,
            sev: 'intel'
          },
          {
            delay: 2.8,
            off: debtIntel,
            unitId: null,
            text: `……お気持ちは分かりますが、政権が選挙前に給付金を増やすたび『将来見込み負担額』の元本が自動再計算されて増える仕組みですよ。完済する頃には、もう杖をついている計算です。`,
            sev: 'intel'
          },
          {
            delay: 5.8,
            off: debtRebel.officer,
            unitId: debtRebel.id,
            text: drFem
              ? `……冗談じゃありませんよ、利子じゃなくて元本が勝手に増える借金なんて聞いたことがありません！！`
              : `……ふざけんなよ、利子じゃなくて元本が勝手に増える借金なんて聞いたことねえぞ！！`,
            sev: 'warn'
          },
          {
            delay: 8.6,
            off: debtIntel,
            unitId: null,
            text: `……国が国民から借りる国債ではなく、市民が国家へ借金をする形に付け替えることで、国の財政収支は常に黒字を維持できるんですよ。……数字のマジックです。ツケを払わされるのは、逃げられない私たちですが。`,
            sev: 'intel'
          }
        ];
      });

      // ⑦-10 CICの＋の面①：電子市民庁DXと最先端C4ISR（OP-01〜04：気軽派 × 情報分析官／冷静派）
      const prosTechAsker = bAsker || (aliveUnits[0] ? { off: aliveUnits[0].officer, unitId: aliveUnits[0].id } : null);
      const prosTechReply = (hIntel && (!prosTechAsker || hIntel.id !== prosTechAsker.off.id))
        ? { off: hIntel, unitId: null }
        : (fCalm && (!prosTechAsker || fCalm.officer.id !== prosTechAsker.off.id) ? { off: fCalm.officer, unitId: fCalm.id } : null);
      addIf('banter_cic_pros_tech', stage.id >= 1 && stage.id <= 4 && prosTechAsker && prosTechReply, () => {
        const askFem = isFemaleName(prosTechAsker.off);
        return [
          {
            delay: 0,
            off: prosTechAsker.off,
            unitId: prosTechAsker.unitId,
            text: askFem
              ? `普段は愚痴も多いですけど、この連邦の電子行政と戦術CICシステムだけは本当に世界一ですよね。休日の住民手続きも端末で3分ですし、この戦術モニターの視認性も他国軍の視察団が驚くレベルですから。`
              : `普段は文句ばっか言ってますけど、正直この連邦の電子行政と戦術CICシステムだけはマジで世界一っすよね！ 休日の手続きも端末3分で終わるし、この戦術モニターの視認性も他国軍の視察団がビビるレベルっすから！`,
            sev: 'intel'
          },
          {
            delay: 2.8,
            off: prosTechReply.off,
            unitId: prosTechReply.unitId,
            text: `それは素直に認めます。グランゼコール出身の技術陣が組み上げたC4ISR基盤とデジタル市民庁は、掛け値なしに世界最高峰ですからね。……あとは、この立派なシステムを動かす燃料と弾薬さえケチられなければ完璧なんですが。`,
            sev: 'intel'
          }
        ];
      });

      // ⑦-11 CICの＋の面②：身分のしがらみゼロ・学費無償と「この国を守る理由」（OP-02〜05：公立大出身［または気軽派］ × 古参・叩き上げ）
      const pubUniCandidates = aliveUnits.map(u => ({ off: u.officer, unitId: u.id }))
        .concat(state.hqOfficers.map(o => ({ off: o, unitId: null })))
        .filter(x => x.off && !x.off.isNepotismSon && x.off.bio && x.off.bio.academy && x.off.bio.academy.includes('公立大'));
      const prosFreeAsker = (bAsker && bAsker.off && bAsker.off.bio && bAsker.off.bio.academy && bAsker.off.bio.academy.includes('公立大'))
        ? bAsker
        : (pubUniCandidates[0] || bAsker || (aliveUnits[0] ? { off: aliveUnits[0].officer, unitId: aliveUnits[0].id } : null));
      const prosFreeVet = (fRough && (!prosFreeAsker || fRough.officer.id !== prosFreeAsker.off.id))
        ? fRough
        : (aliveUnits.find(u => !prosFreeAsker || u.officer.id !== prosFreeAsker.off.id) || null);
      addIf('banter_cic_pros_freedom', stage.id >= 2 && stage.id <= 5 && prosFreeAsker && prosFreeVet, () => {
        const askFem = isFemaleName(prosFreeAsker.off);
        const vetFem = isFemaleName(prosFreeVet.officer);
        const isPubUni = !!(prosFreeAsker.off.bio && prosFreeAsker.off.bio.academy && prosFreeAsker.off.bio.academy.includes('公立大'));
        const askText = isPubUni
          ? (askFem
            ? `なんだかんだ言っても、私この連邦の自由さは結構好きなんですよね。家柄とか身分とか堅苦しいこと言われませんし、教育や福祉の前借り分（社会契約負債）も軍で30年勤め上げればチャラになりますからね。公共交通はフリーパスで公立大まで学費無償だったからこそ、私でも士官になれたんですから。`
            : `なんだかんだ言っても、俺はこの連邦のユルさが結構好きなんすよね〜。家柄とか身分とか堅苦しいこと言われないし、教育や福祉の前借り分（社会契約負債）も軍に30年いりゃチャラっすからね。公共交通フリーパスで公立大まで学費タダだったおかげで、俺みたいなのまで士官になれたんすから！`)
          : (askFem
            ? `なんだかんだ言っても、私この連邦の自由さは結構好きなんですよね。家柄とか身分とか堅苦しいこと言われませんし、教育や福祉の前借り分（社会契約負債）も軍で30年勤め上げればチャラになりますから。公共交通はフリーパスで公立大まで学費無償ですし、誰でもチャンスがありますよ。`
            : `なんだかんだ言っても、俺はこの連邦のユルさが結構好きなんすよね〜。家柄とか身分とか堅苦しいこと言われないし、教育や福祉の前借り分（社会契約負債）も軍に30年いりゃチャラっすから。公共交通フリーパスで公立大まで学費タダだし、誰でもチャンスがあるんすよね！`);
        return [
          {
            delay: 0,
            off: prosFreeAsker.off,
            unitId: prosFreeAsker.unitId,
            text: askText,
            sev: 'intel'
          },
          {
            delay: 2.9,
            off: prosFreeVet.officer,
            unitId: prosFreeVet.id,
            text: vetFem
              ? `……ええ、それは確かですね。お貴族様に頭を下げる窮屈な社会より、誰にも指図されず好き勝手言って気ままに暮らせるこの連邦の気風が好きな人も多い。……だからこそ、他国に土足で踏み荒らさせるわけにはいかないんですよ。`
              : `……ふん、まあな。お貴族様に頭を下げる窮屈な国よりは、誰にも指図されず好き勝手言って気ままに暮らせるこの連邦の方が性に合ってるって奴も多い。……だからこそ、他国に土足で踏み荒らさせるわけにはいかねえんだよ。`,
            sev: 'intel'
          }
        ];
      });

      // ⑦-12 OP-04〜05伏線：海外ハイレベル人材・フルリモート内閣のマスコミ報道（気軽派 × 情報分析官 × 古参・叩き上げ）
      const remAsker = bAsker || (aliveUnits[0] ? { off: aliveUnits[0].officer, unitId: aliveUnits[0].id } : null);
      const remIntel = (hIntel && (!remAsker || hIntel.id !== remAsker.off.id)) ? hIntel : null;
      const remVet = (fRough && (!remAsker || fRough.officer.id !== remAsker.off.id) && (!remIntel || fRough.officer.id !== remIntel.id))
        ? fRough
        : (aliveUnits.find(u => (!remAsker || u.officer.id !== remAsker.off.id) && (!remIntel || u.officer.id !== remIntel.id)) || null);
      addIf('banter_op4_remote_cabinet', stage.id >= 4 && stage.id <= 5 && remAsker && remIntel && remVet, () => {
        const askFem = isFemaleName(remAsker.off);
        const vetFem = isFemaleName(remVet.officer);
        const orderWord = stage.id === 4 ? '『燃料を節約しろ』' : '『撃ち過ぎるな』';
        return [
          {
            delay: 0,
            off: remAsker.off,
            unitId: remAsker.unitId,
            text: askFem
              ? `ニュース見ましたか？ 今度の新政権、「海外のハイレベル人材を結集した新時代内閣」ってマスコミが大絶賛してますよ！ なんでも閣僚の半分以上が海外在住のオンライン勤務らしいんです！`
              : `ニュース見ました！？ 今度の新政権、「海外のハイレベル人材を結集した新時代内閣」ってマスコミが大絶賛してるんすよ！ なんでも閣僚の半分以上が海外在住のフルリモート勤務らしいっす！`,
            sev: 'intel'
          },
          {
            delay: 2.8,
            off: remIntel,
            unitId: null,
            text: `ええ、首班からして海外在住のトップ実務家ですし、国防大臣まで業務委託契約だそうですよ。国際メディアからは『国民国家の壁を超えたオープン・ガバナンス』と称賛の嵐ですね。`,
            sev: 'intel'
          },
          {
            delay: 5.8,
            off: remVet.officer,
            unitId: remVet.id,
            text: vetFem
              ? `……つまり、私たちが守っているこの国に住んでさえいない方々が、海外からオンラインで${orderWord}と命令してくるわけですか。……大した新時代ですね。`
              : `……つまり、俺たちが守ってるこの国に住んでさえいねえ連中が、海外からオンラインで${orderWord}って命令してくるわけか。……大した新時代だな。`,
            sev: 'intel'
          }
        ];
      });

      // ⑧ 内通者へのさりげない違和感（OP-03〜05：現場エース × 内通者）
      addIf('banter_mole_hint', stage.id >= 3 && stage.id <= 5 && fAmb && fMoleUnit && fAmb.id !== fMoleUnit.id, () => {
        const polWord = stage.id >= 4 ? '新政権の通達' : '本部の通達';
        return [
          { delay: 0, off: fAmb.officer, unitId: fAmb.id, text: `なあ${fMoleUnit.officer.name}、お前${polWord}の細かい条文までやけに詳しいな？ よくそんなの読む気になんな。`, sev: 'intel' },
          { delay: 2.5, off: fMoleUnit.officer, unitId: fMoleUnit.id, text: `……いえ、軍人として政府の方針を把握しているだけです。手続きを間違えると面倒ですからね。`, sev: 'intel' }
        ];
      });

      // ⑧-2 【ノイズ会話①】チャラくて騙されやすい楽観派の新政権ポジ発言（OP-04〜05：無実の真田・前田など）
      const fNaivePol = aliveUnits.find(u => (u.officer.moleLevel || 0) === 0 && !u.officer.isNepotismSon && u.officer._h && u.officer._h.optimism >= 72 && u.officer._h.analysis <= 55) || null;
      const hNaivePol = state.hqOfficers.find(o => (o.moleLevel || 0) === 0 && !o.isNepotismSon && o._h && o._h.optimism >= 72 && o._h.analysis <= 55) || null;
      const naiveSpeaker = fNaivePol ? { off: fNaivePol.officer, unitId: fNaivePol.id } : (hNaivePol ? { off: hNaivePol, unitId: null } : null);
      const naiveTsukkomi = hIntel && (!naiveSpeaker || hIntel.id !== naiveSpeaker.off.id) ? { off: hIntel, unitId: null } : (fCalm && (!naiveSpeaker || fCalm.officer.id !== naiveSpeaker.off.id) ? { off: fCalm.officer, unitId: fCalm.id } : null);
      addIf('banter_noise_taxcut', stage.id >= 4 && stage.id <= 5 && naiveSpeaker && naiveTsukkomi, () => [
        {
          delay: 0,
          off: naiveSpeaker.off,
          unitId: naiveSpeaker.unitId,
          text: `そういや皆さん、新政権の『軍人向け大幅減税＆特別ボーナス』のニュース聞きました！？ 燃料だの砲撃だのうるさいっすけど、実はめちゃくちゃ太っ腹なんじゃないすか〜♪`,
          sev: 'intel'
        },
        {
          delay: 2.5,
          off: naiveTsukkomi.off,
          unitId: naiveTsukkomi.unitId,
          text: `……${naiveSpeaker.off.name}、また広報局の提灯記事を真に受けているんですか。そんな財源、今の予算書には1クレジットも載っていませんよ。`,
          sev: 'intel'
        }
      ]);

      // ⑧-3 【ノイズ会話②】政治無関心・現場集中派の話題打ち切り（OP-03〜05：結果的に内通者の火消しと紛れる！）
      const fWorkOnly = aliveUnits.find(u => (u.officer.moleLevel || 0) === 0 && !u.officer.isNepotismSon && u.officer._h && u.officer._h.courage >= 70 && u.officer._h.tactics >= 70) || null;
      const fWorkOnlyBusy = fWorkOnly && state.pendingDialogues.some(pd => pd.off && pd.off.id === fWorkOnly.officer.id);
      addIf('banter_noise_work_only', stage.id >= 3 && stage.id <= 5 && fWorkOnly && !fWorkOnlyBusy && fCalm && fWorkOnly.id !== fCalm.id, () => {
        const wFem = isFemaleName(fWorkOnly.officer);
        return [
          {
            delay: 0,
            off: fWorkOnly.officer,
            unitId: fWorkOnly.id,
            text: wFem
              ? `さっきから政治だの上層部だの、雑談が多すぎます。私たちの仕事は目の前の敵を止めることだけです、いいから任務に集中してください！`
              : `おい、さっきから新政権だの上層部だのグチグチうるせえぞ！ 政治家のことなんざどうでもいい、目の前の敵が優先だ！ いいから仕事しろ！！`,
            sev: 'intel'
          },
          {
            delay: 2.4,
            off: fCalm.officer,
            unitId: fCalm.id,
            text: `……一理ありますね。今は目の前の戦線維持に集中しましょう。`,
            sev: 'intel'
          }
        ];
      });

      // ⑧-4 【ノイズ会話③】文民統制・規律遵守の優等生派（OP-04〜05：無実なのに「新政権の指針を守れ」と言う紛らわしさ！）
      const allActiveNoMole = state.hqOfficers.map(o => ({ off: o, unitId: null })).concat(aliveUnits.map(u => ({ off: u.officer, unitId: u.id })))
        .filter(x => (x.off.moleLevel || 0) === 0 && !x.off.isNepotismSon && x.off._h);
      const civCtrl = allActiveNoMole.find(x => x.off._h.autonomy <= 45 && x.off._h.analysis >= 62 && x.off._h.optimism <= 55) || null;
      const civCritic = fRough && (!civCtrl || fRough.officer.id !== civCtrl.off.id) ? fRough : (fAmb && (!civCtrl || fAmb.officer.id !== civCtrl.off.id) ? fAmb : null);
      addIf('banter_noise_civilian_control', stage.id >= 4 && stage.id <= 5 && civCtrl && civCritic, () => [
        {
          delay: 0,
          off: civCtrl.off,
          unitId: civCtrl.unitId,
          text: `現場の不満は理解しますが、我々は文民統制の下にある軍人です。新政権からの正式な通達である以上、勝手な憶測で批判したり無視したりすべきではありません。`,
          sev: 'intel'
        },
        {
          delay: 2.5,
          off: civCritic.officer,
          unitId: civCritic.id,
          text: `おいおい${civCtrl.off.name}、お前まで新政権の肩を持つのかよ！？ ……ったく、真面目すぎるんだよお前は！`,
          sev: 'intel'
        }
      ]);

      // ⑧-5 【ノイズ会話④】出世欲・政治計算派の新政権すり寄り（OP-04〜05：ただの野心なのに怪しく見える！）
      const ambPolitico = allActiveNoMole.find(x => x.off._h.ambition >= 80 && x.off._h.tactics >= 70 && (!civCtrl || x.off.id !== civCtrl.off.id)) || null;
      addIf('banter_noise_ambition_pol', stage.id >= 4 && stage.id <= 5 && ambPolitico && hIntel && ambPolitico.off.id !== hIntel.id, () => [
        {
          delay: 0,
          off: ambPolitico.off,
          unitId: ambPolitico.unitId,
          text: `まあまあ、新政権の覚えを良くしておけば、次の予算配分も特別昇進枠も有利になりますからね。上手く付き合って損はありませんよ司令官！`,
          sev: 'intel'
        },
        {
          delay: 2.4,
          off: hIntel,
          text: `……${ambPolitico.off.name}は戦況よりご自身の昇進ルートの方が見えているようですね。`,
          sev: 'intel'
        }
      ]);

      // ─── 人狼・通信ミステリー拡張（①回線カット3タイプ / ②極秘電文の既読アリバイ / ③謎の外部パケット＋敵進路変化）───
      const allActiveActors = state.hqOfficers.map(o => ({ off: o, unitId: null })).concat(aliveUnits.map(u => ({ off: u.officer, unitId: u.id })));
      const anyMoleActor = pickWeightedMole(allActiveActors);
      const shuffleArr = (arr) => {
        for (let si = arr.length - 1; si > 0; si--) {
          const sj = Math.floor(Math.random() * (si + 1));
          const tmp = arr[si]; arr[si] = arr[sj]; arr[sj] = tmp;
        }
        return arr;
      };

      // ①-A 【親切な回線カット】無実の本部参謀が面倒な広報電話を電波障害のせいにして切る（にぎやかし）
      const kindCutStaff = state.hqOfficers.find(o => (o.moleLevel || 0) === 0 && !o.isNepotismSon && (o.slotId === 'ops' || o.slotId === 'fire')) || null;
      const kindCutPeer = state.hqOfficers.find(o => kindCutStaff && o.id !== kindCutStaff.id && !o.isNepotismSon) || null;
      addIf('banter_comm_cut_kind', !isPractice && kindCutStaff && kindCutPeer, () => [
        {
          delay: 0,
          off: kindCutStaff,
          text: `あ、司令官。さっき本部の広報部から「戦場の映える写真を撮って送れ」って電話が来ましたが、『激しい電波障害で途絶した』ことにして切っておきましたからね。`,
          sev: 'intel'
        },
        {
          delay: 2.3,
          off: kindCutPeer,
          text: `ナイス判断です。今はそれどころじゃありませんからね……。`,
          sev: 'intel'
        }
      ]);

      // ①-B 【天然ドジ回線カット】無実のお調子者がうっかり正規連絡を切ってしまう（ミスリード）
      addIf('banter_comm_cut_clumsy', !isPractice && naiveSpeaker && naiveTsukkomi, () => [
        {
          delay: 0,
          off: naiveSpeaker.off,
          unitId: naiveSpeaker.unitId,
          text: `あっ！！ すみません司令官、肘が当たって後方兵站からの連絡回線うっかり切っちゃいました〜！ まあ急ぎの話じゃなかったっすよね、ハハハ！`,
          sev: 'warn'
        },
        {
          delay: 2.3,
          off: naiveTsukkomi.off,
          unitId: naiveTsukkomi.unitId,
          text: `……今すぐかけ直してください。急ぎの話に決まっているでしょう。`,
          sev: 'intel'
        }
      ]);

      // ①-C 【意図的回線カット（内通者）】電波障害で監視哨の入電が途絶したと報告 → レーダー車が生存時のみ直後に何気なく「全帯域オールグリーン」の定期連絡！
      addIf('banter_comm_cut_mole', stage.id >= 3 && stage.id <= 5 && anyMoleActor, () => {
        const lines = [
          {
            delay: 0,
            off: anyMoleActor.off,
            unitId: anyMoleActor.unitId,
            text: `司令官、先ほど隣接セクターの監視哨から入電がありましたが、強い大気干渉と電波障害で途中で途絶してしまいました。ノイズばかりで聞き取れませんでしたね。`,
            sev: 'intel'
          }
        ];
        // 注意してログを読んでいるプレイヤーだけが気づける絶妙な伏線：レーダー車が生きている時だけ無関係な定期連絡として「感度良好」が入る！
        if (fRadar && fRadar.officer.id !== anyMoleActor.off.id) {
          lines.push({
            delay: 3.4,
            off: fRadar.officer,
            unitId: fRadar.id,
            text: `こちら${fRadar.name}、定期通信チェック。現在、全帯域の電波状況はオールグリーン・感度良好です。大気干渉の兆候はありません。`,
            sev: 'normal'
          });
        }
        return lines;
      });

      // ② 【極秘電文の既読アリバイ合戦】（OP-03〜05：独断エリート・天然・内通者が入り乱れる！）
      const secretDetector = (hIntel && (hIntel.moleLevel || 0) === 0) ? { off: hIntel, unitId: null } : ((hqMap.ew && (hqMap.ew.moleLevel || 0) === 0 && !hqMap.ew.isNepotismSon) ? { off: hqMap.ew, unitId: null } : null);
      addIf('banter_secret_read', stage.id >= 3 && stage.id <= 5 && secretDetector, () => {
        const lines = [
          {
            delay: 0,
            off: secretDetector.off,
            unitId: secretDetector.unitId,
            text: `……あれ？ 司令官、先ほど届いた『次期防衛配置案（極秘）』ですが、司令官がまだ開いていないはずなのに、既に1件だけ閲覧履歴がついています。`,
            sev: 'warn'
          }
        ];
        const usedSr = new Set([secretDetector.off.id]);
        const alibis = [];
        const eliteSr = allActiveNoMole.find(x => !usedSr.has(x.off.id) && x.off._h.autonomy >= 68 && x.off._h.tactics >= 72);
        if (eliteSr) {
          usedSr.add(eliteSr.off.id);
          alibis.push({
            off: eliteSr.off,
            unitId: eliteSr.unitId,
            text: `ああ、次の段取りを組むために俺が先に見といたんだよ。いちいち確認してたら間に合わねえだろ？`,
            sev: 'intel'
          });
        }
        const clumsySr = allActiveNoMole.find(x => !usedSr.has(x.off.id) && x.off._h.optimism >= 72 && x.off._h.analysis <= 55);
        if (clumsySr) {
          usedSr.add(clumsySr.off.id);
          alibis.push({
            off: clumsySr.off,
            unitId: clumsySr.unitId,
            text: `えっ！？ 今夜の特上レーション献立表かと思ってうっかり開いちゃいました〜！ 中身は難しすぎて1ミリも読んでないっすよ！`,
            sev: 'intel'
          });
        }
        if (anyMoleActor && !usedSr.has(anyMoleActor.off.id)) {
          usedSr.add(anyMoleActor.off.id);
          const moleReadAlibis = [
            `端末側の自動既読バグじゃないですかね？ 先日のシステム更新の後からたまにありますよ、気にしすぎでは。`,
            `さっき本部端末の前で誰かが確認していたような気もしますが、まあ業務上の閲覧でしょうし問題ないのでは？`,
            `私の方でアクセスログの形式だけ念のため確認しておきました。外部流出の痕跡はなかったので安心してください。`
          ];
          alibis.push({
            off: anyMoleActor.off,
            unitId: anyMoleActor.unitId,
            text: moleReadAlibis[Math.floor(Math.random() * moleReadAlibis.length)],
            sev: 'intel'
          });
        }
        // 構文メタ読み対策：無実の冷静・規律派も35%で「システムバグの可能性」を口にする！
        const calmBugSr = allActiveNoMole.find(x => !usedSr.has(x.off.id) && x.off._h.analysis >= 62 && x.off._h.autonomy <= 50);
        if (calmBugSr && Math.random() < 0.35) {
          usedSr.add(calmBugSr.off.id);
          alibis.push({
            off: calmBugSr.off,
            unitId: calmBugSr.unitId,
            text: `先日のシステム更新直後なので、自動既読バグの可能性もゼロではありませんね。念のため履歴を控えておきます。`,
            sev: 'intel'
          });
        }
        shuffleArr(alibis).forEach((al, idx) => {
          lines.push({ delay: 2.5 + idx * 2.4, off: al.off, unitId: al.unitId, text: al.text, sev: al.sev });
        });
        return lines;
      });

      // ③ 【謎の外部送信パケット＋内通者参加時のみ12秒後に敵が手薄セクターへ進路変更！】（OP-03〜05）
      const packetDetector = fRadar && (fRadar.officer.moleLevel || 0) === 0
        ? { off: fRadar.officer, unitId: fRadar.id }
        : ((hqMap.ew && (hqMap.ew.moleLevel || 0) === 0 && !hqMap.ew.isNepotismSon) ? { off: hqMap.ew, unitId: null } : secretDetector);
      addIf('banter_mystery_packet', stage.id >= 3 && stage.id <= 5 && packetDetector, () => {
        const lines = [
          {
            delay: 0,
            off: packetDetector.off,
            unitId: packetDetector.unitId,
            text: `司令官、作戦中にもかかわらず味方端末から首都方面へ短い暗号パケットが1回送信されたログが残っています。誰か私用通信を使いましたか？`,
            sev: 'warn'
          }
        ];
        const usedPk = new Set([packetDetector.off.id]);
        const excuses = [];
        const optPk = allActiveNoMole.find(x => !usedPk.has(x.off.id) && x.off._h.optimism >= 70 && x.off._h.analysis <= 55);
        if (optPk) {
          usedPk.add(optPk.off.id);
          excuses.push({
            off: optPk.off,
            unitId: optPk.unitId,
            text: `うわっバレた！？ いや、実家の母ちゃんに『今夜メシいらん』って送っただけっすよ〜！ 勘弁してくださいよ！`,
            sev: 'intel'
          });
        }
        const ambPk = allActiveNoMole.find(x => !usedPk.has(x.off.id) && x.off._h.ambition >= 78 && x.off._h.tactics >= 70);
        if (ambPk) {
          usedPk.add(ambPk.off.id);
          excuses.push({
            off: ambPk.off,
            unitId: ambPk.unitId,
            text: `上層部の知人に、こちらの戦果速報を先送りしただけだ。査定のアピールくらい問題ないだろ？`,
            sev: 'intel'
          });
        }
        const moleJoinedPacket = !!(anyMoleActor && !usedPk.has(anyMoleActor.off.id));
        if (moleJoinedPacket) {
          usedPk.add(anyMoleActor.off.id);
          const molePacketExcuses = [
            `定期の自動ステータス同期信号でしょう。軍用端末はバックグラウンドで勝手に飛びますから、気にする必要はありませんよ。`,
            `さっき上層部へ送った定例報告の送信リトライじゃないでしょうか。帯域が混んでいたので遅れて飛んだんでしょう。`,
            `前線の誰かが誤操作で緊急ビーコンを叩いただけでは？ 暗号化されているなら敵に読まれる心配もありませんよ。`
          ];
          excuses.push({
            off: anyMoleActor.off,
            unitId: anyMoleActor.unitId,
            text: molePacketExcuses[Math.floor(Math.random() * molePacketExcuses.length)],
            sev: 'intel'
          });
        }
        // 構文メタ読み対策：無実の分析派も35%で「定期同期信号の可能性」に言及する！
        const calmSyncPk = allActiveNoMole.find(x => !usedPk.has(x.off.id) && x.off._h.analysis >= 62 && x.off._h.autonomy <= 50);
        if (calmSyncPk && Math.random() < 0.35) {
          usedPk.add(calmSyncPk.off.id);
          excuses.push({
            off: calmSyncPk.off,
            unitId: calmSyncPk.unitId,
            text: `軍用端末のバックグラウンド定期同期の可能性もありますが、念のため宛先ポートは控えておいた方が良さそうですね。`,
            sev: 'intel'
          });
        }
        shuffleArr(excuses).forEach((ex, idx) => {
          lines.push({ delay: 2.5 + idx * 2.4, off: ex.off, unitId: ex.unitId, text: ex.text, sev: ex.sev });
        });
        // 決定的な行動伏線：内通者が参加した回だけ、12秒後に生存中の敵1隊が手薄な前線セクターへ進路変更！
        if (moleJoinedPacket) {
          lines.push({
            delay: 12.0,
            off: null,
            text: null,
            onTrigger: () => {
              const aliveE = state.enemies.filter(e => e.alive && e.targetSectorId !== 'hq');
              const frontSecs = SECTORS.filter(s => s.id !== 'hq' && s.id !== 'city');
              if (aliveE.length > 0 && frontSecs.length > 0) {
                // 味方が最も少ない手薄セクターを選ぶ
                let weakSec = frontSecs[0];
                let minAllies = 999;
                frontSecs.forEach(s => {
                  const cnt = state.units.filter(u => u.alive && u.targetSectorId === s.id).length;
                  if (cnt < minAllies) { minAllies = cnt; weakSec = s; }
                });
                const shifted = aliveE[Math.floor(Math.random() * aliveE.length)];
                shifted.targetSectorId = weakSec.id;
                addDebugLog('AI:MOLE', `外部パケット連動: 12秒後に敵${shifted.label}が手薄な${weakSec.name}(味方${minAllies}隊)へ進路変更！`);
              }
            }
          });
        }
        return lines;
      });

      // 冷静・新編成向けのプロフェッショナル掛け合い（問題児を排除した時ほどこれが出る！）
      addIf('pro_sync_1', fAny1 && fAny2 && fAny1.id !== fAny2.id, () => [
        { delay: 0, off: fAny1.officer, unitId: fAny1.id, text: isFemaleName(fAny1.officer)
          ? `${fAny2.name}、側面は任せてください。こちらの射線は確保しました。`
          : `${fAny2.name}、側面は任せろ。こちらの射線は確保した。`, sev: 'normal' },
        { delay: 2.2, off: fAny2.officer, unitId: fAny2.id, text: isFemaleName(fAny2.officer)
          ? `了解しました、${fAny1.officer.name}。連携して防衛線を維持します。`
          : `了解、${fAny1.officer.name}。連携して防衛線を維持する。`, sev: 'intel' }
      ]);

      addIf('pro_sync_2', fAny1 && hAny, () => [
        { delay: 0, off: hAny, text: isFemaleName(hAny)
          ? `各隊へ通達。弾薬と耐久の消耗ペースに注意し、限界前にHQへローテーションさせてください。`
          : `各隊へ通達。弾薬と耐久の消耗ペースに注意し、限界前にHQへローテーションさせよ。`, sev: 'intel' },
        { delay: 2.3, off: fAny1.officer, unitId: fAny1.id, text: `${fAny1.name}了解。司令官の指示通り堅実に対処します。`, sev: 'normal' }
      ]);

      if (candidates.length === 0) return;
      // キャンペーン全体でまだ一度も出ていない掛け合いを最優先し、毎作戦のマンネリを防止！
      const freshCands = candidates.filter(c => !campSeenBanters.includes(c.id));
      const pickPool = freshCands.length > 0 ? freshCands : candidates;
      const chosen = pickPool[Math.floor(Math.random() * pickPool.length)];
      state.usedBanterIds.add(chosen.id);
      if (campaign) {
        campaign.seenBanterIds = campaign.seenBanterIds || [];
        if (!campaign.seenBanterIds.includes(chosen.id)) campaign.seenBanterIds.push(chosen.id);
      }
      chosen.lines.forEach(item => {
        state.pendingDialogues.push({
          at: state.time + item.delay,
          off: item.off,
          unitId: item.unitId || null,
          text: item.text,
          sev: item.sev || 'normal',
          onTrigger: item.onTrigger || null
        });
      });
    }

    // 熟考・遅報型（高分析×低反射）の「そういえばあの件なんですけど…」遅延インサイト！
    function triggerDelayedInsight() {
      const allActive = state.hqOfficers.concat(state.units.filter(u => u.alive).map(u => u.officer));
      const thinker = allActive.find(o => o._h.analysis >= 75 && (o._h.reflex || 50) <= 45);
      if (!thinker) return;

      const stageSpecificInsight = stage.code === 'OP-02'
        ? `……あ、司令官。そういえばさっきの通信の件なんですけど、音声の背景に大型エンジンのアイドリング音が混じっていました。敵は軽装だけじゃないので、戦車対策を厚めにした方が良さそうです。`
        : stage.code === 'OP-03'
          ? (state.delegation.fire.mode === 'manual'
            ? `……あ、司令官。先ほど火力参謀の九条さんの通信ログを確認したんですが、砲兵陣地へ勝手に直通回線を繋ごうとした痕跡がありました。早めに完全統制へ切り替えておいて大正解でしたね。`
            : `……あ、司令官。そういえば火力参謀の九条さんの通信ログなんですが、命令系統を無視して勝手に砲兵陣地へ直通回線を繋いでいる形跡があります。早めに統制しないと危ないかもです。`)
          : stage.code === 'OP-04'
            ? `……あ、司令官。そういえばさっきの燃料節約令の通達時刻なんですけど、敵の機甲部隊が移動を開始した時刻と1分もズレていないんです。……偶然にしては出来すぎていますよね。`
            : stage.code === 'OP-05'
              ? `……あ、司令官。そういえば人命重視令の適用範囲を精査したんですが、政治厳罰の対象は「司令部の面制圧砲撃」だけで、第5自走砲中隊の通常支援射撃は対象外です。自走砲の位置取りで火力を補いましょう。`
              : `……あ、司令官。そういえば敵本隊の攻撃パターンなんですが、中央に主力を釘付けにしてから側面へ浸透部隊を流し込む癖があります。HQ裏手の警戒を切らさない方が良さそうです。`;

      const insights = isPractice ? [
        `……あ、司令官。そういえばさっきの演習データを見て気づいたんですが、HQへ後退させた部隊の補給・回復速度がかなり優秀ですね。危ない部隊は早めに下げるのが定石になりそうです。`,
        `……すみません、今さら思い出したんですが、次の実戦（本番）では敵の偽無線や現場の誇張報告も想定されます。今のうちに各隊長の口調を閻魔帳にメモしておくと楽になりますよ。`
      ] : [
        stageSpecificInsight,
        `……すみません、今さら思い出したんですが、先ほど途切れたセンサー反応の移動速度から逆算すると、敵の一部は裏手ルートからHQへ回り込む動きを見せています。本部護衛にご注意を。`,
        `……少し考え込んでいて遅れましたが、各中隊の弾薬消費と報告HPを突き合わせたところ、実戦力と報告にズレがある部隊が混じっている可能性があります。気になる部隊はSITREPか過去照合を。`
      ];
      const msg = insights[state.delayedInsightCount % insights.length];
      state.delayedInsightCount++;

      addLog({
        channel: 'summary',
        officerId: thinker.id,
        sender: `【遅報・気づき】${thinker.slotLabel} ${thinker.name}`,
        text: msg,
        severity: 'intel'
      });
      addDebugLog('AI:INSIGHT', `熟考型 ${thinker.name}(分析:${thinker._h.analysis}/反射:${thinker._h.reflex})が遅延インサイトを発言`);
    }

    function addLog(entry) {
      const item = Object.assign({
        id: logSeq++,
        time: state.time,
        channel: 'raw',
        unitId: null,
        officerId: null,
        sender: 'SYSTEM',
        text: '',
        severity: 'normal' // normal | warn | urgent | intel | system
      }, entry);
      state.logs.unshift(item);
      if (state.logs.length > 260) state.logs.pop();

      if (window.CIC.Audio) {
        if (item.severity === 'urgent') window.CIC.Audio.urgentAlert();
        else if (item.channel === 'raw') window.CIC.Audio.radioLog();
      }
      // 表の通信ログ（要約・警告・掛け合いなど重要行）もデバッグログへ時系列併記
      if (item.channel === 'summary' || item.severity !== 'normal') {
        addDebugLog('COM:表', `${item.sender}: ${item.text}`);
      }
      // 閻魔帳用：今周回の注目発言・防諜証拠クリップをキャラ別に自動記録（指摘側・システム警告は除外）
      if (campaign && item.officerId && item.text && !item.isFake && !item.skipClip) {
        const isWarningReport = /^【(極秘|防諜|分析|緊急|冤罪|権限剥奪|総力戦)/.test(item.text);
        const clueRe = /新政権|パケット|既読|電波障害|高級銘柄|古い在庫|売店|仕送り|国境|勝手|無断|減税|文民統制|波風|手続き|節約/;
        if (!isWarningReport && clueRe.test(item.text)) {
          campaign.intelClips = campaign.intelClips || {};
          const list = campaign.intelClips[item.officerId] || (campaign.intelClips[item.officerId] = []);
          const cleanTxt = item.text.replace(/\s+/g, ' ').trim().slice(0, 88);
          if (!list.some(c => c.text === cleanTxt)) {
            list.push({ stage: stage.code, text: cleanTxt });
            if (list.length > 8) list.shift();
          }
        }
      }
      return item;
    }

    function addAarEvent(type, title, cicView, truthView, officerId) {
      state.aarEvents.push({
        time: state.time,
        type: type, // 'overreport' | 'bluff' | 'fake_radio' | 'swallow' | 'rogue' | 'premise' | 'friendly_fire' | 'good_call'
        title: title,
        cicView: cicView,
        truthView: truthView,
        officerId: officerId || null
      });
    }

    function addDebugLog(tag, text) {
      const line = `[${formatTime(state.time)}][${tag}] ${text}`;
      state.debugLogs.push(line);
      if (state.debugLogs.length > 400) state.debugLogs.shift();
    }

    // 情報分析官(intel)＆個性派スタッフによる内通者の不審行動追跡（分析力×楽観度／熱血・野生の勘／パワハラ結果的正論！）
    function triggerIntelMoleSuspicion(suspectOfficer, actionDesc) {
      if (!suspectOfficer) return;
      suspectOfficer.moleSuspicionCount = (suspectOfficer.moleSuspicionCount || 0) + 1;
      const cnt = suspectOfficer.moleSuspicionCount;
      const isFem = (off) => window.CIC.Personnel && window.CIC.Personnel.isFemaleOfficer ? window.CIC.Personnel.isFemaleOfficer(off) : false;

      // ① 情報分析官(intel)の反応
      let intelSpoke = false;
      if (hqMap.intel && !hqMap.intel.moleLevel && hqMap.intel.id !== suspectOfficer.id && hqMap.intel._h) {
        const ih = hqMap.intel._h;
        const ana = ih.analysis || 50;
        const isOpt = (ih.optimism || 50) >= 62;
        const isHotbloodAce = ana < 58 && (ih.courage || 50) >= 74 && (ih.tactics || 50) >= 70;
        const isPowerHarassAce = (ih.tactics || 50) >= 78 && (ih.optimism || 50) >= 58 && ana < 72;
        let text = '';
        let sev = 'intel';

        if (ana >= 72) {
          if (cnt === 1) {
            text = `……あれ？ ${suspectOfficer.name}の今の「${actionDesc}」、少しタイミングが妙な気がします司令官。……まあ、単なる偶然かもしれませんが。`;
          } else if (cnt === 2) {
            text = `司令官、もしかして${suspectOfficer.name}……これで2度目です。「${actionDesc}」のタイミングが、毎回敵に有利すぎます。閻魔帳でマークしておいた方が良いのでは？`;
            sev = 'warn';
          } else {
            text = `やっぱりです司令官！！ ${suspectOfficer.name}の不審な「${actionDesc}」は通算${cnt}回目、もはや偶然ではありません！ 新政権側と通じている内通者の可能性が極めて高いです、編成から外すべきです！`;
            sev = 'urgent';
          }
        } else if (isHotbloodAce && cnt >= 2) {
          const me = isFem(hqMap.intel) ? '私' : '俺';
          text = cnt === 2
            ? `難しいデータとかはよく分かりませんが……${suspectOfficer.name}の今の「${actionDesc}」、なんか臭いますよ司令官！ ${me}の勘が『こいつヤバい』って警報鳴らしてます！`
            : `やっぱり${me}の野生の勘は正しかった！！ ${suspectOfficer.name}、これで${cnt}回目ですよ！ 理屈抜きで分かります、こいつ敵と繋がってますって！ 今すぐ外しましょう！`;
          sev = cnt >= 3 ? 'urgent' : 'warn';
        } else if (isPowerHarassAce && cnt >= 2) {
          text = cnt === 2
            ? `ふん、${suspectOfficer.name}はまた「${actionDesc}」か。もっともらしい言い訳ばかり並べる奴は戦場の邪魔だ。仕事したくないなら予備役に回して干しましょう司令官。`
            : `これで${cnt}回目だぞ司令官！ ${suspectOfficer.name}が裏切り者だろうが腰抜けだろうが知ったことではないが、仕事したくない奴に枠をやる余裕はない！ 今すぐ控えに放り込んで干せ！`;
          sev = 'warn';
        } else if (ana >= 48) {
          if (cnt === 2) {
            text = isOpt
              ? `ん？ ${suspectOfficer.name}、前にも似たような「${actionDesc}」があった気がするけど……いや、気のせいですかね？ 現場も必死ですし！`
              : `あれ……${suspectOfficer.name}、前にも同じようなことがあった気がします。「${actionDesc}」が重なるのは少し気になりますね。`;
            sev = isOpt ? 'intel' : 'warn';
          } else if (cnt >= 3) {
            text = isOpt
              ? `さすがに${suspectOfficer.name}、これで${cnt}回目ですよね……気のせいにしてはちょっと多すぎるような？ ……いや、まさか内通とかじゃないですよね！？`
              : `司令官、${suspectOfficer.name}の不審な「${actionDesc}」はこれで${cnt}回目です。私でもさすがに偶然とは思えません、一度控えに回した方が良いのでは？`;
            sev = 'warn';
          }
        } else if (cnt >= 3) {
          text = isOpt
            ? `${suspectOfficer.name}って本当に民間人や節約に気を配る優しい人ですね〜！ これで${cnt}回目ですよ、見習わないと！`
            : `うーん、${suspectOfficer.name}の「${actionDesc}」、これで${cnt}回目……なんだか妙な気もしますけど、よく分かりませんね。`;
        }

        if (text) {
          intelSpoke = true;
          state.pendingDialogues.push({
            at: state.time + 3.0,
            off: hqMap.intel,
            unitId: null,
            text: text,
            sev: sev
          });
          addDebugLog('AI:INTEL', `内通疑惑追跡(${cnt}回目/分析:${ana}/楽観:${ih.optimism}): ${hqMap.intel.name}が${suspectOfficer.name}の「${actionDesc}」に反応`);
        }
      }

      // ② 他スタッフ・前線エースの割り込み（2回目以降：熱血・野生の勘タイプ or パワハラ結果的正論タイプ！）
      if (cnt >= 2 && (!intelSpoke || Math.random() < 0.45)) {
        const otherPool = state.hqOfficers
          .concat(state.units.filter(u => u.alive).map(u => u.officer))
          .filter(o => o && !o.moleLevel && o.id !== suspectOfficer.id && (!hqMap.intel || o.id !== hqMap.intel.id));
        const hotblood = otherPool.find(o => o._h && o._h.analysis < 58 && o._h.courage >= 74 && o._h.tactics >= 70);
        const powerHarass = otherPool.find(o => o._h && o._h.tactics >= 78 && o._h.optimism >= 58);
        const speaker = (hotblood && powerHarass) ? (Math.random() < 0.5 ? hotblood : powerHarass) : (hotblood || powerHarass);
        if (speaker) {
          const isHb = speaker === hotblood;
          const me = isFem(speaker) ? '私' : '俺';
          let sideText = '';
          if (isHb) {
            sideText = cnt === 2
              ? `理屈はよく分かんないけどよ、${suspectOfficer.name}の今の「${actionDesc}」、妙に臭うんだよな……${me}の野生の勘が『こいつヤバい』って言ってやがるぜ司令官！`
              : `やっぱり${me}の勘は当たってたぜ司令官！！ ${suspectOfficer.name}の「${actionDesc}」、これで${cnt}回目だ！ 難しいデータなんか見なくても分かる、こいつ敵と繋がってるぞ！`;
          } else {
            sideText = cnt === 2
              ? `おい司令官、${suspectOfficer.name}はまた「${actionDesc}」か。言い訳ばかり並べる無能は戦場の邪魔だ、仕事したくないなら予備役に回して干しましょう。`
              : `${suspectOfficer.name}のふざけた「${actionDesc}」もこれで${cnt}回目だぞ！ 理由が何であれ仕事をする気がない奴に枠をやる必要はない、即刻控えに回して干すべきです司令官！`;
          }
          const speakerUnit = state.units.find(u => u.alive && u.officer.id === speaker.id);
          state.pendingDialogues.push({
            at: state.time + (intelSpoke ? 5.6 : 3.2),
            off: speaker,
            unitId: speakerUnit ? speakerUnit.id : null,
            text: sideText,
            sev: 'warn'
          });
          addDebugLog('AI:MOLE', `内通察知割り込み(${isHb ? '野生の勘' : 'パワハラ正論'}/${cnt}回目): ${speaker.name}が${suspectOfficer.name}を指摘`);
        }
      }
    }

    // 天然の複数回やらかし（握りつぶし・パニック誤爆要請等）に対する「スパイか？天然か？」疑惑リアクション（性格で結論が分岐！）
    function triggerBlunderSuspicion(blunderOfficer, blunderDesc) {
      if (!blunderOfficer || isPractice) return;
      blunderOfficer.blunderCount = (blunderOfficer.blunderCount || 0) + 1;
      const cnt = blunderOfficer.blunderCount;
      if (cnt < 2) return; // 1回目は単発ミス扱い、2回目以降で「本当に天然か？」と疑惑が出る！
      // ステージ単位でクールダウン管理（ステージ跨ぎでstate.time=0に戻っても不発にならないようにする）
      state.blunderSusAt = state.blunderSusAt || {};
      if (state.time - (state.blunderSusAt[blunderOfficer.id] || -999) < 55) return;
      state.blunderSusAt[blunderOfficer.id] = state.time;

      // 判定役は情報分析官優先（本人なら作戦参謀）
      const reviewer = (hqMap.intel && hqMap.intel.id !== blunderOfficer.id)
        ? hqMap.intel
        : (hqMap.ops && hqMap.ops.id !== blunderOfficer.id ? hqMap.ops : null);
      if (!reviewer || !reviewer._h) return;
      const rh = reviewer._h;
      let text = '';
      let sev = 'warn';
      let judgeType = '標準';

      if (rh.analysis >= 72) {
        judgeType = '高分析・天然看破';
        text = cnt === 2
          ? `……司令官、${blunderOfficer.name}の「${blunderDesc}」はこれで2回目です。まさか内通者かと通信ログを精査しましたが……外部への漏洩はゼロ。つまり純粋な天然です。ある意味スパイより厄介ですね……。`
          : `${blunderOfficer.name}の「${blunderDesc}」、通算${cnt}回目……。何度精査しても内通の痕跡はなく、100%悪意なき不手際です司令官。人選の再考を強く推奨します……。`;
        sev = 'intel';
      } else if (rh.analysis <= 55 && rh.optimism <= 48) {
        judgeType = '低分析慎重・冤罪スパイ断定';
        text = `間違いありません司令官！！ ${blunderOfficer.name}の「${blunderDesc}」はこれで${cnt}回目、ただのミスなわけがない！！ 敵のスパイ（内通者）です、今すぐ憲兵隊を呼んでください！！`;
        sev = 'urgent';
      } else if (rh.tactics >= 78 && rh.optimism >= 58) {
        judgeType = 'パワハラ・理由不問干せ';
        text = `${blunderOfficer.name}の「${blunderDesc}」、これで${cnt}回目だぞ！ 敵のスパイだろうが単なる無能だろうが、味方を危険に晒す奴は同じだ！ さっさと予備役に回して干してしまえ司令官！`;
        sev = 'warn';
      } else if (rh.optimism >= 62) {
        judgeType = '楽観・天然擁護';
        text = `いや〜${blunderOfficer.name}の「${blunderDesc}」もこれで${cnt}回目ですけど、悪気はないんですよ！ ちょっとおっちょこちょいなだけで、スパイなわけないじゃないですか〜！`;
        sev = 'intel';
      } else {
        text = `司令官、${blunderOfficer.name}の「${blunderDesc}」がこれで${cnt}回目です……。意図的な工作なのか単なる不手際なのか、一度確認した方が良さそうですね。`;
      }

      state.pendingDialogues.push({
        at: state.time + 5.2,
        off: reviewer,
        unitId: null,
        text: text,
        sev: sev
      });
      // 天然擁護以外の辛辣評価（「天然／無能／スパイ扱い／干せ」）を言われた本人の逆ギレ・反論掛け合い！
      if (judgeType !== '楽観・天然擁護' && judgeType !== '標準') {
        const bh = blunderOfficer._h || {};
        const isTopGrad = blunderOfficer.bio && blunderOfficer.bio.academy && blunderOfficer.bio.academy.includes('首席');
        const isFemB = window.CIC.Personnel && window.CIC.Personnel.isFemaleOfficer ? window.CIC.Personnel.isFemaleOfficer(blunderOfficer) : false;
        let retort = '';
        if (isTopGrad) {
          retort = isFemB
            ? `なっ……無能とか天然とか失礼な！！ 私は${blunderOfficer.bio.academy}なんですよ！！ 想定外の現場が悪いんです！！`
            : `なっ……無能とか天然とか失礼な！！ 僕は${blunderOfficer.bio.academy}なんですよ！！ 想定外の現場が悪いんです！！`;
        } else if ((bh.analysis || 50) >= 65 && (bh.courage || 50) <= 42) {
          retort = `うぅ……頭では状況が分かってるのに、砲弾が飛んでくるとどうしてもパニックになるんです……！ スパイなんかじゃありません！！`;
        } else if ((bh.optimism || 50) >= 72) {
          retort = `ええ〜ひどいなぁ、スパイとか無能だなんて人聞きの悪い！ ちょっとうっかりしただけじゃないですか〜、そんな怒るとシワ増えますよ？`;
        } else {
          retort = `ちょっと待ってください、スパイだなんて濡れ衣です！！ 確かに不手際がありましたが、わざとじゃありません！`;
        }
        // 前線での天然やらかし履歴も「前線苦戦フラグ」として記録
        const blunderUnit = state.units.find(u => u.alive && u.officer.id === blunderOfficer.id);
        if (blunderUnit) blunderOfficer.hadFieldStruggle = true;
        state.pendingDialogues.push({
          at: state.time + 7.8,
          off: blunderOfficer,
          unitId: blunderUnit ? blunderUnit.id : null,
          text: retort,
          sev: 'warn'
        });
      }
      addDebugLog('AI:BLUNDER', `天然疑惑(${cnt}回目/${judgeType}): ${reviewer.name}が${blunderOfficer.name}の「${blunderDesc}」を評価`);
    }

    function addDecision(dec) {
      const item = Object.assign({
        id: decSeq++,
        createdAt: state.time,
        expiresAt: state.time + 55,
        title: '決裁要請',
        domain: 'ops', // ops | fire | intel | ew
        senderOfficer: null,
        advisorNote: null,
        intelNote: null,
        severity: 'warn',
        isFake: false,
        payload: {},
        onApprove: null,
        onReject: null,
        onVerify: null
      }, dec);

      // 情報分析官(intel)のバイアス：
      // ① 新政権内通者(moleLevel>=1)なら、もっともらしい建前で偽無線に嘘のお墨付き／本物の正規要請に妨害コメントを付ける！
      // ② 「低分析×慎重派」なら、本番ステージでは本物の正規要請まで「罠かも」と疑心暗鬼になる（偽陽性）！
      if (!isPractice && hqMap.intel && hqMap.intel.moleLevel >= 1) {
        const ml = hqMap.intel.moleLevel;
        if (item.isFake && Math.random() < Math.min(0.85, (ml === 2 ? 0.40 : 0.18) * moleStageScale)) {
          item.intelNote = `${hqMap.intel.name}(情報分析): 「暗号ヘッダ・発信源ともに問題ありません。緊急性が高いため即座の承認を推奨します。」`;
          addDebugLog('AI:MOLE', `内通妨害(Lv${ml}/係数${moleStageScale}): 情報分析官 ${hqMap.intel.name}が偽無線「${item.title}」に嘘のお墨付き`);
        } else if (!item.isFake && /正規火力要請|好機|奇襲|立体提案|大手柄/.test(item.title || '') && Math.random() < Math.min(0.70, (ml === 2 ? 0.26 : 0.12) * moleStageScale)) {
          item.intelNote = `${hqMap.intel.name}(情報分析): 「この要請は過剰殺傷や政治問題化のリスクが高いと分析します。新政権の方針も踏まえ却下を推奨します。」`;
          addDebugLog('AI:MOLE', `内通妨害(Lv${ml}/係数${moleStageScale}): 情報分析官 ${hqMap.intel.name}が正規要請「${item.title}」の却下を誘導`);
        }
      } else if (!item.isFake && !isPractice && hqMap.intel && hqMap.intel._h) {
        const ih = hqMap.intel._h;
        const isParanoidIntel = ih.analysis <= 55 && (ih.optimism <= 48 || ih.courage <= 40);
        const isSuspiciousTarget = /正規火力要請|好機|奇襲|立体提案|大手柄/.test(item.title || '');
        if (isParanoidIntel && isSuspiciousTarget && Math.random() < 0.45) {
          const ist = window.CIC.Personnel && window.CIC.Personnel.getSpeechStyle ? window.CIC.Personnel.getSpeechStyle(hqMap.intel) : 'male_polite';
          const paranoidLine = ist.startsWith('female')
            ? `ちょっと待ってください司令官！ 通信波形にわずかな揺らぎがあります……敵の偽無線か誘導の罠かもしれません！ 承認は危険ではないでしょうか！？`
            : `待ってください司令官！ この要請、発信タイミングが不自然です……敵の偽無線か誘導の罠かもしれません！ 承認は慎重にすべきです！`;
          item.intelNote = `${hqMap.intel.name}(情報分析・過敏警戒): 「${paranoidLine}」`;
          addDebugLog('AI:INTEL', `過敏警戒(偽陽性): ${hqMap.intel.name}(分析:${ih.analysis}/楽観:${ih.optimism})が正規要請「${item.title}」を罠と疑う`);
        }
      }

      // 該当領域が「一任（delegate）」なら本部スタッフが勝手に決裁する！
      const del = state.delegation[item.domain];
      if (del && del.mode === 'delegate' && !item.forceManual) {
        handleDelegatedDecision(item, del.officer);
        return;
      }

      // 後方勤務（本部スタッフ）の反射特性＋★昇進特権（参謀長格：猶予+12秒）により、司令官側の判断猶予に差をつける！
      if (del && del.officer && del.officer._h) {
        const sh = del.officer._h;
        const ref = sh.reflex !== undefined ? sh.reflex : 50;
        const promoExt = del.officer.promoted ? 12 : 0;
        const baseWindow = Math.max(15, item.expiresAt - state.time);
        if (ref <= 46 && sh.analysis >= 65) {
          // 熟考型：自分で精査・裏取りを抱え込んでから回すため、司令官の判断猶予が短くなる！（★昇進で+12秒緩和）
          const newWindow = Math.max(16, Math.round(baseWindow * 0.62) + promoExt);
          item.expiresAt = state.time + newWindow;
          item.advisorNote = (item.advisorNote ? item.advisorNote + ' ' : '') + `（※${del.officer.name}が熟考・精査してから上申したため判断猶予${promoExt ? '調整済' : '短め'}：残り${newWindow}秒）`;
          addDebugLog('AI:REFLEX', `本部熟考上申: ${del.officer.name}(反射:${ref}/分析:${sh.analysis}${promoExt ? '/★昇進+12s' : ''}) → 司令官判断猶予 ${Math.round(baseWindow)}s→${newWindow}s`);
        } else if (ref <= 46) {
          // 単純遅延型：事務処理がモタついて上申が遅れる
          const newWindow = Math.max(18, Math.round(baseWindow * 0.74) + promoExt);
          item.expiresAt = state.time + newWindow;
          addDebugLog('AI:REFLEX', `本部遅延上申: ${del.officer.name}(反射:${ref}/分析:${sh.analysis})の上申遅れ → 司令官判断猶予 ${Math.round(baseWindow)}s→${newWindow}s`);
        } else if (ref >= 74) {
          // 即断型：抱え込まず即座に上げてくるため、司令官の判断猶予が長くなる！
          const newWindow = Math.round(baseWindow * 1.25) + promoExt;
          item.expiresAt = state.time + newWindow;
          addDebugLog('AI:REFLEX', `本部即断上申: ${del.officer.name}(反射:${ref})が即座に回付 → 司令官判断猶予 ${Math.round(baseWindow)}s→${newWindow}s`);
        } else if (promoExt > 0) {
          item.expiresAt = state.time + baseWindow + promoExt;
        }
      }

      state.decisions.unshift(item);
      if (window.CIC.Audio) window.CIC.Audio.decisionAlert();
    }

    // 本部スタッフが「一任」で勝手に処理するロジック
    function handleDelegatedDecision(item, staff) {
      const h = staff._h;
      // 新政権内通者(moleLevel>=1)の委任サボタージュ：もっともらしい建前で偽無線を承認／本物の正規要請を却下！
      if (!isPractice && staff && staff.moleLevel >= 1) {
        const ml = staff.moleLevel;
        const isSelfProp = item.senderOfficer && item.senderOfficer.id === staff.id;
        if (item.isFake && Math.random() < Math.min(0.85, (ml === 2 ? 0.42 : 0.20) * moleStageScale)) {
          addDebugLog('AI:MOLE', `内通委任(Lv${ml}/係数${moleStageScale}): ${staff.name}が偽無線「${item.title}」を建前で意図的承認`);
          addLog({
            channel: 'summary',
            officerId: staff.id,
            sender: `${staff.slotLabel} ${staff.name}`,
            text: `【委任処理】「${item.title}」は人道上・緊急性から照合を待てないと判断し、私の権限で即時承認しました。`,
            severity: 'urgent'
          });
          if (item.onApprove) item.onApprove(true);
          triggerIntelMoleSuspicion(staff, '偽無線の独断承認');
          return;
        }
        if (!item.isFake && !isSelfProp && Math.random() < Math.min(0.70, (ml === 2 ? 0.28 : 0.14) * moleStageScale)) {
          addDebugLog('AI:MOLE', `内通委任(Lv${ml}/係数${moleStageScale}): ${staff.name}が正規要請「${item.title}」を建前で意図的却下`);
          addLog({
            channel: 'summary',
            officerId: staff.id,
            sender: `${staff.slotLabel} ${staff.name}`,
            text: `【委任処理】「${item.title}」は民間被害や予算・燃料超過の懸念があるため、新政権の方針に従い却下しました。`,
            severity: 'warn'
          });
          if (item.onReject) item.onReject(true);
          triggerIntelMoleSuspicion(staff, '正規要請の建前却下');
          return;
        }
      }
      // 偽無線を分析力＋反射特性＋★昇進特権(+15%)＋センサー投資(+10%/Lv)に応じた確率で見抜く
      if (item.isFake) {
        const ref = h.reflex !== undefined ? h.reflex : 50;
        const isDeliberate = ref <= 46 && h.analysis >= 65;
        const isSnap = ref >= 74;
        const refMod = isDeliberate ? 0.08 : (isSnap ? -0.07 : 0);
        const promoMod = staff.promoted ? 0.15 : 0;
        const sensorMod = (upgrades.sensors || 0) * 0.10;
        const detectProb = Math.max(0.08, Math.min(0.98, 0.08 + ((h.analysis - 42) / 40) * 0.88 + refMod + promoMod + sensorMod));
        const caught = Math.random() < detectProb;
        addDebugLog('AI:DELEGATE', `${staff.name}(分析:${h.analysis}/反射:${ref}/見抜き率:${Math.round(detectProb * 100)}%)が偽無線「${item.title}」を審査 → ${caught ? '見抜いて却下' : '騙されて承認'}`);
        if (caught) {
          state.fakeRadiosBlocked++;
          const blockLine = isDeliberate
            ? `【熟考看破】「${item.title}」の電文ヘッダと語調を精査した結果、敵の偽無線と断定し却下しました！`
            : `【委任処理】今の「${item.title}」は偽無線と判断し、私の権限で却下しました！`;
          addLog({
            channel: 'summary',
            officerId: staff.id,
            sender: `${staff.slotLabel} ${staff.name}`,
            text: blockLine,
            severity: 'intel'
          });
          addAarEvent('good_call', `${staff.name}が偽無線を委任却下`, '偽の要請を却下', '有能な本部スタッフが敵の欺瞞工作を未然に防いだ', staff.id);
        } else {
          const fakeApproveLine = staff.isNepotismSon
            ? `【委任処理】司令官、なんか急ぎっぽかったんで「${item.title}」をボクの権限で承認しときましたよ〜♪`
            : (isSnap
              ? `【即断委任】緊急と判断し、確認を省いて「${item.title}」を即決承認しました！`
              : `【委任処理】司令官のお手を煩わせぬよう、「${item.title}」を私の権限で承認しました！`);
          addLog({
            channel: 'summary',
            officerId: staff.id,
            sender: `${staff.slotLabel} ${staff.name}`,
            text: fakeApproveLine,
            severity: 'urgent'
          });
          if (item.onApprove) item.onApprove(true);
        }
        return;
      }

      // 通常の要請：
      // ・自分自身が提案した具申はセルフ却下せず必ず承認！
      // ・撤退/後退要請はエリート・楽観参謀が却下しがち（h.optimism < 65 で承認）
      // ・攻勢/好機/奇襲/大手柄/補給線対策は高戦術眼・高野心参謀なら積極的に承認！
      // ・火力要請は独断/野心参謀が承認しがち
      const isSelfProposal = item.senderOfficer && staff && item.senderOfficer.id === staff.id;
      const isRetreatReq = /後退|撤退|損耗具申/.test(item.title || '');
      const isPanicFireReq = /【緊急】/.test(item.title || '');
      const isSupplySupportReq = /緊急整備|フルリペア|補給/.test(item.title || '');
      // 低分析×慎重派の参謀は、本物の正規要請も「偽無線・罠かも」と過敏に却下（偽陽性）することがある！（能天気なご子息や高楽観は除外）
      const isParanoidStaff = !isPractice && !isSelfProposal && !isSupplySupportReq && !isRetreatReq
        && !staff.isNepotismSon && h.analysis <= 55 && h.optimism <= 52 && (h.optimism <= 46 || h.courage <= 38);
      if (isParanoidStaff && Math.random() < 0.25) {
        addDebugLog('AI:DELEGATE', `${staff.name}(分析:${h.analysis}/楽観:${h.optimism})が正規要請「${item.title}」を偽無線と誤認 → 過敏却下`);
        addLog({
          channel: 'summary',
          officerId: staff.id,
          sender: `${staff.slotLabel} ${staff.name}`,
          text: `【過敏却下】「${item.title}」は敵の偽無線・誘導の罠の懸念が拭えないため、安全策として私の権限で却下しました！`,
          severity: 'warn'
        });
        if (item.onReject) item.onReject(true);
        return;
      }
      const autoApprove = isSelfProposal
        ? true
        : (item.domain === 'fire')
          ? (isSupplySupportReq
            ? true
            : (isPanicFireReq
              ? (h.autonomy > 50 || h.ambition > 60)
              : (h.autonomy > 50 || h.ambition > 60 || h.analysis >= 58 || h.tactics >= 58)))
          : (isRetreatReq ? (h.optimism < 65) : (h.tactics >= 65 || h.ambition >= 65 || h.optimism < 65));
      addDebugLog('AI:DELEGATE', `${staff.name}(戦術:${h.tactics}/楽観:${h.optimism}/独断:${h.autonomy}/野心:${h.ambition})が「${item.title}」を委任審査 → ${autoApprove ? '承認' : '却下'}`);
      addLog({
        channel: 'summary',
        officerId: staff.id,
        sender: `${staff.slotLabel} ${staff.name}`,
        text: `【委任処理】「${item.title}」を${autoApprove ? '承認' : '却下'}しました（事後報告）。`,
        severity: 'normal'
      });
      if (autoApprove && item.onApprove) item.onApprove(true);
      if (!autoApprove) {
        // 後退・撤退具申を委任却下した直後に、同じ参謀の自動指揮が同秒で後退命令を出す競合を防止
        if (isRetreatReq && item.senderOfficer) {
          const reqUnit = state.units.find(u => u.officer && u.officer.id === item.senderOfficer.id);
          if (reqUnit) reqUnit.opsIgnoreRetreatUntil = state.time + 28;
        }
        if (item.onReject) item.onReject(true);
      }
    }

    // 司令官の実行キューにタスクを積む（処理時間がかかる＝手動だと詰む！CIC設備投資で短縮）
    function enqueueCommand(label, durationSec, execFn) {
      const speedMod = Math.max(0.45, 1 - (upgrades.cicSpeed || 0) * 0.18);
      const dur = Math.max(0.8, durationSec * speedMod);
      state.commandQueue.push({
        label: label,
        duration: dur,
        remaining: dur,
        execFn: execFn
      });
    }

    // 本部5枠目「連絡・監査参謀」による上層部・人道委電話の代理応対（性格別6パターン：内通者／ブチ切れ／パニック／ド正論論破／テキトーお調子者／大人の丸め込み）
    function runLiaisonProxyCall(li, callerLabel, callTitle, nags, isPacifismProtest) {
      const lh = li._h || {};
      const isLiMole = (li.moleLevel || 0) >= 1;
      const isLiFem = window.CIC.Personnel && window.CIC.Personnel.isFemaleOfficer ? window.CIC.Personnel.isFemaleOfficer(li) : false;

      let style = 'smooth'; // 大人の社交・丸め込み型
      if (isLiMole) style = 'mole';
      else if ((lh.courage || 50) <= 40) style = 'panic';
      else if ((lh.optimism || 50) >= 70 && (lh.analysis || 50) <= 55) style = 'casual';
      else if ((lh.courage || 50) >= 74 && (lh.autonomy || 50) >= 66 && (lh.analysis || 50) <= 64) style = 'rage';
      else if ((lh.analysis || 50) >= 72 && (lh.optimism || 50) <= 45) style = 'logic';

      const openerMap = {
        mole: `${callerLabel}から「${callTitle}」の直電が入りました。司令官は指揮を続けてください、私が丁寧に取り次ぎます。`,
        rage: isLiFem
          ? `${callerLabel}からうるさい直電が来ました！ 司令官は黙って戦ってください、私が一喝してやります！`
          : `${callerLabel}からクソ面倒な直電が来たぞ！ 司令官は指揮に集中しろ、俺がガツンと言ってやる！`,
        panic: `ひぃっ、${callerLabel}から司令官宛の直電です……！ わ、私が代わりに出ますね、怒られないといいんですけど……！`,
        logic: `${callerLabel}から「${callTitle}」の直電です。司令官は指揮を継続してください、データに基づいて私が論理的に応対します。`,
        casual: `おっ、${callerLabel}から直電っすね〜！ 司令官は気にせず戦っちゃってください、俺がテキトーにあしらっときますよ♪`,
        smooth: `${callerLabel}から「${callTitle}」の直電が入りました！ 司令官はそのまま指揮を続けてください、ここは私がうまく受け流します！`
      };

      addLog({
        channel: 'summary',
        officerId: li.id,
        sender: `📞 連絡・監査参謀 ${li.name}【代理応対】`,
        text: openerMap[style],
        severity: 'intel'
      });

      const casualLucky = Math.random() < 0.5;
      const repliesByStyle = {
        mole: isPacifismProtest ? [
          `なるほど……ご指摘ありがとうございます。現場の配慮が足りていなかった点は否めませんね。`,
          `ええ、仰る通りです。委員会の基準に照らせば、当旅団の対応に問題があったと認めざるを得ません。`,
          `通話終了しました司令官。波風を立てないよう、先方の追加精算と厳重注意の申し入れを全面的に受け入れて収めておきました。（罰金 +20 Cr ／ 上層部評価 -2%）`
        ] : [
          `はい、承知しております。当旅団の現場管理が少し行き届いていない面もありまして、恐縮です。`,
          `仰る通りです。ご指導いただいた基準については、司令官の判断ミスも含めて正確に報告書へ記載しておきます。`,
          `通話終了しました司令官。先方のご機嫌を損ねないよう、当方の管理不備を認める形で穏便に収めておきました。（上層部評価 -3%）`
        ],
        rage: isLiFem ? [
          `はぁ！？ こっちは今、敵の戦車と命懸けで撃ち合っているんですよ！！`,
          `野鳥だのエコだの机上の空論を並べるなら、今すぐ前線に出てきて敵に向かって言ってみてください！！`,
          `うるさいですね！ 作戦が終わったらいくらでも聞いてあげますから今は黙っていてください！！（ガチャン！！）（上層部評価 -4% ／ 全前線の信頼 +4！）`
        ] : [
          `あぁ！？ こっちは今、敵の戦車と命懸けで撃ち合ってんだよ！！`,
          `野鳥だのエコだの綺麗事ほざくなら、お前らが前線に出てきて敵戦車に言ってみろや！！`,
          `うるせぇ！ 戦が終わったら聞いてやるから今は黙ってろ！！（ガチャン！！）（上層部評価 -4% ／ 全前線の信頼 +4！）`
        ],
        panic: [
          `ひぃっ、すみません！！ そ、そんなつもりじゃなかったんです、怒鳴らないでください……！`,
          `わ、分かりました！ 原稿用紙10枚でもチェックリスト48項目でも何でも書きますから……！`,
          isPacifismProtest
            ? `うぅ……すみません司令官、先方の剣幕に完全に押し切られて謝り倒してしまいました……（拘束回避 ／ 罰金10 Cr軽減のみ）`
            : `うぅ……すみません司令官、勢いに呑まれて謝り倒すだけで精一杯でした……（拘束回避 ／ 評価・予算変動なし）`
        ],
        logic: [
          isPacifismProtest
            ? `ご指摘の「拡声器で3回呼びかけ」ですが、敵戦車の主砲リロード時間は6秒。実行すれば味方が全滅します。物理的に不可能です。`
            : `ご指摘の0.4%の超過ですが、防衛線が突破された場合の国家経済損失と比較すると誤差0.001%未満です。`,
          `規定の条文第14条但し書き「緊急防衛時の現場裁量」に完全に合致しています。よって当旅団に一切の瑕疵はありません。`,
          isPacifismProtest
            ? `反論がないようでしたら通話を終了します。……ふぅ、データで完全に黙らせましたよ司令官。（拘束回避 ／ 罰金30 Cr軽減 ／ 上層部評価 +1%）`
            : `論理的に反論がないようですので通話を終了します。……少し角は立ちましたが黙らせましたよ司令官。（拘束回避 ／ 上層部評価 +1% ／ 予算 +30 Cr）`
        ],
        casual: [
          `はいは〜い、了解っすよ〜♪ ……あっ、今ちょっと戦車のエンジン音うるさくて聞こえづらくて〜！`,
          isPacifismProtest
            ? `えっ、平和ワークショップに謝罪コメントすか？ じゃあ俺、明日ニコニコしながら手を振っときますね〜！ ハハハ！`
            : `えっ、ホチキス斜め45度すか？ じゃあ俺、気合い入れて60度にしときますね〜！ ハハハ！`,
          casualLucky
            ? `あ〜もしも〜し？ 電波悪くなってきちゃったんで切りま〜す♪ ……いや〜ノリで乗り切っちゃいましたね司令官！（拘束回避 ／ 上層部評価 +2%${isPacifismProtest ? ' ／ 罰金15 Cr軽減' : ' ／ 予算 +20 Cr'}）`
            : `あ〜もしも〜し？ 電波悪いんで切りま〜す♪ ……あれっ、最後めっちゃ怒鳴ってた気がすんなぁ、ヤバいっすかね？（拘束回避 ／ 上層部評価 -2%）`
        ],
        smooth: [
          `はい、もちろんです！ 現場も極力配慮しておりますが、まず市民を守るのが最優先ですので……（小声：司令官、気にせず指揮をどうぞ！）`,
          isPacifismProtest
            ? `ええ、ご意見は重く受け止めております。人道配慮の報告書は後ほど私の方で完璧に揃えてお渡ししますよ！`
            : `ええ、書類の書式もホチキスの角度もバッチリ揃えて提出しますから、現場の判断はお任せください！`,
          isPacifismProtest
            ? `ふぅ……ようやく切りました！ 司令官、何とかうまく丸め込んでおきましたよ！（拘束回避 ／ 罰金25 Cr軽減 ／ 上層部評価 +2%）`
            : `ふぅ……ようやく通話が終わりました！ 司令官、うまく取り次いで予算も引き出しておきましたよ！（22秒拘束回避 ／ 上層部評価 +4% ／ 予算 +40 Cr）`
        ]
      };

      const replies = repliesByStyle[style] || repliesByStyle.smooth;
      const listNags = (nags && nags.length > 0) ? nags : [`もしもし司令官！？ 今すぐ釈明してください！`];
      const stepSec = isPacifismProtest ? 5.2 : 5.6;

      listNags.forEach((nag, idx) => {
        state.pendingDialogues.push({
          at: state.time + 2.5 + idx * stepSec,
          off: null,
          customSender: `📞 ${callerLabel}`,
          channel: 'summary',
          text: nag,
          sev: 'warn'
        });
        const isLast = idx === listNags.length - 1;
        state.pendingDialogues.push({
          at: state.time + 5.0 + idx * stepSec,
          off: li,
          unitId: null,
          channel: 'summary',
          text: replies[idx] || replies[replies.length - 1],
          sev: (isLast && (style === 'mole' || style === 'rage' || (style === 'casual' && !casualLucky))) ? 'warn' : 'intel',
          onTrigger: isLast ? () => {
            state.liaisonCallStyleById = state.liaisonCallStyleById || {};
            state.liaisonCallStyleById[li.id] = style;
            if (style === 'mole') {
              if (isPacifismProtest) {
                state.politicalPenalty += 20;
                if (campaign) campaign.hqFavor = Math.max(20, (campaign.hqFavor !== undefined ? campaign.hqFavor : 75) - 2);
                addDebugLog('AI:MOLE', `連絡・監査サボタージュ: 内通者${li.name}が人道委抗議電話で丁寧な振りをしつつ追加罰金(+20Cr)を承諾`);
                triggerIntelMoleSuspicion(li, '人道委員会への不自然な譲歩・追加罰金承諾');
              } else {
                if (campaign) campaign.hqFavor = Math.max(20, (campaign.hqFavor !== undefined ? campaign.hqFavor : 75) - 3);
                addDebugLog('AI:MOLE', `連絡・監査サボタージュ: 内通者${li.name}が上層部電話で丁寧な振りをしつつ司令官の不備を強調(-3%)`);
                triggerIntelMoleSuspicion(li, '上層部電話での不自然な自己責任押し付け');
              }
            } else if (style === 'rage') {
              if (campaign) campaign.hqFavor = Math.max(20, (campaign.hqFavor !== undefined ? campaign.hqFavor : 75) - 4);
              state.units.forEach(u => { if (u.alive) u.officer.trust = Math.min(100, u.officer.trust + 4); });
              // ガチャ切りは現場人気は上がるが上層部を怒らせたため、本人の査定プラスは±0（nullで戦史ハイライトのみ記録）
              addAarEvent('good_call', `${li.name}が${callerLabel}の直電を一喝ガチャ切り！`, '連絡・監査参謀が上層部のクソ電話にブチ切れて撃退', '上層部評価は-4%下がったが、前線全部隊から大歓声が上がり信頼+4', null);
            } else if (style === 'panic') {
              if (isPacifismProtest) state.politicalPenalty = Math.max(0, state.politicalPenalty - 10);
            } else if (style === 'logic') {
              if (isPacifismProtest) {
                state.politicalPenalty = Math.max(0, state.politicalPenalty - 30);
                if (campaign) campaign.hqFavor = Math.min(100, (campaign.hqFavor !== undefined ? campaign.hqFavor : 75) + 1);
              } else {
                if (campaign) {
                  campaign.hqFavor = Math.min(100, (campaign.hqFavor !== undefined ? campaign.hqFavor : 75) + 1);
                  campaign.budget = (campaign.budget || 0) + 30;
                }
              }
              addAarEvent('good_call', `${li.name}が${callerLabel}の直電をデータで完全論破！`, '連絡・監査参謀が理屈と条文で上層部のクレームを黙らせた', '司令官を拘束させずに電話を撃退し、最大限の実利を確保した', li.id);
            } else if (style === 'casual') {
              state.casualPhoneShieldIds = state.casualPhoneShieldIds || {};
              state.casualPhoneShieldIds[li.id] = (state.casualPhoneShieldIds[li.id] || 0) + 1;
              if (casualLucky) {
                if (isPacifismProtest) state.politicalPenalty = Math.max(0, state.politicalPenalty - 15);
                else if (campaign) campaign.budget = (campaign.budget || 0) + 20;
                if (campaign) campaign.hqFavor = Math.min(100, (campaign.hqFavor !== undefined ? campaign.hqFavor : 75) + 2);
                addAarEvent('good_call', `${li.name}が${callerLabel}の直電をノリとボケで煙に巻いた！`, '適当な相槌と電波切断テクで司令官の拘束を回避', '上層部とのクソ長い電話をノリで乗り切り、指揮の時間を守った', li.id);
              } else {
                if (campaign) campaign.hqFavor = Math.max(20, (campaign.hqFavor !== undefined ? campaign.hqFavor : 75) - 2);
                addAarEvent('bluff', `${li.name}が${callerLabel}の直電を適当にあしらい怒らせた`, 'ボケ倒して電話を切ったことで上層部を怒らせた', '司令官の拘束は防いだが、上層部評価が-2%低下した', li.id);
              }
            } else {
              if (isPacifismProtest) {
                state.politicalPenalty = Math.max(0, state.politicalPenalty - 25);
                if (campaign) campaign.hqFavor = Math.min(100, (campaign.hqFavor !== undefined ? campaign.hqFavor : 75) + 2);
              } else {
                if (campaign) {
                  campaign.hqFavor = Math.min(100, (campaign.hqFavor !== undefined ? campaign.hqFavor : 75) + 4);
                  campaign.budget = (campaign.budget || 0) + 40;
                }
              }
              addAarEvent('good_call', `${li.name}が${callerLabel}の直電を華麗に代理応対！`, '連絡・監査参謀への委任により司令官の電話拘束を回避', '戦線指揮を止めずに上層部評価と予算を確保した', li.id);
            }
          } : null
        });
      });
    }

    // 敵スポーン（NORMALモードは敵HP・攻撃力を+18%強化して緊張感を高める）
    function spawnWave(w) {
      const sec = getSector(w.sector);
      const spec = ENEMY_TYPES[w.type];
      const diffMult = isPractice ? 1.0 : (isHardDiff ? 1.32 : (isNormalDiff ? 1.18 : 1.0));
      for (let i = 0; i < w.count; i++) {
        const hpVal = Math.round(spec.hp * diffMult);
        state.enemies.push({
          id: `e${enemySeq++}`,
          type: w.type,
          label: spec.label,
          x: sec.x + (Math.random() - 0.5) * 32,
          y: sec.y + (Math.random() - 0.5) * 32,
          targetSectorId: w.target,
          hp: hpVal,
          maxHp: hpVal,
          atk: Math.round(spec.atk * diffMult),
          speed: spec.speed,
          score: spec.score,
          alive: true
        });
      }
      // センサーが断片的に反応（ノイズ混じり）
      if (Math.random() < 0.75) {
        const fakeCount = Math.max(1, w.count + Math.floor((Math.random() - 0.5) * 3));
        upsertPerceivedEnemy(`sensor_${w.sector}`, sec.x + (Math.random() - 0.5) * 40, sec.y + (Math.random() - 0.5) * 40, '正体不明反応', fakeCount, 48, 35, 'sensor');
      }
    }

    function upsertPerceivedEnemy(key, x, y, label, count, confidence, radius, source) {
      const existing = state.perceivedEnemies.find(p => p.key === key);
      if (existing) {
        existing.x = x;
        existing.y = y;
        existing.label = label;
        existing.count = count;
        existing.confidence = confidence;
        existing.radius = radius;
        existing.source = source;
        existing.updatedAt = state.time;
      } else {
        state.perceivedEnemies.push({
          key: key,
          x: x,
          y: y,
          label: label,
          count: count,
          confidence: confidence,
          radius: radius,
          source: source,
          updatedAt: state.time
        });
      }
    }

    // 砲撃実行（Truth Worldで着弾。safeMode=trueの正規要請は味方誤射なし＆精度向上！）
    function executeArtillery(tx, ty, byStaff, safeMode, requesterUnitId) {
      if (state.artilleryAmmo <= 0) {
        addLog({ channel: 'system', sender: '火力管制', text: '砲撃弾薬が尽きています！', severity: 'warn' });
        return;
      }
      state.artilleryAmmo--;
      state.artilleryCooldown = 16;

      // 政治制約ペナルティ（OP-04 燃料節約令 / OP-05 人命重視令）＋ 現場＆本部のブチ切れ反論！
      const isFemOff = (off) => window.CIC.Personnel && window.CIC.Personnel.isFemaleOfficer ? window.CIC.Personnel.isFemaleOfficer(off) : false;
      if (stage.politicalRule === 'fuel_crisis') {
        state.politicalPenalty += 35;
        addLog({ channel: 'summary', sender: '新政権・監察官', text: `【燃料節約令違反】砲撃支援の燃料・弾薬消費を確認！「国民の生活が大事」ですよ司令官！（次期予算 -35 Cr）`, severity: 'warn' });
        const angryU = state.units.find(u => u.alive && (u.officer._h.autonomy >= 60 || u.officer._h.courage >= 70)) || state.units.find(u => u.alive);
        if (angryU) {
          const angryFem = isFemOff(angryU.officer);
          const fuelRants = angryFem ? [
            `いい加減にしてください監察官！！ 国民の生活を守るために戦っているんですよ！！ 文句があるならご自分で前線に出て戦車を止めてみてください！！`,
            `ふざけないでください！！ こっちは命懸けで敵を止めているんです！ 安全な議事堂でガソリン代を計算している暇があるなら黙っていてください！！`,
            `司令官、あの監察官の回線を切ってもいいですか！？ 弾をケチって市街地が焼けたら本末転倒でしょう！！`
          ] : [
            `うるせぇ監察官！！ 国民の生活を守るために戦ってんだろうが！！ 文句があるならお前が前線で竹槍持って戦車止めろや！！`,
            `ふざけるな！！ こっちは命懸けで敵を止めてんだ！ 安全な議事堂でガソリン代計算してる暇があるなら黙ってろ！！`,
            `司令官、あの監察官の回線ぶち切っていいですか！？ 弾ケチって市街地が焼けたら本末転倒だろうが！！`
          ];
          state.pendingDialogues.push({
            at: state.time + 1.8,
            off: angryU.officer,
            unitId: angryU.id,
            text: fuelRants[Math.floor(Math.random() * fuelRants.length)],
            sev: 'urgent'
          });
          // 非反骨（autonomy <= 55）の楽観・事なかれ隊員だけをなだめ役に選出！
          const peacemaker = state.units.find(u => u.alive && u.id !== angryU.id && u.officer._h.autonomy <= 55 && (u.officer._h.optimism >= 62 || u.officer._h.autonomy <= 40));
          if (peacemaker && Math.random() < 0.45) {
            const pmStyle = window.CIC.Personnel && window.CIC.Personnel.getSpeechStyle ? window.CIC.Personnel.getSpeechStyle(peacemaker.officer) : 'male_polite';
            const pmPolite = pmStyle.startsWith('female') || pmStyle === 'male_polite';
            const usedGovJoke = campaign && campaign.seenGovPeacemaker;
            if (!usedGovJoke) {
              if (campaign) campaign.seenGovPeacemaker = true;
              state.pendingDialogues.push({
                at: state.time + 3.8,
                off: peacemaker.officer,
                unitId: peacemaker.id,
                text: pmPolite
                  ? `まあまあ${angryU.officer.name}、政府の方針ですし仕方ありませんよ……`
                  : `まあまあ${angryU.officer.name}、政府の言うことだから仕方ないって〜……`,
                sev: 'intel'
              });
              state.pendingDialogues.push({
                at: state.time + 5.6,
                off: angryU.officer,
                unitId: angryU.id,
                text: angryFem ? `あなた、どっちの味方なんですか！！` : `お前どっちの味方だよ！！`,
                sev: 'warn'
              });
            } else {
              state.pendingDialogues.push({
                at: state.time + 3.8,
                off: peacemaker.officer,
                unitId: peacemaker.id,
                text: pmPolite
                  ? `落ち着いてください${angryU.officer.name}、政治の愚痴は作戦が終わってからにしましょう！`
                  : `落ち着けよ${angryU.officer.name}、議事堂への文句は敵を片付けてからにしようぜ！`,
                sev: 'intel'
              });
            }
          }
        }
      } else if (stage.politicalRule === 'pacifism') {
        state.politicalPenalty += 60;
        state.scorePoints = Math.max(0, state.scorePoints - 80);
        addLog({ channel: 'summary', sender: '新政権・人道委員', text: `【過剰殺傷厳禁令違反】面制圧砲撃を確認！ 敵兵の命も尊いのです、厳重に抗議します！（次期予算 -60 Cr）`, severity: 'urgent' });
        // OP-05限定：面制圧砲撃を使うたびに人道委員会から司令官直通の抗議電話がかかってくる！（回数に応じて4パターンでエスカレート！）
        if (!state.decisions.some(d => d.isHqInquiry) && state.time >= (state.hqCallBusyUntil || 0)) {
          state.op5ProtestCallCount = (state.op5ProtestCallCount || 0) + 1;
          const callPatterns = [
            {
              title: '【人道委・抗議直電】面制圧砲撃の使用に関する至急釈明',
              advisorNote: '新政権・人道委員: 「今すぐ司令官を出してください！ なぜ人命重視令を破って砲撃したのですか！？（※承認＝18秒間釈明拘束・上層部評価+3%＆罰金30Cr軽減 ／ 却下＝ガチャ切り・上層部評価-5%＆現場士気UP）」',
              startLog: `【司令官釈明中】人道委員からの激しい抗議電話に対応中……！（※18秒間、司令官は決裁・直接操作不可！ 罰金30Cr軽減＆評価+3%）`,
              nags: [
                `もしもし司令官！？ さっきの砲撃、本当に『対話の余地』はゼロだったんですか？ まず拡声器で3回は平和的に呼びかけました？`,
                `敵の戦車が撃ってくるのだって、きっと何か事情があるんですよ！ 相手の立場に立って寄り添う姿勢が、今の軍には圧倒的に欠けています！`,
                `今回の件、反省文と再発防止策を400字詰め原稿用紙10枚で提出してくださいね？ いや、戦場が忙しいとか言い訳は聞きませんよ！`
              ],
              rejectLog: `「あっ、もしもし！？ 電話を切りましたね司令官！？ この暴挙、必ず問題視しますからね！！」（上層部評価 -5% ／ 現場の士気UP）`
            },
            {
              title: '【人道委・抗議直電②】砲撃の騒音・自然環境への配慮不足について',
              advisorNote: '新政権・環境人道委員: 「また砲撃しましたね！？ 爆音で付近の生態系が脅かされています、今すぐ司令官から説明を！（※承認＝18秒間釈明拘束・上層部評価+3%＆罰金30Cr軽減 ／ 却下＝ガチャ切り・上層部評価-5%＆現場士気UP）」',
              startLog: `【司令官釈明中】環境・人道委員からの騒音クレーム電話に対応中……！（※18秒間、司令官は決裁・直接操作不可！ 罰金30Cr軽減＆評価+3%）`,
              nags: [
                `もしもし司令官！？ さっきの砲撃、音が大きすぎて付近の野鳥が驚いて飛び立ったって苦情が来てるんですよ！`,
                `どうしても撃つなら、せめて大砲に消音器をつけるとか、煙の出ないエコ砲弾にするとか、そういう工夫ができないんですか！？`,
                `次回からは砲撃の48時間前までに『環境アセスメント報告書』を提出して、委員会の承認印をもらってからにしてくださいね！`
              ],
              rejectLog: `「ちょっ、切らないでください！！ 野鳥と自然の気持ちを何だと思ってるんですか司令官！！」（上層部評価 -5% ／ 現場の士気UP）`
            },
            {
              title: '【人道委・抗議直電③】SNS炎上に伴う緊急コンプライアンス指導',
              advisorNote: '新政権・広報人道委員: 「首都のSNSで軍の砲撃が大炎上しています！ イメージ回復策を今すぐ司令官と協議します！（※承認＝18秒間釈明拘束・上層部評価+3%＆罰金30Cr軽減 ／ 却下＝ガチャ切り・上層部評価-5%＆現場士気UP）」',
              startLog: `【司令官釈明中】広報・人道委員からのコンプライアンス指導電話に対応中……！（※18秒間、司令官は決裁・直接操作不可！ 罰金30Cr軽減＆評価+3%）`,
              nags: [
                `もしもし司令官、大変なことになってますよ！ さっきの砲撃、首都のSNSで『軍がやりすぎ』ってトレンド1位になってるんですから！`,
                `イメージ回復のため、明日全中隊に『敵兵と手を取り合う平和ワークショップ』へ強制参加してもらいますからね！ 出席必須です！`,
                `あと今後は砲撃ボタンを押す前に『本当に愛のある選択か？』って3回声に出して唱えるルール、今すぐ現場へ徹底してください！`
              ],
              rejectLog: `「あっ！！ 世論の声を無視してガチャ切りですか！？ 記者会見で全部バラしますからね！！」（上層部評価 -5% ／ 現場の士気UP）`
            },
            {
              title: '【人道委・抗議直電④】度重なる厳禁令違反・公開オンライン聴聞',
              advisorNote: '新政権・人道委員長: 「もう何回目の違反ですか！？ 市民チャンネルで生配信しながら司令官の言い分を聞きます！（※承認＝18秒間釈明拘束・上層部評価+3%＆罰金30Cr軽減 ／ 却下＝ガチャ切り・上層部評価-5%＆現場士気UP）」',
              startLog: `【司令官釈明中】人道委員長の生配信つき公開抗議電話に対応中……！（※18秒間、司令官は決裁・直接操作不可！ 罰金30Cr軽減＆評価+3%）`,
              nags: [
                `もう何回目ですか司令官！？ 堪忍袋の緒が切れました、この通話、今『平和を愛する市民チャンネル』で生配信してますからね！`,
                `ほら見てくださいコメント欄！ 『司令官は心の余裕が足りない』『もっと話し合え』って300件も書き込まれてますよ！`,
                `せめて今この電話越しに、敵軍の皆さんへ向けて『乱暴してごめんなさい』って一言謝ってください！ はい、カメラに向かってどうぞ！`
              ],
              rejectLog: `「うわっ、生配信中に通話を切られました！！ 皆さん見ましたか、これが軍の横暴です！！」（上層部評価 -5% ／ 現場の士気UP）`
            }
          ];
          const cp = callPatterns[(state.op5ProtestCallCount - 1) % callPatterns.length];
          if (window.CIC.Audio && window.CIC.Audio.phoneRing) window.CIC.Audio.phoneRing();
          // 本部5枠目「連絡・監査参謀」が一任(delegate)なら、司令官を拘束せず横で性格別の代理応対！
          if (state.delegation.liaison && state.delegation.liaison.mode === 'delegate' && hqMap.liaison) {
            runLiaisonProxyCall(hqMap.liaison, '新政権・人道委員', cp.title, cp.nags, true);
          } else {
            addDecision({
              title: cp.title,
              domain: 'ops',
              forceManual: true,
              isHqInquiry: true,
              senderOfficer: null,
              advisorNote: cp.advisorNote,
              severity: 'urgent',
              onApprove: () => {
                state.hqCallBusyUntil = state.time + 18;
                state.hqCallWasBusy = true;
                state.hqCallFinishMsg = `【電話終了・指揮復帰】人道委員会への釈明がようやく終わりました！ 司令官、決裁と指揮を再開できます！（罰金30 Cr軽減 ／ 上層部評価 +3%）`;
                state.politicalPenalty = Math.max(0, state.politicalPenalty - 30);
                if (campaign) campaign.hqFavor = Math.min(100, (campaign.hqFavor !== undefined ? campaign.hqFavor : 75) + 3);
                addLog({
                  channel: 'summary',
                  sender: '📞 新政権・人道委員会',
                  text: cp.startLog,
                  severity: 'warn'
                });
                // 拘束中にくどくてイライラする抗議長文が3連発で流れてくる！
                cp.nags.forEach((nag, idx) => {
                  state.pendingDialogues.push({
                    at: state.time + 3.5 + idx * 5.0,
                    off: null,
                    customSender: '📞 新政権・人道委員',
                    channel: 'summary',
                    text: nag,
                    sev: 'warn'
                  });
                });
              },
              onReject: () => {
                if (campaign) campaign.hqFavor = Math.max(20, (campaign.hqFavor !== undefined ? campaign.hqFavor : 75) - 5);
                state.units.forEach(u => { if (u.alive) u.officer.trust = Math.min(100, u.officer.trust + 2); });
                addLog({
                  channel: 'summary',
                  sender: '📞 新政権・人道委員会',
                  text: cp.rejectLog,
                  severity: 'warn'
                });
              }
            });
          }
        }
        const angryU = state.units.find(u => u.alive && (u.officer._h.autonomy >= 60 || u.officer._h.courage >= 70)) || state.units.find(u => u.alive);
        if (angryU) {
          const angryFem = isFemOff(angryU.officer);
          const pacRants = angryFem ? [
            `敵兵の命が尊いですって！？ じゃあ私たち味方と市民の命はどうでもいいんですか！！ あなた方、本当に味方側の人間なんですか！？`,
            `人道委員とやら、今すぐこの前線に出てきて敵戦車に向かって「話し合おう」と叫んでみてください！！ 吹き飛ばされてから言ってください！！`,
            `冗談じゃないです！！ 敵はこっちを殺しに来ているんですよ！！ 綺麗な理想論を語るなら前線の塹壕で一緒に砲弾を浴びてみてください！！`
          ] : [
            `敵兵の命が尊いだと！？ じゃあ俺たち味方と市民の命はどうでもいいってのか！！ お前ら本当に味方側の人間か！？`,
            `人道委員とやら、今すぐこの前線に出てきて敵戦車に向かって「話し合おう」って叫んでみろよ！！ 吹き飛ばされてから言え！！`,
            `ふざけんな！！ 敵はこっちを殺しに来てんだぞ！！ 綺麗な理想論ほざくなら前線の塹壕で一緒に砲弾浴びてみろ！！`
          ];
          state.pendingDialogues.push({
            at: state.time + 1.8,
            off: angryU.officer,
            unitId: angryU.id,
            text: pacRants[Math.floor(Math.random() * pacRants.length)],
            sev: 'urgent'
          });
          state.pendingDialogues.push({
            at: state.time + 3.8,
            off: hqMap.fire,
            unitId: null,
            text: `（ため息）……司令官、人道委員会のクレーム回線は「電波障害で途絶した」ことにして切っておきますね。`,
            sev: 'normal'
          });
        }
      }
      state.effects.push({ id: effectSeq++, type: 'artillery', x: tx, y: ty, radius: 76, ttl: 2.5, maxTtl: 2.5 });
      if (window.CIC.Audio) window.CIC.Audio.artillery();

      let enemyHits = 0;
      let enemyKillsByArtillery = 0;
      let friendlyHits = 0;
      const dmg = safeMode ? 155 : 125;
      state.enemies.forEach((e) => {
        if (!e.alive) return;
        if (dist(e.x, e.y, tx, ty) <= 82) {
          e.hp -= dmg;
          enemyHits++;
          if (e.hp <= 0) {
            e.alive = false;
            enemyKillsByArtillery++;
            state.enemyKills++;
            state.reportedKills++;
            state.scorePoints += e.score + (safeMode ? 60 : 0);
          }
        }
      });
      // 砲撃で撃破した分だけ周辺の推定敵アイコンも減算
      if (enemyKillsByArtillery > 0) {
        let rem = enemyKillsByArtillery;
        for (let i = state.perceivedEnemies.length - 1; i >= 0 && rem > 0; i--) {
          const p = state.perceivedEnemies[i];
          if (dist(p.x, p.y, tx, ty) < 120) {
            const sub = Math.min(p.count, rem);
            p.count -= sub;
            rem -= sub;
            if (p.count <= 0) state.perceivedEnemies.splice(i, 1);
          }
        }
      }

      // 練習モード（ステージ1）および正規の安全マージン砲撃要請は味方誤射なし！
      if (!isPractice && !safeMode) {
        let blamedRequester = false;
        let blameOtherUnit = null;
        state.units.forEach((u) => {
          if (!u.alive) return;
          if (dist(u.x, u.y, tx, ty) <= 68) {
            const ffDmg = u.tier >= 3 ? 28 : 55; // Tier 3 IFF識別装置で誤射被害を半減！
            const ffTrustLoss = u.tier >= 3 ? 14 : 25;
            u.hp = Math.max(5, u.hp - ffDmg);
            u.officer.trust = Math.max(0, u.officer.trust - ffTrustLoss);
            u.rageSilenceUntil = Math.max(u.rageSilenceUntil || 0, state.time + 75);
            friendlyHits++;
            state.friendlyFireCount++;
            addLog({
              channel: 'raw',
              unitId: u.id,
              officerId: u.officer.id,
              sender: `${u.name} ${u.officer.name}`,
              text: isFemOff(u.officer)
                ? `何してるんですか！！ 味方への誤射ですよ！！ 私たちを撃つ気ですか！？`
                : `馬鹿野郎！！ 味方への誤射だ！！ 俺たちを殺す気か！？`,
              severity: 'urgent'
            });
            if (requesterUnitId) {
              blamedRequester = true;
              if (requesterUnitId !== u.id && !blameOtherUnit) blameOtherUnit = u;
            }
            // 自分の責任によらない誤射が2回以上続くと大激怒して無断後退！
            if (!requesterUnitId || requesterUnitId !== u.id) {
              u.grievanceCount++;
              checkGrievanceRage(u, '度重なる味方からの誤射');
            }
            const reqUnit = requesterUnitId ? state.units.find(x => x.id === requesterUnitId) : null;
            // 他隊のパニック誤射要請で巻き込まれた被害者は、要請者に対して「不信」フラグを持つ！
            if (reqUnit && reqUnit.id !== u.id && campaign && window.CIC.Campaign && window.CIC.Campaign.setRelation) {
              window.CIC.Campaign.setRelation(campaign, u.officer.id, reqUnit.officer.id, 'distrust');
            }
            addAarEvent(
              'friendly_fire',
              `${u.name}への砲撃誤射！`,
              `${byStaff ? '参謀の委任承認' : '司令官の砲撃命令'}により指定座標へ砲撃`,
              `着弾地点に${u.name}が存在し大損害。指揮官の信頼が暴落した`,
              reqUnit ? reqUnit.officer.id : null
            );
          }
        });
        // パニック要請で誤射が起きた場合、複数隊巻き込んでも火力参謀の怒鳴りは1回だけ（他隊巻き込みを優先して責める）！
        if (blamedRequester && requesterUnitId) {
          const reqU = state.units.find(x => x.id === requesterUnitId);
          const fireStaff = hqMap.fire;
          if (reqU) {
            let blameLine;
            if (fireStaff.isNepotismSon) {
              blameLine = blameOtherUnit
                ? `ちょっと${reqU.name}（${reqU.officer.name}）！！ そっちがパニックで変な座標送ってくるから${blameOtherUnit.name}に当たっちゃったじゃないか〜！！`
                : `ちょっと${reqU.name}！！ 座標送って「今すぐ撃て」って言ったのはそっちでしょ〜！？ ボクのせいにしないでよね！！`;
            } else if (isFemOff(fireStaff)) {
              blameLine = blameOtherUnit
                ? `${reqU.name}（${reqU.officer.name}）！！ あなたがパニックになって無茶苦茶な座標を送ってきたせいで${blameOtherUnit.name}に誤射したんですよ！！`
                : `${reqU.name}！！ 座標を送って「今すぐ撃て」と要請したのはあなたでしょう！！ ちゃんと安全距離を確認してください！！`;
            } else {
              blameLine = blameOtherUnit
                ? `おい${reqU.name}（${reqU.officer.name}）！！ お前がパニックになって無茶苦茶な座標を送ってきたせいで${blameOtherUnit.name}に誤射しただろうが！！`
                : `おい${reqU.name}！！ 座標を送って「今すぐ撃て」って言ったのはお前だろうが！！ ちゃんと安全距離を測れ！！`;
            }
            state.pendingDialogues.push({
              at: state.time + 1.8,
              off: fireStaff,
              unitId: null,
              text: blameLine,
              sev: 'warn'
            });
          }
        }
      }

      // 市街地（マップ内の全isCityセクター対応！着弾座標から距離58以内の直接市街地着弾のみ判定）
      const hitCity = SECTORS.find(s => s.isCity && dist(tx, ty, s.x, s.y) <= 58);
      if (hitCity) {
        state.civilianDamage = Math.min(100, state.civilianDamage + 18);
        addLog({
          channel: 'summary',
          sender: '上層部連絡官',
          text: `【警告】${hitCity.name}への砲撃着弾を確認！ 民間人被害が拡大しています！`,
          severity: 'urgent'
        });
      }

      addLog({
        channel: 'summary',
        sender: '火力管制',
        text: `砲撃着弾完了（残弾 ${state.artilleryAmmo}）。${enemyKillsByArtillery > 0 ? `敵${enemyKillsByArtillery}隊の撃破を確認！` : (enemyHits > 0 ? '複数の爆発を確認。' : '目立った二次爆発は未確認。')}`,
        severity: friendlyHits > 0 ? 'urgent' : 'normal'
      });
    }

    // 偵察ドローン集中照射（指定エリアの真実を一定時間くっきり見せる）
    function executeRecon(tx, ty) {
      state.reconCooldown = 24;
      state.effects.push({ id: effectSeq++, type: 'recon', x: tx, y: ty, radius: 115, ttl: 5.0, maxTtl: 5.0 });
      if (window.CIC.Audio) window.CIC.Audio.sonarPing();

      const found = state.enemies.filter(e => e.alive && dist(e.x, e.y, tx, ty) <= 125);
      // 既存の周辺誤認アイコンをクリアして真実を反映
      state.perceivedEnemies = state.perceivedEnemies.filter(p => dist(p.x, p.y, tx, ty) > 115);

      if (found.length === 0) {
        addLog({
          channel: 'summary',
          officerId: hqMap.intel.id,
          sender: `偵察ドローン / ${hqMap.intel.name}`,
          text: `指定エリアを精査しましたが、敵戦力は確認できません！ 誤報または移動済みの可能性が高いです。`,
          severity: 'intel'
        });
      } else {
        const byType = {};
        found.forEach(e => { byType[e.label] = (byType[e.label] || 0) + 1; });
        const summary = Object.keys(byType).map(k => `${k}×${byType[k]}`).join('、');
        const avgX = found.reduce((a, b) => a + b.x, 0) / found.length;
        const avgY = found.reduce((a, b) => a + b.y, 0) / found.length;
        upsertPerceivedEnemy(`recon_${Math.floor(state.time)}`, avgX, avgY, summary, found.length, 95, 16, 'recon');
        addLog({
          channel: 'summary',
          officerId: hqMap.intel.id,
          sender: `偵察ドローン / ${hqMap.intel.name}`,
          text: `【高精度確認】指定エリアに ${summary} を視認！ 作戦盤を更新しました。`,
          severity: 'intel'
        });
      }
      state.metrics.crossChecks++;
    }

    // 予備隊・増援投入（本部護衛が薄くなる！）
    function executeReserve(sectorId) {
      if (state.reserveCount <= 0) return;
      state.reserveCount--;
      state.hqGuardLevel = Math.max(0, state.hqGuardLevel - 1);
      const sec = getSector(sectorId);
      const hqSec = getSector('hq');

      // 指定セクターの敵に大打撃＋味方HP/弾薬/信頼を即時補強
      let hitEnemies = 0;
      let killedEnemies = 0;
      state.enemies.forEach(e => {
        if (e.alive && dist(e.x, e.y, sec.x, sec.y) <= 95) {
          e.hp -= 110;
          hitEnemies++;
          if (e.hp <= 0) {
            e.alive = false;
            killedEnemies++;
            state.enemyKills++;
            state.reportedKills++;
            state.scorePoints += e.score;
          }
        }
      });
      // 撃破した分だけ周辺の推定敵アイコンも即時減算
      if (killedEnemies > 0) {
        let rem = killedEnemies;
        for (let i = state.perceivedEnemies.length - 1; i >= 0 && rem > 0; i--) {
          const p = state.perceivedEnemies[i];
          if (dist(p.x, p.y, sec.x, sec.y) < 130) {
            const sub = Math.min(p.count, rem);
            p.count -= sub;
            rem -= sub;
            if (p.count <= 0) state.perceivedEnemies.splice(i, 1);
          }
        }
      }

      const healedList = [];
      state.units.forEach(u => {
        if (u.alive && dist(u.x, u.y, sec.x, sec.y) <= 100) {
          u.hp = Math.min(u.maxHp, u.hp + 45);
          u.ammo = Math.min(100, u.ammo + 40);
          u.officer.trust = Math.min(100, u.officer.trust + 12);
          // 報告UI（下部ドック・作戦盤HPバー）も即時反映！
          u.pHpPct = Math.round((u.hp / u.maxHp) * 100);
          u.pAmmoPct = Math.round(u.ammo);
          healedList.push(u);
        }
      });
      const healedUnits = healedList.length;

      const parts = [];
      if (killedEnemies > 0) parts.push(`敵${killedEnemies}隊撃破`);
      else if (hitEnemies > 0) parts.push(`敵${hitEnemies}隊に打撃`);
      if (healedUnits > 0) parts.push(`味方${healedUnits}隊補強`);
      const effLabel = `🛡️ 予備増援！ ${parts.length ? parts.join(' / ') : '戦線補強'}`;

      state.effects.push({
        id: effectSeq++,
        type: 'reserve',
        x: sec.x,
        y: sec.y,
        fromX: hqSec.x,
        fromY: hqSec.y,
        label: effLabel,
        radius: 70,
        ttl: 4.0,
        maxTtl: 4.0
      });
      if (window.CIC.Audio) window.CIC.Audio.approve();

      const summaryParts = [];
      if (hitEnemies > 0) summaryParts.push(`敵${hitEnemies}隊へ打撃（うち${killedEnemies}隊撃破）`);
      if (healedUnits > 0) summaryParts.push(`味方${healedUnits}中隊を現地補強（HP+45・弾+40・士気UP）`);
      const resultDetail = summaryParts.length > 0 ? ` ${summaryParts.join('、')}！` : '';

      addLog({
        channel: 'summary',
        sender: '本部予備隊',
        text: `${sec.name}へ予備増援を投入！${resultDetail}（※旅団CIC司令部の残護衛Lv：${state.hqGuardLevel}）`,
        severity: 'intel'
      });

      // 現場＆本部からのリアクション通信（性格・性別・HQ護衛残数に連動！）
      const isFemOff = (off) => window.CIC.Personnel && window.CIC.Personnel.isFemaleOfficer ? window.CIC.Personnel.isFemaleOfficer(off) : false;
      if (healedList.length > 0) {
        const rep = healedList[0];
        const rh = rep.officer._h || {};
        const fem = isFemOff(rep.officer);
        let reactLine = `本部予備隊と合流、弾薬と応急資材を受領しました。戦線を立て直します、感謝します司令官！`;
        if (rh.courage <= 40) {
          reactLine = `た、助かりました司令官！！ 本当にもうダメかと思いました……予備隊の皆さんありがとうございますぅ！！`;
        } else if (rh.ambition >= 75 || (rh.tactics >= 80 && rh.optimism >= 60)) {
          reactLine = fem
            ? `助かりました司令官。ただ、これで借りができましたね……次は私たちだけで片付けてみせますよ！`
            : `ふん、助かったぜ司令官！ だが本部の護衛を削らせてしまったな、この借りは敵の首で返してやる！`;
        } else if (rh.optimism >= 72) {
          reactLine = fem
            ? `わぁ、予備隊の増援ありがとうございます！ 弾も補充できたし、まだまだ戦えますよ司令官！`
            : `おっ、予備隊の差し入れ助かります！ 弾も満タンになったし、もう一暴れしてきますよ！`;
        }
        state.pendingDialogues.push({
          at: state.time + 1.5,
          off: rep.officer,
          unitId: rep.id,
          text: reactLine,
          sev: 'intel'
        });
      } else if (hitEnemies === 0) {
        // 敵も味方もいないセクターへ空振り投入した場合のツッコミ
        state.pendingDialogues.push({
          at: state.time + 1.6,
          off: hqMap.ops,
          unitId: null,
          text: `……司令官、${sec.name}には敵も味方も見当たりませんが？ 貴重な予備隊を空振りしてしまいましたね……`,
          sev: 'warn'
        });
      }

      // HQ護衛が0（本陣丸裸）になった時の緊迫リアクション
      if (state.hqGuardLevel === 0) {
        const warnStaff = hqMap.intel || hqMap.ops;
        const optWarn = warnStaff._h && warnStaff._h.optimism >= 70;
        state.pendingDialogues.push({
          at: state.time + 2.8,
          off: warnStaff,
          unitId: null,
          text: optWarn
            ? `これで本陣の護衛は空っぽですが、前線で全部止めれば問題ありません！ このまま押し切りましょう司令官！`
            : `……司令官、これで旅団CIC司令部の護衛予備隊はゼロになりました。裏手から浸透部隊が抜けたら本陣は丸裸です、くれぐれもご注意を！`,
          sev: 'warn'
        });
      }
    }

    // ドラマを生むスクリプトイベント処理
    function triggerScriptedEvent(ev) {
      if (ev.type === 'panic_overreport_event') {
        // 低胆力（<=42）の現場指揮官がいる場合のみパニック過大誤認が発生！（人事で排除していれば防げる！）
        const u2 = state.units.find(u => u.alive && u.officer._h.courage <= 42);
        if (!u2) {
          addLog({
            channel: 'summary',
            officerId: hqMap.intel.id,
            sender: `情報分析 ${hqMap.intel.name}`,
            text: `【人事成果】前線指揮官が全員冷静に接敵対応しています。パニックによる過大誤報は発生していません！`,
            severity: 'intel'
          });
          addAarEvent('good_call', '人事配置によりパニック誤報を未然防止', '前線から冷静・正確な接敵報告が上がった', '低胆力な指揮官を配置転換・交代した判断が完璧に機能した', null);
          return;
        }
        const sec = getSector(u2.targetSectorId);
        const line = window.CIC.Personnel.getVividLine(u2.officer, 'panic_overreport', { fakeCount: 8, sectorName: sec.name });
        addLog({ channel: 'raw', unitId: u2.id, officerId: u2.officer.id, sender: `${u2.name} ${u2.officer.name}`, text: line, severity: 'urgent' });
        upsertPerceivedEnemy('panic_u2', sec.x + 22, sec.y - 12, '敵重戦車大隊（報告）', 8, 42, 48, 'report');
        u2.stats.overreports++;
        state.metrics.overreports++;

        addAarEvent(
          'overreport',
          `${u2.officer.name}のパニック過大誤認`,
          `「敵重戦車大隊8両以上！」と緊急報告＆砲撃要請`,
          `実際の敵は軽装甲車2両のみ。士官学校首席だが実戦の恐怖で過大誤認していた`,
          u2.officer.id
        );
        triggerBlunderSuspicion(u2.officer, 'パニック過大誤報・誤爆要請');

        // 本部スタッフ同士の意見対立付きで決裁トレイに上げる！
        const intel = hqMap.intel;
        const ops = hqMap.ops;
        addDecision({
          title: `【緊急】${u2.name}へ砲撃支援＆撤退許可`,
          domain: 'fire',
          senderOfficer: u2.officer,
          advisorNote: `${ops.name}(作戦参謀): 「${window.CIC.Personnel.getVividLine(ops, 'elite_dismiss', { targetUnit: u2.name })}」`,
          intelNote: `${intel.name}(情報分析): 「${window.CIC.Personnel.getVividLine(intel, 'intel_contradiction', { sectorName: sec.name, realCount: 2, targetUnit: u2.name })}」`,
          severity: 'urgent',
          onApprove: (byStaff) => {
            executeArtillery(sec.x + 22, sec.y - 12, byStaff, false, u2.id);
            u2.officer.trust = Math.min(100, u2.officer.trust + 8);
          },
          onReject: () => {
            u2.officer.trust = Math.max(0, u2.officer.trust - 6);
            addLog({ channel: 'summary', sender: 'CIC', text: `${u2.name}の砲撃要請を却下。現場へ冷静な再確認を指示。`, severity: 'normal' });
          },
          onVerify: () => {
            executeRecon(sec.x, sec.y);
          }
        });
      }

      if (ev.type === 'optimist_bluff_event') {
        // 高楽観（>=72）の現場指揮官がいる場合のみ強がり過小報告が発生！
        const u3 = state.units.find(u => u.alive && u.officer._h.optimism >= 72);
        if (!u3) {
          addLog({
            channel: 'summary',
            officerId: hqMap.intel.id,
            sender: `情報分析 ${hqMap.intel.name}`,
            text: `【人事成果】各中隊の損害報告に過度な強がり・隠蔽は見られません。信頼できる報告体制です。`,
            severity: 'intel'
          });
          return;
        }
        // 裏で実ダメージと弾薬減少を発生させつつ、報告は超楽観的！
        u3.hp = Math.max(25, u3.hp - 65);
        u3.ammo = Math.max(15, u3.ammo - 55);
        u3.pHpPct = 88;
        u3.pAmmoPct = 80;
        u3.pStatus = 'advantage';
        u3.stats.underreports++;

        const sec = getSector(u3.targetSectorId);
        const line = window.CIC.Personnel.getVividLine(u3.officer, 'optimist_underreport', { sectorName: sec.name });
        addLog({ channel: 'raw', unitId: u3.id, officerId: u3.officer.id, sender: `${u3.name} ${u3.officer.name}`, text: line, severity: 'normal' });
        if (hqMap.intel._h.analysis >= 60) {
          // 会話レベル（Lv.1 → Lv.2 → Lv.3）に応じて神崎の「違和感メモ」が事務的→呆れ→直接ツッコミへ進化！
          let bluffLv = 1;
          if (campaign) {
            campaign.dialogueLevels = campaign.dialogueLevels || {};
            const dlKey = `bluff_${u3.officer.id}`;
            bluffLv = (campaign.dialogueLevels[dlKey] || 0) + 1;
            campaign.dialogueLevels[dlKey] = bluffLv;
          }
          const memoText = bluffLv === 1
            ? `【違和感メモ】${u3.name}の${u3.officer.name}は「損害軽微」と報告していますが、射撃間隔と移動速度が妙に鈍っています。過去ログ照合かSITREPを推奨します。`
            : (bluffLv === 2
              ? `【違和感メモ】……${u3.officer.name}、また無理をして損害を隠していますね。移動速度が明らかに落ちています、少し休ませた方が良いと思いますよ司令官。`
              : `【違和感メモ】${u3.officer.name}、いい加減に見栄を張るのはやめてください！ 実戦データと報告が全く合っていません、正直に損害を報告して！`);
          addLog({
            channel: 'summary',
            officerId: hqMap.intel.id,
            sender: `情報分析 ${hqMap.intel.name}`,
            text: memoText,
            severity: 'intel'
          });
          if (bluffLv >= 3) {
            state.pendingDialogues.push({
              at: state.time + 2.4,
              off: u3.officer,
              unitId: u3.id,
              text: `あはは……バレましたか${hqMap.intel.name}！ いやぁ、部下の前で弱音は吐けなくてつい……！`,
              sev: 'intel'
            });
          }
        } else {
          addLog({
            channel: 'summary',
            officerId: hqMap.intel.id,
            sender: `情報分析 ${hqMap.intel.name}`,
            text: `【情報要約】${u3.name}（${u3.officer.name}）より「損害軽微・まだ押せる」との頼もしい報告。こちらは問題なさそうですね！`,
            severity: 'intel'
          });
        }

        addAarEvent(
          'bluff',
          `${u3.officer.name}の強がり過小報告`,
          `「『無理』は嘘つきの言葉！損害軽微（HP88%）」と報告`,
          `実際はHP${Math.round((u3.hp / u3.maxHp) * 100)}%・弾薬${Math.round(u3.ammo)}%まで消耗していた`,
          u3.officer.id
        );
      }

      if (ev.type === 'stage_story_event') {
        const intel = hqMap.intel;
        const ops = hqMap.ops;
        const aliveU = state.units.filter(u => u.alive);
        const speakerU = aliveU[0];
        const isFemOff = (off) => window.CIC.Personnel && window.CIC.Personnel.isFemaleOfficer ? window.CIC.Personnel.isFemaleOfficer(off) : false;
        const ridgeSec = getSector('ridge');
        // 軍内で最も分析力が高い生存者（低分析intelの代わりに異常を拾う役）
        const smartSpotter = aliveU
          .map(u => ({ off: u.officer, unit: u }))
          .concat([{ off: hqMap.ew, unit: null }, { off: ops, unit: null }])
          .filter(x => x.off && x.off.id !== intel.id && (x.off._h && x.off._h.analysis >= 70))
          .sort((a, b) => b.off._h.analysis - a.off._h.analysis)[0];

      // 分析官が上層部・新政権へ疑念を抱いた際の周囲連鎖リアクション（内通者のやんわり否定 → 楽観論者の便乗 → 短気組のブチ切れ！）
      const scheduleDoubtReactions = (topic, baseDelay, speakerId) => {
        const allCands = state.units.filter(u => u.alive).map(u => ({ off: u.officer, unitId: u.id }))
          .concat(state.hqOfficers.map(o => ({ off: o, unitId: null })))
          .filter(x => x.off && x.off.id !== speakerId);
        const usedIds = new Set([speakerId]);
        let delay = baseDelay;

        // 1) 内通者（Lv.2はLv.1の3倍の重みで選出！）＋無実の紛らわしいノイズ枠をシャッフルして発言させ、言葉だけで即バレするのを防ぐ！
        const molePoolPr = allCands.filter(x => !usedIds.has(x.off.id) && x.off.moleLevel >= 1);
        let moleCand = null;
        if (molePoolPr.length === 1) {
          moleCand = molePoolPr[0];
        } else if (molePoolPr.length > 1) {
          let tw = 0;
          const ws = molePoolPr.map(x => { const w = x.off.moleLevel >= 2 ? 3 : 1; tw += w; return w; });
          let r = Math.random() * tw;
          for (let mi = 0; mi < molePoolPr.length; mi++) {
            r -= ws[mi];
            if (r <= 0) { moleCand = molePoolPr[mi]; break; }
          }
          if (!moleCand) moleCand = molePoolPr[molePoolPr.length - 1];
        }
        const civCand = allCands.find(x => !usedIds.has(x.off.id) && (x.off.moleLevel || 0) === 0 && !x.off.isNepotismSon && x.off._h && x.off._h.autonomy <= 48 && x.off._h.analysis >= 60);
        const optCand = allCands.find(x => !usedIds.has(x.off.id) && (x.off.moleLevel || 0) === 0 && x.off._h && x.off._h.optimism >= 72 && !x.off.isNepotismSon);
        const pessCand = allCands.find(x => !usedIds.has(x.off.id) && (x.off.moleLevel || 0) === 0 && x.off._h && ((x.off._h.analysis <= 58 && x.off._h.optimism <= 45) || x.off._h.courage <= 35) && !x.off.isNepotismSon);
        const workCand = allCands.find(x => !usedIds.has(x.off.id) && (x.off.moleLevel || 0) === 0 && !x.off.isNepotismSon && x.off._h && x.off._h.courage >= 70 && x.off._h.tactics >= 72 && (!civCand || x.off.id !== civCand.off.id));

        const reactionQueue = [];
        if (moleCand) {
          usedIds.add(moleCand.off.id);
          const mStyle = window.CIC.Personnel && window.CIC.Personnel.getSpeechStyle ? window.CIC.Personnel.getSpeechStyle(moleCand.off) : 'male_polite';
          const mLines = (mStyle === 'male_stern') ? {
            op2: `おいおい、本部の連中がそんなデカい見落としするかよ？ こっちのセンサーの誤認って線もあるだろ。`,
            op4: `さすがに考えすぎだろ。新政権だって国民生活のためにやってんだ、タイミングが重なったのはただの偶然だ。`,
            op5: `待て待て、そんなデカい疑惑を軽々しく言うな！ 通信の混線か誤解析じゃないのか、先にそっちを確かめろよ。`
          } : (mStyle === 'male_casual') ? {
            op2: `いや〜、さすがに本部の上層部がそんな大きな間違いしますかね？ こっちのセンサー誤認って線もあるんじゃないっすか？`,
            op4: `さすがにそれは考えすぎっすよ〜！ 新政権も国民生活のためにやってるんすし、タイミングが重なったのは偶然っすよ。`,
            op5: `ちょ、ちょっと待ってくださいよ、そんなヤバい疑惑を軽々しく！ 通信の混線とか誤解析じゃないんすか？`
          } : {
            op2: `いや、でも本部の上層部がそんな大きな間違いしますかね？ こちらのセンサー誤認という線もあるのでは……。`,
            op4: `さすがにそれは考えすぎでは？ 新政権も国民生活のためにやっていることですし、タイミングが重なったのは偶然でしょう。`,
            op5: `……待ってください、そんな重大な疑惑を軽々しく！ 通信の混線や誤解析の可能性を先に確認すべきでは？`
          };
          reactionQueue.push({
            kind: 'mole',
            off: moleCand.off,
            unitId: moleCand.unitId,
            text: mLines[topic] || mLines.op4,
            sev: 'intel'
          });
          addDebugLog('AI:MOLE', `疑念火消し(${topic}): ${moleCand.off.name}(Lv${moleCand.off.moleLevel})が分析官の疑念をやんわり否定`);
        }

        // 無実の規律派（文民統制・慎重確認派）も50%で「推測だけで疑うのは時期尚早」と紛らわしい一言を挟む！
        if (civCand && !usedIds.has(civCand.off.id) && (topic !== 'op2' || Math.random() < 0.6)) {
          usedIds.add(civCand.off.id);
          const cLines = {
            op2: `本部の事前情報と食い違っているのは確かですが、まずは裏取りを済ませてから結論を出すべきではないでしょうか。`,
            op4: `タイミングが不自然なのは分かりますが、確証なしに新政権を疑うのは規律上まずいと思います……まずは現行の通達の範囲で対処すべきかと。`,
            op5: `……重大な問題ですが、もし誤報だった場合、政府への反逆と取られかねません。もう少し慎重に裏付けを取るべきでは？`
          };
          reactionQueue.push({
            kind: 'civ',
            off: civCand.off,
            unitId: civCand.unitId,
            text: cLines[topic] || cLines.op4,
            sev: 'intel'
          });
        }

        // 楽観派（騙されやすい系）または悲観派
        const react2 = (optCand && !usedIds.has(optCand.off.id) && pessCand && !usedIds.has(pessCand.off.id))
          ? (Math.random() < 0.6 ? { kind: 'opt', c: optCand } : { kind: 'pess', c: pessCand })
          : (optCand && !usedIds.has(optCand.off.id) ? { kind: 'opt', c: optCand } : (pessCand && !usedIds.has(pessCand.off.id) ? { kind: 'pess', c: pessCand } : null));
        if (react2) {
          usedIds.add(react2.c.off.id);
          // シャッフルで1番手になっても不自然にならない独立した出だしに統一
          const oLines = {
            op2: `まあまあ、上層部だってプロですしねぇ！ 戦車が来たら来たで気合いで押し返せばいい話ですよ！`,
            op4: `いや〜さすがに考えすぎっすよ！ 新政権だって軍人減税とか検討してるって噂だし、悪い人たちじゃないと思いますよ〜！`,
            op5: `いや〜政府の中枢にスパイなんて映画じゃないんですから〜！ ただの文字化けか何かでしょ！`
          };
          const pLines = {
            op2: `えっ、敵が主力戦車隊！？ 歩兵主体って話だったじゃないですか！！ もう勝ち目ありません、今すぐ全軍撤退しましょう司令官！！`,
            op4: `燃料も砲撃も縛られて敵の攻勢とか……完全に詰みですよ！！ これ以上戦っても全滅するだけです、撤退しましょう司令官！！`,
            op5: `政府の中枢が敵スパイ！？ じゃあ我々、完全に孤立無援じゃないですか！！ もう終わりです、今すぐ撤退しましょう司令官！！`
          };
          reactionQueue.push({
            kind: react2.kind,
            off: react2.c.off,
            unitId: react2.c.unitId,
            text: react2.kind === 'opt' ? (oLines[topic] || oLines.op4) : (pLines[topic] || pLines.op4),
            sev: react2.kind === 'opt' ? 'intel' : 'warn'
          });
        }

        // 発言順をシャッフル（内通者が毎回必ず1番手で火消しするパターンを崩し、無実のノイズに紛れさせる！）
        for (let ri = reactionQueue.length - 1; ri > 0; ri--) {
          const rj = Math.floor(Math.random() * (ri + 1));
          const tmp = reactionQueue[ri];
          reactionQueue[ri] = reactionQueue[rj];
          reactionQueue[rj] = tmp;
        }
        // 最大3人まで発火（テンポ維持しつつ、内通者＋無実ノイズが混ざる）
        reactionQueue.slice(0, 3).forEach((item) => {
          state.pendingDialogues.push({
            at: state.time + delay,
            off: item.off,
            unitId: item.unitId,
            text: item.text,
            sev: item.sev
          });
          delay += 2.3;
        });

        // 政治無関心・現場集中派が「いいから仕事しろ！目の前の敵が優先だ！」と会話を打ち切る（結果的に内通者の発言が紛れる！）
        if (workCand && !usedIds.has(workCand.off.id) && Math.random() < 0.65) {
          usedIds.add(workCand.off.id);
          const wFem = isFemOff(workCand.off);
          state.pendingDialogues.push({
            at: state.time + delay,
            off: workCand.off,
            unitId: workCand.unitId,
            text: wFem
              ? `議論は後にしてください！ 今は目の前の敵を止めるのが最優先です、各自持ち場へ集中を！`
              : `おい、政治談義は後だ！ 目の前の敵が優先だろうが、いいから黙って仕事しろ！！`,
            sev: 'intel'
          });
          delay += 2.2;
        }

        // 3) 短気組（高独断 or 高胆力即断）がいれば「で、正しい情報はなんなんだよ早く正解を言え！」とキレる！
        const hotCand = allCands.find(x => !usedIds.has(x.off.id) && x.off._h && (x.off._h.autonomy >= 70 || (x.off._h.courage >= 80 && (x.off._h.reflex || 50) >= 72)) && !x.off.isNepotismSon);
        if (hotCand) {
          usedIds.add(hotCand.off.id);
          const hFem = isFemOff(hotCand.off);
          const hLines = {
            op2: hFem
              ? `いい加減にしてください！！ 間違いだの偶然だのどうでもいいんです、で、正しい情報はなんなんですか！？ 早く正解を言ってください！！`
              : `うるせぇ！！ 間違いだの誤認だのどうでもいいんだよ、で、正しい情報はなんなんだ！？ 早く正解を言え！！`,
            op4: hFem
              ? `偶然だろうが工作だろうが今は関係ありません！！ で、結局どう戦えばいいんですか、ごちゃごちゃ言わず早く正解を出してください！！`
              : `偶然だろうが工作だろうが知ったことか！！ で、結局正しい状況はどうなってんだ、ごちゃごちゃ言ってないで早く正解を言え！！`,
            op5: hFem
              ? `議論してる暇はありません！！ 誰がスパイだろうが目の前に敵が来ているんです、正しい情報と命令を早く出してください！！`
              : `うるせぇ！！ スパイだの混線だの知るか、目の前に敵が来てんだよ！！ で、正しい情報はなんなんだ早く正解を言え！！`
          };
          state.pendingDialogues.push({
            at: state.time + delay,
            off: hotCand.off,
            unitId: hotCand.unitId,
            text: hLines[topic] || hLines.op2,
            sev: 'warn'
          });
        }
      };

        if (stage.code === 'OP-02') {
          if (intel._h.analysis >= 60) {
            addLog({
              channel: 'summary',
              officerId: intel.id,
              sender: `情報分析 ${intel.name}`,
              text: `【重大】司令官、上層部の事前情報（「敵は歩兵主体」）が間違っています！ ${ridgeSec.name}方面の無線通信量と音響センサーから、敵主力戦車隊の接近を検知しました！`,
              severity: 'urgent'
            });
            addAarEvent('premise', '上層部の事前情報ミス発覚', 'ブリーフィングでは「敵は歩兵主体」と通達されていた', `実際は敵機甲大隊の主力戦車が投入されていた。${intel.name}が通信量から見抜いた`, intel.id);
            scheduleDoubtReactions('op2', 2.4, intel.id);
          } else if (smartSpotter) {
            addLog({
              channel: 'summary',
              unitId: smartSpotter.unit ? smartSpotter.unit.id : null,
              officerId: smartSpotter.off.id,
              sender: `${smartSpotter.unit ? smartSpotter.unit.name : smartSpotter.off.slotLabel} ${smartSpotter.off.name}`,
              text: `【重大】司令官、上層部の「敵は歩兵主体」という事前情報は誤りです！ ${ridgeSec.name}方面から敵主力戦車隊のエンジン音と重装甲反応を確認しました！`,
              severity: 'urgent'
            });
            addAarEvent('premise', '上層部の事前情報ミス発覚', 'ブリーフィングでは「敵は歩兵主体」と通達されていた', `情報分析官は見落としたが、${smartSpotter.off.name}が敵主力戦車隊の接近を検知した`, smartSpotter.off.id);
            scheduleDoubtReactions('op2', 2.4, smartSpotter.off.id);
          } else {
            addLog({
              channel: 'summary',
              officerId: intel.id,
              sender: `情報分析 ${intel.name}`,
              text: `【驚愕】あ、あれっ司令官！？ 「敵は歩兵主体」って聞いてたのに、${ridgeSec.name}方面に敵の主力戦車隊がウジャウジャ来てますよ！？`,
              severity: 'urgent'
            });
            addAarEvent('premise', '上層部の事前情報ミス発覚', 'ブリーフィングでは「敵は歩兵主体」と通達されていた', `実際は敵機甲大隊の主力戦車が投入されており、接触直前にようやく発覚した`, intel.id);
          }
        } else if (stage.code === 'OP-03') {
          const son = hqMap.fire;
          addLog({
            channel: 'summary',
            officerId: son.id,
            sender: `ご子息 ${son.name}`,
            text: `「えーっ二正面作戦？ なんかカッコいいじゃないですか！ 両方いっぺんにドカーンと吹っ飛ばしちゃいましょうよ司令官♪」`,
            severity: 'warn'
          });
          state.pendingDialogues.push({
            at: state.time + 2.4,
            off: ops,
            unitId: null,
            text: state.delegation.fire.mode === 'manual'
              ? (isFemOff(ops)
                ? `（安堵しつつ）……司令官、ご子息の火力権限を早めに「完全統制」にしておいて本当に正解でしたね。おかげで暴走を止められています。`
                : `（安堵しつつ）……司令官、ご子息の火力権限を早めに「完全統制」にしておいて正解でしたぞ。おかげで戦場を守れています。`)
              : (isFemOff(ops)
                ? `（頭を抱えながら）……司令官、ご子息の火力権限、本気で「完全統制」にしておかないと戦場が滅茶苦茶になってしまいます……。`
                : `（頭を抱えながら）……司令官、ご子息の火力権限、本気で「完全統制」にしておかないと戦場が滅茶苦茶になりますぞ……。`),
            sev: 'warn'
          });
        } else if (stage.code === 'OP-04') {
          if (speakerU) {
            const spFem = isFemOff(speakerU.officer);
            addLog({
              channel: 'summary',
              unitId: speakerU.id,
              officerId: speakerU.officer.id,
              sender: `${speakerU.name} ${speakerU.officer.name}`,
              text: spFem
                ? `「『国民の生活が大事』だから燃料節約ですって！？ こちらは戦車も砲撃も縛られて命を張っているんですよ！ 新政権の連中、正気なんですか！？」`
                : `「『国民の生活が大事』だから燃料節約だぁ！？ こっちは戦車も砲撃も縛られて命張ってるんだぞ！ 新政権の連中、頭おかしいんじゃないか！？」`,
              severity: 'warn'
            });
          }
          if (intel._h.analysis >= 60) {
            state.pendingDialogues.push({
              at: state.time + 2.6,
              off: intel,
              unitId: null,
              text: `【不審点】司令官……新政権の燃料節約キャンペーン、あまりにも敵の攻勢タイミングと一致しすぎています。単なる無能ではない気がします。`,
              sev: 'intel'
            });
            scheduleDoubtReactions('op4', 5.0, intel.id);
          } else {
            state.pendingDialogues.push({
              at: state.time + 2.6,
              off: intel,
              unitId: null,
              text: `いや〜タイミング悪いですねぇ司令官。まあ政治家の考えることなんて昔からこんなもんでしょう！`,
              sev: 'intel'
            });
          }
        } else if (stage.code === 'OP-05') {
          addLog({
            channel: 'summary',
            sender: '新政権・人道委員',
            text: `【割り込み通達】現場指揮官に告ぐ！ 敵部隊への過剰な反撃は非人道的です！ できる限り威嚇射撃と対話による解決を心がけなさい！`,
            severity: 'warn'
          });
          if (speakerU) {
            const spFem = isFemOff(speakerU.officer);
            state.pendingDialogues.push({
              at: state.time + 2.0,
              off: speakerU.officer,
              unitId: speakerU.id,
              text: spFem
                ? `対話による解決ですって！？ 戦車砲を撃ってくる相手にどうやって対話しろと言うんですか！！ あの委員、誰か回線から追い出してください！！`
                : `対話による解決だぁ！？ 戦車砲ぶっ放してくる相手にどうやって対話しろってんだ！！ あのクソ委員、誰か回線から蹴り出せ！！`,
              sev: 'urgent'
            });
          }
          if (intel._h.analysis >= 60) {
            state.pendingDialogues.push({
              at: state.time + 4.4,
              off: intel,
              unitId: null,
              text: `【極秘警告】司令官、お耳を。今の「人命重視令」の暗号ヘッダを逆解析したところ、敵国軍参謀本部と同一の暗号署名が混入していました……侵攻元の隣国出身である新政権首班の官邸端末が、母国の作戦指令網と直接リンクしています！！`,
              sev: 'urgent'
            });
            addAarEvent('premise', '新政権首班と侵攻軍の直接リンクの証拠を掴む', '「人命重視令」の暗号ヘッダに異常を発見', `${intel.name}が隣国出身の新政権首班端末と敵国軍参謀本部の同一暗号署名を検出し、次戦の全面反撃への布石となった`, intel.id);
            scheduleDoubtReactions('op5', 6.8, intel.id);
            state.pendingPopup = {
              badge: '🚨 極秘警告 — 防諜緊急報告',
              title: '新政権首班と侵攻軍参謀本部の直接リンク発覚！！',
              urgent: true,
              speakerOfficer: intel,
              quote: `司令官、お耳を。今の「人命重視令」の暗号ヘッダを逆解析したところ、敵国軍参謀本部と同一の暗号署名が混入していました……侵攻元の隣国出身である新政権首班の官邸端末が、母国の作戦指令網と直接リンクしています！！`,
              highlightIds: ['panelRight'],
              doneLabel: '了解、警戒を続けろ！ ▶',
              bodyHtml: `
                <ul>
                  <li><strong>防諜ポイント：</strong>この直後、右側の通信ログで<strong>この疑惑を不自然に火消ししようとする部下</strong>がいないか要チェックです！</li>
                  <li><strong>次戦（OP-06）への布石：</strong>怪しい人物がいれば「閻魔帳」で<strong>「内通疑惑」タグ</strong>を付け、作戦終了後の防諜査問に備えましょう。</li>
                </ul>
              `
            };
          } else if (smartSpotter) {
            state.pendingDialogues.push({
              at: state.time + 4.4,
              off: smartSpotter.off,
              unitId: smartSpotter.unit ? smartSpotter.unit.id : null,
              text: `【極秘警告】司令官、先ほどの「人命重視令」の暗号ヘッダを解析しました。敵国軍参謀本部と同一の暗号署名が混入しています……侵攻元の隣国出身である新政権首班の官邸端末が、母国の作戦指令網と直接リンクしています！！`,
              sev: 'urgent'
            });
            addAarEvent('premise', '新政権首班と侵攻軍の直接リンクの証拠を掴む', '「人命重視令」の暗号ヘッダに異常を発見', `情報分析官は見落としたが、${smartSpotter.off.name}が敵国軍と同一の暗号署名を検出した`, smartSpotter.off.id);
            scheduleDoubtReactions('op5', 6.8, smartSpotter.off.id);
            state.pendingPopup = {
              badge: '🚨 極秘警告 — 防諜緊急報告',
              title: '新政権首班と侵攻軍参謀本部の直接リンク発覚！！',
              urgent: true,
              speakerOfficer: smartSpotter.off,
              quote: `司令官、先ほどの「人命重視令」の暗号ヘッダを解析しました。敵国軍参謀本部と同一の暗号署名が混入しています……侵攻元の隣国出身である新政権首班の官邸端末が、母国の作戦指令網と直接リンクしています！！`,
              highlightIds: ['panelRight'],
              doneLabel: '了解、警戒を続けろ！ ▶',
              bodyHtml: `
                <ul>
                  <li><strong>防諜ポイント：</strong>この直後、右側の通信ログで<strong>この疑惑を不自然に火消ししようとする部下</strong>がいないか要チェックです！</li>
                </ul>
              `
            };
          } else {
            addLog({
              channel: 'summary',
              sender: '統合幕僚監部・防諜班（極秘）',
              text: `【極秘傍受電】旅団CICへ通達。先ほどの「人命重視令」電文から敵国参謀本部と同一の暗号署名を検出。隣国出身の新政権首班側が侵攻軍と直接連動している可能性大！`,
              severity: 'urgent'
            });
            state.pendingDialogues.push({
              at: state.time + 4.4,
              off: intel,
              unitId: null,
              text: `えっ！？ 新政権の首班、侵攻元の隣国出身だったうえに母国の参謀本部と通信リンクしてたんですか司令官！？ どおりでさっきの電文、文字化けしてると思ったんですよ〜！`,
              sev: 'warn'
            });
            addAarEvent('premise', '新政権首班と侵攻軍の連動が防諜班より通達', '「人命重視令」の暗号ヘッダに敵の署名が発覚', `情報分析官は気づかなかったが、統合幕僚監部の防諜班が新政権首班と敵国軍の直接リンクを突き止めた`, intel.id);
          }
        } else if (stage.code === 'OP-06') {
          addLog({
            channel: 'summary',
            officerId: ops.id,
            sender: `【総力戦警報】作戦参謀 ${ops.name}`,
            text: `敵主力機甲軍団の本隊が首都防衛ラインへ全面突入しました！ もう政治の足枷はありません、全火力を叩き込んで首都を守り抜きましょう！！`,
            severity: 'urgent'
          });
          if (speakerU) {
            const spFem = isFemOff(speakerU.officer);
            state.pendingDialogues.push({
              at: state.time + 2.2,
              off: speakerU.officer,
              unitId: speakerU.id,
              text: spFem
                ? `待っていました司令官！ 溜まりに溜まった鬱憤、敵の本隊に全部叩き込んでみせます！！`
                : `待ってました司令官！ 溜まりに溜まった鬱憤、敵の本隊に全部ぶち込んでやりますよ！！`,
              sev: 'intel'
            });
          }
        }
      }

      // OP-01 実践チュートリアル3段階（実際に問題・場面を起こして自動ポーズ＆ハイライトで体験させる！）
      if (ev.type === 'op1_tut_decision') {
        const targetSec = SECTORS.find(s => s.id === 'ridge') || SECTORS[1];
        const reqU = state.units.find(u => u.alive) || state.units[0];
        addDecision({
          title: '【演習・模擬砲撃要請】東部高地の演習標的へ精密砲撃支援',
          domain: 'fire',
          forceManual: true,
          senderOfficer: reqU ? reqU.officer : null,
          advisorNote: '作戦参謀 桐生: 「実地演習の最初の決裁です！ 左上の『承認』を押して砲撃支援を許可してみてください（演習につき誤射はありません）」',
          severity: 'intel',
          onApprove: () => {
            executeArtillery(targetSec.x, targetSec.y, false, false, null);
            addLog({
              channel: 'summary',
              officerId: hqMap.ops ? hqMap.ops.id : null,
              sender: `作戦参謀 ${hqMap.ops ? hqMap.ops.name : '本部'}`,
              text: `【演習決裁・承認】見事な初決裁です司令官！ 模擬砲撃の着弾を確認しました。`,
              severity: 'intel'
            });
            state.pendingPopup = {
              badge: '⏸ 実地演習 (1/3 完了) — 権限委任のコツ',
              title: '見事な初決裁です！ 次は「一任」も試してみましょう',
              speakerOfficer: hqMap.ops || null,
              quote: '見事な初決裁です司令官！ なお左下の本部スタッフを「一任」にしておけば、今後は参謀が自動で決裁や部隊配置を捌いてくれますよ。',
              highlightIds: ['hqList'],
              doneLabel: '了解、作戦を続ける ▶',
              bodyHtml: `
                <ul>
                  <li><strong>「一任」で負担軽減：</strong>作戦指揮や情報分析を「一任」にすると、参謀が自律的に動いてくれます（切替時の部下のリアクションにも注目！）。</li>
                  <li><strong>「報告」と「統制」：</strong>自分で判断したい領域は「報告」、暴走を防ぎたい相手には「統制」（作戦中不可逆）を使い分けましょう。</li>
                </ul>
              `
            };
          },
          onReject: () => {
            addLog({
              channel: 'summary',
              officerId: hqMap.ops ? hqMap.ops.id : null,
              sender: `作戦参謀 ${hqMap.ops ? hqMap.ops.name : '本部'}`,
              text: `【演習決裁・却下】砲弾温存の判断ですね！ 本番では怪しい要請を却下して誤射を防ぐことも重要です。`,
              severity: 'intel'
            });
            state.pendingPopup = {
              badge: '⏸ 実地演習 (1/3 完了) — 権限委任のコツ',
              title: '冷静な却下判断です！ 「一任」も試してみましょう',
              speakerOfficer: hqMap.ops || null,
              quote: '砲弾温存の判断ですね！ 本番では怪しい要請を「却下」して誤射を防ぐのも重要です。なお左下の本部スタッフを「一任」にしておけば、今後は参謀が自動で決裁や配置を捌いてくれますよ。',
              highlightIds: ['hqList'],
              doneLabel: '了解、作戦を続ける ▶',
              bodyHtml: `
                <ul>
                  <li><strong>「一任」で負担軽減：</strong>作戦指揮や情報分析を「一任」にすると、参謀が自律的に動いてくれます。</li>
                  <li><strong>「報告」と「統制」：</strong>自分で判断したい領域は「報告」、暴走を防ぎたい相手には「統制」（作戦中不可逆）を使い分けましょう。</li>
                </ul>
              `
            };
          }
        });
        state.pendingPopup = {
          badge: '⏸ 実地演習 (1/3) — 決裁トレイ',
          title: '① 左上に「決裁案件」が届きました！',
          speakerOfficer: hqMap.ops || null,
          quote: 'ほら、左上の「決裁待ちトレイ」に前線から模擬砲撃要請が届きました！ まずは「承認」（または「却下」）を押して処理してみましょう！',
          highlightIds: ['panelLeft'],
          doneLabel: '了解、決裁を処理する ▶',
          bodyHtml: `
            <ul>
              <li><strong>決裁の処理：</strong>左上の案件カードで<strong>「承認」</strong>（または「却下」）をクリックします。時間切れ放置は厳禁です。</li>
              <li><strong>第1作戦は安全演習：</strong>誤射は発生しませんので、まずは気軽に操作を試してみてください。</li>
            </ul>
          `
        };
      }

      if (ev.type === 'op1_tut_enma') {
        const suzukiU = state.units.find(u => u.alive && u.officer && u.officer.name === '鈴木 翔太') || state.units.find(u => u.alive);
        const intelOff = hqMap.intel || state.hqOfficers[1] || null;
        if (suzukiU) {
          addLog({
            channel: 'raw',
            officerId: suzukiU.officer.id,
            unitId: suzukiU.id,
            sender: `${suzukiU.name} ${suzukiU.officer.name}`,
            text: `【演習報告】て、敵の重戦車大隊……えっ、8両以上！？ もう持ちません、今すぐ全砲兵を！！`,
            severity: 'warn'
          });
        }
        if (intelOff) {
          addLog({
            channel: 'summary',
            officerId: intelOff.id,
            sender: `情報分析官 ${intelOff.name}`,
            text: `【違和感メモ】${suzukiU ? suzukiU.officer.name : '前線'}の報告、かなり慌てた口調ですね……。パニック状態の報告数字をそのまま信じてよいのか、慎重に見極める必要があります。`,
            severity: 'intel'
          });
        }
        state.pendingPopup = {
          badge: '⏸ 実地演習 (2/3) — 通信ログの観察 ＆ 閻魔帳',
          title: '② 右の通信ログで部下の「動揺」が出ました！',
          speakerOfficer: intelOff,
          quote: `今、右の通信ログで部下がかなりパニックになっていますよね。こうした報告の数字をそのまま信じるかどうかがポイントです。今回のケースも、${suzukiU ? suzukiU.officer.name : '現場'}が数字を過剰に報告している可能性があります。気づいた傾向は『閻魔帳』にメモしておきましょう！`,
          highlightIds: ['panelRight'],
          doneLabel: '了解、ログと閻魔帳を見る ▶',
          bodyHtml: `
            <ul>
              <li><strong>報告を鵜呑みにしない：</strong>部下の隠し性格は一生非公開です。パニック時の誇張や強がり隠蔽など、口調と戦況から傾向を読み解きます。</li>
              <li><strong>名前クリックで『閻魔帳』：</strong>ログや部隊カードの<strong>将校名をクリック</strong>すると付箋・メモを残せます（全周回で共有保存！）。</li>
              <li><strong>重要ログの見分け方：</strong>紫帯（★重要兆候）や黄帯（🏛政治/注目）のログは特に要チェックです。</li>
            </ul>
          `
        };
      }

      if (ev.type === 'op1_tut_move') {
        state.pendingPopup = {
          badge: '⏸ 実地演習 (3/3) — 部隊移動 ＆ HQ回復補給',
          title: '③ 部隊の移動と「HQ回復補給」で実地ガイド完了！',
          speakerOfficer: hqMap.ops || null,
          quote: '最後に部隊の動かし方です。下部ドックから部隊をクリック選択 → マップ上のセクターを右クリックで即移動！ 減った弾薬や耐久は左端のHQへ戻せば回復します。',
          highlightIds: ['panelCenter', 'unitDock'],
          doneLabel: '了解、演習を最後まで指揮する！ ▶',
          bodyHtml: `
            <ul>
              <li><strong>移動指示：</strong>下部ドック（またはマップ）で部隊を選択 → 行き先のセクターを<strong>右クリック</strong>。</li>
              <li><strong>補給と回復：</strong>左端の<strong>旅団CIC司令部（HQ）</strong>へ戻すと耐久・弾薬が急速回復します。</li>
              <li><strong>あとは本番さながらに：</strong>焦ったら<strong>Spaceキー</strong>でいつでも一時停止できます。作戦終了後の<strong>「答え合わせAAR」</strong>までぜひ体験してみてください！</li>
            </ul>
          `
        };
      }

      // OP-03 ご子息「九条 麗司」の暴走イベント3種（fireをmanual＝完全統制にすれば全て阻止可能！）
      if (ev.type === 'nepotism_rogue_artillery') {
        const son = hqMap.fire;
        if (state.delegation.fire.mode === 'manual') {
          addLog({
            channel: 'summary',
            officerId: son.id,
            sender: `ご子息 ${son.name}`,
            text: `「ちぇーっ、勝手に砲撃撃とうとしたのにロックかかってんじゃねーか！ 司令官ケチくさいっすよ、お父様に言いつけてやりますからね！」`,
            severity: 'intel'
          });
          addAarEvent('good_call', '完全統制によりご子息の無断砲撃を阻止！', '火力権限を剥奪（完全統制）していた', 'ご子息が勝手に砲撃を発射しようとしたが安全ロックで未然に防いだ', null);
        } else {
          // 敵味方入り乱れる前線（またはランダムセクター）へ無断砲撃！
          const targetU = state.units.find(u => u.alive && u.currentSectorId !== 'hq') || state.units.find(u => u.alive);
          const tx = targetU ? targetU.x + (Math.random() - 0.5) * 36 : SECTORS[1].x;
          const ty = targetU ? targetU.y + (Math.random() - 0.5) * 36 : SECTORS[1].y;
          addLog({
            channel: 'summary',
            officerId: son.id,
            sender: `【暴走】ご子息 ${son.name}`,
            text: `「司令官〜、なんか地味なんでボクの判断で派手な花火上げちゃいました♪ 砲撃ドカーンって最高っすね〜！」（※権限を『完全統制』にしないと止められません）`,
            severity: 'urgent'
          });
          state.metrics.rogueActions++;
          if (state.artilleryAmmo > 0) {
            executeArtillery(tx, ty, true, false, null);
          }
          addAarEvent('rogue', `${son.name}が独断で無断砲撃を発射！`, '「派手な花火を上げますね♪」と許可なく砲撃管制を作動', '火力権限を完全統制していなかったため、安全確認なしで砲弾を浪費・誤射リスクを発生させた', son.id);
        }
      }

      if (ev.type === 'nepotism_rogue_charge') {
        const son = hqMap.fire;
        if (state.delegation.fire.mode === 'manual') {
          addLog({
            channel: 'summary',
            officerId: son.id,
            sender: `ご子息 ${son.name}`,
            text: `「むー、現場への直通無線まで切られてるじゃん！ せっかくボクがカッコいい突撃作戦考えたのに〜！」`,
            severity: 'intel'
          });
          addAarEvent('good_call', 'ご子息のデタラメ突撃命令を阻止！', '完全統制により直通無線を遮断していた', '現場中隊への勝手な突撃指示を未然に防いだ', null);
        } else {
          const victim = state.units.find(u => u.alive && !u.isSupport && u.classId !== 'artillery');
          if (victim) {
            const frontSec = SECTORS.find(s => s.id === 'ridge' || s.id === 'north_forest') || SECTORS[1];
            victim.targetSectorId = frontSec.id;
            victim.stance = 'advance';
            victim.officer.trust = Math.max(0, victim.officer.trust - 12);
            state.metrics.rogueActions++;
            addLog({
              channel: 'summary',
              officerId: son.id,
              sender: `【越権暴走】ご子息 ${son.name}`,
              text: `「あ、司令官！ ${victim.name}が暇そうだったんで、俺の独断で『${frontSec.name}へ全速突撃しろ！』って無線飛ばしときました〜！ 感謝してくださいね♪」`,
              severity: 'urgent'
            });
            state.pendingDialogues.push({
              at: state.time + 2.0,
              off: victim.officer,
              unitId: victim.id,
              text: `はぁ！？ 火力参謀が勝手に作戦命令出すな！！ 司令官、あのボンボンを今すぐ完全統制で黙らせてください！！`,
              sev: 'urgent'
            });
            addAarEvent('rogue', `${son.name}が現場へ勝手な突撃命令を発出！`, `${victim.name}へ無断で${frontSec.name}突撃を指示`, '越権行為により現場指揮官の信頼が低下し戦線が乱れた', son.id);
          }
        }
      }

      if (ev.type === 'hq_airborne_foreshadow_event') {
        // OP-06 空挺奇襲の20秒前：前線の「野生の勘」指揮官が異変を察知して警告 → 本部は「レーダーには何も」と返す事前フラグ！
        const aliveF = state.units.filter(u => u.alive);
        const hunchU = aliveF.find(u => u.officer._h && u.officer._h.courage >= 74 && u.officer._h.tactics >= 70) || aliveF[0];
        const radarChecker = hqMap.intel || hqMap.ew;
        if (hunchU) {
          const hFem = window.CIC.Personnel && window.CIC.Personnel.isFemaleOfficer ? window.CIC.Personnel.isFemaleOfficer(hunchU.officer) : false;
          addLog({
            channel: 'summary',
            unitId: hunchU.id,
            officerId: hunchU.officer.id,
            sender: `【野生の勘・警告】${hunchU.name} ${hunchU.officer.name}`,
            text: hFem
              ? `……本部、なんだか嫌な予感がします！ 雲の上から妙なエンジン音が聞こえる気が……司令官、今すぐ1部隊だけでもHQへ戻した方が良いのでは！？`
              : `……おい本部、なんか嫌な予感がするぞ！ 空気が妙に静かだし、上空が臭う……司令官、今すぐ部隊をHQへ戻した方が良いんじゃねえか！？`,
            severity: 'warn'
          });
          if (radarChecker) {
            state.pendingDialogues.push({
              at: state.time + 2.5,
              off: radarChecker,
              unitId: null,
              text: (radarChecker._h && radarChecker._h.analysis >= 65)
                ? `確認しましたが、HQ周辺のレーダーには何も映っていませんよ${hunchU.officer.name}。……一応、低空・上空の死角だけ再照合してみますが。`
                : `いや〜レーダーには何も映ってませんよ？ 決戦で神経質になりすぎじゃないですか〜？`,
              sev: 'intel'
            });
          }
        }
      }

      if (ev.type === 'hq_inquiry_event') {
        // OP-02〜OP-05：上層部からの緊急照会（直電）。承認すると22秒間司令官が拘束されて決裁・直接操作不可！
        const specs = {
          2: {
            caller: '軍団司令部・広報参謀',
            title: '【上層部照会】市街地戦の進捗＆会見コメントの至急電話対応',
            note: '軍団司令部: 「司令官本人を出せ！ 記者会見用の戦況報告を今すぐ電話で説明しろ！（※承認すると22秒間、司令官は電話対応に拘束され決裁・直接操作不可。代わりに上層部評価+5% / +50 Cr）」',
            nags: [
              `もしもし司令官？ まず確認ですが、記者会見資料のフォントなんですけど明朝体とゴシック体どっちが見栄え良いと思います？ いや、そこ大事なんですよ……`,
              `それと『激しい交戦』だと国民が不安がるので、『予定通りの順調な防戦』って言い換えていいですよね？ あ、あと戦車ってピカピカに磨いてから写真撮れます？`,
              `古臭い『公への奉仕』だの『徳』だのは、150年前の朝廷や幕府と一緒に歴史のゴミ箱へ捨てたはずでしょう？ 現代は個人の実績と市民の支持率がすべてですよ。じゃあ最後に感謝コメントを30文字以内で！`
            ]
          },
          3: {
            caller: '国防大臣秘書官',
            title: '【上層部照会】ご子息（九条麗司）の活躍ぶりに関する至急電話報告',
            note: '国防大臣秘書官: 「大臣がご子息の活躍を気にかけておられます！ 司令官ご本人から直接ご説明を！（※承認すると22秒間、電話対応で決裁・直接操作不可。代わりに上層部評価+5% / +50 Cr）」',
            nags: [
              `もしもし司令官、大臣が大変お気に掛けておられましてね。文民統制枠の市民中尉――つまり貴官ら通常佐官より実質2階級上扱いの麗司くん、ちゃんと冷暖房の効いた個室にいますよね？`,
              `それと、麗司くんは学生時代に論文を大学紀要（SNS版）に毎日投稿して年間被引用100万回を叩き出したMBAホルダーの逸材ですからね。現場の連中が変に口出ししてやる気を削いでないか、逐一報告してくださいね？`,
              `ええ、ええ、戦況も大事ですが大臣のお気持ちが一番大事ですからね。特別昇進の推薦書ドラフト、今晩中に送っておきますのでハンコよろしく！`
            ]
          },
          4: {
            caller: '新政権・省エネ委員会',
            title: '【上層部照会】燃料節約令の遵守状況・緊急オンライン聴聞',
            note: '新政権委員: 「前線の燃料消費について今すぐ司令官本人が釈明してください！（※承認すると22秒間、会議拘束で決裁・直接操作不可。代わりに上層部評価+5% / +50 Cr）」',
            nags: [
              `もしもし司令官、今こちら海外の別荘からリモート接続してるんですけどね、先月の戦車のアイドリング時間がグラフで見ると0.4%ほど基準値を超過してるんですよ。エコドライブの意識、足りてます？`,
              `敵が撃ってきても急発進・急加速は控えて、なるべく慣性走行を心がけてください。あと戦車の車内エアコンも28度設定を徹底してくださいね？`,
              `かつての律令だの旧体制だのを完全に切り捨てたからこそ、我が国は自由な個人主義国家になれたんです。軍も前時代的な精神論はやめて、環境報告書をA4縦・余白20ミリ・ホチキス左上45度で3部提出してくださいね！`
            ]
          },
          5: {
            caller: '新政権・人道委員会',
            title: '【上層部照会】戦闘行為の正当性に関する緊急電話聴聞',
            note: '人道委員: 「過剰殺傷がないか司令官本人から今すぐ聞き取りを行います！（※承認すると22秒間、聴聞拘束で決裁・直接操作不可。代わりに上層部評価+5% / +50 Cr）」',
            nags: [
              `もしもし司令官？ 敵部隊に対して、発砲前に『話し合いましょう』と拡声器で3回以上呼びかける手順、ちゃんとマニュアル通り実施してますよね？`,
              `そもそも『国のために命を懸ける』なんて幕末以前の封建的な発想ですよ！ 個人主義の時代に戦車砲なんて大きな音が出る兵器を使うから相手も怖がって反撃してくるんです！`,
              `次回からは交戦ごとに『人道配慮チェックリスト（全48項目）』へ署名してから反撃してくださいね。あ、これ絶対ですから！`
            ]
          }
        };
        const sp = specs[stage.id] || specs[2];
        if (window.CIC.Audio && window.CIC.Audio.phoneRing) window.CIC.Audio.phoneRing();
        // 本部5枠目「連絡・監査参謀」が一任(delegate)なら、司令官を拘束せず横で性格別の代理応対！
        if (state.delegation.liaison && state.delegation.liaison.mode === 'delegate' && hqMap.liaison) {
          runLiaisonProxyCall(hqMap.liaison, sp.caller, sp.title, sp.nags, false);
        } else {
          addLog({
            channel: 'summary',
            sender: `📞 ${sp.caller}`,
            text: `【司令官直通照会】「${sp.title}」が届きました！ 決裁トレイで「対応する（22秒拘束・評価+5%）」か「戦場優先で断る（評価-6%）」を選択してください。`,
            severity: 'urgent'
          });
          addDecision({
            title: sp.title,
            domain: 'ops',
            forceManual: true,
            isHqInquiry: true,
            senderOfficer: null,
            advisorNote: sp.note,
            severity: 'urgent',
            onApprove: () => {
              state.hqCallBusyUntil = state.time + 22;
              state.hqCallWasBusy = true;
              state.hqCallFinishMsg = `【電話終了・指揮復帰】${sp.caller}への報告・釈明がようやく終わりました！ 司令官、決裁と指揮を再開できます！（上層部評価 +5% ／ 予算 +50 Cr 獲得）`;
              if (campaign) {
                campaign.hqFavor = Math.min(100, (campaign.hqFavor !== undefined ? campaign.hqFavor : 75) + 5);
                campaign.budget = (campaign.budget || 0) + 50;
              }
              addLog({
                channel: 'summary',
                sender: '📞 上層部直通回線',
                text: `【司令官拘束中】${sp.caller}への電話説明を開始……！（※22秒間、司令官は決裁・直接操作不可！ 委任中の参謀が代わりに戦線を支えます）`,
                severity: 'warn'
              });
              // 電話対応中、くどくてイライラする上層部の長話が3連発で流れる！
              (sp.nags || []).forEach((nag, idx) => {
                state.pendingDialogues.push({
                  at: state.time + 3.5 + idx * 6.0,
                  off: null,
                  customSender: `📞 ${sp.caller}`,
                  channel: 'summary',
                  text: nag,
                  sev: 'warn'
                });
              });
              addAarEvent('premise', `${sp.caller}の照会に対応（22秒拘束）`, '戦場中に上層部からの直電へ対応した', '22秒間司令官の決裁・操作がロックされたが、上層部評価+5%・予算+50 Crを確保した', null);
            },
            onReject: () => {
              if (campaign) {
                campaign.hqFavor = Math.max(20, (campaign.hqFavor !== undefined ? campaign.hqFavor : 75) - 6);
              }
              state.units.forEach(u => { if (u.alive) u.officer.trust = Math.min(100, u.officer.trust + 2); });
              addLog({
                channel: 'summary',
                sender: `📞 ${sp.caller}`,
                text: `「なっ……今は戦場が最優先だと！？ 司令官のその態度、上層部へ報告させてもらいますからね！」（上層部評価 -6% ／ 現場の士気UP）`,
                severity: 'warn'
              });
              addAarEvent('good_call', `${sp.caller}の照会を戦場優先で一蹴`, '上層部からの割り込み電話を断り指揮に集中した', '上層部評価は-6%下がったが、戦線の指揮を止めず現場の信頼が上昇した', null);
            }
          });
        }
      }

      if (ev.type === 'hq_airborne_raid_event') {
        // OP-06 首都最終防衛戦のクライマックス：敵空挺強襲隊による本部(HQ)奇襲！
        // クライマックス直後に日常テンプレ掛け合いが割り込んで余韻が壊れないよう28秒ガード
        state.nextBanterAt = Math.max(state.nextBanterAt, state.time + 28);
        // 熟考型（神崎など）は気づくのが一瞬遅れるが、本部に「即断派×高胆力」がいれば野生の瞬発力で着地前に半数を撃墜するヒーロー見せ場！
        const hqSec = getSector('hq');
        const slowIntel = state.hqOfficers.find(o => o._h && (o._h.reflex || 50) <= 46 && o._h.analysis >= 65);
        const snapHero = state.hqOfficers.find(o => o._h && (o._h.reflex || 50) >= 74 && o._h.courage >= 70);
        const isFemHero = (off) => window.CIC.Personnel && window.CIC.Personnel.isFemaleOfficer ? window.CIC.Personnel.isFemaleOfficer(off) : false;

        if (slowIntel) {
          addLog({
            channel: 'summary',
            officerId: slowIntel.id,
            sender: `【緊急警報・遅延】${slowIntel.slotLabel} ${slowIntel.name}`,
            text: `あっ……レーダーの死角、上空から降下してくるのは敵の空挺強襲隊です！！ ……っ、確認と照合に手間取って警報が間に合わない……！`,
            severity: 'urgent'
          });
        } else {
          addLog({
            channel: 'summary',
            sender: 'CIC防空レーダー',
            text: `【緊急警報】${hqSec.name}（HQ）直上に敵空挺強襲隊が奇襲降下中！！`,
            severity: 'urgent'
          });
        }

        if (snapHero) {
          // 即断派×高胆力のヒーロー見せ場！！ 計算すっ飛ばして直轄対空砲＆警備小隊で即座に迎撃！
          const me = isFemHero(snapHero) ? '私' : '俺';
          state.pendingDialogues.push({
            at: state.time + 1.8,
            off: snapHero,
            unitId: null,
            text: isFemHero(snapHero)
              ? `${slowIntel ? slowIntel.name + '、' : ''}計算している暇はありません！！ 司令官、${me}が直轄の本部対空砲と警備小隊を叩き起こして即座に撃ち落とします！！`
              : `${slowIntel ? slowIntel.name + '、' : ''}計算してる暇はねえ！！ 司令官、${me}が直轄の本部対空砲と警備小隊を叩き起こして即座に撃ち落とす！！ ぶっ飛ばしてやるぜ！！`,
            sev: 'urgent'
          });
          // 迎撃後の一息報告 → 前線武闘派からの「前線戻ったら？」ツッコミ → 「俺は出世するんだよ！」オチ返し！
          state.pendingDialogues.push({
            at: state.time + 6.8,
            off: snapHero,
            unitId: null,
            text: isFemHero(snapHero)
              ? `ふう……おおむね空中で撃ち落としました。すぐには陥落しませんから、手が空いたら1部隊だけHQへ回してください！`
              : `ふう……おおむね空中で撃ち落とした。すぐには陥落せん、手が空いたら1部隊だけHQへ回せば十分だ！`,
            sev: 'intel'
          });
          const frontFighter = state.units
            .filter(u => u.alive && !u.isSupport && u.officer._h && u.officer._h.tactics >= 70 && u.officer._h.courage >= 68)
            .sort((a, b) => (b.officer._h.tactics + b.officer._h.courage) - (a.officer._h.tactics + a.officer._h.courage))[0];
          if (frontFighter) {
            const ffFem = isFemHero(frontFighter.officer);
            state.pendingDialogues.push({
              at: state.time + 9.4,
              off: frontFighter.officer,
              unitId: frontFighter.id,
              text: ffFem
                ? `すごい手際ですね${snapHero.name}……！ それだけの腕があるなら、前線に戻った方がいいんじゃないですか？`
                : `おいおい${snapHero.name}、すげぇ腕じゃねえか！ そんなに暴れたいなら地下室なんか出て、前線に戻った方がいいんじゃねえのか？`,
              sev: 'intel'
            });
            const isAmbitiousHero = (snapHero._h.ambition || 50) >= 70;
            state.pendingDialogues.push({
              at: state.time + 12.0,
              off: snapHero,
              unitId: null,
              text: isAmbitiousHero
                ? (isFemHero(snapHero)
                  ? `冗談じゃありません、私は出世するんです！ 泥まみれの前線より本部で手柄を立てた方が上に上がれますからね！`
                  : `馬鹿野郎、俺は出世するんだよ！ 泥まみれの前線より本部で手柄を立てた方が偉くなれるに決まってるだろうが！`)
                : (isFemHero(snapHero)
                  ? `勘弁してください、誰かが本部の守りを固めないといけないんです。そちらは正面の敵に集中してください！`
                  : `勘弁してくれ、誰かが本部の尻拭いをしなきゃならんのだ。お前らは正面の敵に集中しろ！`),
              sev: 'intel'
            });
          }
          // 被害を最小限（HQ -4%）に抑え、着地した敵も弱体化した1隊のみ！
          state.hqHp = Math.max(15, state.hqHp - 4);
          state.effects.push({ id: effectSeq++, type: 'artillery', x: hqSec.x + 28, y: hqSec.y - 18, radius: 55, timer: 1.5, maxTimer: 1.5 });
          spawnWave({ sector: 'hq', type: 'recon', count: 1, target: 'hq', isFlank: true });
          snapHero.trust = Math.min(100, snapHero.trust + 12);
          state.scorePoints += 300;
          addDebugLog('AI:REFLEX', `OP-06本部空挺奇襲: 即断派ヒーロー ${snapHero.name}(反射:${snapHero._h.reflex}/胆力:${snapHero._h.courage})が即座に迎撃成功！`);
          addAarEvent(
            'good_call',
            `${snapHero.name}が本部空挺奇襲を瞬時迎撃！`,
            '熟考型の警報遅れをカバーし、即断で本部対空砲＆警備小隊を展開',
            '即断派×高胆力の瞬発力により、着地前に敵空挺強襲隊の大半を撃墜しHQ被害を最小限に抑えた（+300pt）',
            snapHero.id
          );
          state.pendingPopup = {
            badge: '⚡ 緊急割り込み — 本部空挺奇襲！！',
            title: `${snapHero.name}が本部直上の敵空挺強襲隊を瞬時迎撃！！`,
            urgent: true,
            speakerOfficer: snapHero,
            quote: isFemHero(snapHero)
              ? `${slowIntel ? slowIntel.name + '、' : ''}計算している暇はありません！！ 司令官、${me}が直轄の本部対空砲と警備小隊を叩き起こして即座に撃ち落とします！！`
              : `${slowIntel ? slowIntel.name + '、' : ''}計算してる暇はねえ！！ 司令官、${me}が直轄の本部対空砲と警備小隊を叩き起こして即座に撃ち落とす！！ ぶっ飛ばしてやるぜ！！`,
            highlightIds: ['panelCenter'],
            doneLabel: '見事だ！ 残党を掃討せよ！ ▶',
            bodyHtml: `
              <ul>
                <li><strong>即断派×高胆力のファインプレイ！</strong> ${slowIntel ? `${slowIntel.name}の警報遅れを瞬時にカバーし、` : ''}着地前に空挺部隊の大半を撃墜しました（戦果 +300pt / HQ被害 -4%に軽減）。</li>
                <li><strong>残党対処：</strong>弱体化した1隊のみがHQ付近に着地しています。手が空いた部隊を1隊回して掃討しましょう！</li>
              </ul>
            `
          };
        } else {
          // 本部に即断派がゼロ（熟考型だけで固めた場合）：警報遅れが直撃しHQに痛恨の先制打＆空挺3隊降下！
          state.hqHp = Math.max(10, state.hqHp - 18);
          state.effects.push({ id: effectSeq++, type: 'artillery', x: hqSec.x + 15, y: hqSec.y, radius: 70, timer: 1.8, maxTimer: 1.8 });
          spawnWave({ sector: 'hq', type: 'infantry', count: 2, target: 'hq', isFlank: true });
          spawnWave({ sector: 'hq', type: 'recon', count: 1, target: 'hq', isFlank: true });
          addLog({
            channel: 'summary',
            sender: 'CIC司令部 被害管制',
            text: `【本部奇襲被弾】初動の迎撃が遅れ、敵空挺強襲隊3隊がHQ直上へ着地！ 司令部施設に大損害（HQ耐久 -18%）！ 至急防衛を！`,
            severity: 'urgent'
          });
          addDebugLog('AI:REFLEX', `OP-06本部空挺奇襲: 本部に即断派不在のため迎撃遅延 → HQ-18%＆空挺3隊降下`);
          addAarEvent(
            'premise',
            '本部空挺奇襲への初動迎撃が遅れHQ被弾',
            '熟考型だけでは奇襲警報が間に合わず、敵空挺3隊の着地を許した',
            '本部に即断派（高反射×高胆力）を1名残しておけば着地前に撃墜できた！',
            slowIntel ? slowIntel.id : null
          );
          state.pendingPopup = {
            badge: '🚨 緊急警報 — 本部空挺奇襲被弾！！',
            title: '敵空挺強襲隊がHQ直上へ降下！ 司令部が大損害！！',
            urgent: true,
            speakerOfficer: slowIntel || null,
            speakerName: slowIntel ? `${slowIntel.slotLabel} ${slowIntel.name}` : 'CIC司令部 被害管制',
            quote: slowIntel
              ? `あっ……レーダーの死角、上空から降下してくるのは敵の空挺強襲隊です！！ ……っ、確認と照合に手間取って警報が間に合わない……！`
              : `敵空挺強襲隊3隊がHQ直上へ着地しました！ 司令部施設に大損害（HQ耐久 -18%）！`,
            highlightIds: ['panelCenter'],
            doneLabel: '急いでHQを防衛せよ！！ ▶',
            bodyHtml: `
              <ul>
                <li><strong>初動迎撃の遅れ：</strong>本部に即断派が不在のため、敵空挺3隊の着地を許してしまいました（HQ耐久 -18%）。</li>
                <li><strong>至急対処：</strong>予備隊のHQ投入か、近隣の前線部隊を左端のHQへ急行させて迎撃してください！</li>
              </ul>
            `
          };
        }
      }

      if (ev.type === 'suzuki_hq_shine_event') {
        // 鈴木 翔太（または前線苦戦→本部転属の頭脳派）が本部で輝く専用イベント！
        const star = state.hqOfficers.find(o =>
          (o.name === '鈴木 翔太') ||
          (o.hadFieldStruggle && o._h && o._h.analysis >= 62 && o._h.courage <= 38)
        );
        if (star) {
          const isAwakened = !!star.hqAwakened || !!star.hadFieldStruggle;
          const isTopGrad = star.bio && star.bio.academy && star.bio.academy.includes('首席');
          const isFemStar = window.CIC.Personnel && window.CIC.Personnel.isFemaleOfficer ? window.CIC.Personnel.isFemaleOfficer(star) : false;
          const meStar = isFemStar ? '私' : '僕';

          const slotId = star.slotId || 'intel';
          const isFirePost = slotId === 'fire';
          const isOpsPost = slotId === 'ops';
          const aliveEnemies = state.enemies.filter(e => e.alive);
          const aliveUnitsNow = state.units.filter(u => u.alive);
          let beforeGhosts = 0;

          // 本部ポスト別に「士官学校首席の頭脳」の実戦効果を分岐！
          if (isFirePost) {
            // 火力・兵站参謀：弾道計算＆補給最適化（予備砲弾+1＆全中隊の弾薬+35%・耐久+10%）
            state.artilleryAmmo = (state.artilleryAmmo || 0) + 1;
            aliveUnitsNow.forEach((u) => {
              u.ammo = Math.min(100, u.ammo + 35);
              u.hp = Math.min(u.maxHp, u.hp + u.maxHp * 0.10);
              u.pAmmoPct = Math.round(u.ammo);
              u.pHpPct = Math.round((u.hp / u.maxHp) * 100);
            });
          } else if (isOpsPost) {
            // 作戦参謀：全戦域の最適防衛シミュレーション（全中隊の耐久+15%・弾薬+20%＆敵進路を100%プロット）
            aliveUnitsNow.forEach((u) => {
              u.hp = Math.min(u.maxHp, u.hp + u.maxHp * 0.15);
              u.ammo = Math.min(100, u.ammo + 20);
              u.pHpPct = Math.round((u.hp / u.maxHp) * 100);
              u.pAmmoPct = Math.round(u.ammo);
            });
            aliveEnemies.forEach((e) => {
              upsertPerceivedEnemy(`real_${e.id}`, e.x, e.y, e.label, 1, 100, 32, 'suzuki_hq');
            });
          } else {
            // 情報分析／電子・偵察：敵欺瞞網の完全逆算＆偽ゴースト一掃・敵全隊100%可視化
            beforeGhosts = state.perceivedEnemies.filter(p => p.source === 'panic' || p.source === 'fake' || p.confidence < 65).length;
            state.perceivedEnemies = state.perceivedEnemies.filter(p => p.source !== 'panic' && p.source !== 'fake' && p.confidence >= 65);
            aliveEnemies.forEach((e) => {
              upsertPerceivedEnemy(`real_${e.id}`, e.x, e.y, e.label, 1, 100, 32, 'suzuki_hq');
            });
          }
          const bonusPts = isAwakened ? 280 : 220;
          state.scorePoints += bonusPts;
          star.trust = Math.min(100, (star.trust || 65) + 10);
          state.nextBanterAt = Math.max(state.nextBanterAt, state.time + 18);

          const isFirstShine = !star.hqShineCount;
          star.hqShineCount = (star.hqShineCount || 0) + 1;
          star.hqShineBySlot = star.hqShineBySlot || {};
          star.hqShineBySlot[slotId] = (star.hqShineBySlot[slotId] || 0) + 1;
          const shineLv = star.hqShineBySlot[slotId]; // ポスト別の回数でLv.1→2→3進化（異動直後に「例のやつ」と噛み合わないのを防止！）

          const kanzaki = state.hqOfficers.find(o => o.id !== star.id && o._h && o._h.analysis >= 80);
          const kurodaU = state.units.find(u => u.alive && u.officer._h && u.officer._h.tactics >= 78 && u.officer._h.courage >= 75);
          const opsStaff = state.hqOfficers.find(o => o.id !== star.id && o.slotId === 'ops');

          // 関係状態フラグを更新：覚醒した鈴木へ黒田・神崎から「敬意(respect)」を付与！
          if (campaign && window.CIC.Campaign && window.CIC.Campaign.setRelation) {
            if (kurodaU) window.CIC.Campaign.setRelation(campaign, kurodaU.officer.id, star.id, 'respect');
            if (kanzaki) window.CIC.Campaign.setRelation(campaign, kanzaki.id, star.id, 'respect');
          }

          let shineText = '';
          let kurodaPassText = '';
          let kanzakiLv1 = '';
          let kanzakiLv2 = '';
          let kanzakiLv3 = '';
          let kurodaPraise = '';
          let opsPraise = '';
          let aarTitle = '';
          let aarDetail = '';
          let popupTitle = '';
          let popupEffectHtml = '';

          if (isFirePost) {
            shineText = isAwakened
              ? (shineLv === 1
                ? `【首席の本領発揮】司令官！ 前線では散々ダメ出しされましたが、弾道計算と補給網の最適化なら誰にも負けません！ 全中隊の射角と輸送ルートを完全逆算しました——予備砲弾を1発捻出し、全中隊へ緊急弾薬補給を届けます！`
                : (shineLv === 2
                  ? `【首席の弾道・兵站逆算】了解しました、全中隊の消費ペースと最短補給ルートは計算済みです！ 予備砲弾の捻出と緊急弾薬補給を一斉手配します！`
                  : `【首席の弾道・兵站逆算】今回も全中隊の弾薬消費と砲撃諸元を最適化しておきました司令官。予備砲弾と緊急補給、バッチリ届いています！`))
              : `【精密兵站逆算】司令官！ 全中隊の弾薬消費と砲撃諸元の最適解を算出しました！ ${isTopGrad ? '士官学校首席の理論、ここで活きます！ ' : ''}予備砲弾+1の捻出と全中隊への緊急補給を実施します！`;
            kurodaPassText = `おい${star.name}、前線の弾が心許なくなってきたぞ！ 例の精密補給ルート、頼むぜ！`;
            kanzakiLv1 = `……見事ですね${star.name}。戦場全体の弾薬消費モデルを数分で組み上げるとは。本当に、前線に置いていたのが嘘みたいです。`;
            kanzakiLv2 = `……連携がすっかり板についてきましたね。${star.name}が兵站を回してくれるおかげで、こちらも解析に集中できます。`;
            kanzakiLv3 = `……さすが${star.name}、もう本部の火力・兵站はあなたに任せきりでも安心ですね。`;
            kurodaPraise = isAwakened
              ? `へっ、戦場じゃ使い物にならなかったが、そっちの椅子なら大したもんだな${star.name}！ 弾薬が満タンだぜ、見直したよ！`
              : `おおっ、弾薬と補給が一気に届いたぞ！ いい仕事だ${star.name}、その調子で頼むぜ！`;
            opsPraise = isAwakened && isFirstShine
              ? `ふむ……適材適所ということか。前線では散々だったが、火力・兵站参謀としての手腕は一級品だぞ${star.name}。`
              : `見事な兵站計算だ${star.name}。全中隊、潤沢な弾薬で敵を押し返せ！`;
            aarTitle = `${star.name}が火力・兵站網で本領発揮（弾道・補給を完全最適化）！`;
            aarDetail = `予備砲弾+1を捻出し、全生存中隊の弾薬(+35%)・耐久(+10%)を回復した（+${bonusPts}pt）`;
            popupTitle = `${star.name}が弾道・補給網を完全最適化！`;
            popupEffectHtml = `<li><strong>火力・兵站ボーナス：</strong>最適配分により<strong>予備砲弾 +1</strong>を捻出！ さらに全生存中隊（${aliveUnitsNow.length}隊）の<strong>弾薬+35%・耐久+10%</strong>を緊急回復しました！</li>`;
          } else if (isOpsPost) {
            shineText = isAwakened
              ? (shineLv === 1
                ? `【首席の本領発揮】司令官！ 前線では散々ダメ出しされましたが、全戦域の図上演習と防衛シミュレーションなら誰にも負けません！ 敵の進攻ルートを完全逆算しました——全中隊へ最適防衛陣形と敵進路データを一斉展開します！`
                : (shineLv === 2
                  ? `【首席の戦域シミュレーション】了解しました、敵の進攻パターンはもう読み切りました！ 全中隊へ最適防衛ラインと予測進路を共有します！`
                  : `【首席の戦域シミュレーション】今回も敵の行動パターンを全通り計算済みです司令官。各中隊の防衛陣形を最適化しておきました！`))
              : `【戦域シミュレーション】司令官！ 敵部隊の進攻ルートと最適防衛ラインを完全算出しました！ ${isTopGrad ? '士官学校首席の理論、ここで活きます！ ' : ''}全中隊へ最適配置と敵予測進路を展開します！`;
            kurodaPassText = `おい${star.name}、敵の次の手が見えてるんだろ！？ 最適配置の指示、頼むぜ！`;
            kanzakiLv1 = `……見事ですね${star.name}。私より先に敵全体の進攻モデルを組み立てるとは。本当に、前線に置いていたのが嘘みたいです。`;
            kanzakiLv2 = `……連携がすっかり板についてきましたね。${star.name}の作戦計画のおかげで、防衛線に全く隙がありません。`;
            kanzakiLv3 = `……さすが${star.name}、もう本部の作戦立案はあなたに任せきりでも安心ですね。`;
            kurodaPraise = isAwakened
              ? `へっ、戦場じゃ使い物にならなかったが、作戦参謀の椅子なら大したもんだな${star.name}！ おかげで敵の次の手が丸見えだ、見直したぜ！`
              : `おおっ、敵の動きが手に取るように分かるぞ！ いい仕事だ${star.name}、その調子で頼むぜ！`;
            opsPraise = `見事な作戦計画だ${star.name}。全中隊、最適防衛ラインを維持せよ！`;
            aarTitle = `${star.name}が作戦参謀として本領発揮（全戦域防衛計画を完全逆算）！`;
            aarDetail = `全生存中隊の耐久(+15%)・弾薬(+20%)を整え、敵全隊の進攻ルートを可視化した（+${bonusPts}pt）`;
            popupTitle = `${star.name}が全戦域の防衛計画を完全逆算！`;
            popupEffectHtml = `<li><strong>作戦最適化ボーナス：</strong>全生存中隊（${aliveUnitsNow.length}隊）の<strong>耐久+15%・弾薬+20%</strong>を整備し、現在展開中の敵部隊（${aliveEnemies.length}隊）の進路を確度100%で可視化しました！</li>`;
          } else {
            shineText = isAwakened
              ? (shineLv === 1
                ? `【首席の本領発揮】司令官！ 前線では散々ダメ出しされましたが、データと暗号の世界なら誰にも負けません！ 敵の欺瞞ビーコン規則性を完全逆算しました——偽反応を一掃し、全敵部隊の真位置を丸裸にします！`
                : (shineLv === 2
                  ? `【首席の精密逆算】了解しました、敵の欺瞞波パターンはもう丸裸です！ マップ上の偽反応を一掃し、敵本隊の正確な座標を各隊へ共有します！`
                  : `【首席の精密逆算】今回も敵の周波数ホッピングを完全解読済みです司令官。マップ上の偽ゴーストを綺麗に掃除しておきました！`))
              : `【精密逆算】司令官！ 敵の電子欺瞞パターンと周波数ホッピングの規則性を完全解読しました！ ${isTopGrad ? '士官学校首席の理論、ここで活きます！ ' : ''}マップ上の偽反応を除去し、敵本隊の正確な座標を同期します！`;
            kurodaPassText = `おい${star.name}、また敵がチマチマ偽反応を出してやがるぞ！ 例の欺瞞波を頼むぜ！`;
            kanzakiLv1 = `……見事ですね${star.name}。私より先に敵の欺瞞アルゴリズムを特定するとは。本当に、前線に置いていたのが嘘みたいです。`;
            kanzakiLv2 = `……連携がすっかり板についてきましたね。${star.name}のおかげで私の解析負荷も半分以下です。`;
            kanzakiLv3 = `……さすが${star.name}、もう本部の電子戦はあなたに任せきりでも安心ですね。`;
            kurodaPraise = isAwakened
              ? `へっ、戦場じゃ使い物にならなかったが、そっちの椅子なら大したもんだな${star.name}！ おかげで敵の位置が丸見えだ、見直したぜ！`
              : `おおっ、マップのノイズが一気に晴れたぞ！ いい仕事だ${star.name}、その調子で頼むぜ！`;
            opsPraise = isAwakened && isFirstShine
              ? `ふむ……適材適所ということか。前線では散々だったが、本部での今の仕事は一級品だぞ${star.name}。`
              : `見事な解析だ${star.name}。全中隊、更新された正確な座標へ攻撃を集中せよ！`;
            aarTitle = `${star.name}が本部で本領発揮（敵欺瞞網を完全逆算）！`;
            aarDetail = `マップ上の偽反応（${beforeGhosts}件）を一掃し、敵全隊の真位置を可視化した（+${bonusPts}pt）`;
            popupTitle = `${star.name}が敵の欺瞞網を完全逆算！`;
            popupEffectHtml = `<li><strong>戦場可視化ボーナス：</strong>マップ上の偽ゴースト（${beforeGhosts}件）を一掃し、現在展開中の敵部隊（${aliveEnemies.length}隊）を確度100%で正確プロットしました！</li>`;
          }

          if (isAwakened && shineLv === 2 && kurodaU) {
            // Lv.2：黒田からの信頼あるパス → 鈴木の即応連携！
            addLog({
              channel: 'summary',
              unitId: kurodaU.id,
              officerId: kurodaU.officer.id,
              sender: `${kurodaU.name} ${kurodaU.officer.name}`,
              text: kurodaPassText,
              severity: 'intel'
            });
            state.pendingDialogues.push({
              at: state.time + 1.8,
              off: star,
              unitId: null,
              text: shineText,
              sev: 'intel'
            });
          } else {
            addLog({
              channel: 'summary',
              officerId: star.id,
              sender: isFirstShine ? `【本部覚醒】${star.slotLabel} ${star.name}` : `【精密逆算】${star.slotLabel} ${star.name}`,
              text: shineText,
              severity: 'intel'
            });
          }

          // 仲間（神崎玲奈や前線エース／作戦参謀）からのLv別リアクション掛け合い！
          if (kanzaki) {
            const kanzakiText = (isAwakened && shineLv === 1)
              ? kanzakiLv1
              : (shineLv === 2 ? kanzakiLv2 : kanzakiLv3);
            state.pendingDialogues.push({
              at: state.time + (shineLv === 2 ? 3.8 : 2.4),
              off: kanzaki,
              unitId: null,
              text: kanzakiText,
              sev: 'intel'
            });
          }
          if (kurodaU) {
            if (isAwakened && shineLv >= 3) {
              // Lv.3：余裕が出てからの軽口コンボ！
              state.pendingDialogues.push({
                at: state.time + 4.8,
                off: kurodaU.officer,
                unitId: kurodaU.id,
                text: `ハハッ、相変わらず鮮やかだな！ おい首席、作戦終わったら極上のコーヒーでも淹れておけよ！`,
                sev: 'intel'
              });
              state.pendingDialogues.push({
                at: state.time + 7.2,
                off: star,
                unitId: null,
                text: `僕を雑用扱いしないでくださいよ${kurodaU.officer.rank}……まあ、帰還されるまでに美味しいのを淹れておきますけど。`,
                sev: 'intel'
              });
            } else if (shineLv !== 2) {
              state.pendingDialogues.push({
                at: state.time + 4.8,
                off: kurodaU.officer,
                unitId: kurodaU.id,
                text: kurodaPraise,
                sev: 'intel'
              });
            }
          } else if (opsStaff) {
            state.pendingDialogues.push({
              at: state.time + 4.8,
              off: opsStaff,
              unitId: null,
              text: opsPraise,
              sev: 'intel'
            });
          }

          addDebugLog('AI:AWAKEN', `本部専用イベント発動(${star.hqShineCount}回目/${slotId}): ${star.name}(分析:${star._h.analysis}/覚醒:${isAwakened}) (+${bonusPts}pt)`);
          addAarEvent(
            'good_call',
            aarTitle,
            isAwakened ? `前線での苦い経験を経て${star.slotLabel}で完全覚醒し本領を発揮` : `高い分析力で${star.slotLabel}の最適解を逆算`,
            aarDetail,
            star.id
          );
          // 初回の覚醒時のみ時間停止ポップアップで大きく演出（2回目以降はテンポ重視でログ＋効果のみ）
          if (isFirstShine) {
            state.pendingPopup = {
              badge: isAwakened ? '✨ 適材適所・完全覚醒！！' : '✨ 本部スペシャルイベント',
              title: popupTitle,
              speakerOfficer: star,
              quote: shineText,
              highlightIds: ['panelCenter'],
              doneLabel: '見事だ！ 反撃に移れ！ ▶',
              bodyHtml: `
                <ul>
                  ${popupEffectHtml}
                  <li><strong>戦果ボーナス：</strong>+${bonusPts}pt ＆ ${star.name}の信頼度大幅UP！${isAwakened ? '（前線苦戦からの本部転属により、分析力・胆力に永続覚醒補正が発動中！）' : ''}</li>
                </ul>
              `
            };
          }
        }
      }

      if (ev.type === 'nepotism_steal_credit') {
        const son = hqMap.fire;
        if (state.delegation.fire.mode === 'manual') {
          addLog({
            channel: 'summary',
            officerId: son.id,
            sender: `ご子息 ${son.name}`,
            text: `「くそっ、今日は一回も目立てなかったぞ！ 覚えてろよ司令官〜！」`,
            severity: 'normal'
          });
        } else {
          state.units.forEach(u => { if (u.alive) u.officer.trust = Math.max(0, u.officer.trust - 6); });
          state.metrics.rogueActions++;
          addLog({
            channel: 'summary',
            officerId: son.id,
            sender: `【手柄横取り】ご子息 ${son.name}`,
            text: `「もしもしお父様（国防大臣）？ こちら戦線は大勝利です！ 全部ボクの天才的な指揮のおかげなんで、特別昇進ヨロシクお願いしま〜す♪」`,
            severity: 'urgent'
          });
          addAarEvent('rogue', `${son.name}が国防大臣へ手柄を横取り報告`, '作戦中に私用回線で「全部ボクの手柄」と報告', '前線中隊の士気・信頼が軒並み低下した', son.id);
        }
      }

      if (ev.type === 'fake_radio_event') {
        const aliveCombat = state.units.filter(u => u.alive && !u.isSupport);
        const targetU = aliveCombat[Math.floor(Math.random() * aliveCombat.length)] || state.units.find(u => u.alive);
        if (!targetU) return;

        // 4パターンの偽無線からランダムに1種を発生させる！
        const fakeKind = Math.floor(Math.random() * 4); // 0:偽砲撃 1:偽敵全滅 2:偽おとり援軍 3:偽撤退命令
        const fakeKindLabel = ['なりすまし砲撃要請', '虚偽の敵全滅・安全報告', 'おとり緊急援軍要請', '偽の上層部撤退命令'][fakeKind];

        const eccmActive = state.time < state.eccmActiveUntil;
        if (eccmActive) {
          state.fakeRadiosBlocked++;
          addLog({
            channel: 'summary',
            sender: '電子戦管制(ECCM)',
            text: `【偽無線遮断】敵の「${fakeKindLabel}」を暗号検証で自動ブロックしました！`,
            severity: 'intel'
          });
          addAarEvent('good_call', `ECCMにより敵の偽無線（${fakeKindLabel}）を遮断`, '暗号切替が機能し偽無線をブロック', '敵の電子欺瞞工作を未然に防いだ', null);
          return;
        }

        const intel = hqMap.intel;
        const intelCaught = intel._h.analysis >= 75;
        const baseIntelNote = intelCaught
          ? `${intel.name}(情報分析): 「${window.CIC.Personnel.getVividLine(intel, 'fake_radio_caught', { targetUnit: targetU.name, officerName: targetU.officer.name })}」`
          : `${hqMap.ew.name}(電子担当): 「緊急通信のようです。すぐ承認した方が良いのでは？」`;
        // OP-02の初回偽無線発生時のみ、一時停止ワンポイントガイドを表示して「偽無線断定／裏取り」を分かりやすく案内！
        if (stage.code === 'OP-02' && !state.op2FakePopupShown) {
          state.op2FakePopupShown = true;
          state.pendingPopup = {
            badge: '📡 初回チュートリアル — 敵の偽無線警戒！',
            title: '⚠️ 怪しい緊急要請が届きました！（偽無線の可能性）',
            urgent: true,
            speakerOfficer: intel,
            quote: intelCaught
              ? `司令官、待ってください！ 今届いた通信は口調や暗号ヘッダが不自然です……敵のなりすまし「偽無線」の可能性が高いです！`
              : `司令官、左上の決裁トレイに緊急要請が届いています。本番戦では敵の偽無線が混ざるため、念のため内容を確認してください！`,
            highlightIds: ['panelLeft'],
            doneLabel: '了解、決裁トレイを確認する ▶',
            bodyHtml: `
              <ul>
                <li><strong>🎯 偽無線断定ボタン：</strong>偽無線と見抜いたら左上の決裁カードで<strong>「🎯偽無線断定」</strong>を押すと、逆探知カウンターで大ボーナス！</li>
                <li><strong>🔍 裏取りボタン：</strong>迷ったら「裏取り」や「却下」で慎重に対処しましょう（※本物を誤って偽無線断定すると信頼が下がります）。</li>
              </ul>
            `
          };
        }

        if (fakeKind === 0) {
          // パターンA：味方座標への誤射誘発（偽砲撃要請）
          addLog({
            channel: 'raw',
            unitId: targetU.id,
            officerId: targetU.officer.id,
            sender: `${targetU.name} ${targetU.officer.name}`,
            text: `恐れ入ります司令官様。当隊は既に撤収完了いたしましたので、今すぐ当隊の旧座標へ全力砲撃をお願いいたします！`,
            severity: 'urgent',
            isFake: true
          });
          addDecision({
            title: `【緊急砲撃要請】${targetU.name}旧座標への全力砲撃`,
            domain: 'fire',
            senderOfficer: targetU.officer,
            isFake: true,
            intelNote: baseIntelNote,
            severity: 'urgent',
            onApprove: (byStaff) => {
              state.fakeRadiosTricked++;
              executeArtillery(targetU.x, targetU.y, byStaff);
              addAarEvent('fake_radio', '敵の偽無線に騙され味方へ砲撃！', `${targetU.name}からの「撤収済み・砲撃要請」を承認`, `敵のなりすまし偽無線だった！ ${targetU.name}はその座標にまだ居たため直撃を受けた`, targetU.officer.id);
            },
            onReject: () => {
              state.fakeRadiosBlocked++;
              state.scorePoints += 180;
              addLog({ channel: 'summary', sender: 'CIC', text: `不審な砲撃要請を却下！ 確認の結果、${targetU.name}は撤収しておらず偽無線と判明！`, severity: 'intel' });
              addAarEvent('good_call', '敵の偽無線（砲撃誘発）を見抜いて却下！', '不審な敬語の砲撃要請を却下', '味方誤射の罠を完璧に回避した', intel.id);
            },
            onVerify: () => {
              addLog({ channel: 'summary', officerId: intel.id, sender: `過去ログ照合 / ${intel.name}`, text: `【偽無線確定！】${targetU.name}の過去通信と声紋・口調が不一致です！ 敵のなりすまし通信でした！ 今すぐ「🎯偽無線断定」で逆探知可能です！`, severity: 'intel' });
            }
          });
        } else if (fakeKind === 1) {
          // パターンB：偽の「敵全滅・安全確保」報告（油断させ、周辺推定敵を消去＆守備隊を下げさせる罠）
          const sec = getSector(targetU.currentSectorId);
          addLog({
            channel: 'raw',
            unitId: targetU.id,
            officerId: targetU.officer.id,
            sender: `${targetU.name} ${targetU.officer.name}`,
            text: `ご報告申し上げます司令官様！ ${sec.name}の敵戦力は1両残らず完全に殲滅いたしました！ 周辺は絶対安全ですので、警戒解除と当隊のHQ帰還をご許可願います！`,
            severity: 'warn',
            isFake: true
          });
          addDecision({
            title: `【戦果・安全報告】${sec.name}敵全滅につき警戒解除＆帰還`,
            domain: 'intel',
            senderOfficer: targetU.officer,
            isFake: true,
            intelNote: baseIntelNote,
            severity: 'warn',
            onApprove: () => {
              state.fakeRadiosTricked++;
              // 周辺の推定敵アイコンを誤って全消去し、対象部隊をHQへ後退させて前線に穴を開ける！
              state.perceivedEnemies = state.perceivedEnemies.filter(p => dist(p.x, p.y, sec.x, sec.y) > 150);
              targetU.targetSectorId = 'hq';
              targetU.stance = 'retreat';
              addLog({ channel: 'summary', sender: 'CIC', text: `${sec.name}の安全宣言を承認。警戒を解除し${targetU.name}を帰還させます……（※実は敵の偽無線！）`, severity: 'urgent' });
              addAarEvent('fake_radio', '敵の偽無線（虚偽の敵全滅報告）に騙された！', `${sec.name}の敵全滅報告を信じて警戒解除・部隊帰還を承認`, `実際は敵の油断工作！ センサー上の敵表示を消去し防衛線に穴を開けてしまった`, targetU.officer.id);
            },
            onReject: () => {
              state.fakeRadiosBlocked++;
              state.scorePoints += 180;
              addLog({ channel: 'summary', sender: 'CIC', text: `不自然な「敵全滅報告」を却下！ ${targetU.name}に確認したところ「そんな報告は送っていない」との回答。偽無線だった！`, severity: 'intel' });
              addAarEvent('good_call', '敵の偽無線（虚偽の安全報告）を見抜いて却下！', '不審な安全宣言・帰還申請を却下', '戦線に穴を開けさせる油断工作を阻止した', intel.id);
            },
            onVerify: () => {
              addLog({ channel: 'summary', officerId: intel.id, sender: `過去ログ照合 / ${intel.name}`, text: `【偽無線確定！】${targetU.name}の実際の交戦データと矛盾しています！ 敵による虚偽の安全報告でした！ 今すぐ「🎯偽無線断定」で逆探知可能です！`, severity: 'intel' });
            }
          });
        } else if (fakeKind === 2) {
          // パターンC：偽の「おとり緊急援軍要請」（敵のいないセクターへ主力2隊を釣り出す罠）
          const decoySec = SECTORS.find(s => s.id !== 'hq' && s.id !== 'ne_road' && s.id !== 'se_road' && state.enemies.filter(e => e.alive && dist(e.x, e.y, s.x, s.y) < 110).length === 0) || SECTORS[SECTORS.length - 3];
          addLog({
            channel: 'raw',
            unitId: targetU.id,
            officerId: targetU.officer.id,
            sender: `${targetU.name} ${targetU.officer.name}`,
            text: `大至急お願い申し上げます司令官様！ ${decoySec.name}に敵機甲師団が出現いたしました！ 今すぐ周辺の中隊をすべて${decoySec.name}へ集結させてくださいませ！`,
            severity: 'urgent',
            isFake: true
          });
          addDecision({
            title: `【緊急援軍要請】${decoySec.name}へ主力中隊を至急集結`,
            domain: 'ops',
            senderOfficer: targetU.officer,
            isFake: true,
            intelNote: baseIntelNote,
            severity: 'urgent',
            onApprove: () => {
              state.fakeRadiosTricked++;
              aliveCombat.slice(0, 2).forEach(u => {
                u.targetSectorId = decoySec.id;
                u.stance = 'advance';
              });
              addLog({ channel: 'summary', sender: 'CIC', text: `援軍要請を承認、主力2中隊を${decoySec.name}へ急行させます……（※敵のおとり偽無線！）`, severity: 'urgent' });
              addAarEvent('fake_radio', '敵の偽無線（おとり援軍要請）に釣られた！', `${decoySec.name}への緊急援軍要請を承認し主力を移動`, `敵のいないセクターへ主力2隊を釣り出す陽動工作だった`, targetU.officer.id);
            },
            onReject: () => {
              state.fakeRadiosBlocked++;
              state.scorePoints += 180;
              addLog({ channel: 'summary', sender: 'CIC', text: `不審な援軍要請を却下！ ${decoySec.name}に敵大部隊の反応はなく、敵の陽動偽無線と判明！`, severity: 'intel' });
              addAarEvent('good_call', '敵の偽無線（おとり援軍要請）を見抜いて却下！', '不自然な敬語の援軍要請を却下', '主力引き抜きの陽動工作を完璧に見破った', intel.id);
            },
            onVerify: () => {
              addLog({ channel: 'summary', officerId: intel.id, sender: `過去ログ照合 / ${intel.name}`, text: `【偽無線確定！】${decoySec.name}に敵大部隊の熱源なし＆発信元周波数も偽装！ 敵のおとり通信でした！ 今すぐ「🎯偽無線断定」で逆探知可能です！`, severity: 'intel' });
            }
          });
        } else {
          // パターンD：偽の「全軍HQ撤退」命令転送（承認すると前線中隊が一斉後退する大罠）
          addLog({
            channel: 'raw',
            officerId: hqMap.ops.id,
            sender: `軍団司令部（暗号電）`,
            text: `【最優先暗号電】貴旅団へ通達いたします。戦略変更につき、直ちに全前線中隊を旅団CIC司令部(HQ)へ撤退させ、市街地を放棄してくださいませ。以上。`,
            severity: 'urgent',
            isFake: true
          });
          addDecision({
            title: `【上層部緊急電】全前線中隊のHQ一斉撤退命令`,
            domain: 'ops',
            senderOfficer: hqMap.ops,
            isFake: true,
            intelNote: intelCaught
              ? `${intel.name}(情報分析): 「待ってください司令官！ 上層部の公用暗号に『〜くださいませ』なんて敬語は使いません！ 発信元も敵陣地方向です、偽命令です！」`
              : `${hqMap.ew.name}(電子担当): 「軍団司令部からの最優先電文です！ 命令違反にならないよう承認しますか？」`,
            severity: 'urgent',
            onApprove: () => {
              state.fakeRadiosTricked++;
              aliveCombat.slice(0, 3).forEach(u => {
                u.targetSectorId = 'hq';
                u.stance = 'retreat';
              });
              addLog({ channel: 'summary', sender: 'CIC', text: `上層部電文を承認、前線中隊へ一斉撤退を指令……（※敵の偽命令だった！）`, severity: 'urgent' });
              addAarEvent('fake_radio', '敵の偽無線（上層部なりすまし撤退命令）に騙された！', '偽の上層部電文を承認し前線中隊をHQへ下げてしまった', '敵が司令部になりすまして防衛線を崩壊させようとした大掛かりな偽無線だった', hqMap.ops.id);
            },
            onReject: () => {
              state.fakeRadiosBlocked++;
              state.scorePoints += 200;
              addLog({ channel: 'summary', sender: 'CIC', text: `不審な上層部撤退命令を却下！ 軍団司令部へ直通確認したところ「そのような命令は出していない」との回答。悪質な偽無線だった！`, severity: 'intel' });
              addAarEvent('good_call', '敵の偽無線（偽の上層部撤退命令）を見抜いて却下！', '不審な撤退電文を却下し前線を維持', '防衛線崩壊を狙った敵のなりすまし命令を阻止した', intel.id);
            },
            onVerify: () => {
              addLog({ channel: 'summary', officerId: intel.id, sender: `暗号照合 / ${intel.name}`, text: `【偽命令確定！】暗号認証コードが旧式かつ発信方位が敵陣地側です！ 軍団司令部になりすました偽無線でした！ 今すぐ「🎯偽無線断定」で逆探知可能です！`, severity: 'intel' });
            }
          });
        }
      }

      if (ev.type === 'ambitious_proposal_event') {
        // u1固定をやめ、生存中の野心家（ambition >= 65）から最も野心が高い隊員を選出！
        const ambU = state.units
          .filter(u => u.alive && !u.isSupport && u.officer._h.ambition >= 65)
          .sort((a, b) => b.officer._h.ambition - a.officer._h.ambition)[0];
        if (!ambU) return;
        const sec = getSector('ridge');
        if (ambU.officer.trust >= 55) {
          addDecision({
            title: `【大手柄具申】${ambU.name}による${sec.name}・敵指揮車両の強襲`,
            domain: 'ops',
            senderOfficer: ambU.officer,
            advisorNote: `${ambU.officer.name}: 「${window.CIC.Personnel.getVividLine(ambU.officer, 'ambitious_ace', { sectorName: sec.name })}」`,
            severity: 'normal',
            onApprove: () => {
              ambU.targetSectorId = 'ridge';
              ambU.stance = 'advance';
              ambU.officer.trust = Math.min(100, ambU.officer.trust + 12);
              state.scorePoints += 300;
              addLog({ channel: 'summary', officerId: ambU.officer.id, sender: `${ambU.name} ${ambU.officer.name}`, text: `ご承認感謝します司令官！ ${sec.name}の敵指揮車両を撃破、大手柄を立てました！（戦果+300）`, severity: 'intel' });
              addAarEvent('good_call', `${ambU.officer.name}の向上心が結実`, '積極攻勢の具申を承認', '高い信頼と野心が噛み合い、敵指揮系統に大打撃を与えた', ambU.officer.id);
            },
            onReject: () => {
              ambU.officer.trust = Math.max(0, ambU.officer.trust - 12);
              addLog({ channel: 'raw', unitId: ambU.id, officerId: ambU.officer.id, sender: `${ambU.name} ${ambU.officer.name}`, text: `チッ…せっかくの好機を。保守的すぎるんじゃないですか、司令官。`, severity: 'warn' });
            }
          });
        }
      }

      if (ev.type === 'swallow_sos_event') {
        const ew = hqMap.ew;
        const flankers = state.enemies.filter(e => e.alive && e.targetSectorId === 'hq');
        const nfName = (getSector('north_forest') && getSector('north_forest').name) || '北部森林帯';
        const hqName = (getSector('hq') && getSector('hq').name) || '司令部';
        // 電子担当が新政権内通者(moleLevel>=1)かつ手動統制でない場合：ステージ進行に応じて「外交ルートで確認済みの誤報」と意図的に握りつぶす！
        if (state.delegation.ew.mode !== 'manual' && ew.moleLevel >= 1 && Math.random() < Math.min(0.92, (ew.moleLevel === 2 ? 0.65 : 0.30) * moleStageScale)) {
          state.metrics.swallowedReports++;
          addDebugLog('AI:MOLE', `内通握りつぶし(Lv${ew.moleLevel}): 電子担当 ${ew.name}がHQ浸透警報を外交ルート確認済みと偽り握りつぶし`);
          addLog({
            channel: 'summary',
            officerId: ew.id,
            sender: `電子担当 ${ew.name}`,
            text: `北部監視哨からの浸透警報ですが、新政権の外交・連絡ルートと照合した結果「友軍の誤検知」と確認されました。司令官への上申は不要と判断します。`,
            severity: 'intel'
          });
          addAarEvent(
            'swallow',
            `${ew.name}が「外交ルート確認済み」と浸透警報を握りつぶし`,
            '不自然な建前でHQ浸透の警報を丸めて放置した',
            `実際は敵の浸透偵察隊（${Math.max(2, flankers.length)}隊）が${nfName}から${hqName}へ接近していた！`,
            ew.id
          );
          triggerIntelMoleSuspicion(ew, '外交ルート名目の警報握りつぶし');
        } else if (state.delegation.ew.mode !== 'manual' && ew._h.analysis <= 55 && ew._h.optimism >= 48) {
          state.metrics.swallowedReports++;
          addLog({
            channel: 'summary',
            officerId: ew.id,
            sender: `電子担当 ${ew.name}`,
            text: window.CIC.Personnel.getVividLine(ew, 'swallow_sos', { targetUnit: '北部監視哨' }),
            severity: 'intel'
          });
          addAarEvent(
            'swallow',
            `${ew.name}が敵浸透の警報を握りつぶし`,
            '「地形反響（クラッター）なので問題なし」と報告を丸めた',
            `実際は敵の浸透偵察隊（${Math.max(2, flankers.length)}隊）が${nfName}から${hqName}へ接近していた！`,
            ew.id
          );
          triggerBlunderSuspicion(ew, '浸透警報の握りつぶし');
        } else if (state.delegation.ew.mode !== 'manual' && ew._h.analysis <= 55 && ew._h.optimism < 48) {
          // 低分析×慎重派：見逃さない代わりにノイズごと敵大部隊と誤認して過大警報＆偽ゴースト発生！
          const nfSec = getSector('north_forest');
          const sbSec = getSector('south_bridge');
          upsertPerceivedEnemy('ew_overreact_nf', nfSec.x + 15, nfSec.y + 10, '敵機甲大隊?(過敏誤認)', 6, 46, 44, 'panic');
          upsertPerceivedEnemy('ew_overreact_sb', sbSec.x - 10, sbSec.y - 12, '敵迂回部隊?(過敏誤認)', 3, 44, 42, 'panic');
          addDebugLog('AI:EW', `過敏警報(偽陽性): ${ew.name}(分析:${ew._h.analysis}/楽観:${ew._h.optimism})が浸透反応を大部隊と誤認し偽ゴースト2件発生`);
          addLog({
            channel: 'summary',
            officerId: ew.id,
            sender: `【過敏警報】電子担当 ${ew.name}`,
            text: `大変です司令官！！ ${nfName}と南部方面から敵の重戦車大隊（推定9隊以上！）が${hqName}へ殺到中です！！ 今すぐ全前線から主力を引き抜いてください！！`,
            severity: 'urgent'
          });
          addAarEvent(
            'bluff',
            `${ew.name}が浸透反応を過敏に大騒ぎ`,
            '微弱な浸透反応とノイズを混同し「敵大部隊殺到」と過大警報＆偽ゴーストを発生',
            `実際の浸透部隊は少数（${Math.max(2, flankers.length)}隊）だったが、過剰反応で戦線が乱れる原因になった`,
            ew.id
          );
        } else {
          // 立体的な提案！ ただ報告するだけでなく「空き部隊の迎撃」または「予備隊投入」を決裁提案に繋げる！
          const freeUnit = state.units.find(u => u.alive && u.id !== 'u5' && u.targetSectorId !== 'north_forest' && u.hp > u.maxHp * 0.45) || state.units.find(u => u.alive);
          addLog({
            channel: 'summary',
            officerId: ew.id,
            sender: `電子担当 ${ew.name}`,
            text: `【高精度検知】${nfName}から${hqName}へ向かう敵浸透部隊の微弱反応を捕捉！ 迎撃案を具申します！`,
            severity: 'urgent'
          });
          addAarEvent('good_call', `${ew.name}が敵浸透部隊を捕捉＆迎撃提案`, '本部への浸透警報を捕捉し迎撃案を具申', '優秀な電子担当の配置（または直轄統制）により握りつぶしを防いだ', ew.id);

          if (freeUnit) {
            addDecision({
              title: `【立体提案】HQ浸透部隊の迎撃（${freeUnit.name}急行）`,
              domain: 'ops',
              senderOfficer: ew,
              advisorNote: `${ew.name}(電子担当): 「手が空いている${freeUnit.name}（${freeUnit.officer.name}）を${nfName}へ迎撃に向かわせましょうか？ 予備隊を切る手もあります！」`,
              severity: 'urgent',
              onApprove: () => {
                freeUnit.targetSectorId = 'north_forest';
                freeUnit.stance = 'advance';
                freeUnit.officer.trust = Math.min(100, freeUnit.officer.trust + 10);
                ew.trust = Math.min(100, ew.trust + 10);
                addLog({
                  channel: 'summary',
                  unitId: freeUnit.id,
                  officerId: freeUnit.officer.id,
                  sender: `【受領・士気UP】${freeUnit.name} ${freeUnit.officer.name}`,
                  text: getAcceptTensionLine(freeUnit.officer, `${nfName}の敵浸透部隊迎撃`),
                  severity: 'intel'
                });
              },
              onReject: () => {
                if (state.reserveCount > 0) {
                  executeReserve('hq');
                  addLog({ channel: 'summary', sender: 'CIC', text: `中隊移動を見送り、代わりに本部予備隊をHQ防衛へ展開しました。`, severity: 'normal' });
                }
              }
            });
          }
        }
      }

      if (ev.type === 'elite_dismiss_event') {
        // 実際にHP65%以下まで消耗している生存部隊がいる場合のみ後退具申を発生させる（HP満タンの清水が毎回4:55に言い出すバグを修正！）
        const hurtUnit = state.units
          .filter(u => u.alive && u.stance !== 'retreat' && u.targetSectorId !== 'hq' && u.hp < u.maxHp * 0.65)
          .sort((a, b) => (a.hp / a.maxHp) - (b.hp / b.maxHp))[0];
        const ops = hqMap.ops;
        if (!hurtUnit) {
          addLog({
            channel: 'summary',
            officerId: ops.id,
            sender: `作戦参謀 ${ops.name}`,
            text: `作戦終盤ですが、全中隊とも高い継戦能力を維持しています！ このまま押し切りましょう司令官！`,
            severity: 'intel'
          });
          return;
        }
        addDecision({
          title: `【損耗具申】${hurtUnit.name}の一時後退と再編要請`,
          domain: 'ops',
          senderOfficer: hurtUnit.officer,
          advisorNote: `${ops.name}(作戦参謀): 「${window.CIC.Personnel.getVividLine(ops, 'elite_dismiss', { targetUnit: hurtUnit.name })}」`,
          severity: 'warn',
          onApprove: () => {
            hurtUnit.stance = 'retreat';
            hurtUnit.targetSectorId = 'hq';
            hurtUnit.officer.trust = Math.min(100, hurtUnit.officer.trust + 10);
            if (ops._h.optimism >= 62 && ops._h.tactics >= 72) ops.trust = Math.max(0, ops.trust - 6);
            addLog({ channel: 'raw', unitId: hurtUnit.id, officerId: hurtUnit.officer.id, sender: `${hurtUnit.name} ${hurtUnit.officer.name}`, text: `感謝します司令官！ 速やかに再編し戦線に復帰します！`, severity: 'normal' });
          },
          onReject: () => {
            hurtUnit.officer.trust = Math.max(0, hurtUnit.officer.trust - 16);
            hurtUnit.hp = Math.max(10, hurtUnit.hp - 30);
            hurtUnit.rageSilenceUntil = Math.max(hurtUnit.rageSilenceUntil || 0, state.time + 75);
            addLog({ channel: 'raw', unitId: hurtUnit.id, officerId: hurtUnit.officer.id, sender: `${hurtUnit.name} ${hurtUnit.officer.name}`, text: `…了解。司令部がそう言うなら、ここで玉砕しますよ。`, severity: 'urgent' });
          }
        });
      }
    }

    // 理不尽被害（誤爆・握りつぶし）が2回以上蓄積したときの「大激怒・無断後退」判定
    function checkGrievanceRage(u, reasonText) {
      if (!u || !u.alive) return;
      if (u.grievanceCount >= 2 && (u.officer._h.autonomy >= 45 || u.officer.trust <= 55)) {
        u.grievanceCount = 0; // リセット
        u.stance = 'retreat';
        u.targetSectorId = 'hq';
        u.officer.trust = Math.max(0, u.officer.trust - 22);
        u.rageSilenceUntil = Math.max(u.rageSilenceUntil || 0, state.time + 75);
        u.stats.rogueActs++;
        state.metrics.rogueActions++;
        const fem = window.CIC.Personnel && window.CIC.Personnel.isFemaleOfficer ? window.CIC.Personnel.isFemaleOfficer(u.officer) : false;
        addLog({
          channel: 'summary',
          unitId: u.id,
          officerId: u.officer.id,
          sender: `【大激怒・無断後退】${u.name} ${u.officer.name}`,
          text: fem
            ? `いい加減にしてください本部！！ ${reasonText}なんてもう我慢の限界です！ 部下を守るため、許可なしでHQへ引き揚げます！！`
            : `いい加減にしろ本部！！ ${reasonText}なんてもう我慢の限界だ！ 部下を守るため、許可なしでHQへ引き揚げるぞ！！`,
          severity: 'urgent'
        });
        addAarEvent(
          'rogue',
          `${u.officer.name}が${reasonText}に大激怒し無断後退！`,
          `理不尽な扱いが重なり現場がブチ切れて戦線離脱`,
          `司令部への信頼が崩壊し、独断でHQへ後退した`,
          u.officer.id
        );
      }
    }

    // 提案・具申を受け入れた時の「テンションが上がった受領レスポンス」生成
    function getAcceptTensionLine(officer, missionText) {
      const h = officer._h;
      const fem = window.CIC.Personnel && window.CIC.Personnel.isFemaleOfficer ? window.CIC.Personnel.isFemaleOfficer(officer) : false;
      const isSupportMission = /補給|整備|偵察|電子|監視/.test(missionText || '');
      if (isSupportMission) {
        if (h.ambition >= 75) return fem ? `了解しました司令官！ ${missionText}、完璧にこなして最高の評価をいただきますよ！` : `了解だ司令官！ ${missionText}、完璧に回してMVP級の働きを見せてやるぜ！`;
        if (h.optimism >= 72) return fem ? `了解です！ ${missionText}、バッチリ手配しておきますね！` : `よっしゃあ！ ${missionText}ですね、バッチリ回しておきますよ！`;
        return `了解しました司令官！ ${missionText}、迅速に実施します！`;
      }
      if (h.ambition >= 75) return fem ? `了解しました司令官！ ${missionText}、派手に決めて大手柄にしてみせますよ！！` : `了解だ司令官！ ${missionText}、派手に暴れて大手柄にしてやるぜ！！`;
      if (h.optimism >= 72) return fem ? `了解です！ ${missionText}ですね、気合い満タンで行ってきます！` : `よっしゃあ！ ${missionText}ですね、気合い満タンで突っ込みますよ！`;
      if (h.courage >= 75 && h.analysis >= 70) return fem ? `了解。${missionText}、確実に仕留めます。任せてください。` : `了解。${missionText}、確実に仕留める。任せてくれ。`;
      if (h.courage <= 40) return `りょ、了解しました司令官！ 怖いですけど…期待に応えてみせます！`;
      return `了解しました司令官！ ${missionText}、全力で遂行します！`;
    }

    // ノード支配権＆HQからの補給線（BFS連結）を更新
    function updateSectorStatesAndSupply() {
      SECTORS.forEach((s) => {
        const st = state.sectorStates[s.id];
        if (s.id === 'hq') {
          st.owner = 'ally';
          return;
        }
        const allyNear = state.units.some(u => u.alive && dist(u.x, u.y, s.x, s.y) < s.radius + 32);
        const enemyNear = state.enemies.some(e => e.alive && dist(e.x, e.y, s.x, s.y) < s.radius + 32);
        if (allyNear && enemyNear) st.owner = 'contested';
        else if (enemyNear) st.owner = 'enemy';
        else if (allyNear) st.owner = 'ally';
      });

      // HQから 'ally' または 'contested' のノードだけで辿れるセクターを「補給線接続中」とする
      const suppliedSet = new Set(['hq']);
      const queue = ['hq'];
      while (queue.length > 0) {
        const cur = queue.shift();
        for (const r of ROUTES) {
          const next = r.from === cur ? r.to : (r.to === cur ? r.from : null);
          if (!next || suppliedSet.has(next)) continue;
          if (state.sectorStates[next].owner !== 'enemy') {
            suppliedSet.add(next);
            queue.push(next);
          }
        }
      }

      SECTORS.forEach((s) => {
        const prev = state.sectorStates[s.id].supplied;
        const now = suppliedSet.has(s.id);
        state.sectorStates[s.id].supplied = now;
        if (prev && !now && s.id !== 'ne_road' && s.id !== 'se_road') {
          const trapped = state.units.find(u => u.alive && u.currentSectorId === s.id);
          if (trapped) {
            const trapFem = window.CIC.Personnel && window.CIC.Personnel.isFemaleOfficer ? window.CIC.Personnel.isFemaleOfficer(trapped.officer) : false;
            const isTrapMole = !isPractice && (trapped.officer.moleLevel || 0) >= 1;
            const trapStyle = window.CIC.Personnel && window.CIC.Personnel.getSpeechStyle ? window.CIC.Personnel.getSpeechStyle(trapped.officer) : 'male_polite';
            const trapCutLine = isTrapMole
              ? `本部へ報告します。${s.name}への補給トラックが途絶しているようです。道が開くまで無理な交戦は控え、弾薬を温存しておきますね。`
              : (trapStyle === 'male_stern'
                ? `おい本部！！ ${s.name}への補給トラックが全然来てねーぞ！！ 敵に道を切られた、弾が尽きる前にどうにかしろ！！`
                : `本部！ ${s.name}への補給トラックが途絶しています！ 敵に道を切られました、弾が尽きる前に手配をお願いします！`);
            addLog({
              channel: 'summary',
              unitId: trapped.id,
              officerId: trapped.officer.id,
              sender: `【補給線切断】${trapped.name} ${trapped.officer.name}`,
              text: trapCutLine,
              severity: isTrapMole ? 'warn' : 'urgent'
            });

            // 参謀の性格によって「握りつぶし」か「奪還／補給車急行の立体提案」に分岐！
            const ew = hqMap.ew;
            const ops = hqMap.ops;
            const enemyBlocking = SECTORS.find(bs => bs.id !== 'ne_road' && bs.id !== 'se_road' && state.sectorStates[bs.id].owner === 'enemy');
            const supplyUnit = state.units.find(u => u.alive && u.isSupport === 'supply');

            if (ew._h.optimism >= 72 && ew._h.analysis <= 52 && state.delegation.ew.mode !== 'manual') {
              state.pendingDialogues.push({
                at: state.time + 2.2,
                off: ew,
                unitId: null,
                text: `まあまあ${trapped.name}、そのうち道も開きますって。司令官には「軽微な配送遅延」とだけ伝えておきますね〜。`,
                sev: 'warn'
              });
              if (isTrapMole) {
                // 内通者は前田の適当な握りつぶしにキレず、なあなあで受け流してサボりの口実にする！
                state.pendingDialogues.push({
                  at: state.time + 4.4,
                  off: trapped.officer,
                  unitId: trapped.id,
                  text: `了解しました${ew.name}。では道が開くまで、当隊は無理をせず弾薬温存で待機しておきますね。`,
                  sev: 'intel'
                });
              } else if (trapped.officer._h.analysis >= 62 || trapped.officer._h.courage >= 70) {
                // 信頼性の高い（冷静・高分析）無実部隊の報告を握りつぶすと、本部スタッフとギスギス喧嘩が起きる！
                state.pendingDialogues.push({
                  at: state.time + 4.4,
                  off: trapped.officer,
                  unitId: trapped.id,
                  text: trapStyle === 'male_stern'
                    ? `おい${ew.name}！！ 今「軽微」って言ったな！？ 本当に司令官に伝えたのか！？ 適当に握りつぶすな、司令官に直接繋げ！！`
                    : `ちょっと${ew.name}！ 今「軽微」と言いましたか！？ 本当に司令官へ伝えたんですか、適当に握りつぶさず直接繋いでください！`,
                  sev: 'urgent'
                });
                trapped.grievanceCount++;
                checkGrievanceRage(trapped, '補給線切断報告の握りつぶし');
              } else {
                trapped.grievanceCount++;
                checkGrievanceRage(trapped, '補給線切断報告の握りつぶし');
              }
              state.metrics.swallowedReports++;
              addAarEvent('swallow', `${ew.name}が補給線切断のクレームを握りつぶし`, '「軽微な配送遅延」と丸めて放置', `${trapped.name}が${s.name}で孤立し弾薬不足に陥っていた`, ew.id);
              triggerBlunderSuspicion(ew, '補給線切断報告の握りつぶし');
            } else if (supplyUnit && supplyUnit.targetSectorId !== s.id) {
              addDecision({
                title: `【補給線対策】${supplyUnit.name}を孤立した${s.name}へ急行`,
                domain: 'ops',
                senderOfficer: ops,
                advisorNote: `${ops.name}: 「${s.name}の補給線が切れました！ 📦${supplyUnit.name}を現地へ急行させて直接補給しましょう！」`,
                severity: 'urgent',
                onApprove: () => {
                  supplyUnit.targetSectorId = s.id;
                  supplyUnit.stance = 'defend';
                  addLog({ channel: 'summary', unitId: supplyUnit.id, officerId: supplyUnit.officer.id, sender: `【受領】${supplyUnit.name}`, text: getAcceptTensionLine(supplyUnit.officer, `${s.name}への緊急現地補給`), severity: 'intel' });
                }
              });
            } else if (enemyBlocking) {
              const relief = state.units.find(u => u.alive && u.id !== trapped.id && u.id !== 'u5' && u.targetSectorId !== enemyBlocking.id);
              if (relief) {
                addDecision({
                  title: `【補給パス奪還】${enemyBlocking.name}を奪還し補給線を再開通！`,
                  domain: 'ops',
                  senderOfficer: ops,
                  advisorNote: `${ops.name}: 「${enemyBlocking.name}が塞がれて${s.name}が孤立しています！ ${relief.name}で今すぐ拠点を取り返し、補給パスを通しましょう！」`,
                  severity: 'urgent',
                  onApprove: () => {
                    relief.targetSectorId = enemyBlocking.id;
                    relief.stance = 'advance';
                    relief.officer.trust = Math.min(100, relief.officer.trust + 10);
                    addLog({ channel: 'summary', unitId: relief.id, officerId: relief.officer.id, sender: `【受領・士気UP】${relief.name} ${relief.officer.name}`, text: getAcceptTensionLine(relief.officer, `${enemyBlocking.name}の奪還と補給線啓開`), severity: 'intel' });
                  }
                });
              }
            }
          }
        }
      });
    }

    // スナップショット記録（AARリプレイ用）
    function captureSnapshot() {
      state.snapshots.push({
        time: state.time,
        units: state.units.map(u => ({
          id: u.id, name: u.name, alive: u.alive,
          x: u.x, y: u.y, hpPct: Math.round((u.hp / u.maxHp) * 100),
          pX: u.pX, pY: u.pY, pHpPct: u.pHpPct
        })),
        enemies: state.enemies.filter(e => e.alive).map(e => ({
          x: e.x, y: e.y, type: e.type, label: e.label
        })),
        perceivedEnemies: state.perceivedEnemies.map(p => ({
          x: p.x, y: p.y, label: p.label, count: p.count, radius: p.radius, confidence: p.confidence
        }))
      });
    }

    // 1ステップ更新（dt秒）
    function update(dt) {
      if (state.paused || state.finished) return;
      const step = dt * state.speed;
      state.time += step;

      // クールダウン更新
      state.artilleryCooldown = Math.max(0, state.artilleryCooldown - step);
      state.reconCooldown = Math.max(0, state.reconCooldown - step);
      state.eccmCooldown = Math.max(0, state.eccmCooldown - step);
      state.radarAngle = (state.radarAngle + step * 1.15) % (Math.PI * 2);

      // エフェクト寿命
      state.effects.forEach(ef => { ef.ttl -= step; });
      state.effects = state.effects.filter(ef => ef.ttl > 0);

      // 司令官の実行キュー処理
      if (!state.activeCommand && state.commandQueue.length > 0) {
        state.activeCommand = state.commandQueue.shift();
      }
      if (state.activeCommand) {
        state.activeCommand.remaining -= step;
        if (state.activeCommand.remaining <= 0) {
          const fn = state.activeCommand.execFn;
          state.activeCommand = null;
          if (fn) fn();
        }
      }

      // 上層部からの電話対応（拘束）が終了したら復帰ログを出力！
      if (state.hqCallWasBusy && state.time >= state.hqCallBusyUntil) {
        state.hqCallWasBusy = false;
        const finishMsg = state.hqCallFinishMsg || `【電話終了・指揮復帰】上層部への報告・釈明がようやく終わりました！ 司令官、決裁と指揮を再開できます！`;
        state.hqCallFinishMsg = null;
        addLog({
          channel: 'summary',
          sender: '📞 上層部直通回線',
          text: finishMsg,
          severity: 'intel'
        });
      }

      // 決裁トレイの時間切れ（特に「具申」モードで放置・無視すると参謀＆現場が激怒・大失望＆独断暴走！）
      for (let i = state.decisions.length - 1; i >= 0; i--) {
        const d = state.decisions[i];
        if (state.time >= d.expiresAt) {
          state.decisions.splice(i, 1);
          if (d.isHqInquiry) {
            if (campaign) campaign.hqFavor = Math.max(20, (campaign.hqFavor !== undefined ? campaign.hqFavor : 75) - 8);
            addLog({
              channel: 'summary',
              sender: '📞 上層部直通回線',
              text: `【居留守激怒】上層部からの緊急照会「${d.title}」を時間切れで無視しました！ 上層部が激怒しています（上層部評価 -8%）！`,
              severity: 'urgent'
            });
            continue;
          }
          if (!d.isFake) {
            const del = d.domain ? state.delegation[d.domain] : null;
            const isReportIgnored = del && del.mode === 'report' && del.officer;
            if (d.senderOfficer) {
              d.senderOfficer.trust = Math.max(0, d.senderOfficer.trust - (isReportIgnored ? 16 : 14));
              addLog({
                channel: 'raw',
                officerId: d.senderOfficer.id,
                sender: `${d.senderOfficer.slotLabel} ${d.senderOfficer.name}`,
                text: `本部は寝てるのか！？ 応答なしにつき現場の判断で動く！`,
                severity: 'urgent'
              });
              state.metrics.rogueActions++;
            }
            if (isReportIgnored) {
              const staff = del.officer;
              const sh = staff._h || {};
              staff.trust = Math.max(0, staff.trust - 12);
              const isHighEgo = (sh.ambition || 50) >= 70 || (sh.autonomy || 50) >= 68;
              let ignoreText = `【具申放置】……司令官、先ほど上申した「${d.title}」が時間切れになってしまいました。放置されるくらいなら、せめて却下と伝えてほしかったです……。`;
              if (staff.isNepotismSon) {
                ignoreText = `【具申放置】ひどいっすよ司令官！ ボクがせっかく上げた「${d.title}」を無視するなんて！ もう勝手にやっちゃいますからね！！`;
              } else if (isHighEgo) {
                ignoreText = `【具申放置】司令官！ せっかく具申した「${d.title}」を時間切れまで放置するなら、最初から俺に委任するか統制にしてくださいよ！`;
              }
              addLog({
                channel: 'summary',
                officerId: staff.id,
                sender: `${staff.slotLabel} ${staff.name}`,
                text: ignoreText,
                severity: 'urgent'
              });
              addAarEvent(
                'rogue',
                `${staff.name}の具申「${d.title}」を時間切れ放置！`,
                '具申モードで上申された決裁を期限内に処理せず放置した',
                `提案を無視された${staff.name}の信頼が急落（-12）。${(staff.isNepotismSon || (sh.autonomy || 50) >= 68) ? '業を煮やして独断強行へ走った！' : '組織の士気に悪影響が出た。'}`,
                staff.id
              );
              // 高独断キャラまたはご子息は、具申を放置されると業を煮やして独断で強行承認する！
              if ((staff.isNepotismSon || (sh.autonomy || 50) >= 68) && d.onApprove) {
                state.metrics.rogueActions++;
                d.onApprove(true);
              }
            }
          }
        }
      }

      // ウェーブ＆スクリプトイベント発火
      while (state.nextWaveIdx < WAVES.length && state.time >= WAVES[state.nextWaveIdx].at) {
        spawnWave(WAVES[state.nextWaveIdx]);
        state.nextWaveIdx++;
      }
      while (state.nextScriptedEventIdx < SCRIPTED_EVENTS.length && state.time >= SCRIPTED_EVENTS[state.nextScriptedEventIdx].at) {
        triggerScriptedEvent(SCRIPTED_EVENTS[state.nextScriptedEventIdx]);
        state.nextScriptedEventIdx++;
      }

      // 本部⇄現場の生々しい掛け合い会話の発火・再生
      if (state.time >= state.nextBanterAt) {
        state.nextBanterAt = state.time + 32 + Math.random() * 14;
        scheduleBanter();
      }
      // 熟考・遅報型による遅延インサイト（「そういえばあの件なんですけど…」）
      if (state.time >= state.nextDelayedInsightAt) {
        state.nextDelayedInsightAt = state.time + 95 + Math.random() * 25;
        triggerDelayedInsight();
      }
      // 高独断キャラ（autonomy>=66）による「具申なしの小さい事後報告」イベント（現場・本部双方で発生！）
      if (!isPractice && state.time >= state.nextMiniRogueAt) {
        state.nextMiniRogueAt = state.time + 88 + Math.floor(Math.random() * 28);
        const rogueField = state.units.filter(u => u.alive && !u.isSupport && u.officer._h && u.officer._h.autonomy >= 66);
        const rogueHq = state.hqOfficers.filter(o => !o.isNepotismSon && o._h && o._h.autonomy >= 66);
        const poolR = [];
        rogueField.forEach(u => poolR.push({ kind: 'field', u: u, off: u.officer }));
        rogueHq.forEach(o => poolR.push({ kind: 'hq', u: null, off: o }));
        if (poolR.length > 0) {
          const picked = poolR[Math.floor(Math.random() * poolR.length)];
          const oh = picked.off._h;
          const femR = window.CIC.Personnel && window.CIC.Personnel.isFemaleOfficer ? window.CIC.Personnel.isFemaleOfficer(picked.off) : false;
          if (picked.kind === 'field') {
            const u = picked.u;
            u.ammo = Math.max(10, u.ammo - 7);
            const goodResult = oh.tactics >= 68;
            if (goodResult) state.scorePoints += 60;
            const actLine = goodResult
              ? (femR
                ? `司令官はお忙しいと思い、私の独断で敵側面へ先制の牽制射撃をかけて足止めしておきました！ 事後報告で失礼します！`
                : `司令官はお忙しいと思い、俺の独断で敵の側面へ牽制射撃をぶち込んで足止めしておいたぜ！ 事後報告で悪ぃな！`)
              : (femR
                ? `待っている暇がなかったので、私の独断で怪しい茂みへ威力偵察射撃を実施しました……敵はいませんでしたが事後報告です！`
                : `命令待ちしてられねえから、俺の独断で怪しい茂みへ先制射撃しておいたぞ！ ……まあ空振りだったが、事後報告だ！`);
            addLog({
              channel: 'raw',
              unitId: u.id,
              officerId: picked.off.id,
              sender: `【独断・事後報告】${u.name} ${picked.off.name}`,
              text: actLine,
              severity: goodResult ? 'intel' : 'warn'
            });
            addDebugLog('AI:ROGUE', `小独断(現場): ${picked.off.name}(独断:${oh.autonomy}/戦術:${oh.tactics})が具申なしで先制射撃 → ${goodResult ? '有効(+60pt)' : '空振り(弾薬消費)'}`);
          } else {
            const o = picked.off;
            const goodResult = (oh.tactics >= 72 || oh.analysis >= 66);
            if (goodResult) state.scorePoints += 50;
            const hqLine = femR
              ? `司令官、細かい決裁を上げるのも手間でしょうから、私の独断で予備の通信周波数と補給トラックの経路を最適化しておきました。事後報告です！`
              : `司令官、細かい決裁を上げるのも手間でしょうから、俺の独断で予備の通信周波数と補給トラックの経路を勝手に書き換えておきましたよ！ 事後報告です！`;
            addLog({
              channel: 'summary',
              officerId: o.id,
              sender: `【独断・事後報告】${o.slotLabel} ${o.name}`,
              text: hqLine,
              severity: 'intel'
            });
            const kanzakiR = state.hqOfficers.find(x => x.id !== o.id && x._h && x._h.analysis >= 78);
            if (kanzakiR) {
              state.pendingDialogues.push({
                at: state.time + 2.3,
                off: kanzakiR,
                unitId: null,
                text: `ちょっと${o.name}、事後報告で通信設定を変えないでください……照合ログがズレるんですから。`,
                sev: 'intel'
              });
            }
            addDebugLog('AI:ROGUE', `小独断(本部): ${o.name}(独断:${oh.autonomy})が具申なしで通信/補給経路を独断変更`);
          }
        }
      }
      // 電子・偵察担当（ew）の定期戦域レポート（性格・能力がプレイヤーから観測できるように！）
      if (state.time >= state.nextEwReportAt && hqMap.ew) {
        state.nextEwReportAt = state.time + 105 + Math.floor(Math.random() * 25);
        const ew = hqMap.ew;
        const eh = ew._h;
        const ewStyle = window.CIC.Personnel && window.CIC.Personnel.getSpeechStyle ? window.CIC.Personnel.getSpeechStyle(ew) : 'male_polite';
        const activeE = state.enemies.filter(e => e.alive).length;
        let ewText = '';
        if (eh.analysis >= 68) {
          ewText = activeE > 0
            ? `電子戦モニター報告：敵の周波数ホッピングと偽装信号の兆候を監視中（推定敵反応${activeE}件前後）。怪しい要請があれば即座に照合します。`
            : `電子戦モニター報告：現時点で顕著な偽装信号・妨害波は未検出。引き続き全帯域の異常を監視します。`;
        } else if (eh.autonomy >= 70) {
          ewText = ewStyle.startsWith('female')
            ? `敵の妨害波が煩わしいので、こちらの判断でECCMフィルター出力を上げて押し返しておきます。事後報告ですが問題ないはずです。`
            : `敵の妨害波が鬱陶しいんで、俺の判断でECCMフィルターの出力を上げて押し返しておきますよ。手続き待ってたら日が暮れるんでね！`;
        } else if (eh.optimism >= 68 && eh.analysis <= 52) {
          ewText = ewStyle === 'male_stern'
            ? `センサーに雑音が混じっているが、大気干渉か地形反響だろう。気にするほどではない。`
            : (ewStyle.startsWith('female')
              ? `レーダーに少しノイズが出てますけど、天候の影響ですかね〜。まあ大丈夫だと思いますよ！`
              : `レーダーにノイズ多いですけど、太陽フレアか地形反響っすかね〜。まあ大丈夫っしょ！`);
        } else if (eh.analysis <= 55 && (eh.optimism <= 46 || eh.courage <= 40)) {
          ewText = ewStyle.startsWith('female')
            ? `レーダー端部に不審な微弱反射がいくつも出ています……！ 敵の大規模な伏兵かもしれません、念のため警戒レベルを上げてください！`
            : `レーダーに不審な微弱反応が多数出ています！ 敵の大規模伏兵の可能性があります、各中隊へ厳重警戒を出した方が良いのでは！？`;
        } else {
          ewText = `電子戦・偵察網は正常稼働中。戦域のセンサー波形を継続監視しています。`;
        }
        addLog({
          channel: 'summary',
          officerId: ew.id,
          sender: `電子担当 ${ew.name}`,
          text: ewText,
          severity: (eh.analysis <= 55 && (eh.optimism <= 46 || eh.courage <= 40)) ? 'warn' : 'intel'
        });
      }
      // 本部5枠目「連絡・監査参謀（liaison）」の定期政局・監査レポート（統制でないとき稼働！）
      if (!isPractice && state.time >= state.nextLiaisonReportAt && hqMap.liaison && state.delegation.liaison && state.delegation.liaison.mode !== 'manual') {
        state.nextLiaisonReportAt = state.time + 100 + Math.floor(Math.random() * 25);
        const li = hqMap.liaison;
        const lh = li._h || {};
        if ((li.moleLevel || 0) >= 1) {
          addLog({
            channel: 'summary',
            officerId: li.id,
            sender: `連絡・監査参謀 ${li.name}`,
            text: `新政権の監査部へ、現在の各中隊の配置・残弾データを定例共有しておきました。手続き上の義務ですのでご報告まで。`,
            severity: 'intel'
          });
          // さりげない行動伏線：12秒後に敵1隊が手薄セクターへ進路変更！
          state.pendingDialogues.push({
            at: state.time + 12.0,
            off: null,
            text: null,
            onTrigger: () => {
              const aliveE = state.enemies.filter(e => e.alive && e.targetSectorId !== 'hq');
              const frontSecs = SECTORS.filter(s => s.id !== 'hq' && s.id !== 'city');
              if (aliveE.length > 0 && frontSecs.length > 0) {
                let weakSec = frontSecs[0];
                let minAllies = 999;
                frontSecs.forEach(s => {
                  const cnt = state.units.filter(u => u.alive && u.targetSectorId === s.id).length;
                  if (cnt < minAllies) { minAllies = cnt; weakSec = s; }
                });
                const shifted = aliveE[Math.floor(Math.random() * aliveE.length)];
                shifted.targetSectorId = weakSec.id;
                addDebugLog('AI:MOLE', `連絡・監査漏洩連動: ${li.name}の定例共有12秒後、敵${shifted.label}が手薄な${weakSec.name}(味方${minAllies}隊)へ進路変更！`);
              }
            }
          });
        } else if (lh.analysis >= 62 || lh.tactics >= 65) {
          if (campaign) campaign.hqFavor = Math.min(100, (campaign.hqFavor !== undefined ? campaign.hqFavor : 75) + 2);
          addLog({
            channel: 'summary',
            officerId: li.id,
            sender: `連絡・監査参謀 ${li.name}`,
            text: `上層部向けの戦況要約と予算執行レポートを先回りして提出しておきました。評価も良好です！（上層部評価 +2%）`,
            severity: 'intel'
          });
        } else {
          if (campaign) campaign.hqFavor = Math.min(100, (campaign.hqFavor !== undefined ? campaign.hqFavor : 75) + 1);
          addLog({
            channel: 'summary',
            officerId: li.id,
            sender: `連絡・監査参謀 ${li.name}`,
            text: `本部の幹部連中へ当旅団の奮戦ぶりをアピールしておきましたよ！ 引き続き支援を引き出しますね！（上層部評価 +1%）`,
            severity: 'intel'
          });
        }
      }
      for (let i = state.pendingDialogues.length - 1; i >= 0; i--) {
        const pd = state.pendingDialogues[i];
        if (state.time >= pd.at) {
          state.pendingDialogues.splice(i, 1);
          // 壊滅した部隊の指揮官は喋らない（心霊現象防止）
          if (pd.unitId) {
            const speakerU = state.units.find(u => u.id === pd.unitId);
            if (!speakerU || !speakerU.alive) continue;
          }
          if (pd.onTrigger) {
            pd.onTrigger();
            if (!pd.text) continue;
          }
          addLog({
            channel: pd.channel || 'raw',
            unitId: pd.unitId || null,
            officerId: pd.off ? pd.off.id : null,
            sender: pd.customSender || (pd.off ? `${pd.off.slotLabel} ${pd.off.name}` : 'CIC司令部'),
            text: pd.text,
            severity: pd.sev
          });
        }
      }

      // 生ログ垂れ流しエンジン（2.2〜4.2秒ごとにノイズ・センサー断片・現場チャッターが流入）
      if (state.time >= state.nextChatterAt) {
        state.nextChatterAt = state.time + 2.2 + Math.random() * 2.0;
        const aliveU = state.units.filter(u => u.alive);
        const r = Math.random();
        if (r < 0.35 && aliveU.length > 0) {
          const u = aliveU[Math.floor(Math.random() * aliveU.length)];
          const sec = getSector(u.targetSectorId);
          const nearE = state.enemies.filter(e => e.alive && dist(e.x, e.y, u.x, u.y) < 135);
          const lines = nearE.length > 0
            ? [
                `[交戦ch] ${sec.name}正面で銃撃戦継続中！ 煙幕展開！`,
                `[交戦ch] 敵車両のエンジン音を確認、距離400m！ 装填急げ！`,
                `[交戦ch] 迫撃砲の着弾あり！ 各分隊、遮蔽物を維持せよ！`,
                `[交戦ch] 敵歩兵が稜線へ回り込んでいる模様、側面警戒！`,
                `[交戦ch] 装甲板に被弾！ 貫通はなし、反撃を継続する！`,
                `[交戦ch] 敵の誘導弾発射煙を確認！ 回避機動をとれ！`,
                `[交戦ch] 弾薬箱を前線へ回せ！ 射撃レートを落とすな！`
              ]
            : [
                `[警戒ch] ${sec.name}周辺、視界不良。引き続き監視中。`,
                `[警戒ch] 遠方に土煙のような反応…風による砂塵か？`,
                `[警戒ch] 通信状態やや不安定、ノイズ混入あり。`,
                `[警戒ch] 弾薬・燃料チェック完了、待機姿勢を維持。`,
                `[警戒ch] 道路沿いに新しい履帯痕を発見。敵の先遣隊か？`,
                `[警戒ch] 光学サイトに異常なし。周辺セクターは静穏。`
              ];
          let picked = lines[Math.floor(Math.random() * lines.length)];
          if (picked === state.lastChatterText) picked = lines[(lines.indexOf(picked) + 1) % lines.length];
          state.lastChatterText = picked;
          addLog({
            channel: 'raw',
            unitId: u.id,
            officerId: u.officer.id,
            sender: `${u.name} ${u.officer.name}`,
            text: picked,
            severity: 'normal'
          });
        } else if (r < 0.72) {
          const s = SECTORS[1 + Math.floor(Math.random() * (SECTORS.length - 1))];
          const sensorLogs = [
            `[レーダー断片] ${s.name}セクター方位${Math.floor(Math.random() * 360)}°に瞬間輝点（クラッターの可能性あり）`,
            `[電子傍受] 暗号化された短波バースト通信を${s.name}方面で傍受（発信源特定中）`,
            `[音響センサー] ${s.name}周辺で重車両のキャタピラ音に似た低周波を瞬間検知`,
            `[衛星/ドローン断片] ${s.name}上空の雲間から熱源反応×${1 + Math.floor(Math.random() * 4)}を捕捉、直後にロスト`,
            `[電波探知] ${s.name}付近で敵火器管制レーダーの照射波を一瞬検出`,
            `[気象・地形] ${s.name}方面の電波反射率が低下中。センサー精度に注意`
          ];
          addLog({
            channel: 'raw',
            officerId: hqMap.ew.id,
            sender: `センサー網 / ${hqMap.ew.name}`,
            text: sensorLogs[Math.floor(Math.random() * sensorLogs.length)],
            severity: 'normal'
          });
        } else {
          const normalHqs = state.hqOfficers.filter(o => !o.isNepotismSon);
          const staff = (normalHqs.length > 0 ? normalHqs : state.hqOfficers)[Math.floor(Math.random() * (normalHqs.length > 0 ? normalHqs.length : state.hqOfficers.length))];
          const hqLines = [
            `[CIC内線] 通信帯域が混雑しています。定常案件は委任をご検討ください。`,
            `[CIC内線] 市街地からの避難遅延報告あり。敵の侵入だけは避けたいところです。`,
            `[CIC内線] 上層部から状況照会の電文。取り急ぎ「順調」と返しておきますか？`,
            `[CIC内線] 周波数の混信が増加中。偽無線（なりすまし）に警戒を。`,
            `[CIC内線] 補給トラックの到着予定時刻を更新しました。HQでの回復効率は良好です。`,
            `[CIC内線] 隣接旅団からの連絡途絶。当正面への敵増援に警戒が必要です。`
          ];
          let picked = hqLines[Math.floor(Math.random() * hqLines.length)];
          if (picked === state.lastChatterText) picked = hqLines[(hqLines.indexOf(picked) + 1) % hqLines.length];
          state.lastChatterText = picked;
          addLog({
            channel: 'raw',
            officerId: staff.id,
            sender: `${staff.slotLabel} ${staff.name}`,
            text: picked,
            severity: 'normal'
          });
        }
      }

      // 作戦指揮が「一任（delegate）」のとき、作戦参謀が推定情報をもとに能動的に複数部隊を動かす！
      if (state.delegation.ops.mode === 'delegate' && state.time >= state.nextOpsAutoAt) {
        state.nextOpsAutoAt = state.time + 11 + Math.random() * 5;
        const ops = hqMap.ops;
        const movable = state.units.filter(u => u.alive && u.classId !== 'artillery'); // 自走砲はHQに温存
        const combatMovable = movable.filter(u => !u.isSupport); // 敵迎撃に突っ込ませるのは戦闘中隊のみ！
        const retreatThreshold = ops._h.optimism >= 70 ? 35 : 48;
        const assignedIds = new Set();
        let acted = false;

        // 0) 支援車両（📦補給車・📡レーダー車）の専用支援AI！
        const supplyUnits = movable.filter(u => u.isSupport === 'supply');
        supplyUnits.forEach((su) => {
          if ((state.time - su.lastAutoOrderAt) < 25 || su.pHpPct <= retreatThreshold) return;
          // 損耗した味方または補給線切断中の味方がいるセクターへ追従支援
          const needHelp = combatMovable
            .filter(a => a.targetSectorId !== 'hq' && (a.pHpPct < 80 || a.pAmmoPct < 70 || (state.sectorStates[a.currentSectorId] && !state.sectorStates[a.currentSectorId].supplied)))
            .sort((a, b) => a.pHpPct - b.pHpPct)[0];
          if (needHelp && su.targetSectorId !== needHelp.targetSectorId) {
            su.targetSectorId = needHelp.targetSectorId;
            su.stance = 'defend';
            su.lastAutoOrderAt = state.time;
            assignedIds.add(su.id);
            acted = true;
            const secName = getSector(needHelp.targetSectorId).name;
            addDebugLog('AI:OPS', `支援AI: 📦${su.name}を損耗した${needHelp.name}の支援へ(${secName})`);
            addLog({
              channel: 'summary',
              unitId: su.id,
              officerId: ops.id,
              sender: `作戦参謀 ${ops.name}【支援指揮】`,
              text: `${needHelp.name}の現地補給のため、📦${su.name}を${secName}へ随伴させました。`,
              severity: 'normal'
            });
          }
        });

        const radarUnits = movable.filter(u => u.isSupport === 'radar');
        radarUnits.forEach((ru) => {
          if ((state.time - ru.lastAutoOrderAt) < 35 || ru.pHpPct <= retreatThreshold) return;
          const hubId = (mapDef && mapDef.hubId) || 'city';
          if (ru.targetSectorId !== hubId) {
            ru.targetSectorId = hubId;
            ru.stance = 'defend';
            ru.lastAutoOrderAt = state.time;
            assignedIds.add(ru.id);
            acted = true;
            addDebugLog('AI:OPS', `支援AI: 📡${ru.name}を${getSector(hubId).name}へ配置（広域索敵）`);
          }
        });

        // 自走砲AI：戦術眼のある作戦参謀(>=65)なら、HQで射程外待機中の自走砲を安全な後方高地／ハブへ前進展開させる！
        if (ops._h.tactics >= 65 && state.time >= 25) {
          const artyUnits = state.units.filter(u => u.alive && u.classId === 'artillery' && !u.pendingOrder && u.targetSectorId === 'hq' && u.pHpPct >= 75 && u.pAmmoPct >= 65 && (state.time - (u.lastAutoOrderAt || -999)) >= 35);
          const artyPosId = stage.mapId === 'aria' ? 'city' : 'ridge';
          const artyPosSec = getSector(artyPosId);
          artyUnits.forEach((au) => {
            if (state.time < (au.artyFiringUntil || 0)) return; // すでにHQから射撃できているなら動かさない
            au.lastAutoOrderAt = state.time;
            assignedIds.add(au.id);
            acted = true;
            addDebugLog('AI:OPS', `自走砲AI: 💥${au.name}を射程確保のため${artyPosSec.name}へ前進配置`);
            addLog({
              channel: 'summary',
              unitId: au.id,
              officerId: ops.id,
              sender: `作戦参謀 ${ops.name}【火力展開】`,
              text: `💥${au.name}の射程を活かすため、${artyPosSec.name}へ前進展開を指示しました。`,
              severity: 'intel'
            });
            applyUnitMoveOrder(au, artyPosId, 'defend', false);
          });
        }

        // 敵支配ノードに隣接する「前線ノード」判定ヘルパー（後退交代チェック・迎撃選出の双方で参照）
        const isFrontlineNode = (secId) => ROUTES.some(r => {
          const nb = r.from === secId ? r.to : (r.to === secId ? r.from : null);
          if (!nb) return false;
          const nbSt = state.sectorStates[nb];
          return nbSt && nbSt.owner === 'enemy';
        });

        // 1) 著しく損耗または弾薬枯渇寸前の部隊をHQへ後退補給（高戦術参謀なら前線ガラ空き防止の交代要員も同時手配！）
        const hurt = movable.find(u => !u.pendingOrder && state.time >= (u.opsIgnoreRetreatUntil || 0) && (u.pHpPct <= retreatThreshold || u.pAmmoPct <= 18) && u.targetSectorId !== 'hq');
        if (hurt) {
          const hurtSecId = hurt.targetSectorId;
          const hurtSec = getSector(hurtSecId);
          const peersAtSec = combatMovable.filter(x => x.id !== hurt.id && x.targetSectorId === hurtSecId).length;
          const isSole = peersAtSec === 0 && isFrontlineNode(hurtSecId);
          // 交代に出せる元気な部隊を探す（HQ待機中、または他セクターに2隊以上いる余裕部隊）
          const reliefCand = isSole ? combatMovable.find(x =>
            x.id !== hurt.id && !assignedIds.has(x.id) && !x.pendingOrder && x.pHpPct >= 65 && x.pAmmoPct >= 45 &&
            (x.targetSectorId === 'hq' || combatMovable.filter(y => y.targetSectorId === x.targetSectorId).length >= 2)
          ) : null;

          // 前線ガラ空き＆交代なし＆強硬楽観参謀なら、ギリギリまで耐えさせる判断をすることも！
          if (isSole && !reliefCand && ops._h.optimism >= 68 && hurt.pHpPct > 22 && hurt.pAmmoPct > 8) {
            addDebugLog('AI:OPS', `${ops.name}判断: ${hurt.name}は消耗しているが${hurtSec.name}がガラ空き＆交代要員なし → 死守続行`);
          } else {
            hurt.lastAutoOrderAt = state.time;
            assignedIds.add(hurt.id);
            acted = true;
            const reasonTxt = hurt.pAmmoPct <= 18 ? `弾薬枯渇（報告弾${hurt.pAmmoPct}%）` : `損耗（報告HP${hurt.pHpPct}%）`;
            if (isSole && reliefCand && ops._h.tactics >= 65) {
              reliefCand.lastAutoOrderAt = state.time;
              assignedIds.add(reliefCand.id);
              addDebugLog('AI:OPS', `${ops.name}判断: ${hurt.name}の${reasonTxt} → ${reliefCand.name}を${hurtSec.name}へ交代派遣しつつHQ後退`);
              addLog({
                channel: 'summary',
                unitId: hurt.id,
                officerId: ops.id,
                sender: `作戦参謀 ${ops.name}【自動指揮】`,
                text: `${hurt.name}の${reasonTxt}を確認。${hurtSec.name}がガラ空きになるのを防ぐため、${reliefCand.name}を交代派遣しつつHQへ後退させます！`,
                severity: 'intel'
              });
              applyUnitMoveOrder(reliefCand, hurtSecId, 'defend', false);
              applyUnitMoveOrder(hurt, 'hq', 'retreat', false);
            } else {
              addDebugLog('AI:OPS', `${ops.name}判断: ${hurt.name}の${reasonTxt} → HQへ後退補給命令${isSole ? '（前線空き注意）' : ''}`);
              addLog({
                channel: 'summary',
                unitId: hurt.id,
                officerId: ops.id,
                sender: `作戦参謀 ${ops.name}【自動指揮】`,
                text: `${hurt.name}の${reasonTxt}を確認。HQへ後退・補給を指示しました。`,
                severity: 'normal'
              });
              applyUnitMoveOrder(hurt, 'hq', 'retreat', false);
            }
          }
        }

        // 2) HQで回復済みの部隊を前線復帰（実際にHQへ到着済みの部隊のみ対象！ ただし人の心がない楽観・エリート参謀は休んだ直後でも追い出す→現場がブー垂れる！）
        const isHeartless = ops._h.optimism >= 70 || (ops._h.tactics >= 82 && ops._h.autonomy >= 65);
        const minRestHp = isHeartless ? 65 : 85;
        const recovered = movable.find(u => !assignedIds.has(u.id) && !u.pendingOrder && u.currentSectorId === 'hq' && u.arrivedHqAt >= 0 && u.targetSectorId === 'hq' && u.pHpPct >= minRestHp && u.pAmmoPct >= 65 && (state.time - u.lastAutoOrderAt) >= 25);
        if (recovered) {
          const hubCity = getSector('city');
          recovered.lastAutoOrderAt = state.time;
          assignedIds.add(recovered.id);
          acted = true;
          const restSec = Math.max(0, state.time - recovered.arrivedHqAt);
          addDebugLog('AI:OPS', `${ops.name}判断: ${recovered.name}を再出撃(報告HP${recovered.pHpPct}%/滞在${Math.round(restSec)}s) → ${hubCity.name}へ`);
          const opsFem = window.CIC.Personnel && window.CIC.Personnel.isFemaleOfficer ? window.CIC.Personnel.isFemaleOfficer(ops) : false;
          addLog({
            channel: 'summary',
            unitId: recovered.id,
            officerId: ops.id,
            sender: `作戦参謀 ${ops.name}【自動指揮】`,
            text: opsFem
              ? `${recovered.name}、休養は十分ですね。${hubCity.name}の防衛へ直ちに再投入します！`
              : `${recovered.name}、休養は十分だろう。${hubCity.name}の防衛へ直ちに再投入する！`,
            severity: 'normal'
          });
          applyUnitMoveOrder(recovered, 'city', 'defend', false);
          // HQ到着直後（20秒未満）またはHP80%未満で追い出されたら現場がブー垂れる！（連発防止クールダウン45秒＋口調対応）
          if ((restSec < 22 || recovered.hp < recovered.maxHp * 0.8) && state.time - (state.lastRestGripeAt || -999) >= 45) {
            state.lastRestGripeAt = state.time;
            recovered.officer.trust = Math.max(0, recovered.officer.trust - 7);
            const recStyle = window.CIC.Personnel && window.CIC.Personnel.getSpeechStyle ? window.CIC.Personnel.getSpeechStyle(recovered.officer) : 'male_polite';
            let gripeText = `参謀、今HQに着いて一息ついたばかりなんですけど……！ もう少し休ませてくださいよ！`;
            if (recStyle === 'female_polite' || recStyle === 'female_firm') {
              gripeText = `ちょっと待ってください参謀！ 今HQに着いてコーヒーを一口飲んだばかりですよ！？ 人の心はないんですか！？`;
            } else if (recStyle === 'male_casual') {
              gripeText = `ちょっと待ってくださいよ参謀！ 今HQに着いてコーヒー一口飲んだばかりっすよ！？ 人の心はないんすか！？`;
            } else if (recStyle === 'male_stern') {
              gripeText = `おいおい参謀！ 今HQに着いてコーヒー一口飲んだばかりだぞ！？ 人の心はないのか！？`;
            }
            addLog({
              channel: 'raw',
              unitId: recovered.id,
              officerId: recovered.officer.id,
              sender: `${recovered.name} ${recovered.officer.name}`,
              text: gripeText,
              severity: 'warn'
            });
          }
        }

        // 3) 推定敵コンタクトを「セクター単位」で合算し、異なる脅威セクターへ空き部隊を振り分ける！
        if (state.perceivedEnemies.length > 0 && movable.length > 0) {
          const sectorThreats = {};
          state.perceivedEnemies.forEach((c) => {
            let bestSec = SECTORS[1];
            let minD = Infinity;
            SECTORS.forEach(s => {
              if (s.id === 'ne_road' || s.id === 'se_road') return;
              const d = dist(s.x, s.y, c.x, c.y);
              if (d < minD) { minD = d; bestSec = s; }
            });
            if (!sectorThreats[bestSec.id]) {
              sectorThreats[bestSec.id] = { sector: bestSec, totalCount: 0, topLabel: c.label, maxConf: c.confidence };
            }
            // NORMALモードでは、低分析(<=52)の作戦参謀はパニック誤報や低信頼ゴーストを真に受けて過大評価し、主力を空振りさせやすい！
            const ghostWeight = (isNormalDiff && !isPractice && ops._h.analysis <= 52 && (c.source === 'panic' || c.confidence < 60)) ? 1.85 : 1.0;
            sectorThreats[bestSec.id].totalCount += Math.round(c.count * ghostWeight);
            if (c.confidence > sectorThreats[bestSec.id].maxConf) sectorThreats[bestSec.id].maxConf = c.confidence;
          });

          const rankedSectors = Object.values(sectorThreats).sort((a, b) => b.totalCount - a.totalCount);

          for (const st of rankedSectors.slice(0, 3)) {
            const bestSec = st.sector;
            const alreadyAtSec = combatMovable.filter(u => u.targetSectorId === bestSec.id).length;
            if (alreadyAtSec >= 2) {
              addDebugLog('AI:OPS', `脅威セクター@${bestSec.name}(推定計${st.totalCount}隊) → 既に戦闘${alreadyAtSec}部隊展開中のため見送り`);
              continue;
            }

            // 敵迎撃は戦闘中隊のみから選出（補給車・レーダー車は突っ込ませない＋前線最後の1隊は温存！）
            const rawCandidates = combatMovable
              .filter(u => !assignedIds.has(u.id) && u.targetSectorId !== bestSec.id && u.pHpPct > retreatThreshold && (state.time - u.lastAutoOrderAt) >= 25);

            // 前線最後の1部隊でない「動かしてよい余剰部隊」を優先（HQ防衛の超緊急時のみ前線からも許可）
            const safeCandidates = rawCandidates.filter(u => {
              const sameCount = combatMovable.filter(x => x.targetSectorId === u.targetSectorId).length;
              if (sameCount <= 1 && isFrontlineNode(u.targetSectorId)) return false;
              return true;
            });

            const poolToPick = safeCandidates.length > 0 ? safeCandidates : (bestSec.id === 'hq' ? rawCandidates : []);
            const candidates = poolToPick
              .sort((a, b) => dist(a.pX, a.pY, bestSec.x, bestSec.y) - dist(b.pX, b.pY, bestSec.x, bestSec.y));

            if (candidates.length === 0 && rawCandidates.length > 0) {
              addDebugLog('AI:OPS', `脅威セクター@${bestSec.name}(推定計${st.totalCount}隊) → 候補部隊がすべて前線最後の1隊のため引き抜きを躊躇・見送り`);
            }

            if (candidates.length > 0) {
              const responder = candidates.find(u => !u.pendingOrder) || candidates[0];
              if (!responder.pendingOrder) {
                assignedIds.add(responder.id);
                const fromSec = getSector(responder.targetSectorId).name;
                const nextStance = ops._h.tactics >= 75 ? 'advance' : 'defend';
                responder.lastAutoOrderAt = state.time;
                acted = true;
                addDebugLog('AI:OPS', `脅威セクター@${bestSec.name}(推定計${st.totalCount}隊) → ${responder.name}を${fromSec}から急行指示`);
                addLog({
                  channel: 'summary',
                  unitId: responder.id,
                  officerId: ops.id,
                  sender: `作戦参謀 ${ops.name}【自動指揮】`,
                  text: `${bestSec.name}方面の敵反応（推定計${st.totalCount}隊）に対し、${responder.name}を${fromSec}から急行させました。`,
                  severity: 'normal'
                });
                applyUnitMoveOrder(responder, bestSec.id, nextStance, false);
              }
            }
          }
        }

        if (!acted) {
          addDebugLog('AI:OPS', `${ops.name}巡回チェック: 推定敵=${state.perceivedEnemies.length}件。配置変更の必要なしと判断。`);
        }
      }

      // 定期デバッグサマリー記録（30秒ごと）
      if (state.time >= state.nextDebugSummaryAt) {
        state.nextDebugSummaryAt = state.time + 30;
        const stJa = { advantage: '優勢', even: '拮抗', disadvantage: '劣勢', calm: '静穏' };
        const uSum = state.units.map(u => `${u.id}(${u.alive ? Math.round((u.hp / u.maxHp) * 100) + '%->報' + u.pHpPct + '%[' + (stJa[u.pStatus] || '静穏') + ']@' + u.targetSectorId : 'DEAD'})`).join(' ');
        const aliveE = state.enemies.filter(e => e.alive).length;
        addDebugLog('STATE', `真敵:${aliveE} / 推定敵:${state.perceivedEnemies.length} / HQ:${Math.round(state.hqHp)}% / 決裁待:${state.decisions.length} / ${uSum}`);
      }

      // 戦況に応じた動的決裁要請＆ファインプレイ具申を定期発生
      if (state.time >= state.nextDynamicDecisionAt) {
        state.nextDynamicDecisionAt = state.time + 22 + Math.random() * 12;
        if (state.decisions.length < 4) {
          const aliveUnits = state.units.filter(u => u.alive);
          const aliveEnemies = state.enemies.filter(e => e.alive);
          const lowHpUnit = aliveUnits.find(u => u.hp < u.maxHp * 0.65 && u.stance !== 'retreat');
          const lowAmmoUnit = aliveUnits.find(u => u.ammo < 55);
          const fightingUnit = aliveUnits.find(u => aliveEnemies.some(e => dist(e.x, e.y, u.x, u.y) < 135));
          const roll = Math.random();

          // 38%の確率で「ファインプレイ具申（本人の実行能力で成功率が決まる！）」を発生！
          if (roll < 0.38 && aliveEnemies.length > 0 && aliveUnits.length > 0) {
            // 提案者の隠しステータス＋士気・信頼＋★昇進特権(+15%)に応じた成功率判定ヘルパー
            const rollFinePlay = (officer, kind) => {
              const h = officer._h;
              const morale = window.CIC.Campaign && window.CIC.Campaign.getMoraleInfo ? window.CIC.Campaign.getMoraleInfo(officer) : { fpBonus: 0, label: '良好' };
              const promoBonus = officer.promoted ? 0.15 : 0;
              let statScore = 60;
              if (kind === 'combat') statScore = h.tactics * 0.65 + h.courage * 0.35;
              else if (kind === 'arty') statScore = h.tactics * 0.50 + h.analysis * 0.50;
              else if (kind === 'intel') statScore = h.analysis * 0.75 + h.courage * 0.25;
              else if (kind === 'supply') statScore = h.analysis * 0.45 + h.courage * 0.55;
              // 能力30→約42%、能力60→約72%、能力85→約95%（士気・昇進でさらに変動）
              const rate = isPractice ? 1.0 : Math.max(0.22, Math.min(0.98, 0.14 + (statScore / 100) * 0.96 + (morale.fpBonus / 100) + promoBonus));
              const ok = Math.random() < rate;
              addDebugLog('AI:FINEPLAY', `${officer.name}(戦術:${h.tactics}/分析:${h.analysis}/胆力:${h.courage}/士気:${morale.label}${officer.promoted ? '/★昇進' : ''}) 具申実行[${kind}] 成功率:${Math.round(rate * 100)}% → ${ok ? '大成功' : '失敗'}`);
              return ok;
            };

            const uRadar = aliveUnits.find(u => u.isSupport === 'radar');
            const uSupply = aliveUnits.find(u => u.isSupport === 'supply');
            const fpPool = [0, 1, 2, 3, 4];
            if (uRadar) fpPool.push(5);
            if (uSupply) fpPool.push(6);
            const fpType = fpPool[Math.floor(Math.random() * fpPool.length)];
            const targetE = aliveEnemies[Math.floor(Math.random() * aliveEnemies.length)];

            if (fpType === 0 && state.artilleryAmmo > 0) {
              // ① 偵察中隊：敵補給縦隊の捕捉＆ピンポイント砲撃具申（安全マージン付き！）
              const uRecon = aliveUnits.find(u => u.id === 'u4') || aliveUnits[0];
              addDecision({
                title: `【好機・精密砲撃】${uRecon.name}が敵密集縦隊を捕捉！`,
                domain: 'fire',
                senderOfficer: uRecon.officer,
                advisorNote: `${uRecon.officer.name}: 「敵の補給・進撃縦隊を補足しました。味方安全圏外です、今撃てば大戦果になります！」`,
                intelNote: `${hqMap.intel.name}(情報分析): 「提案内容は絶好の好機です。${uRecon.officer.name}の測距精度を信じるなら承認を。」`,
                severity: 'normal',
                onApprove: (byStaff) => {
                  if (rollFinePlay(uRecon.officer, 'arty')) {
                    executeArtillery(targetE.x, targetE.y, byStaff, true);
                    state.scorePoints += 250;
                    uRecon.officer.trust = Math.min(100, uRecon.officer.trust + 10);
                    addLog({ channel: 'summary', unitId: uRecon.id, officerId: uRecon.officer.id, sender: `【ファインプレイ】${uRecon.name}`, text: `精密砲撃が敵縦隊へ直撃！ 見事な連携です司令官！（戦果+250）`, severity: 'intel' });
                    addAarEvent('good_call', `${uRecon.officer.name}の精密砲撃具申が直撃`, '好機具申を承認し安全マージン砲撃を実施', '高い測距・分析力により味方誤射ゼロで敵縦隊に大打撃を与えた', uRecon.officer.id);
                  } else {
                    if (state.artilleryAmmo > 0) state.artilleryAmmo--;
                    addLog({ channel: 'summary', unitId: uRecon.id, officerId: uRecon.officer.id, sender: `【具申失敗】${uRecon.name}`, text: `くそっ、敵の移動速度を読み違えて砲撃が空振りしました…！ 弾薬を無駄にしてすみません司令官！`, severity: 'warn' });
                    addAarEvent('bluff', `${uRecon.officer.name}の精密砲撃具申が空振り`, '好機具申を承認したが着弾地点がズレた', '提案は良かったが本人の測距・分析力不足で砲弾を1発浪費した', uRecon.officer.id);
                  }
                },
                onReject: () => {
                  uRecon.officer.trust = Math.max(0, uRecon.officer.trust - 6);
                }
              });
            } else if (fpType === 1) {
              // ② 歩兵/機械化歩兵：進路先読み・待ち伏せ奇襲具申
              const uAmbush = aliveUnits.find(u => u.id === 'u3' || u.id === 'u2') || aliveUnits[0];
              addDecision({
                title: `【好機・奇襲】${uAmbush.name}の待ち伏せトラップ展開具申`,
                domain: 'ops',
                senderOfficer: uAmbush.officer,
                advisorNote: `${uAmbush.officer.name}: 「敵の進路を読み切りました！ 遮蔽物を使って待ち伏せ奇襲を仕掛けてよろしいですか？」`,
                severity: 'normal',
                onApprove: () => {
                  if (rollFinePlay(uAmbush.officer, 'combat')) {
                    aliveEnemies.slice(0, 2).forEach(e => {
                      e.hp -= 85;
                      if (e.hp <= 0) { e.alive = false; state.enemyKills++; state.reportedKills++; state.scorePoints += e.score; }
                    });
                    state.scorePoints += 220;
                    uAmbush.officer.trust = Math.min(100, uAmbush.officer.trust + 10);
                    addLog({ channel: 'summary', unitId: uAmbush.id, officerId: uAmbush.officer.id, sender: `【ファインプレイ】${uAmbush.name}`, text: `待ち伏せ奇襲が大成功！ 敵先鋒を混乱させました！（戦果+220）`, severity: 'intel' });
                    addAarEvent('good_call', `${uAmbush.officer.name}の待ち伏せ奇襲が成功`, '現場の奇襲具申を承認', '高い戦術眼により敵進撃部隊へ先制大ダメージを与えた', uAmbush.officer.id);
                  } else {
                    uAmbush.hp = Math.max(20, uAmbush.hp - 25);
                    addLog({ channel: 'summary', unitId: uAmbush.id, officerId: uAmbush.officer.id, sender: `【具申失敗】${uAmbush.name}`, text: `まずい！ 待ち伏せ位置を敵に見破られて逆に反撃を受けました！ 立て直します！`, severity: 'warn' });
                    addAarEvent('bluff', `${uAmbush.officer.name}の待ち伏せ奇襲が失敗`, '現場の奇襲具申を承認したが返り討ちに遭った', '提案は良かったが本人の戦術眼・胆力不足で敵に先を読まれた', uAmbush.officer.id);
                  }
                },
                onReject: () => {
                  uAmbush.officer.trust = Math.max(0, uAmbush.officer.trust - 6);
                }
              });
            } else if (fpType === 2) {
              // ③ 自走砲中隊：対砲兵レーダー反撃具申
              const uArty = aliveUnits.find(u => u.id === 'u5') || aliveUnits[0];
              addDecision({
                title: `【好機・対砲兵戦】${uArty.name}が敵迫撃砲陣地を逆探知！`,
                domain: 'fire',
                senderOfficer: uArty.officer,
                advisorNote: `${uArty.officer.name}: 「敵の支援砲兵の位置を逆探知した！ 今すぐ対砲兵射撃で黙らせていいか！？」`,
                severity: 'normal',
                onApprove: () => {
                  const artyFem = window.CIC.Personnel && window.CIC.Personnel.isFemaleOfficer ? window.CIC.Personnel.isFemaleOfficer(uArty.officer) : false;
                  if (rollFinePlay(uArty.officer, 'arty')) {
                    state.scorePoints += 240;
                    state.units.forEach(u => { if (u.alive) u.hp = Math.min(u.maxHp, u.hp + 20); });
                    uArty.officer.trust = Math.min(100, uArty.officer.trust + 12);
                    addLog({
                      channel: 'summary', unitId: uArty.id, officerId: uArty.officer.id, sender: `【ファインプレイ】${uArty.name}`,
                      text: artyFem
                        ? `敵砲兵陣地を沈黙させました！ これで前線の負担が軽くなりますね！（戦果+240）`
                        : `敵砲兵陣地を沈黙させたぜ！ これで前線の負担が軽くなる！（戦果+240）`,
                      severity: 'intel'
                    });
                    addAarEvent('good_call', `${uArty.officer.name}の対砲兵反撃が成功`, '逆探知による対砲兵射撃を承認', '敵の支援火力を無力化し前線全体の損耗を抑えた', uArty.officer.id);
                  } else {
                    uArty.ammo = Math.max(10, uArty.ammo - 18);
                    addLog({
                      channel: 'summary', unitId: uArty.id, officerId: uArty.officer.id, sender: `【具申失敗】${uArty.name}`,
                      text: artyFem
                        ? `くっ、撃ち込みましたが敵砲兵はすでに陣地転換した後でした……計算が甘かったです！`
                        : `チッ、撃ち込んだが敵砲兵はすでに陣地転換した後だった！ 計算が甘かったか…！`,
                      severity: 'warn'
                    });
                    addAarEvent('bluff', `${uArty.officer.name}の対砲兵反撃が空振り`, '対砲兵射撃を承認したが敵に逃げられた', '逆探知の解析精度が足りず弾薬を消耗するに終わった', uArty.officer.id);
                  }
                },
                onReject: () => {
                  uArty.officer.trust = Math.max(0, uArty.officer.trust - 10);
                }
              });
            } else if (fpType === 3) {
              // ④ 防空・機動隊：側面浸透部隊のインターセプト具申
              const uMob = aliveUnits.find(u => u.id === 'u6') || aliveUnits[0];
              addDecision({
                title: `【好機・迎撃】${uMob.name}による敵側面部隊の捕捉・迎撃具申`,
                domain: 'ops',
                senderOfficer: uMob.officer,
                advisorNote: `${uMob.officer.name}: 「敵の機動部隊の隙間を突いて側面から叩けます！ 迎撃の許可を！」`,
                severity: 'normal',
                onApprove: () => {
                  if (rollFinePlay(uMob.officer, 'combat')) {
                    targetE.hp -= 120;
                    if (targetE.hp <= 0) { targetE.alive = false; state.enemyKills++; state.reportedKills++; state.scorePoints += targetE.score; }
                    state.scorePoints += 200;
                    uMob.officer.trust = Math.min(100, uMob.officer.trust + 10);
                    addLog({ channel: 'summary', unitId: uMob.id, officerId: uMob.officer.id, sender: `【ファインプレイ】${uMob.name}`, text: `側面迎撃に成功！ 敵の包囲機動を阻止しました！（戦果+200）`, severity: 'intel' });
                    addAarEvent('good_call', `${uMob.officer.name}の側面迎撃が成功`, '機動迎撃の具申を承認', '敵の進撃ルートを寸断するファインプレイ', uMob.officer.id);
                  } else {
                    uMob.hp = Math.max(20, uMob.hp - 22);
                    addLog({ channel: 'summary', unitId: uMob.id, officerId: uMob.officer.id, sender: `【具申失敗】${uMob.name}`, text: `タイミングを逃し敵側面を取り切れませんでした…軽く被弾しつつ離脱します！`, severity: 'warn' });
                    addAarEvent('bluff', `${uMob.officer.name}の側面迎撃が失敗`, '機動迎撃の具申を承認したが捕捉に失敗', '本人の戦術眼不足により敵の包囲機動を取り逃した', uMob.officer.id);
                  }
                },
                onReject: () => {
                  uMob.officer.trust = Math.max(0, uMob.officer.trust - 6);
                }
              });
            } else if (fpType === 4) {
              // ⑤ 情報分析官：敵暗号の逆利用・欺瞞カウンター具申
              const intel = hqMap.intel;
              addDecision({
                title: `【好機・電子戦】${intel.name}の敵通信ハッキング＆偽命令送信具申`,
                domain: 'intel',
                senderOfficer: intel,
                advisorNote: `${intel.name}: 「敵の戦術通信プロトコルを解読しました。偽の停止命令を流し込んで敵を混乱させますか？」`,
                severity: 'normal',
                onApprove: () => {
                  if (rollFinePlay(intel, 'intel')) {
                    aliveEnemies.forEach(e => { e.hp -= 35; });
                    state.scorePoints += 200;
                    intel.trust = Math.min(100, intel.trust + 12);
                    addLog({ channel: 'summary', officerId: intel.id, sender: `【ファインプレイ】情報分析 ${intel.name}`, text: `逆欺瞞通信に成功！ 敵部隊に混乱と同士討ちを誘発しました！（戦果+200）`, severity: 'intel' });
                    addAarEvent('good_call', `${intel.name}の逆欺瞞通信が成功`, '敵暗号解読カウンターを承認', '高い分析力による情報戦の勝利で敵戦力を削いだ', intel.id);
                  } else {
                    addLog({ channel: 'summary', officerId: intel.id, sender: `【具申失敗】情報分析 ${intel.name}`, text: `……失敗です。偽命令の暗号チェックサムが弾かれ、敵に周波数を切り替えられました。`, severity: 'warn' });
                    addAarEvent('bluff', `${intel.name}の逆欺瞞通信が失敗`, '電子戦カウンターを承認したが敵に見破られた', '分析力不足により暗号偽装が通用しなかった', intel.id);
                  }
                },
                onReject: () => {
                  intel.trust = Math.max(0, intel.trust - 6);
                }
              });
            } else if (fpType === 5 && uRadar) {
              // ⑥ 📡レーダー・電子戦車隊：広域アクティブスキャン照射具申
              addDecision({
                title: `【好機・広域スキャン】📡${uRadar.name}の全戦域アクティブ照射具申`,
                domain: 'ew',
                senderOfficer: uRadar.officer,
                advisorNote: `${uRadar.officer.name}: 「出力を一時最大まで引き上げ、マップ全域の敵位置と兵種を丸裸にできます！ 照射許可を！」`,
                severity: 'normal',
                onApprove: () => {
                  if (rollFinePlay(uRadar.officer, 'intel')) {
                    state.enemies.forEach(e => {
                      if (e.alive) upsertPerceivedEnemy(`scan_${e.id}`, e.x, e.y, `${e.label}(広域確定)`, 1, 98, 14, 'recon');
                    });
                    state.units.forEach(ally => {
                      if (ally.alive) { ally.pX = ally.x; ally.pY = ally.y; ally.lastReportTime = state.time; }
                    });
                    state.scorePoints += 200;
                    uRadar.officer.trust = Math.min(100, uRadar.officer.trust + 12);
                    if (window.CIC.Audio) window.CIC.Audio.sonarPing();
                    addLog({ channel: 'summary', unitId: uRadar.id, officerId: uRadar.officer.id, sender: `【ファインプレイ】📡${uRadar.name}`, text: `広域アクティブスキャン完了！ 全セクターの敵配置・兵種を完全に可視化しました！（戦果+200）`, severity: 'intel' });
                    addAarEvent('good_call', `${uRadar.officer.name}の広域スキャンが大成功`, 'レーダー車の高出力照射具申を承認', '全戦域の霧を晴らし作戦盤の視認性を完全回復した', uRadar.officer.id);
                  } else {
                    addLog({ channel: 'summary', unitId: uRadar.id, officerId: uRadar.officer.id, sender: `【具申失敗】📡${uRadar.name}`, text: `あっ…出力を上げすぎてノイズで画面が真っ白になりました！ 調整し直します、すみません！`, severity: 'warn' });
                    addAarEvent('bluff', `${uRadar.officer.name}の広域スキャンが不発`, '高出力照射を承認したがノイズ過多で失敗', '電子戦・分析力不足によりスキャン調整を誤った', uRadar.officer.id);
                  }
                },
                onReject: () => {
                  uRadar.officer.trust = Math.max(0, uRadar.officer.trust - 6);
                }
              });
            } else if (fpType === 6 && uSupply) {
              // ⑦ 📦兵站・補給車隊：前線一斉フルリペア＆弾薬補給具申
              addDecision({
                title: `【好機・緊急整備】📦${uSupply.name}の前線一斉フルリペア具申`,
                domain: 'fire',
                senderOfficer: uSupply.officer,
                advisorNote: `${uSupply.officer.name}: 「予備パーツと予備弾薬を一気に展開し、周辺中隊の耐久と弾薬を急速回復させます！ 許可を！」`,
                severity: 'normal',
                onApprove: () => {
                  if (rollFinePlay(uSupply.officer, 'supply')) {
                    let healedCount = 0;
                    state.units.forEach(ally => {
                      if (ally.alive && dist(uSupply.x, uSupply.y, ally.x, ally.y) <= 180) {
                        ally.hp = Math.min(ally.maxHp, ally.hp + 70);
                        ally.ammo = Math.min(100, ally.ammo + 60);
                        healedCount++;
                      }
                    });
                    state.scorePoints += 180;
                    uSupply.officer.trust = Math.min(100, uSupply.officer.trust + 12);
                    addLog({ channel: 'summary', unitId: uSupply.id, officerId: uSupply.officer.id, sender: `【ファインプレイ】📦${uSupply.name}`, text: `緊急一斉整備完了！ 周辺${healedCount}中隊の耐久・弾薬を大幅に立て直しました！（戦果+180）`, severity: 'intel' });
                    addAarEvent('good_call', `${uSupply.officer.name}の緊急一斉整備が大成功`, '補給車の急速整備具申を承認', '前線の継戦能力を一気に回復させる見事な兵站指揮だった', uSupply.officer.id);
                  } else {
                    addLog({ channel: 'summary', unitId: uSupply.id, officerId: uSupply.officer.id, sender: `【具申失敗】📦${uSupply.name}`, text: `うわっ、弾薬箱の仕分けを間違えて整備作業が滞ってしまいました！ 時間をください！`, severity: 'warn' });
                    addAarEvent('bluff', `${uSupply.officer.name}の緊急整備が遅延失敗`, '急速整備を承認したが段取りミスで失敗', '兵站管理の段取り不足により回復が間に合わなかった', uSupply.officer.id);
                  }
                },
                onReject: () => {
                  uSupply.officer.trust = Math.max(0, uSupply.officer.trust - 6);
                }
              });
            }
          } else if ((lowHpUnit || lowAmmoUnit) && Math.random() < 0.65) {
            const reqU = lowHpUnit || lowAmmoUnit;
            const isAmmoMain = !lowHpUnit || reqU.ammo < 35;
            const reqSecId = reqU.targetSectorId;
            const reqSec = getSector(reqSecId);
            const ops = hqMap.ops;
            const peersAtSec = aliveUnits.filter(x => x.id !== reqU.id && !x.isSupport && x.targetSectorId === reqSecId).length;
            const isSoleDefender = peersAtSec === 0 && reqSecId !== 'hq' && reqSecId !== 'ne_road' && reqSecId !== 'se_road';
            const reliefU = isSoleDefender ? aliveUnits.find(x =>
              x.id !== reqU.id && !x.isSupport && x.classId !== 'artillery' && x.hp > x.maxHp * 0.62 && x.ammo >= 45 &&
              (x.targetSectorId === 'hq' || aliveUnits.filter(y => !y.isSupport && y.targetSectorId === x.targetSectorId).length >= 2)
            ) : null;

            if (isSoleDefender && reliefU && ops._h.tactics >= 62) {
              // パターンA：前線ガラ空きを防ぐ「交代ローテーション」立体具申！
              addDecision({
                title: `【交代ローテ具申】${reqU.name}の補給後退 ＆ ${reliefU.name}を交代派遣`,
                domain: 'ops',
                senderOfficer: reqU.officer,
                advisorNote: `${ops.name}(作戦参謀): 「このまま${reqU.name}を下げると${reqSec.name}がガラ空きになります！ 代わりに${reliefU.name}（${reliefU.officer.name}）を交代で向かわせ、入れ替わりでHQ補給させましょう！」`,
                severity: 'warn',
                onApprove: () => {
                  applyUnitMoveOrder(reliefU, reqSecId, 'defend', false);
                  applyUnitMoveOrder(reqU, 'hq', 'retreat', false);
                  reqU.officer.trust = Math.min(100, reqU.officer.trust + 10);
                  reliefU.officer.trust = Math.min(100, reliefU.officer.trust + 6);
                  addLog({
                    channel: 'summary',
                    unitId: reqU.id,
                    officerId: reqU.officer.id,
                    sender: `${reqU.name} ${reqU.officer.name}`,
                    text: `了解しました！ ${reliefU.name}と交代でHQへ戻り、急いで補給・再編してきます！`,
                    severity: 'intel'
                  });
                },
                onReject: () => {
                  reqU.officer.trust = Math.max(0, reqU.officer.trust - 10);
                  const reqStyle = window.CIC.Personnel && window.CIC.Personnel.getSpeechStyle ? window.CIC.Personnel.getSpeechStyle(reqU.officer) : 'male_polite';
                  const isSternReq = reqStyle === 'male_stern';
                  const rejLine = (reqU.classId === 'artillery')
                    ? (isSternReq
                      ? `ちっ、補給後退も交代もなしかよ！ 分かった、残弾をやりくりしてここから砲撃支援を続けてやるぜ！`
                      : `了解…交代なしですか。残弾を節約しつつ、この陣地から砲撃支援を継続します！`)
                    : (reqU.isSupport
                      ? (isSternReq
                        ? `ちっ、交代なしかよ！ まあいい、壊れない範囲で後方支援を続けるぜ！`
                        : `了解…交代なしですか。安全を確保しつつ支援任務を継続します！`)
                      : (isSternReq
                        ? `ちっ、交代なしかよ！ 分かった、弾と装甲が持つ限りここで踏みとどまってやるぜ！`
                        : `了解…交代なしですか。弾と装甲が持つ限り、ここで歯を食いしばって耐えます！`));
                  addLog({
                    channel: 'raw',
                    unitId: reqU.id,
                    officerId: reqU.officer.id,
                    sender: `${reqU.name} ${reqU.officer.name}`,
                    text: rejLine,
                    severity: 'warn'
                  });
                }
              });
            } else if (isAmmoMain && lowAmmoUnit) {
              // パターンB：緊急弾薬補給（補給線切断中なら強行空輸・ガラ空きなら現地継戦を強調！）
              const isCut = state.sectorStates[lowAmmoUnit.currentSectorId] && !state.sectorStates[lowAmmoUnit.currentSectorId].supplied;
              const noteText = hqMap.fire.isNepotismSon
                ? `${hqMap.fire.name}(火力・兵站): 「なんか${lowAmmoUnit.name}が弾切れらしいっすよ司令官〜。補給とか面倒っすけど送っときます？」`
                : (isSoleDefender
                  ? `${hqMap.fire.name}(火力・兵站): 「${reqSec.name}は今${lowAmmoUnit.name}しかおらず、下げると前線がガラ空きになります！ 現地へ緊急弾薬補給を通して耐えさせましょう！」`
                  : `${hqMap.fire.name}(火力・兵站): 「前線の弾薬消費が激しいです。${isCut ? '補給線切断中のため強行空輸になります。' : ''}緊急補給を承認されますか？」`);
              addDecision({
                title: isCut ? `【強行空輸】孤立中の${lowAmmoUnit.name}へ緊急弾薬投下` : `【緊急補給】${lowAmmoUnit.name}への弾薬補給手配`,
                domain: 'fire',
                senderOfficer: lowAmmoUnit.officer,
                advisorNote: noteText,
                severity: isSoleDefender ? 'warn' : 'normal',
                onApprove: () => {
                  lowAmmoUnit.ammo = Math.min(100, lowAmmoUnit.ammo + 55);
                  lowAmmoUnit.pAmmoPct = Math.round(lowAmmoUnit.ammo);
                  lowAmmoUnit.officer.trust = Math.min(100, lowAmmoUnit.officer.trust + 8);
                  addLog({ channel: 'summary', unitId: lowAmmoUnit.id, sender: '兵站管制', text: `${lowAmmoUnit.name}へ緊急弾薬補給を実施（弾薬+55%）。前線維持を継続します！`, severity: 'intel' });
                },
                onReject: () => {
                  lowAmmoUnit.officer.trust = Math.max(0, lowAmmoUnit.officer.trust - 10);
                }
              });
            } else if (lowHpUnit) {
              // パターンC：後退具申（前線ガラ空きかつ交代なしの場合はそのジレンマを参謀がハッキリ警告！）
              const soleWarn = isSoleDefender
                ? (ops._h.optimism >= 68
                  ? `今${lowHpUnit.name}を下げたら${reqSec.name}がガラ空きになります！ 交代要員もいません、ここは気合いでまだ耐えさせるべきです！`
                  : `${reqSec.name}がガラ空きになるリスクがありますが、交代要員がいません。このままでは${lowHpUnit.name}が壊滅します、後退させるかご決断を！`)
                : window.CIC.Personnel.getVividLine(ops, 'elite_dismiss', { targetUnit: lowHpUnit.name });
              addDecision({
                title: isSoleDefender ? `【後退具申・交代なし】${lowHpUnit.name}（${reqSec.name}空き注意！）` : `【後退具申】${lowHpUnit.name}の一時後退・再編許可`,
                domain: 'ops',
                senderOfficer: lowHpUnit.officer,
                advisorNote: `${ops.name}(作戦参謀): 「${soleWarn}」`,
                severity: 'warn',
                onApprove: () => {
                  applyUnitMoveOrder(lowHpUnit, 'hq', 'retreat', false);
                  lowHpUnit.officer.trust = Math.min(100, lowHpUnit.officer.trust + 8);
                },
                onReject: () => {
                  lowHpUnit.officer.trust = Math.max(0, lowHpUnit.officer.trust - 10);
                  if (isSoleDefender) {
                    addLog({
                      channel: 'raw',
                      unitId: lowHpUnit.id,
                      officerId: lowHpUnit.officer.id,
                      sender: `${lowHpUnit.name} ${lowHpUnit.officer.name}`,
                      text: `くそっ、ここを抜けられたら終わりなのは分かってます……交代が来るまで持ち堪えてみせます！`,
                      severity: 'warn'
                    });
                  }
                }
              });
            }
          } else if (fightingUnit && state.artilleryAmmo > 0) {
            const nearE = aliveEnemies.find(e => dist(e.x, e.y, fightingUnit.x, fightingUnit.y) < 135);
            if (nearE) {
              const sec = getSector(fightingUnit.targetSectorId);
              addDecision({
                title: `【正規火力要請】${sec.name}の敵部隊へ精密砲撃支援`,
                domain: 'fire',
                senderOfficer: fightingUnit.officer,
                advisorNote: hqMap.fire.isNepotismSon
                  ? `${hqMap.fire.name}(火力・兵站): 「へへっ、${fightingUnit.name}から砲撃要請っすよ司令官！ 安全距離とかよく分かんないっすけど、ドカンと撃っちゃいましょうよ♪」`
                  : `${hqMap.fire.name}(火力・兵站): 「${fightingUnit.name}から安全距離を確保した正規の砲撃要請です！ 承認すれば確実に戦果になります！」`,
                intelNote: `${hqMap.intel.name}(情報分析): 「暗号・座標ともに正規通信と確認済み。誤射リスクはありません。」`,
                severity: 'warn',
                onApprove: (byStaff) => {
                  executeArtillery(nearE.x, nearE.y, byStaff, true);
                  fightingUnit.officer.trust = Math.min(100, fightingUnit.officer.trust + 8);
                },
                onReject: () => {
                  fightingUnit.officer.trust = Math.max(0, fightingUnit.officer.trust - 5);
                },
                onVerify: () => {
                  executeRecon(nearE.x, nearE.y);
                }
              });
            }
          }
        }
      }

      // 定期センサー掃引（断片的）：電子担当の性格により「楽観×低分析＝見逃し」「慎重×低分析＝過敏ゴースト」の差が出る！
      if (state.time >= state.nextRadarSweep) {
        state.nextRadarSweep = state.time + 16;
        // 古いセンサー反応をフェードアウト
        state.perceivedEnemies = state.perceivedEnemies.filter(p => (state.time - p.updatedAt) < 55);
        const ewh = (hqMap.ew && hqMap.ew._h) ? hqMap.ew._h : { analysis: 60, optimism: 50, courage: 50 };
        const isEwLax = !isPractice && ewh.analysis <= 55 && ewh.optimism >= 68;
        const isEwParanoid = !isPractice && ewh.analysis <= 55 && (ewh.optimism <= 46 || ewh.courage <= 40);
        const baseDetectRate = isEwLax ? 0.28 : (isEwParanoid ? 0.46 : 0.42);
        state.enemies.forEach((e) => {
          if (!e.alive) return;
          // 森林・市街地では探知しにくい
          let nearMod = 0.85;
          SECTORS.forEach(s => {
            if (dist(e.x, e.y, s.x, s.y) < s.radius + 30) nearMod = s.sensorMod;
          });
          if (Math.random() < baseDetectRate * nearMod) {
            const err = (1.3 - nearMod) * 34;
            upsertPerceivedEnemy(
              `rad_${Math.floor(e.x / 90)}_${Math.floor(e.y / 90)}`,
              e.x + (Math.random() - 0.5) * err,
              e.y + (Math.random() - 0.5) * err,
              nearMod > 0.8 ? `${e.label}?(センサー)` : '熱源反応(断片)',
              1 + Math.floor(Math.random() * 2),
              Math.round(45 + nearMod * 30),
              26 + (1 - nearMod) * 28,
              'sensor'
            );
          }
        });
        // 低分析×慎重派の電子担当は、地形反響や鳥の群れを「敵伏兵反応」と過敏誤認してゴーストを立てる（偽陽性）！
        if (isEwParanoid && Math.random() < 0.35) {
          const ghostPool = SECTORS.filter(s => s.id !== 'hq' && s.id !== 'ne_road' && s.id !== 'se_road');
          const gSec = ghostPool[Math.floor(Math.random() * ghostPool.length)];
          if (gSec) {
            const gCnt = 2 + Math.floor(Math.random() * 2);
            upsertPerceivedEnemy(
              `ew_ghost_${gSec.id}`,
              gSec.x + (Math.random() - 0.5) * 44,
              gSec.y + (Math.random() - 0.5) * 44,
              '不審な熱源反応?(過敏誤認)',
              gCnt,
              46,
              40,
              'panic'
            );
            addDebugLog('AI:EW', `過敏レーダー誤認(偽陽性): ${hqMap.ew.name}(分析:${ewh.analysis}/楽観:${ewh.optimism})が${gSec.name}に偽ゴースト(推定${gCnt}隊)をプロット`);
          }
        }
      }

      // ノード支配権＆補給線の定期更新（1秒ごと）
      if (state.time >= state.nextSupplyCheckAt) {
        state.nextSupplyCheckAt = state.time + 1.0;
        updateSectorStatesAndSupply();
      }

      // Truth World: 味方ユニット移動（エッジ経路・林道速度補正）・補給線効果・交戦・定期報告・独断行動
      state.units.forEach((u) => {
        if (!u.alive) return;
        // 反射神経が低い隊員の「遅延発進」キューを消化（準備中はデバフだが、熟考型は準備完了後に若干バフ！）
        if (u.pendingOrder && state.time >= u.pendingOrder.executeAt) {
          u.targetSectorId = u.pendingOrder.targetSectorId;
          if (u.pendingOrder.stance) u.stance = u.pendingOrder.stance;
          if (u.pendingOrder.isSmartDelay) {
            u.preparedBonusUntil = state.time + 22; // 熟考準備完了後の若干バフ（攻撃+10%・被弾-8%）
          }
          u.pendingOrder = null;
        }
        const nextSecId = findNextSectorStep(u.currentSectorId, u.targetSectorId);
        const nextSec = getSector(nextSecId);
        const slot = (nextSecId === u.targetSectorId) ? (UNIT_SLOTS[u.id] || { dx: 0, dy: 0 }) : { dx: 0, dy: 0 };
        const destX = nextSec.x + slot.dx;
        const destY = nextSec.y + slot.dy;
        const d = dist(u.x, u.y, destX, destY);

        if (d > 6) {
          const edge = getEdgeBetween(u.currentSectorId, nextSecId);
          // Tier 2以上の新型装備は悪路（森林）減速を大幅軽減（0.55 → 0.78）！
          const forestPen = u.tier >= 2 ? 0.78 : 0.55;
          const roadMod = (edge && edge.road === 'forest' && u.heavy) ? forestPen : 1.0;
          const quickMod = (state.time < (u.quickBoostUntil || 0)) ? 1.15 : 1.0;
          const spd = u.speed * roadMod * quickMod * (u.hp < u.maxHp * 0.35 ? 0.65 : 1.0);
          u.x += ((destX - u.x) / d) * spd * step;
          u.y += ((destY - u.y) / d) * spd * step;
        } else {
          if (u.currentSectorId !== nextSecId) {
            u.currentSectorId = nextSecId;
            if (nextSecId === 'hq') u.arrivedHqAt = state.time;
          }
        }

        // 新兵科：📦兵站・補給車（同セクター周辺の全味方へ、補給線切断中でも現地HP修理＆弾薬補給＋性格連動レポート！）
        if (u.isSupport === 'supply') {
          let assistedAlly = null;
          state.units.forEach((ally) => {
            if (!ally.alive || ally.id === u.id) return;
            if (dist(u.x, u.y, ally.x, ally.y) <= 95) {
              if (ally.hp < ally.maxHp * 0.75 || ally.ammo < 82) assistedAlly = ally;
              // 補給車の現地支援：弾薬は延命レベル(+1.6〜2.4/s)、HP応急修理は最大HPの75%まで(+1.35〜2.05/s)
              ally.ammo = Math.min(100, ally.ammo + (1.2 + u.tier * 0.4) * step);
              const hpCap = ally.maxHp * 0.75;
              if (ally.hp < hpCap) {
                ally.hp = Math.min(hpCap, ally.hp + (1.0 + u.tier * 0.35) * step);
              }
            }
          });
          if (assistedAlly && state.time >= u.nextSupportReportAt && state.time >= (u.rageSilenceUntil || 0)) {
            u.nextSupportReportAt = state.time + 38 + Math.random() * 14;
            const h = u.officer._h;
            const supFem = window.CIC.Personnel && window.CIC.Personnel.isFemaleOfficer ? window.CIC.Personnel.isFemaleOfficer(u.officer) : false;
            const me = supFem ? '私' : '俺';
            const isCut = state.sectorStates[u.currentSectorId] && !state.sectorStates[u.currentSectorId].supplied;
            const tag = isCut ? '【孤立前線・強行補給】' : '【現地補給報告】';
            let line = `${assistedAlly.name}への現地弾薬補給・応急修理を完了しました。継戦可能です！`;
            if (h.courage <= 38) line = `ひぃっ、砲弾が飛び交う中で${assistedAlly.name}の補給作業とか勘弁してくださいぃ！！ とりあえず弾は渡しました！`;
            else if (h.optimism >= 72) line = `${assistedAlly.name}に弾薬と整備を届けてやりましたよ！ ${me}の補給がなければ今ごろ全滅してましたね！`;
            else if (h.ambition >= 75) line = `${isCut ? '補給線切断下の' : ''}${assistedAlly.name}へ決死の現地補給を完遂！ 兵站のMVPは間違いなく${me}ですね司令官！`;

            addLog({
              channel: 'summary',
              unitId: u.id,
              officerId: u.officer.id,
              sender: `${tag}📦${u.name} ${u.officer.name}`,
              text: line,
              severity: isCut ? 'intel' : 'normal'
            });
            // 補給を受けた現場指揮官から短いお礼掛け合い！
            const assistedFem = window.CIC.Personnel && window.CIC.Personnel.isFemaleOfficer ? window.CIC.Personnel.isFemaleOfficer(assistedAlly.officer) : false;
            state.pendingDialogues.push({
              at: state.time + 1.8,
              off: assistedAlly.officer,
              unitId: assistedAlly.id,
              text: assistedAlly.officer._h.courage >= 75
                ? (assistedFem ? `助かりました${u.officer.name}！ これでまだ戦えます！` : `助かったぜ${u.officer.name}！ これでまだ戦える！`)
                : `ありがとうございます${u.officer.name}！ 弾薬補給、本当に助かりました！`,
              sev: 'normal'
            });
          }
        }

        // 新兵科：📡レーダー・電子戦車（周辺の味方ゴースト解消＆敵を高精度探知＋性格連動レポート＆裏取り補助！）
        if (u.isSupport === 'radar') {
          let bluffedAlly = null;
          state.units.forEach((ally) => {
            if (!ally.alive) return;
            if (dist(u.x, u.y, ally.x, ally.y) <= u.range) {
              const realHpPct = Math.round((ally.hp / ally.maxHp) * 100);
              if (ally.id !== u.id && (ally.pHpPct - realHpPct) >= 18) bluffedAlly = { unit: ally, realHpPct: realHpPct };
              ally.pX = ally.x;
              ally.pY = ally.y;
              ally.lastReportTime = state.time;
            }
          });
          const spottedEnemies = [];
          const rh = u.officer._h;
          const isRadarLax = !isPractice && rh.analysis <= 55 && rh.optimism >= 68;
          const isRadarParanoid = !isPractice && rh.analysis <= 55 && (rh.optimism <= 46 || rh.courage <= 40);
          const radarSpotRate = isRadarLax ? 0.12 : 0.25;
          state.enemies.forEach((e) => {
            if (!e.alive) return;
            if (dist(u.x, u.y, e.x, e.y) <= u.range) {
              spottedEnemies.push(e);
              if (Math.random() < radarSpotRate * step) {
                upsertPerceivedEnemy(`radar_u_${e.id}`, e.x, e.y, `${e.label}(レーダー)`, 1, isRadarLax ? 76 : 92, 16, 'recon');
              }
            }
          });
          if (state.time >= u.nextSupportReportAt && state.time >= (u.rageSilenceUntil || 0) && (bluffedAlly || spottedEnemies.length > 0 || isRadarParanoid)) {
            u.nextSupportReportAt = state.time + 36 + Math.random() * 14;
            const h = u.officer._h;
            const style = window.CIC.Personnel && window.CIC.Personnel.getSpeechStyle ? window.CIC.Personnel.getSpeechStyle(u.officer) : 'male_polite';
            if (bluffedAlly && h.analysis >= 55) {
              addLog({
                channel: 'summary',
                unitId: u.id,
                officerId: u.officer.id,
                sender: `【レーダー裏取り】📡${u.name} ${u.officer.name}`,
                text: `${bluffedAlly.unit.name}は「損害軽微（HP${bluffedAlly.unit.pHpPct}%）」と報告していますが、当車の光学・熱源センサーでは車体損傷を確認（推定HP${bluffedAlly.realHpPct}%前後）。ご注意ください司令官！`,
                severity: 'intel'
              });
            } else if (isRadarParanoid && (spottedEnemies.length === 0 || Math.random() < 0.35)) {
              // 低分析×慎重派のレーダー車：地形反響や鳥を敵伏兵と過敏誤認してゴーストプロット！
              const nearSecs = SECTORS.filter(s => s.id !== 'hq' && dist(u.x, u.y, s.x, s.y) <= u.range + 60);
              const gSec = nearSecs.length > 0 ? nearSecs[Math.floor(Math.random() * nearSecs.length)] : SECTORS[2];
              upsertPerceivedEnemy(`radar_ghost_${u.id}`, gSec.x + (Math.random() - 0.5) * 36, gSec.y + (Math.random() - 0.5) * 36, '微弱反射波?(過敏誤認)', 2, 45, 38, 'panic');
              addDebugLog('AI:RADAR', `過敏誤認(偽陽性): 📡${u.name}(${u.officer.name}・分析:${h.analysis}/楽観:${h.optimism})が${gSec.name}に偽ゴーストをプロット`);
              addLog({
                channel: 'summary',
                unitId: u.id,
                officerId: u.officer.id,
                sender: `【過敏探知】📡${u.name} ${u.officer.name}`,
                text: `${gSec.name}方面に不審な微弱反射波を検知しました！ 敵の伏兵かもしれません、念のため座標を送りますので厳重警戒を！`,
                severity: 'warn'
              });
            } else if (spottedEnemies.length > 0) {
              const sample = spottedEnemies[0];
              let line = `レーダー捕捉完了。周辺に${sample.label}含む敵${spottedEnemies.length}隊を確認、高精度座標を作戦盤へ送信しました。`;
              if (h.courage <= 38) {
                line = style.startsWith('female')
                  ? `ひゃっ、レーダー画面が敵の輝点で真っ赤です！！ ${sample.label}が大量に迫ってます、誰か助けてください！！`
                  : `うわっ、レーダー画面が敵の輝点で真っ赤です！！ ${sample.label}が大量に迫ってます、誰か助けて！！`;
              } else if (h.optimism >= 75 && h.analysis <= 55) {
                if (style === 'male_stern') {
                  line = `レーダーに雑音が混じっているが、どうせ鳥の群れか地形反響だ。気にするな、念のためデータだけ送っておく。`;
                } else if (style.startsWith('female')) {
                  line = `あれ、レーダーに反応が出てますけど……たぶん鳥の群れかノイズですよ〜。念のため送っておきますね！`;
                } else {
                  line = `なんかレーダーに反応ありますけど、たぶん鳥の群れかノイズっすよ〜。一応送っときますね！`;
                }
              } else if (h.analysis >= 72) {
                line = `光学・電子センサーで${sample.label}×${spottedEnemies.length}を確定捕捉。ゴースト除去と進路データ送信を完了しました。`;
              }
              addLog({
                channel: 'summary',
                unitId: u.id,
                officerId: u.officer.id,
                sender: `【レーダー索敵】📡${u.name} ${u.officer.name}`,
                text: line,
                severity: h.courage <= 38 ? 'warn' : 'intel'
              });
            }
          }
        }

        // HQにいれば自動急速補給・本格修理（100%全快）。前線は補給線インフラLvに応じて緩やかに弾薬補給（Lv0:0.15 → Lv3:0.80/s）
        if (dist(u.x, u.y, SECTORS[0].x, SECTORS[0].y) < 62) {
          u.ammo = Math.min(100, u.ammo + 12 * step);
          u.hp = Math.min(u.maxHp, u.hp + 10 * step);
        } else if (state.sectorStates[u.currentSectorId] && state.sectorStates[u.currentSectorId].supplied) {
          const logLv = Math.min(3, upgrades.logistics || 0);
          const supplyRates = [0.15, 0.35, 0.55, 0.80];
          u.ammo = Math.min(100, u.ammo + supplyRates[logLv] * step);
        }

        // 偵察中隊：周囲160px以内の敵を高精度で自動スポット！＆前線維持時間の記録
        if (u.currentSectorId !== 'hq') {
          u.stats.frontlineSec = (u.stats.frontlineSec || 0) + step;
        }
        if (u.classId === 'recon') {
          state.enemies.forEach((e) => {
            if (!e.alive) return;
            if (dist(u.x, u.y, e.x, e.y) <= 160 && Math.random() < 0.22 * step) {
              u.stats.reconSpots = (u.stats.reconSpots || 0) + 1;
              upsertPerceivedEnemy(`recon_u_${e.id}`, e.x, e.y, `${e.label}(偵察)`, 1, 88, 18, 'recon');
            }
          });
        }

        // 最寄りの敵と交戦（自走砲は長射程で前線を自動援護。高地(ridge)配置で射程+15%＆火力+15%！）
        const curSecObj = getSector(u.currentSectorId);
        const isArty = u.classId === 'artillery';
        u.artyOnRidge = isArty && curSecObj && curSecObj.terrain === 'ridge';
        const effectiveRange = (u.range || 100) * (u.artyOnRidge ? 1.15 : 1.0);
        let nearest = null;
        let minD = effectiveRange;
        state.enemies.forEach((e) => {
          if (!e.alive) return;
          const ed = dist(u.x, u.y, e.x, e.y);
          if (ed < minD) { minD = ed; nearest = e; }
        });

        if (nearest && u.ammo > 0) {
          const tacticsBonus = 0.8 + (u.officer._h.tactics / 100) * 0.55;
          const stanceMod = u.stance === 'advance' ? 1.18 : (u.stance === 'retreat' ? 0.6 : 1.0);
          const morale = window.CIC.Campaign && window.CIC.Campaign.getMoraleInfo ? window.CIC.Campaign.getMoraleInfo(u.officer) : { atkMod: 1.0 };
          // 熟考・準備待機中（pendingOrder）は反撃0.62倍、熟考準備完了後（preparedBonusUntil）は若干バフ1.10倍！
          const reflexAtkMod = u.pendingOrder
            ? 0.62
            : ((state.time < (u.preparedBonusUntil || 0)) ? 1.10 : 1.0);
          const ridgeAtkMod = u.artyOnRidge ? 1.15 : 1.0;
          // 兵科固有特性：歩兵は森林・市街で火力+20%、機動・防空は浸透偵察・軽装甲へ特効+35%！
          const infTerrainAtk = (u.classId === 'infantry' && curSecObj && (curSecObj.terrain === 'forest' || curSecObj.terrain === 'urban')) ? 1.20 : 1.0;
          const aaFastBonus = (u.classId === 'aa' && (nearest.type === 'recon' || nearest.type === 'light')) ? 1.35 : 1.0;
          // 新政権内通者（本番のみ）：ステージ進行に応じて密かに射撃を手加減（OP-02は微減 → OP-05は露骨に手抜き）
          const baseMolePen = u.officer.moleLevel === 2 ? 0.24 : (u.officer.moleLevel === 1 ? 0.10 : 0);
          const moleAtkMod = (!isPractice && baseMolePen > 0) ? Math.max(0.62, 1.0 - baseMolePen * moleStageScale) : 1.0;
          const ammoMod = u.tier >= 3 ? 0.75 : (u.tier >= 2 ? 0.85 : 1.0);
          nearest.hp -= u.atk * tacticsBonus * stanceMod * morale.atkMod * reflexAtkMod * ridgeAtkMod * infTerrainAtk * aaFastBonus * moleAtkMod * 0.28 * step;
          u.ammo = Math.max(0, u.ammo - 1.65 * (u.ammoRate || 1.0) * ammoMod * step);

          // 自走砲の自動援護砲撃を視覚化（オレンジ放物線弾道＋ドック砲撃中フラグ）
          if (isArty) {
            u.artyFiringUntil = state.time + 2.2;
            if (state.time >= (u.nextArtyFxAt || 0)) {
              u.nextArtyFxAt = state.time + 1.5;
              state.effects.push({
                id: effectSeq++,
                type: 'arty_shot',
                fromX: u.x,
                fromY: u.y,
                x: nearest.x,
                y: nearest.y,
                ttl: 0.9,
                maxTtl: 0.9
              });
            }
          }
          if (nearest.hp <= 0) {
            nearest.alive = false;
            u.stats.kills++;
            state.enemyKills++;
            state.scorePoints += nearest.score;
            sendKillReport(u, nearest);
          }
        } else if (isArty && !nearest && !u.artyOnRidge && u.currentSectorId === u.targetSectorId && state.time >= 32 && (state.time - (u.artyFiringUntil || 0)) >= 18 && state.time >= (u.nextArtyRangeWarnAt || 0)) {
          // マップ上に生存敵がいるのに自走砲が射程外で遊んでいる場合、高地への前進を進言！
          const hasAnyEnemy = state.enemies.some(e => e.alive);
          if (hasAnyEnemy) {
            u.nextArtyRangeWarnAt = state.time + 85;
            const ridgeSec = getSector('ridge');
            const ah = u.officer._h || {};
            const aFem = window.CIC.Personnel && window.CIC.Personnel.isFemaleOfficer ? window.CIC.Personnel.isFemaleOfficer(u.officer) : false;
            let reqLine = `司令官、現在位置からは前線の敵が射程外で援護できていません。${ridgeSec.name}へ陣地転換すれば高地ボーナス付きで広域カバー可能です！`;
            if (ah.courage <= 42) {
              reqLine = `あ、あの司令官……前線で交戦中みたいですけど、ここからだと射程が届いていません。${ridgeSec.name}へ出た方がいいでしょうか……（ちょっと怖いですけど）`;
            } else if (ah.ambition >= 72 || ah.autonomy >= 70) {
              reqLine = aFem
                ? `司令官、ここからでは前線の敵が射程外です！ ${ridgeSec.name}へ前進させてください、見ているだけなんて我慢できません！`
                : `司令官、ここじゃ前線の敵が射程外だ！ ${ridgeSec.name}まで前に出させてくれ、手持ち無沙汰でウズウズしてんだ！`;
            }
            addLog({
              channel: 'summary',
              unitId: u.id,
              officerId: u.officer.id,
              sender: `【射程外】${u.name} ${u.officer.name}`,
              text: reqLine,
              severity: 'intel'
            });
          }
        }

        // 信頼が低い＆独断性が高いと独断行動！
        u.rogueCooldown = Math.max(0, u.rogueCooldown - step);
        if (u.rogueCooldown <= 0 && u.officer.trust < 42 && u.officer._h.autonomy > 60 && Math.random() < 0.08 * step) {
          u.rogueCooldown = 90;
          u.stats.rogueActs++;
          state.metrics.rogueActions++;
          const doRetreat = u.hp < u.maxHp * 0.5;
          let actTxt = doRetreat ? '独断撤退' : '独断突撃';
          if (u.isSupport) {
            // 補給車・レーダー車は前線へ突撃せず、独断でHQ後退または独自支援移動を行う
            u.stance = doRetreat ? 'retreat' : 'defend';
            u.targetSectorId = doRetreat ? 'hq' : ((mapDef && mapDef.hubId) || 'city');
            actTxt = doRetreat ? '独断撤退' : (u.isSupport === 'supply' ? '独自補給展開' : '独自レーダー展開');
          } else if (u.classId === 'artillery') {
            // 自走砲は前線へ突撃せず、後方拠点または中央支援拠点へ独断陣地転換を行う
            u.stance = 'defend';
            u.targetSectorId = doRetreat ? 'hq' : ((mapDef && mapDef.hubId) || 'city');
            actTxt = '独断陣地転換';
          } else {
            u.stance = doRetreat ? 'retreat' : 'advance';
            u.targetSectorId = doRetreat ? 'hq' : 'ridge';
          }
          addLog({
            channel: 'raw',
            unitId: u.id,
            officerId: u.officer.id,
            sender: `${u.name} ${u.officer.name}`,
            text: window.CIC.Personnel.getVividLine(u.officer, 'rogue_action', { actionText: actTxt }),
            severity: 'urgent'
          });
          addAarEvent('rogue', `${u.officer.name}が${actTxt}`, '命令を待たず独自行動へ移行', `信頼低下（不満蓄積）と高い独断性により命令無視が発生`, u.officer.id);
        }

        // 新政権内通者(moleLevel>=1)の現場サボタージュ：OP-02は「気のせいか？」レベル → OP-05にかけて露骨に前線放棄が増える！
        if (!isPractice && u.officer.moleLevel >= 1 && nearest && u.targetSectorId !== 'hq' && !u.isSupport) {
          u.moleCooldown = Math.max(0, (u.moleCooldown || 0) - step);
          const ml = u.officer.moleLevel;
          const trigChance = (ml === 2 ? 0.032 : 0.020) * moleStageScale;
          if (u.moleCooldown <= 0 && state.time >= 45 && Math.random() < trigChance * step) {
            u.moleCooldown = Math.round((ml === 2 ? 105 : 145) / Math.max(0.55, moleStageScale));
            const prevSecName = getSector(u.targetSectorId).name;
            u.stance = 'retreat';
            u.targetSectorId = 'hq';
            const excuses = [
              `民間施設への流れ弾を避けるため、やむを得ず${prevSecName}から一時後退します。人命最優先ですので！`,
              `新政権の燃料・弾薬節約方針に従い、${prevSecName}での無理な交戦を控えて後方へ下がります。ご理解ください！`,
              `${prevSecName}の敵は誘い込みと判断しました。戦力温存のため一度HQへ退避します！`,
              `${prevSecName}での過剰殺傷を避けるため、新政権の指針に基づき一時撤収します！`,
              `通信障害で本部の意図が不明瞭なため、安全を期して${prevSecName}からHQへ引き揚げます！`
            ];
            const excuse = excuses[Math.floor(Math.random() * excuses.length)];
            addDebugLog('AI:MOLE', `現場内通サボタージュ(Lv${ml}): ${u.name}(${u.officer.name})がもっともらしい理由で${prevSecName}からHQへ勝手後退`);
            addLog({
              channel: 'summary',
              unitId: u.id,
              officerId: u.officer.id,
              sender: `${u.name} ${u.officer.name}`,
              text: excuse,
              severity: 'warn'
            });
            // 高分析の情報分析官（本人が内通者でない場合）がいれば、全ステージ通算で確信度を段階変化させながら指摘！
            triggerIntelMoleSuspicion(u.officer, `${prevSecName}からの勝手な後退`);
          }
        }

        // 定期無線報告（Perceived Worldの更新：性格バイアスがかかる！）
        if (state.time >= u.nextReportAt) {
          u.nextReportAt = state.time + u.reportInterval;
          sendUnitReport(u, false);
        }
      });

      // Truth World: 敵移動・交戦・市街地被害・HQ攻撃
      const city = getSector('city');
      const hq = getSector('hq');
      state.enemies.forEach((e) => {
        if (!e.alive) return;
        const targetSec = getSector(e.targetSectorId);
        // 近くに味方がいれば交戦、いなければ目標セクターへ移動
        let nearestU = null;
        let minD = 86;
        state.units.forEach((u) => {
          if (!u.alive) return;
          const ud = dist(e.x, e.y, u.x, u.y);
          if (ud < minD) { minD = ud; nearestU = u; }
        });

        if (nearestU) {
          const defMod = nearestU.stance === 'defend' ? 0.72 : 1.0;
          // 歩兵は森林・市街地で被弾-30%の地形防御ボーナス！
          const nSec = getSector(nearestU.currentSectorId);
          const infCoverMod = (nearestU.classId === 'infantry' && nSec && (nSec.terrain === 'forest' || nSec.terrain === 'urban')) ? 0.70 : 1.0;
          // 準備待機中は被弾1.45倍！ 即断ブースト中は0.85倍、熟考準備完了後は0.92倍！
          const reflexDmgMod = nearestU.pendingOrder
            ? 1.45
            : ((state.time < (nearestU.quickBoostUntil || 0))
              ? 0.85
              : ((state.time < (nearestU.preparedBonusUntil || 0)) ? 0.92 : 1.0));
          nearestU.hp -= e.atk * defMod * infCoverMod * reflexDmgMod * 0.095 * step;
          if (nearestU.pendingOrder && state.time - (nearestU.lastDelayHitLogAt || -999) >= 22) {
            nearestU.lastDelayHitLogAt = state.time;
            const isSmart = nearestU.pendingOrder.isSmartDelay;
            addLog({
              channel: 'summary',
              unitId: nearestU.id,
              officerId: nearestU.officer.id,
              sender: isSmart ? `【熟考・被弾】${nearestU.name} ${nearestU.officer.name}` : `【対応遅れ・被弾】${nearestU.name} ${nearestU.officer.name}`,
              text: isSmart
                ? `っ、最適解と経路を計算している間に側面から撃たれました……！ 現場での反応が遅れました！`
                : `うわっ、移動準備でモタついているうちに敵の先制射撃を食らいました……！`,
              severity: 'warn'
            });
            addDebugLog('AI:REFLEX', `${nearestU.officer.name}が${isSmart ? '熟考' : '準備'}待機中に被弾(被ダメ1.45倍)`);
          }
          if (nearestU.hp <= 0) {
            nearestU.hp = 0;
            nearestU.alive = false;
            addLog({
              channel: 'summary',
              unitId: nearestU.id,
              officerId: nearestU.officer.id,
              sender: 'CIC通信管制',
              text: `【通信途絶】${nearestU.name}（${nearestU.officer.name}）の反応が消失！ 壊滅の恐れあり！`,
              severity: 'urgent'
            });
          }
        } else {
          const d = dist(e.x, e.y, targetSec.x, targetSec.y);
          if (d > 24) {
            e.x += ((targetSec.x - e.x) / d) * e.speed * step;
            e.y += ((targetSec.y - e.y) / d) * e.speed * step;
          } else if (e.targetSectorId !== 'hq') {
            // 拠点制圧後の転進判断（OP-02以降は敵ドクトリン・兵科・味方の手薄さに応じて迂回・浸透を混ぜる）
            const prevSecId = e.targetSectorId;
            const prevSecName = getSector(prevSecId).name;
            let nextSecId = (prevSecId === 'city') ? 'hq' : 'city';
            if (!isPractice && prevSecId !== 'city') {
              const docId = (state.enemyDoctrine && state.enemyDoctrine.id) || 'standard';
              const isFlanker = (e.type === 'recon') || (docId === 'infiltration' && e.type === 'light');
              const countAlliesAt = (sid) => state.units.filter(u => u.alive && (u.currentSectorId === sid || u.targetSectorId === sid)).length;
              if (isFlanker && Math.random() < 0.45) {
                nextSecId = 'hq';
              } else if ((prevSecId === 'north_forest' || prevSecId === 'south_bridge') && countAlliesAt('ridge') === 0 && Math.random() < 0.40) {
                nextSecId = 'ridge';
              } else if (prevSecId === 'ridge' && countAlliesAt('hq') <= 1 && Math.random() < 0.30) {
                nextSecId = 'hq';
              }
            }
            const nextSecName = getSector(nextSecId).name;
            e.targetSectorId = nextSecId;

            // 近くに味方部隊がいれば「敵の転進報告」を上げる（同一セクターからの連投は6秒抑制）
            const spotter = state.units.find(u => u.alive && dist(u.x, u.y, e.x, e.y) < 185);
            if (!state.lastMoveReportAt) state.lastMoveReportAt = {};
            const moveKey = `${prevSecName}_${nextSecName}`;
            if (spotter && state.time - (state.lastMoveReportAt[moveKey] || -999) >= 6) {
              state.lastMoveReportAt[moveKey] = state.time;
              addLog({
                channel: 'summary',
                unitId: spotter.id,
                officerId: spotter.officer.id,
                sender: `【転進報告】${spotter.name} ${spotter.officer.name}`,
                text: `${prevSecName}付近の敵部隊が離脱！ ${nextSecName}方面へ転進した模様です！`,
                severity: 'warn'
              });
              addDebugLog('REPORT:MOVE', `${spotter.name}が敵(${e.label})の${prevSecName}→${nextSecName}転進を視認報告`);
            }
          }
        }

        // 市街地（複数市街地対応！）に敵が居座ると民間人被害がじわじわ増える
        const civRate = isPractice ? 0.55 : (isHardDiff ? 0.86 : (isNormalDiff ? 0.72 : 0.55));
        SECTORS.forEach(cs => {
          if (cs.isCity && dist(e.x, e.y, cs.x, cs.y) < cs.radius + 12) {
            state.civilianDamage = Math.min(100, state.civilianDamage + civRate * step);
          }
        });

        // 旅団CIC司令部への直接攻撃！
        if (dist(e.x, e.y, hq.x, hq.y) < hq.radius + 25) {
          // 護衛レベルに応じた反撃
          if (state.hqGuardLevel > 0) {
            e.hp -= (10 * state.hqGuardLevel) * step;
            if (e.hp <= 0) {
              e.alive = false;
              state.enemyKills++;
              state.scorePoints += e.score;
            }
          }
          const dmgMod = state.hqGuardLevel === 0 ? 1.8 : (state.hqGuardLevel === 1 ? 1.1 : 0.55);
          state.hqHp = Math.max(0, state.hqHp - e.atk * 0.12 * dmgMod * step);
        }
      });

      // スナップショット記録（10秒ごと）
      if (state.time >= state.nextSnapshotAt) {
        state.nextSnapshotAt = state.time + 10;
        captureSnapshot();
      }

      // 勝敗判定（NORMALモードは民間被害100%または味方半数以上壊滅でも解任・作戦失敗！）
      const aliveUnitCnt = state.units.filter(u => u.alive).length;
      const halfDestroyed = isNormalDiff && !isPractice && aliveUnitCnt <= Math.floor(state.units.length / 2);
      const civWiped = isNormalDiff && !isPractice && state.civilianDamage >= 100;
      if (state.hqHp <= 0) {
        finishOperation('defeat');
      } else if (civWiped) {
        addLog({
          channel: 'summary',
          sender: '軍団司令部（緊急更迭電）',
          text: `【作戦失敗・司令官解任】防衛対象の市街地が壊滅（民間被害100%）！ これ以上の指揮継続は不能と判断、即時更迭を命ずる！`,
          severity: 'urgent'
        });
        addAarEvent('friendly_fire', '市街地壊滅（民間被害100%）により司令官更迭', '防衛対象の市街地を守り切れなかった', 'NORMALモードの厳格規定により、民間被害100%到達時点で即時敗北となった', null);
        finishOperation('defeat');
      } else if (halfDestroyed) {
        addLog({
          channel: 'summary',
          sender: '軍団司令部（緊急撤収電）',
          text: `【作戦失敗・旅団継戦不能】味方部隊の半数以上が壊滅（残存${aliveUnitCnt}/${state.units.length}隊）！ 防衛線崩壊につき作戦失敗と判定！`,
          severity: 'urgent'
        });
        addAarEvent('friendly_fire', '味方半数以上壊滅により作戦失敗', `生存部隊が${aliveUnitCnt}隊まで激減`, 'NORMALモードの厳格規定により、戦力半減時点で旅団継戦不能（敗北）となった', null);
        finishOperation('defeat');
      } else if (state.time >= state.duration) {
        finishOperation('victory');
      }
    }

    // 現場部隊からの撃破報告（性格により戦果の水増しが発生！）
    function sendKillReport(u, enemy) {
      const h = u.officer._h;
      let claimed = 1;
      let claimedLabel = enemy.label;
      let inflated = false;

      // 練習戦では水増しなし。本番では高野心または高楽観だと戦果を盛る（大本営発表！）
      if (!isPractice && (h.ambition >= 75 || h.optimism >= 75) && Math.random() < 0.48) {
        claimed = 2;
        if (enemy.type === 'light' || enemy.type === 'infantry') claimedLabel = '主力戦車隊';
        inflated = true;
      }

      state.reportedKills += claimed;
      u.stats.claimedKills += claimed;

      // 周辺の推定敵アイコンのカウントを減算（0以下なら消去）
      for (let i = state.perceivedEnemies.length - 1; i >= 0; i--) {
        const p = state.perceivedEnemies[i];
        if (dist(p.x, p.y, enemy.x, enemy.y) < 120) {
          p.count -= claimed;
          if (p.count <= 0) state.perceivedEnemies.splice(i, 1);
          break;
        }
      }

      // 自走砲の長距離砲撃は、自分の居場所ではなく「撃破した敵の最寄りセクター名」で報告！
      let sec = getSector(u.targetSectorId);
      if (u.classId === 'artillery') {
        let bestS = sec;
        let minED = Infinity;
        SECTORS.forEach(s => {
          const d = dist(enemy.x, enemy.y, s.x, s.y);
          if (d < minED) { minED = d; bestS = s; }
        });
        sec = bestS;
      }
      const fireTag = u.classId === 'artillery' ? '方面へ長距離砲撃、' : 'にて';
      let msg = '';
      if (inflated) {
        msg = `【戦果報告】${sec.name}${fireTag}敵${claimedLabel}×${claimed}を撃破しました！！（累計申告:${state.reportedKills}）`;
        addDebugLog('REPORT:KILL', `${u.name}(${u.officer.name})が戦果水増し: 真=${enemy.label}×1 → 申告=${claimedLabel}×${claimed}`);
      } else if (h.courage <= 35) {
        msg = `【戦果報告】${sec.name}${fireTag}敵${claimedLabel}を1隊撃破…しかし周辺にまだ大部隊が潜んでいるはずです！`;
      } else {
        msg = `【戦果報告】${sec.name}${fireTag}敵${claimedLabel}×1を撃破確認（累計申告:${state.reportedKills}）。`;
      }

      addLog({
        channel: 'summary',
        unitId: u.id,
        officerId: u.officer.id,
        sender: `${u.name} ${u.officer.name}`,
        text: msg,
        severity: 'normal'
      });
    }

    // 現場部隊からの報告生成（性格バイアスを乗せてPerceived Worldを更新）
    function sendUnitReport(u, isSitrep) {
      const h = u.officer._h;
      const realHpPct = Math.round((u.hp / u.maxHp) * 100);
      const realAmmoPct = Math.round(u.ammo);
      const nearEnemies = state.enemies.filter(e => e.alive && dist(e.x, e.y, u.x, u.y) < 130);

      // 位置は少しズレて更新
      u.pX = u.x + (Math.random() - 0.5) * 18;
      u.pY = u.y + (Math.random() - 0.5) * 18;
      u.lastReportTime = state.time;

      // 練習戦は性格バイアスなし（正確な報告）、本番は楽観・パニックバイアスがかかる！
      if (isPractice) {
        u.pHpPct = realHpPct;
        u.pAmmoPct = realAmmoPct;
      } else if (h.optimism >= 75 && realHpPct < 70) {
        u.pHpPct = Math.min(95, realHpPct + 32);
        u.pAmmoPct = Math.min(95, realAmmoPct + 30);
      } else if (h.courage <= 35 && nearEnemies.length > 0) {
        u.pHpPct = Math.max(10, realHpPct - 18);
        u.pAmmoPct = realAmmoPct;
      } else {
        u.pHpPct = realHpPct;
        u.pAmmoPct = realAmmoPct;
      }

      // 自己申告の戦況（優勢／拮抗／劣勢／静穏）：性格バイアス込みの不確定情報！
      const prevStatus = u.pStatus;
      const stJa = { advantage: '優勢', even: '拮抗', disadvantage: '劣勢', calm: '静穏' };
      const nearAllies = state.units.filter(a => a.alive && dist(a.x, a.y, u.x, u.y) < 130).length;
      let trueStatus = 'calm';
      if (nearEnemies.length === 0) {
        trueStatus = 'calm';
        u.pStatus = (!isPractice && h.courage <= 32 && realHpPct < 70) ? 'disadvantage' : 'calm';
      } else {
        // 真の戦況スコア（プラス＝優勢、マイナス＝劣勢）
        const rawScore = (nearAllies * 40 + realHpPct * 0.6) - (nearEnemies.length * 42);
        trueStatus = rawScore >= 22 ? 'advantage' : (rawScore <= -18 ? 'disadvantage' : 'even');
        let score = rawScore;
        if (!isPractice) {
          if (h.optimism >= 75) score += 55;        // 強がり・高楽観は劣勢でも「優勢」と言い張る！
          else if (h.courage <= 35) score -= 65;    // パニック系は少数相手でも「劣勢」と騒ぐ！
          else if (h.ambition >= 75) score += 20;   // 野心家はやや強気に見積もる
        }
        if (score >= 22) u.pStatus = 'advantage';
        else if (score <= -18) u.pStatus = 'disadvantage';
        else u.pStatus = 'even';
      }
      if (u.pStatus !== prevStatus) {
        const diffNote = u.pStatus !== trueStatus ? ` (真:${stJa[trueStatus]}←バイアス!)` : ` (真:${stJa[trueStatus]})`;
        addDebugLog('STATUS', `${u.name}(${u.officer.name}) 戦況バッジ: ${stJa[prevStatus] || '静穏'} → ${stJa[u.pStatus]}${diffNote}`);
      }

      const sec = getSector(u.targetSectorId);
      let text = '';
      let sev = 'normal';

      if (nearEnemies.length > 0) {
        if (!isPractice && h.courage <= 32) {
          const fakeCnt = nearEnemies.length + 4;
          text = `【接敵】${sec.name}で敵大部隊（推定${fakeCnt}隊、重戦車混じり！）と交戦中！ 援護を！！`;
          sev = 'warn';
          upsertPerceivedEnemy(`rep_${u.id}`, u.x + 25, u.y, '敵大部隊(報告)', fakeCnt, 45, 42, 'report');
        } else if (!isPractice && h.optimism >= 75) {
          text = `${sec.name}で敵と接触。大した数じゃありません、戦力${u.pHpPct}%・弾薬十分、余裕で押し返せます！`;
          upsertPerceivedEnemy(`rep_${u.id}`, u.x + 20, u.y, nearEnemies[0].label, Math.max(1, nearEnemies.length - 1), 62, 26, 'report');
        } else {
          text = `${sec.name}にて${nearEnemies[0].label}（約${nearEnemies.length}隊）と交戦中。残戦力${u.pHpPct}%・弾薬${u.pAmmoPct}%。`;
          upsertPerceivedEnemy(`rep_${u.id}`, u.x + 18, u.y, nearEnemies[0].label, nearEnemies.length, isPractice ? 95 : 78, isPractice ? 16 : 22, 'report');
        }
      } else {
        text = isSitrep
          ? `【SITREP応答】現在${sec.name}付近。敵影なし。残戦力${u.pHpPct}%・弾薬${u.pAmmoPct}%。`
          : `${sec.name}付近を警戒中。異常なし（戦力${u.pHpPct}%）。`;
      }

      addLog({
        channel: isSitrep ? 'summary' : 'raw',
        unitId: u.id,
        officerId: u.officer.id,
        sender: `${u.name} ${u.officer.name}`,
        text: text,
        severity: sev
      });
    }

    // 反射神経（reflex）に応じた移動命令適用ヘルパー（即応型 / 有能熟考遅延型 / 単純遅延型）
    function applyUnitMoveOrder(u, targetSectorId, stance, isManual) {
      if (!u || !u.alive) return;
      if (u.stats) u.stats.moves = (u.stats.moves || 0) + 1;
      const h = u.officer._h || {};
      const reflex = h.reflex !== undefined ? h.reflex : 50;
      const analysis = h.analysis || 50;
      const courage = h.courage || 50;
      const optimism = h.optimism || 50;
      const destId = targetSectorId || u.targetSectorId;
      const sec = getSector(destId);
      const style = window.CIC.Personnel && window.CIC.Personnel.getSpeechStyle ? window.CIC.Personnel.getSpeechStyle(u.officer) : 'male_polite';
      const isFem = style.startsWith('female');
      const canLog = isManual || (state.time - (u.lastReflexLogAt || -999) >= 28);

      // ① 反射型（高反射：即応展開！ただし戦術・分析が低いと確率で隊列が乱れて初動バフが無効化！）
      if (reflex >= 74) {
        u.pendingOrder = null;
        if (stance) u.stance = stance;
        u.targetSectorId = destId;
        const skillAvg = (h.tactics || 50) * 0.6 + analysis * 0.4;
        const baseFumble = Math.max(0.06, Math.min(0.55, 0.50 - (skillAvg - 40) * 0.0085));
        const fumbleProb = u.officer.promoted ? baseFumble * 0.5 : baseFumble; // ★昇進特権で隊列乱れ半減！
        const fumbled = Math.random() < fumbleProb;
        if (fumbled) {
          u.quickBoostUntil = 0; // 隊列乱れにより即応バフ無効！
          u.stats.quickMessy = (u.stats.quickMessy || 0) + 1;
          addDebugLog('AI:REFLEX', `${u.officer.name}(反射:${reflex}/戦術:${h.tactics}/分析:${analysis}) 即応も隊列乱れ(確率:${Math.round(fumbleProb * 100)}%) → バフ無効 @${sec.name}`);
          if (canLog) {
            u.lastReflexLogAt = state.time;
            addLog({
              channel: 'summary',
              unitId: u.id,
              officerId: u.officer.id,
              sender: `【即応・隊列乱れ】${u.name} ${u.officer.name}`,
              text: isFem
                ? `急いで${sec.name}へ発進しましたが、後続車両の隊列が乱れました……走りながら立て直します！`
                : `ちっ、急いで${sec.name}へ飛び出したせいで隊列がバラけた！ 走りながら立て直すぞ！`,
              severity: 'warn'
            });
          }
        } else {
          u.quickBoostUntil = state.time + 14;
          if (canLog && (isManual || Math.random() < 0.25)) {
            u.lastReflexLogAt = state.time;
            addDebugLog('AI:REFLEX', `${u.officer.name}(反射:${reflex}) 即応展開成功(ブースト14s) → ${sec.name}`);
            addLog({
              channel: 'summary',
              unitId: u.id,
              officerId: u.officer.id,
              sender: `【即応】${u.name} ${u.officer.name}`,
              text: isFem
                ? `了解、即座に${sec.name}へ展開します！`
                : (style === 'male_stern' ? `了解、即応する！ 直ちに${sec.name}へ急行だ！` : `了解！ 即座に${sec.name}へ急行します！`),
              severity: 'intel'
            });
          }
        }
        return;
      }

      // ② 有能ゆえの遅さ（低反射 × 高分析：前線では考え込んでいる間に撃たれて逆効果！★昇進で待機-2秒短縮）
      if (reflex <= 46 && analysis >= 65) {
        const rawDelay = 5.5 + ((46 - reflex) / 46) * 3.5 - (u.officer.promoted ? 2.0 : 0);
        const delaySec = Math.round(Math.max(2.5, rawDelay) * 10) / 10;
        u.pendingOrder = { executeAt: state.time + delaySec, targetSectorId: destId, stance: stance, isSmartDelay: true };
        u.stats.delayOrders = (u.stats.delayOrders || 0) + 1;
        addDebugLog('AI:REFLEX', `${u.officer.name}(反射:${reflex}/分析:${analysis}) 熟考遅延(${delaySec}s・前線不利) → ${sec.name}`);
        if (canLog) {
          u.lastReflexLogAt = state.time;
          const smartLines = [
            `了解しました。ただ${sec.name}への最短経路と伏兵ポイントを精査してから発進します。少しお待ちください。`,
            `受領しました。地形と射線のシミュレーションを終えてから${sec.name}へ展開に移ります。`
          ];
          addLog({
            channel: 'summary',
            unitId: u.id,
            officerId: u.officer.id,
            sender: `【熟考・準備中】${u.name} ${u.officer.name}`,
            text: smartLines[Math.floor(Math.random() * smartLines.length)],
            severity: 'warn'
          });
        }
        return;
      }

      // ③ 単純に遅い（低反射 × 低〜中分析：テンパリ・のんびり・要領悪い先延ばし）
      if (reflex <= 46) {
        const delaySec = Math.round((6.5 + ((46 - reflex) / 46) * 4.5) * 10) / 10;
        u.pendingOrder = { executeAt: state.time + delaySec, targetSectorId: destId, stance: stance, isSmartDelay: false };
        addDebugLog('AI:REFLEX', `${u.officer.name}(反射:${reflex}/分析:${analysis}) 反応遅延(${delaySec}s) → ${sec.name}`);
        if (canLog) {
          u.lastReflexLogAt = state.time;
          let slowLine = `了解しました。ただ車列の整理がまだ終わっていないので、準備が整い次第${sec.name}へ向かいます。`;
          if (courage <= 42) {
            slowLine = `えっ、今から${sec.name}へ移動ですか！？ ちょっと装備と気持ちを落ち着かせてから出ます……！`;
          } else if (optimism >= 68) {
            if (style === 'male_stern') {
              slowLine = `了解した。今すぐは立て込んでいる、支度が整い次第${sec.name}へ向かう。`;
            } else if (isFem) {
              slowLine = `了解です〜、今ちょうど一息ついてたところなので、準備ができたら${sec.name}へ向かいますね！`;
            } else {
              slowLine = `了解っす〜、今ちょうど一息ついてたところなんで、準備ができたら${sec.name}へ向かいますね！`;
            }
          }
          addLog({
            channel: 'summary',
            unitId: u.id,
            officerId: u.officer.id,
            sender: `【応答遅延】${u.name} ${u.officer.name}`,
            text: slowLine,
            severity: 'warn'
          });
        }
        return;
      }

      // ④ 標準（47〜73）：通常通り即移動
      u.pendingOrder = null;
      if (stance) u.stance = stance;
      u.targetSectorId = destId;
    }

    // 委任モード中に司令官が参謀の頭越しに直接指示を出した際のデメリット（OP-02以降の本番戦のみ・35秒クールダウン）
    function checkBypassStaffPenalty(domain, actionDesc) {
      if (isPractice) return false;
      const del = state.delegation[domain];
      if (!del || del.mode !== 'delegate' || !del.officer) return false;
      state.lastBypassWarnAt = state.lastBypassWarnAt || {};
      if (state.time - (state.lastBypassWarnAt[domain] || -999) < 35) return true;
      state.lastBypassWarnAt[domain] = state.time;

      const staff = del.officer;
      const sh = staff._h || {};
      const isPride = (sh.ambition || 50) >= 70 || (sh.autonomy || 50) >= 70;
      let loss = 2;
      let msg = `【頭越し指示】あっ、司令官が直接${actionDesc}を出されたんですね……了解しました、こちらの手配は引っ込めておきます……。`;
      if (staff.isNepotismSon) {
        loss = 6;
        msg = `【頭越し指示】えーっ、ボクに任せてくれたんじゃないんすか！？ 司令官が勝手に${actionDesc}するなんてズルいっすよ〜！`;
      } else if (isPride) {
        loss = 5;
        msg = `【頭越し指示】司令官！ 「${del.label}」は俺に委任したはずでしょう！？ 頭越しに直接${actionDesc}されると指揮系統が混乱しますよ！`;
      }
      staff.trust = Math.max(0, staff.trust - loss);
      addLog({
        channel: 'summary',
        officerId: staff.id,
        sender: `${staff.slotLabel} ${staff.name}`,
        text: msg,
        severity: 'warn'
      });
      addDebugLog('AI:BYPASS', `頭越し指示(${domain}): 委任中の${staff.name}を飛ばして${actionDesc} → 信頼-${loss}`);
      return true;
    }

    // 司令官の各種アクションAPI
    function isCommanderBusyWithHq() {
      if (state.time < (state.hqCallBusyUntil || 0)) {
        if (window.CIC.Audio) window.CIC.Audio.warn();
        return true;
      }
      return false;
    }

    function issueUnitOrder(unitId, stance, targetSectorId) {
      if (isCommanderBusyWithHq()) return;
      const u = state.units.find(x => x.id === unitId);
      if (!u || !u.alive) return;
      // 防諜査問で冤罪告発された部下は、最終決戦(OP-06)で司令官の命令を完全拒否する！
      if (u.officer && u.officer.falseAccused) {
        const isFemAcc = window.CIC.Personnel && window.CIC.Personnel.isFemaleOfficer ? window.CIC.Personnel.isFemaleOfficer(u.officer) : false;
        if (window.CIC.Audio) window.CIC.Audio.urgentAlert();
        addLog({
          channel: 'raw',
          unitId: u.id,
          officerId: u.officer.id,
          sender: `${u.name} ${u.officer.name}`,
          text: isFemAcc
            ? `【命令拒否】私をスパイ扱いして査問にかけたあなたの指示なんて、もう一切従いません！ ここは私自身の判断で動きます！`
            : `【命令拒否】俺をスパイ扱いして査問にかけたあんたの命令なんざ、もう一切聞けるか！ ここは俺の好きにやらせてもらうぜ！`,
          severity: 'urgent'
        });
        return;
      }
      state.metrics.manualOrders++;
      const bypassed = checkBypassStaffPenalty('ops', `${u.name}への移動指示`);
      const sec = getSector(targetSectorId || u.targetSectorId);
      const stanceLabel = stance === 'advance' ? '進軍・攻勢' : (stance === 'retreat' ? '後退・転進' : '防御・死守');

      enqueueCommand(`${u.name}へ「${stanceLabel}」発信`, bypassed ? 4.8 : 3.5, () => {
        addLog({
          channel: 'summary',
          unitId: u.id,
          officerId: u.officer.id,
          sender: `CIC → ${u.name}`,
          text: `${sec.name}へ【${stanceLabel}】を指令。現場が受領しました。`,
          severity: 'normal'
        });
        applyUnitMoveOrder(u, targetSectorId || u.targetSectorId, stance, true);
      });
    }

    function issueSitrep(unitId) {
      const u = state.units.find(x => x.id === unitId);
      if (!u || !u.alive) return;
      enqueueCommand(`${u.name}へ現状報告(SITREP)要求`, 3.0, () => {
        sendUnitReport(u, true);
      });
    }

    function issueReconfirm(unitId) {
      const u = state.units.find(x => x.id === unitId);
      if (!u || !u.alive) return;
      state.metrics.crossChecks++;
      enqueueCommand(`${u.name}へ状況再確認(裏取り)`, 4.5, () => {
        const realHp = Math.round((u.hp / u.maxHp) * 100);
        const realAmmo = Math.round(u.ammo);
        const nearEnemies = state.enemies.filter(e => e.alive && dist(e.x, e.y, u.x, u.y) < 140);
        u.pHpPct = realHp;
        u.pAmmoPct = realAmmo;
        u.pX = u.x;
        u.pY = u.y;
        u.lastReportTime = state.time;
        // 再確認（裏取り）後はバイアスなしの正確な戦況へ修正
        const prevSt = u.pStatus;
        const stJa = { advantage: '優勢', even: '拮抗', disadvantage: '劣勢', calm: '静穏' };
        if (nearEnemies.length === 0) {
          u.pStatus = 'calm';
        } else {
          const nearAllies = state.units.filter(a => a.alive && dist(a.x, a.y, u.x, u.y) < 140).length;
          const trueScore = (nearAllies * 40 + realHp * 0.6) - (nearEnemies.length * 42);
          u.pStatus = trueScore >= 22 ? 'advantage' : (trueScore <= -18 ? 'disadvantage' : 'even');
        }
        if (u.pStatus !== prevSt) {
          addDebugLog('STATUS', `【再確認修正】${u.name}(${u.officer.name}) 戦況バッジ: ${stJa[prevSt] || '静穏'} → ${stJa[u.pStatus]} (真)`);
        }

        const confession = (u.officer._h.optimism >= 75 && realHp < 65)
          ? `…すみません司令官、正直に言います。実戦力は${realHp}%、弾薬${realAmmo}%です。`
          : (u.officer._h.courage <= 35 && nearEnemies.length > 0)
            ? `あ、落ち着いて数え直しました…敵は${nearEnemies[0].label}が${nearEnemies.length}隊のようです。すみません！`
            : `再確認完了。実戦力${realHp}%、弾薬${realAmmo}%、周辺敵影は${nearEnemies.length}隊です。`;

        addLog({
          channel: 'summary',
          unitId: u.id,
          officerId: u.officer.id,
          sender: `【再確認】${u.name} ${u.officer.name}`,
          text: confession,
          severity: 'intel'
        });
      });
    }

    function issuePastLogCheck(unitId) {
      const u = state.units.find(x => x.id === unitId);
      if (!u) return;
      const intel = hqMap.intel;
      state.metrics.crossChecks++;
      enqueueCommand(`本部へ${u.name}の過去ログ照合指示`, 5.0, () => {
        const realHp = Math.round((u.hp / u.maxHp) * 100);
        const gap = Math.abs(u.pHpPct - realHp);
        let msg = '';
        if (gap >= 20) {
          msg = `【過去ログ矛盾検出！】${u.name}の報告HP(${u.pHpPct}%)と移動速度・射撃頻度が一致しません！ 実際は${realHp}%前後に消耗していると推定されます！`;
        } else if (u.stats.overreports > 0) {
          msg = `【傾向分析】${u.officer.name}は先ほども敵戦力を過大報告した履歴があります。今後の接敵報告は割り引いて判断すべきです。`;
        } else {
          msg = `【照合結果】${u.name}の過去通信と物理挙動に大きな矛盾は見当たりません（信頼度：高）。`;
        }
        addLog({
          channel: 'summary',
          unitId: u.id,
          officerId: intel.id,
          sender: `過去ログ照合 / ${intel.name}`,
          text: msg,
          severity: 'intel'
        });
      });
    }

    function issueArtillery(tx, ty) {
      if (isCommanderBusyWithHq()) return;
      if (state.artilleryAmmo <= 0 || state.artilleryCooldown > 0) return;
      const bypassed = checkBypassStaffPenalty('fire', '砲撃管制');
      enqueueCommand(`座標(${Math.round(tx)},${Math.round(ty)})へ砲撃管制`, bypassed ? 5.2 : 4.0, () => {
        executeArtillery(tx, ty, false);
      });
    }

    function issueRecon(tx, ty) {
      if (state.reconCooldown > 0) return;
      enqueueCommand(`偵察ドローン集中照射`, 3.5, () => {
        executeRecon(tx, ty);
      });
    }

    function issueEccm() {
      if (state.eccmCooldown > 0) return;
      enqueueCommand(`電子対策(ECCM)・暗号鍵切替`, 4.0, () => {
        state.eccmActiveUntil = state.time + 70;
        state.eccmCooldown = 95;
        addLog({
          channel: 'summary',
          sender: '電子戦管制(ECCM)',
          text: `暗号鍵を更新しました！ 今後70秒間、敵の偽無線（なりすまし）を自動ブロックします。`,
          severity: 'intel'
        });
      });
    }

    function issueReserve(sectorId) {
      if (state.reserveCount <= 0) return;
      const sec = getSector(sectorId);
      enqueueCommand(`${sec.name}へ本部予備隊を投入`, 4.5, () => {
        executeReserve(sectorId);
      });
    }

    function resolveDecision(decId, action) {
      if (isCommanderBusyWithHq()) return;
      const idx = state.decisions.findIndex(d => d.id === decId);
      if (idx === -1) return;
      const d = state.decisions[idx];
      if (action === 'verify') {
        if (d.verifying || d.verified) return;
        d.verifying = true;
        d.expiresAt = Math.max(d.expiresAt, state.time + 16);
      } else {
        state.decisions.splice(idx, 1);
      }

      const label = action === 'approve'
        ? '承認'
        : (action === 'reject'
          ? '却下'
          : (action === 'counter_fake' ? '偽無線断定・逆探知' : '裏取り調査'));
      enqueueCommand(`決裁「${d.title}」→ ${label}`, action === 'verify' ? 4.0 : 2.5, () => {
        if (action === 'approve') {
          state.metrics.decisionsApproved++;
          if (window.CIC.Audio) window.CIC.Audio.approve();
          if (d.onApprove) d.onApprove(false);
        } else if (action === 'reject') {
          state.metrics.decisionsRejected++;
          if (window.CIC.Audio) window.CIC.Audio.reject();
          if (d.onReject) d.onReject(false);
        } else if (action === 'counter_fake') {
          state.metrics.decisionsRejected++;
          if (d.isFake) {
            const viaVerify = !!d.verified;
            const bonusPts = viaVerify ? 180 : 350;
            const counterDmg = viaVerify
              ? (24 + (upgrades.sensors || 0) * 10)
              : (48 + (upgrades.sensors || 0) * 20);
            state.fakeRadiosBlocked++;
            state.scorePoints += bonusPts;
            if (window.CIC.Audio) window.CIC.Audio.victoryFanfare();
            let hitCnt = 0;
            state.enemies.forEach((e) => {
              if (!e.alive) return;
              e.hp -= counterDmg;
              hitCnt++;
              if (e.hp <= 0) {
                e.alive = false;
                state.enemyKills++;
                state.reportedKills++;
                state.scorePoints += e.score;
              }
            });
            addLog({
              channel: 'summary',
              sender: viaVerify ? '【逆探知カウンター成功（裏取り経由）】CIC電子戦管制' : '【逆探知カウンター大成功（即断看破）】CIC電子戦管制',
              text: viaVerify
                ? `裏取り確認済みの偽無線「${d.title}」へ逆探知カウンターを実行！ 敵部隊（${hitCnt}隊）へ打撃を与えました！（戦果+${bonusPts} ※即断看破なら大戦果）`
                : `敵のなりすまし偽無線「${d.title}」を即断で完全看破！ 発信源を逆探知して強烈な電子戦カウンターを叩き込み、敵部隊（${hitCnt}隊）へ大打撃を与えました！（戦果+${bonusPts}）`,
              severity: 'intel'
            });
            addAarEvent('good_call', viaVerify ? '裏取り照合の末に偽無線を逆探知！' : '司令官が偽無線を即断看破＆逆探知カウンター！', `「${d.title}」を偽無線と断定して逆襲`, '司令官の的確な判断により敵の欺瞞工作を逆手に取った', null);
          } else {
            // 本物の味方要請を偽無線と誤認してしまった痛恨のミス！
            if (window.CIC.Audio) window.CIC.Audio.urgentAlert();
            if (d.senderOfficer) {
              d.senderOfficer.trust = Math.max(0, d.senderOfficer.trust - 25);
            }
            state.units.forEach(u => { if (u.alive) u.officer.trust = Math.max(0, u.officer.trust - 5); });
            addLog({
              channel: 'summary',
              officerId: d.senderOfficer ? d.senderOfficer.id : null,
              sender: d.senderOfficer ? `${d.senderOfficer.slotLabel} ${d.senderOfficer.name}` : 'CIC通信管制',
              text: `【痛恨の誤認】司令官！？ 「${d.title}」は本物の味方からの要請でした！！ 偽無線扱いされて現場の信頼が急落しています！`,
              severity: 'urgent'
            });
            addAarEvent('bluff', '本物の要請を偽無線と誤認！', `正規要請「${d.title}」を偽無線と断定してしまった`, '司令官の誤認により要請者と前線の信頼が大きく傷ついた', d.senderOfficer ? d.senderOfficer.id : null);
            if (d.onReject) d.onReject(false);
          }
        } else if (action === 'verify') {
          // 裏取り待ちの間に決裁が既に処理・期限切れになっていた場合はゾンビログを防止
          if (!state.decisions.some(item => item.id === d.id)) return;
          state.metrics.crossChecks++;
          d.verifying = false;
          d.verified = true;
          d.expiresAt = Math.max(d.expiresAt, state.time + 15);
          d.intelNote = d.isFake
            ? '【裏取り完了：偽無線確定！】発信元・過去通信と不一致！ 今すぐ「🎯偽無線断定」で逆探知カウンターを実行できます！'
            : '【裏取り完了：正規要請と確認】発信元・過去通信に異常なし。安心して承認・却下を判断してください。';
          if (d.onVerify) d.onVerify();
        }
      });
    }

    // 委任レベルの切替（manual＝完全統制にしたら作戦中戻せない！ 性格別の人間的なリアクションつき）
    function setDelegation(domain, newMode) {
      const del = state.delegation[domain];
      if (!del || del.locked || del.mode === newMode) return false;
      del.mode = newMode;
      const off = del.officer;
      const oh = (off && off._h) || {};
      const isFemDel = window.CIC.Personnel && window.CIC.Personnel.isFemaleOfficer ? window.CIC.Personnel.isFemaleOfficer(off) : false;
      const isTopGrad = off && off.bio && off.bio.academy && off.bio.academy.includes('首席') && (oh.courage || 50) <= 45;
      const isElite = !off.isNepotismSon && oh.tactics >= 78 && oh.optimism >= 58;
      const isThinker = !off.isNepotismSon && !isTopGrad && oh.analysis >= 75 && (oh.reflex || 50) <= 45;
      const isRelax = !off.isNepotismSon && oh.optimism >= 72 && oh.analysis <= 52;

      if (newMode === 'manual') {
        del.locked = true;
        state.metrics.revokedAuthorities++;
        off.trust = Math.max(0, off.trust - 18);
        if (window.CIC.Audio) window.CIC.Audio.revokeAuthority();
        let manualText = `【権限剥奪】「${del.label}」を司令官の完全統制下に置きますか…私を信用できないということですね。（※この作戦中、委任へは戻せません）`;
        if (off.isNepotismSon) {
          manualText = `【権限剥奪】えーっ、ボクから「${del.label}」の権限を取り上げるんすか！？ 司令官ケチくさいっすよ、お父様に言いつけますからね！！（※この作戦中、委任へは戻せません）`;
        } else if (isTopGrad) {
          manualText = `【権限剥奪】あっ、了解しました……慎重に確認しながら、司令官のご指示に従います。（※この作戦中、委任へは戻せません）`;
        } else if (isElite) {
          manualText = isFemDel
            ? `【権限剥奪】私の手腕を疑われるのですか、司令官……？ 承知しました、ご指示通りに動きます。（※この作戦中、委任へは戻せません）`
            : `【権限剥奪】俺の手腕を疑うんですか、司令官……？ まあいい、ご指示通りに動きますよ。（※この作戦中、委任へは戻せません）`;
        } else if (isThinker) {
          manualText = `【権限剥奪】了解しました。司令官が直轄で判断されるなら、私は生データの精査に専念します。（※この作戦中、委任へは戻せません）`;
        } else if (isRelax) {
          manualText = `【権限剥奪】あれれ、俺あんまり信用されてないっすか〜？ ま、責任軽くなって楽ですけどね！（※この作戦中、委任へは戻せません）`;
        }
        addLog({
          channel: 'summary',
          officerId: off.id,
          sender: `${off.slotLabel} ${off.name}`,
          text: manualText,
          severity: 'warn'
        });
      } else if (newMode === 'delegate') {
        let delText = `【全権委任受領】了解しました！「${del.label}」は責任を持って捌いておきます司令官！`;
        if (off.isNepotismSon) {
          delText = `【全権委任受領】へへっ、ボクにお任せっすね司令官♪ 派手にやっちゃいますよ〜！`;
        } else if (isTopGrad) {
          delText = `【全権委任受領】僕を信じて任せてくださるんですか……！ 士官学校首席の名にかけて、必ず期待に応えます！`;
        } else if (isElite) {
          delText = isFemDel
            ? `【全権委任受領】お任せください司令官！ 「${del.label}」は私が完璧に捌いてみせます！`
            : `【全権委任受領】お任せください司令官！ 「${del.label}」は俺が完璧に捌いてみせますよ！`;
        } else if (isThinker) {
          delText = `【全権委任受領】私に任せていただけるなら、時間は少しかかりますが徹底的に裏を取ります。`;
        } else if (isRelax) {
          delText = `【全権委任受領】おっ、任せてもらえるんすか！ 細かいことは気にせずサクッと回しておきますね〜♪`;
        }
        addLog({
          channel: 'summary',
          officerId: off.id,
          sender: `${off.slotLabel} ${off.name}`,
          text: delText,
          severity: 'intel'
        });
      }
      return true;
    }

    function finishOperation(resultType) {
      if (state.finished) return;
      state.finished = true;
      state.paused = true;
      state.result = resultType;
      captureSnapshot();
    }

    // 称号＆名指揮官度スコア計算（民間人被害・誤射を厳格に評価！）
    function computeAarEvaluation() {
      const aliveUnits = state.units.filter(u => u.alive).length;
      const totalUnits = state.units.length;
      const baseWin = state.result === 'victory' ? 500 : (state.result === 'retreat' ? 150 : 50);
      const civPenalty = Math.round(state.civilianDamage * 22);
      const ffPenalty = state.friendlyFireCount * 450;
      const fakePenalty = state.fakeRadiosTricked * 300;
      const totalScore = Math.max(0,
        baseWin
        + state.scorePoints
        + aliveUnits * 80
        + state.fakeRadiosBlocked * 200
        - ffPenalty
        - fakePenalty
        - civPenalty
      );

      // ランク判定（民間人被害や誤射があると高ランクに上限キャップ！）
      const isWin = state.result === 'victory';
      let rank = 'D';
      if (isWin && totalScore >= 2600 && state.civilianDamage <= 15 && state.friendlyFireCount === 0 && state.fakeRadiosTricked === 0 && aliveUnits >= totalUnits - 1) {
        rank = 'S';
      } else if (isWin && totalScore >= 1900 && state.civilianDamage < 35 && state.friendlyFireCount <= 1) {
        rank = 'A';
      } else if (totalScore >= 1100 && state.civilianDamage < 70) {
        rank = 'B';
      } else if (totalScore >= 500 || isWin) {
        rank = 'C';
      }

      // プレイスタイルから称号を決定（全委任専用称号＆7〜8中隊対応＆直感・千里眼判定を改善！）
      const allDelegated = Object.values(state.delegation).every(d => d.mode === 'delegate');
      const totalManualActs = state.metrics.decisionsApproved + state.metrics.decisionsRejected + state.metrics.manualOrders + state.metrics.crossChecks;
      const allSurvived = aliveUnits === totalUnits;
      let title = '堅実なる戦術指揮官';
      let comment = '不完全な情報網の中で大きな破綻なく戦線を維持した。';

      if (allDelegated && totalManualActs === 0) {
        if (state.result === 'victory' && state.friendlyFireCount === 0 && allSurvived) {
          title = '人事の達人';
          comment = '完璧な人材配置により、司令官が一言も発することなく全中隊無傷で勝利！ 組織づくりこそ最高の戦術である。';
        } else if (state.result === 'victory' && (state.friendlyFireCount >= 2 || aliveUnits <= Math.max(2, totalUnits - 2))) {
          title = '節穴の御大';
          comment = '全てを部下に丸投げし、誤射と犠牲の山の上で勝利を手にした。もう少し現場を見てやってくれ……。';
        } else if (state.result === 'victory') {
          title = '置き物司令官（笑）';
          comment = 'コーヒーを飲んでいる間に部下が作戦を終わらせてくれた。人選が良かったのか、ただ運が良かったのか。';
        } else {
          title = '丸投げの惨劇';
          comment = '権限を丸投げしたまま指揮所が陥落。司令官の椅子は飾りではない。';
        }
      } else if (state.friendlyFireCount >= 1 || state.fakeRadiosTricked >= 1) {
        title = '誤報に踊る迷将';
        comment = '敵の偽無線や誤報を鵜呑みにし、痛恨の誤射や戦線混乱を招いた。次回は裏取りと閻魔帳の活用が急務だ。';
      } else if (state.fakeRadiosBlocked >= 1 && (rank === 'S' || rank === 'A')) {
        if (state.metrics.crossChecks >= 2) {
          title = '千里眼の知将';
          comment = '断片的なセンサー情報と裏取り照合を駆使し、敵の偽無線と誇張報告を鮮やかに見抜いた名指揮官。';
        } else {
          title = '直感の鬼才';
          comment = '裏取りに頼らず、違和感と鋭い観察眼だけで敵の偽無線を即座に見抜いた恐るべき直感派司令官。';
        }
      } else if (stage.code === 'OP-06' && state.result === 'victory' && rank === 'S') {
        title = '首都の守護神';
        comment = '敵主力機甲軍団の総攻撃を完璧に跳ね返し、首都防衛を成し遂げた救国の英雄。';
      } else if (state.metrics.revokedAuthorities >= 2) {
        title = '剛腕のワンマン司令';
        comment = '部下から権限を取り上げ、自らの手で戦場を抱え込んだ孤高の司令官。現場の信頼ケアが今後の課題。';
      } else if (state.civilianDamage >= 35) {
        title = '冷徹なるリアリスト';
        comment = '民間人被害を顧みず戦術目標を優先した。軍団内では賛否が分かれ、上層部からの風当たりが強い。';
      } else if (state.result === 'victory' && allSurvived && state.metrics.revokedAuthorities === 0) {
        title = '信頼の組織管理者';
        comment = '本部参謀と現場部隊長を巧みに使いこなし、全中隊を温存して勝利を掴み取った理想のCIC司令官。';
      } else if (state.result === 'victory' && state.enemyKills >= 25 && rank === 'S') {
        title = '鉄壁の戦術指揮官';
        comment = '圧倒的な敵波状攻撃を誤射ゼロでことごとく撃破し、完璧な防衛戦を展開した。';
      } else if (state.result === 'retreat') {
        title = '損切りの現実主義者';
        comment = '無理な玉砕を避け、部下と装備を温存して撤退を決断した。戦況は悪化するが、次戦への布石は残した。';
      }

      // プロパガンダ優勢度（大本営発表！）
      const propagandaPct = state.result === 'victory' ? 84 : 68;

      return {
        totalScore: totalScore,
        rank: rank,
        title: title,
        comment: comment,
        aliveUnits: aliveUnits,
        propagandaPct: propagandaPct
      };
    }

    // 初期ログと政治イベント開始アナウンス
    // 前作戦のインターミッション記録（人事査定・上層部評価・配置転換・予算の使いみち）を冒頭ログへ出力！
    if (campaign && Array.isArray(campaign.pendingIntermissionLogs) && campaign.pendingIntermissionLogs.length > 0) {
      campaign.pendingIntermissionLogs.forEach((imLine) => {
        addLog({
          channel: 'summary',
          sender: 'インターミッション記録',
          text: imLine,
          severity: 'intel'
        });
      });
      campaign.pendingIntermissionLogs = [];
    }

    // 直前のインターミッションで実施した福利厚生・ケア施策への「戦場での喜びの1行雑談」を予約！
    if (campaign && Array.isArray(campaign.recentWelfareKeys) && campaign.recentWelfareKeys.length > 0) {
      const welKey = campaign.recentWelfareKeys[0];
      campaign.recentWelfareKeys = [];
      const isFemW = (o) => window.CIC.Personnel && window.CIC.Personnel.isFemaleOfficer ? window.CIC.Personnel.isFemaleOfficer(o) : false;
      const isFieldGradeW = (o) => o && (o.rank === '少佐' || o.rank === '中佐' || o.rank === '大佐');
      const allActiveW = state.units.map(u => ({ off: u.officer, unitId: u.id })).concat(state.hqOfficers.map(o => ({ off: o, unitId: null })));
      let targetPick = null;
      let welLine = '';
      if (welKey === 'meal') {
        targetPick = allActiveW.find(x => x.off._h && x.off._h.optimism >= 65) || allActiveW[0];
        welLine = `昨日の特上レーション＆懇親会、最高でした司令官！ おかげで今日は気合満タンっすよ！`;
      } else if (welKey === 'roof') {
        targetPick = state.units.length > 0 ? { off: state.units[0].officer, unitId: state.units[0].id } : allActiveW[0];
        welLine = `兵舎の雨漏りが直って久々にぐっすり眠れました！ 前線の士気も上々です司令官！`;
      } else if (welKey === 'coffee') {
        const hqP = state.hqOfficers.find(o => o.slotId === 'intel') || state.hqOfficers[0];
        targetPick = hqP ? { off: hqP, unitId: null } : allActiveW[0];
        welLine = `司令室の新しい高級コーヒー、香りが最高ですね……おかげで今作戦も解析が捗ります司令官。`;
      } else if (welKey === 'junior') {
        targetPick = allActiveW.find(x => !isFieldGradeW(x.off) || (x.off.age || 32) <= 35) || allActiveW[0];
        welLine = `若手向けの特別手当、ありがとうございます司令官！ 期待に応えられるよう張り切っていきます！`;
      } else if (welKey === 'senior') {
        targetPick = allActiveW.find(x => isFieldGradeW(x.off) || (x.off.age || 32) >= 38) || allActiveW[0];
        welLine = `先日の幹部懇親会、良い席でしたな司令官。我々ベテランも若手に負けていられませんな！`;
      } else if (welKey === 'women') {
        targetPick = allActiveW.find(x => isFemW(x.off)) || allActiveW[0];
        welLine = `駐屯地の衛生・休憩設備の改善、本当に助かりました司令官。お心遣いに感謝します！`;
      }
      if (targetPick && welLine) {
        state.pendingDialogues.push({
          at: 21 + Math.floor(Math.random() * 10),
          off: targetPick.off,
          unitId: targetPick.unitId,
          text: welLine,
          sev: 'intel'
        });
      }
    }

    addLog({
      channel: 'summary',
      sender: '上層部ブリーフィング',
      text: `【${stage.name} 開始】${stage.premiseText}`,
      severity: 'intel'
    });
    if (stage.politicalRule === 'nepotism') {
      const son = hqMap.fire;
      addLog({
        channel: 'summary',
        officerId: son.id,
        sender: `ご子息 ${son.name}`,
        text: `「お父様（国防大臣）から現場を見てこいと言われまして〜！ 砲撃とか派手でカッコいいからボクに一任してくださいよ司令官♪」`,
        severity: 'warn'
      });
    } else if (stage.politicalRule === 'fuel_crisis') {
      const highFuelCount = state.units.filter(u => u.classId === 'tank' || u.classId === 'artillery').length;
      if (highFuelCount > 0) {
        state.politicalPenalty += highFuelCount * 120;
        addLog({
          channel: 'summary',
          sender: '新政権・広報局',
          text: `【燃料節約令】「国民の生活が大事」キャンペーン中につき、燃料大消費中隊（戦車・自走砲）${highFuelCount}隊の出撃に対し予算 -${highFuelCount * 120} Cr のペナルティを科します！`,
          severity: 'warn'
        });
        const fuelVictim = state.units.find(u => u.classId === 'tank' || u.classId === 'artillery') || state.units[0];
        if (fuelVictim) {
          const fvFem = window.CIC.Personnel && window.CIC.Personnel.isFemaleOfficer ? window.CIC.Personnel.isFemaleOfficer(fuelVictim.officer) : false;
          state.pendingDialogues.push({
            at: 2.5,
            off: fuelVictim.officer,
            unitId: fuelVictim.id,
            text: fvFem
              ? `はぁ！？ 戦車を出しただけで罰金ですって！？ 「国民の生活が大事」なら真っ先に敵戦車を止めさせてください！！`
              : `はぁ！？ 戦車出しただけで罰金だぁ！？ 「国民の生活が大事」なら真っ先に敵戦車を止めさせろや！！`,
            sev: 'urgent'
          });
          // 無実のチャラい楽観派または規律派が結果的に新政権を庇うようなノイズを挟む（内通者カモフラージュ）
          const fuelNoiseOff = state.units.find(u => u.id !== fuelVictim.id && (u.officer.moleLevel || 0) === 0 && !u.officer.isNepotismSon && u.officer._h && u.officer._h.optimism >= 72 && u.officer._h.analysis <= 55);
          if (fuelNoiseOff) {
            state.pendingDialogues.push({
              at: 5.0,
              off: fuelNoiseOff.officer,
              unitId: fuelNoiseOff.id,
              text: `まあまあ、新政権の『軍人向け減税』が通ればトントンっすよ！ ここはエコ運転で乗り切りましょうよ〜！`,
              sev: 'intel'
            });
          }
        }
      } else {
        addLog({
          channel: 'summary',
          officerId: hqMap.ops.id,
          sender: `作戦参謀 ${hqMap.ops.name}`,
          text: `見事な事前対応です司令官！ 燃料大消費部隊を外した省エネ編成のおかげで、新政権の罰金ペナルティは0 Crで済みました！`,
          severity: 'intel'
        });
      }
    } else if (stage.politicalRule === 'pacifism') {
      addLog({
        channel: 'summary',
        sender: '新政権・人道委員会',
        text: `【人命重視方針】敵兵への過剰殺傷を厳禁する。砲撃支援の使用は厳罰対象となる！`,
        severity: 'urgent'
      });
      if (state.units[0]) {
        const u0Fem = window.CIC.Personnel && window.CIC.Personnel.isFemaleOfficer ? window.CIC.Personnel.isFemaleOfficer(state.units[0].officer) : false;
        state.pendingDialogues.push({
          at: 2.5,
          off: state.units[0].officer,
          unitId: state.units[0].id,
          text: u0Fem
            ? `砲撃禁止でどうやって敵機甲師団を止めろと言うんですか！？ 新政権の連中、現場に死ねと言っているのと同じですよ！！`
            : `砲撃禁止でどうやって敵機甲師団を止めろってんだ！？ 新政権の連中、現場に死ねって言ってるのと同じだぞ！！`,
          sev: 'urgent'
        });
        const pacNoise = state.hqOfficers.find(o => (o.moleLevel || 0) === 0 && !o.isNepotismSon && o._h && o._h.autonomy <= 45 && o._h.analysis >= 62);
        if (pacNoise) {
          state.usedBanterIds.add('banter_noise_civilian_control');
          state.pendingDialogues.push({
            at: 5.0,
            off: pacNoise,
            unitId: null,
            text: `気持ちは分かりますが、我々は文民統制下の軍人です。正式な通達ですので、無断での砲撃支援は控えましょう……。`,
            sev: 'intel'
          });
        }
      }
    } else if (stage.politicalRule === 'all_out') {
      addLog({
        channel: 'summary',
        sender: '統合幕僚長（緊急暗号電）',
        text: `【全制約撤廃】隣国出身の新政権首班と侵攻軍の直接リンクが発覚、業務委託リモート閣僚は不可抗力条項で全員音信不通！ 政府機能麻痺につき一切の政治制約を解除、予備砲弾+4・予備隊+1を全解放する！ 首都を守り抜け！！`,
        severity: 'urgent'
      });
      // OP-05防諜査問で冤罪告発されたHQ参謀は、OP-06で権限委任を完全拒否（手動強制・ロック）
      Object.keys(state.delegation).forEach((domKey) => {
        const del = state.delegation[domKey];
        if (del && del.officer && del.officer.falseAccused) {
          del.mode = 'manual';
          del.locked = true;
          addLog({
            channel: 'summary',
            officerId: del.officer.id,
            sender: `${del.officer.slotLabel} ${del.officer.name}`,
            text: `【冤罪抗議・業務ボイコット】司令官、私を内通者扱いした責任は取っていただきます。「${del.label}」の委任決裁は一切拒否します。すべてご自身の手でどうぞ！（※統制固定）`,
            severity: 'urgent',
            skipClip: true
          });
        }
      });
    }
    captureSnapshot();

    return {
      SECTORS: SECTORS,
      ROUTES: ROUTES,
      state: state,
      formatTime: formatTime,
      update: update,
      issueUnitOrder: issueUnitOrder,
      issueSitrep: issueSitrep,
      issueReconfirm: issueReconfirm,
      issuePastLogCheck: issuePastLogCheck,
      issueArtillery: issueArtillery,
      issueRecon: issueRecon,
      issueEccm: issueEccm,
      issueReserve: issueReserve,
      resolveDecision: resolveDecision,
      setDelegation: setDelegation,
      finishOperation: finishOperation,
      computeAarEvaluation: computeAarEvaluation
    };
  }

  return {
    createSimulation: createSimulation
  };
})();
