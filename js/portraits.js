// ミリタリータクティカル顔グラフィック（SVGポートレート生成：前作スタイル準拠＋大量プール自動対応）
window.CIC = window.CIC || {};

window.CIC.Portraits = (function () {
  const BGS = ['#16283f', '#132a36', '#262818', '#1f2238', '#2b1936', '#14291f', '#2e1d16', '#132440'];
  const SKINS = ['#f1c29b', '#f7d2b4', '#dfa67c', '#f4cba8', '#eab990', '#d89b72'];
  const HAIRS = ['#1e293b', '#3f3f46', '#451a03', '#1e3a5f', '#7c2d12', '#334155', '#52525b', '#94a3b8'];
  const UNIFORMS = ['#3b5249', '#334155', '#3f4a3c', '#2c3e50', '#1e3a5f', '#2f4538', '#44403c'];
  const ACCENTS = ['#38bdf8', '#f59e0b', '#ef4444', '#22c55e', '#facc15', '#a855f7', '#f97316', '#60a5fa'];
  const GEARS_FIELD = ['helmet', 'beret', 'cap', 'goggles', 'shades', 'headset'];
  const GEARS_HQ = ['glasses', 'headset', 'visor', 'beret', 'cap'];

  const FEMALE_NAMES = ['美咲', '彩香', '真由美', '由紀', '玲奈', '沙織', '千尋', '涼子', '智子', '陽子', '凛', '葵', '杏奈', '優花', '菜々子', '麻衣', '恵', '瞳', '香織', '遥'];

  function hashStr(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return Math.abs(h);
  }

  function pickByHash(arr, seed, salt) {
    return arr[(seed + salt * 31) % arr.length];
  }

  // キャラごとのポートレートスタイルを決定（プリセット優先、なければ名前ハッシュから安定生成）
  function resolveStyle(officer) {
    if (officer && officer.portraitStyle) return officer.portraitStyle;
    const name = officer ? officer.name : 'default';
    const isFemale = FEMALE_NAMES.some(fn => name.includes(fn));
    const seed = hashStr(name + (officer ? officer.id : ''));
    const gears = (officer && officer.roleType === 'hq') ? GEARS_HQ : GEARS_FIELD;

    return {
      bg: pickByHash(BGS, seed, 1),
      skin: pickByHash(SKINS, seed, 2),
      hair: pickByHash(HAIRS, seed, 3),
      uniform: pickByHash(UNIFORMS, seed, 4),
      gear: pickByHash(gears, seed, 5),
      eye: '#0f172a',
      accent: pickByHash(ACCENTS, seed, 6),
      longHair: isFemale,
      beard: !isFemale && (seed % 4 === 0)
    };
  }

  // 発言テキスト・重要度・キャラ特性から表情（mood）を自動推論
  function inferMood(text, severity, officer) {
    const t = text || '';
    if (/ひぃっ|もう持ちません|全滅|撤退しましょう|怖いです|すみません！|うぅ……|パニック|敵大部隊|8両以上|鹿/.test(t)) return 'panic';
    if (/馬鹿野郎|ふざけんな|うるせぇ|ぶち抜|蹴り出せ|殺す気か|いい加減に|大激怒|吹き飛ばされて|ガチャン|黙ってろ|貴様|おい本部|怒鳴/.test(t) || severity === 'urgent') return 'angry';
    if (/大手柄|ファインプレイ|本領発揮|完全逆算|ハハッ|へへっ|お任せください|完璧に|♪|最高に|ノリで乗り切っ|実績の差|文句なし/.test(t) || (officer && officer.isNepotismSon)) return 'smug';
    if (/【重大】|【極秘|偽無線|看破|違和感|精査|照合|確度100%|データに基づい/.test(t) || severity === 'warn') return 'serious';
    return 'normal';
  }

  function getSvg(officer, size, mood) {
    const s = size || 38;
    const p = resolveStyle(officer);
    const m = mood || 'normal';

    let headGear = '';
    if (p.gear === 'helmet') {
      headGear = `<path d="M12 24 C12 10 48 10 48 24 L49 27 L11 27 Z" fill="${p.uniform}" stroke="${p.accent}" stroke-width="1.2"/>`;
    } else if (p.gear === 'beret') {
      headGear = `<path d="M13 21 C14 11 45 10 49 18 C44 22 18 22 13 21 Z" fill="${p.accent}" opacity="0.9"/><circle cx="38" cy="15" r="2" fill="#fef08a"/>`;
    } else if (p.gear === 'cap') {
      headGear = `<path d="M15 21 C15 12 45 12 45 21 Z" fill="${p.uniform}"/><rect x="13" y="20" width="34" height="3.5" rx="1.5" fill="${p.accent}"/>`;
    } else if (p.gear === 'visor') {
      headGear = `<path d="M12 24 C12 9 48 9 48 24 Z" fill="#1e293b" stroke="${p.accent}" stroke-width="1.2"/><rect x="17" y="23" width="26" height="9" rx="3" fill="${p.accent}" opacity="0.72"/>`;
    } else if (p.gear === 'goggles') {
      headGear = `<rect x="15" y="16" width="30" height="6" rx="3" fill="#0f172a"/><rect x="18" y="17" width="10" height="4" rx="1.5" fill="${p.accent}"/><rect x="32" y="17" width="10" height="4" rx="1.5" fill="${p.accent}"/>`;
    }

    let faceAcc = '';
    if (p.gear === 'glasses') {
      faceAcc = `<rect x="19" y="26" width="9" height="6" rx="1.5" fill="none" stroke="#e2e8f0" stroke-width="1.3"/><rect x="32" y="26" width="9" height="6" rx="1.5" fill="none" stroke="#e2e8f0" stroke-width="1.3"/><line x1="28" y1="29" x2="32" y2="29" stroke="#e2e8f0" stroke-width="1.2"/>`;
    } else if (p.gear === 'shades') {
      faceAcc = `<rect x="18" y="26" width="10" height="6" rx="1.5" fill="#0f172a" stroke="${p.accent}" stroke-width="1"/><rect x="32" y="26" width="10" height="6" rx="1.5" fill="#0f172a" stroke="${p.accent}" stroke-width="1"/><line x1="28" y1="28" x2="32" y2="28" stroke="${p.accent}" stroke-width="1.2"/>`;
    } else if (p.gear === 'headset') {
      faceAcc = `<path d="M14 28 C14 14 46 14 46 28" fill="none" stroke="#94a3b8" stroke-width="2"/><rect x="11" y="26" width="4" height="9" rx="2" fill="${p.accent}"/><path d="M14 34 L24 38" stroke="#cbd5e1" stroke-width="1.4"/>`;
    }

    const backHair = p.longHair
      ? `<path d="M13 24 C12 36 13 48 16 52 L44 52 C47 48 48 36 47 24 Z" fill="${p.hair}"/>`
      : '';
    const beard = p.beard
      ? `<path d="M22 38 Q30 44 38 38 L37 42 Q30 46 23 42 Z" fill="${p.hair}" opacity="0.7"/>`
      : '';

    // 表情パーツ（目・眉・口・演出エフェクト）
    let eyes = `<circle cx="24" cy="29" r="1.8" fill="${p.eye}"/><circle cx="36" cy="29" r="1.8" fill="${p.eye}"/>`;
    let brows = `<line x1="21" y1="25.5" x2="27" y2="25.5" stroke="${p.hair}" stroke-width="1.2" stroke-linecap="round"/><line x1="33" y1="25.5" x2="39" y2="25.5" stroke="${p.hair}" stroke-width="1.2" stroke-linecap="round"/>`;
    let mouth = `<path d="M26 36 Q30 38 34 36" fill="none" stroke="#9a6b52" stroke-width="1.3" stroke-linecap="round"/>`;
    let moodFx = '';

    if (m === 'panic') {
      eyes = `<circle cx="24" cy="29" r="2.7" fill="#fff"/><circle cx="24" cy="29" r="1.2" fill="${p.eye}"/><circle cx="36" cy="29" r="2.7" fill="#fff"/><circle cx="36" cy="29" r="1.2" fill="${p.eye}"/>`;
      brows = `<line x1="20.5" y1="26.5" x2="26.5" y2="24.5" stroke="${p.hair}" stroke-width="1.3" stroke-linecap="round"/><line x1="33.5" y1="24.5" x2="39.5" y2="26.5" stroke="${p.hair}" stroke-width="1.3" stroke-linecap="round"/>`;
      mouth = `<ellipse cx="30" cy="36.5" rx="3.2" ry="2.2" fill="#7f1d1d" stroke="#9a6b52" stroke-width="1"/>`;
      moodFx = `<path d="M44 19 Q47 23 44 26 Q41 23 44 19 Z" fill="#38bdf8" stroke="#e0f2fe" stroke-width="0.6"/>`;
    } else if (m === 'angry') {
      eyes = `<circle cx="24" cy="29.5" r="1.9" fill="${p.eye}"/><circle cx="36" cy="29.5" r="1.9" fill="${p.eye}"/>`;
      brows = `<line x1="20.5" y1="24.5" x2="27" y2="27" stroke="${p.hair}" stroke-width="1.6" stroke-linecap="round"/><line x1="39.5" y1="24.5" x2="33" y2="27" stroke="${p.hair}" stroke-width="1.6" stroke-linecap="round"/>`;
      mouth = `<path d="M25 37 Q30 33.5 35 37 Z" fill="#7f1d1d" stroke="#9a6b52" stroke-width="1"/>`;
      moodFx = `<path d="M45 14 L48 17 M48 14 L45 17" stroke="#ef4444" stroke-width="1.6" stroke-linecap="round"/>`;
    } else if (m === 'smug') {
      brows = `<path d="M21 25.5 Q24 24 27 25.5" fill="none" stroke="${p.hair}" stroke-width="1.3" stroke-linecap="round"/><path d="M33 25.5 Q36 24 39 25.5" fill="none" stroke="${p.hair}" stroke-width="1.3" stroke-linecap="round"/>`;
      mouth = `<path d="M25.5 36.2 Q30.5 39.2 35.5 34.8" fill="none" stroke="#9a6b52" stroke-width="1.5" stroke-linecap="round"/>`;
      moodFx = `<path d="M46 15 L47.2 18 L50 19 L47.2 20 L46 23 L44.8 20 L42 19 L44.8 18 Z" fill="#facc15" opacity="0.9"/>`;
    } else if (m === 'serious') {
      brows = `<line x1="20.5" y1="25.8" x2="27.2" y2="26.2" stroke="${p.hair}" stroke-width="1.5" stroke-linecap="round"/><line x1="39.5" y1="25.8" x2="32.8" y2="26.2" stroke="${p.hair}" stroke-width="1.5" stroke-linecap="round"/>`;
      mouth = `<line x1="26" y1="36.5" x2="34" y2="36.5" stroke="#9a6b52" stroke-width="1.4" stroke-linecap="round"/>`;
    }

    return `<svg width="${s}" height="${s}" viewBox="0 0 60 60" class="portrait-svg" xmlns="http://www.w3.org/2000/svg">
      <rect width="60" height="60" rx="7" fill="${p.bg}"/>
      <rect x="1" y="1" width="58" height="58" rx="6" fill="none" stroke="${p.accent}" stroke-opacity="0.5" stroke-width="1.5"/>
      ${backHair}
      <path d="M10 60 C12 46 20 43 30 43 C40 43 48 46 50 60 Z" fill="${p.uniform}"/>
      <path d="M25 43 L30 51 L35 43" fill="none" stroke="${p.accent}" stroke-width="1.8"/>
      <rect x="26" y="38" width="8" height="7" rx="2" fill="${p.skin}"/>
      <ellipse cx="30" cy="29" rx="13" ry="14" fill="${p.skin}"/>
      <path d="M17 26 C17 15 43 15 43 26 C40 21 20 21 17 26 Z" fill="${p.hair}"/>
      ${eyes}
      ${brows}
      ${mouth}
      ${beard}
      ${headGear}
      ${faceAcc}
      ${moodFx}
    </svg>`;
  }

  return {
    getSvg: getSvg,
    inferMood: inferMood
  };
})();
