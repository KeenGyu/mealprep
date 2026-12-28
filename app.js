'use strict';
/* Screens, events and on-device storage. The calculations live in core.js. */
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const peso = n => { n = round2(+n || 0); return (n < 0 ? '-' : '') + '₱' + Math.abs(n).toLocaleString('en-PH', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 }); };
const today = () => { const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); };
const nice = iso => new Date(iso + 'T00:00').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
const qty = n => String(round2(n));
const $ = id => document.getElementById(id);
const app = $('app');

/* ---------- IndexedDB ---------- */
let dbp = null;
const idb = () => dbp || (dbp = new Promise((res, rej) => {
  const r = indexedDB.open('mealprep', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('kv');
  r.onsuccess = () => { r.result.onclose = () => { dbp = null; }; res(r.result); };
  r.onerror = () => { dbp = null; rej(r.error); };
}));
const dbGet = async key => { const db = await idb(); return new Promise((res, rej) => { const q = db.transaction('kv').objectStore('kv').get(key); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); }); };
const dbSet = async (key, v) => { const db = await idb(); return new Promise((res, rej) => { const t = db.transaction('kv', 'readwrite'); t.objectStore('kv').put(v, key); t.oncomplete = () => res(); t.onerror = t.onabort = () => rej(t.error); }); };
const tabs = typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel('mealprep');

/* ---------- state ---------- */
let S = null, swaps = [], view = 'dash', vd = 0, hz = 0, mode = 'balanced', deferred = null, undoTo = null, toastTimer = 0;
const save = () => {
  dbSet('state', S).then(() => tabs && tabs.postMessage('saved')).catch(() => toast('Could not save on this device. Export a backup now.'));
  render();
};
const toast = (msg, undo) => {
  clearTimeout(toastTimer);
  $('toast').innerHTML = `<span>${esc(msg)}</span>${undo ? '<button data-a="undo">Undo</button>' : ''}<button class="tx" data-a="hush" aria-label="Close message">✕</button>`;
  $('toast').hidden = false; toastTimer = setTimeout(() => { $('toast').hidden = true; undoTo = null; }, 8000);
};
/** Make a change that can be undone from the message that follows. */
const edit = (fn, msg) => { const before = JSON.stringify(S); const m = fn() || msg; save(); undoTo = before; toast(m, true); };

/** Record spending, then keep the plan within budget. Undo takes back both, in case the amount was mistyped. */
const spend = (fn, msg) => {
  if (!S.auto || !(S.budget > 0) || phase(S, today()).ended) return edit(fn, msg);
  const start = JSON.stringify(S), said = fn() || msg, r = stretch(S, today()), t = totals(S, today()), n = r.changed.length;
  if (n) swaps = r.changed;
  const result = n ? `${n} coming meal${n > 1 ? 's' : ''} swapped to stay within budget.` : r.fits ? '' : `Your recipes can’t fit the budget now. The closest is ${peso(r.over)} over.`;
  save(); undoTo = start;
  toast(`${said} ${result} ${t.unpriced.length ? verdict(t) + '.' : r.fits ? `${peso(t.free)} free after shopping.` : ''}`.replace(/\s+/g, ' ').trim(), true);
};
const swapList = () => { const list = swaps.filter(c => S.days[c.day] && S.days[c.day][c.slot] === c.to); return list.length ? `<details data-keep="swaps"><summary>Last automatic swaps (${list.length})</summary><div class="card">${list.map(c => `<div class="pr"><span>${nice(addDays(S.start, c.day))}<small>${esc(mealName(c.from))} → <b>${esc(mealName(c.to))}</b></small></span></div>`).join('')}<button data-a="unswap">Put these meals back</button></div></details>` : ''; };

/* ---------- pieces ---------- */
const card = (k, v, cls = '', note = '') => `<div class="card"><div class="k">${k}</div><div class="v ${cls}">${v}</div>${note ? `<div class="k">${note}</div>` : ''}</div>`;
const empty = t => `<p class="muted card">${t}</p>`;
const EM = { b: 'dawn', l: 'sun', d: 'moon' }, icon = n => `<svg class="i" aria-hidden="true"><use href="#i-${n}"/></svg>`;
const options = (list, sel) => list.map(([v, t]) => `<option value="${esc(v)}" ${String(v) === String(sel) ? 'selected' : ''}>${esc(t)}</option>`).join('');
const nInput = (attrs, val, label, extra = '') => `<input type="number" min="0" step="any" inputmode="decimal" ${attrs} value="${val}" aria-label="${esc(label)}" ${extra}>`;
const mealName = id => { const m = mealOf(S, id); return m ? m.name : 'No meal (skip / eat out)'; };
const nutText = n => n.kcal === null || n.p === null ? 'nutrition incomplete' : `${Math.round(n.kcal)} kcal · ${Math.round(n.p)} g protein`;
const noteLine = it => { const n = priceNote(it, today()); return `<small class="${n.weak ? 'warnt' : 'ok'}">${n.weak ? '⚠' : '✓'} ${n.text}${n.date ? ', ' + nice(n.date) : ''}${n.old ? ' · may be out of date' : ''}</small>`; };
const ricePick = it => it.id !== 'rice' ? '' : `<label class="muted">Rice I buy<select data-c="ricetype" data-id="rice">${it.type ? '' : '<option value="" selected>My own price</option>'}${options(Object.entries(RICE).map(([k, l]) => [k, `${l} · ${peso(priceInfo('rice', k).price)}/kg`]), it.type)}</select></label>`;
/** Eggs and sodium in one planned day, compared with the user's limits. */
const dayLimits = d => { const e = dayEggs(S, d), n = dayNut(S, d); return { e, na: n.na, eggs: S.eggMax !== null && e > S.eggMax, salt: S.naMax !== null && n.na > S.naMax, more: n.naPart || S.season === null }; };
const limitLine = d => { const x = dayLimits(d), lim = v => v === null ? '' : ` of ${v.toLocaleString('en-US')}`; return `<p class="${x.eggs || x.salt ? 'warn' : 'muted'}">${qty(x.e)}${lim(S.eggMax)} egg${(S.eggMax ?? x.e) === 1 ? '' : 's'}${x.eggs ? ' (over)' : ''} · ${x.more ? 'at least' : 'about'} ${Math.round(x.na).toLocaleString('en-US')}${lim(S.naMax)} mg sodium${x.salt ? ' (over)' : ''}${S.season === null ? '<br>Not counting salt, soy sauce or patis you add. Set that under Egg and salt limits.' : ''}</p>`; };
/** Honest budget verdict: says when it only fits if prices are kind. */
const verdict = t => t.noBudget ? `This plan costs about ${peso(t.projected)}. Set a budget to see if it fits` + (t.unpriced.length ? `. No price for ${t.unpriced.join(', ')}` : '') : t.unpriced.length ? `Can’t tell yet if this fits: no price for ${t.unpriced.join(', ')}` : t.free < 0 ? `${peso(-t.free)} over budget` : t.freeLow < 0 ? `Fits at expected prices (${peso(t.free)} left), but could be up to ${peso(-t.freeLow)} over if prices are high.` : `Fits your budget with ${peso(t.free)} left, even at the highest prices we found.`;
const spread = t => t.hi > t.lo ? `likely ${peso(t.lo)}–${peso(t.hi)}` : '';
const newPlanForm = () => {
  const ph = phase(S, today()), start = ph.ended ? today() : addDays(S.start, ph.len);
  return `<form data-s="cycle" class="row"><label class="muted">First day<input name="start" type="date" value="${start}" required></label>
  <label class="muted">Days<input name="len" type="number" min="1" max="${MAX_DAYS}" step="1" value="${ph.len}" required></label>
  <label class="muted">Budget (₱)<input name="budget" type="number" min="0" step="any" value="${S.budget || ''}" required></label>
  <button class="p">Start new plan</button></form>
  <p class="muted">Keeps your recipes, prices, pantry and meal pattern. Current spending moves to history.</p>`;
};

const NUT_FROM = { tuna: 'From a Century Tuna 155 g label, including the oil. Sodium is uncertain: listings run from about 590 to 1,050 mg a can.', sard: 'From Ligo and 555 labels, whole 155 g can with sauce. Sodium is from Ligo. Check your can.', tokw: 'FNRI values for an assumed 82 g piece. Piece sizes vary, so weigh yours.', egg: 'USDA, for 50 g without the shell (a medium egg here).', chik: 'USDA, raw boneless and skinless meat.', gulay: 'USDA, 100 g raw cabbage. Sayote is similar.', sibu: 'USDA, 50 g tomato and 25 g onion.', rice: 'USDA, raw weight.', mong: 'USDA, dry weight.', oil: 'USDA palm oil.' };
const nutInputs = (c, id, v, auto = {}) => `<div class="fgrid">${[['kcal', 'Calories'], ['p', 'Protein (g)'], ['c', 'Carbs (g)'], ['f', 'Fat (g)'], ['na', 'Sodium (mg)']].map(([k, l]) => `<label class="muted">${l}${nInput(`data-c="${c}" data-f="${k}" data-id="${id}" placeholder="${typeof auto[k] === 'number' ? round2(auto[k]) : 'unknown'}"`, typeof v[k] === 'number' ? v[k] : '', l)}</label>`).join('')}</div>`;

const moreBtn = () => { const n = moreMeals().filter(m => !S.meals.some(x => x.id === m.id) && m.ing.every(g => itemOf(S, g.item))).length; return n ? `<button data-a="more">Add ${n} more easy recipe${n > 1 ? 's' : ''}</button>` : ''; };
const planned = () => S.days.some(d => SLOTS.some(([k]) => mealOf(S, d[k])));
/** Last 7 days: calories eaten as a share of the goal, and how much of the budget is used. Days with no data stay empty. */
const weekCard = () => {
  const now = today(), g = goals(S, now), days = Array.from({ length: 7 }, (_, i) => addDays(now, i - 6)), W = 340, H = 168, L = 38, R = 14, T = 12, B = 26;
  const food = days.map(x => { const f = dayFood(S, x); return g.ok && f.list.length ? f.kcal / g.kcal * 100 : null; }), cash = days.map(x => x >= S.start && S.budget > 0 ? sum(S.expenses.filter(e => e.date <= x), 'amt') / S.budget * 100 : null);
  const top = Math.max(100, ...food, ...cash) > 100 ? Math.ceil(Math.max(...food, ...cash) / 50) * 50 : 100, x = i => L + i * (W - L - R) / 6, y = v => T + (1 - v / top) * (H - T - B);
  const line = (a, c) => { let p = '', pen = false; a.forEach((v, i) => { if (v === null) { pen = false; return; } const mx = pen ? (x(i - 1) + x(i)) / 2 : 0; p += pen ? `C${mx} ${y(a[i - 1])} ${mx} ${y(v)} ${x(i)} ${y(v)}` : `M${x(i)} ${y(v)}`; pen = true; }); return `<path d="${p}" class="tl ${c}"/>` + a.map((v, i) => v === null ? '' : `<circle cx="${x(i)}" cy="${y(v)}" r="4" class="pt ${c}"><title>${nice(days[i])}: ${Math.round(v)}%</title></circle>`).join(''); };
  const last = (a, t) => a[6] === null ? '' : `${Math.round(a[6])}% ${t}`, said = [last(food, 'of your calorie goal eaten'), last(cash, 'of your budget used')].filter(Boolean).join(' · ');
  return `<section class="card chart week w7"><h3><span>${icon('chart')}Last 7 days</span></h3><div class="legend">${g.ok ? '<span><i class="ln"></i>Calories, % of goal</span>' : ''}<span><i class="ln two"></i>Budget used</span></div>
  <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Last 7 days. Today: ${said || 'nothing recorded yet'}.">${[0, top / 2, top].map(v => `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" class="grid1"/><text x="${L - 7}" y="${y(v) + 3.5}" text-anchor="end">${v}%</text>`).join('')}${days.map((d, i) => `<text x="${x(i)}" y="${H - 7}" text-anchor="middle">${nice(d).slice(0, 3)}</text>`).join('')}${line(cash, 'two')}${line(food, '')}</svg>
  <p class="muted">${said ? 'Today: ' + said + '.' : 'Log meals and spending to fill this chart.'}${g.ok ? '' : ' Set a fitness goal to add calories.'}</p></section>`;
};
const goalsCard = () => {
  const P = S.profile, kg = currentKg(S), w = [...S.body].filter(x => x.kg).sort((a, b) => a.date.localeCompare(b.date))[0], all = S.days.flatMap(d => SLOTS.filter(([k]) => d[k]).map(([k]) => d.done[k])), ate = all.filter(Boolean).length;
  const row = (i, t, n, pct, key) => `<div class="goalrow"><span class="orb">${icon(i)}</span><div><b>${t}</b><small>${n}</small></div><b>${Math.round(pct)}%</b><div class="rail" data-bar="${key}" style="--p:${pct}"><i></i></div></div>`;
  const way = P.goalKg && w && kg ? w.kg === P.goalKg ? 100 : clamp((w.kg - kg) / (w.kg - P.goalKg) * 100, 0, 100) : null;
  return `<section class="card"><h3><span>${icon('trophy')}Your goals</span><button class="lnk" data-a="ft" data-t="goal">Edit →</button></h3>
  ${way === null ? '<p class="muted">Add your weight and a goal weight to follow your progress here.</p>' : row('target', `Reach ${qty(P.goalKg)} kg`, `Now ${kg.toFixed(1)} kg, started at ${qty(w.kg)} kg`, way, 'way')}
  ${row('bowl', 'Follow the meal plan', `${ate} of ${all.length} meals eaten`, all.length ? ate / all.length * 100 : 0, 'ate')}</section>`;
};
const recentCard = () => {
  const list = [...S.expenses.map(x => [x.date, 'wallet', x.desc, `${peso(x.amt)} · ${x.cat}`]), ...S.workouts.map(x => [x.date, 'lift', x.name, x.type === 'cardio' ? `${x.min} min` : `${x.sets} × ${x.reps}${x.kg ? ` · ${qty(x.kg)} kg` : ''}`]), ...S.body.filter(x => x.kg).map(x => [x.date, 'chart', 'Weighed in', `${qty(x.kg)} kg`]), ...S.food.map(x => [x.date, 'bowl', x.name, `${Math.round(x.kcal)} kcal`])];
  const top = list.map((x, i) => [x, i]).sort((a, b) => b[0][0].localeCompare(a[0][0]) || b[1] - a[1]).slice(0, 4).map(x => x[0]);
  return `<section class="card"><h3><span>${icon('clock')}Recent activity</span></h3>${top.length ? top.map(([d, i, t, n]) => `<div class="goalrow"><span class="orb">${icon(i)}</span><div><b>${esc(t)}</b><small>${esc(n)}</small></div><small>${d === today() ? 'Today' : nice(d)}</small></div>`).join('') : '<p class="muted">Meals, workouts and purchases you record appear here.</p>'}</section>`;
};
/** Questions whose answers the budget and food log depend on. */
const askCard = () => {
  const now = today(), sp = spoiling(S, now), p = pending(S, now), o = S.items.filter(x => x.owed > 0), t = totals(S, now);
  return (sp.length ? `<div class="card alert"><h3>Check these before using</h3><p>They may be past their best. If in doubt, throw it out. Spoiled food doesn’t always smell bad.</p>${sp.map(x => `<div class="pr"><span>${esc(x.name)}<small>${qty(x.have)} ${esc(x.unit)} · ${dayDiff(now, x.got)} day${dayDiff(now, x.got) === 1 ? '' : 's'} old</small></span><span class="row"><button data-a="good" data-id="${x.id}">Good / frozen</button><button data-a="toss" data-id="${x.id}">Threw away</button></span></div>`).join('')}</div>` : '') +
  (p.length ? `<div class="card alert"><h3>Did you eat these?</h3><p>${p.length} past meal${p.length > 1 ? 's have' : ' has'} no answer. Until you answer, the budget assumes the food was used.</p>
    ${p.slice(0, 6).map(([i, k]) => `<div class="pr"><span>${esc(mealName(S.days[i][k]))}<small>${nice(addDays(S.start, i))}</small></span><span class="row"><button data-a="ate" data-i="${i}" data-k="${k}">Yes</button><button data-a="skip" data-i="${i}" data-k="${k}">No</button></span></div>`).join('')}
    ${p.length > 1 ? `<div class="row"><button class="p" data-a="ate">I ate all ${p.length}</button><button data-a="skip">I ate none</button></div>` : ''}</div>` : '') +
  (o.length ? `<div class="card alert"><h3>Did you pay for this food?</h3><p>You ate ${o.length} ingredient${o.length > 1 ? 's' : ''} with no purchase recorded.${t.unrec ? ` The budget counts ${p.length ? 'this and the unanswered meals' : 'them'} as ${peso(t.unrec)} for now.` : ''}</p>
    <details data-keep="owed"><summary>Answer (${o.length})</summary>${o.map(x => { const n = Math.ceil(x.owed / x.pack - 1e-9); return `<form data-s="buy" data-id="${x.id}" class="buy"><div><b>${esc(fullName(x))}</b><div class="muted">Ate ${qty(x.owed)} ${esc(x.unit)} · 1 pack = ${qty(x.pack)} ${esc(x.unit)}</div></div>
      <div class="row"><label class="muted">Packs<input name="packs" type="number" min="0.01" step="any" inputmode="decimal" value="${n}" required></label><label class="muted">Total paid (₱)<input name="amt" type="number" min="0" step="any" inputmode="decimal" value="${round2(n * x.price)}" required></label><button class="p">I paid</button><button type="button" data-a="had" data-id="${x.id}">Already had it</button></div></form>`; }).join('')}</details>
    <button data-a="had">I already had all of it</button></div>` : '');
};
/** Ask before accepting an amount that looks like a typing mistake. */
const priceOk = (it, paid, amount) => { const r = priceOdd(it, paid, amount); return !r || confirm(`${peso(paid)} for ${qty(amount)} ${it.unit} of ${fullName(it)} looks unusual. It is normally about ${r[0] === r[1] ? peso(r[0]) : `${peso(r[0])}–${peso(r[1])}`}.\n\nIs ${peso(paid)} correct?`); };

/* ---------- screens ---------- */
const V = {
  dash() {
    const now = today(), ph = phase(S, now), i = ph.index, d = S.days[i], t = totals(S, now);
    const h = new Date().getHours(), hi = h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
    const alerts = [];
    if (t.unpriced.length) alerts.push(`<b>No price for ${esc(t.unpriced.join(', '))}</b>, so the totals are too low. If you already have it, add it to your pantry instead. <button data-a="nav" data-v="recipes">Add prices</button>`);
    if (t.free < 0 && !ph.ended) alerts.push(`<b>This plan goes ${peso(-t.free)} over budget</b> at the prices in the app. <button data-a="auto" data-m="cheap">Find cheaper meals</button>`);
    const miss = ph.off === i ? [...new Set(SLOTS.flatMap(([k]) => missing(S, i, k)).map(x => x.name))] : [];
    if (miss.length) alerts.push(`Needed for today: <b>${miss.map(esc).join(', ')}</b> <button data-a="nav" data-v="shop">Shop</button>`);
    if (S.expenses.length && (!S.backup || dayDiff(now, S.backup) >= 7)) alerts.push(`Your data exists only on this device. <button data-a="export">Save a backup</button>`);
    const list = shopping(S, now, 0, true);
    if (deferred) alerts.push('Install the app to use it offline. <button data-a="install">Install</button>');
    const lnk = (t, x) => `<button class="lnk" ${x}>${t} →</button>`, days = streak(S, now), used = S.budget > 0 ? clamp(t.spent / S.budget * 100, 0, 100) : 0;
    return `<header class="top"><div><h1>${hi}!</h1><p class="muted">${nice(now)} · ${ph.before ? `Plan starts ${nice(S.start)}` : ph.ended ? 'Plan finished' : `Day ${i + 1} of ${ph.len}`}${days > 1 ? ` · ${days}-day streak` : ''}</p></div></header>
    ${ph.ended ? `<div class="card alert"><h3>Your ${ph.len}-day plan is finished</h3><p>You spent ${peso(t.spent)} of ${peso(S.budget)}.</p>${newPlanForm()}</div>` : ''}
    <div class="home">${fitCard()}
    <section class="card w5"><h3><span>${icon('wallet')}Budget</span>${lnk('View details', 'data-a="nav" data-v="budget"')}</h3>
      ${t.noBudget ? '<p>How much do you want to spend on this plan?</p><form data-s="setbudget" class="row"><input name="budget" type="number" min="1" step="any" inputmode="decimal" placeholder="Your budget in ₱" aria-label="Your budget" required><button class="p">Set budget</button></form>' : `<div class="fig ${t.left < 0 ? 'bad' : ''}">${peso(t.left)}</div><div class="muted">Budget left of ${peso(S.budget)}</div>`}<div class="rail" data-bar="used" style="--p:${used}"><i></i></div>
      <div class="duo"><div><span class="orb">${icon('wallet')}</span><div><b>${peso(t.spent)}</b><small>Spent</small></div></div><div><span class="orb">${icon('basket')}</span><div><b>${t.unpriced.length ? 'over ' : t.toBuy ? '≈ ' : ''}${peso(t.toBuy)}</b><small>Still to buy</small></div></div>
      <div><span class="orb">${icon('target')}</span><div><b class="${t.noBudget ? '' : t.free < 0 ? 'bad' : 'ok'}">${t.noBudget ? '—' : peso(t.free)}</b><small>After shopping</small></div></div><div><span class="orb">${icon('sun')}</span><div><b>${t.noBudget ? '—' : peso(t.perDay)}</b><small>Extra a day</small></div></div></div></section>
    ${alerts.length ? `<section class="card alert w12"><h3><span>${icon('bell')}Needs attention</span></h3>${alerts.map(a => `<div class="att"><span>${a.replace(/<button[\s\S]*$/, '')}</span>${(a.match(/<button[\s\S]*$/) || [''])[0]}</div>`).join('')}</section>` : ''}
    ${askCard().replace(/<div class="card alert">/g, '<div class="card alert w12">')}
    ${ph.ended ? '' : `<section class="card w7"><h3><span>${icon('bowl')}${ph.before ? 'First day' : "Today's meals"}</span>${lnk('Edit', `data-a="goday" data-i="${i}"`)}</h3>
      ${!planned() ? '<p>No meals planned yet. The app can fill your plan from your recipes and budget.</p><button class="p" data-a="auto">Create my plan</button>' : SLOTS.map(([k, l]) => { const m = mealOf(S, d[k]); return `<label class="tile ${d.done[k] ? 'done' : ''}"><span class="orb">${icon(EM[k])}</span><div><small>${l}${m ? ` · ${peso(mealCost(S, m))}` : ''}</small><b>${esc(mealName(d[k]))}</b>${m ? `<small>${nutText(mealNut(S, m))}</small>` : ''}</div><input type="checkbox" data-c="done" data-i="${i}" data-k="${k}" aria-label="${l} eaten" ${d.done[k] ? 'checked' : ''} ${m ? '' : 'disabled'}></label>`; }).join('') + `<p class="muted">Tick a meal when you’ve eaten it. Planned: ${nutText(dayNut(S, d))} · ${peso(dayCost(S, d))}</p>`}</section>`}
    <div class="stack w5"><section class="card"><h3><span>${icon('bolt')}Quick actions</span></h3><div class="quick"><button data-a="ft" data-t="train">${icon('lift')}Log workout</button><button data-a="nav" data-v="budget">${icon('wallet')}Add expense</button><button data-a="ft" data-t="body">${icon('chart')}Log weight</button><button data-a="ft" data-t="goal">${icon('target')}Set goal</button></div></section>
    ${goalsCard()}</div>${weekCard()}<div class="stack w5">${recentCard()}
    <section class="card"><h3><span>${icon('basket')}Buy next</span>${lnk('Full list', 'data-a="nav" data-v="shop"')}</h3>
      ${list.length ? list.slice(0, 5).map(l => `<div class="pr"><span>${esc(fullName(l.item))}</span><span>${qty(l.packs * l.item.pack)} ${esc(l.item.unit)} · ${peso(l.cost)}</span></div>`).join('') : `<p class="muted">${planned() ? 'You have everything you need right now.' : 'Your shopping list appears here once you have a plan.'}</p>`}</section></div></div>`;
  },
  plan() {
    const rp = repeats(S, today()), now = today(), ph = phase(S, now), i = vd = clamp(vd, 0, ph.len - 1), d = S.days[i], t = totals(S, now), g = goals(S, now);
    return `<h1>Meals</h1>
    <div class="card"><h3><span>${icon('bolt')}Plan my meals automatically</span></h3><p class="muted">Refills uneaten meals from today on, using your recipes, prices, pantry and remaining budget.</p>
    <div class="row"><select data-c="mode" aria-label="Priority">${options([['balanced', 'Balanced'], ['cheap', 'Lowest cost'], ['protein', 'Most protein within budget']], mode)}</select><button class="p" data-a="auto" ${ph.ended ? 'disabled' : ''}>Create plan</button></div>
    ${planned() ? `<p class="${t.noBudget ? 'muted' : t.free < 0 ? 'bad' : t.freeLow < 0 ? 'warn' : 'ok'}">${verdict(t)}</p>` : t.noBudget ? '<p class="muted">Set your budget first, so the plan fits what you can spend. <button data-a="nav" data-v="budget">Set budget</button></p>' : ''}
    ${rp ? `<p class="warn">${esc(mealName(rp.id))} is planned ${rp.n} days in a row. <button data-a="auto" data-m="balanced">Mix up my meals</button></p>` : ''}${moreBtn()}
    <label class="pr"><span>Rice portion<small>100% = 115 g raw rice in most recipes</small></span><span>${nInput('data-c="rice" min="20" max="300" class="sm"', S.rice, 'Rice portion percent')} %</span></label>
    ${g.ok ? '<button data-a="fitplan">Fit plan to my fitness goal</button>' : '<button data-a="ft" data-t="goal">Set a fitness goal</button>'} <button data-a="nav" data-v="recipes">Edit recipes</button></div>
    <details data-keep="limits" class="card"><summary>Egg and salt limits</summary><div class="me">
    <label class="muted">Most eggs a day (blank = no limit)${nInput('data-c="eggMax" max="50"', S.eggMax ?? '', 'Most eggs a day')}</label><label class="muted">Most sodium a day, mg (blank = no limit)${nInput('data-c="naMax" max="20000"', S.naMax ?? '', 'Most sodium a day')}</label>
    <label class="muted">Salt or sauce I add to each meal, per person<select data-c="season">${options([['', 'Not sure (left out)'], ...SEASON.map(([v, l]) => [v, v ? `${l} · ${v} mg` : l])], S.season ?? '')}</select></label>
    <p class="muted">New plans try to stay under these limits. WHO advises adults to stay under 2,000 mg of sodium. The American Heart Association says a healthy adult can include up to about one whole egg a day. The app starts at 4 because your recipes rely on eggs. That is a budget compromise, not medical advice. If you have high blood pressure, high cholesterol, diabetes, or heart or kidney disease, ask your doctor what limits to use.</p></div></details>
    <div class="nav"><button data-a="day" data-n="-1" ${i === 0 ? 'disabled' : ''}>‹ Prev</button>
    <div style="text-align:center"><b>Day ${i + 1} of ${ph.len}</b><div class="muted">${nice(addDays(S.start, i))}${ph.off === i ? ' · today' : ''}</div></div>
    <button data-a="day" data-n="1" ${i === ph.len - 1 ? 'disabled' : ''}>Next ›</button></div><div class="pane">
    ${SLOTS.map(([k, l]) => {
      const m = mealOf(S, d[k]), miss = missing(S, i, k);
      return `<div class="card meal ${d.done[k] ? 'done' : ''}"><label class="chk"><input type="checkbox" data-c="done" data-i="${i}" data-k="${k}" ${d.done[k] ? 'checked' : ''}><span class="lbl">${l}${d.done[k] ? ' · eaten' : ''}</span></label>
      <select data-c="assign" data-i="${i}" data-k="${k}" aria-label="${l} meal" ${d.done[k] ? 'disabled' : ''}>${options([...S.meals.filter(x => x.slot === k).map(x => [x.id, `${x.name} · ${peso(mealCost(S, x))} · ${nutText(mealNut(S, x))}`]), ['', 'No meal (skip / eat out)']], d[k])}</select>
      ${m ? `<p class="muted">${esc(m.desc)}</p>` : ''}${miss.length ? `<p class="warn">Not enough in pantry: ${miss.map(x => esc(x.name)).join(', ')}</p>` : ''}</div>`;
    }).join('')}
    <p><b>${nutText(dayNut(S, d))}</b> <span class="muted">planned${g.ok ? ` · goal ${g.kcal} kcal, ${g.p} g protein` : ''} · ${peso(dayCost(S, d))} · estimates</span></p>${limitLine(d)}</div>
    <h2>Whole plan</h2><div class="card">${S.days.map((x, j) => `<button class="dayrow ${j === i ? 'on' : ''}" data-a="goday" data-i="${j}"><b>${j + 1}</b><span>${nice(addDays(S.start, j))}${ph.off === j ? ' · today' : ''}<small>${SLOTS.map(([k]) => (x.done[k] ? '✓ ' : '') + esc(mealOf(S, x[k]) ? mealName(x[k]) : '—')).join(' · ')}</small></span><span class="end">${dayLimits(x).eggs ? '<i class="flag">eggs</i>' : ''}${dayLimits(x).salt ? '<i class="flag">salt</i>' : ''}${peso(dayCost(S, x))}<small>${Math.round(dayNut(S, x).kcal)} kcal</small></span></button>`).join('')}</div>
    <details data-keep="cycle"><summary>Start date & new plan</summary>
    <p class="muted">Day 1 of this plan <input type="date" data-c="start" value="${S.start}" aria-label="Plan start date"></p><h2>Start a new plan</h2>${newPlanForm()}</details>`;
  },
  shop() {
    const now = today(), list = shopping(S, now, hz, true), t = totals(S, now), todo = S.extras.filter(x => !x.bought), got = S.extras.filter(x => x.bought);
    const tl = { lo: sum(list, 'lo') + sum(todo, 'cost'), hi: sum(list, 'hi') + sum(todo, 'cost') }, est = sum(list, 'cost') + sum(todo, 'cost'), later = hz ? 0 : round2(t.toBuy - est);
    return `<h1>Groceries</h1><p class="muted">Built from your meal plan, minus what's in your pantry. Enter what you really paid and tap Bought. The app records it, updates the price and recalculates everything.</p>
    <label class="chk card"><input type="checkbox" data-c="auto" ${S.auto ? 'checked' : ''}> Stretch my budget: swap coming meals for cheaper ones if I would go over</label><label class="chk card"><input type="checkbox" data-c="fridge" ${S.fridge ? 'checked' : ''}><span>I have a fridge<small class="muted">Foods that spoil are listed only for the days they keep</small></span></label>${swapList()}${askCard()}${t.unpriced.length ? `<div class="card alert">${verdict(t)}. The totals are too low until you add it.</div>` : ''}
    <div class="row"><select data-c="hz" aria-label="Days to shop for">${options([[0, 'Shop for the whole plan'], [1, 'Today only'], [3, 'Next 3 days'], [7, 'Next 7 days']], hz)}</select><button data-a="share">Share list</button></div>
    <div class="grid">${card('This list', '≈ ' + peso(est), '', (spread(tl) ? spread(tl) + '. ' : '') + (later > 0 ? `+ ${peso(later)} of foods that spoil, to buy on later days` : ''))}${card('Budget left', t.noBudget ? '—' : peso(t.left), t.noBudget ? '' : t.left < est ? 'bad' : 'ok', t.noBudget ? 'No budget set yet' : '')}</div>
    <button data-a="nav" data-v="market">Mandaue market prices</button>
    <h2>To buy (${list.length + todo.length})</h2>
    ${list.map(l => `<form data-s="buy" data-id="${l.item.id}" class="card buy"><div><b>${esc(fullName(l.item))}</b>${keepDays(S, l.item) ? ` <span class="pill">${keepDays(S, l.item) === 1 ? 'fresh · today only' : `for the next ${keepDays(S, l.item)} days`}</span>` : ''}<div class="muted">Need ${qty(l.need)} ${esc(l.item.unit)} · have ${qty(l.item.have)} · 1 pack = ${qty(l.item.pack)} ${esc(l.item.unit)}</div>${noteLine(l.item)}${ricePick(l.item)}</div>
      <div class="row"><label class="muted">Packs<input name="packs" type="number" min="0.01" step="any" inputmode="decimal" value="${l.packs}" required></label><label class="muted">Total paid (₱)<input name="amt" type="number" min="0" step="any" inputmode="decimal" value="${l.cost}" required></label><button class="p">Bought</button></div></form>`).join('')}
    ${todo.map(x => `<div class="card pr"><span><b>${esc(x.name)}</b> <span class="muted">${esc(x.qty)}</span></span><span class="row">${peso(x.cost)} <button class="p" data-a="xbuy" data-id="${x.id}">Bought</button><button class="x" data-a="gdel" data-id="${x.id}" aria-label="Delete ${esc(x.name)}">✕</button></span></div>`).join('')}
    ${list.length + todo.length ? '' : empty('Nothing to buy for these days.')}
    <h2>Add another item</h2><form data-s="gadd" class="row"><input name="name" placeholder="Item" aria-label="Item" required maxlength="60"><input name="qty" placeholder="Quantity" aria-label="Quantity" maxlength="40"><input name="cost" type="number" min="0" step="any" inputmode="decimal" placeholder="₱ cost" aria-label="Cost" required><button class="p">Add</button></form>
    ${got.length ? `<h2>Other items bought</h2>${got.map(x => `<div class="card pr"><span>${esc(x.name)}</span><span>${peso(x.cost)} <button class="x" data-a="gdel" data-id="${x.id}" aria-label="Delete ${esc(x.name)}">✕</button></span></div>`).join('')}` : ''}
    <h2>Pantry</h2><p class="muted">Correct these amounts to match what you really have.</p><div class="card">${S.items.map(x => `<label class="pr"><span>${esc(x.name)}</span><span>${nInput(`data-c="itemf" data-f="have" data-id="${x.id}" class="sm"`, x.have, x.name + ' in pantry')} ${esc(x.unit)}</span></label>`).join('')}</div>`;
  },
  budget() {
    const now = today(), t = totals(S, now), ph = phase(S, now), ex = [...S.expenses].sort((a, b) => b.date.localeCompare(a.date));
    return `<h1>Budget</h1>
    <label class="muted">Budget for this ${ph.len}-day plan (₱)<br>${nInput('data-c="budget"', S.budget || '', 'Budget', 'placeholder="Enter your budget"')}</label>
    <div class="grid">${card('Spent', peso(t.spent))}${card('Left now', t.noBudget ? '—' : peso(t.left), t.noBudget ? '' : t.left < 0 ? 'bad' : 'ok')}${card('Still to buy', '≈ ' + peso(t.toBuy), '', spread(t))}${card('Free after shopping', t.noBudget ? '—' : peso(t.free), t.noBudget ? '' : t.free < 0 ? 'bad' : 'ok', ph.left && !t.noBudget ? `${peso(t.perDay)} a day for ${ph.left} days` : '')}</div>
    ${t.unrec ? `<p class="warn">“Free after shopping” also sets aside ${peso(t.unrec)} for food eaten without a recorded purchase or past meals you haven’t confirmed. <button data-a="nav" data-v="dash">Answer</button></p>` : ''}${t.unpriced.length ? `<p class="warn">${esc(verdict(t))}.</p>` : ''}
    <h2>Add expense</h2><p class="muted">Items marked “Bought” in Groceries are already recorded.</p><form data-s="xadd" class="row"><input name="date" type="date" value="${now}" aria-label="Date" required><select name="cat" aria-label="Category">${options(CATS.map(c => [c, c]), 'Groceries')}</select>
    <input name="desc" placeholder="Description" aria-label="Description" required maxlength="80"><input name="amt" type="number" min="0.01" step="any" inputmode="decimal" placeholder="₱ amount" aria-label="Amount" required><button class="p">Add</button></form>
    <h2>By category</h2><div class="card">${byCat(S).map(c => `<div class="pr"><span>${c.cat}<small class="${c.limit && c.amt > c.limit ? 'bad' : 'muted'}">${c.limit ? (c.amt > c.limit ? peso(c.amt - c.limit) + ' over limit' : peso(c.limit - c.amt) + ' left') : 'No limit'}</small></span><span><b>${peso(c.amt)}</b> of ${nInput(`data-c="limit" data-k="${c.cat}" class="sm" placeholder="limit"`, c.limit || '', c.cat + ' limit')}</span></div>`).join('')}</div>
    <h2>Expenses</h2>${ex.length ? `<div class="card">${ex.map(x => `<div class="ex"><div><b>${esc(x.desc)}</b><div class="muted">${nice(x.date)} · ${x.cat}</div></div><div class="row"><b>${peso(x.amt)}</b><button class="x" data-a="xdel" data-id="${x.id}" aria-label="Delete ${esc(x.desc)}">✕</button></div></div>`).join('')}</div>` : empty('No expenses recorded yet.')}
    ${S.history.length ? `<h2>Past plans</h2>${S.history.map(h => { const sp = sum(h.expenses, 'amt'); return `<div class="card pr"><span>${nice(h.start)} · ${h.len} days<small class="muted">${h.eaten} meals eaten</small></span><span>${peso(sp)} of ${peso(h.budget)}<small class="${sp > h.budget ? 'bad' : 'ok'}">${sp > h.budget ? peso(sp - h.budget) + ' over' : peso(h.budget - sp) + ' saved'}</small></span></div>`; }).join('')}` : ''}
    <button data-a="csv">Export expenses for Excel (CSV)</button>`;
  },
  recipes() {
    return `<h1>Recipes & prices</h1><p class="muted">✓ prices come from the DA’s Mandaue-area report. ⚠ prices are weaker, so check them. Marking an item as bought replaces the price with what you paid.</p><button data-a="nav" data-v="sources">Where the numbers come from</button> ${moreBtn()}
    ${SLOTS.map(([s, l]) => `<h2>${l}</h2>${S.meals.filter(m => m.slot === s).map(m => `<details class="card" data-keep="m-${m.id}"><summary>${esc(m.name)} <span class="muted">${peso(mealCost(S, m))} · ${nutText(mealNut(S, m))}${isPriced(S, m) ? '' : ' · needs ingredients or prices'}</span></summary><div class="me">
      <label class="muted">Name<input data-c="mealf" data-f="name" data-id="${m.id}" value="${esc(m.name)}"></label>
      <label class="muted">Description or cooking steps<input data-c="mealf" data-f="desc" data-id="${m.id}" value="${esc(m.desc)}"></label>
            <b>Ingredients for one person</b>
      ${m.ing.map((g, n) => { const it = itemOf(S, g.item); return `<div class="pr"><span>${esc(it.name)}</span><span>${nInput(`data-c="ing" data-id="${m.id}" data-n="${n}" class="sm"`, g.qty, it.name + ' amount')} ${esc(it.unit)} <button class="x" data-a="ingdel" data-id="${m.id}" data-n="${n}" aria-label="Remove ${esc(it.name)}">✕</button></span></div>`; }).join('')}
      <form data-s="ingadd" data-id="${m.id}" class="row"><select name="item" aria-label="Ingredient">${options(S.items.filter(x => !m.ing.some(g => g.item === x.id)).map(x => [x.id, `${x.name} (${x.unit})`]))}</select><input name="qty" type="number" min="0.01" step="any" inputmode="decimal" placeholder="Amount" aria-label="Amount" required><button>Add</button></form>
      <b>Nutrition for one person</b><p class="muted">Calculated from ingredients. Type a number only to replace it.</p>${nutInputs('own', m.id, m.own, mealNut(S, { ...m, own: {} }))}
      <button class="d" data-a="mdel" data-id="${m.id}">Delete recipe</button></div></details>`).join('')}
      <form data-s="madd" data-slot="${s}" class="row"><input name="name" placeholder="New ${l.toLowerCase()} recipe" aria-label="New ${l.toLowerCase()} recipe" required maxlength="80"><button>Add</button></form>`).join('')}
    <h2>Protein for your money</h2><div class="card"><p class="muted">Cost of 20 g of protein at the prices below.</p>${proteinValue(S).map(v => `<div class="pr"><span>${esc(v.item.name)}<small>${qty(Math.round(v.amount * 10) / 10)} ${esc(v.item.unit)} · ${v.kcal} kcal</small></span><span><b>${peso(v.cost)}</b>${priceNote(v.item, today()).weak ? '<small class="warnt">⚠ check price</small>' : ''}</span></div>`).join('')}</div>
    <h2>Ingredients & prices</h2>${S.items.map(x => `<details class="card" data-keep="i-${x.id}"><summary>${esc(fullName(x))} <span class="muted">${peso(x.price)} per ${qty(x.pack)} ${esc(x.unit)}</span>${noteLine(x)}</summary><div class="me">${priceNote(x, today()).note ? `<p class="muted">${esc(priceNote(x, today()).note)} Range ${peso(priceRange(x)[0])}–${peso(priceRange(x)[1])}.</p>` : ''}
      ${ricePick(x)}<label class="muted">Name<input data-c="itemf" data-f="name" data-id="${x.id}" value="${esc(x.name)}"></label>
      <label class="muted">Brand (optional)<input data-c="brand" data-id="${x.id}" maxlength="40" value="${esc(x.brand)}"></label><p class="muted">Changing the brand? Update the price below too.</p>
      <div class="row"><label class="muted">Pack size${nInput(`data-c="itemf" data-f="pack" data-id="${x.id}"`, x.pack, 'Pack size')}</label><label class="muted">Unit<input data-c="itemf" data-f="unit" data-id="${x.id}" value="${esc(x.unit)}"></label><label class="muted">Price per pack (₱)${nInput(`data-c="itemf" data-f="price" data-id="${x.id}"`, x.price, 'Price')}</label></div>
      <label class="muted">Keeps for how many days? (1 = buy the day it’s used, 0 = lasts the whole plan)${nInput(`data-c="keep" data-id="${x.id}" max="365"`, keepDays(S, x), 'Days it keeps')}</label>
      <label class="muted">Nutrition below is for this many ${esc(x.unit)}${nInput(`data-c="itemf" data-f="per" data-id="${x.id}"`, x.per, 'Nutrition amount')}</label>${nutInputs('nut', x.id, x.nut)}<p class="muted">${x.nsrc === 'start' && NUT_FROM[x.id] ? NUT_FROM[x.id] : 'Nutrition entered by you.'}</p>
      <button class="d" data-a="idel" data-id="${x.id}">Delete ingredient</button></div></details>`).join('')}
    <form data-s="iadd" class="row"><input name="name" placeholder="Ingredient" aria-label="Ingredient" required maxlength="60"><input name="pack" type="number" min="0.01" step="any" placeholder="Pack size" aria-label="Pack size" required><input name="unit" placeholder="Unit (g, pc)" aria-label="Unit" required maxlength="20"><input name="price" type="number" min="0" step="any" placeholder="₱ per pack" aria-label="Price per pack" required><button class="p">Add</button></form>`;
  },
  more() {
    return `<h1>Settings & data</h1><div class="card me"><label class="muted">People eating${nInput('data-c="people" max="20"', S.people, 'People eating')}</label>${(g => g.ok ? '' : g.setup ? '<p>The app can suggest your daily protein from your weight, target weight and the look you want.</p><button data-a="ft" data-t="goal">Get my protein goal</button>' : `<label class="muted">Daily protein goal (g), if your clinician gave you one${nInput('data-c="target" max="500"', S.target || '', 'Protein goal')}</label>`)(goals(S, today()))}</div>
    <div class="row"><button data-a="nav" data-v="recipes">Recipes & prices</button><button data-a="nav" data-v="sources">About the numbers</button></div>
    <h2>Backup</h2><div class="card"><p>Your data stays on this device. ${S.backup ? 'Last backup: ' + nice(S.backup) + '.' : 'You have not made a backup yet.'}</p><div class="row"><button class="p" data-a="export">Save backup</button><button data-a="import">Restore backup</button><button data-a="csv">Expenses CSV</button></div></div>
    <h2>Other</h2><div class="row"><button data-a="nav" data-v="safe">Food safety tips</button>${deferred ? '<button data-a="install">Install app</button>' : ''}<button class="d" data-a="reset">Reset all data</button></div>`;
  },
  safe() {
    return `<h1>Food Safety</h1><p class="muted">Preparing meals without a refrigerator. General guidance only.</p>
    <div class="card"><ul class="s">
    <li>Don't leave cooked meat, fish, rice, or monggo at room temperature for extended periods.</li>
    <li>Refrigerate perishable food within <b>2 hours</b>, or <b>1 hour</b> when it's hotter than 32°C.</li>
    <li>Vinegar and reheating do <b>not</b> guarantee that food left out too long is safe.</li>
    <li>With no refrigerator, cook only portions you'll eat right away.</li>
    <li>Keep dry rice and monggo sealed and dry. Discard if wet, moldy, or infested.</li>
    <li>Open canned fish only when ready to eat; don't keep opened cans out for later.</li>
    <li>Buy eggs and fresh chicken/tokwa in small amounts and cook thoroughly.</li></ul></div>
    <p class="muted">Based on USDA / FoodSafety.gov guidance. When in doubt, throw it out.</p>`;
  }
};

/* ---------- render: waits for a click to finish; keeps focus, open sections and half-typed forms ---------- */
let pressing = false, dirty = false, queued = false, shown = '';
const keyOf = el => el.tagName + JSON.stringify(el.dataset) + (el.name || '') + (el.form ? JSON.stringify(el.form.dataset) : '');
const FIELDS = 'form[data-s] input,form[data-s] select';
function paint() {
  queued = false; if (!S) return; if (pressing) { dirty = true; return; }
  dirty = false;
  const same = shown === view, act = document.activeElement, focus = same && app.contains(act) ? keyOf(act) : '', open = new Set(), typed = new Map();
  const was = new Map(same ? meters().map(([, k, get]) => [k, get()]) : []);
  if (same) {
    app.querySelectorAll('details[open]').forEach(d => open.add(d.dataset.keep));
    app.querySelectorAll(FIELDS).forEach(f => { const was = f.tagName === 'SELECT' ? f.dataset.was : f.defaultValue; if (f.value !== was) typed.set(keyOf(f), f.value); });
  }
  const html = V[view](), sub = !MAIN.includes(view); if (!same && MAIN.includes(shown)) before = shown;
  app.className = same ? motion : 'page'; motion = '';
  app.innerHTML = (sub ? `<button class="back" data-a="nav" data-v="${before}">${icon('back')}Back</button>` : '') + html; shown = view;
  meters().forEach(([e, k, get, set]) => glide(e, was.get(k) ?? 0, get(), set));
  app.querySelectorAll('details').forEach(d => { d.open = open.has(d.dataset.keep); });
  app.querySelectorAll(FIELDS).forEach(f => { if (f.tagName === 'SELECT') f.dataset.was = f.value; });
  app.querySelectorAll(FIELDS).forEach(f => { const v = typed.get(keyOf(f)); if (v !== undefined) f.value = v; });
  if (focus) { const el = [...app.querySelectorAll('input,select,button,summary')].find(e => keyOf(e) === focus); if (el) el.focus({ preventScroll: true }); }
  if (popKey) { const el = [...app.querySelectorAll('input[type=checkbox]')].find(e => keyOf(e) === popKey); if (el) el.classList.add('pop'); popKey = ''; }
  $('tabs').style.setProperty('--at', Math.max(0, MAIN.indexOf(view))); $('tabs').classList.toggle('none', !MAIN.includes(view)); $('gear').hidden = view === 'more';
  suggest();
  document.querySelectorAll('#tabs button[data-v]').forEach(b => { const on = b.dataset.v === view; b.classList.toggle('on', on); on ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'); });
}
/** Which way the next screen should move: 'page' for a new screen, 'next' or 'prev' inside one. */
let motion = '', popKey = '', before = 'dash';
const calm = matchMedia('(prefers-reduced-motion: reduce)'), MAIN = ['dash', 'plan', 'shop', 'budget', 'fit'];
/** Let bars and rings glide from their old value to the new one. */
function glide(el, from, to, set) {
  if (calm.matches || Math.abs(from - to) < .5) return; const t0 = performance.now(), ms = 850; set(from);
  const step = t => { if (!el.isConnected) return; const k = Math.min(1, Math.max(0, (t - t0) / ms)); set(from + (to - from) * (1 - (1 - k) ** 4)); if (k < 1) requestAnimationFrame(step); }; requestAnimationFrame(step);
}
const meters = () => [...app.querySelectorAll('[data-bar]')].map(e => [e, 'b' + e.dataset.bar, () => +e.style.getPropertyValue('--p'), v => e.style.setProperty('--p', v)]).concat([...app.querySelectorAll('progress')].map(e => [e, 'p' + e.getAttribute('aria-label'), () => e.value, v => { e.value = v; }]));
const render = () => { if (!queued) { queued = true; setTimeout(paint, 0); } };
window.addEventListener('mousedown', () => { pressing = true; }, true);
const release = () => setTimeout(() => { pressing = false; if (dirty) paint(); }, 0);
['mouseup', 'dragend', 'blur'].forEach(t => window.addEventListener(t, e => { if (t !== 'blur' || e.target === window) release(); }, true));
window.addEventListener('keydown', () => { pressing = false; }, true);

/* ---------- actions ---------- */
const num = (v, min = 0) => { const n = parseFloat(v); return isFinite(n) && n >= min && n <= 1e7 ? n : null; };
const download = (text, type, name) => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); };
const go = v => { view = v; render(); window.scrollTo(0, 0); };
const act = {
  nav: d => go(d.v),
  day: d => { vd += +d.n; motion = +d.n > 0 ? 'next' : 'prev'; render(); },
  goday: d => { vd = +d.i; motion = 'next'; go('plan'); },
  install: async () => { if (!deferred) return; deferred.prompt(); await deferred.userChoice; deferred = null; render(); },
  good: d => edit(() => { itemOf(S, d.id).got = today(); }, 'OK, kept in your pantry.'),
  toss: d => spend(() => { itemOf(S, d.id).have = 0; }, 'Removed from your pantry.'),
  more: () => edit(() => { S.meals.push(...moreMeals().filter(m => !S.meals.some(x => x.id === m.id) && m.ing.every(g => itemOf(S, g.item)))); }, 'Recipes added. Create a plan to use them.'),
  ate: d => edit(() => { (d.k ? [[+d.i, d.k]] : pending(S, today())).forEach(([i, k]) => setDone(S, i, k, true, today())); }, 'Marked as eaten and added to your food log.'),
  skip: d => edit(() => { (d.k ? [[+d.i, d.k]] : pending(S, today())).forEach(([i, k]) => { S.days[i].skip[k] = true; }); }, 'Marked as not eaten.'),
  had: d => edit(() => { S.items.forEach(x => { if (!d.id || x.id === d.id) x.owed = 0; }); }, 'OK, no cost added.'),
  unswap: () => edit(() => { swaps.forEach(c => { const d = S.days[c.day]; if (d && d[c.slot] === c.to && !d.done[c.slot] && mealOf(S, c.from)) d[c.slot] = c.from; }); swaps = []; }, 'Your meals are back. The purchase is kept.'),
  hush: () => { $('toast').hidden = true; undoTo = null; },
  undo: () => { if (!undoTo) return; S = JSON.parse(undoTo); undoTo = null; $('toast').hidden = true; save(); },
  auto: d => edit(() => {
    const g = goals(S, today()), r = autoPlan(S, today(), d.m || mode, g.ok ? { p: g.p, kcal: g.kcal } : {});
    return (r.changed ? `${r.changed} meals changed. ` : 'No better plan found with your recipes. ') + verdict(totals(S, today())) + (r.fits ? '' : '. Add cheaper recipes or raise the budget.');
  }),
  xbuy: d => spend(() => buyExtra(S, d.id, today()), 'Bought and added to expenses.'),
  gdel: d => edit(() => { S.extras = S.extras.filter(x => x.id !== d.id); }, 'Item deleted.'),
  xdel: d => edit(() => deleteExpense(S, d.id), 'Expense deleted.'),
  mdel: d => edit(() => { S.meals = S.meals.filter(m => m.id !== d.id); S.days.forEach(x => SLOTS.forEach(([k]) => { if (x[k] === d.id) x[k] = ''; })); }, 'Recipe deleted and removed from the plan.'),
  ingdel: d => edit(() => { mealOf(S, d.id).ing.splice(+d.n, 1); }, 'Ingredient removed.'),
  idel: d => edit(() => { S.items = S.items.filter(x => x.id !== d.id); S.meals.forEach(m => { m.ing = m.ing.filter(g => g.item !== d.id); }); }, 'Ingredient deleted, including from recipes.'),
  export: () => { S.backup = today(); download(JSON.stringify(S, null, 2), 'application/json', `mealprep-backup-${today()}.json`); save(); },
  csv: () => download(toCSV(S), 'text/csv', `mealprep-expenses-${today()}.csv`),
  share: async () => {
    const list = shopping(S, today(), hz, true), rows = [...list.map(l => `☐ ${fullName(l.item)}: ${qty(l.packs * l.item.pack)} ${l.item.unit} (≈ ${peso(l.cost)})`), ...S.extras.filter(x => !x.bought).map(x => `☐ ${x.name} ${x.qty} (≈ ${peso(x.cost)})`)];
    if (!rows.length) return toast('The list is empty.');
    const text = 'Grocery list\n' + rows.join('\n');
    try { if (navigator.share) await navigator.share({ text }); else { await navigator.clipboard.writeText(text); toast('List copied.'); } } catch (e) { if (e.name !== 'AbortError') toast('Could not share the list.'); }
  },
  import: () => $('imp').click(),
  reset: () => { if (confirm('Erase ALL recipes, plans, groceries, expenses and history?')) edit(() => { S = fresh(today()); vd = 0; }, 'All data reset.'); },
  retry: () => location.reload()
};
const setNum = (o, k, v, min = 0, max = 1e7) => { const n = num(v, min); if (n === null || n > max) { toast('Please enter a valid number.'); render(); return; } o[k] = n; save(); };
const chg = {
  mode: (d, t) => { mode = t.value; },
  hz: (d, t) => { hz = +t.value; render(); },
  done: (d, t) => { setDone(S, +d.i, d.k, t.checked, today()); save(); },
  assign: (d, t) => { S.days[+d.i][d.k] = t.value; save(); },
  start: (d, t) => { if (isDate(t.value)) { S.start = t.value; vd = phase(S, today()).index; save(); } else render(); },
  mealf: (d, t) => { const m = mealOf(S, d.id); const v = t.value.trim().slice(0, d.f === 'desc' ? 1000 : 120); if (d.f === 'name' && !v) return render(); m[d.f] = v; save(); },
  ing: (d, t) => setNum(mealOf(S, d.id).ing[+d.n], 'qty', t.value),
  itemf: (d, t) => { const it = itemOf(S, d.id); if (d.f === 'name' || d.f === 'unit') { const v = t.value.trim(); if (!v) return render(); if (d.f === 'unit') { it.src = it.nsrc = 'you'; it.owed = 0; } it[d.f] = v.slice(0, d.f === 'unit' ? 20 : 120); return save(); } if (d.f === 'price' && num(t.value, .01) !== null && !priceOk(it, num(t.value), it.pack)) return render(); if (d.f !== 'have' && num(t.value, .01) !== null) { if (d.f === 'per') it.nsrc = 'you'; else { it.src = 'you'; it.pdate = today(); } } if (d.f === 'have') it.got = today(); setNum(it, d.f, t.value, d.f === 'pack' || d.f === 'per' ? 0.01 : 0); },
  own: (d, t) => { const o = mealOf(S, d.id).own; if (!t.value) { delete o[d.f]; return save(); } setNum(o, d.f, t.value, 0, 10000); },
  nut: (d, t) => { const n = itemOf(S, d.id).nut; itemOf(S, d.id).nsrc = 'you'; if (!t.value) { n[d.f] = null; return save(); } setNum(n, d.f, t.value, 0, 10000); },
  rice: (d, t) => setNum(S, 'rice', t.value, 20, 300),
  auto: (d, t) => { S.auto = t.checked; if (S.auto) spend(() => {}, 'Budget stretching is on.'); else save(); },
  brand: (d, t) => { itemOf(S, d.id).brand = t.value.trim().slice(0, 40); save(); },
  ricetype: (d, t) => { if (!RICE[t.value]) return; edit(() => { const it = itemOf(S, 'rice'), kilos = it.unit === 'g'; Object.assign(it, { type: t.value, brand: '', price: priceInfo('rice', t.value).price, pdate: '' }); if (kilos) { it.pack = 1000; it.src = 'start'; } }, 'Rice price updated.'); },
  keep: (d, t) => { if (!t.value) { itemOf(S, d.id).keep = null; return save(); } setNum(itemOf(S, d.id), 'keep', Math.round(t.value), 0, 365); },
  eggMax: (d, t) => { if (!t.value) { S.eggMax = null; return save(); } setNum(S, 'eggMax', t.value, 0, 50); },
  naMax: (d, t) => { if (!t.value) { S.naMax = null; return save(); } setNum(S, 'naMax', t.value, 0, 20000); },
  season: (d, t) => { S.season = t.value === '' ? null : +t.value; save(); },
  fridge: (d, t) => { S.fridge = t.checked; save(); },
  budget: (d, t) => setNum(S, 'budget', t.value),
  target: (d, t) => setNum(S, 'target', t.value, 0, 500),
  people: (d, t) => setNum(S, 'people', Math.round(t.value), 1, 20),
  limit: (d, t) => { if (!t.value) { delete S.limits[d.k]; return save(); } setNum(S.limits, d.k, t.value); }
};
const sub = {
  setbudget: f => { const n = num(f.get('budget'), 1); if (n === null) return false; edit(() => { S.budget = n; }, 'Budget set.'); },
  buy: (f, d) => { const p = num(f.get('packs'), 0.01), a = num(f.get('amt')); if (p === null || a === null) return false; const it = itemOf(S, d.id), name = fullName(it), diff = round2(a - p * it.price); if (!priceOk(it, a, round2(p * it.pack))) return false; spend(() => buyItem(S, d.id, p, a, today()), `${name}: ${Math.abs(diff) < .5 ? 'paid as expected.' : `${peso(Math.abs(diff))} ${diff > 0 ? 'more' : 'less'} than expected.`}`); },
  gadd: f => { const cost = num(f.get('cost')), name = f.get('name').trim(); if (!name || cost === null) return false; S.extras.push({ id: uid(), name, qty: f.get('qty').trim(), cost, bought: false }); save(); },
  xadd: f => { const amt = num(f.get('amt'), 0.01), desc = f.get('desc').trim(); if (!desc || amt === null || !isDate(f.get('date'))) return false; spend(() => { S.expenses.push({ id: uid(), date: f.get('date'), desc, amt, cat: f.get('cat') }); }, 'Expense added.'); },
  madd: (f, d) => { const name = f.get('name').trim(); if (!name) return false; const id = uid(); S.meals.push({ id, slot: d.slot, name, desc: '', own: {}, ing: [] }); save(); toast('Recipe added. Open it to add ingredients.'); },
  ingadd: (f, d) => { const q = num(f.get('qty'), 0.01), item = f.get('item'); if (q === null || !itemOf(S, item)) return false; mealOf(S, d.id).ing.push({ item, qty: q }); save(); },
  iadd: f => { const pack = num(f.get('pack'), 0.01), price = num(f.get('price')), name = f.get('name').trim(), unit = f.get('unit').trim(); if (!name || !unit || pack === null || price === null) return false; S.items.push({ id: uid(), name, unit, pack, price, keep: null, got: '', have: 0, owed: 0, per: /^(g|ml|gram|grams)$/i.test(unit) ? 100 : 1, nut: { kcal: null, p: null, f: null, c: null, na: null }, src: 'you', pdate: today(), nsrc: 'you', brand: '', type: '' }); toast('Added. Open it to fill in its nutrition.'); save(); },
  cycle: f => { const len = num(f.get('len'), 1), budget = num(f.get('budget')), start = f.get('start'); if (len === null || len > MAX_DAYS || budget === null || !isDate(start)) return false; edit(() => { newCycle(S, { start, len, budget }); vd = phase(S, today()).index; }, 'New plan started.'); }
};
document.addEventListener('click', e => { const a = e.target.closest('[data-a]'); if (a && act[a.dataset.a] && (S || a.dataset.a === 'retry')) act[a.dataset.a](a.dataset); });
document.addEventListener('change', e => { const t = e.target; if (!S) return; if (t.id === 'imp') return importFile(t); if (t.type === 'checkbox') popKey = keyOf(t); if (t.dataset.c && chg[t.dataset.c]) chg[t.dataset.c](t.dataset, t); });
document.addEventListener('submit', e => {
  e.preventDefault(); const f = e.target, h = sub[f.dataset.s]; if (!h || !S) return;
  if (h(new FormData(f), f.dataset) !== false) { f.reset(); f.querySelectorAll('select').forEach(s => { s.value = s.dataset.was; }); }
});
function importFile(inp) {
  const file = inp.files[0]; if (!file) return;
  file.text().then(txt => {
    let o = null; try { o = clean(JSON.parse(txt)); } catch { /* handled below */ }
    if (!o) return toast('That file is not a valid Meal Prep backup. Nothing was changed.');
    if (confirm('Replace all current data with this backup?')) edit(() => { S = o; vd = phase(S, today()).index; }, 'Backup restored.');
  }).catch(() => toast('Could not read that file.'));
  inp.value = '';
}

/* ---------- start ---------- */
async function load() {
  let raw;
  try { raw = await dbGet('state'); } catch {
    // Never replace data that could not be read.
    app.innerHTML = '<h1>Could not open your saved data</h1><p>Nothing was changed. Close other tabs of this app and try again. Private browsing can also block storage.</p><button class="p" data-a="retry">Try again</button>';
    return;
  }
  const first = !S, ok = clean(raw);
  if (raw && !ok) { try { await dbSet('recovery-' + today(), raw); } catch { /* the download below is the fallback */ } download(JSON.stringify(raw), 'application/json', 'mealprep-damaged-data.json'); }
  if (raw && ok && raw.v !== 4) { try { await dbSet('backup-v' + (raw.v || 1), raw); } catch { return toast('Could not back up your old data, so it was not upgraded.'); } }
  S = ok || fresh(today()); const sample = ok && isSample(S); if (sample) emptySample(S, today());
  if (first) vd = phase(S, today()).index;
  if (!raw || !ok || raw.v !== 4 || sample) save(); else render();
  if (raw && !ok) toast('Saved data was damaged. A copy was downloaded and a new plan was started.');
}
// Wait for every script (including fitui.js) before the first screen is drawn.
document.addEventListener('DOMContentLoaded', () => { load(); if (tabs) tabs.onmessage = load; });
let lastDay = today();
document.addEventListener('visibilitychange', () => { if (!document.hidden && S && today() !== lastDay) { lastDay = today(); vd = phase(S, lastDay).index; render(); } });
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => { });
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => { });
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferred = e; render(); });
