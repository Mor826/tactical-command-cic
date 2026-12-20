// Canvas 2D 作戦盤＆AARリプレイレンダラー
window.CIC = window.CIC || {};

window.CIC.Render = (function () {
  const LOGICAL_W = 800;
  const LOGICAL_H = 520;

  function drawTacticalMap(canvas, sim, options) {
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const targetW = Math.round(LOGICAL_W * dpr);
    const targetH = Math.round(LOGICAL_H * dpr);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const w = LOGICAL_W;
    const h = LOGICAL_H;
    const opt = options || {};
    const mode = opt.mode || 'cic'; // 'cic' | 'truth' | 'overlay'
    const snap = opt.snapshot || null;
    const hoverPos = opt.hoverPos || null;
    const state = sim.state;

    // 背景（ダークネイビーのCIC戦術盤）
    ctx.fillStyle = '#07111a';
    ctx.fillRect(0, 0, w, h);

    // 戦術グリッド
    ctx.strokeStyle = 'rgba(34, 197, 94, 0.08)';
    ctx.lineWidth = 1;
    for (let x = 0; x <= w; x += 40) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
    }
    for (let y = 0; y <= h; y += 40) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
    }

    // レーダー掃引線（通常時のみ）
    if (!snap) {
      const cx = 95, cy = 260;
      const rad = 760;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(state.radarAngle);
      const grad = ctx.createLinearGradient(0, 0, rad, 0);
      grad.addColorStop(0, 'rgba(34, 197, 94, 0.16)');
      grad.addColorStop(1, 'rgba(34, 197, 94, 0.0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, rad, -0.18, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // 接続ルート（エッジ：道路属性＆補給線接続状態を可視化）
    sim.ROUTES.forEach((r) => {
      const a = sim.SECTORS.find(s => s.id === r.from);
      const b = sim.SECTORS.find(s => s.id === r.to);
      if (!a || !b) return;
      const stA = state.sectorStates && state.sectorStates[r.from];
      const stB = state.sectorStates && state.sectorStates[r.to];
      const isSuppliedEdge = stA && stB && stA.supplied && stB.supplied && stA.owner !== 'enemy' && stB.owner !== 'enemy';

      ctx.save();
      if (r.road === 'forest') {
        ctx.strokeStyle = isSuppliedEdge ? 'rgba(74, 222, 128, 0.45)' : 'rgba(239, 68, 68, 0.45)';
        ctx.lineWidth = 1.6;
        ctx.setLineDash([4, 4]);
      } else if (r.road === 'bridge') {
        ctx.strokeStyle = isSuppliedEdge ? 'rgba(56, 189, 248, 0.7)' : 'rgba(239, 68, 68, 0.6)';
        ctx.lineWidth = 3.0;
        ctx.setLineDash(isSuppliedEdge ? [] : [6, 4]);
      } else {
        ctx.strokeStyle = isSuppliedEdge ? 'rgba(56, 189, 248, 0.48)' : 'rgba(239, 68, 68, 0.45)';
        ctx.lineWidth = 2.2;
        ctx.setLineDash(isSuppliedEdge ? [] : [6, 4]);
      }
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();

      // 林道ラベルをエッジ中央に小さく表示
      if (r.road === 'forest') {
        ctx.fillStyle = 'rgba(134, 239, 172, 0.6)';
        ctx.font = '8.5px "Meiryo", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('🌲林道', (a.x + b.x) / 2, (a.y + b.y) / 2 - 3);
      }
      ctx.restore();
    });

    // セクター（地形エリア＆支配権・補給線状態）
    sim.SECTORS.forEach((s) => {
      const st = state.sectorStates && state.sectorStates[s.id];
      let fill = 'rgba(30, 58, 95, 0.35)';
      let stroke = 'rgba(56, 189, 248, 0.45)';
      if (s.terrain === 'forest') { fill = 'rgba(20, 83, 45, 0.38)'; stroke = 'rgba(34, 197, 94, 0.45)'; }
      if (s.terrain === 'urban') { fill = 'rgba(120, 53, 15, 0.32)'; stroke = 'rgba(245, 158, 11, 0.6)'; }
      if (s.terrain === 'base') { fill = 'rgba(14, 116, 144, 0.45)'; stroke = 'rgba(34, 211, 238, 0.85)'; }
      if (s.terrain === 'ridge') { fill = 'rgba(71, 85, 105, 0.35)'; stroke = 'rgba(148, 163, 184, 0.55)'; }

      if (st && st.owner === 'enemy' && s.id !== 'ne_road' && s.id !== 'se_road') {
        stroke = 'rgba(239, 68, 68, 0.9)';
      } else if (st && st.owner === 'contested') {
        stroke = 'rgba(250, 204, 21, 0.9)';
      }

      ctx.fillStyle = fill;
      ctx.strokeStyle = stroke;
      ctx.lineWidth = (s.terrain === 'base' || (st && st.owner !== 'ally')) ? 2.5 : 1.5;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#cbd5e1';
      ctx.font = '11px "Meiryo", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(s.name, s.x, s.y + s.radius + 14);
      if (s.terrain === 'forest' || s.terrain === 'urban') {
        ctx.fillStyle = 'rgba(251, 191, 36, 0.75)';
        ctx.font = '9px monospace';
        ctx.fillText(`SENSOR:${Math.round(s.sensorMod * 100)}%`, s.x, s.y - s.radius - 5);
      }
      if (s.terrain === 'base') {
        ctx.fillStyle = '#4ade80';
        ctx.font = 'bold 9.5px "Meiryo", sans-serif';
        ctx.fillText('✚ 補給・回復エリア', s.x, s.y - s.radius - 6);
      }
      if (st && !st.supplied && s.id !== 'ne_road' && s.id !== 'se_road') {
        ctx.fillStyle = '#f87171';
        ctx.font = 'bold 9.5px "Meiryo", sans-serif';
        ctx.fillText('⚠ 補給線切断', s.x, s.y + s.radius + 26);
      }
    });

    // エフェクト（砲撃・偵察・増援）
    if (!snap) {
      state.effects.forEach((ef) => {
        const ratio = ef.ttl / ef.maxTtl;
        ctx.save();
        if (ef.type === 'artillery') {
          ctx.fillStyle = `rgba(239, 68, 68, ${0.35 * ratio})`;
          ctx.strokeStyle = `rgba(248, 113, 113, ${0.9 * ratio})`;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(ef.x, ef.y, ef.radius * (1.15 - 0.3 * ratio), 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        } else if (ef.type === 'recon') {
          ctx.strokeStyle = `rgba(56, 189, 248, ${0.85 * ratio})`;
          ctx.fillStyle = `rgba(56, 189, 248, ${0.12 * ratio})`;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(ef.x, ef.y, ef.radius, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        } else if (ef.type === 'reserve') {
          // HQから投入先への増援急行ライン
          if (ef.fromX !== undefined && ef.fromY !== undefined && Math.hypot(ef.x - ef.fromX, ef.y - ef.fromY) > 20) {
            ctx.strokeStyle = `rgba(74, 222, 128, ${0.75 * ratio})`;
            ctx.lineWidth = 2.5;
            ctx.setLineDash([7, 5]);
            ctx.beginPath();
            ctx.moveTo(ef.fromX, ef.fromY);
            ctx.lineTo(ef.x, ef.y);
            ctx.stroke();
            ctx.setLineDash([]);
          }
          // 二重の緑パルスリング＋淡い塗りつぶし
          const rOuter = ef.radius * (1.25 - 0.3 * ratio);
          ctx.fillStyle = `rgba(34, 197, 94, ${0.22 * ratio})`;
          ctx.strokeStyle = `rgba(74, 222, 128, ${0.95 * ratio})`;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(ef.x, ef.y, rOuter, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          ctx.strokeStyle = `rgba(187, 247, 208, ${0.8 * ratio})`;
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(ef.x, ef.y, rOuter * 0.65, 0, Math.PI * 2);
          ctx.stroke();

          // 投入成果のフローティングラベル
          if (ef.label) {
            const floatY = ef.y - 34 - (1 - ratio) * 18;
            ctx.font = 'bold 11.5px "Meiryo", sans-serif';
            const tw = ctx.measureText(ef.label).width;
            ctx.fillStyle = `rgba(6, 24, 18, ${0.88 * Math.min(1, ratio * 1.4)})`;
            ctx.strokeStyle = `rgba(74, 222, 128, ${0.9 * Math.min(1, ratio * 1.4)})`;
            ctx.lineWidth = 1.2;
            ctx.fillRect(ef.x - tw / 2 - 8, floatY - 12, tw + 16, 18);
            ctx.strokeRect(ef.x - tw / 2 - 8, floatY - 12, tw + 16, 18);
            ctx.fillStyle = `rgba(220, 252, 231, ${Math.min(1, ratio * 1.5)})`;
            ctx.textAlign = 'center';
            ctx.fillText(ef.label, ef.x, floatY + 1);
          }
        } else if (ef.type === 'arty_shot') {
          // 自走砲の自動長距離援護砲撃（放物線弾道＋小着弾火花）
          const midX = (ef.fromX + ef.x) / 2;
          const midY = Math.min(ef.fromY, ef.y) - 38;
          ctx.strokeStyle = `rgba(251, 146, 60, ${0.72 * ratio})`;
          ctx.lineWidth = 1.6;
          ctx.setLineDash([5, 4]);
          ctx.beginPath();
          ctx.moveTo(ef.fromX, ef.fromY);
          ctx.quadraticCurveTo(midX, midY, ef.x, ef.y);
          ctx.stroke();
          ctx.setLineDash([]);

          ctx.fillStyle = `rgba(251, 146, 60, ${0.45 * ratio})`;
          ctx.strokeStyle = `rgba(253, 186, 116, ${0.9 * ratio})`;
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.arc(ef.x, ef.y, 12 * (1.2 - 0.5 * ratio), 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
        ctx.restore();
      });
    }

    // 敵描画（Perceived vs Truth）
    const pEnemies = snap ? snap.perceivedEnemies : state.perceivedEnemies;
    const tEnemies = snap ? snap.enemies : state.enemies.filter(e => e.alive);

    if (mode === 'cic' || mode === 'overlay') {
      pEnemies.forEach((p) => {
        // 誤差円
        ctx.fillStyle = mode === 'overlay' ? 'rgba(245, 158, 11, 0.10)' : 'rgba(239, 68, 68, 0.14)';
        ctx.strokeStyle = mode === 'overlay' ? 'rgba(245, 158, 11, 0.65)' : 'rgba(239, 68, 68, 0.75)';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.setLineDash([]);

        // 推定敵ひし形アイコン
        ctx.fillStyle = mode === 'overlay' ? '#f59e0b' : '#ef4444';
        ctx.beginPath();
        ctx.moveTo(p.x, p.y - 8);
        ctx.lineTo(p.x + 8, p.y);
        ctx.lineTo(p.x, p.y + 8);
        ctx.lineTo(p.x - 8, p.y);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#fecaca';
        ctx.font = '10px "Meiryo", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`${p.label} ×${p.count} (${p.confidence}%)`, p.x, p.y - 12);
      });
    }

    if (mode === 'truth' || mode === 'overlay') {
      tEnemies.forEach((e) => {
        ctx.fillStyle = '#ff2e63';
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(e.x, e.y - 7);
        ctx.lineTo(e.x + 7, e.y + 6);
        ctx.lineTo(e.x - 7, e.y + 6);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#fda4af';
        ctx.font = '9px "Meiryo", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`[真]${e.label}`, e.x, e.y + 17);
      });
    }

    // 味方部隊描画
    const unitList = snap ? snap.units : state.units;
    unitList.forEach((u) => {
      const isSelected = !snap && state.selectedUnitId === u.id;
      const drawX = (mode === 'truth') ? u.x : u.pX;
      const drawY = (mode === 'truth') ? u.y : u.pY;
      const hpPct = (mode === 'truth')
        ? (snap ? u.hpPct : Math.round((u.hp / u.maxHp) * 100))
        : u.pHpPct;

      if (mode === 'overlay') {
        // 報告位置と真実位置のズレを点線で結ぶ
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.5)';
        ctx.setLineDash([2, 2]);
        ctx.beginPath();
        ctx.moveTo(u.pX, u.pY);
        ctx.lineTo(u.x, u.y);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // 報告経過が長いとゴースト点滅
      const staleSec = snap ? 0 : (state.time - u.lastReportTime);
      const isGhost = mode === 'cic' && staleSec > 38;

      ctx.save();
      if (!u.alive) ctx.globalAlpha = 0.25;
      else if (isGhost) ctx.globalAlpha = 0.55;

      // 選択リング＆射程円・移動先ライン
      if (isSelected) {
        // 射程円（薄い点線・自走砲の高地配置時は+15%拡大表示）
        if (u.range) {
          const drawRange = u.range * (u.artyOnRidge ? 1.15 : 1.0);
          ctx.save();
          ctx.strokeStyle = u.artyOnRidge ? 'rgba(251, 146, 60, 0.45)' : 'rgba(56, 189, 248, 0.28)';
          ctx.fillStyle = u.artyOnRidge ? 'rgba(251, 146, 60, 0.05)' : 'rgba(56, 189, 248, 0.04)';
          ctx.lineWidth = 1.2;
          ctx.setLineDash([5, 4]);
          ctx.beginPath();
          ctx.arc(drawX, drawY, drawRange, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }
        // 目標セクターへの移動予定ライン
        if (u.targetSectorId) {
          const tSec = sim.SECTORS.find(s => s.id === u.targetSectorId);
          if (tSec && Math.hypot(tSec.x - drawX, tSec.y - drawY) > 42) {
            ctx.save();
            ctx.strokeStyle = 'rgba(250, 204, 21, 0.55)';
            ctx.lineWidth = 1.5;
            ctx.setLineDash([4, 4]);
            ctx.beginPath();
            ctx.moveTo(drawX, drawY);
            ctx.lineTo(tSec.x, tSec.y);
            ctx.stroke();
            ctx.restore();
          }
        }
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(drawX, drawY, 16, 0, Math.PI * 2);
        ctx.stroke();
      }

      // NATO風四角アイコン
      ctx.fillStyle = u.alive ? '#0ea5e9' : '#475569';
      ctx.strokeStyle = '#e0f2fe';
      ctx.lineWidth = 1.5;
      ctx.fillRect(drawX - 10, drawY - 7, 20, 14);
      ctx.strokeRect(drawX - 10, drawY - 7, 20, 14);

      // 部隊ラベル＆HPバー
      ctx.fillStyle = '#e2e8f0';
      ctx.font = 'bold 10px "Meiryo", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(u.name.replace('第', '').replace('中隊', ''), drawX, drawY - 11);

      // HPバー
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(drawX - 12, drawY + 10, 24, 4);
      ctx.fillStyle = hpPct > 60 ? '#22c55e' : (hpPct > 30 ? '#f59e0b' : '#ef4444');
      ctx.fillRect(drawX - 12, drawY + 10, 24 * (hpPct / 100), 4);

      // 作戦盤ミニ状態アイコン（⏳熟考待機 / ⚡即応 / 🎯準備完 / 💢激怒・乱れ / ⚠️孤立）
      if (!snap && u.alive) {
        const icons = [];
        if (u.pendingOrder) icons.push('⏳');
        else if (state.time < (u.quickBoostUntil || 0)) icons.push('⚡');
        else if (state.time < (u.preparedBonusUntil || 0)) icons.push('🎯');
        if (u.artyOnRidge) icons.push('🏔️');
        if (state.time < (u.rageSilenceUntil || 0)) icons.push('💢');
        const secSt = state.sectorStates && state.sectorStates[u.currentSectorId];
        if (secSt && !secSt.supplied) icons.push('⚠️');
        if (icons.length > 0) {
          ctx.font = '11px "Segoe UI Emoji", "Meiryo", sans-serif';
          ctx.textAlign = 'left';
          ctx.fillText(icons.join(''), drawX + 12, drawY + 4);
          ctx.textAlign = 'center';
        }
      }

      if (isGhost && u.alive) {
        ctx.fillStyle = '#fbbf24';
        ctx.font = '9px monospace';
        ctx.fillText('GHOST?', drawX, drawY + 23);
      }
      ctx.restore();
    });

    // マップターゲット指定カーソル（砲撃・偵察・増援・移動）
    if (!snap && state.pendingMapAction && hoverPos) {
      let col = '#38bdf8';
      let r = 45;
      let txt = 'クリックで指定';
      if (state.pendingMapAction === 'artillery') { col = '#ef4444'; r = 72; txt = '砲撃目標（誤射注意）'; }
      if (state.pendingMapAction === 'recon') { col = '#38bdf8'; r = 115; txt = '偵察ドローン集中照射'; }
      if (state.pendingMapAction === 'reserve') { col = '#22c55e'; r = 55; txt = '予備隊投入セクター選択'; }
      if (state.pendingMapAction.startsWith('move_')) { col = '#facc15'; r = 36; txt = '移動先セクター選択'; }

      ctx.save();
      ctx.strokeStyle = col;
      ctx.fillStyle = col + '22';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(hoverPos.x, hoverPos.y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = col;
      ctx.font = 'bold 11px "Meiryo", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(txt, hoverPos.x, hoverPos.y - r - 6);
      ctx.restore();
    }

    // 右上に視点バッジ
    ctx.fillStyle = mode === 'truth' ? 'rgba(239, 68, 68, 0.85)' : (mode === 'overlay' ? 'rgba(168, 85, 247, 0.85)' : 'rgba(15, 23, 42, 0.8)');
    ctx.fillRect(w - 175, 10, 165, 24);
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.4)';
    ctx.strokeRect(w - 175, 10, 165, 24);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 11px "Meiryo", sans-serif';
    ctx.textAlign = 'center';
    const modeLabel = mode === 'truth' ? '【神の視点：真実の戦場】' : (mode === 'overlay' ? '【重ね合わせ比較】' : '【CIC作戦盤：推定情報】');
    ctx.fillText(modeLabel, w - 92, 26);
  }

  return {
    drawTacticalMap: drawTacticalMap
  };
})();
