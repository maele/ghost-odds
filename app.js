'use strict';
const $ = id => document.getElementById(id), KEY = 'tips';
// Names come from data feeds, so they are only ever added as text.
function el(tag, cls, ...kids) { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...kids.filter(k => k != null && k !== '')); return e; }
const date = (d, o) => new Intl.DateTimeFormat('en-GB', o).format(d);
const day = iso => date(new Date(iso + 'T12:00:00'), { weekday: 'long', day: 'numeric', month: 'long' });
const clock = d => date(d, { hour: '2-digit', minute: '2-digit' });
const pct = v => Math.round(v * 100) + '%';
const up = v => (Math.ceil(v * 100 - 1e-6) / 100).toFixed(2);
const signed = v => (v < 0 ? '\u2212' : '+') + Math.abs(v * 100).toFixed(1) + '%';
const kickoff = t => { const d = new Date(t.kickoff); return date(d, { weekday: 'short', day: 'numeric', month: 'short' }) + (t.has_time ? ', ' + clock(d) : ''); };
const RESULT = { won: '✓ WON', lost: '✗ LOST', void: 'Void' };
const KIND = { day: 'Bet of the day', live: 'Half-time tip', play: 'Tip during play', nba: 'NBA tip' };

function tags(t, stake) {
  const out = [];
  if (RESULT[t.status]) out.push(el('span', 'tag ' + t.status, RESULT[t.status] + (t.score && t.status !== 'void' ? ' ' + t.score : '')));
  if (t.kind === 'value') out.push(el('span', 'tag value', stake ? `Value · stake ${t.stake}%` : 'Value bet'));
  return out.length ? el('div', 'tags', ...out) : null;
}
// Over, whether or not the result is in yet. Without a kick-off time, the day has to pass.
function past(t) {
  const d = new Date(t.kickoff);
  return t.status !== 'open' || (t.has_time ? Date.now() - d > 108e5 : new Date().toLocaleDateString('en-CA') > d.toLocaleDateString('en-CA'));
}
const fact = (name, value) => el('div', '', el('dt', '', name), el('dd', '', value));

function hero(t) {
  if (!t) return el('section', 'empty', el('h2', 'first', 'Bet of the day'), el('p', '', 'No tip today: no game is likely enough.'));
  return el('section', 'hero', el('h2', '', '⭐ Bet of the day'), tags(t), el('p', 'bet', t.bet), el('p', '', `${t.flag} ${t.home} v ${t.away}`), el('p', '', kickoff(t)),
    el('dl', '', fact('Our chance', pct(t.chance)), fact(t.odds ? 'Odds' : 'Take only', t.odds ? t.odds.toFixed(2) : up(t.need) + '+'), t.edge == null ? null : fact('Edge', signed(t.edge))),
    t.book && el('p', 'book', 'Best price seen at ' + t.book), el('p', 'advice', t.advice));
}
function row(t, over) {
  const waiting = over && t.status === 'open' ? el('div', 'tags', el('span', 'tag', 'Waiting for the result')) : null;
  return el('li', '',
    el('div', '', el('p', 'bet', t.bet), el('p', 'small', `${over ? t.flag + ' ' : ''}${t.home} v ${t.away}`),
      el('p', 'small', (over ? t.league + ' · ' : '') + kickoff(t)), tags(t, true), waiting),
    el('div', 'odds', el('b', '', t.odds ? t.odds.toFixed(2) : up(t.need) + '+'), el('span', 'small', pct(t.chance) + ' chance'), t.edge == null ? null : el('div', 'small', signed(t.edge) + ' edge')));
}
// A card for each sport with its leagues inside, then the games that are over.
function groups(top) {
  const sports = new Map(), over = top.filter(past);
  for (const t of top.filter(t => !past(t))) {
    const sport = t.sport || '⚽ Football', name = `${t.flag} ${t.league}`;
    if (!sports.has(sport)) sports.set(sport, new Map());
    const its = sports.get(sport);
    its.set(name, [...(its.get(name) || []), t]);
  }
  const out = [...sports].flatMap(([sport, its]) => [el('h3', '', sport),
    el('div', 'card', ...[...its].flatMap(([name, rows]) => [el('h4', '', name), el('ol', '', ...rows.map(t => row(t, false)))]))]);
  return over.length ? [...out, el('h3', '', 'Finished'), el('ol', '', ...over.map(t => row(t, true)))] : out;
}
function slip(x) {
  const state = RESULT[x.status] ? el('span', 'tag ' + x.status, RESULT[x.status]) : null;
  return el('details', 'card slip', el('summary', '', el('b', '', `${x.target} odds`), ` · ${x.legs.length} bets · about ${x.odds.toFixed(2)} · ${pct(x.chance)} chance `, state),
    el('ol', '', ...x.legs.map(l => el('li', '',
      el('div', '', el('p', 'bet', l.bet), el('p', 'small', `${l.flag} ${l.home} v ${l.away}`), el('p', 'small', kickoff(l)), tags(l, false)),
      el('div', 'odds', el('b', '', (l.quoted ? '' : '~') + l.odds.toFixed(2)), el('span', 'small', pct(l.chance) + ' chance'))))));
}
function slips(all) {
  if (!all || !all.length) return [];
  return [el('h2', '', '🔒 Safe odds'), ...all.map(slip), el('p', 'under', 'Every bet must win, so these usually lose, and they lose money over time. Keep stakes very small. ~ means the odds are our estimate.')];
}
function result(t) {
  return el('li', '', el('div', '', el('p', 'bet', t.bet), el('p', 'small', `${t.flag} ${t.home} v ${t.away}`),
    el('p', 'small', [kickoff(t), KIND[t.kind] || (t.kind === 'value' ? 'Value bet' : ''), t.odds ? 'odds ' + t.odds.toFixed(2) : ''].filter(Boolean).join(' · '))),
    el('div', 'odds', el('span', 'tag ' + t.status, RESULT[t.status]), t.score && t.status !== 'void' ? el('b', '', t.score) : null));
}
function results(r) {
  if (!r || !(r.won + r.lost + r.list.length)) return [];
  return [el('h2', '', 'Results'), el('p', 'sum', `Last ${r.days} days: ${r.won} won, ${r.lost} lost`), r.list.length ? el('ol', '', ...r.list.map(result)) : null].filter(Boolean);
}
function draw(d, offline) {
  document.title = $('name').textContent = d.name;
  $('day').textContent = d.day ? day(d.day) : '';
  $('updated').textContent = 'Updated ' + date(new Date(d.updated), { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  let note = offline ? 'You are offline. These are the last tips saved on this phone.' : '';
  if (!offline && d.next) {
    const next = new Date(d.next), late = Date.now() - next;
    if (late > 18e5) note = `Today's tips have not arrived yet. These are from ${day(d.day)}.`;
    else if (new Date().toLocaleDateString('en-CA') > d.day) note = `These are yesterday's tips. New ones come at ${clock(next)}.`;
  }
  $('note').textContent = note; $('note').hidden = !note;
  if (!d.day) return $('tips').replaceChildren(el('section', 'empty', el('p', '', 'The first tips will appear here after the next morning post.')), ...results(d.results));
  const out = [hero(d.best)];
  if (d.top.length) {
    out.push(el('h2', '', `Top ${d.top.length > 1 ? d.top.length + ' bets' : 'bet'}`), ...groups(d.top));
    if (d.top.some(t => t.edge < 0)) out.push(el('p', 'under', 'A minus edge means the odds are too short: likely to win, but it loses money over time.'));
    if (d.top.some(t => t.stake)) out.push(el('p', 'under', 'Stake is the share of your betting money.'));
    if (d.top.some(t => !t.odds)) out.push(el('p', 'under', 'A plus after the odds is the lowest price worth taking.'));
  } else if (d.best) out.push(el('p', 'under', 'No other bets today.'));
  $('tips').replaceChildren(...out, ...slips(d.slips), ...results(d.results));
}
const saved = () => { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } };
async function load() {
  try {
    const r = await fetch('tips.json?t=' + Math.floor(Date.now() / 6e4), { cache: 'no-store', signal: AbortSignal.timeout(15000) });
    if (!r.ok) throw new Error(r.status);
    const d = await r.json();
    try { localStorage.setItem(KEY, JSON.stringify(d)); } catch { /* private mode */ }
    draw(d, false);
  } catch {
    const d = saved();
    if (d) draw(d, true);
    else $('tips').replaceChildren(el('section', 'empty', el('p', '', 'Could not load the tips. Check your connection and open the app again.')));
  }
}
load();
let last = Date.now();
document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - last > 6e4) { last = Date.now(); load(); } });
addEventListener('online', load);
