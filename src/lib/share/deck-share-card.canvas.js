import { tr } from '../../services/i18n.service.js';
import { getColorComboLabel } from '../decks/deck-style.service.js';
import { generateQrMatrix, drawQrCodeOnCanvas } from './qr-code.js';

const DS_MANA_HEX = {
  W: '#F4E5B8',
  U: '#5B9BD5',
  B: '#6E6480',
  R: '#E06D53',
  G: '#5E9B6B',
  C: '#A5ADBD'
};

function dsRoundRect(ctx, x, y, w, h, r) {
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

function dsTruncate(ctx, text, maxW) {
  const s = String(text || '');
  if (ctx.measureText(s).width <= maxW) return s;
  let cut = s;
  while (cut.length > 1 && ctx.measureText(`${cut}…`).width > maxW) {
    cut = cut.slice(0, -1);
  }
  return `${cut}…`;
}

function dsWrapLines(ctx, text, maxW, maxLines = 2) {
  const words = String(text || '').trim().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const lines = [];
  let cur = words[0];
  for (let i = 1; i < words.length; i++) {
    const test = `${cur} ${words[i]}`;
    if (ctx.measureText(test).width <= maxW) {
      cur = test;
    } else {
      lines.push(cur);
      cur = words[i];
      if (lines.length >= maxLines - 1) break;
    }
  }
  if (lines.length < maxLines) lines.push(cur);
  if (lines.length === maxLines) {
    lines[maxLines - 1] = dsTruncate(ctx, lines[maxLines - 1], maxW);
  }
  return lines;
}

function dsDrawCoverImg(ctx, img, x, y, w, h) {
  if (!img) return;
  const iw = img.naturalWidth || img.width || 0;
  const ih = img.naturalHeight || img.height || 0;
  if (!iw || !ih) return;
  const scale = Math.max(w / iw, h / ih);
  const sw = w / scale;
  const sh = h / scale;
  const sx = (iw - sw) / 2;
  const sy = Math.max(0, (ih - sh) * 0.28);
  try {
    ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
  } catch (_) {}
}

function dsResolveImg(entry) {
  if (!entry) return null;
  if (entry.img && (entry.img.naturalWidth || entry.img.width)) return entry.img;
  if (typeof HTMLImageElement !== 'undefined' && entry instanceof HTMLImageElement && (entry.naturalWidth || entry.width)) return entry;
  return null;
}

function dsDrawArtBox(ctx, x, y, w, h, radius, img1, img2, colors, fallbackTitle, isDark) {
  ctx.save();
  dsRoundRect(ctx, x, y, w, h, radius);
  ctx.clip();

  const c1 = (colors && colors[0] && DS_MANA_HEX[colors[0]]) || (isDark ? '#53589A' : '#E2A64B');
  const c2 = (colors && colors[1] && DS_MANA_HEX[colors[1]]) || (isDark ? '#1E2233' : '#4E3626');
  const bgGrad = ctx.createLinearGradient(x, y, x + w, y + h);
  bgGrad.addColorStop(0, c1);
  bgGrad.addColorStop(1, c2);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(x, y, w, h);

  if (img1 && img2) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w / 2, h);
    ctx.clip();
    dsDrawCoverImg(ctx, img1, x, y, w / 2, h);
    ctx.restore();

    ctx.save();
    ctx.beginPath();
    ctx.rect(x + w / 2, y, w / 2, h);
    ctx.clip();
    dsDrawCoverImg(ctx, img2, x + w / 2, y, w / 2, h);
    ctx.restore();

    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x + w / 2, y);
    ctx.lineTo(x + w / 2, y + h);
    ctx.stroke();
  } else if (img1) {
    dsDrawCoverImg(ctx, img1, x, y, w, h);
  } else {
    ctx.fillStyle = 'rgba(13, 15, 23, 0.24)';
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

  const vig = ctx.createLinearGradient(x, y + h * 0.28, x, y + h);
  vig.addColorStop(0, 'rgba(13, 15, 23, 0.0)');
  vig.addColorStop(0.55, 'rgba(13, 15, 23, 0.56)');
  vig.addColorStop(1, 'rgba(13, 15, 23, 0.94)');
  ctx.fillStyle = vig;
  ctx.fillRect(x, y, w, h);
  ctx.restore();
}

function dsDrawManaDots(ctx, x, y, colors, r = 10) {
  const list = (Array.isArray(colors) && colors.length) ? colors : ['C'];
  list.slice(0, 5).forEach((code, idx) => {
    const cx = x + r + idx * (r * 2 + 7);
    ctx.beginPath();
    ctx.arc(cx, y, r, 0, Math.PI * 2);
    ctx.fillStyle = DS_MANA_HEX[code] || '#A5ADBD';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(13, 15, 23, 0.85)';
    ctx.stroke();
  });
  return list.slice(0, 5).length * (r * 2 + 7);
}

function dsDrawBilioMark(ctx, x, y, size) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 56, size / 56);
  ctx.lineCap = 'square';
  ctx.lineJoin = 'miter';

  ctx.fillStyle = '#F1D27A';
  ctx.fillRect(0, 0, 56, 56);
  ctx.lineWidth = 2.6;
  ctx.strokeStyle = '#4E3626';
  ctx.strokeRect(1.3, 1.3, 53.4, 53.4);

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

  ctx.fillStyle = '#D7653A';
  ctx.beginPath();
  ctx.moveTo(26.8, 15.6); ctx.lineTo(28.1, 18.8); ctx.lineTo(31.3, 20.1); ctx.lineTo(28.1, 21.4);
  ctx.lineTo(26.8, 24.6); ctx.lineTo(25.5, 21.4); ctx.lineTo(22.3, 20.1); ctx.lineTo(25.5, 18.8);
  ctx.closePath();
  ctx.fill();
  ctx.lineWidth = 1.7;
  ctx.strokeStyle = '#4E3626';
  ctx.stroke();

  ctx.fillStyle = '#E2A64B';
  ctx.fillRect(22.4, 31.5, 11.4, 6.2);
  ctx.lineWidth = 2.0;
  ctx.strokeStyle = '#4E3626';
  ctx.strokeRect(22.4, 31.5, 11.4, 6.2);
  ctx.restore();
}

function dsDrawPill(ctx, x, y, text, { bg, fg, border = '', font = '800 18px system-ui, -apple-system, sans-serif', padX = 16, h = 36 } = {}) {
  ctx.save();
  ctx.font = font;
  const tw = ctx.measureText(text).width;
  const w = Math.ceil(tw + padX * 2);
  dsRoundRect(ctx, x, y, w, h, h / 2);
  ctx.fillStyle = bg;
  ctx.fill();
  if (border) {
    ctx.lineWidth = 2;
    ctx.strokeStyle = border;
    ctx.stroke();
  }
  ctx.fillStyle = fg;
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x + padX, y + h / 2 + 1);
  ctx.restore();
  return w;
}

/**
 * Renders a high-resolution 1080×1350 PNG Deck Share Card matching Bilio's
 * Match Share Card design + embedded scannable QR Code for the decklist link.
 */
export function renderDeckShareCardCanvas(deckModel, {
  artImages = {},
  themeMode = 'midnight',
  playerName = '',
  qrUrl = '',
  qrLabel = ''
} = {}) {
  const W = 1080;
  const H = 1350;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  const isDark = themeMode !== 'light';
  const pal = isDark
    ? {
        bg: '#161823',
        surface: '#1E2233',
        surfaceAlt: '#262B40',
        ink: '#F2F6FB',
        muted: '#A5B2C7',
        border: '#444C6E',
        accent: '#F1D27A',
        accentInk: '#1E1A12',
        purple: '#53589A',
        green: '#C8CF7A',
        coral: '#E06D53',
        dot: 'rgba(184, 206, 226, 0.09)'
      }
    : {
        bg: '#F3ECE0',
        surface: '#FCF8F0',
        surfaceAlt: '#EFE5D4',
        ink: '#4E3626',
        muted: '#745A46',
        border: '#4E3626',
        accent: '#F1D27A',
        accentInk: '#4E3626',
        purple: '#53589A',
        green: '#4A5530',
        coral: '#D7653A',
        dot: 'rgba(78, 54, 38, 0.08)'
      };

  // 1. Canvas backdrop + subtle dot grid
  ctx.fillStyle = pal.bg;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = pal.dot;
  for (let gx = 24; gx < W; gx += 32) {
    for (let gy = 24; gy < H; gy += 32) {
      ctx.beginPath();
      ctx.arc(gx, gy, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Top 5-color Bilio accent bar
  const barColors = ['#F1D27A', '#C8CF7A', '#53589A', '#E06D53', '#CBE0E6'];
  barColors.forEach((c, i) => {
    ctx.fillStyle = c;
    ctx.fillRect(Math.floor((W / 5) * i), 0, Math.ceil(W / 5), 10);
  });

  const PAD = 48;
  const CW = W - PAD * 2;

  // 2. Header strip (Brand + Format + Card Count + Bracket)
  let hy = 38;
  dsDrawBilioMark(ctx, PAD, hy, 48);

  ctx.fillStyle = pal.ink;
  ctx.font = '900 28px system-ui, -apple-system, sans-serif';
  ctx.fillText('BILIO', PAD + 62, hy + 26);
  ctx.fillStyle = pal.muted;
  ctx.font = '700 15px system-ui, -apple-system, sans-serif';
  ctx.fillText(tr('DECKLIST & RAIO-X', 'DECKLIST & X-RAY'), PAD + 62, hy + 45);

  // Right-aligned header pills
  const formatPillText = `MTG ${String(deckModel.formatLabel || 'COMMANDER').toUpperCase()}`;
  const countText = deckModel.cardCount > 0
    ? (deckModel.companionName ? `${deckModel.cardCount} + 1 CMPN` : `${deckModel.cardCount} ${tr('CARTAS', 'CARDS')}`)
    : `${deckModel.games || 0} ${tr('JOGOS', 'GAMES')}`;
  ctx.font = '800 17px system-ui, -apple-system, sans-serif';
  const wCount = Math.ceil(ctx.measureText(countText).width + 30);
  const wFmt = Math.ceil(ctx.measureText(formatPillText).width + 30);
  dsDrawPill(ctx, W - PAD - wCount, hy + 6, countText, {
    bg: pal.accent,
    fg: pal.accentInk,
    border: isDark ? '' : '#4E3626',
    font: '900 17px system-ui, -apple-system, sans-serif',
    padX: 15,
    h: 36
  });
  dsDrawPill(ctx, W - PAD - wCount - 10 - wFmt, hy + 6, formatPillText, {
    bg: pal.purple,
    fg: '#F2F6FB',
    font: '800 17px system-ui, -apple-system, sans-serif',
    padX: 15,
    h: 36
  });

  // 3. Hero Commander Art Banner (matches Match Share Card iconic style!)
  const heroY = 116;
  const heroH = 446;
  const img1 = deckModel.cmd1 ? dsResolveImg(artImages[deckModel.cmd1.toLowerCase()]) : null;
  const img2 = deckModel.cmd2 ? dsResolveImg(artImages[deckModel.cmd2.toLowerCase()]) : null;

  // Drop shadow behind hero card
  ctx.save();
  dsRoundRect(ctx, PAD + 6, heroY + 6, CW, heroH, 26);
  ctx.fillStyle = isDark ? 'rgba(0,0,0,0.45)' : 'rgba(78,54,38,0.22)';
  ctx.fill();
  ctx.restore();

  dsDrawArtBox(ctx, PAD, heroY, CW, heroH, 26, img1, img2, deckModel.colors, deckModel.deckName, isDark);

  // Gold crisp frame around Hero Banner
  ctx.save();
  dsRoundRect(ctx, PAD, heroY, CW, heroH, 26);
  ctx.lineWidth = 4;
  ctx.strokeStyle = pal.accent;
  ctx.stroke();
  ctx.restore();

  // Top-left hero pill: PLAYER · MEU DECK + Mana dots
  const ownerTag = playerName
    ? `${playerName.toUpperCase()} · ${tr('MEU DECK', 'MY DECK')}`
    : tr('BILIO · DECK', 'BILIO · DECK');
  const tagW = dsDrawPill(ctx, PAD + 22, heroY + 22, ownerTag, {
    bg: 'rgba(22, 24, 35, 0.86)',
    fg: '#FCF8F0',
    border: 'rgba(241, 210, 122, 0.55)',
    font: '900 17px system-ui, -apple-system, sans-serif',
    padX: 16,
    h: 38
  });
  dsDrawManaDots(ctx, PAD + 22 + tagW + 14, heroY + 41, deckModel.colors, 11);

  // Top-right hero badge: Bracket / Power / Win Rate
  let topRightBadge = '';
  if (deckModel.bracketLabel) {
    topRightBadge = `★ ${deckModel.bracketLabel.toUpperCase()}${deckModel.overallPower ? ` · ${deckModel.overallPower.toFixed(1)}/10` : ''}`;
  } else if (deckModel.games > 0) {
    topRightBadge = `★ ${Math.round((deckModel.wr || 0) * 100)}% WR · ${deckModel.games} ${tr('JOGOS', 'GAMES')}`;
  } else if (deckModel.isLegal !== null) {
    topRightBadge = deckModel.isLegal ? tr('✓ DECK LEGAL', '✓ LEGAL DECK') : tr('! VERIFICAR REGRAS', '! CHECK RULES');
  }
  if (topRightBadge) {
    ctx.font = '900 17px system-ui, -apple-system, sans-serif';
    const bW = Math.ceil(ctx.measureText(topRightBadge).width + 32);
    dsDrawPill(ctx, PAD + CW - 22 - bW, heroY + 22, topRightBadge, {
      bg: pal.accent,
      fg: '#332215',
      font: '900 17px system-ui, -apple-system, sans-serif',
      padX: 16,
      h: 38
    });
  }

  // Bottom Hero Title (Deck Name + Commander / Companion subtitle)
  ctx.save();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '900 46px system-ui, -apple-system, sans-serif';
  const heroTitle = dsTruncate(ctx, deckModel.deckName, CW - 56);
  ctx.fillText(heroTitle, PAD + 28, heroY + heroH - 64);

  const cmdLabel = deckModel.cmd2 ? `${deckModel.cmd1} // ${deckModel.cmd2}` : (deckModel.cmd1 || '');
  const subParts = [];
  if (cmdLabel && cmdLabel.toLowerCase() !== String(deckModel.deckName || '').toLowerCase()) {
    subParts.push(`${tr('Comandante', 'Commander')}: ${cmdLabel}`);
  } else if (cmdLabel) {
    subParts.push(tr('Comandante', 'Commander'));
  }
  if (deckModel.companionName) {
    subParts.push(`Companion: ${deckModel.companionName}`);
  }
  const colorName = getColorComboLabel(deckModel.colors || []);
  if (colorName) subParts.push(colorName);

  ctx.fillStyle = 'rgba(242, 246, 251, 0.88)';
  ctx.font = '700 22px system-ui, -apple-system, sans-serif';
  ctx.fillText(dsTruncate(ctx, subParts.join('  ·  '), CW - 56), PAD + 28, heroY + heroH - 28);
  ctx.restore();

  // 4. Middle Stats & Mana Curve Band (y = 592..888)
  const midY = 592;
  const midH = 292;
  const gap = 22;
  const leftW = Math.floor((CW - gap) * 0.52);
  const rightW = CW - gap - leftW;

  // Left card: Deck DNA / Performance KPIs
  ctx.save();
  dsRoundRect(ctx, PAD, midY, leftW, midH, 22);
  ctx.fillStyle = pal.surface;
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = pal.border;
  ctx.stroke();

  ctx.fillStyle = pal.muted;
  ctx.font = '900 15px system-ui, -apple-system, sans-serif';
  const leftTitle = deckModel.hasListStats
    ? tr('ESTRUTURA DA DECKLIST', 'DECKLIST STRUCTURE')
    : tr('DESEMPENHO NO BILIO', 'BILIO PERFORMANCE');
  ctx.fillText(leftTitle, PAD + 24, midY + 36);

  const dotYellow = isDark ? pal.accent : '#B88418';
  const dotGreen = isDark ? '#C8CF7A' : '#5E7227';
  const dotBlue = isDark ? '#CBE0E6' : '#457691';
  const dotCoral = '#E06D53';
  const kpis = deckModel.hasListStats
    ? [
        { label: tr('TERRENOS', 'LANDS'), val: String(deckModel.lands ?? '—'), accent: dotYellow },
        { label: 'RAMP', val: String(deckModel.ramp ?? '—'), accent: dotGreen },
        { label: 'CARD DRAW', val: String(deckModel.draw ?? '—'), accent: dotBlue },
        { label: tr('INTERAÇÃO', 'INTERACTION'), val: String(deckModel.interaction ?? '—'), accent: dotCoral }
      ]
    : [
        { label: tr('VITÓRIAS', 'WIN RATE'), val: deckModel.games ? `${Math.round((deckModel.wr || 0) * 100)}%` : '—', accent: dotGreen },
        { label: tr('PARTIDAS', 'MATCHES'), val: String(deckModel.games || 0), accent: dotYellow },
        { label: tr('PLACAR', 'RECORD'), val: deckModel.record || '0V–0D', accent: dotBlue },
        { label: tr('MÉDIA TURNOS', 'AVG TURNS'), val: deckModel.avgTurns ? `${deckModel.avgTurns}t` : '—', accent: dotCoral }
      ];

  const boxGap = 14;
  const boxW = Math.floor((leftW - 48 - boxGap) / 2);
  const boxH = 92;
  kpis.forEach((k, idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const bx = PAD + 24 + col * (boxW + boxGap);
    const by = midY + 54 + row * (boxH + boxGap);
    dsRoundRect(ctx, bx, by, boxW, boxH, 14);
    ctx.fillStyle = pal.surfaceAlt;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = isDark ? 'rgba(184,206,226,0.18)' : 'rgba(78,54,38,0.22)';
    ctx.stroke();

    // Small color dot
    ctx.fillStyle = k.accent;
    ctx.beginPath();
    ctx.arc(bx + 18, by + 24, 5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = pal.muted;
    ctx.font = '800 13px system-ui, -apple-system, sans-serif';
    ctx.fillText(k.label, bx + 30, by + 29);

    ctx.fillStyle = pal.ink;
    ctx.font = '900 34px system-ui, -apple-system, sans-serif';
    ctx.fillText(dsTruncate(ctx, k.val, boxW - 28), bx + 16, by + 74);
  });
  ctx.restore();

  // Right card: Mana Curve (when list exists) OR Deck Profile Badges
  const rightX = PAD + leftW + gap;
  ctx.save();
  dsRoundRect(ctx, rightX, midY, rightW, midH, 22);
  ctx.fillStyle = pal.surface;
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = pal.border;
  ctx.stroke();

  ctx.fillStyle = pal.muted;
  ctx.font = '900 15px system-ui, -apple-system, sans-serif';
  if (Array.isArray(deckModel.curve) && deckModel.curve.length === 7 && deckModel.curve.some(n => n > 0)) {
    const avgTxt = Number.isFinite(Number(deckModel.avgMv)) ? `AVG MV ${Number(deckModel.avgMv).toFixed(2)}` : '';
    ctx.fillText(tr('CURVA DE MANA', 'MANA CURVE'), rightX + 24, midY + 36);
    if (avgTxt) {
      ctx.textAlign = 'right';
      ctx.fillStyle = isDark ? pal.accent : '#8F6210';
      ctx.font = '900 15px system-ui, -apple-system, sans-serif';
      ctx.fillText(avgTxt, rightX + rightW - 24, midY + 36);
      ctx.textAlign = 'left';
    }

    const labels = ['0', '1', '2', '3', '4', '5', '6+'];
    const maxVal = Math.max(1, ...deckModel.curve);
    const chartX = rightX + 24;
    const chartW = rightW - 48;
    const chartBottom = midY + midH - 46;
    const chartMaxH = 158;
    const barGap = 10;
    const barW = Math.floor((chartW - barGap * 6) / 7);

    deckModel.curve.forEach((val, idx) => {
      const bx = chartX + idx * (barW + barGap);
      const bh = val > 0 ? Math.max(12, Math.round((val / maxVal) * chartMaxH)) : 4;
      const by = chartBottom - bh;

      dsRoundRect(ctx, bx, by, barW, bh, 8);
      ctx.fillStyle = idx <= 2 ? '#C8CF7A' : (idx <= 4 ? pal.accent : '#E06D53');
      ctx.fill();
      if (!isDark) {
        ctx.lineWidth = 1.8;
        ctx.strokeStyle = '#4E3626';
        ctx.stroke();
      }

      if (val > 0) {
        ctx.fillStyle = pal.ink;
        ctx.font = '800 15px system-ui, -apple-system, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(String(val), bx + barW / 2, by - 7);
      }

      ctx.fillStyle = pal.muted;
      ctx.font = '800 15px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(labels[idx], bx + barW / 2, chartBottom + 24);
    });
    ctx.textAlign = 'left';
  } else {
    ctx.fillText(tr('PERFIL DO DECK', 'DECK PROFILE'), rightX + 24, midY + 36);
    const infoLines = [
      { k: tr('IDENTIDADE', 'IDENTITY'), v: colorName || tr('Incolor', 'Colorless') },
      { k: tr('FORMATO', 'FORMAT'), v: deckModel.formatLabel || 'Commander' },
      { k: tr('ARQUÉTIPO', 'ARCHETYPE'), v: deckModel.archetypeLabel || tr('Personalizado', 'Custom') }
    ];
    infoLines.forEach((item, idx) => {
      const ry = midY + 76 + idx * 66;
      ctx.fillStyle = pal.muted;
      ctx.font = '800 13px system-ui, -apple-system, sans-serif';
      ctx.fillText(item.k, rightX + 24, ry);
      ctx.fillStyle = pal.ink;
      ctx.font = '900 24px system-ui, -apple-system, sans-serif';
      ctx.fillText(dsTruncate(ctx, item.v, rightW - 48), rightX + 24, ry + 28);
    });
  }
  ctx.restore();

  // 5. Bottom QR Code & Scan-to-Open Panel (y = 914..1254)
  const qrPanelY = 914;
  const qrPanelH = 336;
  ctx.save();
  dsRoundRect(ctx, PAD, qrPanelY, CW, qrPanelH, 24);
  ctx.fillStyle = pal.surface;
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = pal.border;
  ctx.stroke();

  const qrSize = 296;
  const qrX = PAD + 22;
  const qrY = qrPanelY + Math.floor((qrPanelH - qrSize) / 2);

  // Rounded crisp white QR backdrop
  dsRoundRect(ctx, qrX - 6, qrY - 6, qrSize + 12, qrSize + 12, 16);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = pal.border;
  ctx.stroke();

  const targetUrl = String(qrUrl || 'https://usebilio.github.io/').trim();
  const qrMatrix = generateQrMatrix(targetUrl);
  if (qrMatrix) {
    drawQrCodeOnCanvas(ctx, qrMatrix, qrX, qrY, qrSize, { fg: '#000000', bg: '#FFFFFF', quietModules: 4 });
  } else {
    ctx.fillStyle = '#4E3626';
    ctx.font = '800 18px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('usebilio.github.io', qrX + qrSize / 2, qrY + qrSize / 2);
    ctx.textAlign = 'left';
  }

  // Right side of QR panel: Scan CTA + Legality + Deck Metadata
  const textX = qrX + qrSize + 32;
  const textW = PAD + CW - textX - 28;
  let ty = qrPanelY + 40;

  dsDrawPill(ctx, textX, ty, qrLabel || tr('QR CODE · DECKLIST INTERATIVA', 'QR CODE · INTERACTIVE DECKLIST'), {
    bg: pal.purple,
    fg: '#F2F6FB',
    font: '900 15px system-ui, -apple-system, sans-serif',
    padX: 14,
    h: 32
  });
  ty += 70;

  ctx.fillStyle = pal.ink;
  ctx.font = '900 32px system-ui, -apple-system, sans-serif';
  const hasDeckLink = Boolean(deckModel.cardCount > 0 || deckModel.externalUrl);
  const ctaHeadline = hasDeckLink
    ? tr('Aponte a câmera para abrir esta lista', 'Scan to open this decklist')
    : tr('Aponte a câmera para abrir no Bilio', 'Scan to open on Bilio');
  const ctaLines = dsWrapLines(ctx, ctaHeadline, textW, 2);
  ctaLines.forEach(line => {
    ctx.fillText(line, textX, ty);
    ty += 38;
  });

  ty += 4;
  ctx.fillStyle = pal.muted;
  ctx.font = '600 20px system-ui, -apple-system, sans-serif';
  const descText = deckModel.hasListStats
    ? tr('Visualize todas as cartas com artes do Scryfall, analise a curva e importe para o seu Bilio em 1 clique.', 'Browse every card with Scryfall art, check the mana curve, and import to Bilio in 1 click.')
    : tr('Acompanhe vitórias, estatísticas e histórico de mesas deste deck no Bilio.', 'Track wins, stats, and match history for this deck on Bilio.');
  const descLines = dsWrapLines(ctx, descText, textW, 3);
  descLines.forEach(line => {
    ctx.fillText(line, textX, ty);
    ty += 28;
  });

  // Legality + URL footer inside QR card
  const bottomBadgeY = qrPanelY + qrPanelH - 58;
  let bxCursor = textX;
  if (deckModel.isLegal !== null) {
    const legTxt = deckModel.isLegal ? tr('✓ DECK LEGAL', '✓ LEGAL DECK') : tr('! VERIFICAR LEGALIDADE', '! CHECK LEGALITY');
    const lw = dsDrawPill(ctx, bxCursor, bottomBadgeY, legTxt, {
      bg: deckModel.isLegal ? (isDark ? '#2B3A21' : '#C8CF7A') : '#D7653A',
      fg: deckModel.isLegal ? (isDark ? '#DDF0C2' : '#263117') : '#FCF8F0',
      font: '900 14px system-ui, -apple-system, sans-serif',
      padX: 12,
      h: 30
    });
    bxCursor += lw + 12;
  }
  ctx.fillStyle = pal.muted;
  ctx.font = '800 16px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText(dsTruncate(ctx, deckModel.shortUrlDisplay || 'usebilio.github.io', PAD + CW - bxCursor - 24), bxCursor, bottomBadgeY + 21);
  ctx.restore();

  // 6. Footer Signature
  ctx.fillStyle = pal.muted;
  ctx.font = '800 18px system-ui, -apple-system, sans-serif';
  ctx.fillText('bilio · usebilio.github.io', PAD, H - 36);
  ctx.textAlign = 'right';
  ctx.font = '700 17px system-ui, -apple-system, sans-serif';
  ctx.fillText(tr('Artes: Scryfall · Gerado no Bilio', 'Artwork: Scryfall · Made with Bilio'), W - PAD, H - 36);
  ctx.textAlign = 'left';

  return canvas;
}
