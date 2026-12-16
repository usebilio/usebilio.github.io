import { tr, resLabelOf, ordemDisplay } from '../../services/i18n.service.js';
import { getDeckCommanderInfo, deckDisplayName, getDeckColorIdentity, getEnemyCmdColorIdentity } from '../decks/deck-style.service.js';
import { matchDateLabel } from '../utils/formatters.js';

const MS_MANA_HEX = {
  W: '#F4E5B8',
  U: '#5B9BD5',
  B: '#6E6480',
  R: '#E06D53',
  G: '#5E9B6B',
  C: '#A5ADBD'
};

function msSplitPartner(raw) {
  const clean = String(raw || '').replace(/\s*\((?:emprestado|borrowed)\)/gi, '').trim();
  const parts = clean.split(/\s*\/\/\s*/).map(s => s.trim()).filter(Boolean);
  return { cmd1: parts[0] || clean, cmd2: parts.length >= 2 ? parts[1] : '' };
}

export function extractMatchShareModel(match) {
  const info = getDeckCommanderInfo(match.deck);
  const myColors = getDeckColorIdentity(match.deck);
  const me = {
    deckName: deckDisplayName(match.deck),
    cmd1: info.cmd1 || deckDisplayName(match.deck),
    cmd2: info.partner ? info.cmd2 : '',
    colors: myColors,
    isWinner: match.res === 'V'
  };

  const winnerLow = String(match.winnerPlayer || '').trim().toLowerCase();
  const opps = [];

  if (Array.isArray(match.rawOpponents) && match.rawOpponents.length) {
    for (const o of match.rawOpponents) {
      const sp = msSplitPartner(o.cmd || '');
      const player = String(o.player || '').trim();
      const isWinner = Boolean(o.winner) || (match.res === 'D' && winnerLow && player.toLowerCase() === winnerLow);
      opps.push({
        cmd1: sp.cmd1 || tr('Comandante', 'Commander'),
        cmd2: sp.cmd2,
        cmdDisplay: String(o.cmd || sp.cmd1 || tr('Comandante', 'Commander')).trim(),
        player,
        colors: getEnemyCmdColorIdentity(sp.cmd1) || [],
        isWinner
      });
    }
  } else if (Array.isArray(match.enemyCmds) && match.enemyCmds.length) {
    const oppRaw = String(match.oppStr || '');
    const escapeRe = s => String(s || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    match.enemyCmds.forEach((cmd, idx) => {
      const sp = msSplitPartner(cmd);
      let player = '';
      let hasWinTag = false;

      if (oppRaw && cmd) {
        const re = new RegExp(`${escapeRe(cmd)}\\s*((?:\\([^)]*\\)\\s*)+)`, 'i');
        const m = oppRaw.match(re);
        if (m && m[1]) {
          const parens = Array.from(m[1].matchAll(/\(([^)]+)\)/g)).map(x => x[1].trim());
          for (const p of parens) {
            if (/^(?:emprestado|borrowed)$/i.test(p)) continue;
            if (/\b(?:vencedor|winner|win)\b/i.test(p)) hasWinTag = true;
            const cleanedP = p
              .replace(/\s*[-–—·]\s*(?:vencedor|winner|win)\b/gi, '')
              .replace(/\b(?:vencedor|winner|win)\b/gi, '')
              .trim();
            if (cleanedP && !player) player = cleanedP;
          }
        }
      }
      if (!player && Array.isArray(match.players) && match.players.length === match.enemyCmds.length && match.players[idx]) {
        player = String(match.players[idx]);
      }

      const isWinner = hasWinTag || (match.res === 'D' && winnerLow && player.toLowerCase() === winnerLow);
      opps.push({
        cmd1: sp.cmd1 || cmd,
        cmd2: sp.cmd2,
        cmdDisplay: cmd,
        player,
        colors: getEnemyCmdColorIdentity(sp.cmd1) || [],
        isWinner
      });
    });
  } else if (match.oppStr && String(match.oppStr).trim()) {
    const chunks = String(match.oppStr)
      .split(/\s*(?:\bvs\.?\b|\||;|\+|\)\s*,\s*|\)\s+e\s+)\s*/i)
      .map(s => s.trim())
      .filter(Boolean);
    for (const ch of chunks) {
      const m = ch.match(/^(.+?)\s*\(([^)]+)\)?\s*$/);
      const rawCmd = m ? m[1].trim() : ch;
      const paren = m ? m[2].trim() : '';
      const hasWinTag = /\b(?:vencedor|winner|win)\b/i.test(paren);
      const player = paren
        .replace(/\s*[-–—·]\s*(?:vencedor|winner|win)\b/gi, '')
        .replace(/\b(?:vencedor|winner|win)\b/gi, '')
        .trim();
      const sp = msSplitPartner(rawCmd);
      const isWinner = hasWinTag || (match.res === 'D' && winnerLow && player.toLowerCase() === winnerLow);
      opps.push({
        cmd1: sp.cmd1 || rawCmd,
        cmd2: sp.cmd2,
        cmdDisplay: rawCmd,
        player,
        colors: getEnemyCmdColorIdentity(sp.cmd1) || [],
        isWinner
      });
    }
  }

  const commanderNames = [me.cmd1, me.cmd2, ...opps.flatMap(o => [o.cmd1, o.cmd2])].filter(Boolean);
  return { me, opps: opps.slice(0, 5), commanderNames };
}

function msRoundRect(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

function msTruncate(ctx, text, maxW) {
  const s = String(text || '');
  if (ctx.measureText(s).width <= maxW) return s;
  let cut = s;
  while (cut.length > 1 && ctx.measureText(`${cut}…`).width > maxW) {
    cut = cut.slice(0, -1);
  }
  return `${cut}…`;
}

function msDrawCoverImg(ctx, img, x, y, w, h) {
  const iw = img.naturalWidth || img.width || 1;
  const ih = img.naturalHeight || img.height || 1;
  const scale = Math.max(w / iw, h / ih);
  const sw = w / scale;
  const sh = h / scale;
  const sx = (iw - sw) / 2;
  const sy = Math.max(0, (ih - sh) * 0.28); // bias slightly upper-center for MTG portraits
  ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
}

function msDrawArtBox(ctx, x, y, w, h, radius, img1, img2, colors, fallbackTitle, isDark) {
  ctx.save();
  msRoundRect(ctx, x, y, w, h, radius);
  ctx.clip();

  // Base stylized gradient backdrop (always visible if offline or missing art)
  const c1 = (colors && colors[0] && MS_MANA_HEX[colors[0]]) || (isDark ? '#53589A' : '#E2A64B');
  const c2 = (colors && colors[1] && MS_MANA_HEX[colors[1]]) || (isDark ? '#1E2233' : '#4E3626');
  const bgGrad = ctx.createLinearGradient(x, y, x + w, y + h);
  bgGrad.addColorStop(0, c1);
  bgGrad.addColorStop(1, c2);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(x, y, w, h);

  if (img1 && img2) {
    // Partner split artwork
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w / 2, h);
    ctx.clip();
    msDrawCoverImg(ctx, img1, x, y, w / 2, h);
    ctx.restore();

    ctx.save();
    ctx.beginPath();
    ctx.rect(x + w / 2, y, w / 2, h);
    ctx.clip();
    msDrawCoverImg(ctx, img2, x + w / 2, y, w / 2, h);
    ctx.restore();

    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x + w / 2, y);
    ctx.lineTo(x + w / 2, y + h);
    ctx.stroke();
  } else if (img1) {
    msDrawCoverImg(ctx, img1, x, y, w, h);
  } else {
    // Crisp monogram emblem when art isn't available
    ctx.fillStyle = 'rgba(13, 15, 23, 0.25)';
    ctx.fillRect(x, y, w, h);
    const initials = String(fallbackTitle || 'MTG').split(/\s+/).slice(0, 2).map(s => s[0] || '').join('').toUpperCase();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.font = `900 ${Math.round(Math.min(w, h) * 0.34)}px system-ui, -apple-system, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(initials, x + w / 2, y + h * 0.42);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
  }

  // Smooth bottom vignette for crisp text readability
  const vig = ctx.createLinearGradient(x, y + h * 0.32, x, y + h);
  vig.addColorStop(0, 'rgba(13, 15, 23, 0.0)');
  vig.addColorStop(0.55, 'rgba(13, 15, 23, 0.52)');
  vig.addColorStop(1, 'rgba(13, 15, 23, 0.92)');
  ctx.fillStyle = vig;
  ctx.fillRect(x, y, w, h);
  ctx.restore();
}

function msDrawManaDots(ctx, x, y, colors, r = 9) {
  const list = (Array.isArray(colors) && colors.length) ? colors : ['C'];
  list.slice(0, 5).forEach((code, idx) => {
    const cx = x + r + idx * (r * 2 + 6);
    ctx.beginPath();
    ctx.arc(cx, y, r, 0, Math.PI * 2);
    ctx.fillStyle = MS_MANA_HEX[code] || MS_MANA_HEX.C;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(13,15,23,0.75)';
    ctx.stroke();
  });
}

function msDrawPill(ctx, x, y, text, { bg, fg, border, fontSize = 22, px = 18, py = 10 }) {
  ctx.font = `800 ${fontSize}px system-ui, -apple-system, sans-serif`;
  const tw = ctx.measureText(text).width;
  const w = tw + px * 2;
  const h = fontSize + py * 2;
  ctx.save();
  msRoundRect(ctx, x, y, w, h, 14);
  ctx.fillStyle = bg;
  ctx.fill();
  if (border) {
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = border;
    ctx.stroke();
  }
  ctx.fillStyle = fg;
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x + px, y + h / 2 + 1);
  ctx.restore();
  return w;
}

function msDrawBilioMark(ctx, x, y, size) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 56, size / 56);
  ctx.lineCap = 'square';
  ctx.lineJoin = 'miter';

  // Bilio Blueprint v2 — Sun-Washed Laguna square tile
  ctx.fillStyle = '#F1D27A';
  ctx.fillRect(0, 0, 56, 56);
  ctx.lineWidth = 2.6;
  ctx.strokeStyle = '#4E3626';
  ctx.strokeRect(1.3, 1.3, 53.4, 53.4);

  // Crisp B silhouette
  ctx.fillStyle = '#FCF8F0';
  ctx.beginPath();
  ctx.moveTo(14.5, 12.2);
  ctx.lineTo(29.5, 12.2);
  ctx.bezierCurveTo(35.2, 12.2, 39.0, 15.2, 39.0, 20.0);
  ctx.bezierCurveTo(39.0, 23.4, 36.8, 26.0, 33.5, 27.0);
  ctx.bezierCurveTo(37.8, 28.0, 41.0, 31.0, 41.0, 35.5);
  ctx.bezierCurveTo(41.0, 40.6, 36.8, 43.8, 30.6, 43.8);
  ctx.lineTo(14.5, 43.8);
  ctx.closePath();
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = '#4E3626';
  ctx.stroke();

  // Sharp Terracotta 4-point Spark
  ctx.fillStyle = '#D7653A';
  ctx.beginPath();
  ctx.moveTo(26.8, 15.6); ctx.lineTo(28.1, 18.8); ctx.lineTo(31.3, 20.1); ctx.lineTo(28.1, 21.4);
  ctx.lineTo(26.8, 24.6); ctx.lineTo(25.5, 21.4); ctx.lineTo(22.3, 20.1); ctx.lineTo(25.5, 18.8);
  ctx.closePath();
  ctx.fill();
  ctx.lineWidth = 1.7;
  ctx.strokeStyle = '#4E3626';
  ctx.stroke();

  // Sharp lower gold rectangle (Blueprint rx=0)
  ctx.fillStyle = '#E2A64B';
  ctx.fillRect(22.4, 31.5, 11.4, 6.2);
  ctx.lineWidth = 2.0;
  ctx.strokeStyle = '#4E3626';
  ctx.strokeRect(22.4, 31.5, 11.4, 6.2);
  ctx.restore();
}

export function renderMatchShareCardCanvas(match, { artImages = {}, themeMode = 'midnight', playerName = '', formatLabel = 'MTG COMMANDER' } = {}) {
  const W = 1080;
  const H = 1350;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  const isDark = themeMode !== 'light';

  const pal = isDark
    ? {
        bg: '#0D0F17',
        bg2: '#161823',
        card: '#1C2032',
        border: '#53589A',
        ink: '#E8ECF8',
        muted: '#9BA6C5',
        accent: '#B8CEE2',
        winBg: '#1F4B3B', winFg: '#B7F0D4', winBorder: '#58C496',
        lossBg: '#4D2228', lossFg: '#F9C4BD', lossBorder: '#E06D53',
        drawBg: '#3B3654', drawFg: '#D9D4F5', drawBorder: '#8D86C9',
        goldBg: '#F1D27A', goldFg: '#161823'
      }
    : {
        bg: '#F3ECE0',
        bg2: '#ECE1CE',
        card: '#FCF8F0',
        border: '#4E3626',
        ink: '#4E3626',
        muted: '#7B634E',
        accent: '#53589A',
        winBg: '#C8CF7A', winFg: '#2F3A18', winBorder: '#4E3626',
        lossBg: '#F6DFD7', lossFg: '#8E351B', lossBorder: '#4E3626',
        drawBg: '#E6E2F4', drawFg: '#3B3654', drawBorder: '#4E3626',
        goldBg: '#F1D27A', goldFg: '#4E3626'
      };

  // Background gradient + subtle dot grid
  const bgGrad = ctx.createLinearGradient(0, 0, W, H);
  bgGrad.addColorStop(0, pal.bg);
  bgGrad.addColorStop(1, pal.bg2);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, W, H);

  ctx.fillStyle = isDark ? 'rgba(184, 206, 226, 0.05)' : 'rgba(78, 54, 38, 0.055)';
  for (let gx = 28; gx < W; gx += 34) {
    for (let gy = 28; gy < H; gy += 34) {
      ctx.beginPath();
      ctx.arc(gx, gy, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Top accent bar
  const barColors = isDark
    ? ['#53589A', '#7379C2', '#B8CEE2', '#E2A64B', '#58C496']
    : ['#F1D27A', '#E2A64B', '#D7653A', '#53589A', '#8DA05B'];
  barColors.forEach((col, i) => {
    ctx.fillStyle = col;
    ctx.fillRect(i * (W / barColors.length), 0, W / barColors.length + 1, 14);
  });

  const PAD = 56;
  const CW = W - PAD * 2;
  const model = extractMatchShareModel(match);
  const getImg = name => (name && artImages[name.toLowerCase()] ? artImages[name.toLowerCase()].img : null);
  const getColors = (name, fallback) => {
    const meta = name ? artImages[name.toLowerCase()] : null;
    return (Array.isArray(fallback) && fallback.length) ? fallback : (meta?.colors || []);
  };

  // 1. HEADER BAR
  msDrawBilioMark(ctx, PAD, 48, 60, isDark);
  ctx.fillStyle = pal.ink;
  ctx.font = '900 34px system-ui, -apple-system, sans-serif';
  ctx.fillText('Bilio', PAD + 76, 79);

  msDrawPill(ctx, PAD + 168, 49, String(formatLabel || 'MTG COMMANDER').toUpperCase(), {
    bg: isDark ? '#252B44' : '#53589A',
    fg: '#FCF8F0',
    border: isDark ? '#53589A' : '#4E3626',
    fontSize: 16,
    px: 14,
    py: 8
  });

  ctx.textAlign = 'right';
  ctx.fillStyle = pal.ink;
  ctx.font = '900 24px monospace';
  ctx.fillText(`#${match.id || 'CMD'}`, W - PAD, 74);
  ctx.fillStyle = pal.muted;
  ctx.font = '700 20px system-ui, -apple-system, sans-serif';
  ctx.fillText(matchDateLabel(match), W - PAD, 102);
  ctx.textAlign = 'left';

  // 2. RESULT BANNER + META CHIPS
  const resStyle = match.res === 'V'
    ? { bg: pal.winBg, fg: pal.winFg, border: pal.winBorder }
    : (match.res === 'D'
      ? { bg: pal.lossBg, fg: pal.lossFg, border: pal.lossBorder }
      : { bg: pal.drawBg, fg: pal.drawFg, border: pal.drawBorder });

  let chipX = PAD;
  const chipY = 142;
  chipX += msDrawPill(ctx, chipX, chipY, resLabelOf(match.res).toUpperCase(), {
    ...resStyle,
    fontSize: 26,
    px: 22,
    py: 11
  }) + 14;

  const podLabel = match.pod === 2 ? '1v1' : `${match.pod} ${tr('Jogadores', 'Players')}`;
  chipX += msDrawPill(ctx, chipX, chipY + 2, podLabel, {
    bg: pal.card, fg: pal.ink, border: pal.border, fontSize: 21, px: 18, py: 11
  }) + 12;

  if (match.turns) {
    chipX += msDrawPill(ctx, chipX, chipY + 2, `${match.turns} ${tr('Turnos', 'Turns')}`, {
      bg: pal.card, fg: pal.ink, border: pal.border, fontSize: 21, px: 18, py: 11
    }) + 12;
  }

  if (match.ordem) {
    msDrawPill(ctx, chipX, chipY + 2, ordemDisplay(match.ordem), {
      bg: pal.card, fg: pal.muted, border: pal.border, fontSize: 20, px: 16, py: 11
    });
  }

  // 3. HERO COMMANDER CARD (PLAYER'S DECK)
  const heroY = 224;
  const heroH = 445;
  ctx.save();
  if (!isDark) {
    ctx.fillStyle = '#4E3626';
    msRoundRect(ctx, PAD + 8, heroY + 8, CW, heroH, 28);
    ctx.fill();
  }
  const myImg1 = getImg(model.me.cmd1);
  const myImg2 = model.me.cmd2 ? getImg(model.me.cmd2) : null;
  const myCols = getColors(model.me.cmd1, model.me.colors);
  msDrawArtBox(ctx, PAD, heroY, CW, heroH, 28, myImg1, myImg2, myCols, model.me.deckName, isDark);

  msRoundRect(ctx, PAD, heroY, CW, heroH, 28);
  ctx.lineWidth = model.me.isWinner ? 5 : 3.5;
  ctx.strokeStyle = model.me.isWinner ? '#F1D27A' : pal.border;
  ctx.stroke();
  ctx.restore();

  // Hero Top Pills
  const myTag = playerName ? `${playerName.toUpperCase()} · ${tr('MEU DECK', 'MY DECK')}` : tr('MEU DECK', 'MY DECK');
  const tagW = msDrawPill(ctx, PAD + 26, heroY + 24, myTag, {
    bg: 'rgba(13, 15, 23, 0.78)', fg: '#FCF8F0', border: 'rgba(255,255,255,0.28)', fontSize: 17, px: 16, py: 8
  });
  msDrawManaDots(ctx, PAD + 26 + tagW + 16, heroY + 42, myCols, 10);

  if (model.me.isWinner) {
    const winTxt = `★ ${tr('VENCEDOR DA MESA', 'TABLE WINNER')}`;
    ctx.font = '800 18px system-ui, -apple-system, sans-serif';
    const ww = ctx.measureText(winTxt).width + 36;
    msDrawPill(ctx, PAD + CW - ww - 24, heroY + 24, winTxt, {
      bg: pal.goldBg, fg: pal.goldFg, border: '#4E3626', fontSize: 18, px: 18, py: 8
    });
  }

  // Hero Bottom Title
  ctx.fillStyle = '#FFFFFF';
  const heroTitleSize = model.me.deckName.length > 34 ? 34 : 44;
  ctx.font = `900 ${heroTitleSize}px system-ui, -apple-system, sans-serif`;
  ctx.fillText(msTruncate(ctx, model.me.deckName, CW - 56), PAD + 28, heroY + heroH - 54);

  const cmdSubtitle = model.me.cmd2 ? `${model.me.cmd1} // ${model.me.cmd2}` : model.me.cmd1;
  if (cmdSubtitle.toLowerCase() !== model.me.deckName.toLowerCase()) {
    ctx.fillStyle = 'rgba(232, 236, 248, 0.86)';
    ctx.font = '700 22px system-ui, -apple-system, sans-serif';
    ctx.fillText(msTruncate(ctx, cmdSubtitle, CW - 56), PAD + 28, heroY + heroH - 22);
  } else {
    ctx.fillStyle = 'rgba(232, 236, 248, 0.78)';
    ctx.font = '700 20px system-ui, -apple-system, sans-serif';
    ctx.fillText(tr('Comandante', 'Commander'), PAD + 28, heroY + heroH - 22);
  }

  // 4. OPPONENTS SECTION ("MESA DA PARTIDA")
  const oppSecY = heroY + heroH + 38;
  ctx.fillStyle = pal.muted;
  ctx.font = '900 20px system-ui, -apple-system, sans-serif';
  ctx.fillText(tr('MESA DA PARTIDA · OPONENTES', 'MATCH TABLE · OPPONENTS'), PAD, oppSecY);

  const hasNote = Boolean(match.note && String(match.note).trim());
  const gridTop = oppSecY + 22;
  const footerY = H - 84;
  const noteH = hasNote ? 82 : 0;
  const availH = footerY - gridTop - noteH - (hasNote ? 22 : 16);

  const opps = model.opps;
  if (opps.length) {
    const cols = opps.length === 1 ? 1 : (opps.length === 2 ? 2 : (opps.length === 3 ? 3 : 2));
    const rows = Math.ceil(opps.length / cols);
    const gap = 20;
    const cardW = (CW - gap * (cols - 1)) / cols;
    const cardH = Math.min(availH, (availH - gap * (rows - 1)) / rows);

    opps.forEach((opp, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const ox = PAD + col * (cardW + gap);
      const oy = gridTop + row * (cardH + gap);

      ctx.save();
      if (!isDark) {
        ctx.fillStyle = '#4E3626';
        msRoundRect(ctx, ox + 6, oy + 6, cardW, cardH, 22);
        ctx.fill();
      }
      const oImg1 = getImg(opp.cmd1);
      const oImg2 = opp.cmd2 ? getImg(opp.cmd2) : null;
      const oCols = getColors(opp.cmd1, opp.colors);
      msDrawArtBox(ctx, ox, oy, cardW, cardH, 22, oImg1, oImg2, oCols, opp.cmdDisplay, isDark);

      msRoundRect(ctx, ox, oy, cardW, cardH, 22);
      ctx.lineWidth = opp.isWinner ? 4.5 : 3;
      ctx.strokeStyle = opp.isWinner ? '#F1D27A' : pal.border;
      ctx.stroke();
      ctx.restore();

      // Mana dots top-left
      msDrawManaDots(ctx, ox + 18, oy + 26, oCols, 7.5);

      if (opp.isWinner) {
        const wt = `★ ${tr('VENCEDOR', 'WINNER')}`;
        ctx.font = '800 14px system-ui, -apple-system, sans-serif';
        const wbw = ctx.measureText(wt).width + 22;
        msDrawPill(ctx, ox + cardW - wbw - 14, oy + 14, wt, {
          bg: pal.goldBg, fg: pal.goldFg, border: '#4E3626', fontSize: 14, px: 11, py: 5
        });
      }

      // Commander & Player text bottom
      const titleSize = cols === 1 ? 34 : (cols === 2 ? 26 : 21);
      const subSize = cols === 1 ? 22 : (cols === 2 ? 19 : 16);
      ctx.fillStyle = '#FFFFFF';
      ctx.font = `900 ${titleSize}px system-ui, -apple-system, sans-serif`;
      ctx.fillText(msTruncate(ctx, opp.cmdDisplay, cardW - 32), ox + 16, oy + cardH - (opp.player ? 42 : 20));

      if (opp.player) {
        ctx.fillStyle = 'rgba(232, 236, 248, 0.84)';
        ctx.font = `700 ${subSize}px system-ui, -apple-system, sans-serif`;
        ctx.fillText(msTruncate(ctx, opp.player, cardW - 32), ox + 16, oy + cardH - 16);
      }
    });
  } else {
    ctx.save();
    msRoundRect(ctx, PAD, gridTop, CW, Math.min(180, availH), 22);
    ctx.fillStyle = pal.card;
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = pal.border;
    ctx.stroke();
    ctx.fillStyle = pal.muted;
    ctx.font = '700 22px system-ui, -apple-system, sans-serif';
    ctx.fillText(tr('Sem oponentes registrados nesta partida.', 'No opponents recorded for this match.'), PAD + 28, gridTop + 64);
    ctx.restore();
  }

  // 5. OPTIONAL MATCH NOTES STRIP
  if (hasNote) {
    const ny = footerY - noteH - 16;
    ctx.save();
    msRoundRect(ctx, PAD, ny, CW, noteH, 18);
    ctx.fillStyle = pal.card;
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = pal.border;
    ctx.stroke();
    ctx.fillStyle = pal.ink;
    ctx.font = 'italic 700 21px system-ui, -apple-system, sans-serif';
    ctx.textBaseline = 'middle';
    ctx.fillText(msTruncate(ctx, `"${String(match.note).trim()}"`, CW - 48), PAD + 24, ny + noteH / 2);
    ctx.restore();
  }

  // 6. FOOTER WATERMARK
  ctx.strokeStyle = isDark ? 'rgba(184,206,226,0.18)' : 'rgba(78,54,38,0.18)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(PAD, footerY);
  ctx.lineTo(W - PAD, footerY);
  ctx.stroke();

  ctx.fillStyle = pal.ink;
  ctx.font = '900 22px system-ui, -apple-system, sans-serif';
  ctx.fillText('usebilio.github.io', PAD, footerY + 42);

  ctx.textAlign = 'right';
  ctx.fillStyle = pal.muted;
  ctx.font = '700 20px system-ui, -apple-system, sans-serif';
  ctx.fillText(tr('Seu legado em números · Artes via Scryfall', 'Your legacy in numbers · Art via Scryfall'), W - PAD, footerY + 42);
  ctx.textAlign = 'left';

  return canvas;
}
