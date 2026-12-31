import { tr, fmtRecord } from '../../../services/i18n.service.js';
import { fmtPct } from '../../../lib/utils/formatters.js';

function rcRoundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function rcDrawNbCard(ctx, x, y, w, h, fill = '#FCF8F0', radius = 26, shadow = 10) {
  ctx.save();
  ctx.fillStyle = '#4E3626';
  rcRoundRect(ctx, x + shadow, y + shadow, w, h, radius);
  ctx.fill();

  ctx.fillStyle = fill;
  rcRoundRect(ctx, x, y, w, h, radius);
  ctx.fill();
  ctx.lineWidth = 4.5;
  ctx.strokeStyle = '#4E3626';
  ctx.stroke();
  ctx.restore();
}

function rcTruncate(ctx, text, maxW) {
  const s = String(text || '');
  if (ctx.measureText(s).width <= maxW) return s;
  let cut = s;
  while (cut.length > 1 && ctx.measureText(`${cut}…`).width > maxW) {
    cut = cut.slice(0, -1);
  }
  return `${cut}…`;
}

function rcDrawBilioMark(ctx, x, y, size) {
  ctx.save();
  ctx.translate(x, y);
  const scale = size / 56;
  ctx.scale(scale, scale);
  ctx.lineCap = 'square';
  ctx.lineJoin = 'miter';

  // Bilio Blueprint v2 — Butter Sun square background (rx=0)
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
  ctx.moveTo(26.8, 15.6);
  ctx.lineTo(28.1, 18.8);
  ctx.lineTo(31.3, 20.1);
  ctx.lineTo(28.1, 21.4);
  ctx.lineTo(26.8, 24.6);
  ctx.lineTo(25.5, 21.4);
  ctx.lineTo(22.3, 20.1);
  ctx.lineTo(25.5, 18.8);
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

export async function generateRecapPosterBlob(data) {
  const W = 1080;
  const H = 1920;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  // 1. Warm Laguna Paper Background + subtle Neo-Brutalist dot grid
  ctx.fillStyle = '#F3ECE0';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(78, 54, 38, 0.08)';
  for (let gx = 28; gx < W; gx += 36) {
    for (let gy = 28; gy < H; gy += 36) {
      ctx.beginPath();
      ctx.arc(gx, gy, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // 2. Top 5-color Bilio Bar
  const barColors = ['#F1D27A', '#E2A64B', '#D7653A', '#C8CF7A', '#4E3626'];
  barColors.forEach((c, i) => {
    ctx.fillStyle = c;
    ctx.fillRect((W / 5) * i, 0, W / 5 + 1, 22);
  });
  ctx.fillStyle = '#4E3626';
  ctx.fillRect(0, 22, W, 5);

  const fontStack = "'Segoe UI', system-ui, -apple-system, Roboto, sans-serif";
  const pad = 64;
  const innerW = W - pad * 2;

  // 3. Header Card (Bilio Logo + Title + Player Name)
  rcDrawNbCard(ctx, pad, 62, innerW, 198, '#F1D27A', 30, 12);
  rcDrawBilioMark(ctx, pad + 34, 100, 120);

  ctx.fillStyle = '#4E3626';
  ctx.font = `900 28px ${fontStack}`;
  ctx.fillText(`BILIO RECAP · ${String(data.periodLabel).toUpperCase()}`, pad + 180, 132);

  ctx.font = `900 56px ${fontStack}`;
  ctx.fillText(rcTruncate(ctx, data.playerName, innerW - 216), pad + 180, 194);

  ctx.font = `700 25px ${fontStack}`;
  ctx.fillStyle = '#5C4332';
  ctx.fillText(rcTruncate(ctx, `${data.formatName} · ${data.archetype.title}`, innerW - 216), pad + 180, 236);

  // 4. Row 1: Matches + Win Rate (2 big Neo-Brutalist KPI tiles)
  const gap = 28;
  const halfW = (innerW - gap) / 2;
  const y1 = 292;
  rcDrawNbCard(ctx, pad, y1, halfW, 224, '#FCF8F0', 26, 10);
  rcDrawNbCard(ctx, pad + halfW + gap, y1, halfW, 224, '#C8CF7A', 26, 10);

  ctx.fillStyle = '#745A46';
  ctx.font = `800 23px ${fontStack}`;
  ctx.fillText(tr('PARTIDAS JOGADAS', 'MATCHES PLAYED'), pad + 34, y1 + 48);
  ctx.fillStyle = '#4E3626';
  ctx.font = `900 96px ${fontStack}`;
  ctx.fillText(String(data.total), pad + 34, y1 + 148);
  ctx.font = `800 24px ${fontStack}`;
  ctx.fillStyle = '#5C4332';
  ctx.fillText(`${fmtRecord(data.stats.w, data.stats.l, data.stats.d)} · ${data.uniqueDecks} decks`, pad + 34, y1 + 196);

  const rx = pad + halfW + gap;
  ctx.fillStyle = '#263117';
  ctx.font = `800 23px ${fontStack}`;
  ctx.fillText(tr('TAXA DE VITÓRIA', 'WIN RATE'), rx + 34, y1 + 48);
  ctx.font = `900 90px ${fontStack}`;
  ctx.fillText(fmtPct(data.stats.wr, 1), rx + 34, y1 + 146);
  const dSign = data.stats.delta >= 0 ? '+' : '';
  ctx.font = `800 24px ${fontStack}`;
  ctx.fillText(`${dSign}${(data.stats.delta * 100).toFixed(1)}pp vs. ${fmtPct(data.stats.expWr, 0)} (1/N)`, rx + 34, y1 + 196);

  // 4.5. Formats Played Strip (all formats in one glance)
  const fmts = Array.isArray(data.formatsBreakdown) ? data.formatsBreakdown : [];
  const yFmt = 548;
  rcDrawNbCard(ctx, pad, yFmt, innerW, 138, '#FCF8F0', 24, 10);
  ctx.fillStyle = '#745A46';
  ctx.font = `800 22px ${fontStack}`;
  ctx.fillText(
    tr(`FORMATOS JOGADOS (${fmts.length})`, `FORMATS PLAYED (${fmts.length})`),
    pad + 34,
    yFmt + 44
  );

  const shownFmts = fmts.slice(0, 3);
  if (shownFmts.length > 0) {
    const slotGap = 18;
    const slotW = (innerW - 68 - slotGap * (shownFmts.length - 1)) / shownFmts.length;
    shownFmts.forEach((f, idx) => {
      const fx = pad + 34 + idx * (slotW + slotGap);
      const fy = yFmt + 60;
      ctx.save();
      ctx.fillStyle = idx === 0 ? '#F1D27A' : '#F3ECE0';
      rcRoundRect(ctx, fx, fy, slotW, 58, 14);
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#4E3626';
      ctx.stroke();

      ctx.fillStyle = '#4E3626';
      ctx.font = `900 22px ${fontStack}`;
      const label = `${f.name}: ${f.total}${tr('j', 'g')} · ${fmtPct(f.wr, 0)}`;
      ctx.fillText(rcTruncate(ctx, label, slotW - 24), fx + 12, fy + 37);
      ctx.restore();
    });
    if (fmts.length > 3) {
      ctx.fillStyle = '#4E3626';
      ctx.font = `800 21px ${fontStack}`;
      ctx.textAlign = 'right';
      ctx.fillText(`+${fmts.length - 3} ${tr('outros', 'more')}`, pad + innerW - 34, yFmt + 44);
      ctx.textAlign = 'left';
    }
  }

  // 5. Row 2: DNA de Mana (Colors)
  const y2 = 718;
  rcDrawNbCard(ctx, pad, y2, innerW, 224, '#FCF8F0', 26, 10);
  ctx.fillStyle = '#745A46';
  ctx.font = `800 23px ${fontStack}`;
  ctx.fillText(tr('SEU DNA DE MANA (CORES MAIS JOGADAS)', 'YOUR MANA DNA (MOST PLAYED COLORS)'), pad + 34, y2 + 48);

  const topBars = data.colorInfo.bars.slice(0, 5);
  const colSlotW = (innerW - 68) / Math.max(1, topBars.length);
  topBars.forEach((b, idx) => {
    const cx = pad + 34 + idx * colSlotW + colSlotW / 2;
    const cy = y2 + 116;
    ctx.beginPath();
    ctx.arc(cx, cy, 38, 0, Math.PI * 2);
    ctx.fillStyle = b.bg;
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#4E3626';
    ctx.stroke();

    ctx.fillStyle = b.fg;
    ctx.font = `900 30px ${fontStack}`;
    ctx.textAlign = 'center';
    ctx.fillText(b.code, cx, cy + 10);

    ctx.fillStyle = '#4E3626';
    ctx.font = `900 24px ${fontStack}`;
    ctx.fillText(`${b.pct}%`, cx, cy + 74);
  });
  ctx.textAlign = 'left';

  if (data.colorInfo.topCombo) {
    ctx.fillStyle = '#4E3626';
    ctx.font = `800 23px ${fontStack}`;
    ctx.textAlign = 'right';
    ctx.fillText(rcTruncate(ctx, `${tr('Alma:', 'Soul:')} ${data.colorInfo.topCombo.label}`, 380), pad + innerW - 34, y2 + 48);
    ctx.textAlign = 'left';
  }

  // 6. Row 3: Deck MVP + Mês de Ouro
  const y3 = 974;
  rcDrawNbCard(ctx, pad, y3, halfW, 248, '#E2A64B', 26, 10);
  rcDrawNbCard(ctx, rx, y3, halfW, 248, '#FCF8F0', 26, 10);

  ctx.fillStyle = '#4E3626';
  ctx.font = `800 22px ${fontStack}`;
  const mvpHeader = data.mvpDeck && data.mvpDeck.formatName
    ? `${tr('DECK MVP', 'MVP DECK')} · ${String(data.mvpDeck.formatName).toUpperCase()}`
    : tr('DECK MVP', 'MVP DECK');
  ctx.fillText(rcTruncate(ctx, mvpHeader, halfW - 64), pad + 32, y3 + 48);
  if (data.mvpDeck) {
    ctx.font = `900 38px ${fontStack}`;
    ctx.fillText(rcTruncate(ctx, data.mvpDeck.displayName, halfW - 64), pad + 32, y3 + 114);
    ctx.font = `900 42px ${fontStack}`;
    ctx.fillText(fmtPct(data.mvpDeck.wr, 0), pad + 32, y3 + 174);
    ctx.font = `800 23px ${fontStack}`;
    ctx.fillText(`${data.mvpDeck.games} ${tr('jogos', 'games')} · ${fmtRecord(data.mvpDeck.w, data.mvpDeck.l, data.mvpDeck.d)}`, pad + 32, y3 + 216);
  } else {
    ctx.font = `900 40px ${fontStack}`;
    ctx.fillText('—', pad + 32, y3 + 135);
  }

  ctx.fillStyle = '#745A46';
  ctx.font = `800 22px ${fontStack}`;
  ctx.fillText(tr('MÊS DE OURO', 'GOLDEN MONTH'), rx + 32, y3 + 48);
  if (data.months.mostWinsMonth) {
    const gm = data.months.mostWinsMonth;
    ctx.fillStyle = '#4E3626';
    ctx.font = `900 44px ${fontStack}`;
    ctx.fillText(rcTruncate(ctx, gm.name, halfW - 64), rx + 32, y3 + 116);
    ctx.fillStyle = '#4A5530';
    ctx.font = `900 42px ${fontStack}`;
    ctx.fillText(`${gm.w} ${tr(gm.w === 1 ? 'vitória' : 'vitórias', gm.w === 1 ? 'win' : 'wins')}`, rx + 32, y3 + 174);
    ctx.fillStyle = '#5C4332';
    ctx.font = `800 23px ${fontStack}`;
    ctx.fillText(`${fmtPct(gm.wr, 0)} WR · ${gm.total} ${tr('partidas', 'matches')}`, rx + 32, y3 + 216);
  } else {
    ctx.fillStyle = '#4E3626';
    ctx.font = `900 40px ${fontStack}`;
    ctx.fillText('—', rx + 32, y3 + 135);
  }

  // 7. Row 4: Carrasco (Nemesis) & Freguês (Favorite Matchup)
  const y4 = 1254;
  rcDrawNbCard(ctx, pad, y4, halfW, 232, '#D7653A', 26, 10);
  rcDrawNbCard(ctx, rx, y4, halfW, 232, '#FCF8F0', 26, 10);

  ctx.fillStyle = '#FCF8F0';
  ctx.font = `800 22px ${fontStack}`;
  ctx.fillText(tr('QUEM MAIS TE DEU TACA', 'YOUR BIGGEST NEMESIS'), pad + 32, y4 + 48);
  if (data.rivals.nemesis) {
    const n = data.rivals.nemesis;
    ctx.font = `900 42px ${fontStack}`;
    ctx.fillText(rcTruncate(ctx, n.player, halfW - 64), pad + 32, y4 + 116);
    ctx.font = `900 32px ${fontStack}`;
    ctx.fillText(`${n.l} ${tr(n.l === 1 ? 'derrota' : 'derrotas', n.l === 1 ? 'loss' : 'losses')}`, pad + 32, y4 + 168);
    ctx.font = `700 23px ${fontStack}`;
    ctx.fillText(`${fmtPct(n.wr, 0)} WR ${tr('em', 'in')} ${n.games} ${tr('mesas', 'games')}`, pad + 32, y4 + 206);
  } else {
    ctx.font = `900 34px ${fontStack}`;
    ctx.fillText(tr('Invicto contra todos!', 'Unbeaten!'), pad + 32, y4 + 130);
  }

  ctx.fillStyle = '#745A46';
  ctx.font = `800 22px ${fontStack}`;
  ctx.fillText(tr('SEU MAIOR FREGUÊS', 'FAVORITE MATCHUP'), rx + 32, y4 + 48);
  if (data.rivals.favoriteTarget) {
    const f = data.rivals.favoriteTarget;
    ctx.fillStyle = '#4E3626';
    ctx.font = `900 42px ${fontStack}`;
    ctx.fillText(rcTruncate(ctx, f.player, halfW - 64), rx + 32, y4 + 116);
    ctx.fillStyle = '#4A5530';
    ctx.font = `900 32px ${fontStack}`;
    ctx.fillText(`${fmtPct(f.wr, 0)} WR`, rx + 32, y4 + 168);
    ctx.fillStyle = '#5C4332';
    ctx.font = `700 23px ${fontStack}`;
    ctx.fillText(`${f.w}V–${f.l}D ${tr('em', 'in')} ${f.games} ${tr('mesas', 'games')}`, rx + 32, y4 + 206);
  } else {
    ctx.fillStyle = '#4E3626';
    ctx.font = `900 34px ${fontStack}`;
    ctx.fillText('—', rx + 32, y4 + 130);
  }

  // 8. Row 5: Archetype Highlight Banner
  const y5 = 1518;
  rcDrawNbCard(ctx, pad, y5, innerW, 192, '#4E3626', 28, 10);
  ctx.fillStyle = '#F1D27A';
  ctx.font = `800 22px ${fontStack}`;
  ctx.fillText(tr('SEU ARQUÉTIPO NO BILIO', 'YOUR BILIO ARCHETYPE'), pad + 38, y5 + 52);
  ctx.fillStyle = '#FCF8F0';
  ctx.font = `900 48px ${fontStack}`;
  ctx.fillText(rcTruncate(ctx, data.archetype.title, innerW - 76), pad + 38, y5 + 112);
  ctx.fillStyle = '#E2D4BC';
  ctx.font = `700 23px ${fontStack}`;
  ctx.fillText(rcTruncate(ctx, `${tr('Melhor sequência:', 'Best streak:')} ${data.stats.bestWin}V · ${tr('Pior:', 'Worst:')} ${data.stats.worstLoss}D`, innerW - 76), pad + 38, y5 + 160);

  // 9. Footer Brand Stamp
  ctx.fillStyle = '#4E3626';
  ctx.font = `900 32px ${fontStack}`;
  ctx.textAlign = 'center';
  ctx.fillText(`Bilio · ${tr('Seu legado em números.', 'The numbers of your legacy.')}`, W / 2, 1810);
  ctx.fillStyle = '#745A46';
  ctx.font = `700 22px ${fontStack}`;
  const hostUrl = (typeof window !== 'undefined' && /^https?:$/i.test(window.location.protocol) && !/^(localhost|127\.0\.0\.1)$/i.test(window.location.hostname))
    ? `${window.location.host}${window.location.pathname.replace(/\/index\.html$/i, '').replace(/\/+$/, '')}`
    : 'usebilio.github.io';
  ctx.fillText(hostUrl, W / 2, 1856);
  ctx.textAlign = 'left';

  return new Promise(resolve => {
    canvas.toBlob(blob => resolve(blob), 'image/png', 1.0);
  });
}

export async function shareOrDownloadRecapPoster(data) {
  const blob = await generateRecapPosterBlob(data);
  if (!blob) return { ok: false, mode: 'error' };
  const fileName = `bilio-recap-${String(data.scope || 'geral').toLowerCase()}.png`;
  const file = new File([blob], fileName, { type: 'image/png' });

  if (typeof navigator !== 'undefined' && navigator.canShare && navigator.share) {
    try {
      if (navigator.canShare({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: `Bilio Recap ${data.periodLabel}`,
          text: tr(
            `Meu Bilio Recap (${data.periodLabel}): ${data.total} partidas e ${fmtPct(data.stats.wr, 0)} de Win Rate!`,
            `My Bilio Recap (${data.periodLabel}): ${data.total} matches and ${fmtPct(data.stats.wr, 0)} Win Rate!`
          )
        });
        return { ok: true, mode: 'share' };
      }
    } catch (err) {
      if (err && err.name === 'AbortError') return { ok: false, mode: 'cancelled' };
    }
  }

  // Fallback: direct PNG download
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  return { ok: true, mode: 'download' };
}
