// メイン制御・UIバインディング・顔グラ・閻魔帳・AARリプレイ・インターミッション
window.CIC = window.CIC || {};

(function () {
  // HTML特殊文字のエスケープ（オンライン番付・閻魔帳メモ等のXSS対策）
  function escapeHtml(str) {
    return String(str === undefined || str === null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  let campaign = null;
  let sim = null;
  let logTab = 'all';
  let hoverPos = null;
  let lastFrame = 0;
  let uiAccum = 0;
  let currentEnmaOfficer = null;
  let tempRating = 0;
  let aarViewMode = 'overlay';
  let lastRenderedLogKey = '';
  let imTab = 'budget';
  let swapSelectedId = null;
  let galleryTab = 'core';
  let galleryRoster = null;
  let appraisalCandidates = [];
  let appraisalGrades = {};
  let appraisalAdvisorId = null;
  let currentAdvice = { summary: '', byId: {} };

  const els = {
    canvas: document.getElementById('tacticalCanvas'),
    aarCanvas: document.getElementById('aarCanvas'),
    uiStageTitle: document.getElementById('uiStageTitle'),
    uiStagePremise: document.getElementById('uiStagePremise'),
    uiTime: document.getElementById('uiTime'),
    uiHqHp: document.getElementById('uiHqHp'),
    uiHqGuard: document.getElementById('uiHqGuard'),
    uiCivDmg: document.getElementById('uiCivDmg'),
    uiRepKills: document.getElementById('uiRepKills'),
    uiExpEnemies: document.getElementById('uiExpEnemies'),
    uiAmmo: document.getElementById('uiAmmo'),
    uiReserve: document.getElementById('uiReserve'),
    uiDecCount: document.getElementById('uiDecCount'),
    uiQueueText: document.getElementById('uiQueueText'),
    uiQueueFill: document.getElementById('uiQueueFill'),
    uiQueueLen: document.getElementById('uiQueueLen'),
    uiSelectedHint: document.getElementById('uiSelectedHint'),
    decisionList: document.getElementById('decisionList'),
    hqList: document.getElementById('hqList'),
    logList: document.getElementById('logList'),
    unitDock: document.getElementById('unitDock'),
    btnPause: document.getElementById('btnPause'),
    btnSpeed: document.getElementById('btnSpeed'),
    btnHelp: document.getElementById('btnHelp'),
    btnDebugLog: document.getElementById('btnDebugLog'),
    btnTitle: document.getElementById('btnTitle'),
    btnBgm: document.getElementById('btnBgm'),
    btnMute: document.getElementById('btnMute'),
    btnRetreat: document.getElementById('btnRetreat'),
    titleOverlay: document.getElementById('titleOverlay'),
    titleHiScore: document.getElementById('titleHiScore'),
    btnTitleNew: document.getElementById('btnTitleNew'),
    btnTitleLoad: document.getElementById('btnTitleLoad'),
    btnTitleRanking: document.getElementById('btnTitleRanking'),
    btnTitleGallery: document.getElementById('btnTitleGallery'),
    btnTitleHelp: document.getElementById('btnTitleHelp'),
    titleSaveInfo: document.getElementById('titleSaveInfo'),
    rankingOverlay: document.getElementById('rankingOverlay'),
    rankingTableBody: document.getElementById('rankingTableBody'),
    btnCloseRanking: document.getElementById('btnCloseRanking'),
    galleryOverlay: document.getElementById('galleryOverlay'),
    galleryGrid: document.getElementById('galleryGrid'),
    btnCloseGallery: document.getElementById('btnCloseGallery'),
    btnArtillery: document.getElementById('btnArtillery'),
    btnRecon: document.getElementById('btnRecon'),
    btnEccm: document.getElementById('btnEccm'),
    btnReserve: document.getElementById('btnReserve'),
    btnMoveAdvance: document.getElementById('btnMoveAdvance'),
    btnMoveDefend: document.getElementById('btnMoveDefend'),
    btnMoveRetreat: document.getElementById('btnMoveRetreat'),
    briefingOverlay: document.getElementById('briefingOverlay'),
    briefTitle: document.getElementById('briefTitle'),
    briefSummary: document.getElementById('briefSummary'),
    briefDialogues: document.getElementById('briefDialogues'),
    briefGoal: document.getElementById('briefGoal'),
    briefPremise: document.getElementById('briefPremise'),
    btnStartOp: document.getElementById('btnStartOp'),
    tacticalPopupOverlay: document.getElementById('tacticalPopupOverlay'),
    tacticalPopupCard: document.getElementById('tacticalPopupCard'),
    tacticalPopupBadge: document.getElementById('tacticalPopupBadge'),
    tacticalPopupStep: document.getElementById('tacticalPopupStep'),
    tacticalPopupTitle: document.getElementById('tacticalPopupTitle'),
    tacticalPopupSpeakerRow: document.getElementById('tacticalPopupSpeakerRow'),
    tacticalPopupPortrait: document.getElementById('tacticalPopupPortrait'),
    tacticalPopupSpeakerName: document.getElementById('tacticalPopupSpeakerName'),
    tacticalPopupQuote: document.getElementById('tacticalPopupQuote'),
    tacticalPopupBody: document.getElementById('tacticalPopupBody'),
    btnPopupSkip: document.getElementById('btnPopupSkip'),
    btnPopupPrev: document.getElementById('btnPopupPrev'),
    btnPopupNext: document.getElementById('btnPopupNext'),
    helpOverlay: document.getElementById('helpOverlay'),
    btnCloseHelp: document.getElementById('btnCloseHelp'),
    debugOverlay: document.getElementById('debugOverlay'),
    debugTextArea: document.getElementById('debugTextArea'),
    debugCopyStatus: document.getElementById('debugCopyStatus'),
    btnCopyDebug: document.getElementById('btnCopyDebug'),
    btnCloseDebug: document.getElementById('btnCloseDebug'),
    enmaOverlay: document.getElementById('enmaOverlay'),
    enmaTitle: document.getElementById('enmaTitle'),
    enmaPortrait: document.getElementById('enmaPortrait'),
    enmaHeaderInfo: document.getElementById('enmaHeaderInfo'),
    enmaBossComment: document.getElementById('enmaBossComment'),
    enmaCareerBody: document.getElementById('enmaCareerBody'),
    enmaTagPicker: document.getElementById('enmaTagPicker'),
    enmaStars: document.getElementById('enmaStars'),
    enmaMemo: document.getElementById('enmaMemo'),
    enmaClipsBox: document.getElementById('enmaClipsBox'),
    inquisitionOverlay: document.getElementById('inquisitionOverlay'),
    inquisitionCountBadge: document.getElementById('inquisitionCountBadge'),
    inquisitionIntro: document.getElementById('inquisitionIntro'),
    inquisitionList: document.getElementById('inquisitionList'),
    inquisitionResultBox: document.getElementById('inquisitionResultBox'),
    btnInquisitionSkip: document.getElementById('btnInquisitionSkip'),
    btnInquisitionSubmit: document.getElementById('btnInquisitionSubmit'),
    btnInquisitionDone: document.getElementById('btnInquisitionDone'),
    btnSaveEnma: document.getElementById('btnSaveEnma'),
    btnCloseEnma: document.getElementById('btnCloseEnma'),
    aarOverlay: document.getElementById('aarOverlay'),
    aarBanner: document.getElementById('aarBanner'),
    aarSlider: document.getElementById('aarSlider'),
    aarReplayTime: document.getElementById('aarReplayTime'),
    aarEventList: document.getElementById('aarEventList'),
    btnToIntermission: document.getElementById('btnToIntermission'),
    btnToEnding: document.getElementById('btnToEnding'),
    btnRestart: document.getElementById('btnRestart'),
    appraisalOverlay: document.getElementById('appraisalOverlay'),
    appraisalAdvisorBar: document.getElementById('appraisalAdvisorBar'),
    appraisalSummaryBar: document.getElementById('appraisalSummaryBar'),
    appraisalList: document.getElementById('appraisalList'),
    btnCopyAppraisalDebug: document.getElementById('btnCopyAppraisalDebug'),
    btnConfirmAppraisal: document.getElementById('btnConfirmAppraisal'),
    intermissionOverlay: document.getElementById('intermissionOverlay'),
    imPoliticalBanner: document.getElementById('imPoliticalBanner'),
    imPropPct: document.getElementById('imPropPct'),
    imPropFill: document.getElementById('imPropFill'),
    imHqFavor: document.getElementById('imHqFavor'),
    imBudget: document.getElementById('imBudget'),
    imTabContent: document.getElementById('imTabContent'),
    btnNextStage: document.getElementById('btnNextStage'),
    endingOverlay: document.getElementById('endingOverlay'),
    endingBody: document.getElementById('endingBody'),
    btnEndToTitle: document.getElementById('btnEndToTitle')
  };

  function getPortrait(officer, size, mood) {
    if (!officer || !window.CIC.Portraits) return '';
    return window.CIC.Portraits.getSvg(officer, size || 34, mood || 'normal');
  }

  function showTitleScreen() {
    if (sim) sim.state.paused = true;
    els.briefingOverlay.classList.add('hidden');
    els.aarOverlay.classList.add('hidden');
    els.intermissionOverlay.classList.add('hidden');
    els.galleryOverlay.classList.add('hidden');
    els.endingOverlay.classList.add('hidden');
    if (els.rankingOverlay) els.rankingOverlay.classList.add('hidden');
    const archOv = document.getElementById('archiveOverlay');
    if (archOv) archOv.classList.add('hidden');
    els.titleOverlay.classList.remove('hidden');

    if (window.CIC.Audio) window.CIC.Audio.setBgmMode('BRIEFING');

    // トップHI-SCOREバナー更新
    if (els.titleHiScore && window.CIC.Storage) {
      const topRank = window.CIC.Storage.getRankings()[0];
      if (topRank) {
        els.titleHiScore.innerHTML = `HI-SCORE &nbsp; <span>${Number(topRank.score || 0).toLocaleString()}</span> &nbsp; <small style="color:#94a3b8;">BY ${escapeHtml(topRank.callsign)}</small>`;
        els.titleHiScore.style.display = 'inline-block';
      } else {
        els.titleHiScore.style.display = 'none';
      }
    }

    // HARDボタン解放状態更新（1回クリアまたは ?debug=1 で解放）
    const btnDiffHard = document.getElementById('btnDiffHard');
    const isDebugUrl = window.location && window.location.search && window.location.search.includes('debug=1');
    const hardUnlocked = isDebugUrl || (window.CIC.Storage && window.CIC.Storage.isHardUnlocked && window.CIC.Storage.isHardUnlocked());
    if (btnDiffHard) {
      btnDiffHard.disabled = !hardUnlocked;
      btnDiffHard.classList.toggle('locked', !hardUnlocked);
      btnDiffHard.innerHTML = hardUnlocked
        ? `🔥 HARD<small>地獄の中間管理職（1.50x／ご子息最終戦まで居座り・強内通者OP5まで強制参戦・劣悪予算削減）</small>`
        : `🔒 HARD（1回クリアで解放）<small>地獄の中間管理職（1.50x／ご子息最終戦まで居座り・強内通者OP5まで強制参戦・劣悪予算削減）</small>`;
    }

    // クリア特典：機密歴史アーカイブボタン状態更新（EASY=Lv1 / NORMAL=Lv2 / HARD=Lv3 / ?debug=1=Lv3）
    const btnTitleArchive = document.getElementById('btnTitleArchive');
    const archLv = getCurrentArchiveClearance();
    if (btnTitleArchive) {
      const archiveUnlocked = archLv >= 1;
      btnTitleArchive.disabled = !archiveUnlocked;
      btnTitleArchive.style.opacity = archiveUnlocked ? '1' : '0.65';
      if (archiveUnlocked) {
        const chCount = archLv >= 3 ? '全8章 完全開示' : (archLv === 2 ? '6/8章 解放済' : '4/8章 解放済');
        btnTitleArchive.textContent = `📂 機密アーカイブ（${chCount}）`;
        btnTitleArchive.style.borderColor = '#ef4444';
        btnTitleArchive.style.color = '#fecaca';
        btnTitleArchive.style.background = 'rgba(153,27,27,0.32)';
      } else {
        btnTitleArchive.textContent = '🔒 ？？？（クリアで順次解放）';
        btnTitleArchive.style.borderColor = '#991b1b';
        btnTitleArchive.style.color = '#fca5a5';
        btnTitleArchive.style.background = '';
      }
    }
    const mvBar = document.getElementById('multiverseStatusBar');
    const mvRender = (window.CIC.Storage && window.CIC.Storage.renderMultiverseBadgeHtml)
      || (window.CIC.Archive && window.CIC.Archive.renderMultiverseBadgeHtml);
    if (mvBar && mvRender) {
      mvBar.innerHTML = mvRender();
    }

    const saved = window.CIC.Storage ? window.CIC.Storage.loadCampaign() : null;
    els.btnTitleLoad.disabled = !saved;
    if (saved) {
      const st = window.CIC.Campaign.STAGES[Math.min(saved.stageIndex, window.CIC.Campaign.STAGES.length - 1)];
      els.titleSaveInfo.textContent = `再開可能：${st.name} ／ 予算 ${saved.budget} Cr（保存：${saved.savedAt || '-'}）`;
    } else {
      els.titleSaveInfo.textContent = 'セーブデータがありません（作戦終了・インターミッション時に自動保存）';
    }
  }

  let rankingTab = 'online';
  let lastRankingHighlightId = null;

  function renderRankingRows(list, highlightId, isOnline) {
    if (!els.rankingTableBody) return;
    if (!list || list.length === 0) {
      els.rankingTableBody.innerHTML = `<tr><td colspan="8" style="color:#94a3b8;padding:18px;">${isOnline ? 'オンライン番付にまだ記録がありません。あなたが最初の司令官になろう！' : 'ローカル記録がまだありません。'}</td></tr>`;
      return;
    }
    els.rankingTableBody.innerHTML = list.slice(0, 20).map((r, idx) => {
      const num = idx + 1;
      const medal = num === 1 ? 'rank-gold' : (num === 2 ? 'rank-silver' : (num === 3 ? 'rank-bronze' : ''));
      const rankTxt = num === 1 ? '1ST' : (num === 2 ? '2ND' : (num === 3 ? '3RD' : `${num}TH`));
      const isNew = (highlightId && r.id === highlightId) || (isOnline && r.isSelf);
      const rawDiff = String(r.difficulty || 'NORMAL').toUpperCase();
      const diffCls = (rawDiff === 'EASY' || rawDiff === 'HARD') ? rawDiff.toLowerCase() : 'normal';
      return `
        <tr class="${medal} ${isNew ? 'arcade-highlight' : ''}">
          <td>${rankTxt}</td>
          <td>${escapeHtml(r.callsign || 'COMMANDER')}${isNew ? `<span class="arc-new">${isOnline && r.isSelf ? 'YOU' : 'NEW!'}</span>` : ''}</td>
          <td><span class="diff-badge ${diffCls}" style="margin:0;">${escapeHtml(r.difficulty || 'NORMAL')}</span></td>
          <td><strong>${Number(r.score || 0).toLocaleString()}</strong></td>
          <td style="text-align:left;font-family:inherit;">${escapeHtml(r.grandTitle || '—')}${r.statsText ? `<br><small style="color:#7dd3fc;font-family:monospace;">${escapeHtml(r.statsText)}</small>` : ''}</td>
          <td>${Number(r.wins) || 0}/6</td>
          <td style="color:${(Number(r.ff) || 0) > 0 ? '#f87171' : '#4ade80'};">${Number(r.ff) || 0}</td>
          <td>${escapeHtml(r.date || '—')}</td>
        </tr>
      `;
    }).join('');
  }

  async function refreshRankingView(highlightId) {
    if (highlightId !== undefined) lastRankingHighlightId = highlightId;
    const btnOn = document.getElementById('btnRankTabOnline');
    const btnLo = document.getElementById('btnRankTabLocal');
    const stBar = document.getElementById('rankingStatusBar');
    const hint = document.getElementById('rankingModeHint');
    const onlineMod = window.CIC.Online;
    const onlineReady = onlineMod && onlineMod.isRankingEnabled();

    if (rankingTab === 'online' && !onlineReady) {
      rankingTab = 'local';
    }
    if (btnOn) btnOn.classList.toggle('primary', rankingTab === 'online');
    if (btnLo) btnLo.classList.toggle('primary', rankingTab === 'local');

    if (rankingTab === 'local') {
      if (hint) hint.textContent = onlineReady ? '（※ローカル保存記録）' : '（※ローカル保存／オンラインAPI未設定）';
      if (stBar) stBar.textContent = onlineReady ? 'このブラウザに保存されたローカル司令官ランキングを表示しています。' : '※ オンライン番付は docs/ONLINE_SETUP.md の手順でGAS URLを設定すると有効化されます。';
      const list = window.CIC.Storage ? window.CIC.Storage.getRankings() : [];
      renderRankingRows(list, lastRankingHighlightId, false);
      return;
    }

    if (hint) hint.textContent = '（※オンライン司令官番付）';
    if (stBar) stBar.textContent = '🌐 オンライン司令官番付を取得中……';
    const res = await onlineMod.fetchRanking(20);
    if (res && res.ok) {
      const total = res.stats && res.stats.totalPlays ? res.stats.totalPlays : res.items.length;
      if (stBar) stBar.textContent = `🌐 オンライン番付 TOP20（全登録 ${total} 件）`;
      renderRankingRows(res.items, null, true);
    } else {
      if (stBar) stBar.textContent = '⚠️ オンライン番付の取得に失敗したため、ローカル記録を表示しています。';
      const list = window.CIC.Storage ? window.CIC.Storage.getRankings() : [];
      renderRankingRows(list, lastRankingHighlightId, false);
    }
  }

  function openRankingModal(highlightId) {
    if (!els.rankingOverlay || !els.rankingTableBody || !window.CIC.Storage) return;
    const onlineReady = window.CIC.Online && window.CIC.Online.isRankingEnabled();
    rankingTab = onlineReady ? 'online' : 'local';
    els.rankingOverlay.classList.remove('hidden');
    refreshRankingView(highlightId || null);
  }

  let currentArchiveTab = 'ch0';
  function getCurrentArchiveClearance() {
    const qs = (window.location && window.location.search) ? window.location.search : '';
    const isDebugUrl = qs.includes('debug=1') || qs.includes('multiverse=all');
    if (isDebugUrl) return 3;
    return (window.CIC.Storage && window.CIC.Storage.getArchiveClearance) ? window.CIC.Storage.getArchiveClearance() : 0;
  }

  function renderArchiveContent(tabId) {
    if (!window.CIC.Archive) return;
    const chapters = (window.CIC.Archive.getChapters ? window.CIC.Archive.getChapters() : window.CIC.Archive.CHAPTERS) || [];
    const lv = getCurrentArchiveClearance();
    const target = chapters.find(c => c.id === tabId) || chapters[0];
    if (!target) return;
    currentArchiveTab = target.id;
    const tabsEl = document.getElementById('archiveTabs');
    const bodyEl = document.getElementById('archiveBody');
    const noteEl = document.getElementById('archiveEditionNote');
    const pdfBtn = document.getElementById('btnPrintArchivePdf');
    const lvLabels = ['未開示', 'Lv.1（EASYクリア：第0〜2章＋第7章一部 開示）', 'Lv.2（NORMALクリア：第0〜4章＋第7章中層 開示）', 'Lv.3（全8章 完全開示）'];
    if (noteEl) noteEl.textContent = `現在のクリアランス：${lvLabels[lv] || lvLabels[0]} ／ ${window.CIC.Archive.EDITION_NOTE || ''}`;
    if (pdfBtn) pdfBtn.textContent = lv >= 3 ? '🖨 全8章をPDF保存 / 印刷' : '🖨 解放済みの章をPDF保存 / 印刷';
    if (tabsEl) {
      tabsEl.innerHTML = chapters.map(ch => {
        const locked = lv < (ch.reqLevel || 1);
        return `<button class="archive-tab-btn ${ch.id === currentArchiveTab ? 'active' : ''}" data-archtab="${ch.id}" style="${locked ? 'opacity:0.6;' : ''}">${locked ? '🔒 ' : ''}${ch.tab}</button>`;
      }).join('');
    }
    if (bodyEl) {
      const locked = lv < (target.reqLevel || 1);
      if (locked) {
        const reqCondText = target.reqLevel >= 3
          ? 'HARDクリア ／ NORMAL全6勝または防諜成功 ／ 累計2周完走のいずれか'
          : `${target.reqLabel || 'NORMAL'} 難易度クリア`;
        bodyEl.innerHTML = `
          <h2>🔒 ${target.title}</h2>
          <div class="archive-stamp">CLASSIFIED ／ セキュリティクリアランス不足</div>
          <div style="padding:18px;background:rgba(15,23,42,0.85);border:1px dashed #ef4444;border-radius:6px;margin-top:10px;line-height:1.8;">
            <div style="color:#64748b;letter-spacing:0.08em;margin-bottom:8px;">████████████████████████████████████████</div>
            <p style="color:#fecaca;font-weight:bold;margin:0 0 6px;">この章の閲覧には【${reqCondText}】（クリアランス Lv.${target.reqLevel}）が必要です。</p>
            <p style="color:#94a3b8;font-size:12px;margin:0;">EASYクリアで第0〜2章＋第7章(公開部)、NORMALクリアで第3〜4章＋第7章(トレードオフ)、HARDクリア（またはNORMAL全6勝・防諜成功／累計2周完走）で第5〜6章＋第7章(機密補遺)が順次開示されます。</p>
            <div style="color:#64748b;letter-spacing:0.08em;margin-top:8px;">████████████████████████████████████████</div>
          </div>
        `;
      } else {
        const htmlBody = (typeof target.renderHtml === 'function') ? target.renderHtml(lv) : target.html;
        bodyEl.innerHTML = `<h2>${target.title}</h2>${htmlBody}`;
      }
      bodyEl.scrollTop = 0;
    }
  }

  let archiveScriptLoading = false;
  function openArchiveModal(tabId) {
    const ov = document.getElementById('archiveOverlay');
    if (!ov) return;
    const showNow = () => {
      if (!window.CIC.Archive) return;
      renderArchiveContent(tabId || currentArchiveTab || 'ch0');
      ov.classList.remove('hidden');
      if (window.CIC.Online) window.CIC.Online.trackEvent('archive_open', { chapter: currentArchiveTab });
    };
    if (window.CIC.Archive) {
      showNow();
      return;
    }
    if (archiveScriptLoading) return;
    archiveScriptLoading = true;
    const sc = document.createElement('script');
    sc.src = 'js/archive.js?v=20261226v151';
    sc.onload = () => {
      archiveScriptLoading = false;
      showNow();
    };
    sc.onerror = () => {
      archiveScriptLoading = false;
      alert('機密歴史アーカイブの読み込みに失敗しました。ページを再読み込みしてお試しください。');
    };
    document.body.appendChild(sc);
  }

  function openGallery() {
    galleryRoster = campaign ? campaign.roster : window.CIC.Personnel.createInitialRosterAndPool();
    if (window.CIC.Storage) window.CIC.Storage.applySharedEnmaToRoster(galleryRoster);
    els.galleryOverlay.classList.remove('hidden');
    renderGallery();
  }

  function renderGallery() {
    if (!galleryRoster) return;
    document.querySelectorAll('[data-gtab]').forEach(b => b.classList.toggle('active', b.dataset.gtab === galleryTab));

    const core = galleryRoster.fieldOfficers.concat(galleryRoster.hqOfficers);
    const pool = galleryRoster.pool || [];
    let list = core;
    if (galleryTab === 'pool') list = pool;
    if (galleryTab === 'noted') {
      list = core.concat(pool).filter(o => (o.notes.tags && o.notes.tags.length > 0) || o.notes.rating > 0 || (o.notes.memo && o.notes.memo.trim().length > 0));
    }

    if (list.length === 0) {
      els.galleryGrid.innerHTML = '<div style="color:#94a3b8;padding:12px;">まだ閻魔帳にメモが記入された人員はいません。キャラをクリックして付箋やメモを残してみましょう！</div>';
      return;
    }

    els.galleryGrid.innerHTML = list.map(o => {
      const stars = o.notes.rating ? '★'.repeat(o.notes.rating) + '☆'.repeat(5 - o.notes.rating) : '未評価';
      return `
        <div class="im-card" data-off="${o.id}" style="cursor:pointer;">
          <div style="display:flex;gap:10px;align-items:center;margin-bottom:5px;">
            ${getPortrait(o, 44)}
            <div style="flex:1;min-width:0;">
              <div style="font-weight:bold;color:#fff;">${o.rank} ${o.name}（${o.age}歳）${renderTagBadges(o)}</div>
              <div style="font-size:10.5px;color:#93c5fd;">${o.slotLabel || '予備役'} ／ ${o.bio.academy}</div>
              <div style="font-size:10.5px;color:#facc15;">仮評価: ${stars}</div>
            </div>
          </div>
          <div style="font-size:10.5px;color:#fde68a;margin-bottom:4px;">${o.bio.bossComment}</div>
          ${o.notes.memo ? `<div style="font-size:11px;color:#e2e8f0;background:#08121f;padding:4px 6px;border-radius:3px;">📓 ${escapeHtml(o.notes.memo)}</div>` : '<div style="font-size:10px;color:#64748b;">クリックして閻魔帳を編集</div>'}
        </div>
      `;
    }).join('');
  }

  let selectedDifficulty = 'normal';

  function startNewCampaign() {
    campaign = window.CIC.Campaign.createCampaign(selectedDifficulty);
    if (window.CIC.Storage) {
      window.CIC.Storage.applySharedEnmaToRoster(campaign.roster, true);
      window.CIC.Storage.saveCampaign(campaign);
    }
    if (window.CIC.Online) {
      window.CIC.Online.trackEvent('game_start', { difficulty: selectedDifficulty });
    }
    els.titleOverlay.classList.add('hidden');
    startCurrentStage();
  }

  function loadSavedCampaign() {
    const saved = window.CIC.Storage ? window.CIC.Storage.loadCampaign() : null;
    if (!saved) return;
    campaign = saved;
    els.titleOverlay.classList.add('hidden');
    startCurrentStage();
  }

  function startCurrentStage() {
    if (window.CIC.Campaign && window.CIC.Campaign.applyStageStartPolitics) {
      window.CIC.Campaign.applyStageStartPolitics(campaign);
    }
    sim = window.CIC.Sim.createSimulation(campaign);
    if (window.CIC.Storage) window.CIC.Storage.saveCampaign(campaign);
    lastRenderedLogKey = '';
    const stage = sim.state.stage;

    els.uiStageTitle.textContent = `作戦盤：${stage.name}`;
    els.uiStagePremise.textContent = `事前情報：${stage.premiseText}`;
    const diffBadge = document.getElementById('uiDiffBadge');
    if (diffBadge) {
      const diff = (campaign && campaign.difficulty) || 'normal';
      diffBadge.textContent = diff === 'hard' ? 'HARD' : (diff === 'easy' ? 'EASY' : 'NORMAL');
      diffBadge.className = `diff-badge ${diff}`;
    }
    els.briefTitle.textContent = `TACTICAL COMMAND: CIC — ${stage.name}`;
    els.briefSummary.textContent = stage.summary;
    els.briefGoal.textContent = `${sim.formatTime(stage.duration)}、司令部と市街地を防衛せよ。`;
    els.briefPremise.textContent = stage.premiseText;

    // マップ開始直前の会話調通信ブリーフィングを描画！
    if (els.briefDialogues && window.CIC.Campaign.getStageBriefingDialogues) {
      const lines = window.CIC.Campaign.getStageBriefingDialogues(campaign, stage);
      els.briefDialogues.innerHTML = lines.map((item) => {
        const off = item.officer;
        const portraitHtml = off ? getPortrait(off, 42) : '';
        const nameTxt = off ? `${off.slotLabel} — ${off.rank} ${off.name}` : 'CIC通信';
        const nepoCls = (off && off.isNepotismSon) ? 'is-nepo' : '';
        return `
          <div class="brief-comm-row ${nepoCls}">
            ${portraitHtml}
            <div style="flex:1;min-width:0;">
              <div class="brief-comm-name">${nameTxt}</div>
              <div class="brief-comm-text">「${item.text}」</div>
            </div>
          </div>
        `;
      }).join('');
    }
    if (window.CIC.Audio) {
      window.CIC.Audio.setBgmMode('BRIEFING');
      window.CIC.Audio.commTx();
    }

    els.aarOverlay.classList.add('hidden');
    els.intermissionOverlay.classList.add('hidden');
    els.endingOverlay.classList.add('hidden');
    els.briefingOverlay.classList.remove('hidden');
    renderAllUI();
  }

  function findOfficerById(id) {
    if (!id) return null;
    const src = campaign ? campaign.roster : galleryRoster;
    if (!src) return null;
    const all = src.fieldOfficers.concat(src.hqOfficers, src.pool || []);
    return all.find(o => o.id === id) || null;
  }

  function renderTagBadges(officer) {
    if (!officer || !officer.notes.tags.length) return '';
    return officer.notes.tags.map((tid) => {
      const def = window.CIC.Personnel.NOTE_TAGS.find(t => t.id === tid);
      if (!def) return '';
      return `<span class="tag-badge" style="background:${def.color};">${def.label}</span>`;
    }).join('');
  }

  function renderTopMetrics() {
    const s = sim.state;
    els.uiTime.textContent = `${sim.formatTime(s.time)} / ${sim.formatTime(s.duration)}`;
    els.uiHqHp.textContent = `${Math.round(s.hqHp)}%`;
    els.uiHqGuard.textContent = `${s.hqGuardLevel}`;
    els.uiCivDmg.textContent = `${Math.round(s.civilianDamage)}%`;
    els.uiRepKills.textContent = `${s.reportedKills}`;
    els.uiExpEnemies.textContent = `${s.briefingExpected}`;
    els.uiAmmo.textContent = `${s.artilleryAmmo}`;
    els.uiReserve.textContent = `${s.reserveCount}`;
    els.btnPause.textContent = s.paused ? '再開 (Space)' : 'ポーズ (Space)';
    els.btnSpeed.textContent = `${s.speed}x`;

    const hqBusyRem = Math.max(0, Math.ceil((s.hqCallBusyUntil || 0) - s.time));
    if (hqBusyRem > 0) {
      const pct = Math.min(100, Math.round(((22 - hqBusyRem) / 22) * 100));
      els.uiQueueText.textContent = `📞 上層部対応中（残り${hqBusyRem}s）— 決裁・直接操作不可！`;
      els.uiQueueText.style.color = '#fbbf24';
      els.uiQueueFill.style.width = `${pct}%`;
      els.uiQueueFill.style.background = '#f59e0b';
    } else if (s.activeCommand) {
      const pct = Math.min(100, Math.round(((s.activeCommand.duration - s.activeCommand.remaining) / s.activeCommand.duration) * 100));
      els.uiQueueText.textContent = `実行中: ${s.activeCommand.label}`;
      els.uiQueueText.style.color = '#bae6fd';
      els.uiQueueFill.style.width = `${pct}%`;
      els.uiQueueFill.style.background = '';
    } else {
      els.uiQueueText.textContent = '司令官処理キュー：待機中';
      els.uiQueueText.style.color = '#bae6fd';
      els.uiQueueFill.style.width = '0%';
      els.uiQueueFill.style.background = '';
    }
    els.uiQueueLen.textContent = `待機: ${s.commandQueue.length}件`;

    els.btnArtillery.disabled = s.artilleryAmmo <= 0 || s.artilleryCooldown > 0;
    els.btnArtillery.textContent = s.artilleryCooldown > 0 ? `🎯砲撃(${Math.ceil(s.artilleryCooldown)}s) [Q]` : `🎯砲撃(${s.artilleryAmmo}) [Q]`;
    els.btnRecon.disabled = s.reconCooldown > 0;
    els.btnRecon.textContent = s.reconCooldown > 0 ? `📡偵察(${Math.ceil(s.reconCooldown)}s) [W]` : `📡偵察 [W]`;
    els.btnEccm.disabled = s.eccmCooldown > 0;
    els.btnEccm.textContent = s.time < s.eccmActiveUntil ? `🔐ECCM稼働中 [E]` : (s.eccmCooldown > 0 ? `🔐ECCM(${Math.ceil(s.eccmCooldown)}s) [E]` : `🔐暗号切替 [E]`);
    els.btnReserve.disabled = s.reserveCount <= 0;
    els.btnReserve.textContent = `🛡予備隊(${s.reserveCount}) [R]`;

    const selU = s.units.find(u => u.id === s.selectedUnitId);
    els.uiSelectedHint.textContent = selU ? `選択部隊: ${selU.name}(${selU.officer.name})` : '';

    [
      [els.btnArtillery, 'artillery'],
      [els.btnRecon, 'recon'],
      [els.btnReserve, 'reserve'],
      [els.btnMoveAdvance, 'move_advance'],
      [els.btnMoveDefend, 'move_defend'],
      [els.btnMoveRetreat, 'move_retreat']
    ].forEach(([btn, mode]) => {
      btn.classList.toggle('active-mode', s.pendingMapAction === mode);
    });
  }

  let lastRenderedDecisionKey = '';
  function renderDecisions(force) {
    const decs = sim.state.decisions;
    const hqBusyRem = Math.max(0, Math.ceil((sim.state.hqCallBusyUntil || 0) - sim.state.time));
    els.uiDecCount.textContent = hqBusyRem > 0 ? `📞拘束${hqBusyRem}s (${decs.length}件)` : `${decs.length}件`;
    if (decs.length === 0) {
      const emptyKey = hqBusyRem > 0 ? `busy_${hqBusyRem}` : 'empty';
      if (!force && lastRenderedDecisionKey === emptyKey) return;
      lastRenderedDecisionKey = emptyKey;
      els.decisionList.innerHTML = hqBusyRem > 0
        ? `<div style="color:#fbbf24;font-size:11px;padding:8px;font-weight:bold;">📞 上層部の電話対応中（残り${hqBusyRem}秒）…現在決裁・操作不可！</div>`
        : '<div style="color:#64748b;font-size:11px;padding:8px;">現在、司令官の決裁待ち案件はありません。</div>';
      return;
    }

    // 決裁カード構成（ID・申請元タグ・裏取り状態）が変わっていなければDOM破棄せず、残り秒数だけ部分更新（クリック取りこぼし完全防止！）
    const structKey = decs.map(d => `${d.id}_${d.verifying ? 'V' : ''}${d.verified ? 'D' : ''}_${d.senderOfficer ? (d.senderOfficer.notes.tags || []).join(',') : ''}`).join('|');
    if (!force && lastRenderedDecisionKey === structKey) {
      decs.forEach((d) => {
        const rem = Math.max(0, Math.ceil(d.expiresAt - sim.state.time));
        const timerEl = els.decisionList.querySelector(`[data-dectimer="${d.id}"]`);
        if (timerEl) timerEl.textContent = `残${rem}s`;
      });
      return;
    }
    lastRenderedDecisionKey = structKey;

    els.decisionList.innerHTML = decs.map((d) => {
      const rem = Math.max(0, Math.ceil(d.expiresAt - sim.state.time));
      const senderTag = d.senderOfficer ? renderTagBadges(d.senderOfficer) : '';
      const decMood = (window.CIC.Portraits && window.CIC.Portraits.inferMood) ? window.CIC.Portraits.inferMood((d.title || '') + ' ' + (d.advisorNote || ''), d.severity, d.senderOfficer) : 'normal';
      const face = d.senderOfficer ? getPortrait(d.senderOfficer, 32, decMood) : '';
      return `
        <div class="decision-card ${d.severity === 'urgent' ? 'urgent' : ''}">
          <div class="decision-title">${d.title} <span data-dectimer="${d.id}" style="float:right;color:#fbbf24;font-size:10px;">残${rem}s</span></div>
          ${d.senderOfficer ? `
            <div style="display:flex;align-items:center;gap:6px;margin-bottom:4px;">
              ${face}
              <div style="font-size:10.5px;color:#94a3b8;">申請元: <span class="log-sender" data-off="${d.senderOfficer.id}">${d.senderOfficer.rank} ${d.senderOfficer.name}</span>${senderTag}</div>
            </div>
          ` : ''}
          ${d.advisorNote ? `<div class="decision-note">${d.advisorNote}</div>` : ''}
          ${d.intelNote ? `<div class="decision-note intel">${d.intelNote}</div>` : ''}
          <div class="decision-actions">
            <button class="btn primary btn-xs" data-dec="${d.id}" data-act="approve">承認</button>
            <button class="btn danger btn-xs" data-dec="${d.id}" data-act="reject">却下</button>
            <button class="btn warn btn-xs" data-dec="${d.id}" data-act="counter_fake" title="敵の偽無線と断定し逆探知カウンター（当たれば大戦果、本物誤認で信頼激減）">🎯偽無線断定</button>
            ${d.onVerify ? (d.verified
              ? `<button class="btn btn-xs" disabled style="opacity:0.65;">裏取り済</button>`
              : (d.verifying
                ? `<button class="btn btn-xs" disabled style="opacity:0.75;">調査中…</button>`
                : `<button class="btn btn-xs" data-dec="${d.id}" data-act="verify">裏取り調査</button>`)) : ''}
          </div>
        </div>
      `;
    }).join('');
  }

  function renderHqPanel() {
    const del = sim.state.delegation;
    const keys = ['ops', 'intel', 'ew', 'fire', 'liaison'].filter(k => del[k] && del[k].officer);
    const titleEl = document.getElementById('uiHqPanelTitle');
    if (titleEl) titleEl.textContent = `本部スタッフ（${keys.length}名）＆委任権限`;
    els.hqList.innerHTML = keys.map((k) => {
      const item = del[k];
      const off = item.officer;
      const m = window.CIC.Campaign && window.CIC.Campaign.getMoraleInfo ? window.CIC.Campaign.getMoraleInfo(off) : { icon: '🙂', label: '良好', desc: '標準' };
      const promoBadge = off.promoted ? '<span style="color:#facc15;font-size:10px;margin-left:3px;" title="★昇進済（参謀長格：偽無線見抜き+15%・決裁猶予+12秒）">★</span>' : '';
      return `
        <div class="hq-row">
          <div class="hq-name" data-off="${off.id}" style="display:flex;align-items:center;gap:5px;">
            ${getPortrait(off, 24)}
            <div><strong>${item.label}</strong>: ${off.name}${promoBadge} <span title="士気・信頼：${m.label}（${m.desc}）">${m.icon}</span>${renderTagBadges(off)}</div>
          </div>
          <div class="del-btns">
            <button class="del-btn ${item.mode === 'delegate' ? 'active' : ''}" data-dom="${k}" data-mode="delegate" ${item.locked ? 'disabled' : ''}>一任</button>
            <button class="del-btn ${item.mode === 'report' ? 'active' : ''}" data-dom="${k}" data-mode="report" ${item.locked ? 'disabled' : ''}>報告</button>
            <button class="del-btn manual ${item.mode === 'manual' ? 'active' : ''}" data-dom="${k}" data-mode="manual" ${item.locked ? 'disabled' : ''}>${item.locked ? '統制🔒' : '統制'}</button>
          </div>
        </div>
      `;
    }).join('');
  }

  function renderLogs(force) {
    const s = sim.state;
    const topId = s.logs.length ? s.logs[0].id : 0;
    const key = `${logTab}_${s.selectedUnitId}_${topId}_${s.logs.length}`;
    if (!force && key === lastRenderedLogKey) return;
    lastRenderedLogKey = key;

    const filtered = s.logs.filter((l) => {
      if (logTab === 'summary') return l.channel === 'summary' || l.channel === 'system';
      if (logTab === 'unit') return l.unitId === s.selectedUnitId;
      return true;
    }).slice(0, 65);

    els.logList.innerHTML = filtered.map((l) => {
      const off = findOfficerById(l.officerId);
      const badges = renderTagBadges(off);
      const logMood = (off && window.CIC.Portraits && window.CIC.Portraits.inferMood) ? window.CIC.Portraits.inferMood(l.text, l.severity, off) : 'normal';
      const face = off ? `<div class="log-sender" data-off="${off.id}">${getPortrait(off, 28, logMood)}</div>` : '';
      const txtStr = String(l.text || '');
      const isKeyIntel = /違和感メモ|不審点|【重大】|遅報・気づき|偽無線|覚醒|精密兵站逆算|戦域シミュレーション|精密逆算|内通|怪しい|暗号ヘッダ|文字化け/.test(txtStr);
      const isKeyPol = /燃料節約令|過剰殺傷厳禁|司令官直通照会|市民中尉|業務委託|不可抗力|社会契約負債|人権委|広報/.test(txtStr);
      const isTacticalUrgent = !isKeyIntel && !isKeyPol && l.severity === 'urgent';
      const hiCls = isKeyIntel ? 'log-highlight-intel' : (isKeyPol ? 'log-highlight-politics' : '');
      const bandStyle = isKeyIntel
        ? 'border-left:4px solid #38bdf8;background:rgba(14,165,233,0.11);'
        : (isKeyPol
          ? 'border-left:4px solid #c084fc;background:rgba(168,85,247,0.10);'
          : (isTacticalUrgent ? 'border-left:4px solid #ef4444;background:rgba(239,68,68,0.12);' : ''));
      const keyBadge = isKeyIntel
        ? '<span class="log-key-badge intel">★重要兆候</span>'
        : (isKeyPol
          ? '<span class="log-key-badge politics">🏛政治/注目</span>'
          : (isTacticalUrgent ? '<span class="log-key-badge" style="background:#991b1b;color:#fecaca;">🚨戦術緊急</span>' : ''));
      return `
        <div class="log-item ${l.severity} ${hiCls}" style="${bandStyle}">
          <div class="log-row-flex">
            ${face}
            <div style="flex:1;min-width:0;">
              <div class="log-meta">
                <span>
                  ${keyBadge}<span class="log-sender" data-off="${l.officerId || ''}">${l.sender}</span>${badges}
                </span>
                <span>${sim.formatTime(l.time)}</span>
              </div>
              <div>${l.text}</div>
            </div>
          </div>
        </div>
      `;
    }).join('');
  }

  let lastRenderedDockKey = '';
  function renderUnitDock(force) {
    const s = sim.state;
    const dockKey = `${s.selectedUnitId}|` + s.units.map(u => `${u.id}:${u.alive ? 1 : 0}:${u.pHpPct}:${u.pAmmoPct}:${u.pStatus}:${u.stance}:${u.officer.trust}:${(u.officer.notes.tags || []).join(',')}`).join(';');
    if (!force && dockKey === lastRenderedDockKey) return;
    lastRenderedDockKey = dockKey;
    els.unitDock.classList.toggle('dock-two-row', s.units.length >= 7);
    els.unitDock.innerHTML = s.units.map((u, uIdx) => {
      const sel = s.selectedUnitId === u.id ? 'selected' : '';
      const dead = !u.alive ? 'dead' : '';
      const badges = renderTagBadges(u.officer);
      const stanceTxt = u.stance === 'advance' ? '攻勢' : (u.stance === 'retreat' ? '後退' : '防御');
      const stMap = {
        advantage: { cls: 'st-adv', label: '優勢' },
        even: { cls: 'st-even', label: '拮抗' },
        disadvantage: { cls: 'st-dis', label: '劣勢' },
        calm: { cls: 'st-calm', label: '静穏' }
      };
      const stInfo = stMap[u.pStatus] || stMap.calm;
      const morale = window.CIC.Campaign && window.CIC.Campaign.getMoraleInfo ? window.CIC.Campaign.getMoraleInfo(u.officer) : { icon: '🙂', label: '良好', desc: '標準' };
      const tierTag = u.tier >= 2 ? `<span style="color:#facc15;font-size:9px;margin-left:2px;" title="${u.tier >= 3 ? 'Tier 3：弾薬-25%・IFF誤射半減' : 'Tier 2：悪路軽減・弾薬-15%'}">T${u.tier}</span>` : '';
      const promoTag = u.officer.promoted ? '<span style="color:#facc15;font-size:10px;margin-left:2px;" title="★昇進エース：HP/火力+15%・好機+15%・隊列乱れ半減">★</span>' : '';
      let statusBadge = u.alive
        ? `<span class="status-pill ${stInfo.cls}" title="部隊からの自己申告戦況（※指揮官の性格バイアス込みの不確定情報）">${stInfo.label}</span>`
        : '';
      if (u.alive && u.classId === 'artillery') {
        const isFiring = s.time < (u.artyFiringUntil || 0);
        const ridgeTag = u.artyOnRidge ? `<span class="status-pill st-adv" title="高地陣地ボーナス：射程+15%・火力+15%">🏔️高地</span>` : '';
        statusBadge = ridgeTag + (isFiring
          ? `<span class="status-pill st-even" title="射程内の敵へ自動長距離援護砲撃中">🔥砲撃中</span>`
          : `<span class="status-pill st-calm" title="射程内に敵なし（高地へ前進すると全前線をカバー可能）">射程外</span>`);
      }
      return `
        <div class="unit-card ${sel} ${dead}" data-unit="${u.id}">
          <div class="unit-top-flex">
            <div data-off="${u.officer.id}" title="クリックで閻魔帳を開く">${getPortrait(u.officer, 34)}</div>
            <div style="flex:1;min-width:0;">
              <div class="unit-head">
                <span style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;"><span class="kbd-slot">${uIdx + 1}</span>${u.icon || ''} ${u.name}${tierTag}</span>
                <span style="display:flex;align-items:center;gap:3px;flex-shrink:0;">
                  ${statusBadge}
                  <span style="color:#94a3b8;font-size:10px;">${u.alive ? stanceTxt : '途絶'}</span>
                </span>
              </div>
              <div style="font-size:9.5px;color:#93c5fd;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;" title="${u.roleSummary || ''}">${u.roleSummary || ''}</div>
              <div class="unit-officer" data-off="${u.officer.id}" title="クリックで閻魔帳を開く／士気:${morale.label}(${morale.desc})">
                ${u.officer.rank} ${u.officer.name}${promoTag} <span>${morale.icon}</span>${badges}
              </div>
            </div>
          </div>
          <div class="unit-bars">
            <span>報告HP:<strong>${u.pHpPct}%</strong></span>
            <span>弾:<strong>${u.pAmmoPct}%</strong></span>
          </div>
          <div class="unit-actions">
            <button class="btn btn-xs" data-uact="sitrep" data-uid="${u.id}" title="現状報告を要求（キュー消費：短／指揮官の主観バイアス込みで報告）" ${!u.alive ? 'disabled' : ''}>SITREP</button>
            <button class="btn btn-xs" data-uact="reconfirm" data-uid="${u.id}" title="状況再確認・裏取り（キュー消費：中／虚偽・パニックを正し真の戦力を取得）" ${!u.alive ? 'disabled' : ''}>再確認</button>
            <button class="btn btn-xs" data-uact="pastlog" data-uid="${u.id}" title="情報分析官へ過去ログ照合を依頼（キュー消費：中／報告HPと移動速度の矛盾を検出）">過去照合</button>
            <button class="btn btn-xs" data-off="${u.officer.id}" title="この指揮官の閻魔帳（メモ・付箋・経歴）を開く">📓</button>
          </div>
        </div>
      `;
    }).join('');
  }

  function renderAllUI() {
    renderTopMetrics();
    renderDecisions(true);
    renderHqPanel();
    renderLogs(true);
    renderUnitDock(true);
  }

  // 閻魔帳モーダル制御（作戦中に開いた場合は自動一時停止＆閉じたら元の状態へ復帰）
  let enmaOpenedWasPaused = null;
  function closeEnmaModal() {
    els.enmaOverlay.classList.add('hidden');
    if (sim && !sim.state.finished && enmaOpenedWasPaused !== null) {
      sim.state.paused = enmaOpenedWasPaused;
      enmaOpenedWasPaused = null;
      renderTopMetrics();
    }
  }
  function openEnmaModal(officerId) {
    const off = findOfficerById(officerId);
    if (!off) return;
    if (sim && !sim.state.finished && els.intermissionOverlay.classList.contains('hidden') && els.titleOverlay.classList.contains('hidden') && enmaOpenedWasPaused === null) {
      enmaOpenedWasPaused = sim.state.paused;
      sim.state.paused = true;
      renderTopMetrics();
    }
    currentEnmaOfficer = off;
    tempRating = off.notes.rating || 0;

    els.enmaTitle.textContent = `📓 閻魔帳 — ${off.rank} ${off.name}`;
    els.enmaPortrait.innerHTML = getPortrait(off, 58);
    els.enmaHeaderInfo.innerHTML = `現職：<strong>${off.slotLabel || '予備役'}</strong> ／ 年齢：${off.age}歳<br>出身：${off.bio.academy}`;
    els.enmaBossComment.textContent = off.bio.bossComment;

    if (els.enmaClipsBox) {
      const clips = (campaign && campaign.intelClips && Array.isArray(campaign.intelClips[off.id])) ? campaign.intelClips[off.id] : [];
      if (clips.length === 0) {
        els.enmaClipsBox.innerHTML = '<span style="color:#64748b;">今周回の注目発言・行動ログはまだ記録されていません。</span>';
      } else {
        els.enmaClipsBox.innerHTML = clips.map(c =>
          `<div class="enma-clip-item"><span style="color:#fbbf24;font-weight:bold;">[${escapeHtml(c.stage)}]</span> ${escapeHtml(c.text)}</div>`
        ).join('');
      }
    }

    els.enmaCareerBody.innerHTML = off.bio.history.map(h => `
      <tr>
        <td>${h.year}</td>
        <td>${h.post}</td>
        <td><strong>${h.grade}</strong></td>
        <td>${h.awards}回</td>
        <td style="color:${h.penalties > 0 ? '#f87171' : '#cbd5e1'};">${h.penalties}回</td>
      </tr>
    `).join('');

    els.enmaTagPicker.innerHTML = window.CIC.Personnel.NOTE_TAGS.map((t) => {
      const selected = off.notes.tags.includes(t.id);
      return `<span class="tag-chip ${selected ? 'selected' : ''}" data-tag="${t.id}" style="${selected ? `background:${t.color};` : ''}">${t.label}</span>`;
    }).join('');

    updateStarDisplay();
    els.enmaMemo.value = off.notes.memo || '';
    els.enmaOverlay.classList.remove('hidden');
  }

  function updateStarDisplay() {
    let html = '';
    for (let i = 1; i <= 5; i++) {
      html += `<span data-star="${i}">${i <= tempRating ? '★' : '☆'}</span>`;
    }
    els.enmaStars.innerHTML = html;
  }

  // 答え合わせAAR表示
  function showAarOverlay() {
    const ev = sim.computeAarEvaluation();
    const stage = sim.state.stage;
    const resLabel = sim.state.result === 'victory' ? '作戦成功（防衛達成）' : (sim.state.result === 'retreat' ? '損切り撤退' : '作戦失敗（CIC陥落）');
    if (window.CIC.Online) {
      const evName = sim.state.result === 'victory' ? 'stage_clear' : 'stage_fail';
      window.CIC.Online.trackEvent(evName, {
        stage_code: stage.code,
        rank: ev.rank,
        score: ev.totalScore,
        difficulty: (campaign && campaign.difficulty) || 'normal'
      });
    }

    // 次ステージがあれば「インターミッションへ進む」、OP-06（最終作戦）終了時は「通算エンディングへ」を表示
    const hasNext = campaign.stageIndex < window.CIC.Campaign.STAGES.length - 1;
    els.btnToIntermission.style.display = hasNext ? 'inline-block' : 'none';
    els.btnToEnding.style.display = hasNext ? 'none' : 'inline-block';

    els.aarBanner.innerHTML = `
      <div>
        <div style="font-size:12px;color:#93c5fd;">${stage.name} — ${resLabel} ／ 総合スコア: <strong>${ev.totalScore}</strong>（ランク <strong>${ev.rank}</strong>）</div>
        <div style="font-size:20px;font-weight:800;color:#facc15;margin:3px 0;">称号：『${ev.title}』</div>
        <div style="font-size:12px;color:#e2e8f0;">${ev.comment}</div>
      </div>
      <div style="text-align:right;font-size:11px;color:#cbd5e1;min-width:230px;">
        <div>申告撃破: <strong>${sim.state.reportedKills}</strong>隊 → 真の撃破: <strong style="color:#4ade80;">${sim.state.enemyKills}</strong>隊</div>
        <div>残存中隊: <strong>${ev.aliveUnits}/${sim.state.units.length}</strong> ／ 偽無線ブロック: <strong>${sim.state.fakeRadiosBlocked}</strong> ／ 誤射: <strong style="color:#f87171;">${sim.state.friendlyFireCount}</strong></div>
        <div style="margin-top:4px;color:#38bdf8;">連邦広報発表（公式優勢度）: <strong>${ev.propagandaPct}%</strong>（？）</div>
        ${(sim.state.enemyDoctrine && sim.state.enemyDoctrine.id !== 'practice') ? `<div style="margin-top:2px;color:#fca5a5;">敵軍作戦傾向：<strong>${sim.state.enemyDoctrine.label}</strong></div>` : ''}
      </div>
    `;

    const snaps = sim.state.snapshots;
    els.aarSlider.max = Math.max(0, snaps.length - 1);
    els.aarSlider.value = Math.max(0, snaps.length - 1);
    drawAarFrame(parseInt(els.aarSlider.value, 10));

    if (sim.state.aarEvents.length === 0) {
      els.aarEventList.innerHTML = '<div style="color:#94a3b8;font-size:12px;padding:8px;">特筆すべき異常・誤報イベントはありませんでした（実戦演習フェーズ完了）。</div>';
    } else {
      els.aarEventList.innerHTML = sim.state.aarEvents.map((ae) => `
        <div class="aar-event-card ${ae.type}" data-aartime="${ae.time}">
          <div style="font-weight:bold;color:#fff;">[${sim.formatTime(ae.time)}] ${ae.title}</div>
          <div style="color:#94a3b8;margin-top:2px;">CICの認識：${ae.cicView}</div>
          <div style="color:#fda4af;margin-top:2px;">裏の真実：${ae.truthView}</div>
        </div>
      `).join('');
    }

    els.aarOverlay.classList.remove('hidden');
    if (window.CIC.Audio) {
      window.CIC.Audio.setBgmMode('BRIEFING');
      if (sim.state.result === 'victory') window.CIC.Audio.victoryFanfare();
      else window.CIC.Audio.defeatJingle();
    }
  }

  function drawAarFrame(idx) {
    const snaps = sim.state.snapshots;
    if (!snaps.length) return;
    const clamped = Math.max(0, Math.min(snaps.length - 1, idx));
    const snap = snaps[clamped];
    els.aarReplayTime.textContent = sim.formatTime(snap.time);
    window.CIC.Render.drawTacticalMap(els.aarCanvas, sim, { mode: aarViewMode, snapshot: snap });
  }

  // ==================== 作戦後・人事査定モーダル ====================
  function openAppraisalModal() {
    appraisalCandidates = window.CIC.Campaign.buildAppraisalCandidates(campaign, sim);
    appraisalGrades = {};
    appraisalCandidates.forEach(c => { appraisalGrades[c.officer.id] = 'B'; });
    // デフォルトアドバイザーは情報分析官（hqOfficers[1]）
    const defAdv = campaign.roster.hqOfficers[1] || campaign.roster.hqOfficers[0] || appraisalCandidates[0].officer;
    appraisalAdvisorId = defAdv ? defAdv.id : null;
    els.aarOverlay.classList.add('hidden');
    els.appraisalOverlay.classList.remove('hidden');
    renderAppraisalModal();

    // 初回（OP-01終了後）のみ人事査定チュートリアルポップアップを表示
    if (campaign && campaign.stageIndex === 0 && !campaign.tutAppraisalShown) {
      campaign.tutAppraisalShown = true;
      const opsOff = (campaign.roster && campaign.roster.hqOfficers && campaign.roster.hqOfficers[0]) || null;
      openTacticalPopup([{
        badge: '⏸ 初回ガイド — 戦後・人事査定（S〜D評価）',
        title: '作戦後の「人事査定」が次戦の予算と士気を左右します',
        speakerOfficer: opsOff,
        quote: 'この国では契約・成果主義が徹底しているので、相対評価が必要です。一方で、軍上層部の政治介入・縁故コネにも気を配らねばなりません。',
        doneLabel: '了解、査定を開始する ▶',
        bodyHtml: `
          <ul>
            <li><strong>相対評価の罠：</strong>全員を高評価（S/A）にすると上層部から「甘すぎる」と減点され、次戦の支給予算が削られます（上部の相対評価収支を確認しましょう）。</li>
            <li><strong>上層部のお気に入り枠（👑）：</strong>実績と関係なく高評価を期待される枠があります。忖度して予算を取るか、実力主義で突っぱねるかは司令官次第です。</li>
            <li><strong>アドバイザーの推奨案：</strong>迷ったら右上の<strong>「推奨案を一括反映」</strong>から微調整するとスムーズです（※選んだ参謀の性格によって評価に偏りが出ます）。</li>
          </ul>
        `
      }]);
    }
  }

  function renderAppraisalModal() {
    const allOfficers = appraisalCandidates.map(c => c.officer);
    const advisor = allOfficers.find(o => o.id === appraisalAdvisorId) || allOfficers[0];
    currentAdvice = window.CIC.Campaign.generateAppraisalAdvice(advisor, appraisalCandidates, sim);

    // アドバイザー選択バー
    if (els.appraisalAdvisorBar) {
      const advOpts = allOfficers.map(o => `<option value="${o.id}" ${advisor && o.id === advisor.id ? 'selected' : ''}>${o.slotLabel} — ${o.rank} ${o.name}</option>`).join('');
      els.appraisalAdvisorBar.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
          <div style="display:flex;align-items:center;gap:8px;">
            ${advisor ? getPortrait(advisor, 34) : ''}
            <span style="color:#93c5fd;font-weight:bold;">🗣️ 査定アドバイザー選択：</span>
            <select id="selectAppraisalAdvisor" style="background:#08121f;color:#fff;border:1px solid #38bdf8;border-radius:4px;padding:4px 8px;font-size:12px;">
              ${advOpts}
            </select>
          </div>
          <button class="btn warn btn-xs" id="btnApplyAdvisorRec">💡 このアドバイザーの推奨案を一括反映</button>
        </div>
        <div style="margin-top:6px;color:#fde68a;font-size:11.5px;">${advisor ? `<strong>${advisor.name}：</strong>` : ''}${currentAdvice.summary}</div>
      `;
    }

    // 相対評価（S=+2, A=+1, B=0, C=-1, D=-2）の収支バランス集計
    const gradePts = { S: 2, A: 1, B: 0, C: -1, D: -2 };
    let plusPts = 0;
    let minusPts = 0;
    appraisalCandidates.forEach(c => {
      const pt = gradePts[appraisalGrades[c.officer.id] || 'B'] || 0;
      if (pt > 0) plusPts += pt;
      if (pt < 0) minusPts += Math.abs(pt);
    });
    const netBalance = plusPts - minusPts;
    const isPerfectBal = netBalance === 0 && plusPts >= 1;
    const isOkBal = Math.abs(netBalance) === 1 && plusPts >= 1;
    const isTooSweet = netBalance >= 2;
    const isTooStrict = netBalance <= -3;
    const hqFav = campaign.hqFavor !== undefined ? campaign.hqFavor : 75;

    let balMsg = '<span style="color:#94a3b8;">（収支±0で完璧ボーナス／±1で問題なし）</span>';
    if (isPerfectBal) balMsg = '<span style="color:#4ade80;font-weight:bold;">🎖️ 収支±0！ 完璧な相対評価バランス（上層部評価+8＆管理手当+70Cr）</span>';
    else if (isOkBal) balMsg = '<span style="color:#38bdf8;font-weight:bold;">👌 概ね適正範囲（問題なし・上層部評価+2）</span>';
    else if (isTooSweet) balMsg = '<span style="color:#f87171;font-weight:bold;">⚠️ 甘すぎ（+評価過多）！ 誰かを上げるなら誰かを下げないと上層部から減点！</span>';
    else if (isTooStrict) balMsg = '<span style="color:#fb923c;font-weight:bold;">⚠️ 厳しすぎ（-評価過多）！ 組織全体が萎縮します</span>';

    els.appraisalSummaryBar.innerHTML = `
      <div>
        相対評価収支：
        <strong style="color:#4ade80;">+${plusPts}</strong> ／ <strong style="color:#f87171;">-${minusPts}</strong>
        （S:+2 / A:+1 / C:-1 / D:-2） ${balMsg}
      </div>
      <div>
        🏛️ 上層部評価：<strong style="color:#a78bfa;">${hqFav}%</strong>
        <span style="color:#94a3b8;font-size:11px;margin-left:4px;">（今作戦の支給予算に直結）</span>
      </div>
    `;

    const grades = ['S', 'A', 'B', 'C', 'D'];
    els.appraisalList.innerHTML = appraisalCandidates.map((c) => {
      const o = c.officer;
      const curG = appraisalGrades[o.id] || 'B';
      const favBadge = c.isHqFavorite ? `<span class="hq-fav-badge" title="${c.favReason}">${c.favReason}</span>` : '';
      const adv = currentAdvice.byId[o.id];
      const advHtml = adv
        ? `<div class="appraisal-advice-note">💬 ${advisor.name}推奨 <strong>[${adv.recGrade}]</strong>：${adv.comment}</div>`
        : '';
      return `
        <div class="appraisal-row ${c.isHqFavorite ? 'is-hq-fav' : ''}" style="flex-direction:column;align-items:stretch;">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
            <div style="display:flex;align-items:center;gap:8px;min-width:0;">
              <div data-off="${o.id}" style="cursor:pointer;flex-shrink:0;">${getPortrait(o, 36)}</div>
              <div style="min-width:0;">
                <div style="font-weight:bold;color:#fff;font-size:12px;">${o.slotLabel} — ${o.rank} ${o.name}${renderTagBadges(o)}${favBadge}</div>
                <div style="font-size:10.5px;color:#93c5fd;margin-top:1px;">今作戦実績：${c.summaryText}</div>
              </div>
            </div>
            <div class="grade-group">
              ${grades.map(g => `<button class="grade-btn ${curG === g ? `active g-${g}` : ''}" data-appoff="${o.id}" data-grade="${g}">${g}</button>`).join('')}
            </div>
          </div>
          ${advHtml}
        </div>
      `;
    }).join('');
  }

  let inquisitionSelectedIds = [];
  function openInquisitionModal() {
    if (!campaign || !els.inquisitionOverlay) return;
    inquisitionSelectedIds = [];
    const cands = window.CIC.Campaign.getInquisitionCandidates(campaign);
    els.inquisitionIntro.classList.remove('hidden');
    els.inquisitionList.classList.remove('hidden');
    els.inquisitionResultBox.classList.add('hidden');
    els.inquisitionResultBox.innerHTML = '';
    els.btnInquisitionSkip.classList.remove('hidden');
    els.btnInquisitionSubmit.classList.remove('hidden');
    els.btnInquisitionSubmit.disabled = true;
    els.btnInquisitionDone.classList.add('hidden');
    els.inquisitionCountBadge.textContent = '選択中: 0 / 最大2名';

    els.inquisitionList.innerHTML = cands.map((item) => {
      const o = item.officer;
      const tagsHtml = renderTagBadges(o);
      const clipHtml = item.clips.length > 0
        ? item.clips.slice(-2).map(c => `<div style="font-size:10px;color:#fde68a;margin-top:2px;">[${escapeHtml(c.stage)}] ${escapeHtml(c.text)}</div>`).join('')
        : `<div style="font-size:10px;color:#64748b;margin-top:2px;">注目発言クリップなし</div>`;
      return `
        <div class="inq-card" data-inq-id="${o.id}">
          <div style="display:flex;gap:8px;align-items:center;">
            <div>${getPortrait(o, 40)}</div>
            <div style="flex:1;min-width:0;">
              <div style="font-weight:bold;font-size:12px;color:#f8fafc;">${escapeHtml(o.rank)} ${escapeHtml(o.name)} ${tagsHtml}</div>
              <div style="font-size:10.5px;color:#93c5fd;">${escapeHtml(item.statusLabel)} ／ クリップ ${item.clips.length}件</div>
            </div>
          </div>
          ${clipHtml}
        </div>
      `;
    }).join('');
    els.inquisitionOverlay.classList.remove('hidden');
  }

  function runInquisitionVerdict(accusedIds) {
    const res = window.CIC.Campaign.resolveInquisition(campaign, accusedIds);
    if (window.CIC.Storage) window.CIC.Storage.saveCampaign(campaign);
    els.inquisitionIntro.classList.add('hidden');
    els.inquisitionList.classList.add('hidden');
    els.btnInquisitionSkip.classList.add('hidden');
    els.btnInquisitionSubmit.classList.add('hidden');
    els.btnInquisitionDone.classList.remove('hidden');

    let html = '';
    if (res.verdicts.length === 0) {
      html += `<div class="inq-verdict-card" style="background:#0f172a;border:1px solid #475569;"><strong>🤔 指名を見送りました</strong><br>憲兵隊による自動摘発・事後検証へ移行します。</div>`;
    } else {
      res.verdicts.forEach((v) => {
        if (v.hit) {
          if (window.CIC.Audio) window.CIC.Audio.victoryFanfare();
          html += `
            <div class="inq-verdict-card hit">
              <div style="display:flex;gap:10px;align-items:center;margin-bottom:6px;">
                ${getPortrait(v.officer, 44, 'panic')}
                <div><strong style="color:#4ade80;font-size:13px;">🎯 摘発的中！ ${escapeHtml(v.officer.rank)} ${escapeHtml(v.officer.name)} は新政権の内通者だった！</strong><br><span style="font-size:11px;color:#bbf7d0;">防諜ボーナス +1,500pt ／ 特別予算 +250 Cr ／ 全現役信頼 +8</span></div>
              </div>
              <div style="color:#e2e8f0;">${escapeHtml(v.denialLine)}</div>
              <div style="color:#93c5fd;margin-top:4px;">${escapeHtml(v.evidenceLine)}</div>
              <div style="color:#fca5a5;margin-top:4px;font-weight:bold;">${escapeHtml(v.confessionLine)}</div>
            </div>
          `;
        } else {
          if (window.CIC.Audio) window.CIC.Audio.urgentAlert();
          html += `
            <div class="inq-verdict-card miss">
              <div style="display:flex;gap:10px;align-items:center;margin-bottom:6px;">
                ${getPortrait(v.officer, 44, 'angry')}
                <div><strong style="color:#f87171;font-size:13px;">💀 痛恨の冤罪！ ${escapeHtml(v.officer.rank)} ${escapeHtml(v.officer.name)} は潔白だった！</strong><br><span style="font-size:11px;color:#fecaca;">本人の信頼は底へ暴落（OP-06で命令完全拒否！）／ 全現役メンバーの信頼 -12</span></div>
              </div>
              <div style="color:#fca5a5;font-weight:bold;">${escapeHtml(v.protestLine)}</div>
              <div style="color:#fde68a;margin-top:4px;">${escapeHtml(v.clearedLine)}</div>
            </div>
          `;
        }
      });
    }
    if (res.caughtActive.length > 0 || res.caughtBench.length > 0 || res.caughtPoolOnly.length > 0) {
      html += `<div style="background:#0b1726;border:1px solid #334155;border-radius:5px;padding:8px 10px;font-size:11.5px;color:#cbd5e1;line-height:1.6;">`;
      if (res.caughtActive.length > 0) html += `🕵️ 未摘発だった現役内通者 <strong>${escapeHtml(res.caughtActive.join('・'))}</strong> が逃亡・拘束されました（予備プールから補充済み）。<br>`;
      if (res.caughtBench.length > 0) html += `🕵️ 事前に控えへ外していた <strong>${escapeHtml(res.caughtBench.join('・'))}</strong> も内通者と判明し拘束されました！<br>`;
      if (res.caughtPoolOnly.length > 0) html += `🕵️ 予備プール潜伏中の内通者（${escapeHtml(res.caughtPoolOnly.join('・'))}）も同時拘束されました。`;
      html += `</div>`;
    }
    els.inquisitionResultBox.innerHTML = html;
    els.inquisitionResultBox.classList.remove('hidden');
  }

  // ==================== インターミッション画面 ====================
  function openIntermission() {
    const ev = sim.computeAarEvaluation();
    // 1) まず人事査定を適用して上層部評価(hqFavor%)を更新！
    if (appraisalCandidates.length > 0) {
      window.CIC.Campaign.applyAppraisalResults(campaign, sim, appraisalGrades, appraisalCandidates);
      appraisalCandidates = [];
    }
    // 2) 更新後の上層部評価%を掛け算して今作戦の支給予算を精算！
    window.CIC.Campaign.prepareIntermission(campaign, sim, ev);
    if (window.CIC.Storage) window.CIC.Storage.saveCampaign(campaign);
    imTab = 'budget';
    swapSelectedId = null;
    els.aarOverlay.classList.add('hidden');
    els.appraisalOverlay.classList.add('hidden');
    els.intermissionOverlay.classList.remove('hidden');
    renderIntermission();

    // OP-05終了後（OP-06突入前）：緊急防諜査問（内通者告発）モーダルを発火
    if (campaign && campaign.pendingInquisition && els.inquisitionOverlay) {
      openInquisitionModal();
      return;
    }

    // 初回（OP-01終了後）インターミッション実践ガイド：レーダー・補給車の増設を体験誘導
    if (campaign && campaign.stageIndex === 0 && !campaign.tutIntermissionShown) {
      campaign.tutIntermissionShown = true;
      const opsOff = (campaign.roster && campaign.roster.hqOfficers && campaign.roster.hqOfficers[0]) || null;
      openTacticalPopup([{
        badge: '⏸ 初回ガイド — インターミッション（編成拡張）',
        title: 'OP-02（本番）に向けて、部隊枠を増設してみましょう！',
        speakerOfficer: opsOff,
        quote: 'OP-02からはいよいよ本番（誤報・偽無線・誤射リスク解禁）です！ まずは「🔧 兵器開発・兵科換装」タブで、7隊目（レーダー車）や8隊目（補給車）を増設してみましょう！',
        doneLabel: '🔧 編成拡張タブを開いてみる ▶',
        bodyHtml: `
          <ul>
            <li><strong>第7隊（📡 レーダー・電子戦車隊）：</strong>マップ上の偽反応（ゴースト）を看破し、索敵精度を引き上げます。</li>
            <li><strong>第8隊（📦 兵站・補給車隊）：</strong>前線部隊へ現地で弾薬補給・応急修理を行い、継戦能力を支えます。</li>
            <li><strong>その他のタブ：</strong>増設が終わったら「💰 陳情・設備投資」や「📊 組織サーベイ・福利厚生」も確認してから出撃しましょう。</li>
          </ul>
        `
      }], () => {
        imTab = 'units';
        renderIntermission();
      });
    } else if (campaign && campaign.stageIndex >= 1 && !campaign.tutAwakenHintShown) {
      // 前線で苦戦した頭脳派（鈴木翔太など）がまだ現場にいる場合、次のインターミッションで本部異動を自然提案！
      const awakenCand = (campaign.roster && campaign.roster.fieldOfficers || []).find(o =>
        o.hadFieldStruggle && !o.hqAwakened && o._h && o._h.analysis >= 62 && o._h.courage <= 38
      );
      if (awakenCand) {
        campaign.tutAwakenHintShown = true;
        const intelOff = (campaign.roster && campaign.roster.hqOfficers && campaign.roster.hqOfficers[1]) || (campaign.roster && campaign.roster.hqOfficers && campaign.roster.hqOfficers[0]) || null;
        openTacticalPopup([{
          badge: '💡 参謀からの人事提案 — 適材適所',
          title: `${awakenCand.name} の「本部への配置転換」を検討してみませんか？`,
          speakerOfficer: intelOff,
          quote: `司令官、先ほどの作戦で前線では苦戦していた ${awakenCand.name} ですが、通信ログや戦術理論を見る限り「前線向きではないが、後方・本部なら活きる頭脳派」の可能性があります。`,
          doneLabel: '🎖 昇進・配置転換タブを見る ▶',
          bodyHtml: `
            <ul>
              <li><strong>現場⇔本部の配置転換：</strong>「🎖 昇進・配置転換」タブで2名をクリックすると、現場部隊長と本部参謀を入れ替えられます。</li>
              <li><strong>適材適所の効果：</strong>実戦の恐怖に弱い頭脳派でも、本部スタッフへ回すと本来の分析力・理論力を発揮するかもしれません。</li>
            </ul>
          `
        }], () => {
          imTab = 'roster';
          renderIntermission();
        });
      }
    }
  }

  function renderIntermission() {
    els.imBudget.textContent = `${campaign.budget}`;
    if (els.imHqFavor) els.imHqFavor.textContent = `${campaign.hqFavor !== undefined ? campaign.hqFavor : 75}%`;
    els.imPropPct.textContent = `${campaign.propagandaAdvantage}%`;
    els.imPropFill.style.width = `${campaign.propagandaAdvantage}%`;

    // 次作戦ボタンの動的ラベル＆政治・査定フィードバックバナー
    const nextStage = window.CIC.Campaign.STAGES[Math.min(campaign.stageIndex + 1, window.CIC.Campaign.STAGES.length - 1)];
    if (nextStage) {
      els.btnNextStage.textContent = `${nextStage.code}：${nextStage.name.replace(/^.*?：/, '')} へ出撃 →`;
    }
    const banners = [];
    if (campaign.lastBudgetCalcNote) banners.push(campaign.lastBudgetCalcNote);
    if (campaign.lastAppraisalBanner) banners.push(campaign.lastAppraisalBanner);
    if (campaign.lastPoliticalBanner) banners.push(campaign.lastPoliticalBanner);
    if (banners.length > 0) {
      els.imPoliticalBanner.style.display = 'block';
      els.imPoliticalBanner.style.whiteSpace = 'pre-line';
      els.imPoliticalBanner.textContent = banners.join('\n\n');
    } else {
      els.imPoliticalBanner.style.display = 'none';
    }

    document.querySelectorAll('[data-imtab]').forEach(b => {
      b.classList.toggle('active', b.dataset.imtab === imTab);
    });

    if (imTab === 'budget') {
      const petHtml = campaign.petitions.map(p => {
        const disabled = p.status !== 'pending';
        const statusTxt = p.status === 'approved' ? '<span style="color:#4ade80;">✔ 承認済み</span>'
          : (p.status === 'rejected' ? '<span style="color:#f87171;">✖ 却下（不満蓄積）</span>' : '');
        return `
          <div class="im-card">
            <div style="display:flex;gap:8px;align-items:center;margin-bottom:5px;">
              ${getPortrait(p.officer, 40)}
              <div>
                <div style="font-weight:bold;color:#fff;">${p.title} ${statusTxt}</div>
                <div style="font-size:10.5px;color:#93c5fd;">申請：${p.officer.slotLabel} ${p.officer.name} ／ 費用：<strong>${p.cost} Cr</strong></div>
              </div>
            </div>
            <div style="color:#fde68a;font-size:11px;margin-bottom:5px;">${p.quote}</div>
            <div style="color:#cbd5e1;font-size:11px;margin-bottom:6px;">効果：${p.effectLabel}</div>
            ${!disabled ? `
              <div style="display:flex;gap:6px;">
                <button class="btn primary btn-xs" data-pet="${p.id}" data-act="approve" ${campaign.budget < p.cost ? 'disabled' : ''}>予算を承認 (${p.cost} Cr)</button>
                <button class="btn danger btn-xs" data-pet="${p.id}" data-act="reject">却下する</button>
              </div>
            ` : ''}
          </div>
        `;
      }).join('');

      const u = campaign.upgrades;
      const logLv = u.logistics || 0;
      const logRates = [0.15, 0.35, 0.55, 0.80];
      const investItems = [
        { key: 'firepower', name: '前線火器・徹甲弾強化', cost: 220, desc: `全前線中隊の攻撃力 +12%（現在 Lv.${u.firepower} ＝ 火力+${u.firepower * 12}%）` },
        { key: 'sensors', name: 'センサー・電子戦フィルター強化', cost: 200, desc: `偽無線見抜き+10%・逆探知ダメ+20（現在 Lv.${u.sensors} ＝ 見抜き+${u.sensors * 10}%）` },
        { key: 'logistics', name: '🚚 兵站・補給線インフラ強化', cost: 180, isMax: logLv >= 3, desc: `前線補給線の弾薬回復を強化（現在 Lv.${logLv}/3 ＝ +${logRates[Math.min(3, logLv)]}/秒）` },
        { key: 'cicSpeed', name: 'CIC通信端末・処理系アップグレード', cost: 200, desc: `司令官の命令キュー処理時間 -18%（現在 Lv.${u.cicSpeed} ＝ -${Math.min(55, u.cicSpeed * 18)}%）` },
        { key: 'artilleryMax', name: '支援砲弾・予備戦力の増強', cost: 180, desc: `開始時砲弾+2＆予備隊+1（現在 砲弾${u.artilleryMax} / 予備${u.reserveMax}）` }
      ];

      els.imTabContent.innerHTML = `
        <div class="im-grid-2">
          <div>
            <h3 style="margin-top:0;">現場・本部からの陳情（要望）</h3>
            ${petHtml}
          </div>
          <div>
            <h3 style="margin-top:0;">司令官の自由設備投資（先読み投資）</h3>
            ${investItems.map(it => `
              <div class="im-card" style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
                <div>
                  <div style="font-weight:bold;color:#fff;">${it.name}</div>
                  <div style="color:#94a3b8;font-size:10.5px;">${it.desc}</div>
                </div>
                <button class="btn primary btn-xs" data-invest="${it.key}" data-cost="${it.cost}" ${(it.isMax || campaign.budget < it.cost) ? 'disabled' : ''}>${it.isMax ? 'MAX' : `投資 (${it.cost} Cr)`}</button>
              </div>
            `).join('')}
            <div style="margin-top:8px;padding:8px 10px;background:#0b1929;border:1px solid #1e3a57;border-radius:6px;font-size:11px;color:#93c5fd;">
              💡 部隊の士気・福利厚生ケアは <strong>「📊 組織サーベイ・福利厚生」</strong> タブで匿名アンケート結果を見ながら実施できます！
            </div>
          </div>
        </div>
      `;
    } else if (imTab === 'survey') {
      const survey = window.CIC.Campaign.computeEngagementSurvey(campaign);
      const welfareItems = [
        { key: 'meal', name: '🍛 部隊の食事改善（全体底上げ）', cost: 120, desc: '全メンバーの士気・信頼 +8（バランス良く全体ケア）' },
        { key: 'roof', name: '🔧 兵舎修繕＆危険手当（前線向け）', cost: 100, desc: '前線部隊（現場）全員の士気・信頼 +13' },
        { key: 'coffee', name: '☕ CIC執務室＆コーヒー刷新（本部向け）', cost: 100, desc: '本部スタッフ（後方）全員の士気・信頼 +13' },
        { key: 'junior', name: '🎓 若手将校キャリア支援＆ボーナス（尉官・若手）', cost: 110, desc: '尉官（中尉・大尉）または35歳以下の士気・信頼 +14' },
        { key: 'senior', name: '🍷 幹部慰労会＆功労表彰（佐官・ベテラン）', cost: 110, desc: '佐官（少佐〜大佐）または38歳以上の士気・信頼 +14' },
        { key: 'women', name: '🏥 女性将校向け衛生・休憩設備改善（女性向け）', cost: 90, desc: '女性将校全員の士気・信頼 +16' }
      ];

      els.imTabContent.innerHTML = `
        <div class="im-grid-2">
          <div>
            <h3 style="margin-top:0;">📊 旅団 組織エンゲージメントサーベイ（匿名集計）</h3>
            <div style="font-size:11px;color:#94a3b8;margin-bottom:8px;">※個人の数値は非公開。属性ごとの平均満足度・信頼度から組織の歪みを読み取り、右の施策へ予算配分してください。</div>
            ${survey.groups.map(g => `
              <div class="survey-group-box">
                <div class="survey-group-title">${g.title}</div>
                ${g.rows.map(r => `
                  <div class="survey-row">
                    <span style="color:#e2e8f0;">${r.label} <small style="color:#94a3b8;">(${r.count}名)</small></span>
                    <div class="survey-bar-bg"><div class="survey-bar-fill" style="width:${r.avg}%;background:${r.color};"></div></div>
                    <span style="color:${r.color};font-weight:bold;text-align:right;">${r.avg}% ${r.status}</span>
                  </div>
                `).join('')}
              </div>
            `).join('')}
          </div>
          <div>
            <h3 style="margin-top:0;">💬 匿名フリーコメント（現場の生の声）</h3>
            ${survey.voices.map(v => `
              <div class="survey-voice-card ${v.tone}">${v.text}</div>
            `).join('')}

            <h3>💊 セグメント別 福利厚生・組織ケア（予算投下）</h3>
            ${welfareItems.map(w => `
              <div class="im-card" style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
                <div>
                  <div style="font-weight:bold;color:#fff;">${w.name}</div>
                  <div style="color:#94a3b8;font-size:10.5px;">${w.desc}</div>
                </div>
                <button class="btn primary btn-xs" data-welfare="${w.key}" data-cost="${w.cost}" ${(campaign.budget < w.cost || campaign.welfareUsed[w.key]) ? 'disabled' : ''}>
                  ${campaign.welfareUsed[w.key] ? '実施済' : `実施 (${w.cost} Cr)`}
                </button>
              </div>
            `).join('')}
          </div>
        </div>
      `;
    } else if (imTab === 'units') {
      const cat = window.CIC.Campaign.UNIT_CATALOG;
      const tiers = campaign.unitTiers || {};
      const expandCost = 260;
      const canExpand = (campaign.maxFieldSlots || 6) < 8 && campaign.roster.pool.length > 0;
      const nextStObj = window.CIC.Campaign.STAGES[campaign.stageIndex];
      const isOp6FreeReclass = Boolean(nextStObj && nextStObj.code === 'OP-06');
      const reclassCost = isOp6FreeReclass ? 0 : 50;

      const squadRows = campaign.roster.fieldOfficers.map((o, idx) => {
        const spec = window.CIC.Campaign.getUnitSpecForOfficer(campaign, o, idx);
        const options = Object.values(cat).map(def =>
          `<option value="${def.id}" ${def.id === spec.classId ? 'selected' : ''}>${def.icon} ${def.label} (Tier.${tiers[def.id] || 1})</option>`
        ).join('');
        return `
          <div class="im-card" style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
            <div style="display:flex;align-items:center;gap:7px;">
              ${getPortrait(o, 34)}
              <div>
                <div style="font-weight:bold;color:#fff;">${o.slotLabel}（${o.rank} ${o.name}）</div>
                <div style="font-size:10px;color:#93c5fd;">現在：${spec.icon} ${spec.label} ／ ${spec.roleSummary}</div>
              </div>
            </div>
            <div style="display:flex;align-items:center;gap:4px;">
              <select class="unit-class-select" data-swapunit="${o.id}" style="background:#08121f;color:#fff;border:1px solid #334155;padding:3px 5px;border-radius:4px;font-size:11px;">
                ${options}
              </select>
              <button class="btn primary btn-xs" data-applyclass="${o.id}" ${campaign.budget < reclassCost ? 'disabled' : ''}>${isOp6FreeReclass ? '換装(無償)' : '換装(50Cr)'}</button>
            </div>
          </div>
        `;
      }).join('');

      const devRows = Object.values(cat).map(def => {
        const curT = tiers[def.id] || 1;
        const isMax = curT >= 3;
        const nextCost = isMax ? 0 : def.devCosts[curT];
        const artyExtra = def.id === 'artillery' ? (curT === 1 ? '・射程360→410(HQから前線到達)' : (curT === 2 ? '・射程410→460(広域制圧)' : '・超長射程460')) : '';
        const tierPerk = curT === 1
          ? `次(Tier2)：HP/火力+22%・悪路減速軽減・弾薬消費-15%${artyExtra}`
          : (curT === 2 ? `次(Tier3)：HP/火力+44%・弾薬消費-25%・IFF誤射被害半減${artyExtra}` : `全特性解放済（悪路軽減・弾薬-25%・IFF誤射被害半減${artyExtra}）`);
        return `
          <div class="im-card" style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
            <div>
              <div style="font-weight:bold;color:#fff;">${def.icon} ${def.label} <span style="color:#facc15;font-size:10.5px;">Tier ${curT}/3</span></div>
              <div style="font-size:10.5px;color:#93c5fd;">現在：${def.tiers[curT - 1]} ${isMax ? '（開発完了）' : `→ 次：${def.tiers[curT]}`}</div>
              <div style="font-size:10px;color:#86efac;">${tierPerk}</div>
            </div>
            <button class="btn primary btn-xs" data-devclass="${def.id}" ${(isMax || campaign.budget < nextCost) ? 'disabled' : ''}>
              ${isMax ? 'MAX' : `開発 (${nextCost} Cr)`}
            </button>
          </div>
        `;
      }).join('');

      const expandGuideBanner = (campaign.stageIndex === 0 && !campaign.tutExpandDone && canExpand)
        ? `<div style="margin-bottom:8px;padding:7px 10px;background:rgba(14,116,144,0.28);border:1px solid #38bdf8;border-radius:5px;font-size:11.5px;color:#e0f2fe;">💡 <strong>初回実践ガイド：</strong>右上の <strong>「➕ 中隊枠を増設 (260 Cr)」</strong> を押して、まずは第7隊（📡 レーダー・電子戦車隊）や第8隊（📦 兵站・補給車隊）を部隊に加えてみましょう！</div>`
        : '';

      const op6ReclassBanner = isOp6FreeReclass
        ? `<div style="margin-bottom:8px;padding:7px 10px;background:rgba(153,27,27,0.32);border:1px solid #f59e0b;border-radius:5px;font-size:11.5px;color:#fef3c7;">🔥 <strong>【OP-06 総力戦・緊急装備復帰】</strong> 統合幕僚長の非常避難宣言により、OP-04/05で軽装化した部隊の<strong>兵科換装費が完全無償（0 Cr）</strong>となりました！ 主力戦車・自走砲へ戻して最終決戦へ備えましょう！</div>`
        : '';

      els.imTabContent.innerHTML = `
        ${expandGuideBanner}
        ${op6ReclassBanner}
        <div class="im-grid-2">
          <div>
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
              <h3 style="margin:0;border:none;">中隊編成・兵科換装（現在 ${campaign.roster.fieldOfficers.length}/8 中隊）</h3>
              <button class="btn warn btn-xs" id="btnExpandSlot" ${(!canExpand || campaign.budget < expandCost) ? 'disabled' : ''}>
                ${canExpand ? `➕ 中隊枠を増設 (${expandCost} Cr)` : '最大8中隊に到達'}
              </button>
            </div>
            ${squadRows}
          </div>
          <div>
            <h3 style="margin-top:0;">8兵科 兵器開発ツリー（Tier 1 → 2 → 3）</h3>
            ${devRows}
          </div>
        </div>
      `;
    } else if (imTab === 'roster') {
      const renderMemberCard = (o) => {
        const m = window.CIC.Campaign && window.CIC.Campaign.getMoraleInfo ? window.CIC.Campaign.getMoraleInfo(o) : { icon: '🙂', label: '良好', color: '#38bdf8', desc: '標準' };
        const promoPerk = o.roleType === 'hq' ? '★参謀長格(偽無線+15%/猶予+12s)' : '★前線エース(HP・火力・好機+15%)';
        return `
        <div class="im-card ${swapSelectedId === o.id ? 'selected-swap' : ''}" style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
          <div style="display:flex;align-items:center;gap:8px;">
            <div data-off="${o.id}" style="cursor:pointer;">${getPortrait(o, 40)}</div>
            <div>
              <div style="font-weight:bold;color:#fff;">${o.slotLabel} — ${o.rank} ${o.name}${renderTagBadges(o)}</div>
              <div style="font-size:10.5px;color:${m.color};" title="${m.desc}">士気: ${m.icon} ${m.label}（${m.desc}）</div>
              <div style="font-size:10px;color:#94a3b8;">${o.bio.academy} ${o.promoted ? `<span style="color:#facc15;font-weight:bold;">${promoPerk}</span>` : ''}</div>
            </div>
          </div>
          <div style="display:flex;gap:4px;">
            <button class="btn btn-xs" data-swap="${o.id}">${swapSelectedId === o.id ? '選択中' : '配置転換'}</button>
            <button class="btn warn btn-xs" data-promote="${o.id}" ${campaign.promotionSlots <= 0 ? 'disabled' : ''}>昇進</button>
            <button class="btn btn-xs" data-off="${o.id}">📓</button>
          </div>
        </div>
      `;
      };

      els.imTabContent.innerHTML = `
        <div style="background:#0c1c2e;border:1px solid #1e3a57;border-radius:6px;padding:7px 10px;font-size:11.5px;color:#bae6fd;margin-bottom:8px;line-height:1.55;">
          <strong>🎖️ 残り昇進枠：${campaign.promotionSlots}名</strong>（選ばれない野心家は嫉妬して士気低下）<br>
          <span style="color:#fde047;">★現場昇進特権</span>：HP・火力・好機成功率+15%、即断の隊列乱れ半減、熟考待機-2秒 ／
          <span style="color:#fde047;">★本部昇進特権</span>：偽無線見抜き+15%、決裁猶予+12秒（熟考型の弱点克服！）
        </div>
        <div class="im-grid-2">
          <div>
            <h3 style="margin-top:0;">現場指揮官（${campaign.roster.fieldOfficers.length}名）</h3>
            ${campaign.roster.fieldOfficers.map(renderMemberCard).join('')}
          </div>
          <div>
            <h3 style="margin-top:0;">本部スタッフ（${campaign.roster.hqOfficers.length}名）</h3>
            ${campaign.roster.hqOfficers.map(renderMemberCard).join('')}
          </div>
        </div>
      `;
    } else if (imTab === 'recruit') {
      const activeList = campaign.roster.fieldOfficers.concat(campaign.roster.hqOfficers);
      const replaceOptions = activeList.map(o => `<option value="${o.id}">${o.slotLabel}：${o.rank} ${o.name}</option>`).join('');
      const candidates = campaign.roster.pool.slice(0, 6);

      els.imTabContent.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;font-size:12px;gap:8px;flex-wrap:wrap;">
          <span style="color:#bae6fd;">大量人材プール（全${campaign.roster.pool.length}名中 6名をピックアップ）— 履歴書と過去査定から逸材を見抜こう！</span>
          <div style="display:flex;align-items:center;gap:8px;">
            <button class="btn warn btn-xs" id="btnShufflePool" title="予備人材プールから別の候補6名を表示します">🔀 候補シャッフル</button>
            <span>
              交代対象：
              <select id="recruitTargetSelect" style="background:#0f1e30;color:#fff;border:1px solid #334155;padding:3px 6px;border-radius:4px;">
                ${replaceOptions}
              </select>
            </span>
          </div>
        </div>
        <div class="im-grid-2">
          ${candidates.map(c => `
            <div class="im-card">
              <div style="display:flex;gap:8px;align-items:center;margin-bottom:5px;">
                ${getPortrait(c, 42)}
                <div style="flex:1;">
                  <div style="font-weight:bold;color:#fff;">${c.rank} ${c.name}（${c.age}歳）</div>
                  <div style="font-size:10.5px;color:#93c5fd;">${c.bio.academy}</div>
                </div>
                <button class="btn primary btn-xs" data-recruit="${c.id}">採用・交代</button>
              </div>
              <div style="font-size:10.5px;color:#fde68a;margin-bottom:5px;">${c.bio.bossComment}</div>
              <table class="career-table" style="font-size:10px;">
                <tr><th>年度</th><th>所属</th><th>査定</th><th>表彰</th><th>懲戒</th></tr>
                ${c.bio.history.map(h => `<tr><td>${h.year}</td><td>${h.post}</td><td><strong>${h.grade}</strong></td><td>${h.awards}</td><td style="color:${h.penalties > 0 ? '#f87171' : '#cbd5e1'};">${h.penalties}</td></tr>`).join('')}
              </table>
            </div>
          `).join('')}
        </div>
      `;
    }
  }

  // 信長の野望／三国志風：6角形SVGレーダーチャート生成
  function buildCommanderRadarSvg(stats) {
    const cx = 104, cy = 92, r = 64;
    const axes = [
      { key: 'leadership', label: '統率', angle: -90 },
      { key: 'intelligence', label: '知略', angle: -30 },
      { key: 'hr', label: '人事', angle: 30 },
      { key: 'politics', label: '政治', angle: 90 },
      { key: 'charisma', label: '人望', angle: 150 },
      { key: 'benevolence', label: '仁徳', angle: 210 }
    ];
    const pt = (deg, ratio) => {
      const rad = (deg * Math.PI) / 180;
      return [cx + Math.cos(rad) * r * ratio, cy + Math.sin(rad) * r * ratio];
    };
    const rings = [0.33, 0.66, 1.0].map(ratio => {
      const pts = axes.map(a => pt(a.angle, ratio).map(v => v.toFixed(1)).join(',')).join(' ');
      return `<polygon points="${pts}" fill="none" stroke="#1e3a57" stroke-width="1" />`;
    }).join('');
    const spokes = axes.map(a => {
      const [x, y] = pt(a.angle, 1.0);
      return `<line x1="${cx}" y1="${cy}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}" stroke="#1e3a57" stroke-width="1" />`;
    }).join('');
    const dataPts = axes.map(a => pt(a.angle, Math.max(0.1, (stats[a.key] || 50) / 100)).map(v => v.toFixed(1)).join(',')).join(' ');
    const labels = axes.map(a => {
      const [lx, ly] = pt(a.angle, 1.24);
      return `<text x="${lx.toFixed(1)}" y="${(ly + 3).toFixed(1)}" text-anchor="middle" fill="#bae6fd" font-size="10.5" font-weight="bold">${a.label}</text>`;
    }).join('');
    return `
      <svg width="208" height="184" viewBox="0 0 208 184" style="display:block;margin:0 auto;">
        ${rings}
        ${spokes}
        <polygon points="${dataPts}" fill="rgba(56, 189, 248, 0.28)" stroke="#38bdf8" stroke-width="2" />
        ${labels}
      </svg>
    `;
  }

  function showEndingOverlay() {
    const ev = sim.computeAarEvaluation();
    // 最終戦（OP-06）の履歴を追加
    if (!campaign.history.some(h => h.stageId === sim.state.stage.id)) {
      window.CIC.Campaign.prepareIntermission(campaign, sim, ev);
    }
    // キャンペーン完走でHARD（地獄の中間管理職・人狼モード）およびアーカイブを段階解放
    const wasHardUnlocked = window.CIC.Storage && window.CIC.Storage.isHardUnlocked ? window.CIC.Storage.isHardUnlocked() : true;
    const prevArchiveLv = (window.CIC.Storage && window.CIC.Storage.getArchiveClearance) ? window.CIC.Storage.getArchiveClearance() : 0;
    if (window.CIC.Storage && window.CIC.Storage.unlockHardMode) {
      window.CIC.Storage.unlockHardMode();
    }
    const clearCount = (window.CIC.Storage && window.CIC.Storage.incrementClearCount)
      ? window.CIC.Storage.incrementClearCount()
      : 1;
    const finalSummary = window.CIC.Campaign.calculateCampaignFinalScore(campaign);
    const diffNow = (campaign && campaign.difficulty) || 'normal';
    const isLv3ByHard = diffNow === 'hard';
    const isLv3ByNormal = diffNow === 'normal' && (finalSummary.wins >= 6 || (campaign.moleBonusScore || 0) > 0);
    const isLv3ByReplay = clearCount >= 2;
    const earnedArchLv = (isLv3ByHard || isLv3ByNormal || isLv3ByReplay)
      ? 3
      : (diffNow === 'normal' ? 2 : 1);
    const newArchiveLv = (window.CIC.Storage && window.CIC.Storage.grantArchiveClearance)
      ? window.CIC.Storage.grantArchiveClearance(earnedArchLv)
      : Math.max(prevArchiveLv, earnedArchLv);
    const justUnlockedHard = !wasHardUnlocked;
    const justRaisedArchive = newArchiveLv > prevArchiveLv;
    const isArchiveAvailable = newArchiveLv >= 1;
    const lv3Reason = isLv3ByHard
      ? 'HARD完走'
      : (isLv3ByNormal ? 'NORMAL優秀戦績（全勝／防諜成功）' : (isLv3ByReplay ? `累計${clearCount}周完走` : 'クリアランス達成'));
    const archUnlockText = newArchiveLv >= 3
      ? `📂 【機密クリアランス最高位 Lv.3 達成】${lv3Reason}！『独立市民連邦（CIC）機密歴史アーカイブ』全8章が完全開示されました！`
      : (newArchiveLv === 2
        ? '📂 【機密クリアランス Lv.2 昇格】NORMAL完走！『機密歴史アーカイブ』第0〜4章＋第7章（トレードオフ層）が開示されました！（第5〜6章・第7章機密補遺はHARDクリア／NORMAL全勝・防諜成功／累計2周完走で完全開示）'
        : '📂 【機密クリアランス Lv.1 付与】EASY完走！『機密歴史アーカイブ』第0〜2章＋第7章（公開仕様部）が開示されました！（NORMALクリア／累計2周完走等で続きが解放）');
    if (window.CIC.Online) {
      window.CIC.Online.trackEvent('ending_reached', {
        difficulty: (campaign && campaign.difficulty) || 'normal',
        final_score: finalSummary.finalScore,
        wins: finalSummary.wins,
        grand_title: finalSummary.grandTitle
      });
    }
    const endingRunId = `run_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const savedCallsign = (window.CIC.Online && window.CIC.Online.getSavedCallsign()) || 'COMMANDER';
    const wins = finalSummary.wins;
    const totalFF = finalSummary.totalFF;
    const totalCivDmg = finalSummary.totalCivDmg || 0;
    const totalKills = finalSummary.totalKills;
    const totalClaimed = finalSummary.totalClaimed;
    const grandTitle = finalSummary.grandTitle || '歴戦のCIC司令官';
    const epilogue = finalSummary.epilogue || '首都を守り抜いた。';
    const cs = finalSummary.commanderStats || { leadership: 70, intelligence: 70, hr: 70, politics: 70, charisma: 70, benevolence: 70 };

    const statDefs = [
      { key: 'leadership', label: '統率', color: '#38bdf8' },
      { key: 'intelligence', label: '知略', color: '#a855f7' },
      { key: 'hr', label: '人事', color: '#22c55e' },
      { key: 'politics', label: '政治', color: '#f59e0b' },
      { key: 'charisma', label: '人望', color: '#ec4899' },
      { key: 'benevolence', label: '仁徳', color: '#14b8a6' }
    ];
    const statBarsHtml = statDefs.map(sd => {
      const val = cs[sd.key] || 50;
      const valCol = val >= 90 ? '#fde047' : (val >= 75 ? '#4ade80' : (val < 50 ? '#f87171' : '#fff'));
      return `
        <div class="ending-stat-row">
          <span class="ending-stat-label">${sd.label}</span>
          <div class="ending-stat-track"><div class="ending-stat-fill" style="width:${val}%;background:${sd.color};"></div></div>
          <span class="ending-stat-val" style="color:${valCol};">${val}</span>
        </div>
      `;
    }).join('');
    const traitHtml = (finalSummary.traits || []).map(t => `<span class="ending-trait-pill">${t}</span>`).join('');
    const fmtSign = (n) => (n >= 0 ? `+${n.toLocaleString()}` : `${n.toLocaleString()}`);

    const histRows = campaign.history.map(h => `
      <tr>
        <td><strong>${h.code}</strong></td>
        <td style="text-align:left;">${h.name}</td>
        <td>${h.result === 'victory' ? '<span style="color:#4ade80;">勝利</span>' : '<span style="color:#f87171;">撤退/敗北</span>'}</td>
        <td><strong>${h.rank}</strong></td>
        <td>${h.title}</td>
        <td>${h.kills} (申告${h.reportedKills})</td>
        <td style="color:${h.friendlyFire > 0 ? '#f87171' : '#cbd5e1'};">${h.friendlyFire}</td>
      </tr>
    `).join('');

    const allRoster = campaign.roster.fieldOfficers.concat(campaign.roster.hqOfficers);
    const enmaCards = allRoster.map(o => {
      const epilogueLine = (window.CIC.Campaign && window.CIC.Campaign.buildOfficerEpilogue)
        ? window.CIC.Campaign.buildOfficerEpilogue(o)
        : '';
      return `
      <div class="im-card" style="display:flex;gap:8px;align-items:flex-start;">
        ${getPortrait(o, 36)}
        <div style="flex:1;min-width:0;">
          <div style="font-weight:bold;color:#fff;">${o.slotLabel} — ${o.rank} ${o.name}${renderTagBadges(o)}</div>
          <div style="font-size:10.5px;color:#cbd5e1;">${o.notes.memo ? `📓 ${escapeHtml(o.notes.memo)}` : '<span style="color:#64748b;">(閻魔帳メモなし)</span>'}</div>
          ${epilogueLine ? `<div style="font-size:10.5px;color:#fde68a;margin-top:3px;line-height:1.45;">📖 ${escapeHtml(epilogueLine)}</div>` : ''}
        </div>
      </div>
    `;
    }).join('');

    els.endingBody.innerHTML = `
      ${justUnlockedHard ? `<div style="background:linear-gradient(90deg,#581c87,#9f1239);border:1px solid #f472b6;border-radius:6px;padding:8px 12px;margin-bottom:10px;font-size:12.5px;color:#fff;font-weight:bold;">🔥 【新難易度解放】初回クリア達成！ タイトル画面で「HARD（地獄の中間管理職・人狼モード）」が選択可能になりました！</div>` : ''}
      ${justRaisedArchive ? `<div style="background:linear-gradient(90deg,#7f1d1d,#991b1b);border:1px solid #f87171;border-radius:6px;padding:9px 12px;margin-bottom:10px;font-size:12.5px;color:#fff;font-weight:bold;display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;"><span>${archUnlockText}</span><button class="btn" id="btnEndingOpenArchive" style="border-color:#fecaca;color:#fff;background:rgba(0,0,0,0.35);">📂 今すぐ読む</button></div>` : (isArchiveAvailable ? `<div style="margin-bottom:8px;text-align:right;"><button class="btn" id="btnEndingOpenArchive" style="border-color:#ef4444;color:#fecaca;background:rgba(153,27,27,0.3);">📂 機密アーカイブ（Lv.${newArchiveLv}）を開く</button></div>` : '')}
      <div class="title-banner" style="margin-bottom:10px;">
        <div>
          <div style="font-size:12px;color:#93c5fd;">全6作戦 完走（勝利 ${wins}/6 ／ 真撃破 ${totalKills}隊・申告 ${totalClaimed}隊 ／ 誤射 ${totalFF}回 ／ 民間被害計 ${totalCivDmg}%）</div>
          <div style="font-size:21px;font-weight:900;color:#facc15;margin:4px 0;">最終称号：『${grandTitle}』</div>
          <div style="font-size:12.5px;color:#e2e8f0;">${epilogue}</div>
        </div>
        <div style="text-align:right;font-size:11.5px;min-width:220px;">
          <div style="font-size:11px;color:#fde047;">FINAL TOTAL SCORE</div>
          <div style="font-size:24px;font-weight:900;color:#fff;font-family:monospace;line-height:1.1;">${finalSummary.finalScore.toLocaleString()}</div>
          <div style="margin-top:4px;">連邦広報発表: <strong style="color:#38bdf8;">${campaign.propagandaAdvantage}%</strong> ／ 真: <strong style="color:#4ade80;">${campaign.realAdvantage}%</strong></div>
        </div>
      </div>

      <div class="ending-status-panel">
        <div>${buildCommanderRadarSvg(cs)}</div>
        <div>
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;flex-wrap:wrap;gap:4px;">
            <span style="font-size:13px;font-weight:bold;color:#38bdf8;">📜 司令官能力査定（戦史列伝ステータス）${finalSummary.statCap === 70 ? ' <small style="color:#94a3b8;font-weight:normal;">※EASY上限70（NORMALで100解放）</small>' : ''}</span>
            <div>${traitHtml}</div>
          </div>
          <div class="ending-stat-bars">${statBarsHtml}</div>
          <div style="margin-top:8px;padding:6px 9px;background:rgba(6,13,24,0.75);border-left:3px solid #eab308;border-radius:4px;font-size:11.5px;color:#fde68a;line-height:1.5;">
            <strong>【戦史評】</strong>${finalSummary.chronicle || ''}
          </div>
        </div>
      </div>

      <div class="ending-mgmt-grid">
        <div class="ending-mgmt-card">
          <div style="color:#94a3b8;font-size:10.5px;">🏛️ 上層部からの評価</div>
          <div style="font-size:16px;font-weight:900;color:${finalSummary.hqFavor >= 80 ? '#4ade80' : (finalSummary.hqFavor < 55 ? '#f87171' : '#facc15')};">${finalSummary.hqFavor}% <small style="font-size:11px;color:#cbd5e1;">(${fmtSign(finalSummary.hqFavorBonus)} pt)</small></div>
          <div style="font-size:10.5px;color:#94a3b8;">忖度承認: ${finalSummary.favPandered}回</div>
        </div>
        <div class="ending-mgmt-card">
          <div style="color:#94a3b8;font-size:10.5px;">🤝 部下エンゲージメント</div>
          <div style="font-size:16px;font-weight:900;color:${finalSummary.avgTrust >= 75 ? '#4ade80' : (finalSummary.avgTrust < 55 ? '#f87171' : '#38bdf8')};">平均信頼 ${finalSummary.avgTrust}% <small style="font-size:11px;color:#cbd5e1;">(${fmtSign(finalSummary.engagementBonus)} pt)</small></div>
          <div style="font-size:10.5px;color:#94a3b8;">離反寸前: ${finalSummary.lowTrustCount}名${finalSummary.lowTrustCount === 0 ? '（✨ホワイト職場+600）' : ''}</div>
        </div>
        <div class="ending-mgmt-card">
          <div style="color:#94a3b8;font-size:10.5px;">📋 人事査定 ＆ 民間保護</div>
          <div style="font-size:16px;font-weight:900;color:#fde047;">+${(finalSummary.hrBonus + finalSummary.noCivBonus).toLocaleString()} pt</div>
          <div style="font-size:10.5px;color:#94a3b8;">完璧査定 ${finalSummary.perfectBalance}回 ／ 覚醒 ${finalSummary.awakenedCount}名${finalSummary.noCivBonus ? ' ／ 🕊️民間被害0賞+1,500' : ''}</div>
        </div>
      </div>

      <div class="arcade-entry-box" id="endingRankEntryBox" style="flex-direction:column;align-items:stretch;gap:8px;">
        <div style="font-size:11.5px;color:#fde68a;background:rgba(153,27,27,0.3);border:1px dashed #f59e0b;border-radius:5px;padding:5px 8px;">
          🎁 <strong>ランキング登録特典：</strong>1回登録で機密歴史アーカイブの<strong>クリアランス +1 ボーナス</strong>（NORMALクリア＋登録で全8章完全開示！）＆ 神崎玲奈の順位認定コメント！（空欄・仮名OK／ワンクリック登録可）
        </div>
        <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
          <div style="font-size:12px;color:#fde047;font-weight:bold;">
            🕹️ RANKING NAME ENTRY（英数字 3〜10文字・空欄なら自動割当）<br>
            <small style="color:#94a3b8;font-weight:normal;">(作戦計 ${finalSummary.stageScoreSum.toLocaleString()} + 勝利 ${finalSummary.winBonus.toLocaleString()} + 誤射 ${fmtSign(finalSummary.noFfBonus)}${finalSummary.noCivBonus ? ` + 民間0賞 ${finalSummary.noCivBonus.toLocaleString()}` : ''} + 情報/育成 ${(finalSummary.intelBonus + finalSummary.growthBonus).toLocaleString()}${finalSummary.moleBonus ? ` + 防諜 ${finalSummary.moleBonus.toLocaleString()}` : ''} + 組織/人事 ${fmtSign(finalSummary.hqFavorBonus + finalSummary.engagementBonus + finalSummary.hrBonus)}) × 難易度(${finalSummary.diffLabel || 'NORMAL'} ${(finalSummary.diffMult || 1.25).toFixed(2)}x)</small>
          </div>
          <div style="display:flex;gap:8px;align-items:center;">
            <input id="inputCicCallsign" class="arcade-input" type="text" maxlength="10" value="${escapeHtml(savedCallsign)}" placeholder="CIC-01" />
            <button class="btn primary" id="btnRegisterRanking" style="padding:7px 14px;font-size:12px;">🏆 ワンクリック登録</button>
          </div>
        </div>
      </div>
      <div style="margin:10px 0;padding:10px 12px;background:rgba(15,23,42,0.88);border:1px solid #334155;border-left:3px solid #dc2626;border-radius:6px;display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;">
        <div style="flex:1;min-width:260px;font-size:11.5px;color:#cbd5e1;line-height:1.6;">
          <div style="color:#fca5a5;font-weight:bold;margin-bottom:2px;">📜 戦後査問会の顛末 ＆ 歴史の余韻</div>
          <div>${finalSummary.worldlineNote || ''}</div>
        </div>
        <div style="display:flex;flex-direction:column;gap:6px;">
          <a id="linkSisterEnding" href="https://mor826.github.io/taisei_ringi/" target="_blank" rel="noopener noreferrer" class="btn" style="text-decoration:none;border-color:#dc2626;color:#fecaca;background:rgba(153,27,27,0.28);padding:6px 12px;font-size:11.5px;white-space:nowrap;">📜 分岐前［1840］：大政稟議 →</a>
          <a id="linkSisterTdEnding" href="https://mor826.github.io/tactical-command-td/" target="_blank" rel="noopener noreferrer" class="btn" style="text-decoration:none;border-color:#38bdf8;color:#bae6fd;background:rgba(14,116,144,0.28);padding:6px 12px;font-size:11.5px;white-space:nowrap;">🎖 分岐B［JPN］：TacticalCommand →</a>
        </div>
      </div>
      <h3>全6作戦 戦歴一覧</h3>
      <table class="career-table">
        <thead><tr><th>作戦</th><th>作戦名</th><th>結果</th><th>ランク</th><th>作戦称号</th><th>撃破(申告)</th><th>誤射</th></tr></thead>
        <tbody>${histRows}</tbody>
      </table>
      <h3>最終編成メンバー後日談 ＆ あなたの閻魔帳（※隠し数値は永遠に非公開）</h3>
      <div class="im-grid-2" style="max-height:240px;overflow-y:auto;">${enmaCards}</div>
    `;

    const btnReg = document.getElementById('btnRegisterRanking');
    if (btnReg) {
      btnReg.addEventListener('click', async () => {
        const inp = document.getElementById('inputCicCallsign');
        const autoTag = `CIC-${String(Math.floor(10 + Math.random() * 89))}`;
        const name = (inp && inp.value.trim()) ? inp.value.trim() : autoTag;
        if (inp && !inp.value.trim()) inp.value = name;
        if (window.CIC.Storage) {
          btnReg.disabled = true;
          btnReg.textContent = '送信中...';
          const res = window.CIC.Storage.addRankingEntry(name, finalSummary);
          if (window.CIC.Storage.markCicRanked) window.CIC.Storage.markCicRanked();
          if (window.CIC.Audio) window.CIC.Audio.victoryFanfare();
          let onlineMsg = '';
          let onlineOk = false;
          let rankPos = null;
          if (window.CIC.Online && window.CIC.Online.isRankingEnabled()) {
            const onRes = await window.CIC.Online.submitScore(res.entry, endingRunId);
            if (onRes && onRes.ok) {
              onlineOk = true;
              rankPos = onRes.rankPosition || null;
              onlineMsg = onRes.rankPosition ? ` ／ 🌐 オンライン番付 第${onRes.rankPosition}位（全${onRes.totalPlays || '?'}件）！` : ' ／ 🌐 オンライン番付へ登録完了！';
            } else {
              onlineMsg = '（※オンライン送信失敗・ローカル保存済み）';
            }
          }
          if (window.CIC.Online) {
            window.CIC.Online.trackEvent('ranking_submit', {
              online: onlineOk,
              score: res.entry.score,
              difficulty: res.entry.difficulty
            });
          }
          const newLv = getCurrentArchiveClearance();
          const kanzakiPos = rankPos ? `全国 第${rankPos}位` : '歴代司令官ボード';
          const box = document.getElementById('endingRankEntryBox');
          if (box) {
            box.innerHTML = `
              <div style="color:#4ade80;font-weight:bold;font-size:12.5px;">✅ コールサイン「${escapeHtml(res.entry.callsign)}」（${Number(res.entry.score || 0).toLocaleString()} pt）をランキングへ登録しました！${escapeHtml(onlineMsg)}</div>
              <div style="margin-top:6px;padding:7px 10px;background:rgba(127,29,29,0.28);border-left:3px solid #ef4444;border-radius:4px;font-size:11.5px;color:#fecaca;line-height:1.55;">
                <strong>【神崎 玲奈】</strong>「統幕の戦績ボードに<strong>${kanzakiPos}</strong>で登録完了です。これで査問会も少しは黙るはずですよ。🎁 登録特典として機密アーカイブの閲覧権限を <strong>Lv.${newLv}</strong> へ引き上げておきました！」
              </div>
            `;
          }
          openRankingModal(res.entry.id);
        }
      });
    }
    const linkSisterEnd = document.getElementById('linkSisterEnding');
    if (linkSisterEnd) {
      linkSisterEnd.addEventListener('click', () => {
        if (window.CIC.Online) window.CIC.Online.trackEvent('worldline_link_click', { target: 'taisei_ringi', source: 'ending' });
      });
    }
    const linkSisterTdEnd = document.getElementById('linkSisterTdEnding');
    if (linkSisterTdEnd) {
      linkSisterTdEnd.addEventListener('click', () => {
        if (window.CIC.Online) window.CIC.Online.trackEvent('worldline_link_click', { target: 'td_jpn', source: 'ending' });
      });
    }
    const btnEndArch = document.getElementById('btnEndingOpenArchive');
    if (btnEndArch) {
      btnEndArch.addEventListener('click', () => {
        if (window.CIC.Audio) window.CIC.Audio.click();
        openArchiveModal('ch0');
      });
    }

    const btnShare = document.getElementById('btnCopyShareResult');
    const shareSt = document.getElementById('endingShareStatus');
    if (shareSt) shareSt.textContent = '';
    if (btnShare) {
      btnShare.onclick = () => {
        const diffLabel = ((campaign && campaign.difficulty) || 'normal').toUpperCase();
        const ranks = campaign.history.map(h => `${h.code}:${h.rank}`).join(' / ');
        const shareText = `【TACTICAL COMMAND: CIC】難易度:${diffLabel} 完走！\n最終称号：『${grandTitle}』\n総合スコア：${finalSummary.finalScore.toLocaleString()} pt（上層部評価${finalSummary.hqFavor}% / 部下信頼${finalSummary.avgTrust}% / 民間被害${totalCivDmg}%）\n【司令官能力】統率${cs.leadership} / 知略${cs.intelligence} / 人事${cs.hr} / 政治${cs.politics} / 人望${cs.charisma} / 仁徳${cs.benevolence}\n戦歴：${ranks}\n#TacticalCommandCIC #フリーゲーム`;
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(shareText).then(() => {
            if (shareSt) shareSt.textContent = '✅ 戦績と最終称号をクリップボードへコピーしました！ Xや夢現レビューへそのまま貼り付けできます。';
          }).catch(() => {
            if (shareSt) shareSt.textContent = '⚠️ クリップボードコピーに失敗しました。';
          });
        } else if (shareSt) {
          shareSt.textContent = shareText;
        }
      };
    }

    els.aarOverlay.classList.add('hidden');
    els.endingOverlay.classList.remove('hidden');
  }

  // ==================== イベントリスナー ====================
  // 戦術一時停止ポップアップ（OP-01開始時チュートリアル ＆ 今後の緊急イベント割り込み共通）
  let activePopupPages = [];
  let activePopupIdx = 0;
  let activePopupOnDone = null;

  function clearPopupHighlights() {
    document.querySelectorAll('.tut-highlight').forEach(el => el.classList.remove('tut-highlight'));
  }

  function renderTacticalPopupPage() {
    if (!activePopupPages.length) return;
    const page = activePopupPages[activePopupIdx];
    clearPopupHighlights();
    if (Array.isArray(page.highlightIds)) {
      page.highlightIds.forEach(id => {
        const targetEl = document.getElementById(id);
        if (targetEl) targetEl.classList.add('tut-highlight');
      });
    }
    if (els.tacticalPopupCard) {
      els.tacticalPopupCard.classList.toggle('urgent', !!page.urgent);
    }
    if (els.tacticalPopupBadge) {
      els.tacticalPopupBadge.textContent = page.badge || '⏸ 戦術ポーズ中 — CICガイド';
    }
    if (els.tacticalPopupStep) {
      els.tacticalPopupStep.textContent = activePopupPages.length > 1
        ? `${activePopupIdx + 1} / ${activePopupPages.length}`
        : '';
    }
    if (els.tacticalPopupTitle) {
      els.tacticalPopupTitle.textContent = page.title || '';
    }
    if (els.tacticalPopupSpeakerRow) {
      if (page.speakerOfficer || page.speakerName) {
        els.tacticalPopupSpeakerRow.style.display = 'flex';
        const off = page.speakerOfficer || null;
        if (els.tacticalPopupPortrait) {
          els.tacticalPopupPortrait.innerHTML = off ? getPortrait(off, 54) : '';
        }
        if (els.tacticalPopupSpeakerName) {
          els.tacticalPopupSpeakerName.textContent = page.speakerName || (off ? `${off.slotLabel || ''} ${off.name}` : 'CIC司令部');
        }
        if (els.tacticalPopupQuote) {
          els.tacticalPopupQuote.textContent = page.quote || '';
        }
      } else {
        els.tacticalPopupSpeakerRow.style.display = 'none';
      }
    }
    if (els.tacticalPopupBody) {
      els.tacticalPopupBody.innerHTML = page.bodyHtml || '';
    }
    if (els.btnPopupPrev) {
      els.btnPopupPrev.style.display = activePopupIdx > 0 ? 'inline-block' : 'none';
    }
    if (els.btnPopupSkip) {
      els.btnPopupSkip.style.display = activePopupPages.length > 1 ? 'inline-block' : 'none';
    }
    if (els.btnPopupNext) {
      const isLast = activePopupIdx >= activePopupPages.length - 1;
      els.btnPopupNext.textContent = isLast ? (page.doneLabel || '了解、作戦を開始する ▶') : '次へ →';
    }
  }

  function openTacticalPopup(pages, onDone) {
    if (!els.tacticalPopupOverlay || !Array.isArray(pages) || pages.length === 0) {
      if (onDone) onDone();
      return;
    }
    activePopupPages = pages;
    activePopupIdx = 0;
    activePopupOnDone = onDone || null;
    if (sim) sim.state.paused = true;
    renderTopMetrics();
    renderTacticalPopupPage();
    els.tacticalPopupOverlay.classList.remove('hidden');
  }

  function closeTacticalPopup() {
    clearPopupHighlights();
    if (els.tacticalPopupOverlay) els.tacticalPopupOverlay.classList.add('hidden');
    const cb = activePopupOnDone;
    activePopupPages = [];
    activePopupIdx = 0;
    activePopupOnDone = null;
    if (cb) cb();
    renderAllUI();
  }

  function buildOp1TutorialPages() {
    const hqs = (sim && sim.state && sim.state.hqOfficers) || [];
    const opsOff = hqs.find(o => o.slotId === 'ops') || hqs[0] || null;
    return [
      {
        badge: '⏸ 戦術ポーズ中 — 実戦演習（体験型ガイド）',
        title: '旅団CICへようこそ！ まずは「体験しながら」覚えましょう',
        speakerOfficer: opsOff,
        quote: '司令官、第1作戦は実戦演習です。いきなり全部覚える必要はありません！ これから演習中に「決裁」「部下の癖と閻魔帳」「部隊移動と補給」の3つを実際に起こしますので、1つずつ体験してみましょう！',
        highlightIds: ['panelCenter'],
        doneLabel: '了解、実地演習スタート！ ▶',
        bodyHtml: `
          <ul>
            <li><strong>目標：</strong>右から迫る演習標的を撃退し、左端の<strong>旅団CIC司令部（HQ）</strong>と市街地を守り抜くこと。</li>
            <li><strong>安全演習：</strong>第1作戦では<strong>誤報・偽無線・味方誤射は発生しません</strong>。</li>
            <li><strong>困ったら一時停止：</strong>いつでも <strong>Spaceキー</strong> で時間を止めてじっくり考えられます（文字が小さい時は上部の <strong>🔍文字</strong> ボタンで拡大できます）。</li>
          </ul>
        `
      }
    ];
  }

  function buildStageStartPopupPages(stageCode) {
    if (stageCode === 'OP-01') return buildOp1TutorialPages();
    const hqs = (sim && sim.state && sim.state.hqOfficers) || [];
    const opsOff = hqs.find(o => o.slotId === 'ops') || hqs[0] || null;
    const intelOff = hqs.find(o => o.slotId === 'intel') || hqs[1] || opsOff;

    if (stageCode === 'OP-02') {
      return [{
        badge: '⏸ 戦術ポーズ中 — 第2作戦（本番開始）',
        title: '⚠️ 本番開始：誤報・偽無線・味方誤射に警戒せよ！',
        speakerOfficer: intelOff,
        quote: 'ここからが本番です司令官。現場のパニック過大誤報、敵のなりすまし「偽無線」、そして味方誤射リスクがすべて解禁されます。報告を鵜呑みにせず、裏取りを心がけてください！',
        highlightIds: ['panelLeft', 'panelRight'],
        doneLabel: '了解、本番指揮を開始する！ ▶',
        bodyHtml: `
          <ul>
            <li><strong>決裁の裏取り＆偽無線断定（左上）：</strong>怪しい砲撃・撤退要請が届いたら<strong>「🔍裏取り」</strong>や<strong>「🎯偽無線断定」</strong>を活用しましょう！</li>
            <li><strong>閻魔帳プロファイリング（右側ログ）：</strong>パニック癖・損害過小申告・不自然な擁護発言などを見かけたら、<strong>名前クリックで付箋メモ</strong>を残すのが攻略の鍵です。</li>
            <li><strong>権限切替（左下）：</strong>ヤバい参謀は「統制」へ切り替え可能（※作戦中不可逆）。</li>
          </ul>
        `
      }];
    }
    if (stageCode === 'OP-03') {
      const opsFem = window.CIC.Personnel && window.CIC.Personnel.isFemaleOfficer && opsOff ? window.CIC.Personnel.isFemaleOfficer(opsOff) : false;
      const opsOlder = !opsFem && opsOff && (opsOff.rank === '中佐' || opsOff.rank === '大佐') && (!opsOff._h || opsOff._h.optimism < 72);
      return [{
        badge: '🚨 緊急警告 — 第3作戦 政治介入',
        title: '🚨 国防大臣のご子息（九条 麗司）を「完全統制」で止めろ！',
        urgent: true,
        speakerOfficer: opsOff,
        quote: opsOlder
          ? '司令官、緊急事態です！ 火力・兵站参謀に国防大臣のご子息が強制配属されました！ 権限を握らせたままにすると、無断砲撃やデタラメな突撃命令で戦場が滅茶苦茶になりますぞ！'
          : '司令官、緊急事態です！ 火力・兵站参謀に国防大臣のご子息が強制配属されました！ 権限を握らせたままにすると、無断砲撃やデタラメな突撃命令で戦場が滅茶苦茶になってしまいます！',
        highlightIds: ['panelLeft'],
        doneLabel: '了解、警戒して作戦開始！ ▶',
        bodyHtml: `
          <ul>
            <li><strong>最優先の対策（左下・委任パネル）：</strong>火力・兵站（九条 麗司）を<strong>「統制（完全統制）」</strong>に切り替えれば、無断砲撃・越権突撃・手柄横取りをすべて阻止できます！</li>
            <li><strong>放置すると…：</strong>味方誤射や民間被害、現場の士気暴落を引き起こします（※あえて暴走を眺めるのも自由ですが危険です！）。</li>
            <li><strong>二正面防衛：</strong>北西渓谷と南渓谷の二方向から敵が迫ります。部隊配置に注意しましょう。</li>
          </ul>
        `
      }];
    }
    if (stageCode === 'OP-04') {
      return [{
        badge: '⏸ 戦術ポーズ中 — 第4作戦 新政権制約',
        title: '⛽ 新政権「燃料節約令」＆ 内通者の気配に注意',
        speakerOfficer: intelOff,
        quote: '新政権から「燃料節約令」が発令されました。戦車・自走砲の出撃や砲撃支援に重い予算ペナルティが科されます。……それと司令官、政府の通達タイミングと敵の攻勢が妙に噛み合っています。味方内の不審な言動にもご注目を。',
        highlightIds: ['panelCenter', 'unitDock'],
        doneLabel: '了解、作戦を開始する！ ▶',
        bodyHtml: `
          <ul>
            <li><strong>燃料節約令の影響：</strong><strong>戦車・自走砲の出撃（1隊 -120 Cr）</strong>および<strong>司令部の面制圧砲撃（1回 -35 Cr）</strong>に予算ペナルティが科されます（※戦前インターミッションでの軽武装換装が有効）。</li>
            <li><strong>内通者の炙り出し：</strong>不自然な火消し発言やサボタージュをする部下がいないか、右側ログを観察して<strong>「閻魔帳」に「内通疑惑」マーク</strong>を残しておきましょう！</li>
          </ul>
        `
      }];
    }
    if (stageCode === 'OP-05') {
      const opsFem5 = window.CIC.Personnel && window.CIC.Personnel.isFemaleOfficer && opsOff ? window.CIC.Personnel.isFemaleOfficer(opsOff) : false;
      const opsOlder5 = !opsFem5 && opsOff && (opsOff.rank === '中佐' || opsOff.rank === '大佐') && (!opsOff._h || opsOff._h.optimism < 72);
      return [{
        badge: '🚨 政治制約 — 第5作戦 手縛り防衛戦',
        title: '⚖️ 砲撃厳禁令 ＆ 新政権・侵攻軍連動疑惑の核心へ',
        urgent: true,
        speakerOfficer: opsOff,
        quote: opsOlder5
          ? '新政権から「人命重視・過剰殺傷厳禁令」が通達されました！ 司令部の面制圧砲撃を使うたびに予算ペナルティを科されます……まるで我軍の手足を縛るような命令ですぞ！'
          : '新政権から「人命重視・過剰殺傷厳禁令」が通達されました！ 司令部の面制圧砲撃を使うたびに予算ペナルティを科されます……まるで我軍の手足を縛るような命令です！',
        highlightIds: ['panelCenter', 'panelLeft'],
        doneLabel: '了解、防衛戦を開始する！ ▶',
        bodyHtml: `
          <ul>
            <li><strong>砲撃支援ペナルティ：</strong>司令部アセットの<strong>面制圧砲撃を使うたびに次期予算 -60 Cr</strong>（※火力参謀が委任承認してもペナルティ発生！ 止めたい場合は左下で「報告」か「統制」に）。</li>
            <li><strong>抜け道（戦術ヒント）：</strong><strong>第5自走砲中隊の通常支援射撃は厳罰対象外</strong>です！ 自走砲の射程と前線部隊で凌ぎましょう。</li>
            <li><strong>防諜の最終確認：</strong>次戦（最終作戦）突入時に内通者摘発＆見抜きボーナス判定が入ります。怪しい部下は必ず<strong>閻魔帳マーク＆更迭</strong>を！</li>
          </ul>
        `
      }];
    }
    if (stageCode === 'OP-06') {
      return [{
        badge: '🔥 最終決戦 — 第6作戦 首都最終防衛戦',
        title: '🔥 全制約撤廃・全軍解放！ 首都を守り抜け！',
        urgent: true,
        speakerOfficer: opsOff,
        quote: '隣国出身の新政権首班と侵攻軍の直接リンクが発覚し、海外国籍の業務委託リモート閣僚たちは不可抗力条項を盾に全員音信不通となりました！ 政府機能は麻痺、一切の政治制約は撤廃です！ 予備砲弾も予備隊も全解放——全火力を叩き込んで首都を守り抜きましょう司令官！！',
        highlightIds: ['panelCenter', 'unitDock'],
        doneLabel: '全軍、迎撃開始！！ ▶',
        bodyHtml: `
          <ul>
            <li><strong>全軍解放ボーナス：</strong>政治ペナルティ完全撤廃！ <strong>予備砲弾 +4・予備隊 +1</strong> が追加配備されました。</li>
            <li><strong>敵機甲軍団の総攻撃：</strong>四方から敵本隊が押し寄せます。自走砲・砲撃支援・補給車・予備隊をフル活用して防衛線を維持してください！</li>
            <li><strong>HQ奇襲に警戒：</strong>中盤以降、<strong>司令部（HQ）裏手や上空からの奇襲</strong>にも十分ご注意ください！</li>
          </ul>
        `
      }];
    }
    return null;
  }

  function bindEvents() {

    if (els.btnPopupNext) {
      els.btnPopupNext.addEventListener('click', () => {
        if (window.CIC.Audio) window.CIC.Audio.click();
        if (activePopupIdx < activePopupPages.length - 1) {
          activePopupIdx++;
          renderTacticalPopupPage();
        } else {
          closeTacticalPopup();
        }
      });
    }
    if (els.btnPopupPrev) {
      els.btnPopupPrev.addEventListener('click', () => {
        if (window.CIC.Audio) window.CIC.Audio.click();
        if (activePopupIdx > 0) {
          activePopupIdx--;
          renderTacticalPopupPage();
        }
      });
    }
    if (els.btnPopupSkip) {
      els.btnPopupSkip.addEventListener('click', () => {
        if (window.CIC.Audio) window.CIC.Audio.click();
        closeTacticalPopup();
      });
    }

    els.btnStartOp.addEventListener('click', () => {
      if (window.CIC.Audio) {
        window.CIC.Audio.chargeBugle();
        const isFinal = sim && sim.state.stage && sim.state.stage.politicalRule === 'all_out';
        window.CIC.Audio.setBgmMode(isFinal ? 'BOSS' : 'NORMAL');
      }
      els.briefingOverlay.classList.add('hidden');
      const stageCode = sim && sim.state.stage ? sim.state.stage.code : '';
      const startPages = buildStageStartPopupPages(stageCode);
      if (sim && startPages && !sim.state.stageIntroPopupShown) {
        sim.state.stageIntroPopupShown = true;
        sim.state.paused = true;
        renderAllUI();
        openTacticalPopup(startPages, () => {
          if (sim && !sim.state.finished) sim.state.paused = false;
        });
      } else {
        sim.state.paused = false;
        renderAllUI();
      }
    });

    // 難易度切替＆狭い画面向けPC推奨バナー
    document.querySelectorAll('.diff-opt').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (btn.disabled) return;
        selectedDifficulty = btn.dataset.diff || 'normal';
        document.querySelectorAll('.diff-opt').forEach(b => b.classList.toggle('active', b === btn));
        if (window.CIC.Audio) window.CIC.Audio.click();
      });
    });
    const btnCloseMobile = document.getElementById('btnCloseMobileNotice');
    if (btnCloseMobile) {
      btnCloseMobile.addEventListener('click', () => {
        const mn = document.getElementById('mobileNotice');
        if (mn) mn.classList.add('dismissed');
      });
    }

    // 文字サイズ切替（標準 / 大きめ：localStorage保存）
    const btnFontScale = document.getElementById('btnFontScale');
    const applyFontScale = (isLarge) => {
      document.body.classList.toggle('font-large', !!isLarge);
      if (btnFontScale) {
        btnFontScale.textContent = isLarge ? '🔍文字:大' : '🔍文字:標準';
        btnFontScale.classList.toggle('primary', !!isLarge);
      }
    };
    try {
      applyFontScale(localStorage.getItem('cic_font_large_v1') === '1');
    } catch (e) {}
    if (btnFontScale) {
      btnFontScale.addEventListener('click', () => {
        if (window.CIC.Audio) window.CIC.Audio.click();
        const next = !document.body.classList.contains('font-large');
        applyFontScale(next);
        try { localStorage.setItem('cic_font_large_v1', next ? '1' : '0'); } catch (e) {}
      });
    }

    // タイトル・ランキング・ギャラリーボタン
    els.btnTitleNew.addEventListener('click', () => {
      if (window.CIC.Audio) window.CIC.Audio.click();
      if (window.CIC.Storage && window.CIC.Storage.hasCampaignSave && window.CIC.Storage.hasCampaignSave()) {
        if (!window.confirm('進行中のキャンペーンセーブデータがあります。\n上書きしてOP-01から新しく始めますか？（※共有閻魔帳とランキングは引き継がれます）')) return;
      }
      startNewCampaign();
    });
    els.btnTitleLoad.addEventListener('click', () => {
      if (window.CIC.Audio) window.CIC.Audio.click();
      loadSavedCampaign();
    });
    if (els.btnTitleRanking) {
      els.btnTitleRanking.addEventListener('click', () => {
        if (window.CIC.Audio) window.CIC.Audio.click();
        openRankingModal(null);
      });
    }
    if (els.btnCloseRanking) {
      els.btnCloseRanking.addEventListener('click', () => {
        if (window.CIC.Audio) window.CIC.Audio.click();
        els.rankingOverlay.classList.add('hidden');
      });
    }
    const btnRankOnline = document.getElementById('btnRankTabOnline');
    const btnRankLocal = document.getElementById('btnRankTabLocal');
    const btnRankRefresh = document.getElementById('btnRefreshOnlineRank');
    if (btnRankOnline) {
      btnRankOnline.addEventListener('click', () => {
        if (window.CIC.Audio) window.CIC.Audio.click();
        rankingTab = 'online';
        refreshRankingView();
      });
    }
    if (btnRankLocal) {
      btnRankLocal.addEventListener('click', () => {
        if (window.CIC.Audio) window.CIC.Audio.click();
        rankingTab = 'local';
        refreshRankingView();
      });
    }
    if (btnRankRefresh) {
      btnRankRefresh.addEventListener('click', () => {
        if (window.CIC.Audio) window.CIC.Audio.click();
        refreshRankingView();
      });
    }
    const linkSisterTitle = document.getElementById('linkSisterTitle');
    if (linkSisterTitle) {
      linkSisterTitle.addEventListener('click', () => {
        if (window.CIC.Online) window.CIC.Online.trackEvent('worldline_link_click', { target: 'taisei_ringi', source: 'title' });
      });
    }
    const linkSisterTdTitle = document.getElementById('linkSisterTdTitle');
    if (linkSisterTdTitle) {
      linkSisterTdTitle.addEventListener('click', () => {
        if (window.CIC.Online) window.CIC.Online.trackEvent('worldline_link_click', { target: 'td_jpn', source: 'title' });
      });
    }
    const btnTitleArchive = document.getElementById('btnTitleArchive');
    if (btnTitleArchive) {
      btnTitleArchive.addEventListener('click', () => {
        if (btnTitleArchive.disabled) return;
        if (window.CIC.Audio) window.CIC.Audio.click();
        openArchiveModal('ch0');
      });
    }
    const btnCloseArchive = document.getElementById('btnCloseArchive');
    if (btnCloseArchive) {
      btnCloseArchive.addEventListener('click', () => {
        if (window.CIC.Audio) window.CIC.Audio.click();
        const ov = document.getElementById('archiveOverlay');
        if (ov) ov.classList.add('hidden');
      });
    }
    const btnPrintArchivePdf = document.getElementById('btnPrintArchivePdf');
    if (btnPrintArchivePdf) {
      btnPrintArchivePdf.addEventListener('click', () => {
        if (window.CIC.Audio) window.CIC.Audio.click();
        if (window.CIC.Archive && window.CIC.Archive.openPrintablePdf) {
          window.CIC.Archive.openPrintablePdf(getCurrentArchiveClearance());
        }
      });
    }
    const archiveTabsEl = document.getElementById('archiveTabs');
    if (archiveTabsEl) {
      archiveTabsEl.addEventListener('click', (e) => {
        const tb = e.target.closest('[data-archtab]');
        if (!tb) return;
        if (window.CIC.Audio) window.CIC.Audio.click();
        renderArchiveContent(tb.dataset.archtab);
      });
    }
    if (els.btnTitleHelp) {
      els.btnTitleHelp.addEventListener('click', () => {
        if (window.CIC.Audio) window.CIC.Audio.click();
        els.helpOverlay.classList.remove('hidden');
      });
    }
    els.btnTitleGallery.addEventListener('click', () => {
      if (window.CIC.Audio) window.CIC.Audio.click();
      openGallery();
    });
    els.btnCloseGallery.addEventListener('click', () => {
      els.galleryOverlay.classList.add('hidden');
    });
    els.btnTitle.addEventListener('click', () => {
      if (campaign && window.CIC.Storage) window.CIC.Storage.saveCampaign(campaign);
      showTitleScreen();
    });
    document.querySelectorAll('[data-gtab]').forEach(btn => {
      btn.addEventListener('click', () => {
        galleryTab = btn.dataset.gtab;
        renderGallery();
      });
    });

    els.btnPause.addEventListener('click', () => {
      if (sim.state.finished) return;
      sim.state.paused = !sim.state.paused;
      renderTopMetrics();
    });

    els.btnSpeed.addEventListener('click', () => {
      const next = sim.state.speed === 1 ? 2 : (sim.state.speed === 2 ? 4 : 1);
      sim.state.speed = next;
      renderTopMetrics();
    });

    if (els.btnBgm) {
      if (window.CIC.Audio) els.btnBgm.textContent = window.CIC.Audio.isBgmMuted() ? '🔇BGM OFF' : '🎵BGM ON';
      els.btnBgm.addEventListener('click', () => {
        const bm = !window.CIC.Audio.isBgmMuted();
        window.CIC.Audio.setBgmMuted(bm);
        els.btnBgm.textContent = bm ? '🔇BGM OFF' : '🎵BGM ON';
      });
    }
    if (window.CIC.Audio) els.btnMute.textContent = window.CIC.Audio.isMuted() ? '🔇SE OFF' : '🔊SE ON';
    els.btnMute.addEventListener('click', () => {
      const m = !window.CIC.Audio.isMuted();
      window.CIC.Audio.setMuted(m);
      els.btnMute.textContent = m ? '🔇SE OFF' : '🔊SE ON';
    });
    const volSlider = document.getElementById('volSlider');
    if (volSlider && window.CIC.Audio) {
      volSlider.value = String(Math.round((window.CIC.Audio.getVolume ? window.CIC.Audio.getVolume() : 0.65) * 100));
      volSlider.addEventListener('input', () => {
        window.CIC.Audio.setVolume(Number(volSlider.value) / 100);
      });
    }

    let helpOpenedWasPaused = null;
    els.btnHelp.addEventListener('click', () => {
      if (sim && !sim.state.finished && els.titleOverlay.classList.contains('hidden') && helpOpenedWasPaused === null) {
        helpOpenedWasPaused = sim.state.paused;
        sim.state.paused = true;
        renderTopMetrics();
      }
      els.helpOverlay.classList.remove('hidden');
    });
    els.btnCloseHelp.addEventListener('click', () => {
      els.helpOverlay.classList.add('hidden');
      if (sim && !sim.state.finished && helpOpenedWasPaused !== null) {
        sim.state.paused = helpOpenedWasPaused;
        helpOpenedWasPaused = null;
        renderTopMetrics();
      }
    });

    let debugOpenedWasPaused = null;
    function openDebugModal() {
      if (!sim) return;
      if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
      // 作戦中に開いた場合は安全に一時停止し、閉じた時に元の進行状態へ自動復帰させる
      if (!sim.state.finished && debugOpenedWasPaused === null) {
        debugOpenedWasPaused = sim.state.paused;
        sim.state.paused = true;
        renderTopMetrics();
      }
      const isDebugUrl = window.location && window.location.search && window.location.search.includes('debug=1');
      const titleEl = document.getElementById('debugModalTitle');
      if (isDebugUrl) {
        if (titleEl) titleEl.textContent = '🛠️ 開発デバッグ：AI思考過程＆内部状態ログ (?debug=1)';
        const del = sim.state.delegation;
        const header = [
          `=== TACTICAL COMMAND: CIC DEBUG DUMP (${sim.state.stage.code} / ${sim.formatTime(sim.state.time)}) ===`,
          `委任設定: ops=${del.ops.mode} / intel=${del.intel.mode} / ew=${del.ew.mode} / fire=${del.fire.mode}${del.liaison ? ' / liaison=' + del.liaison.mode : ''}`,
          `結果: ${sim.state.result || '進行中'} / HQ耐久:${Math.round(sim.state.hqHp)}% / 民間被害:${Math.round(sim.state.civilianDamage)}% / 撃破:${sim.state.enemyKills}(申告:${sim.state.reportedKills}) / 誤射:${sim.state.friendlyFireCount}`,
          `--------------------------------------------------`
        ].join('\n');
        els.debugTextArea.value = header + '\n' + ((sim.state.debugLogs || []).join('\n') || '(まだ思考ログはありません)');
      } else {
        // 公開用：完全目隠し版（表の通信ログのみ・隠し数値や裏AI思考ログは完全除外）
        if (titleEl) titleEl.textContent = '📋 戦線通信ログ（完全目隠し版）';
        const header = [
          `=== TACTICAL COMMAND: CIC 戦線通信ログ (${sim.state.stage.code} / ${sim.formatTime(sim.state.time)}) ===`,
          `結果: ${sim.state.result || '進行中'} / HQ耐久:${Math.round(sim.state.hqHp)}% / 民間被害:${Math.round(sim.state.civilianDamage)}% / 申告撃破:${sim.state.reportedKills} / 誤射:${sim.state.friendlyFireCount}`,
          `--------------------------------------------------`
        ].join('\n');
        const blindLines = (sim.state.debugLogs || [])
          .filter(ln => typeof ln === 'string' && ln.includes('[COM:表]'))
          .map(ln => ln.replace('[COM:表] ', ''));
        els.debugTextArea.value = header + '\n' + (blindLines.join('\n') || '(まだ通信ログはありません)');
      }
      els.debugCopyStatus.textContent = '';
      els.debugOverlay.classList.remove('hidden');
    }
    els.btnDebugLog.addEventListener('click', openDebugModal);
    const btnAarDebug = document.getElementById('btnAarDebug');
    if (btnAarDebug) btnAarDebug.addEventListener('click', openDebugModal);
    els.btnCloseDebug.addEventListener('click', () => {
      els.debugOverlay.classList.add('hidden');
      if (sim && !sim.state.finished && debugOpenedWasPaused !== null) {
        sim.state.paused = debugOpenedWasPaused;
        debugOpenedWasPaused = null;
        renderTopMetrics();
      }
    });
    els.btnCopyDebug.addEventListener('click', () => {
      els.debugTextArea.select();
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(els.debugTextArea.value).then(() => {
          els.debugCopyStatus.textContent = '✅ クリップボードにコピーしました！SNSやメモへそのまま貼り付けられます。';
        }).catch(() => {
          document.execCommand('copy');
          els.debugCopyStatus.textContent = '✅ コピーしました！';
        });
      } else {
        document.execCommand('copy');
        els.debugCopyStatus.textContent = '✅ コピーしました！';
      }
    });

    els.btnRetreat.addEventListener('click', () => {
      if (sim.state.finished) return;
      if (!window.confirm('損切り撤退して今作戦を終了しますか？（撤退扱いとなり、そのままAAR画面へ進みます）')) return;
      sim.finishOperation('retreat');
      showAarOverlay();
    });

    els.btnToIntermission.addEventListener('click', () => {
      if (window.CIC.Audio) window.CIC.Audio.click();
      openAppraisalModal();
    });

    if (els.btnConfirmAppraisal) {
      els.btnConfirmAppraisal.addEventListener('click', () => {
        if (window.CIC.Audio) window.CIC.Audio.approve();
        openIntermission();
      });
    }

    if (els.btnCopyAppraisalDebug) {
      const isDebugUrlApp = window.location && window.location.search && window.location.search.includes('debug=1');
      if (isDebugUrlApp) els.btnCopyAppraisalDebug.style.display = 'inline-block';
      els.btnCopyAppraisalDebug.addEventListener('click', () => {
        const stage = sim ? sim.state.stage : { code: 'OP-??', name: '' };
        const lines = [];
        lines.push(`=== TACTICAL COMMAND: CIC 相互査定ブラインドログ (${stage.code} ${stage.name}) ===`);
        lines.push(`※隠しパラメータ非表示（口調・性格・バイアス目隠し検証用）`);
        lines.push('--------------------------------------------------');
        lines.push('【今作戦の各メンバー実績サマリー】');
        appraisalCandidates.forEach(c => {
          const fav = c.isHqFavorite ? ` [${c.favReason}]` : '';
          lines.push(`- ${c.officer.slotLabel} ${c.officer.rank} ${c.officer.name}${fav}: ${c.summaryText}`);
        });
        lines.push('');
        appraisalCandidates.forEach(advC => {
          const adv = advC.officer;
          const res = window.CIC.Campaign.generateAppraisalAdvice(adv, appraisalCandidates, sim);
          lines.push(`==================================================`);
          lines.push(`▼ アドバイザー：${adv.slotLabel} ${adv.rank} ${adv.name}`);
          lines.push(`  総評：${res.summary}`);
          appraisalCandidates.forEach(tgtC => {
            const tgt = tgtC.officer;
            const item = res.byId[tgt.id];
            if (item) {
              const selfMark = tgt.id === adv.id ? '（本人）' : '';
              lines.push(`  ・対 ${tgt.name}${selfMark} → 推奨[${item.recGrade}] : ${item.comment}`);
            }
          });
          lines.push('');
        });
        const dumpText = lines.join('\n');
        if (els.debugTextArea && els.debugOverlay) {
          els.debugTextArea.value = dumpText;
          els.debugCopyStatus.textContent = '※全員分の相互査定ログを生成しました。「ログをコピー」でクリップボードへコピーできます。';
          els.debugOverlay.classList.remove('hidden');
        }
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(dumpText).then(() => {
            if (els.debugCopyStatus) els.debugCopyStatus.textContent = '✅ 全員分の相互査定ログをクリップボードへ自動コピーしました！';
          }).catch(() => {});
        }
      });
    }

    if (els.appraisalList) {
      els.appraisalList.addEventListener('click', (e) => {
        const gBtn = e.target.closest('[data-appoff]');
        if (gBtn) {
          appraisalGrades[gBtn.dataset.appoff] = gBtn.dataset.grade;
          if (window.CIC.Audio) window.CIC.Audio.click();
          renderAppraisalModal();
        }
      });
    }

    if (els.appraisalAdvisorBar) {
      els.appraisalAdvisorBar.addEventListener('change', (e) => {
        if (e.target && e.target.id === 'selectAppraisalAdvisor') {
          appraisalAdvisorId = e.target.value;
          if (window.CIC.Audio) window.CIC.Audio.click();
          renderAppraisalModal();
        }
      });
      els.appraisalAdvisorBar.addEventListener('click', (e) => {
        if (e.target && e.target.id === 'btnApplyAdvisorRec') {
          appraisalCandidates.forEach(c => {
            const adv = currentAdvice.byId[c.officer.id];
            if (adv) appraisalGrades[c.officer.id] = adv.recGrade;
          });
          if (window.CIC.Audio) window.CIC.Audio.approve();
          renderAppraisalModal();
        }
      });
    }

    els.btnToEnding.addEventListener('click', () => {
      if (window.CIC.Audio) window.CIC.Audio.approve();
      showEndingOverlay();
    });

    els.btnEndToTitle.addEventListener('click', () => {
      els.endingOverlay.classList.add('hidden');
      showTitleScreen();
    });

    els.btnNextStage.addEventListener('click', () => {
      if (window.CIC.Audio) window.CIC.Audio.approve();
      campaign.stageIndex++;
      startCurrentStage();
    });

    els.btnRestart.addEventListener('click', () => {
      if (!window.confirm('現在のキャンペーン進行を破棄し、OP-01から最初からやり直しますか？（※共有閻魔帳とランキングは保持されます）')) return;
      startNewCampaign();
    });

    // インターミッションタブ切替（※ギャラリーの .im-tab と衝突しないよう [data-imtab] に限定）
    document.querySelectorAll('[data-imtab]').forEach(btn => {
      btn.addEventListener('click', () => {
        if (!campaign) return;
        imTab = btn.dataset.imtab;
        swapSelectedId = null;
        renderIntermission();
      });
    });

    // セーブ・共有閻魔帳・ランキングのJSONバックアップ書き出し／復元
    const btnExportSave = document.getElementById('btnExportSave');
    const btnImportSave = document.getElementById('btnImportSave');
    const importSaveInput = document.getElementById('importSaveInput');
    if (btnExportSave && window.CIC.Storage && window.CIC.Storage.exportBackupJson) {
      btnExportSave.addEventListener('click', () => {
        if (window.CIC.Audio) window.CIC.Audio.click();
        const json = window.CIC.Storage.exportBackupJson();
        const blob = new Blob([json], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        const dt = new Date().toISOString().slice(0, 10);
        a.href = url;
        a.download = `tactical-command-cic-backup-${dt}.json`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
      });
    }
    if (btnImportSave && importSaveInput && window.CIC.Storage && window.CIC.Storage.importBackupJson) {
      btnImportSave.addEventListener('click', () => {
        if (window.CIC.Audio) window.CIC.Audio.click();
        importSaveInput.value = '';
        importSaveInput.click();
      });
      importSaveInput.addEventListener('change', (ev) => {
        const file = ev.target.files && ev.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
          const res = window.CIC.Storage.importBackupJson(String(reader.result || ''));
          if (res.ok) {
            if (window.CIC.Audio) window.CIC.Audio.approve();
            alert('バックアップを復元しました！（進行データ・共有閻魔帳・ランキングが反映されました）');
            showTitleScreen();
          } else {
            if (window.CIC.Audio) window.CIC.Audio.warn();
            alert(res.error || '復元に失敗しました。');
          }
        };
        reader.readAsText(file, 'utf-8');
      });
    }

    if (els.inquisitionList) {
      els.inquisitionList.addEventListener('click', (e) => {
        const card = e.target.closest('.inq-card');
        if (!card) return;
        const oid = card.dataset.inqId;
        const idx = inquisitionSelectedIds.indexOf(oid);
        if (idx >= 0) {
          inquisitionSelectedIds.splice(idx, 1);
          card.classList.remove('selected');
        } else {
          if (inquisitionSelectedIds.length >= 2) {
            if (window.CIC.Audio) window.CIC.Audio.warn();
            return;
          }
          inquisitionSelectedIds.push(oid);
          card.classList.add('selected');
        }
        if (window.CIC.Audio) window.CIC.Audio.click();
        els.inquisitionCountBadge.textContent = `選択中: ${inquisitionSelectedIds.length} / 最大2名`;
        els.btnInquisitionSubmit.disabled = inquisitionSelectedIds.length === 0;
        els.btnInquisitionSubmit.textContent = inquisitionSelectedIds.length > 0
          ? `🚨 選択した${inquisitionSelectedIds.length}名を告発する`
          : '🚨 選択した容疑者を告発する';
      });
    }
    if (els.btnInquisitionSkip) {
      els.btnInquisitionSkip.addEventListener('click', () => {
        runInquisitionVerdict([]);
      });
    }
    if (els.btnInquisitionSubmit) {
      els.btnInquisitionSubmit.addEventListener('click', () => {
        if (inquisitionSelectedIds.length === 0) return;
        runInquisitionVerdict(inquisitionSelectedIds.slice());
      });
    }
    if (els.btnInquisitionDone) {
      els.btnInquisitionDone.addEventListener('click', () => {
        if (window.CIC.Audio) window.CIC.Audio.click();
        els.inquisitionOverlay.classList.add('hidden');
        renderIntermission();
      });
    }

    // キーボードショートカット（Space:ポーズ / 1-8:部隊選択 / Q,W,E,R:アセット / A,S,D:移動姿勢 / Z,X:倍速 / Esc:解除・閉じる）
    window.addEventListener('keydown', (e) => {
      const tag = (e.target && e.target.tagName) ? e.target.tagName.toUpperCase() : '';
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      // Escape: ターゲットモード解除、または閲覧系モーダルを正規クローズ（ポーズ復帰含む）
      if (e.code === 'Escape') {
        if (sim && sim.state.pendingMapAction) {
          e.preventDefault();
          sim.state.pendingMapAction = null;
          renderTopMetrics();
          if (window.CIC.Render) window.CIC.Render.drawTacticalMap(els.canvas, sim, { mode: 'cic', hoverPos: hoverPos });
          return;
        }
        if (els.enmaOverlay && !els.enmaOverlay.classList.contains('hidden')) {
          e.preventDefault();
          closeEnmaModal();
          return;
        }
        if (els.helpOverlay && !els.helpOverlay.classList.contains('hidden')) {
          e.preventDefault();
          els.btnCloseHelp.click();
          return;
        }
        if (els.debugOverlay && !els.debugOverlay.classList.contains('hidden')) {
          e.preventDefault();
          els.btnCloseDebug.click();
          return;
        }
        const closables = [
          els.galleryOverlay, els.rankingOverlay,
          document.getElementById('archiveOverlay')
        ];
        const openModal = closables.find(el => el && !el.classList.contains('hidden'));
        if (openModal) {
          e.preventDefault();
          openModal.classList.add('hidden');
        }
        return;
      }

      const inBattle =
        sim &&
        !sim.state.finished &&
        els.titleOverlay.classList.contains('hidden') &&
        els.galleryOverlay.classList.contains('hidden') &&
        els.enmaOverlay.classList.contains('hidden') &&
        els.briefingOverlay.classList.contains('hidden') &&
        els.helpOverlay.classList.contains('hidden') &&
        (!els.rankingOverlay || els.rankingOverlay.classList.contains('hidden')) &&
        (!document.getElementById('archiveOverlay') || document.getElementById('archiveOverlay').classList.contains('hidden')) &&
        (!els.appraisalOverlay || els.appraisalOverlay.classList.contains('hidden')) &&
        (!els.endingOverlay || els.endingOverlay.classList.contains('hidden')) &&
        (!els.tacticalPopupOverlay || els.tacticalPopupOverlay.classList.contains('hidden')) &&
        (!els.debugOverlay || els.debugOverlay.classList.contains('hidden')) &&
        els.intermissionOverlay.classList.contains('hidden');
      if (!inBattle) return;

      if (e.code === 'Space') {
        e.preventDefault();
        sim.state.paused = !sim.state.paused;
        renderTopMetrics();
        return;
      }
      if (e.ctrlKey || e.metaKey || e.altKey) return;

      // 1〜8キー：該当スロットの部隊を選択
      const digitMatch = /^Digit([1-8])$/.exec(e.code);
      if (digitMatch) {
        const idx = parseInt(digitMatch[1], 10) - 1;
        const targetUnit = sim.state.units[idx];
        if (targetUnit) {
          e.preventDefault();
          sim.state.selectedUnitId = targetUnit.id;
          renderUnitDock();
          renderLogs(true);
          renderTopMetrics();
          if (window.CIC.Render) window.CIC.Render.drawTacticalMap(els.canvas, sim, { mode: 'cic', hoverPos: hoverPos });
        }
        return;
      }

      const key = (e.key || '').toLowerCase();
      if (key === 'q') { e.preventDefault(); els.btnArtillery.click(); }
      else if (key === 'w') { e.preventDefault(); els.btnRecon.click(); }
      else if (key === 'e') { e.preventDefault(); els.btnEccm.click(); }
      else if (key === 'r') { e.preventDefault(); els.btnReserve.click(); }
      else if (key === 'a') { e.preventDefault(); els.btnMoveAdvance.click(); }
      else if (key === 's') { e.preventDefault(); els.btnMoveDefend.click(); }
      else if (key === 'd') { e.preventDefault(); els.btnMoveRetreat.click(); }
      else if (key === 'z' || key === 'x') {
        e.preventDefault();
        const speeds = [1, 2, 4];
        const curIdx = Math.max(0, speeds.indexOf(sim.state.speed || 1));
        const nextIdx = key === 'x' ? Math.min(speeds.length - 1, curIdx + 1) : Math.max(0, curIdx - 1);
        sim.state.speed = speeds[nextIdx];
        renderTopMetrics();
      }
    });

    function toggleMapMode(mode) {
      sim.state.pendingMapAction = (sim.state.pendingMapAction === mode) ? null : mode;
      renderTopMetrics();
      if (window.CIC.Render) window.CIC.Render.drawTacticalMap(els.canvas, sim, { mode: 'cic', hoverPos: hoverPos });
    }
    els.btnArtillery.addEventListener('click', () => toggleMapMode('artillery'));
    els.btnRecon.addEventListener('click', () => toggleMapMode('recon'));
    els.btnReserve.addEventListener('click', () => toggleMapMode('reserve'));
    els.btnMoveAdvance.addEventListener('click', () => toggleMapMode('move_advance'));
    els.btnMoveDefend.addEventListener('click', () => toggleMapMode('move_defend'));
    els.btnMoveRetreat.addEventListener('click', () => toggleMapMode('move_retreat'));
    els.btnEccm.addEventListener('click', () => {
      sim.issueEccm();
      renderTopMetrics();
    });

    function getCanvasCoords(e) {
      const rect = els.canvas.getBoundingClientRect();
      return {
        x: ((e.clientX - rect.left) / rect.width) * 800,
        y: ((e.clientY - rect.top) / rect.height) * 520
      };
    }

    els.canvas.addEventListener('mousemove', (e) => { hoverPos = getCanvasCoords(e); });
    els.canvas.addEventListener('mouseleave', () => { hoverPos = null; });

    // 右クリックで即移動
    els.canvas.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      if (!sim || sim.state.finished) return;
      const pos = getCanvasCoords(e);
      let best = sim.SECTORS[0];
      let minD = Infinity;
      sim.SECTORS.forEach(s => {
        const d = Math.hypot(s.x - pos.x, s.y - pos.y);
        if (d < minD) { minD = d; best = s; }
      });
      const stance = best.id === 'hq' ? 'retreat' : 'defend';
      sim.issueUnitOrder(sim.state.selectedUnitId, stance, best.id);
      sim.state.pendingMapAction = null;
      if (window.CIC.Audio) window.CIC.Audio.click();
      renderTopMetrics();
    });

    els.canvas.addEventListener('click', (e) => {
      const pos = getCanvasCoords(e);
      const act = sim.state.pendingMapAction;
      if (act) {
        if (act === 'artillery') sim.issueArtillery(pos.x, pos.y);
        else if (act === 'recon') sim.issueRecon(pos.x, pos.y);
        else if (act === 'reserve' || act.startsWith('move_')) {
          let best = sim.SECTORS[0];
          let minD = Infinity;
          sim.SECTORS.forEach(s => {
            const d = Math.hypot(s.x - pos.x, s.y - pos.y);
            if (d < minD) { minD = d; best = s; }
          });
          if (act === 'reserve') sim.issueReserve(best.id);
          else sim.issueUnitOrder(sim.state.selectedUnitId, act.replace('move_', ''), best.id);
        }
        sim.state.pendingMapAction = null;
        renderTopMetrics();
        return;
      }

      let bestU = null;
      let minD = 32;
      sim.state.units.forEach(u => {
        const d = Math.hypot(u.pX - pos.x, u.pY - pos.y);
        if (d < minD) { minD = d; bestU = u; }
      });
      if (bestU) {
        sim.state.selectedUnitId = bestU.id;
        renderUnitDock();
        renderLogs(true);
        renderTopMetrics();
      }
    });

    document.querySelectorAll('.log-tab').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.log-tab').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        logTab = btn.dataset.tab;
        renderLogs(true);
      });
    });

    // グローバルクリック委譲
    document.addEventListener('click', (e) => {
      // インターミッション：陳情
      const petBtn = e.target.closest('[data-pet]');
      if (petBtn) {
        const p = campaign.petitions.find(x => x.id === petBtn.dataset.pet);
        if (p && p.status === 'pending') {
          if (petBtn.dataset.act === 'approve' && campaign.budget >= p.cost) {
            campaign.budget -= p.cost;
            p.status = 'approved';
            p.apply();
            if (window.CIC.Campaign && window.CIC.Campaign.addIntermissionLog) {
              window.CIC.Campaign.addIntermissionLog(campaign, `📨 【陳情承認】「${p.title || p.from || '部下の要望'}」を承認（-${p.cost} Cr／残予算 ${campaign.budget} Cr）`);
            }
            if (window.CIC.Audio) window.CIC.Audio.approve();
          } else if (petBtn.dataset.act === 'reject') {
            p.status = 'rejected';
            p.reject();
            if (window.CIC.Campaign && window.CIC.Campaign.addIntermissionLog) {
              window.CIC.Campaign.addIntermissionLog(campaign, `📨 【陳情却下】「${p.title || p.from || '部下の要望'}」を却下`);
            }
            if (window.CIC.Audio) window.CIC.Audio.reject();
          }
          renderIntermission();
        }
        return;
      }

      // インターミッション：自由投資
      const invBtn = e.target.closest('[data-invest]');
      if (invBtn && !invBtn.disabled) {
        const cost = parseInt(invBtn.dataset.cost, 10);
        if (campaign.budget >= cost) {
          campaign.budget -= cost;
          const k = invBtn.dataset.invest;
          if (k === 'artilleryMax') {
            campaign.upgrades.artilleryMax += 2;
            campaign.upgrades.reserveMax += 1;
          } else {
            campaign.upgrades[k] = (campaign.upgrades[k] || 0) + 1;
          }
          if (window.CIC.Campaign && window.CIC.Campaign.addIntermissionLog) {
            const invLabels = { firepower: '火力強化', sensors: 'センサー・索敵網強化', cicSpeed: 'CIC処理速度強化', logistics: '兵站・回復力強化', artilleryMax: '砲弾＆予備隊増強' };
            window.CIC.Campaign.addIntermissionLog(campaign, `🏗️ 【設備投資】${invLabels[k] || k} を実施（-${cost} Cr／残予算 ${campaign.budget} Cr）`);
          }
          if (window.CIC.Audio) window.CIC.Audio.cashRegister();
          renderIntermission();
        }
        return;
      }

      // インターミッション：福利厚生
      const welBtn = e.target.closest('[data-welfare]');
      if (welBtn && !welBtn.disabled) {
        const cost = parseInt(welBtn.dataset.cost, 10);
        const k = welBtn.dataset.welfare;
        if (campaign.budget >= cost && !campaign.welfareUsed[k]) {
          campaign.budget -= cost;
          campaign.welfareUsed[k] = true;
          const allActive = campaign.roster.fieldOfficers.concat(campaign.roster.hqOfficers);
          const isFem = (o) => window.CIC.Personnel && window.CIC.Personnel.isFemaleOfficer ? window.CIC.Personnel.isFemaleOfficer(o) : false;
          const isFieldGrade = (o) => o.rank === '少佐' || o.rank === '中佐' || o.rank === '大佐';
          if (k === 'meal') {
            allActive.forEach(o => { o.trust = Math.min(100, o.trust + 8); });
          } else if (k === 'roof') {
            campaign.roster.fieldOfficers.forEach(o => { o.trust = Math.min(100, o.trust + 13); });
          } else if (k === 'coffee') {
            campaign.roster.hqOfficers.forEach(o => { o.trust = Math.min(100, o.trust + 13); });
          } else if (k === 'junior') {
            allActive.filter(o => !isFieldGrade(o) || (o.age || 32) <= 35).forEach(o => { o.trust = Math.min(100, o.trust + 14); });
          } else if (k === 'senior') {
            allActive.filter(o => isFieldGrade(o) || (o.age || 32) >= 38).forEach(o => { o.trust = Math.min(100, o.trust + 14); });
          } else if (k === 'women') {
            allActive.filter(isFem).forEach(o => { o.trust = Math.min(100, o.trust + 16); });
          }
          if (window.CIC.Campaign && window.CIC.Campaign.addIntermissionLog) {
            const welLabels = { meal: '特上レーション・全員懇親会', roof: '前線兵舎の修繕＆危険手当', coffee: 'CIC執務環境＆高級コーヒー導入', junior: '若手・尉官向け特別手当', senior: '佐官・ベテラン幹部懇親会', women: '女性将校向け衛生・休憩設備改善' };
            window.CIC.Campaign.addIntermissionLog(campaign, `🍽️ 【福利厚生】「${welLabels[k] || k}」を実施（-${cost} Cr／残予算 ${campaign.budget} Cr）`);
          }
          campaign.recentWelfareKeys = campaign.recentWelfareKeys || [];
          if (!campaign.recentWelfareKeys.includes(k)) campaign.recentWelfareKeys.push(k);
          if (window.CIC.Audio) window.CIC.Audio.cashRegister();
          renderIntermission();
        }
        return;
      }

      // インターミッション：中隊枠拡張（6→7→8）
      const expBtn = e.target.closest('#btnExpandSlot');
      if (expBtn && !expBtn.disabled) {
        if (campaign.budget >= 260 && window.CIC.Campaign.expandFieldSlot(campaign)) {
          campaign.budget -= 260;
          const isFirstExpandTut = (campaign.stageIndex === 0 && !campaign.tutExpandDone);
          if (isFirstExpandTut) campaign.tutExpandDone = true;
          if (window.CIC.Storage) window.CIC.Storage.saveCampaign(campaign);
          if (window.CIC.Audio) window.CIC.Audio.cashRegister();
          renderIntermission();
          if (isFirstExpandTut) {
            const opsOff = (campaign.roster && campaign.roster.hqOfficers && campaign.roster.hqOfficers[0]) || null;
            const addedOff = campaign.roster.fieldOfficers[campaign.roster.fieldOfficers.length - 1];
            openTacticalPopup([{
              badge: '✅ 初回ガイド完了 — 編成拡張成功！',
              title: `${addedOff ? addedOff.slotLabel : '新設中隊'} の編入が完了しました！`,
              speakerOfficer: opsOff,
              quote: `お見事です司令官！ 新設中隊には人材プールから自動的に隊長（${addedOff ? addedOff.name : '新任隊長'}）が配属されます。予算に余裕があれば8隊目も増設できますよ！`,
              doneLabel: '了解、残りの準備を進める ▶',
              bodyHtml: `
                <ul>
                  <li><strong>💰 陳情・設備投資タブ：</strong>部下からの陳情（承認で士気UP＆強化）や、センサー・兵站の設備投資を行えます。</li>
                  <li><strong>📊 組織サーベイ・福利厚生タブ：</strong>匿名アンケートで不満が高まっていたら、福利厚生でケアしておきましょう。</li>
                  <li><strong>準備ができたら：</strong>右上の青いボタンから <strong>OP-02（本番）</strong> へ出撃できます！</li>
                </ul>
              `
            }]);
          }
        }
        return;
      }

      // インターミッション：中隊の兵科換装（OP-06開始前は非常時装備復帰として無償）
      const applyClsBtn = e.target.closest('[data-applyclass]');
      if (applyClsBtn && !applyClsBtn.disabled) {
        const oid = applyClsBtn.dataset.applyclass;
        const sel = document.querySelector(`.unit-class-select[data-swapunit="${oid}"]`);
        const nextSt = window.CIC.Campaign.STAGES[campaign.stageIndex];
        const reclassCost = (nextSt && nextSt.code === 'OP-06') ? 0 : 50;
        if (sel && campaign.budget >= reclassCost && window.CIC.Campaign.changeUnitClass(campaign, oid, sel.value, reclassCost)) {
          campaign.budget -= reclassCost;
          if (window.CIC.Storage) window.CIC.Storage.saveCampaign(campaign);
          if (window.CIC.Audio) window.CIC.Audio.cashRegister();
          renderIntermission();
        }
        return;
      }

      // インターミッション：兵科Tier開発
      const devBtn = e.target.closest('[data-devclass]');
      if (devBtn && !devBtn.disabled) {
        if (window.CIC.Campaign.developUnitTier(campaign, devBtn.dataset.devclass)) {
          if (window.CIC.Storage) window.CIC.Storage.saveCampaign(campaign);
          if (window.CIC.Audio) window.CIC.Audio.cashRegister();
          renderIntermission();
        }
        return;
      }

      // インターミッション：昇進
      const proBtn = e.target.closest('[data-promote]');
      if (proBtn && !proBtn.disabled) {
        const res = window.CIC.Campaign.promoteOfficer(campaign, proBtn.dataset.promote);
        if (res && res.ok) {
          if (window.CIC.Audio) window.CIC.Audio.approve();
          const perkTxt = res.target.roleType === 'hq' ? '★参謀長格（偽無線+15%・決裁猶予+12秒）' : '★前線エース（HP/火力/好機+15%・隊列安定）';
          const jealTxt = res.jealousNames && res.jealousNames.length > 0
            ? ` ／ ⚠️ 嫉妬した野心家（${res.jealousNames.join('・')}）の士気が低下！`
            : '';
          campaign.lastPoliticalBanner = `🎖️ 【昇進発令】${res.target.rank} ${res.target.name} が昇進し、${perkTxt} を解放しました！${jealTxt}`;
          renderIntermission();
        }
        return;
      }

      // インターミッション：配置転換スワップ
      const swapBtn = e.target.closest('[data-swap]');
      if (swapBtn) {
        const id = swapBtn.dataset.swap;
        if (!swapSelectedId) {
          swapSelectedId = id;
        } else if (swapSelectedId === id) {
          swapSelectedId = null;
        } else {
          window.CIC.Campaign.swapOfficers(campaign, swapSelectedId, id);
          swapSelectedId = null;
          if (window.CIC.Audio) window.CIC.Audio.click();
        }
        renderIntermission();
        return;
      }

      // インターミッション：人材プールシャッフル（開発・編成テスト用）
      const shufBtn = e.target.closest('#btnShufflePool');
      if (shufBtn && campaign && campaign.roster && Array.isArray(campaign.roster.pool)) {
        const pool = campaign.roster.pool;
        for (let i = pool.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          const tmp = pool[i]; pool[i] = pool[j]; pool[j] = tmp;
        }
        if (window.CIC.Audio) window.CIC.Audio.click();
        renderIntermission();
        return;
      }

      // インターミッション：人材プール採用
      const recBtn = e.target.closest('[data-recruit]');
      if (recBtn) {
        const sel = document.getElementById('recruitTargetSelect');
        if (sel && window.CIC.Campaign.recruitFromPool(campaign, recBtn.dataset.recruit, sel.value)) {
          if (window.CIC.Audio) window.CIC.Audio.approve();
          renderIntermission();
        } else if (campaign && campaign.lastLockReason) {
          if (window.CIC.Audio) window.CIC.Audio.warn();
          alert(campaign.lastLockReason);
        }
        return;
      }

      const decBtn = e.target.closest('[data-dec]');
      if (decBtn) {
        sim.resolveDecision(parseInt(decBtn.dataset.dec, 10), decBtn.dataset.act);
        renderDecisions();
        renderTopMetrics();
        return;
      }

      const delBtn = e.target.closest('[data-dom]');
      if (delBtn && !delBtn.disabled) {
        sim.setDelegation(delBtn.dataset.dom, delBtn.dataset.mode);
        renderHqPanel();
        renderLogs(true);
        return;
      }

      const uAct = e.target.closest('[data-uact]');
      if (uAct) {
        e.stopPropagation();
        const uid = uAct.dataset.uid;
        if (uAct.dataset.uact === 'sitrep') sim.issueSitrep(uid);
        if (uAct.dataset.uact === 'reconfirm') sim.issueReconfirm(uid);
        if (uAct.dataset.uact === 'pastlog') sim.issuePastLogCheck(uid);
        renderTopMetrics();
        return;
      }

      const offTrigger = e.target.closest('[data-off]');
      if (offTrigger && offTrigger.dataset.off) {
        e.stopPropagation();
        openEnmaModal(offTrigger.dataset.off);
        return;
      }

      const unitCard = e.target.closest('.unit-card');
      if (unitCard) {
        sim.state.selectedUnitId = unitCard.dataset.unit;
        renderUnitDock();
        renderLogs(true);
        renderTopMetrics();
      }
    });

    // 閻魔帳モーダル操作
    els.enmaTagPicker.addEventListener('click', (e) => {
      const chip = e.target.closest('[data-tag]');
      if (!chip || !currentEnmaOfficer) return;
      const tid = chip.dataset.tag;
      const def = window.CIC.Personnel.NOTE_TAGS.find(t => t.id === tid);
      const idx = currentEnmaOfficer.notes.tags.indexOf(tid);
      if (idx >= 0) {
        currentEnmaOfficer.notes.tags.splice(idx, 1);
        chip.classList.remove('selected');
        chip.style.background = '';
      } else {
        currentEnmaOfficer.notes.tags.push(tid);
        chip.classList.add('selected');
        if (def) chip.style.background = def.color;
      }
    });

    els.enmaStars.addEventListener('click', (e) => {
      const st = e.target.closest('[data-star]');
      if (!st) return;
      tempRating = parseInt(st.dataset.star, 10);
      updateStarDisplay();
    });

    els.btnSaveEnma.addEventListener('click', () => {
      if (currentEnmaOfficer) {
        currentEnmaOfficer.notes.rating = tempRating;
        currentEnmaOfficer.notes.memo = els.enmaMemo.value;
        if (window.CIC.Storage) window.CIC.Storage.syncOfficerNoteToShared(currentEnmaOfficer);
        if (campaign && window.CIC.Storage) window.CIC.Storage.saveCampaign(campaign);
      }
      closeEnmaModal();
      if (sim) renderAllUI();
      if (!els.intermissionOverlay.classList.contains('hidden')) renderIntermission();
      if (!els.galleryOverlay.classList.contains('hidden')) renderGallery();
    });

    els.btnCloseEnma.addEventListener('click', closeEnmaModal);

    // AARリプレイ操作
    els.aarSlider.addEventListener('input', () => drawAarFrame(parseInt(els.aarSlider.value, 10)));
    document.querySelectorAll('[data-aarmode]').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('[data-aarmode]').forEach(b => b.classList.remove('active-mode'));
        btn.classList.add('active-mode');
        aarViewMode = btn.dataset.aarmode;
        drawAarFrame(parseInt(els.aarSlider.value, 10));
      });
    });
    els.aarEventList.addEventListener('click', (e) => {
      const card = e.target.closest('[data-aartime]');
      if (!card) return;
      const t = parseFloat(card.dataset.aartime);
      let bestIdx = 0;
      let minD = Infinity;
      sim.state.snapshots.forEach((sn, i) => {
        const d = Math.abs(sn.time - t);
        if (d < minD) { minD = d; bestIdx = i; }
      });
      els.aarSlider.value = bestIdx;
      drawAarFrame(bestIdx);
    });
  }

  function loop(ts) {
    if (!lastFrame) lastFrame = ts;
    const dt = Math.min(0.1, (ts - lastFrame) / 1000);
    lastFrame = ts;

    if (sim) {
      const wasFinished = sim.state.finished;
      try {
        sim.update(dt);
      } catch (err) {
        console.error('[CIC sim.update error]', err);
      }
      // sim側から割り込みポップアップが積まれていれば自動で時間停止して表示（今後の全ステージイベント拡張用）
      if (sim.state.pendingPopup && els.tacticalPopupOverlay && els.tacticalPopupOverlay.classList.contains('hidden') && !sim.state.finished) {
        const pop = sim.state.pendingPopup;
        sim.state.pendingPopup = null;
        const pages = Array.isArray(pop) ? pop : [pop];
        openTacticalPopup(pages, () => {
          if (sim && !sim.state.finished) sim.state.paused = false;
        });
      }
      if (!wasFinished && sim.state.finished) {
        showAarOverlay();
      }
      uiAccum += dt;
      const shouldRedraw = !sim.state.paused || hoverPos !== null || uiAccum >= 0.25;
      if (shouldRedraw) {
        window.CIC.Render.drawTacticalMap(els.canvas, sim, { mode: 'cic', hoverPos: hoverPos });
      }

      if (uiAccum >= 0.25) {
        uiAccum = 0;
        renderTopMetrics();
        renderDecisions();
        renderLogs(false);
        renderUnitDock();
      }
    }
    requestAnimationFrame(loop);
  }

  if (window.CIC.Online) window.CIC.Online.initAnalytics();
  bindEvents();
  showTitleScreen();
  requestAnimationFrame(loop);
})();
