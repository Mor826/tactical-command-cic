// localStorage による共有閻魔帳＆キャンペーンセーブ管理
window.CIC = window.CIC || {};

window.CIC.Storage = (function () {
  const KEY_ENMA = 'tactical_command_cic_shared_enma_v1';
  const KEY_SAVE = 'tactical_command_cic_campaign_save_v1';
  const KEY_RANKING = 'tactical_command_cic_rankings_v1';
  const KEY_HARD_UNLOCKED = 'tactical_command_cic_hard_unlocked_v1';
  const KEY_ARCHIVE_UNLOCKED = 'tactical_command_cic_archive_unlocked_v1';
  const KEY_ARCHIVE_CLEARANCE = 'tactical_command_cic_archive_clearance_v1';
  const KEY_CLEAR_COUNT = 'tactical_command_cic_clear_count_v1';
  const SAVE_SCHEMA_VERSION = 2;

  // アーケード風総合スコアランキングの初期ライバル記録（厳格化後のスコア帯に整合）
  const DEFAULT_RANKINGS = [
    { id: 'def_1', callsign: 'VALKYRIE', score: 34800, difficulty: 'NORMAL', grandTitle: '伝説の千里眼・救国の名将', statsText: '統94/知92/仁96', wins: 6, ff: 0, date: '2026-01-20', isDefault: true },
    { id: 'def_2', callsign: 'IRON-FOX', score: 29600, difficulty: 'NORMAL', grandTitle: '伝説の千里眼・救国の名将', statsText: '統88/知85/人82', wins: 6, ff: 0, date: '2026-01-16', isDefault: true },
    { id: 'def_3', callsign: 'CIC-ZERO', score: 24200, difficulty: 'NORMAL', grandTitle: '不屈の戦術指揮官', statsText: '統82/知78/政74', wins: 5, ff: 1, date: '2026-01-12', isDefault: true },
    { id: 'def_4', callsign: 'AEGIS-HQ', score: 19500, difficulty: 'EASY', grandTitle: '歴戦のCIC司令官', statsText: '統70/知68/仁70', wins: 5, ff: 2, date: '2026-01-08', isDefault: true },
    { id: 'def_5', callsign: 'ROOKIE01', score: 14800, difficulty: 'EASY', grandTitle: '混沌の司令室・問題児たちの守護神', statsText: '統58/人64/政52', wins: 4, ff: 5, date: '2026-01-04', isDefault: true }
  ];

  function isHardUnlocked() {
    try {
      if (localStorage.getItem(KEY_HARD_UNLOCKED) === '1') return true;
      // 既にプレイヤーのランキング記録が1件でもあればクリア済みとして自動解放
      const list = getRankings();
      return list.some(r => !r.isDefault);
    } catch (e) {
      return false;
    }
  }

  function unlockHardMode() {
    try {
      localStorage.setItem(KEY_HARD_UNLOCKED, '1');
    } catch (e) { /* ignore */ }
  }

  function getClearCount() {
    try {
      const n = parseInt(localStorage.getItem(KEY_CLEAR_COUNT) || '0', 10);
      const rkCount = getRankings().filter(r => r && !r.isDefault).length;
      return Math.max(Number.isNaN(n) ? 0 : n, rkCount);
    } catch (e) {
      return 0;
    }
  }

  function incrementClearCount() {
    const next = getClearCount() + 1;
    try {
      localStorage.setItem(KEY_CLEAR_COUNT, String(next));
    } catch (e) { /* ignore */ }
    return next;
  }

  function getArchiveClearance() {
    let lv = 0;
    try {
      const saved = parseInt(localStorage.getItem(KEY_ARCHIVE_CLEARANCE) || '0', 10);
      if (!Number.isNaN(saved) && saved > lv) lv = saved;
      if (localStorage.getItem(KEY_ARCHIVE_UNLOCKED) === '1') lv = Math.max(lv, 3);
      const list = getRankings();
      list.forEach(r => {
        if (r && !r.isDefault) {
          const d = String(r.difficulty || '').toUpperCase();
          if (d === 'HARD') lv = Math.max(lv, 3);
          else if (d === 'NORMAL') lv = Math.max(lv, 2);
          else if (d === 'EASY') lv = Math.max(lv, 1);
        }
      });
    } catch (e) { /* ignore */ }
    const baseLv = Math.max(0, Math.min(3, lv));
    let bonus = 0;
    try {
      if (baseLv >= 1 && localStorage.getItem('cic_rank_submitted') === '1') bonus = 1;
    } catch (e) { /* ignore */ }
    const res = Math.min(3, baseLv + bonus);
    if (res >= 1) syncMultiverseCic(true, baseLv >= 3);
    return res;
  }

  function markCicRanked() {
    try {
      localStorage.setItem('cic_rank_submitted', '1');
      const key = 'mor826_multiverse_v1';
      const empty = { taisei: { cleared: false, ritsuryo: false }, td: { cleared: false, hard: false }, cic: { cleared: false, hard: false } };
      const raw = localStorage.getItem(key);
      const st = raw ? Object.assign({}, empty, JSON.parse(raw)) : empty;
      st.cic = Object.assign({ cleared: false, hard: false }, st.cic, { ranked: true, updatedAt: Date.now() });
      localStorage.setItem(key, JSON.stringify(st));
    } catch (e) { /* ignore */ }
  }

  function isCicRanked() {
    try { return localStorage.getItem('cic_rank_submitted') === '1'; } catch (e) { return false; }
  }

  function syncMultiverseCic(cleared, hard) {
    if (!cleared) return;
    try {
      const key = 'mor826_multiverse_v1';
      const empty = { taisei: { cleared: false, ritsuryo: false }, td: { cleared: false, hard: false }, cic: { cleared: false, hard: false } };
      const raw = localStorage.getItem(key);
      const st = raw ? Object.assign({}, empty, JSON.parse(raw)) : empty;
      st.cic = Object.assign({ cleared: false, hard: false }, st.cic, {
        cleared: true,
        hard: Boolean((st.cic && st.cic.hard) || hard),
        updatedAt: Date.now()
      });
      localStorage.setItem(key, JSON.stringify(st));
    } catch (e) { /* ignore */ }
  }

  function grantArchiveClearance(level) {
    const next = Math.max(getArchiveClearance(), Math.max(0, Math.min(3, Number(level) || 0)));
    try {
      localStorage.setItem(KEY_ARCHIVE_CLEARANCE, String(next));
      if (next >= 3) localStorage.setItem(KEY_ARCHIVE_UNLOCKED, '1');
      if (next >= 1) syncMultiverseCic(true, next >= 3);
    } catch (e) { /* ignore */ }
    return next;
  }

  function isArchiveUnlocked() {
    return getArchiveClearance() >= 1;
  }

  function unlockArchive() {
    grantArchiveClearance(3);
  }

  function getRankings() {
    try {
      const raw = localStorage.getItem(KEY_RANKING);
      const list = raw ? JSON.parse(raw) : DEFAULT_RANKINGS.slice();
      if (!Array.isArray(list) || list.length === 0) return DEFAULT_RANKINGS.slice();
      return list.sort((a, b) => b.score - a.score);
    } catch (e) {
      return DEFAULT_RANKINGS.slice();
    }
  }

  function addRankingEntry(callsign, summary) {
    const clean = (callsign || 'COMMANDER').toUpperCase().replace(/[^A-Z0-9\-_]/g, '').slice(0, 10) || 'COMMANDER';
    const d = new Date();
    const dateStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const cs = summary.commanderStats || null;
    const statsText = cs
      ? `統${cs.leadership}/知${cs.intelligence}/人${cs.hr}/政${cs.politics}/望${cs.charisma}/仁${cs.benevolence}`
      : '—';
    const entry = {
      id: 'rk_' + Date.now() + '_' + Math.floor(Math.random() * 1000),
      callsign: clean,
      score: Math.round(summary.finalScore || 0),
      difficulty: summary.diffLabel || 'NORMAL',
      grandTitle: summary.grandTitle || '歴戦のCIC司令官',
      statsText: statsText,
      wins: summary.wins || 0,
      ff: summary.totalFF || 0,
      date: dateStr,
      isDefault: false
    };
    const list = getRankings();
    list.push(entry);
    list.sort((a, b) => b.score - a.score);
    const trimmed = list.slice(0, 20);
    try {
      localStorage.setItem(KEY_RANKING, JSON.stringify(trimmed));
    } catch (e) { /* ignore */ }
    return { entry: entry, list: trimmed };
  }

  // 共有閻魔帳（キャラ名をキーに全周回でメモ・付箋・評価を共有！）
  function loadSharedEnma() {
    try {
      const raw = localStorage.getItem(KEY_ENMA);
      return raw ? JSON.parse(raw) : {};
    } catch (e) {
      return {};
    }
  }

  function saveSharedEnma(map) {
    try {
      localStorage.setItem(KEY_ENMA, JSON.stringify(map || {}));
    } catch (e) {
      // ignore quota errors
    }
  }

  // 特定キャラの閻魔帳ノートを共有ストレージへ保存
  function syncOfficerNoteToShared(officer) {
    if (!officer || !officer.name) return;
    const map = loadSharedEnma();
    map[officer.name] = {
      tags: Array.isArray(officer.notes.tags) ? officer.notes.tags.slice() : [],
      rating: officer.notes.rating || 0,
      memo: officer.notes.memo || ''
    };
    saveSharedEnma(map);
  }

  // ロスター全員へ共有閻魔帳のメモを適用（ニューゲーム時はHARDランダム内通者汚染を防ぐため mole_suspect タグのみ自動リセット）
  function applySharedEnmaToRoster(roster, isNewGame) {
    if (!roster) return;
    const map = loadSharedEnma();
    const all = [].concat(roster.fieldOfficers || [], roster.hqOfficers || [], roster.pool || []);
    let mapChanged = false;
    all.forEach((o) => {
      if (map[o.name]) {
        let tags = Array.isArray(map[o.name].tags) ? map[o.name].tags.slice() : [];
        if (isNewGame && tags.includes('mole_suspect')) {
          tags = tags.filter(t => t !== 'mole_suspect');
          map[o.name].tags = tags;
          mapChanged = true;
        }
        o.notes = {
          tags: tags,
          rating: map[o.name].rating || 0,
          memo: map[o.name].memo || ''
        };
      }
    });
    if (mapChanged) saveSharedEnma(map);
  }

  // キャンペーンセーブ（関数は除外してJSON化）
  function saveCampaign(camp) {
    if (!camp) return;
    try {
      const data = {
        schemaVersion: SAVE_SCHEMA_VERSION,
        savedAt: new Date().toLocaleString('ja-JP'),
        difficulty: camp.difficulty || 'normal',
        stageIndex: camp.stageIndex,
        budget: camp.budget,
        hqFavor: camp.hqFavor !== undefined ? camp.hqFavor : 75,
        propagandaAdvantage: camp.propagandaAdvantage,
        realAdvantage: camp.realAdvantage,
        maxFieldSlots: camp.maxFieldSlots || 6,
        unitTiers: camp.unitTiers || {},
        stashedFireOfficer: camp.stashedFireOfficer || null,
        upgrades: camp.upgrades,
        roster: camp.roster,
        promotionSlots: camp.promotionSlots,
        welfareUsed: camp.welfareUsed,
        appraisalStats: camp.appraisalStats || null,
        moleBonusScore: camp.moleBonusScore || 0,
        seenBanterIds: camp.seenBanterIds || [],
        pendingIntermissionLogs: camp.pendingIntermissionLogs || [],
        relations: camp.relations || {},
        dialogueLevels: camp.dialogueLevels || {},
        recentWelfareKeys: camp.recentWelfareKeys || [],
        intelClips: camp.intelClips || {},
        pendingInquisition: !!camp.pendingInquisition,
        inquisitionDone: !!camp.inquisitionDone,
        history: camp.history
      };
      localStorage.setItem(KEY_SAVE, JSON.stringify(data));
    } catch (e) {
      // ignore
    }
  }

  function hasCampaignSave() {
    try {
      return !!localStorage.getItem(KEY_SAVE);
    } catch (e) {
      return false;
    }
  }

  // 旧バージョンのセーブデータを安全に最新スキーマへ補完するマイグレーション
  function migrateCampaignData(data) {
    if (!data || typeof data !== 'object') return null;
    const ver = Number(data.schemaVersion) || 1;
    if (ver < 2) {
      data.difficulty = data.difficulty || 'normal';
      data.hqFavor = data.hqFavor !== undefined ? data.hqFavor : 75;
      data.maxFieldSlots = data.maxFieldSlots || 6;
      data.unitTiers = data.unitTiers || {};
      data.seenBanterIds = Array.isArray(data.seenBanterIds) ? data.seenBanterIds : [];
      data.pendingIntermissionLogs = Array.isArray(data.pendingIntermissionLogs) ? data.pendingIntermissionLogs : [];
      data.relations = data.relations || {};
      data.dialogueLevels = data.dialogueLevels || {};
      data.recentWelfareKeys = Array.isArray(data.recentWelfareKeys) ? data.recentWelfareKeys : [];
      data.intelClips = data.intelClips || {};
      data.history = Array.isArray(data.history) ? data.history : [];
      data.schemaVersion = SAVE_SCHEMA_VERSION;
    }
    return data;
  }

  function loadCampaign() {
    try {
      const raw = localStorage.getItem(KEY_SAVE);
      if (!raw) return null;
      const data = migrateCampaignData(JSON.parse(raw));
      if (!data) return null;
      data.petitions = [];
      applySharedEnmaToRoster(data.roster);
      return data;
    } catch (e) {
      return null;
    }
  }

  function clearCampaignSave() {
    try {
      localStorage.removeItem(KEY_SAVE);
    } catch (e) {
      // ignore
    }
  }

  // キャンペーン・共有閻魔帳・ランキング・HARD解放をまとめたJSONバックアップ出力
  function exportBackupJson() {
    const payload = {
      app: 'TACTICAL_COMMAND_CIC',
      version: 1,
      exportedAt: new Date().toISOString(),
      enma: loadSharedEnma(),
      save: null,
      rankings: null,
      hardUnlocked: isHardUnlocked(),
      archiveUnlocked: getArchiveClearance() >= 3,
      archiveClearance: getArchiveClearance(),
      clearCount: getClearCount()
    };
    try {
      const rawSave = localStorage.getItem(KEY_SAVE);
      if (rawSave) payload.save = JSON.parse(rawSave);
      const rawRank = localStorage.getItem(KEY_RANKING);
      if (rawRank) payload.rankings = JSON.parse(rawRank);
    } catch (e) { /* ignore */ }
    return JSON.stringify(payload, null, 2);
  }

  // JSONバックアップからの安全復元
  function importBackupJson(jsonText) {
    try {
      const data = JSON.parse(jsonText);
      if (!data || data.app !== 'TACTICAL_COMMAND_CIC') {
        return { ok: false, error: 'TACTICAL COMMAND: CIC のバックアップファイルではありません。' };
      }
      if (data.enma && typeof data.enma === 'object') {
        localStorage.setItem(KEY_ENMA, JSON.stringify(data.enma));
      }
      if (data.save && typeof data.save === 'object') {
        localStorage.setItem(KEY_SAVE, JSON.stringify(data.save));
      }
      if (Array.isArray(data.rankings)) {
        localStorage.setItem(KEY_RANKING, JSON.stringify(data.rankings));
      }
      if (data.hardUnlocked) {
        localStorage.setItem(KEY_HARD_UNLOCKED, '1');
      }
      if (data.archiveUnlocked) {
        localStorage.setItem(KEY_ARCHIVE_UNLOCKED, '1');
      }
      if (typeof data.archiveClearance === 'number' && data.archiveClearance > 0) {
        grantArchiveClearance(data.archiveClearance);
      }
      if (typeof data.clearCount === 'number' && data.clearCount > 0) {
        const merged = Math.max(getClearCount(), Math.floor(data.clearCount));
        localStorage.setItem(KEY_CLEAR_COUNT, String(merged));
      }
      return { ok: true };
    } catch (e) {
      return { ok: false, error: 'JSONファイルの読み込みに失敗しました。ファイル形式を確認してください。' };
    }
  }

  // 3作品横断マルチバース進捗の読み取り（archive.js 動的ロード前でもタイトルバッジ表示可能にする）
  function getMultiverseState() {
    const empty = { taisei: { cleared: false, ritsuryo: false }, td: { cleared: false, hard: false }, cic: { cleared: false, hard: false } };
    try {
      const sp = new URLSearchParams(window.location.search);
      if (sp.get('debug') === '1' || sp.get('multiverse') === 'all') {
        return {
          taisei: { cleared: true, ritsuryo: true },
          td: { cleared: true, hard: true },
          cic: { cleared: true, hard: true },
          allCleared: true,
          debug: true
        };
      }
    } catch (e) { /* ignore */ }
    try {
      const raw = localStorage.getItem('mor826_multiverse_v1');
      if (!raw) return Object.assign({}, empty, { allCleared: false, debug: false });
      const p = JSON.parse(raw);
      const st = {
        taisei: Object.assign({ cleared: false, ritsuryo: false }, p && p.taisei),
        td: Object.assign({ cleared: false, hard: false }, p && p.td),
        cic: Object.assign({ cleared: false, hard: false }, p && p.cic)
      };
      return Object.assign({}, st, { allCleared: Boolean(st.taisei.cleared && st.td.cleared && st.cic.cleared), debug: false });
    } catch (e) {
      return Object.assign({}, empty, { allCleared: false, debug: false });
    }
  }

  function renderMultiverseBadgeHtml() {
    const mv = getMultiverseState();
    const pill = (ok, star, label, color) => {
      const bg = ok ? (star ? 'rgba(234,179,8,0.22)' : 'rgba(56,189,248,0.16)') : 'rgba(30,41,59,0.7)';
      const bd = ok ? (star ? '#eab308' : color) : '#475569';
      const tx = ok ? (star ? '#fef08a' : '#e2e8f0') : '#64748b';
      return `<span style="display:inline-block;padding:2px 8px;border-radius:999px;border:1px solid ${bd};background:${bg};color:${tx};font-size:11px;font-weight:700;">${ok ? (star ? '★' : '✓') : '○'} ${label}</span>`;
    };
    const titleTag = mv.allCleared
      ? `<span style="display:inline-block;padding:2px 9px;border-radius:999px;border:1px solid #f59e0b;background:linear-gradient(90deg,rgba(180,83,9,0.45),rgba(126,34,206,0.45));color:#fef08a;font-size:11px;font-weight:700;">🌌 三世界線・統治OS観測者（全踏破）</span>`
      : '';
    return `
      <div style="display:flex;align-items:center;justify-content:center;gap:6px;flex-wrap:wrap;margin-bottom:6px;">
        <span style="font-size:11px;color:#94a3b8;font-weight:700;">🌐 三部作踏破：</span>
        ${pill(mv.taisei.cleared, mv.taisei.ritsuryo, '1840分岐 [ERE]', '#f472b6')}
        ${pill(mv.td.cleared, mv.td.hard, '世界線B [JPN]', '#38bdf8')}
        ${pill(mv.cic.cleared, mv.cic.hard, '世界線C [CIC]', '#c084fc')}
        ${titleTag}
      </div>
    `;
  }

  return {
    loadSharedEnma: loadSharedEnma,
    saveSharedEnma: saveSharedEnma,
    syncOfficerNoteToShared: syncOfficerNoteToShared,
    applySharedEnmaToRoster: applySharedEnmaToRoster,
    saveCampaign: saveCampaign,
    hasCampaignSave: hasCampaignSave,
    loadCampaign: loadCampaign,
    clearCampaignSave: clearCampaignSave,
    getRankings: getRankings,
    addRankingEntry: addRankingEntry,
    isHardUnlocked: isHardUnlocked,
    unlockHardMode: unlockHardMode,
    isArchiveUnlocked: isArchiveUnlocked,
    unlockArchive: unlockArchive,
    getArchiveClearance: getArchiveClearance,
    grantArchiveClearance: grantArchiveClearance,
    markCicRanked: markCicRanked,
    isCicRanked: isCicRanked,
    getClearCount: getClearCount,
    incrementClearCount: incrementClearCount,
    getMultiverseState: getMultiverseState,
    renderMultiverseBadgeHtml: renderMultiverseBadgeHtml,
    exportBackupJson: exportBackupJson,
    importBackupJson: importBackupJson
  };
})();
