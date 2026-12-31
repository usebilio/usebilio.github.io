import { tr, fmtRecord } from '../../../services/i18n.service.js';
import { esc, fmtPct, fmtTurns } from '../../../lib/utils/formatters.js';
import { renderManaIdentityHtml } from '../../ui/mana-identity.view.js';
import { RC_SLIDE_COUNT, rcUiState, buildRecapData } from './recap.service.js';

function rcIconSvg(name, size = 16) {
  const paths = {
    spark: '<path d="M12 3.2l2.1 6.7 6.7 2.1-6.7 2.1L12 20.8l-2.1-6.7-6.7-2.1 6.7-2.1z"/>',
    crown: '<path d="M3.5 17.5L5.2 7.5L9.6 11.8L12 6.2L14.4 11.8L18.8 7.5L20.5 17.5H3.5z"/><line x1="4.5" y1="20" x2="19.5" y2="20"/>',
    flame: '<path d="M12 3c2.5 3 5 5.6 5 9.2a5 5 0 1 1-10 0c0-2.1 1-3.9 2.3-5.4.2 1.3 1 2.2 2 2.4-.5-2.1 0-4.3.7-6.2z"/>',
    trophy: '<path d="M7 4.5h10v4.8a5 5 0 0 1-10 0V4.5z"/><path d="M7 6.5H4.2a2.2 2.2 0 0 0 0 4.4H7"/><path d="M17 6.5h2.8a2.2 2.2 0 0 1 0 4.4H17"/><line x1="12" y1="14.3" x2="12" y2="18.5"/><line x1="8.2" y1="19.5" x2="15.8" y2="19.5"/>',
    skull: '<path d="M12 3.5c-4.4 0-7.5 3-7.5 7 0 2.4 1.1 4.4 2.8 5.6V19a1.5 1.5 0 0 0 1.5 1.5h6.4a1.5 1.5 0 0 0 1.5-1.5v-2.9c1.7-1.2 2.8-3.2 2.8-5.6 0-4-3.1-7-7.5-7z"/><circle cx="9.3" cy="11.2" r="1.35" fill="currentColor" stroke="none"/><circle cx="14.7" cy="11.2" r="1.35" fill="currentColor" stroke="none"/><path d="M10.5 17.5v3M13.5 17.5v3"/>',
    shield: '<path d="M12 3.2L5 6.2v5.4c0 4.6 3 8.4 7 9.6 4-1.2 7-5 7-9.6V6.2L12 3.2z"/><polyline points="9.2 12.2 11.2 14.2 15.2 9.8"/>',
    calendar: '<rect x="3.5" y="5" width="17" height="15.5" rx="2.2"/><line x1="8" y1="3" x2="8" y2="7"/><line x1="16" y1="3" x2="16" y2="7"/><line x1="3.5" y1="10" x2="20.5" y2="10"/>',
    bolt: '<polygon points="13 2 4.5 13.5 11.5 13.5 11 22 19.5 10.5 12.5 10.5 13 2"/>',
    hourglass: '<line x1="6" y1="3.5" x2="18" y2="3.5"/><line x1="6" y1="20.5" x2="18" y2="20.5"/><path d="M7.2 3.5v3.2c0 2.2 4.8 4 4.8 5.3s-4.8 3.1-4.8 5.3v3.2"/><path d="M16.8 3.5v3.2c0 2.2-4.8 4-4.8 5.3s4.8 3.1 4.8 5.3v3.2"/>',
    heart: '<path d="M12 19.6l-6.8-6.4a4.4 4.4 0 0 1 6.2-6.2l.6.6.6-.6a4.4 4.4 0 0 1 6.2 6.2L12 19.6z"/>',
    share: '<path d="M4 12v7a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7"/><polyline points="16 6 12 2 8 6"/><line x1="12" y1="2" x2="12" y2="15"/>',
    reset: '<polyline points="4 4 4 10 10 10"/><path d="M20 12a8 8 0 1 1-2.3-5.7L14 10"/>',
    arrowLeft: '<line x1="19" y1="12" x2="5" y2="12"/><polyline points="11 6 5 12 11 18"/>',
    arrowRight: '<line x1="5" y1="12" x2="19" y2="12"/><polyline points="13 6 19 12 13 18"/>',
    layers: '<polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/>',
    close: '<line x1="6" y1="6" x2="18" y2="18"/><line x1="18" y1="6" x2="6" y2="18"/>'
  };
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="display:inline-block;vertical-align:middle;flex-shrink:0;">${paths[name] || paths.spark}</svg>`;
}

function rcSlideCover(d) {
  const deltaSign = d.stats.delta >= 0 ? '+' : '';
  const deltaPp = (d.stats.delta * 100).toFixed(1);
  const fmts = Array.isArray(d.formatsBreakdown) ? d.formatsBreakdown : [];
  return `
    <div class="rc-slide flex-1 flex flex-col justify-between gap-4 p-5 rounded-2xl border-2 border-[#4E3626] bg-[#F1D27A] text-[#4E3626] shadow-[4px_4px_0_#4E3626]">
      <div class="space-y-2">
        <span class="px-2.5 py-1 rounded-md text-xs font-black bg-[#4E3626] text-[#F1D27A] inline-flex items-center gap-1.5">
          ${rcIconSvg('spark', 13)}
          <span>BILIO RECAP · ${esc(d.periodLabel.toUpperCase())}</span>
        </span>
        <h2 class="text-3xl sm:text-4xl font-black tracking-tight leading-none pt-1">
          ${esc(d.scope === 'all' ? tr('Seu legado no Magic.', 'Your Magic legacy.') : tr(`Seu ${d.periodLabel} no Magic.`, `Your ${d.periodLabel} in Magic.`))}
        </h2>
        <p class="text-xs font-bold opacity-85">${esc(d.playerName)} · ${esc(d.formatName)}</p>
      </div>

      <div class="grid grid-cols-2 gap-2.5">
        <div class="p-3.5 rounded-xl bg-[#FCF8F0] border-2 border-[#4E3626] shadow-[3px_3px_0_#4E3626]">
          <div class="text-[11px] font-black uppercase tracking-wider text-muted">${esc(tr('Partidas', 'Matches'))}</div>
          <div class="text-4xl font-black tabular-nums leading-tight mt-0.5">${d.total}</div>
          <div class="text-xs font-extrabold text-muted mt-1">${esc(fmtRecord(d.stats.w, d.stats.l, d.stats.d))}</div>
        </div>
        <div class="p-3.5 rounded-xl bg-[#C8CF7A] border-2 border-[#4E3626] shadow-[3px_3px_0_#4E3626] text-[#263117]">
          <div class="text-[11px] font-black uppercase tracking-wider opacity-80">${esc(tr('Taxa de Vitória', 'Win Rate'))}</div>
          <div class="text-4xl font-black tabular-nums leading-tight mt-0.5">${fmtPct(d.stats.wr, 0)}</div>
          <div class="text-xs font-extrabold mt-1">${deltaSign}${deltaPp}pp vs. ${fmtPct(d.stats.expWr, 0)}</div>
        </div>
      </div>

      ${fmts.length > 0 ? `
        <div class="flex items-center gap-1.5 flex-wrap">
          ${fmts.slice(0, 5).map(f => `
            <span class="px-2 py-0.5 rounded-md text-[11px] font-black bg-[#FCF8F0] border border-[#4E3626] tabular-nums">
              ${esc(f.name)} · ${f.total}${tr('j', 'g')}
            </span>
          `).join('')}
          ${fmts.length > 5 ? `<span class="px-2 py-0.5 rounded-md text-[11px] font-black bg-[#4E3626] text-[#F1D27A]">+${fmts.length - 5}</span>` : ''}
        </div>
      ` : ''}

      <div class="p-3 rounded-xl bg-[#FCF8F0]/90 border-2 border-[#4E3626] flex items-center justify-between gap-2 text-xs font-black">
        <span>${d.formatsCount} ${esc(tr(d.formatsCount === 1 ? 'formato' : 'formatos', d.formatsCount === 1 ? 'format' : 'formats'))}</span>
        <span>·</span>
        <span>${d.uniqueDecks} ${esc(tr(d.uniqueDecks === 1 ? 'deck' : 'decks', d.uniqueDecks === 1 ? 'deck' : 'decks'))}</span>
        <span>·</span>
        <span>${d.rivals.totalRivals} ${esc(tr(d.rivals.totalRivals === 1 ? 'oponente' : 'oponentes', d.rivals.totalRivals === 1 ? 'opponent' : 'opponents'))}</span>
      </div>
    </div>
  `;
}

function rcSlideFormats(d) {
  const fmts = Array.isArray(d.formatsBreakdown) ? d.formatsBreakdown : [];
  const maxGames = Math.max(1, ...fmts.map(f => f.total));
  return `
    <div class="rc-slide flex-1 flex flex-col justify-between gap-3 p-5 rounded-2xl border-2 border-[#4E3626] bg-[#FCF8F0] text-[#4E3626] shadow-[4px_4px_0_#4E3626]">
      <div class="space-y-1">
        <span class="px-2.5 py-1 rounded-md text-xs font-black bg-[#4E3626] text-[#F1D27A] inline-flex items-center gap-1.5">
          ${rcIconSvg('layers', 13)}
          <span>${esc(tr('SEUS FORMATOS', 'YOUR FORMATS'))}</span>
        </span>
        <h2 class="text-2xl sm:text-3xl font-black tracking-tight leading-tight">
          ${esc(fmts.length > 1
            ? tr(`Você jogou ${fmts.length} formatos!`, `You played ${fmts.length} formats!`)
            : tr('Seu formato em destaque', 'Your featured format'))}
        </h2>
        <p class="text-xs font-bold text-muted">
          ${esc(tr(
            'Resumo completo de todos os formatos jogados neste período — tudo em um só lugar.',
            'Full breakdown of every format played in this period — all in one place.'
          ))}
        </p>
      </div>

      <div class="space-y-2.5 max-h-[275px] overflow-y-auto pr-0.5">
        ${fmts.map((f, idx) => {
          const wPct = Math.max(8, Math.round((f.total / maxGames) * 100));
          const deltaSign = f.delta >= 0 ? '+' : '';
          const deltaPp = (f.delta * 100).toFixed(0);
          const barBg = idx === 0 ? '#D7653A' : (idx === 1 ? '#E2A64B' : '#C8CF7A');
          return `
            <div class="p-3 rounded-xl bg-[#F3ECE0] border-2 border-[#4E3626] space-y-1.5">
              <div class="flex items-center justify-between gap-2">
                <div class="min-w-0 flex items-center gap-1.5">
                  <span class="px-1.5 py-0.5 rounded text-[10px] font-black bg-[#4E3626] text-[#F1D27A] shrink-0">#${idx + 1}</span>
                  <span class="text-sm font-black truncate">${esc(f.name)}</span>
                </div>
                <span class="px-2 py-0.5 rounded bg-[#C8CF7A] text-[#263117] border border-[#4E3626] text-xs font-black tabular-nums shrink-0">${fmtPct(f.wr, 0)} WR</span>
              </div>

              <div class="h-2.5 rounded-full bg-[#FCF8F0] border border-[#4E3626] overflow-hidden">
                <div class="h-full rounded-full" style="width:${wPct}%;background:${barBg};"></div>
              </div>

              <div class="flex items-center justify-between gap-2 text-[11px] font-extrabold text-muted flex-wrap">
                <span class="tabular-nums text-[#4E3626]">${f.total} ${esc(tr(f.total === 1 ? 'partida' : 'partidas', f.total === 1 ? 'match' : 'matches'))} (${f.pctOfTotal}%) · ${esc(fmtRecord(f.w, f.l, f.d))}</span>
                <span class="tabular-nums">${deltaSign}${deltaPp}pp vs. ${fmtPct(f.expWr, 0)}</span>
              </div>

              <div class="flex items-center justify-between gap-2 text-[11px] font-bold pt-0.5 border-t border-[#4E3626]/15">
                <span class="truncate">${f.topDeck ? `${esc(tr('Deck #1:', 'Top Deck:'))} <strong>${esc(f.topDeck.displayName)}</strong> (${f.topDeck.games}${tr('j', 'g')} · ${fmtPct(f.topDeck.wr, 0)})` : '—'}</span>
                <span class="shrink-0 text-muted tabular-nums">${f.uniqueDecks} ${esc(tr(f.uniqueDecks === 1 ? 'deck' : 'decks', f.uniqueDecks === 1 ? 'deck' : 'decks'))}</span>
              </div>
            </div>
          `;
        }).join('')}
      </div>

      ${fmts.length === 1 ? `
        <div class="p-2.5 rounded-xl bg-[#F1D27A]/60 border border-[#4E3626] text-[11px] font-bold text-[#4E3626]">
          ${esc(tr(
            'Dica: partidas registradas em Modern, Pauper, Draft ou outros formatos entram automaticamente aqui!',
            'Tip: matches logged in Modern, Pauper, Draft, or other formats appear here automatically!'
          ))}
        </div>
      ` : '<div class="h-0.5"></div>'}
    </div>
  `;
}

function rcSlideColors(d) {
  const ci = d.colorInfo;
  const maxGames = Math.max(1, ...ci.bars.map(b => b.games));
  return `
    <div class="rc-slide flex-1 flex flex-col justify-between gap-4 p-5 rounded-2xl border-2 border-[#4E3626] bg-[#FCF8F0] text-[#4E3626] shadow-[4px_4px_0_#4E3626]">
      <div class="space-y-1.5">
        <span class="px-2.5 py-1 rounded-md text-xs font-black bg-[#E2A64B] text-[#4E3626] border border-[#4E3626] inline-flex items-center gap-1.5">
          ${rcIconSvg('spark', 12)}
          <span>${esc(tr('DNA DE MANA', 'MANA DNA'))}</span>
        </span>
        <h2 class="text-2xl sm:text-3xl font-black tracking-tight leading-tight">
          ${esc(tr('Quais cores você jogou mais?', 'Which colors did you play most?'))}
        </h2>
        ${ci.topColor ? `
          <p class="text-xs font-bold text-muted">
            ${esc(tr(
              `${ci.topColor.label} apareceu em ${ci.topColor.pct}% das suas partidas${ci.topCombo ? ` · Combinação #1: ${ci.topCombo.label}` : ''}.`,
              `${ci.topColor.label} appeared in ${ci.topColor.pct}% of your games${ci.topCombo ? ` · #1 Identity: ${ci.topCombo.label}` : ''}.`
            ))}
          </p>
        ` : ''}
      </div>

      <div class="space-y-2">
        ${ci.bars.map(b => {
          const wPct = Math.max(6, Math.round((b.games / maxGames) * 100));
          return `
            <div class="space-y-1">
              <div class="flex items-center justify-between gap-2 text-xs font-black">
                <span class="inline-flex items-center gap-1.5">
                  <span class="w-5 h-5 rounded-full border border-[#4E3626] inline-flex items-center justify-center shrink-0" style="background:${b.bg};color:${b.fg};">${b.svg.replace(/width="13" height="13"/g, 'width="11" height="11"')}</span>
                  <span>${esc(b.label)}</span>
                </span>
                <span class="tabular-nums">${b.pct}% <span class="text-muted font-bold">(${b.games}${tr('j', 'g')} · ${fmtPct(b.wr, 0)} WR)</span></span>
              </div>
              <div class="h-3 rounded-full bg-[#F3ECE0] border-[1.5px] border-[#4E3626] overflow-hidden">
                <div class="h-full rounded-full" style="width:${b.games ? wPct : 0}%;background:${b.bg};border-right:${b.games ? '1.5px solid #4E3626' : 'none'};"></div>
              </div>
            </div>
          `;
        }).join('')}
      </div>

      ${ci.topCombo ? `
        <div class="p-3 rounded-xl bg-[#F3ECE0] border-2 border-[#4E3626] flex items-center justify-between gap-2">
          <div>
            <div class="text-[10px] font-black uppercase tracking-wider text-muted">${esc(tr('Sua Identidade Favorita', 'Signature Color Identity'))}</div>
            <div class="text-sm font-black">${esc(ci.topCombo.label)} · ${ci.topCombo.games} ${esc(tr('jogos', 'games'))}</div>
          </div>
          ${renderManaIdentityHtml(ci.topCombo.colors, { showColorless: true })}
        </div>
      ` : ''}
    </div>
  `;
}

function rcSlideGoldenMonth(d) {
  const gm = d.months.mostWinsMonth;
  const bestWr = d.months.bestWrMonth;
  const maxW = Math.max(1, ...d.months.buckets.map(b => b.w));
  return `
    <div class="rc-slide flex-1 flex flex-col justify-between gap-4 p-5 rounded-2xl border-2 border-[#4E3626] bg-[#C8CF7A] text-[#263117] shadow-[4px_4px_0_#4E3626]">
      <div class="space-y-1.5">
        <span class="px-2.5 py-1 rounded-md text-xs font-black bg-[#4E3626] text-[#F1D27A] inline-flex items-center gap-1.5">
          ${rcIconSvg('calendar', 13)}
          <span>${esc(tr('MÊS DE OURO', 'GOLDEN MONTH'))}</span>
        </span>
        <h2 class="text-2xl sm:text-3xl font-black tracking-tight leading-tight">
          ${esc(tr('Quando você mais brilhou na mesa?', 'When did you shine brightest?'))}
        </h2>
      </div>

      ${gm ? `
        <div class="p-4 rounded-xl bg-[#FCF8F0] border-2 border-[#4E3626] shadow-[3px_3px_0_#4E3626] text-[#4E3626] space-y-1">
          <div class="text-xs font-black uppercase tracking-wider text-muted">${esc(tr('Mês com mais vitórias', 'Month with most wins'))}</div>
          <div class="text-3xl sm:text-4xl font-black leading-none">${esc(gm.name)}</div>
          <div class="flex items-center gap-2 pt-1.5 flex-wrap text-xs font-black">
            <span class="px-2 py-0.5 rounded bg-[#C8CF7A] border border-[#4E3626]">${gm.w} ${esc(tr(gm.w === 1 ? 'vitória' : 'vitórias', gm.w === 1 ? 'win' : 'wins'))}</span>
            <span class="px-2 py-0.5 rounded bg-[#F1D27A] border border-[#4E3626]">${fmtPct(gm.wr, 0)} WR</span>
            <span class="text-muted">${gm.total} ${esc(tr('partidas', 'matches'))}</span>
          </div>
        </div>
      ` : ''}

      <!-- 12-Month Wins Mini Bar Chart -->
      <div class="p-3 rounded-xl bg-[#FCF8F0]/90 border-2 border-[#4E3626] text-[#4E3626] space-y-2">
        <div class="text-[10px] font-black uppercase tracking-wider text-muted">${esc(tr('Vitórias por mês', 'Wins by month'))}</div>
        <div class="grid grid-cols-12 gap-1 items-end h-24 pt-2">
          ${d.months.buckets.map(b => {
            const hPct = b.w > 0 ? Math.max(16, Math.round((b.w / maxW) * 100)) : 4;
            const isBest = gm && gm.idx === b.idx;
            return `
              <div class="flex flex-col items-center justify-end h-full gap-1">
                <div class="w-full rounded-t border border-[#4E3626]" style="height:${hPct}%;background:${isBest ? '#D7653A' : (b.w > 0 ? '#F1D27A' : '#E5DCCB')};"></div>
                <span class="text-[9px] font-black ${isBest ? 'text-[#D7653A]' : 'text-muted'}">${esc(b.short.slice(0, 1))}</span>
              </div>
            `;
          }).join('')}
        </div>
      </div>

      ${bestWr && gm && bestWr.idx !== gm.idx ? `
        <div class="p-2.5 rounded-xl bg-[#FCF8F0]/85 border border-[#4E3626] text-[#4E3626] text-xs font-bold flex items-center justify-between gap-2">
          <span>${esc(tr('Maior aproveitamento:', 'Highest Win Rate:'))} <strong>${esc(bestWr.name)}</strong></span>
          <span class="font-black">${fmtPct(bestWr.wr, 0)} (${bestWr.w}–${bestWr.l})</span>
        </div>
      ` : '<div class="h-1"></div>'}
    </div>
  `;
}

function rcSlideMvpDeck(d) {
  const mvp = d.mvpDeck;
  const deadliest = d.deadliestDeck;
  const art = (mvp && rcUiState.mvpArtDeck === mvp.deck && rcUiState.mvpArtUrl) ? rcUiState.mvpArtUrl : '';
  return `
    <div class="rc-slide flex-1 flex flex-col justify-between gap-4 p-5 rounded-2xl border-2 border-[#4E3626] bg-[#E2A64B] text-[#4E3626] shadow-[4px_4px_0_#4E3626] relative overflow-hidden">
      ${art ? `
        <div class="absolute inset-0 bg-cover bg-center opacity-25 pointer-events-none" style="background-image:url('${esc(art)}');"></div>
      ` : ''}
      <div class="relative z-10 space-y-1.5">
        <span class="px-2.5 py-1 rounded-md text-xs font-black bg-[#4E3626] text-[#F1D27A] inline-flex items-center gap-1.5">
          ${rcIconSvg('crown', 13)}
          <span>${esc(tr('SEU DECK MVP', 'YOUR MVP DECK'))}</span>
        </span>
        <h2 class="text-2xl sm:text-3xl font-black tracking-tight leading-tight">
          ${esc(tr('Seu companheiro de mesa inseparável', 'Your ride-or-die commander'))}
        </h2>
      </div>

      ${mvp ? `
        <div class="relative z-10 rounded-2xl overflow-hidden border-2 border-[#4E3626] bg-[#FCF8F0] shadow-[4px_4px_0_#4E3626]">
          ${art ? `
            <div class="h-32 w-full bg-cover bg-center border-b-2 border-[#4E3626]" style="background-image:url('${esc(art)}');background-position:center 22%;"></div>
          ` : ''}
          <div class="p-4 space-y-2">
            <div class="flex items-center justify-between gap-2">
              <div class="text-[11px] font-black uppercase tracking-wider text-muted">${esc(tr('Deck Mais Jogado', 'Most Played Deck'))}</div>
              ${mvp.formatName ? `<span class="px-2 py-0.5 rounded text-[10px] font-black bg-[#4E3626] text-[#F1D27A]">${esc(mvp.formatName)}</span>` : ''}
            </div>
            <div class="text-xl sm:text-2xl font-black leading-tight">${esc(mvp.displayName)}</div>
            <div class="flex items-center gap-2 flex-wrap text-xs font-black">
              <span class="px-2 py-0.5 rounded bg-[#F1D27A] border border-[#4E3626] tabular-nums">${mvp.games} ${esc(tr('jogos', 'games'))}</span>
              <span class="px-2 py-0.5 rounded bg-[#C8CF7A] border border-[#4E3626] tabular-nums">${fmtPct(mvp.wr, 0)} WR</span>
              <span class="text-muted tabular-nums">${esc(fmtRecord(mvp.w, mvp.l, mvp.d))}</span>
            </div>
          </div>
        </div>
      ` : ''}

      ${deadliest && mvp && (deadliest.deck !== mvp.deck || deadliest.formatKey !== mvp.formatKey) ? `
        <div class="relative z-10 p-3 rounded-xl bg-[#FCF8F0]/95 border-2 border-[#4E3626] flex items-center justify-between gap-2">
          <div class="min-w-0">
            <div class="text-[10px] font-black uppercase tracking-wider text-muted">${esc(tr('Deck Mais Letal (Maior WR)', 'Deadliest Deck (Top WR)'))}${deadliest.formatName ? ` · ${esc(deadliest.formatName)}` : ''}</div>
            <div class="text-sm font-black truncate">${esc(deadliest.displayName)}</div>
          </div>
          <span class="px-2.5 py-1 rounded-lg bg-[#D7653A] text-[#FCF8F0] border border-[#4E3626] text-xs font-black shrink-0 tabular-nums">${fmtPct(deadliest.wr, 0)}</span>
        </div>
      ` : '<div class="relative z-10 h-1"></div>'}
    </div>
  `;
}

function rcSlideRivals(d) {
  const nem = d.rivals.nemesis;
  const fav = d.rivals.favoriteTarget;
  const cmd = d.rivals.fearedCmd;
  return `
    <div class="rc-slide flex-1 flex flex-col justify-between gap-3.5 p-5 rounded-2xl border-2 border-[#4E3626] bg-[#D7653A] text-[#FCF8F0] shadow-[4px_4px_0_#4E3626]">
      <div class="space-y-1">
        <span class="px-2.5 py-1 rounded-md text-xs font-black bg-[#FCF8F0] text-[#4E3626] border border-[#4E3626] inline-flex items-center gap-1.5">
          ${rcIconSvg('skull', 13)}
          <span>${esc(tr('CARRASCO & FREGUÊS', 'NEMESIS & FAVORITE MATCHUP'))}</span>
        </span>
        <h2 class="text-2xl sm:text-3xl font-black tracking-tight leading-tight">
          ${esc(tr('Contra quem você mais tomou taca?', 'Who gave you the hardest time?'))}
        </h2>
      </div>

      <div class="p-4 rounded-xl bg-[#FCF8F0] text-[#4E3626] border-2 border-[#4E3626] shadow-[3px_3px_0_#241610] space-y-1.5">
        <div class="text-[11px] font-black uppercase tracking-wider text-[#D7653A] inline-flex items-center gap-1">
          ${rcIconSvg('skull', 12)}
          <span>${esc(tr('Seu Maior Carrasco', 'Your Biggest Nemesis'))}</span>
        </div>
        ${nem ? `
          <div class="text-2xl sm:text-3xl font-black leading-none">${esc(nem.player)}</div>
          <div class="flex items-center gap-2 flex-wrap pt-1 text-xs font-black">
            <span class="px-2 py-0.5 rounded bg-[#D7653A] text-[#FCF8F0] border border-[#4E3626] tabular-nums">${nem.l} ${esc(tr(nem.l === 1 ? 'derrota' : 'derrotas', nem.l === 1 ? 'loss' : 'losses'))}</span>
            <span class="px-2 py-0.5 rounded bg-[#F3ECE0] border border-[#4E3626] tabular-nums">${fmtPct(nem.wr, 0)} WR ${esc(tr('em', 'in'))} ${nem.games} ${esc(tr('mesas', 'games'))}</span>
          </div>
        ` : `
          <div class="text-lg font-black">${esc(tr('Ninguém te derrubou ainda!', 'Nobody has beaten you yet!'))}</div>
        `}
      </div>

      <div class="p-3.5 rounded-xl bg-[#C8CF7A] text-[#263117] border-2 border-[#4E3626] shadow-[3px_3px_0_#241610] flex items-center justify-between gap-2">
        <div class="min-w-0">
          <div class="text-[10px] font-black uppercase tracking-wider opacity-80 inline-flex items-center gap-1">
            ${rcIconSvg('shield', 11)}
            <span>${esc(tr('Seu Maior Freguês', 'Best Matchup'))}</span>
          </div>
          <div class="text-lg font-black truncate">${fav ? esc(fav.player) : '—'}</div>
        </div>
        ${fav ? `
          <div class="text-right shrink-0">
            <div class="text-lg font-black tabular-nums leading-none">${fmtPct(fav.wr, 0)}</div>
            <div class="text-[11px] font-extrabold tabular-nums">${fav.w}V–${fav.l}D</div>
          </div>
        ` : ''}
      </div>

      ${cmd ? `
        <div class="px-3 py-2 rounded-xl bg-[#241610]/35 border border-[#FCF8F0]/40 text-xs font-bold flex items-center justify-between gap-2">
          <span class="truncate">${esc(tr('Comandante mais temido:', 'Most feared commander:'))} <strong>${esc(cmd.cmd)}</strong></span>
          <span class="shrink-0 font-black tabular-nums">${fmtPct(cmd.wr, 0)} WR</span>
        </div>
      ` : '<div class="h-1"></div>'}
    </div>
  `;
}

function rcSlideArchetype(d) {
  return `
    <div class="rc-slide flex-1 flex flex-col justify-between gap-4 p-5 rounded-2xl border-2 border-[#4E3626] bg-[#4E3626] text-[#FCF8F0] shadow-[4px_4px_0_#241610]">
      <div class="space-y-2">
        <span class="px-2.5 py-1 rounded-md text-xs font-black bg-[#F1D27A] text-[#4E3626] inline-flex items-center gap-1.5">
          ${rcIconSvg(d.archetype.icon, 13)}
          <span>${esc(tr('SEU ARQUÉTIPO', 'YOUR ARCHETYPE'))}</span>
        </span>
        <div class="pt-2">
          <div class="w-14 h-14 rounded-2xl bg-[#F1D27A] text-[#4E3626] border-2 border-[#FCF8F0] flex items-center justify-center mb-3">
            ${rcIconSvg(d.archetype.icon, 28)}
          </div>
          <h2 class="text-3xl sm:text-4xl font-black tracking-tight leading-none text-[#F1D27A]">
            ${esc(d.archetype.title)}
          </h2>
        </div>
        <p class="text-xs sm:text-sm font-semibold text-[#F3ECE0] leading-relaxed pt-1">
          ${esc(d.archetype.desc)}
        </p>
      </div>

      <div class="grid grid-cols-3 gap-2 text-center">
        <div class="p-2.5 rounded-xl bg-[#FCF8F0]/10 border border-[#FCF8F0]/25">
          <div class="text-[10px] font-black uppercase text-[#F1D27A]">${esc(tr('Melhor Streak', 'Best Streak'))}</div>
          <div class="text-xl font-black tabular-nums mt-0.5">${d.stats.bestWin}V</div>
        </div>
        <div class="p-2.5 rounded-xl bg-[#FCF8F0]/10 border border-[#FCF8F0]/25">
          <div class="text-[10px] font-black uppercase text-[#E89578]">${esc(tr('Pior Streak', 'Worst Streak'))}</div>
          <div class="text-xl font-black tabular-nums mt-0.5">${d.stats.worstLoss}D</div>
        </div>
        <div class="p-2.5 rounded-xl bg-[#FCF8F0]/10 border border-[#FCF8F0]/25">
          <div class="text-[10px] font-black uppercase text-[#C8CF7A]">${esc(tr('Turnos Méd.', 'Avg Turns'))}</div>
          <div class="text-xl font-black tabular-nums mt-0.5">${d.turnStats.count ? fmtTurns(d.turnStats.avg) : '—'}</div>
        </div>
      </div>
    </div>
  `;
}

function rcSlideSummaryPoster(d) {
  return `
    <div class="rc-slide flex-1 flex flex-col justify-between gap-3 p-4 rounded-2xl border-2 border-[#4E3626] bg-[#F3ECE0] text-[#4E3626] shadow-[4px_4px_0_#4E3626]">
      <div class="p-3 rounded-xl bg-[#F1D27A] border-2 border-[#4E3626] flex items-center justify-between gap-2">
        <div class="min-w-0">
          <div class="text-[10px] font-black uppercase tracking-wider opacity-80">BILIO RECAP · ${esc(d.periodLabel.toUpperCase())}</div>
          <div class="text-lg font-black truncate leading-tight">${esc(d.playerName)}</div>
          <div class="text-xs font-bold opacity-85 truncate">${esc(d.archetype.title)} · ${esc(d.formatName)}</div>
        </div>
        <span class="px-2.5 py-1 rounded-lg bg-[#4E3626] text-[#F1D27A] text-sm font-black tabular-nums shrink-0">${fmtPct(d.stats.wr, 0)}</span>
      </div>

      <div class="grid grid-cols-2 gap-2 text-xs">
        <div class="p-2.5 rounded-xl bg-[#FCF8F0] border border-[#4E3626]">
          <div class="text-[10px] font-black uppercase text-muted">${esc(tr('Partidas', 'Matches'))}</div>
          <div class="text-base font-black tabular-nums">${d.total} <span class="text-xs font-bold text-muted">(${fmtRecord(d.stats.w, d.stats.l, d.stats.d)})</span></div>
        </div>
        <div class="p-2.5 rounded-xl bg-[#FCF8F0] border border-[#4E3626]">
          <div class="text-[10px] font-black uppercase text-muted">${esc(tr('Mês de Ouro', 'Golden Month'))}</div>
          <div class="text-base font-black truncate">${d.months.mostWinsMonth ? `${esc(d.months.mostWinsMonth.name)} (${d.months.mostWinsMonth.w}V)` : '—'}</div>
        </div>
        <div class="p-2.5 rounded-xl bg-[#FCF8F0] border border-[#4E3626]">
          <div class="text-[10px] font-black uppercase text-muted">${esc(tr('Deck MVP', 'MVP Deck'))}</div>
          <div class="text-sm font-black truncate">${d.mvpDeck ? esc(d.mvpDeck.displayName) : '—'}</div>
        </div>
        <div class="p-2.5 rounded-xl bg-[#F6DFD7] border border-[#4E3626]">
          <div class="text-[10px] font-black uppercase text-[#D7653A]">${esc(tr('Carrasco', 'Nemesis'))}</div>
          <div class="text-sm font-black truncate">${d.rivals.nemesis ? `${esc(d.rivals.nemesis.player)} (${d.rivals.nemesis.l}D)` : '—'}</div>
        </div>
      </div>

      ${Array.isArray(d.formatsBreakdown) && d.formatsBreakdown.length > 0 ? `
        <div class="px-3 py-2 rounded-xl bg-[#FCF8F0] border border-[#4E3626] space-y-1.5 text-xs">
          <div class="text-[10px] font-black uppercase tracking-wider text-muted">${esc(tr('Formatos Jogados', 'Formats Played'))}</div>
          <div class="flex items-center gap-1.5 flex-wrap">
            ${d.formatsBreakdown.slice(0, 4).map(f => `
              <span class="px-2 py-0.5 rounded bg-[#F3ECE0] border border-[#4E3626] text-[11px] font-black tabular-nums">
                ${esc(f.name)}: ${f.total}${tr('j', 'g')} · ${fmtPct(f.wr, 0)}
              </span>
            `).join('')}
            ${d.formatsBreakdown.length > 4 ? `<span class="px-1.5 py-0.5 rounded bg-[#4E3626] text-[#F1D27A] text-[10px] font-black">+${d.formatsBreakdown.length - 4}</span>` : ''}
          </div>
        </div>
      ` : ''}

      ${d.colorInfo.topCombo ? `
        <div class="px-3 py-2 rounded-xl bg-[#FCF8F0] border border-[#4E3626] flex items-center justify-between gap-2 text-xs">
          <span class="font-extrabold">${esc(tr('DNA de Mana:', 'Mana DNA:'))} <strong>${esc(d.colorInfo.topCombo.label)}</strong></span>
          ${renderManaIdentityHtml(d.colorInfo.topCombo.colors, { size: 'sm', showColorless: true })}
        </div>
      ` : ''}

      <div class="space-y-2 pt-1">
        <button type="button" id="btn-rc-share" ${rcUiState.exporting ? 'disabled' : ''}
          class="nb-btn nb-btn-green w-full py-2.5 px-4 text-xs sm:text-sm inline-flex items-center justify-center gap-1.5">
          ${rcIconSvg('share', 15)}
          <span>${esc(rcUiState.exporting ? tr('Gerando imagem...', 'Generating image...') : tr('Compartilhar / Baixar Stories (PNG)', 'Share / Download Stories (PNG)'))}</span>
        </button>
        <button type="button" id="btn-rc-restart" class="nb-btn w-full py-1.5 text-xs inline-flex items-center justify-center gap-1.5">
          ${rcIconSvg('reset', 13)}
          <span>${esc(tr('Assistir novamente', 'Replay Recap'))}</span>
        </button>
      </div>
    </div>
  `;
}

export function renderRecapModal() {
  const host = document.getElementById('recap-modal');
  if (!host) return;
  if (!rcUiState.open) {
    host.classList.add('hidden');
    host.innerHTML = '';
    return;
  }

  const data = buildRecapData();
  const idx = Math.max(0, Math.min(RC_SLIDE_COUNT - 1, rcUiState.slideIndex));
  rcUiState.slideIndex = idx;

  let slideHtml = '';
  if (data.total === 0) {
    slideHtml = `
      <div class="rc-slide flex-1 flex flex-col items-center justify-center text-center gap-3 p-6 rounded-2xl border-2 border-[#4E3626] bg-[#FCF8F0] text-[#4E3626]">
        <div class="w-12 h-12 rounded-none bg-[#F1D27A] border-2 border-[#4E3626] overflow-hidden flex items-center justify-center">
          <svg width="44" height="44" viewBox="0 0 56 56" fill="none" stroke="#4E3626" stroke-linecap="square" stroke-linejoin="miter" aria-hidden="true">
            <rect x="0" y="0" width="56" height="56" rx="0" fill="#F1D27A" stroke="none"/>
            <path d="M14.5 12.2H29.5C35.2 12.2 39.0 15.2 39.0 20.0C39.0 23.4 36.8 26.0 33.5 27.0C37.8 28.0 41.0 31.0 41.0 35.5C41.0 40.6 36.8 43.8 30.6 43.8H14.5V12.2Z" fill="#FCF8F0" stroke-width="2.5"/>
            <path d="M26.8 15.6L28.1 18.8L31.3 20.1L28.1 21.4L26.8 24.6L25.5 21.4L22.3 20.1L25.5 18.8Z" fill="#D7653A" stroke-width="1.7"/>
            <rect x="22.4" y="31.5" width="11.4" height="6.2" rx="0" fill="#E2A64B" stroke-width="2.0"/>
          </svg>
        </div>
        <h3 class="text-lg font-black">${esc(tr('Sem partidas neste período', 'No matches in this period'))}</h3>
        <p class="text-xs font-semibold text-muted">${esc(tr('Registre algumas mesas no Bilio para desbloquear sua retrospectiva!', 'Log a few games in Bilio to unlock your Recap!'))}</p>
      </div>
    `;
  } else if (idx === 0) slideHtml = rcSlideCover(data);
  else if (idx === 1) slideHtml = rcSlideFormats(data);
  else if (idx === 2) slideHtml = rcSlideColors(data);
  else if (idx === 3) slideHtml = rcSlideGoldenMonth(data);
  else if (idx === 4) slideHtml = rcSlideMvpDeck(data);
  else if (idx === 5) slideHtml = rcSlideRivals(data);
  else if (idx === 6) slideHtml = rcSlideArchetype(data);
  else slideHtml = rcSlideSummaryPoster(data);

  const scopePills = [
    ...data.years.map(yr => ({ key: yr, label: yr })),
    { key: 'all', label: tr('Geral', 'All-Time') }
  ];

  host.classList.remove('hidden');
  host.innerHTML = `
    <div id="recap-backdrop" class="rc-backdrop fixed inset-0 z-[96] flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
      <div class="w-full max-w-md min-h-[560px] max-h-[94dvh] flex flex-col gap-3" role="dialog" aria-modal="true" aria-label="Bilio Recap">
        <!-- Stories Progress Bars -->
        <div class="grid grid-cols-8 gap-1.5 px-0.5">
          ${Array.from({ length: RC_SLIDE_COUNT }, (_, i) => `
            <button type="button" data-rc-goto="${i}" aria-label="${esc(tr(`Ir para slide ${i + 1}`, `Go to slide ${i + 1}`))}"
              class="h-1.5 border-0 p-0 rounded-full cursor-pointer transition-all ${i <= idx ? 'bg-[#F1D27A]' : 'bg-[#FCF8F0]/30'}"></button>
          `).join('')}
        </div>

        <!-- Top Controls: Year / Geral Scope Switcher + Close -->
        <div class="flex items-center justify-between gap-2">
          <div class="inline-flex items-center gap-1.5 flex-wrap">
            ${scopePills.map(p => `
              <button type="button" data-rc-scope="${esc(p.key)}"
                class="px-2.5 py-1 rounded-lg text-xs font-black border-2 border-[#4E3626] cursor-pointer ${data.scope === p.key ? 'bg-[#F1D27A] text-[#4E3626]' : 'bg-[#FCF8F0]/15 text-[#FCF8F0] hover:bg-[#FCF8F0]/25'}">
                ${esc(p.label)}
              </button>
            `).join('')}
          </div>
          <button type="button" id="btn-rc-close" class="nb-btn px-2 py-1 text-xs inline-flex items-center justify-center" aria-label="${esc(tr('Fechar Recap', 'Close Recap'))}">
            ${rcIconSvg('close', 14)}
          </button>
        </div>

        <!-- Active Story Slide -->
        <div class="flex-1 flex flex-col min-h-[410px]">
          ${slideHtml}
        </div>

        <!-- Bottom Navigation Bar -->
        <div class="flex items-center justify-between gap-2">
          <button type="button" id="btn-rc-prev" ${idx === 0 ? 'disabled' : ''}
            class="nb-btn px-3.5 py-2 text-xs inline-flex items-center gap-1 ${idx === 0 ? 'opacity-40 cursor-not-allowed' : ''}">
            ${rcIconSvg('arrowLeft', 13)}
            <span>${esc(tr('Anterior', 'Prev'))}</span>
          </button>
          <span class="text-xs font-black text-[#FCF8F0] tabular-nums">${idx + 1} / ${RC_SLIDE_COUNT}</span>
          ${idx < RC_SLIDE_COUNT - 1 ? `
            <button type="button" id="btn-rc-next" class="nb-btn nb-btn-yellow px-3.5 py-2 text-xs inline-flex items-center gap-1">
              <span>${esc(tr('Próximo', 'Next'))}</span>
              ${rcIconSvg('arrowRight', 13)}
            </button>
          ` : `
            <button type="button" id="btn-rc-close" class="nb-btn nb-btn-yellow px-3.5 py-2 text-xs">
              ${esc(tr('Concluir', 'Done'))}
            </button>
          `}
        </div>
      </div>
    </div>
  `;
}
