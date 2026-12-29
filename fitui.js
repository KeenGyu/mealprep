'use strict';
/* Fitness screens. Calculations live in fit.js; shared helpers come from app.js. */
let ft = 'today', fd = today(), range = 90;
const r0 = n => Math.round(n).toLocaleString('en-US'), r1 = n => (Math.round(n * 10) / 10).toFixed(1);
const signed = (n, u) => (n > 0 ? '+' : n < 0 ? '−' : '') + r1(Math.abs(n)) + ' ' + u;
const bar = (label, v, goal, unit) => `<div class="mbar"><span>${label}</span><span><b>${r0(v)}</b>${goal ? ` of ${r0(goal)}` : ''} ${unit}</span><progress max="100" value="${goal ? Math.min(100, v / goal * 100) : 0}" aria-label="${label}"></progress></div>`;
const macroBars = (f, g) => bar('Calories', f.kcal, g.ok && g.kcal, 'kcal') + bar('Protein', f.p, g.ok ? g.p : S.target || 0, 'g') + bar('Carbs', f.c, g.ok && g.c, 'g') + bar('Fat', f.f, g.ok && g.f, 'g') + bar('Sodium', f.na, S.naMax, 'mg');
const saltText = f => (S.naMax !== null && f.na > S.naMax ? `<p class="warn">Sodium is over your ${r0(S.naMax)} mg limit.</p>` : '') + (f.list.length && (f.naPart || S.season === null) ? `<p class="muted">Real sodium is probably higher: ${f.naPart ? 'some foods have no sodium value' : ''}${f.naPart && S.season === null ? ', and ' : ''}${S.season === null ? 'salt and sauces you add aren’t counted' : ''}.</p>` : '');
const leftText = (f, g) => { const n = g.kcal - f.kcal; return n >= 0 ? `${r0(n)} kcal left` : `${r0(-n)} kcal above your goal`; };

/** Fitness summary for the Home screen. */
function fitCard() {
  const now = today(), g = goals(S, now), f = dayFood(S, now), r = dayRec(S, now), min = S.workouts.filter(w => w.date === now && w.type === 'cardio').reduce((t, w) => t + w.min, 0), lifts = S.workouts.filter(w => w.date === now && w.type === 'strength').length, pct = g.ok ? f.kcal / g.kcal * 100 : 0;
  return `<section class="card fitcard w7 ${g.setup ? '' : 'on'}"><img class="athlete" src="athlete.webp" width="404" height="338" alt=""><h3><span>${icon('lift')}Fitness today</span><button class="lnk" data-a="ft" data-t="today">View details →</button></h3>
  ${g.setup ? `<p style="max-width:56%">${esc(g.why)}</p><button class="p" data-a="ft" data-t="goal">Set up my goals</button>` : `<div class="fitline">${g.ok ? `<div class="ring" data-bar="ring" style="--p:${Math.min(100, pct)}" role="img" aria-label="${r0(pct)}% of today’s calorie goal"><div><b>${r0(pct)}%</b><small>of calories</small></div></div>` : `<p class="muted" style="max-width:56%">${esc(g.why)}</p>`}
  <div class="trio"><div><b>${r0(f.kcal)}</b><small>${g.ok ? `of ${r0(g.kcal)} kcal` : 'kcal eaten'}</small></div><div><b>${r0(f.p)} g</b><small>${g.ok ? `of ${g.p} g protein` : 'protein'}</small></div><div><b>${min ? min + ' min' : lifts ? lifts + (lifts > 1 ? ' lifts' : ' lift') : r.steps ? r0(r.steps) : '0 min'}</b><small>${min || lifts || !r.steps ? 'workout' : 'steps'}</small></div></div></div>`}</section>`;
}

/* ---------- weight chart ---------- */
let plot = null;
function weightChart() {
  const now = today(), all = trend(S.body), pts = range ? all.filter(p => dayDiff(now, p.date) < range) : all; plot = null;
  if (pts.length < 2) return empty('Log your weight on two different days to see your chart.');
  const goal = S.profile.goalKg, vals = pts.flatMap(p => p.kg === null ? [p.trend] : [p.kg, p.trend]);
  let lo = Math.min(...vals), hi = Math.max(...vals); const near = goal && goal > lo - 6 && goal < hi + 6; if (near) { lo = Math.min(lo, goal); hi = Math.max(hi, goal); }
  const step = [.5, 1, 2, 5, 10, 20, 50, 100].find(s => (hi - lo) / s <= 4) || 100; lo = Math.floor((lo - step * .2) / step) * step; hi = Math.ceil((hi + step * .2) / step) * step;
  const W = 340, H = 200, L = 36, R = 10, T = 10, B = 24, span = dayDiff(pts[pts.length - 1].date, pts[0].date);
  const x = p => L + dayDiff(p.date, pts[0].date) / span * (W - L - R), y = v => T + (hi - v) / (hi - lo) * (H - T - B);
  const ticks = []; for (let v = lo; v <= hi + 1e-9; v += step) ticks.push(v);
  plot = { pts, x, y, W };
  const short = d => new Date(d + 'T00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  return `<div class="card chart"><div class="legend"><span><i class="ln"></i>Trend</span><span><i class="dt"></i>Weigh-in</span>${near ? `<span><i class="gl2"></i>Goal ${r1(goal)} kg</span>` : ''}</div>
  <svg id="wchart" viewBox="0 0 ${W} ${H}" role="img" tabindex="0" aria-label="Weight in kilograms from ${short(pts[0].date)} to ${short(pts[pts.length - 1].date)}. Trend went from ${r1(pts[0].trend)} to ${r1(pts[pts.length - 1].trend)}. Values are in the table below.">
  ${ticks.map(v => `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" class="grid1"/><text x="${L - 6}" y="${y(v) + 3.5}" text-anchor="end">${step < 1 ? r1(v) : v}</text>`).join('')}
  <text x="${L}" y="${H - 6}">${short(pts[0].date)}</text><text x="${W - R}" y="${H - 6}" text-anchor="end">${short(pts[pts.length - 1].date)}</text>
  ${near ? `<line x1="${L}" x2="${W - R}" y1="${y(goal)}" y2="${y(goal)}" class="goal"/>` : ''}
  <polyline points="${pts.map(p => `${x(p).toFixed(1)},${y(p.trend).toFixed(1)}`).join(' ')}" class="tl"/>
  ${pts.filter(p => p.kg !== null).map(p => `<circle cx="${x(p).toFixed(1)}" cy="${y(p.kg).toFixed(1)}" r="${pts.length > 120 ? 2 : 3.5}" class="pt"/>`).join('')}
  <line id="cross" y1="${T}" y2="${H - B}" hidden class="cross"/></svg><p id="wtip" class="muted" aria-live="polite">Touch the chart or use the arrow keys to see a day.</p></div>`;
}
function pointAt(n) {
  if (!plot || !$('cross')) return; const p = plot.pts[plot.at = clamp(n, 0, plot.pts.length - 1)], c = $('cross');
  c.setAttribute('x1', plot.x(p)); c.setAttribute('x2', plot.x(p)); c.removeAttribute('hidden');
  $('wtip').textContent = `${nice(p.date)}: trend ${r1(p.trend)} kg${p.kg === null ? ' (no weigh-in)' : `, weighed ${r1(p.kg)} kg`}`;
}
const chartMove = e => {
  const s = e.target.closest && e.target.closest('#wchart'); if (!s || !plot) return;
  const b = s.getBoundingClientRect(), px = (e.clientX - b.left) / b.width * plot.W; let best = 0;
  plot.pts.forEach((p, i) => { if (Math.abs(plot.x(p) - px) < Math.abs(plot.x(plot.pts[best]) - px)) best = i; }); pointAt(best);
};
document.addEventListener('pointermove', chartMove); document.addEventListener('pointerdown', chartMove);
document.addEventListener('keydown', e => { if (e.target.id !== 'wchart' || !plot || !['ArrowLeft', 'ArrowRight'].includes(e.key)) return; e.preventDefault(); pointAt((plot.at === undefined ? plot.pts.length : plot.at) + (e.key === 'ArrowLeft' ? -1 : 1)); });

/* ---------- the four fitness sections ---------- */
const F = {
  today() {
    const now = today(); if (fd > now) fd = now;
    const g = goals(S, now), f = dayFood(S, fd), r = dayRec(S, fd), seen = new Set();
    const recent = [...S.food].reverse().filter(x => { const k = x.name + x.kcal; if (seen.has(k) || x.part) return false; seen.add(k); return true; }).slice(0, 6);
    return `<div class="nav"><button data-a="fday" data-n="-1">‹ Prev</button><b>${fd === now ? 'Today' : nice(fd)}</b><button data-a="fday" data-n="1" ${fd === now ? 'disabled' : ''}>Next ›</button></div>
    <div class="card">${macroBars(f, g)}<p class="muted">${g.ok ? leftText(f, g) : esc(g.why)}</p>${f.part ? '<p class="warn">Some foods have missing nutrition values, so the real total is higher.</p>' : ''}${saltText(f)}</div>
    <h2>Food</h2>${f.list.length ? `<div class="card">${f.list.map(x => `<div class="ex"><div><b>${esc(x.name)}</b><div class="muted">${r0(x.kcal)} kcal · ${r1(x.p)} g protein</div></div><button class="x" data-a="fooddel" data-id="${x.id}" aria-label="Delete ${esc(x.name)}">✕</button></div>`).join('')}</div>` : empty('Nothing logged. Meals you mark as eaten in your plan appear here automatically.')}
    <form data-s="foodpick" class="row"><select name="food" aria-label="Food">${options(FOODS.map((x, i) => [i, `${x.name} (${x.kcal} kcal per 100 g)`]))}</select><input name="g" type="number" min="1" max="5000" step="any" inputmode="decimal" placeholder="Grams" aria-label="Grams" required><button class="p">Add food</button></form>
    ${recent.length ? `<p class="muted">Add again:</p><div class="row">${recent.map(x => `<button class="chipb" data-a="foodagain" data-id="${x.id}">${esc(x.name)} · ${r0(x.kcal)} kcal</button>`).join('')}</div>` : ''}
    <details data-keep="label"><summary>Enter from a label or eating out</summary><form data-s="foodown" class="row"><input name="name" placeholder="Food" aria-label="Food" required maxlength="80">
    ${[['kcal', 'Calories', 'required'], ['p', 'Protein (g)', ''], ['c', 'Carbs (g)', ''], ['f', 'Fat (g)', ''], ['na', 'Sodium (mg)', '']].map(([n, l, q]) => `<input name="${n}" type="number" min="0" max="10000" step="any" inputmode="decimal" placeholder="${l}" aria-label="${l}" ${q}>`).join('')}
    <input name="cost" type="number" min="0" step="any" inputmode="decimal" placeholder="₱ cost (optional)" aria-label="Cost, optional"><button class="p">Add</button></form><p class="muted">A cost is also recorded in your budget under Eating out.</p></details>
    <label class="chk card"><input type="checkbox" data-c="complete" ${r.complete ? 'checked' : ''}> I logged everything I ate this day</label>
    <h2>Water, sleep and steps</h2><div class="card"><div class="pr"><span>Water<small>${r0(r.water)} ml</small></span><span><button data-a="water" data-n="-250" aria-label="Remove 250 ml of water" ${r.water ? '' : 'disabled'}>−</button> <button data-a="water" data-n="250">+ 250 ml</button></span></div>
    <label class="pr"><span>Sleep</span><span>${nInput('data-c="dayf" data-f="sleep" max="24" class="sm"', r.sleep || '', 'Hours of sleep')} hours</span></label>
    <label class="pr"><span>Steps</span><span>${nInput('data-c="dayf" data-f="steps" max="200000" class="sm"', r.steps || '', 'Steps')}</span></label></div>`;
  },
  body() {
    const now = today(), kg = currentKg(S), cm = latest(S, 'height'), P = S.profile, age = ageOn(P.birth, now), adult = age === null || age >= 18, w = latest(S, 'waist'), b = bmi(kg, cm), wk = weeklyRate(S.body, now);
    const fat = adult ? navyFat(P.sex, cm, w, latest(S, 'neck'), latest(S, 'hip')) : null, eta = goalDate(S, now), all = byDate(S.body), first = all.find(x => x.kg);
    const change = MEASURES.filter(([k]) => (S.tape || k === 'kg' || k === 'height') && all.filter(x => x[k]).length > 1).map(([k, l, u]) => { const v = all.filter(x => x[k]); return [l, v[0][k], v[v.length - 1][k], u]; });
    // Weight is all that is needed. Height is asked once (or while still growing); tape measurements only if turned on.
    const ask = MEASURES.filter(([k]) => k === 'kg' || (k === 'height' ? !cm || !adult : S.tape));
    return `<h2>${S.tape ? 'Log measurements' : 'Log your weight'}</h2><form data-s="body" class="card"><div class="fgrid"><label class="muted">Date<input name="date" type="date" value="${now}" max="${now}" required></label>${ask.map(([k, l, u, lo, hi]) => `<label class="muted">${l} (${u})<input name="${k}" type="number" min="${lo}" max="${hi}" step="any" inputmode="decimal" ${k === 'kg' && !S.tape ? 'required' : ''}></label>`).join('')}</div>
    <button class="p wide">Save</button><p class="muted">${S.tape ? 'Fill in only what you measured. ' : ''}Weigh at the same time of day, at least 3 times a week. Daily jumps are mostly water, so follow the trend.</p></form>
    <div class="grid">${card('Weight trend', kg ? r1(kg) + ' kg' : '—', '', first && all.filter(x => x.kg).length > 1 ? signed(kg - first.kg, 'kg since you started') : '')}
    ${card('Pace', wk === null ? '—' : signed(wk, 'kg'), '', wk === null ? 'needs 4 weigh-ins over 2 weeks' : 'per week, last 4 weeks')}
    ${card('BMI', b ? r1(b) : '—', '', !b ? 'needs weight and height' : adult ? 'WHO: ' + bmiClass(b) + (b >= 27.5 ? '. High risk for many Asian adults' : b >= 23 ? '. Raised risk for many Asian adults' : '') : 'adult ranges do not apply under 18')}
    ${!S.tape ? '' : card('Waist ÷ height', w && cm ? (w / cm).toFixed(2) : '—', '', w && cm ? (adult ? whtrClass(w / cm) : '') : 'needs waist and height')}
    ${!S.tape ? '' : card('Body fat', fat ? '≈ ' + r0(fat) + '%' : '—', '', fat ? 'rough tape-measure estimate' : `needs sex, height, waist, neck${P.sex === 'f' ? ', hips' : ''}`)}
    ${card('Goal date', eta ? nice(eta) + ', ' + eta.slice(0, 4) : '—', '', eta ? 'if your recent pace continues' : 'needs a goal weight and a pace toward it')}</div>
    ${b && adult ? '<p class="muted">For many Asian adults, health risk starts to rise from a BMI of 23 and is high from 27.5. BMI can’t tell muscle from fat.</p>' : ''}
    <h2>Weight</h2><div class="row"><select data-c="range" aria-label="Chart period">${options([[30, 'Last 30 days'], [90, 'Last 90 days'], [365, 'Last year'], [0, 'All time']], range)}</select></div>${weightChart()}
    ${change.length ? `<h2>Change since first entry</h2><div class="card">${change.map(([l, a, z, u]) => `<div class="pr"><span>${l}</span><span>${r1(a)} → <b>${r1(z)}</b> ${u} (${signed(z - a, u)})</span></div>`).join('')}</div>` : ''}
    ${all.length ? `<details data-keep="blog"><summary>All entries (${all.length})</summary><div class="card">${all.reverse().map(x => `<div class="ex"><div><b>${nice(x.date)}, ${x.date.slice(0, 4)}</b><div class="muted">${MEASURES.filter(([k]) => x[k]).map(([k, l, u]) => `${l} ${r1(x[k])} ${u}`).join(' · ')}</div></div><button class="x" data-a="bodydel" data-id="${x.date}" aria-label="Delete entry for ${x.date}">✕</button></div>`).join('')}</div></details>` : ''}`;
  },
  train() {
    const now = today(), rec = records(S), names = [...new Set(['Push-up', 'Squat', 'Bench press', 'Deadlift', 'Overhead press', 'Row', 'Pull-up', 'Lunge', ...rec.map(r => r.name)])], log = byDate(S.workouts).reverse(), mins = weekCardio(S, now), sd = weekStrengthDays(S, now);
    const line = w => w.type === 'cardio' ? `${w.min} min${w.hard ? ' · vigorous' : ''}` : `${w.sets} × ${w.reps}${w.kg ? ` at ${qty(w.kg)} kg` : ' bodyweight'}`;
    return `<h2>Log strength</h2><form data-s="lift" class="card"><div class="fgrid"><label class="muted">Exercise<input name="name" list="exs" required maxlength="60"></label><label class="muted">Date<input name="date" type="date" value="${now}" max="${now}" required></label>
    <label class="muted">Weight (kg)<input name="kg" type="number" min="0" max="1000" step="any" inputmode="decimal" placeholder="0 = bodyweight"></label><label class="muted">Reps<input name="reps" type="number" min="1" max="1000" step="1" inputmode="numeric" required></label><label class="muted">Sets<input name="sets" type="number" min="1" max="50" step="1" inputmode="numeric" value="3" required></label></div>
    <datalist id="exs">${names.map(n => `<option value="${esc(n)}">`).join('')}</datalist><p class="muted" id="prev"></p><button class="p wide">Save</button></form>
    <h2>Log cardio</h2><form data-s="cardio" class="card"><div class="fgrid"><label class="muted">Activity<input name="name" required maxlength="60" placeholder="Walking, jogging…"></label><label class="muted">Minutes<input name="min" type="number" min="1" max="1440" step="1" inputmode="numeric" required></label><label class="muted">Date<input name="date" type="date" value="${now}" max="${now}" required></label>
    <label class="muted">Effort<select name="hard"><option value="">Moderate (can talk)</option><option value="1">Vigorous (hard to talk)</option></select></label></div><button class="p wide">Save</button></form>
    <h2>Last 7 days</h2><div class="card">${bar('Cardio', mins, 150, 'min')}${bar('Strength', sd, 2, 'days')}<p class="muted">The usual adult guideline is 150 minutes of moderate activity plus 2 strength days a week. Vigorous minutes count double.</p></div>
    ${rec.length ? `<h2>Personal records</h2><div class="card">${rec.map(r => `<div class="pr"><span>${esc(r.name)}<small>Last: ${line(r.last)}, ${nice(r.last.date)}</small></span><span>${r.kg ? `<b>${qty(r.kg)} kg</b>${r.rm ? `<small>est. 1-rep max ${r1(r.rm)} kg</small>` : ''}` : `<b>${r.reps} reps</b>`}</span></div>`).join('')}</div>` : ''}
    <h2>History</h2>${log.length ? `<div class="card">${log.slice(0, 50).map(w => `<div class="ex"><div><b>${esc(w.name)}</b><div class="muted">${nice(w.date)} · ${line(w)}</div></div><button class="x" data-a="wdel" data-id="${w.id}" aria-label="Delete ${esc(w.name)}">✕</button></div>`).join('')}</div>` : empty('No workouts yet.')}`;
  },
  goal() {
    const now = today(), P = S.profile, g = goals(S, now), a = g.ok ? adaptive(S, now, g.formula) : null, kg = currentKg(S), cm = latest(S, 'height');
    return `<form data-s="profile" class="card"><div class="fgrid"><label class="muted">Sex (used by the formulas)<select name="sex" required>${options([['', 'Choose'], ['m', 'Male'], ['f', 'Female']], P.sex)}</select></label><label class="muted">Birth date<input name="birth" type="date" max="${now}" value="${P.birth}" required></label>
    <label class="muted">Height (cm)<input name="height" type="number" min="90" max="250" step="any" inputmode="decimal" value="${cm || ''}" required></label><label class="muted">Weight today (kg)<input name="kg" type="number" min="20" max="400" step="any" inputmode="decimal" placeholder="${kg ? 'trend ' + r1(kg) : ''}" ${kg ? '' : 'required'}></label>
    <label class="muted">Activity<select name="activity">${options(ACTIVITY, P.activity)}</select></label><label class="muted full">The look you want<select name="look" required>${options([['', 'Choose'], ...LOOKS.map(x => [x[0], x[1]])], P.look)}</select></label>
    <label class="muted">Target weight (kg, optional)<input name="goalKg" type="number" min="20" max="400" step="any" inputmode="decimal" value="${P.goalKg || ''}"></label><label class="muted">Pace<select name="rate">${options([[.25, '0.25 kg a week (gentle)'], [.5, '0.5 kg a week'], [.75, '0.75 kg a week'], [1, '1 kg a week (fastest)']], P.rate)}</select></label></div>
    <div id="sugg" class="sugg" aria-live="polite"></div>
    <details data-keep="ownp"><summary>Use my own protein number instead</summary><label class="muted">Protein (g a day). Leave empty to use the suggestion.<input name="ownP" type="number" min="30" max="350" step="1" inputmode="numeric" value="${P.ownP || ''}"></label></details>
    <label class="chk"><input type="checkbox" name="care" ${P.care ? 'checked' : ''}> I’m pregnant, breastfeeding, or under medical or eating-disorder care</label><button class="p wide">Save my goals</button></form>
    ${g.ok ? `<div class="grid">${card('Daily calories', '≈ ' + r0(g.kcal), '', 'kcal, estimate')}${card('Protein', g.p + ' g', '', P.ownP ? `your number; suggested ${g.sug.g} g` : 'suggested for you')}${card('Carbs', g.c + ' g')}${card('Fat', g.f + ' g')}</div>
    ${g.notes.map(n => `<div class="card alert">${esc(n)}</div>`).join('')}
    <div class="card"><h3>How this was worked out</h3><div class="pr"><span>Energy used at rest</span><span>${r0(g.bmr)} kcal</span></div><div class="pr"><span>${P.tdee ? 'Daily use, from your own logs' : 'Daily use, with activity'}</span><span>${r0(g.tdee)} kcal${P.tdee ? '' : `<small>could be about ${r0(g.tdee * .9)}–${r0(g.tdee * 1.1)}</small>`}</span></div><div class="pr"><span>Expected change</span><span>${signed(g.rate, 'kg a week').replace(r1(Math.abs(g.rate)), Math.abs(g.rate).toFixed(2))}</span></div>
    <p class="muted">This is an estimate, not a measurement or medical advice. In studies, the resting-energy formula was within 10% for about 7 to 8 in 10 people, and the activity level adds more uncertainty. We found no test of it on healthy Filipino adults. Trust your weight trend after 2–3 weeks over this number.</p><button data-a="fitplan">Make a meal plan for this goal</button></div>
    <div class="card"><h3>Your real daily calorie use</h3>${a.tdee ? `<p>From ${a.days} fully logged days: about <b>${r0(a.tdee)} kcal</b> a day, give or take a few hundred. You ate about ${r0(a.eaten)} kcal while your weight changed ${signed(a.rate, 'kg a week')}.</p>${a.low ? '<p class="warn">This is well below the formula. The usual reason is food that wasn’t logged, not a slow metabolism. Check your log first.</p>' : ''}${a.use !== a.tdee ? '<p class="muted">To be safe, the goal moves by at most 10% at a time.</p>' : ''}<button class="p" data-a="usetdee" data-n="${a.use}" data-low="${a.low ? 1 : ''}">Use ${r0(a.use)} kcal</button>` : `<p class="muted">After about 3–4 weeks of logging, the app can work this out from your food and weight. ${esc(a.why)}</p>`}${P.tdee ? ' <button data-a="usetdee" data-n="0">Go back to the formula</button>' : ''}</div>` : `<div class="card alert">${esc(g.why)}</div>`}`;
  }
};
/** Fills the suggestion box from what is typed so far, before anything is saved. */
function suggest() {
  const box = $('sugg'), form = box && box.closest('form'); if (!box) return;
  const v = n => form.elements[n].value, now = today(), height = +v('height') || latest(S, 'height'), typed = +v('kg'), kg = typed || currentKg(S), goalKg = +v('goalKg') || 0, look = v('look'), care = form.elements.care.checked;
  const range = height >= 90 && height <= 250 ? `<p class="muted">Healthy weight for your height: about ${r0(18.5 * (height / 100) ** 2)}–${r0(24.9 * (height / 100) ** 2)} kg (BMI 18.5–24.9). For Asian adults, health risks can start rising from ${r0(23 * (height / 100) ** 2)} kg (BMI 23).</p>` : '';
  if (!look || !kg || !height || !v('sex') || !isDate(v('birth'))) { box.innerHTML = '<b>What you need each day</b><p class="muted">Fill in the boxes above and choose the look you want. The app will work out your calories and protein.</p>' + range; return; }
  const goal = goalFor(look, kg, goalKg), D = { ...S, body: [{ date: now, kg, height }], profile: { ...S.profile, sex: v('sex'), birth: v('birth'), activity: +v('activity'), rate: +v('rate'), goalKg, look, goal, care, gkg: 0, ownP: 0 } }, g = goals(D, now);
  box.innerHTML = !g.ok ? `<p>${esc(g.why)}</p>` : `<b>What you need each day</b><div class="need"><div><div class="fig">${r0(g.kcal)}</div><small>kcal</small></div><div><div class="fig">${g.sug.g} g</div><small>protein</small></div></div><p>${g.dir < 0 ? 'To lose weight' : g.dir > 0 ? 'To gain weight' : 'To stay about the same weight'}: your body uses about ${r0(g.tdee)} kcal a day, so eat ${Math.abs(g.kcal - g.tdee) < 30 ? 'about the same' : `about ${r0(Math.abs(g.kcal - g.tdee))} ${g.kcal < g.tdee ? 'less' : 'more'}`}.</p><p class="muted">Both are estimates. A sensible protein range is ${g.sug.lo}–${g.sug.hi} g.</p><p class="muted">${esc(g.sug.why)}${look === 'muscle' || look === 'lean' ? ' Protein alone doesn’t build muscle: do strength training at least twice a week.' : ''}</p>${g.notes.map(n => `<p class="warn">${esc(n)}</p>`).join('')}${range}<p class="muted">If you have kidney disease, ask your doctor before eating more protein.</p>`;
}
document.addEventListener('input', e => { if (S && e.target.closest('form[data-s=profile]')) suggest(); });
let planning = false;
V.help = () => {
  const row = (i, t, x) => `<div class="goalrow"><span class="orb">${icon(i)}</span><div><b>${t}</b><p class="muted">${x}</p></div></div>`;
  return `<h1>How to use the app</h1><p class="muted">You only need the first two lists. Everything else is optional.</p>
  <h2>Every day</h2><div class="card">${row('bowl', 'Tick what you ate', 'On Home, tick each planned meal after eating it. Calories, protein and pantry update by themselves.')}${row('lift', 'Ate something else?', 'Go to Fitness, then Today, and add it under Food.')}${row('wallet', 'Bought other food?', 'Go to Budget and add it. The budget is only for food.')}</div>
  <h2>When you shop</h2><div class="card">${row('basket', 'Follow the list', 'Open Groceries. For each item, enter what you really paid, then tap Bought. This records the expense, so don’t add it again in Budget.')}${row('target', 'Paid more than expected?', 'If you’d go over budget, the app swaps some coming meals for cheaper ones. You can turn this off in Groceries.')}</div>
  <h2>Once a week</h2><div class="card">${row('chart', 'Weigh yourself', 'Go to Fitness, then Body. Look at the trend, not one day.')}${row('clock', 'Save a backup', 'Go to Settings, then Save backup. Your data is only on this device.')}</div>
  <h2>What each tab is for</h2><div class="card">${row('home', 'Home', 'What to do next, today’s meals and your progress.')}${row('bowl', 'Meals', 'Your meals for each day. Change any of them.')}${row('basket', 'Groceries', 'What to buy and what it should cost.')}${row('wallet', 'Budget', 'What you’ve spent and what’s left.')}${row('lift', 'Fitness', 'Food, weight, workouts and goals.')}</div>`;
};
V.fit = () => `<h1>Fitness</h1><div class="seg">${[['today', 'Today'], ['body', 'Body'], ['train', 'Training'], ['goal', 'Goals']].map(([k, l]) => `<button data-a="ft" data-t="${k}" class="${ft === k ? 'on' : ''}" aria-pressed="${ft === k}">${l}</button>`).join('')}</div><div class="pane">${F[ft]()}</div>`;
V.sources = () => {
  const link = (u, t) => `<li><a href="${u}" target="_blank" rel="noopener">${t}</a></li>`;
  return `<h1>About the numbers</h1><p class="muted">Researched December 28, 2026. Where the evidence is weak, this page says so. You can edit every number.</p>
  <h2>Prices</h2><div class="card"><p>✓ <b>Market prices</b> come straight from the Department of Agriculture’s report for public markets in ${esc(PRICE_DATA.name)}, dated ${nice(PRICE_DATA.asOf)}, ${PRICE_DATA.asOf.slice(0, 4)}. ${PRICE_DATA.area === 'Metro Cebu' ? 'The low and high also cover nearby Metro Cebu markets.' : 'The price is the middle one across the area’s markets, so your own market may differ.'} A place is offered only if it has a recent price for every basic ingredient.${elsewhere ? ' Your place isn’t listed, so these are only a starting point.' : ''}</p>
  <p>⚠ <b>Weaker prices:</b> chicken breast, tokwa, canned tuna and canned sardines are not in that report. They are estimates from store listings, some without a date. Enter what you really pay.</p>
  <p><b>Ivory rice</b> at ₱60/kg is what a shopper reported in Mandaue. Outside Metro Cebu the app uses the price of local premium rice instead. It matches the DA’s price there for local premium rice.</p>
  <ul class="s">${link('http://www.bantaypresyo.da.gov.ph/', 'DA Bantay Presyo: eggs, rice, monggo, vegetables, oil')}${link('https://xemco-cebu.com/product/century-tuna-155g/', 'Xemco Cebu: canned tuna ₱35, sardines ₱21')}${link('https://cebumyxxmarket.com/product/century-tuna-flakes-in-vegetable-oil-155g-canned-goods-48s/', 'Myxx Cebu: tuna ₱2,304 for 48 cans (₱48 each)')}${link('https://www.sunstar.com.ph/davao/business/davao-city-chicken-prices-fall-as-holiday-rush-ends', 'SunStar Davao, January 2026: boneless breast ₱387/kg')}${link('https://pickaroo.com/zagana2/products/zagana-dheng-vegetables-and-frozen-meats-pembo-market/product-detail/540384/1743-tokwa-per-piece-2', 'Tokwa listing, not in Cebu: ₱8 a piece')}</ul>
  <button data-a="nav" data-v="market">See market prices</button></div>
  <h2>Nutrition</h2><div class="card"><ul class="s">${link('https://fdc.nal.usda.gov/', 'USDA FoodData Central (SR Legacy): raw ingredients and the food list')}${link('https://i.fnri.dost.gov.ph/fct/library', 'DOST-FNRI Philippine Food Composition Table: tokwa, per 100 g')}${link('https://www.ajinomoto.com.ph/ajinomoto-static/tokwat-baboy', 'Tokwa piece weight: a recipe listing 5 pieces as 412 g (weak evidence)')}${link('https://phroots.com/products/century-tuna-flakes-in-oil-50x155g', 'Century Tuna Flakes in Oil, 155 g: whole can with oil')}${link('https://world.openfoodfacts.org/product/0072810292517/sardines-in-tomato-sauce-ligo', 'Ligo sardines in tomato sauce, 155 g: whole can with sauce')}</ul>
  <p class="muted">Brands differ, so check your can and update the values under Recipes. Draining the oil from tuna lowers its calories. Rice is weighed raw; 100 g raw makes roughly 280 g cooked.</p></div>
  <h2>Eggs and sodium</h2><div class="card"><p>Sodium for plain foods is from USDA. Canned fish is the biggest source: about 1,690 mg in a can of Ligo sardines with its sauce. For canned tuna in oil, listings disagree, from about 590 to 1,050 mg a can, and the app uses 930. No tokwa figure was found in the Philippine table, so it uses USDA firm tofu.</p><p class="warn">Salt, soy sauce and patis you add can be more than everything else in a meal. Set your usual amount under Meal Plan.</p><ul class="s">${link('https://www.who.int/news-room/fact-sheets/detail/salt-reduction', 'WHO: under 2,000 mg of sodium a day for adults')}${link('https://professional.heart.org/en/science-news/dietary-cholesterol-and-cardiovascular-risk/top-things-to-know', 'American Heart Association: eggs and cholesterol')}${link('https://tools.myfooddata.com/nutrition-facts/2183050/wt1', 'Ligo sardines, 155 g: sodium')}${link('https://www.carrefouruae.com/mafuae/en/canned/century-tuna-flakes-in-oil-155gr/p/643325', 'Century Tuna in oil: 380 mg per 100 g')}${link('https://world.openfoodfacts.org/product/0748485100951/century-tuna-flakes-in-oil', 'Century Tuna in oil: about 680 mg per 100 g')}</ul></div>
  <h2>How long food keeps</h2><div class="card"><p>With a fridge, the app uses 21 days for eggs, 7 for cabbage or sayote and 5 for tomato and onion. US charts give 3–5 weeks for eggs, 1–2 weeks for cabbage, and anywhere from 2 to 6 days for ripe tomatoes. Raw chicken lasts 1–2 days, so the app lists it on the day you cook it.</p><p class="warn">Without a fridge, the app uses 7 days for eggs and 3 for vegetables. We found no figures for Cebu’s room temperature, so these are cautious guesses. Check food before you use it.</p><ul class="s">${link('https://www.foodsafety.gov/food-safety-charts/cold-food-storage-charts', 'FoodSafety.gov: eggs and chicken')}${link('https://hgic.clemson.edu/factsheet/food-storage-refrigerator/', 'Clemson University: refrigerator storage')}</ul></div>
  <h2>Fitness formulas</h2><div class="card"><ul class="s">${link('https://calculate.qxmd.com/storage/calculators/846/Mifflin-StJeorEquation.html', 'Resting energy and activity levels: Mifflin-St Jeor')}${link('https://pubmed.ncbi.nlm.nih.gov/12963943/', 'How accurate that formula is: more than 10% off for 22% of people tested')}${link('https://pubmed.ncbi.nlm.nih.gov/28698222/', 'Protein: muscle gains levelled off at about 1.6 g per kg a day')}${link('https://pubmed.ncbi.nlm.nih.gov/28642676/', 'Protein: 1.4–2.0 g per kg suits most people who exercise')}${link('https://pubmed.ncbi.nlm.nih.gov/39002131/', 'Protein while losing weight, in adults with overweight: above 1.3 g per kg helped muscle, below 1.0 risked losing it')}${link('https://pubmed.ncbi.nlm.nih.gov/26817506/', 'Protein during hard training and a large calorie cut: 2.4 g per kg beat 1.2')}${link('https://www.nhs.uk/live-well/healthy-weight/managing-your-weight/tips-to-help-you-lose-weight/', 'Weight loss pace: NHS suggests 0.5 to 1 kg a week')}${link('https://www.who.int/news-room/fact-sheets/detail/obesity-and-overweight', 'BMI: WHO')}${link('https://pubmed.ncbi.nlm.nih.gov/14726171', 'BMI risk points for Asian populations: WHO expert consultation')}${link('https://www.nice.org.uk/guidance/ng246/chapter/Identifying-and-assessing-overweight-obesity-and-central-adiposity', 'Waist-to-height ratio: NICE')}${link('https://topendsports.com/testing/bodyfat-girths.htm', 'Body fat: US Navy tape method')}${link('https://www.who.int/news-room/fact-sheets/detail/physical-activity', 'Weekly activity: WHO')}</ul>
  <p class="muted">Weight change uses the common approximation of 7,700 kcal per kg, and calorie goals never go below 1,200 (female) or 1,500 (male). Suggested protein is 1.4 to 2 g per kg depending on the look you choose. That choice within the studied ranges is our judgement, not an official rule. While losing weight it is based on your target weight, but not below BMI 25; otherwise on your weight now, up to BMI 30. Estimated 1-rep max uses the Epley formula.</p></div>`;
};

V.market = () => {
  const old = dayDiff(today(), PRICE_DATA.asOf), groups = [['Rice', ['rice', 'ricep', 'ricei']], ['Protein', ['egg', 'eggs', 'eggl', 'mong', 'chicken', 'kasim', 'liempo']], ['Vegetables', ['sayote', 'cabbage', 'tomato', 'squash', 'eggplant', 'sitaw', 'ampalaya', 'pechay', 'potato', 'carrot']], ['Spices and others', ['onion', 'onionr', 'garlic', 'ginger', 'oil', 'oils', 'sugar']]];
  return `<h1>Market prices</h1><p class="muted">${esc(PRICE_DATA.name)}${elsewhere ? ' (your place isn’t listed)' : ''}: middle price across its public markets, from the Department of Agriculture’s report dated ${nice(PRICE_DATA.asOf)}, ${PRICE_DATA.asOf.slice(0, 4)}. The range covers ${PRICE_DATA.area === 'Metro Cebu' ? 'Metro Cebu' : 'all the area’s'} markets.</p>
  ${old > 30 ? `<div class="card alert">This report is ${old} days old. Prices have probably changed.</div>` : ''}
  <p class="muted">Rice brands differ. Choose the rice you buy in Groceries or Recipes.</p>
  ${groups.map(([t, keys]) => `<h2>${t}</h2><div class="card">${keys.filter(k => PRICE_DATA.items[k]).map(k => { const x = PRICE_DATA.items[k]; return `<div class="pr"><span>${esc(x.name)}<small>${x.here ? `${x.here} market${x.here > 1 ? 's' : ''}` : 'nearby markets only'}</small></span><span><b>${peso(x.price)}</b> / ${x.unit}<small>${x.lo === x.hi ? 'same everywhere' : `${peso(x.lo)}–${peso(x.hi)}`}</small></span></div>`; }).join('')}</div>`).join('')}
  ${inCebu() ? `<h2>₱20 rice</h2><div class="card"><p>The government sells ₱20/kg rice to certain groups. The DA lists senior citizens, persons with disabilities, solo parents, 4Ps members, and registered farmers and fishers. It is not open to everyone.</p>
  <p>As of December 10, 2026, it was sold at the DA-7 compound on M. Velez St., Guadalupe, Cebu City, up to 30 kg per person. Bring your ID.</p><p class="warn">A ₱20 stall opened at Mandaue City Public Market in March 2026. We could not confirm it is still open, so ask before you go.</p>
  <p><a href="https://cebudailynews.inquirer.net/792712/cebu-city-p20-rice-now-available-buyers-can-get-up-to-30-kilos" target="_blank" rel="noopener">Cebu Daily News, December 2026</a> · <a href="https://pia.gov.ph/features/promise-fulfilled-p20-rice-reaches-mandaues-most-vulnerable-residents/" target="_blank" rel="noopener">PIA on the Mandaue stall</a></p></div>` : ''}
  <p class="muted">These prices are saved in the app and do not update by themselves.</p>`;
};

/* ---------- actions ---------- */
Object.assign(act, {
  ft: d => { const o = ['today', 'body', 'train', 'goal']; motion = o.indexOf(d.t) >= o.indexOf(ft) ? 'next' : 'prev'; ft = d.t; if (view === 'fit') render(); else go('fit'); },
  fday: d => { motion = +d.n > 0 ? 'next' : 'prev'; fd = addDays(fd, +d.n); render(); },
  water: d => { setDay(S, fd, { water: Math.max(0, dayRec(S, fd).water + +d.n) }); save(); },
  foodagain: d => { const x = S.food.find(y => y.id === d.id); S.food.push({ ...x, id: uid(), date: fd }); save(); toast(`${x.name} added.`); },
  fooddel: d => edit(() => {
    // A planned meal is un-eaten in the plan too, which returns its ingredients to the pantry.
    for (let i = 0; i < S.days.length; i++) for (const [k] of SLOTS) if (S.days[i].log[k] === d.id) { setDone(S, i, k, false); if (addDays(S.start, i) < today()) S.days[i].skip[k] = true; return 'Removed, and the meal is marked as not eaten.'; }
    S.food = S.food.filter(x => x.id !== d.id);
  }, 'Food removed.'),
  bodydel: d => edit(() => { S.body = S.body.filter(x => x.date !== d.id); }, 'Entry deleted.'),
  wdel: d => edit(() => { S.workouts = S.workouts.filter(x => x.id !== d.id); }, 'Workout deleted.'),
  usetdee: d => { if (d.low && !confirm('This would lower your calorie goal. Are you sure you logged everything you ate, including oil, drinks and snacks?')) return; edit(() => { S.profile.tdee = +d.n; S.profile.tdeeOn = +d.n ? today() : ''; }, 'Calorie goal updated.'); },
  fitplan: () => {
    const g = goals(S, today()); if (!g.ok || planning) return; if (phase(S, today()).ended) return toast('Start a new plan first.');
    const now = today(), goal = { p: g.p, kcal: g.kcal }, was = JSON.stringify(S); let w = null;
    const done = val => {
      if (!planning) return; planning = false; if (w) w.terminate();
      if (JSON.stringify(S) !== was) return toast('Something changed while choosing. Tap again to plan.');
      edit(() => {
        if (val) { S.days = val.days; S.rice = val.rice; } else planForGoal(S, now, mode, goal);
        const ph = phase(S, now), n = S.days.slice(clamp(ph.off, 0, ph.len)).map(d => dayNut(S, d)), avg = k => n.length ? sum(n, k) / n.length : 0, [hit, all] = proteinDays(S, now, g.p);
        return `Planned about ${r0(avg('kcal'))} kcal and ${r0(avg('p'))} g protein a day. Close to or above your protein goal on ${hit} of ${all} days. ${verdict(totals(S, now))}`;
      });
    };
    planning = true; toast('Choosing your meals…');
    // Without background help, choose here after the message has shown.
    const here = () => setTimeout(() => done(null), 80);
    try { w = new Worker('need.js'); w.onmessage = e => e.data.val ? done(e.data.val) : here(); w.onerror = here; w.postMessage({ S: JSON.parse(was), now, goal, mode }); } catch { here(); }
  }
});
Object.assign(chg, {
  tape: (d, t) => { S.tape = t.checked; save(); },
  range: (d, t) => { range = +t.value; render(); },
  complete: (d, t) => { setDay(S, fd, { complete: t.checked }); save(); },
  dayf: (d, t) => { const n = t.value ? num(t.value) : 0; if (n === null || n > (d.f === 'sleep' ? 24 : 200000)) { toast('Please enter a valid number.'); return render(); } setDay(S, fd, { [d.f]: d.f === 'steps' ? Math.round(n) : n }); save(); }
});
const measured = f => { const e = {}; for (const [k, l, u, lo, hi] of MEASURES) { const v = f.get(k); if (!v) continue; const n = num(v, lo); if (n === null || n > hi) { toast(`${l} should be ${lo}–${hi} ${u}.`); return null; } e[k] = n; } return e; };
const putBody = (date, e) => { const old = S.body.find(x => x.date === date); if (old) Object.assign(old, e); else S.body.push({ date, ...e }); };
const pastDate = f => { const d = f.get('date'); if (isDate(d) && d <= today()) return d; toast('Choose today or an earlier date.'); return null; };
Object.assign(sub, {
  foodpick: f => { const x = FOODS[+f.get('food')], g = num(f.get('g'), 1); if (!x || g === null || g > 5000) return false; const e = { id: uid(), date: fd, name: `${x.name}, ${qty(g)} g` }; NUT.forEach(k => { e[k] = round2(x[k] * g / 100); }); e.na = Math.round(x.na * g / 100); S.food.push(e); save(); },
  foodown: f => {
    const name = f.get('name').trim(), kcal = num(f.get('kcal')); if (!name || kcal === null) return false;
    const e = { id: uid(), date: fd, name, kcal }; ['p', 'f', 'c'].forEach(k => { const n = num(f.get(k)); e[k] = n || 0; if (n === null) e.part = true; }); const na = num(f.get('na')); if (na !== null) e.na = na; S.food.push(e);
    const cost = num(f.get('cost'), .01); if (cost) spend(() => { S.expenses.push({ id: uid(), date: fd, desc: name, amt: cost, cat: 'Eating out' }); }, 'Food and cost added.'); else save();
  },
  body: f => { const date = pastDate(f), e = date && measured(f); if (!e) return false; if (!Object.keys(e).length) { toast('Enter at least one measurement.'); return false; } edit(() => putBody(date, e), 'Measurements saved.'); },
  lift: f => { const date = pastDate(f), reps = num(f.get('reps'), 1), sets = num(f.get('sets'), 1), kg = f.get('kg') ? num(f.get('kg')) : 0, name = f.get('name').trim(); if (!date || !name || reps === null || sets === null || kg === null) return false; const w = { id: uid(), date, type: 'strength', name, sets: Math.round(sets), reps: Math.round(reps), kg }; const pr = beats(S, w); edit(() => { S.workouts.push(w); }, pr ? pr : 'Workout saved.'); },
  cardio: f => { const date = pastDate(f), min = num(f.get('min'), 1), name = f.get('name').trim(); if (!date || !name || min === null) return false; edit(() => { S.workouts.push({ id: uid(), date, type: 'cardio', name, min: Math.round(min), hard: !!f.get('hard') }); }, 'Workout saved.'); },
  profile: f => {
    const e = measured(f), birth = f.get('birth'), ownP = f.get('ownP') ? num(f.get('ownP'), 30) : 0, look = f.get('look'), goalKg = f.get('goalKg') ? num(f.get('goalKg'), 20) : 0; if (!e) return false;
    if (!isDate(birth) || birth > today() || ageOn(birth, today()) > 110) { toast('Please check your birth date.'); return false; } if (ownP === null || ownP > 350 || goalKg === null || !look) return false; const goal = goalFor(look, e.kg || currentKg(S), goalKg);
    if (e.height === latest(S, 'height')) delete e.height;
    edit(() => { const P = S.profile, activity = +f.get('activity'); if (activity !== P.activity) { P.tdee = 0; P.tdeeOn = ''; } if (!P.since || P.goal !== goal || P.rate !== +f.get('rate')) P.since = today(); Object.assign(P, { sex: f.get('sex'), birth, activity, goal, look, rate: +f.get('rate'), goalKg, ownP, gkg: 0, care: !!f.get('care') }); if (Object.keys(e).length) putBody(today(), e); }, 'Goals saved.');
    if (!planned() && !phase(S, today()).ended) go('dash');
  }
});
document.addEventListener('input', e => {
  if (!S || !e.target.closest('form[data-s=lift]') || e.target.name !== 'name') return;
  const r = records(S).find(x => sameEx(x.name, e.target.value)); $('prev').textContent = r ? `Last time: ${r.last.sets} × ${r.last.reps}${r.last.kg ? ` at ${qty(r.last.kg)} kg` : ''} on ${nice(r.last.date)}` : '';
});
