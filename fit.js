'use strict';
/* Pure fitness calculations. No DOM and no storage, so it can be tested with Node. Sources are listed in the app under More > About the numbers. */
if (typeof require !== 'undefined' && typeof module !== 'undefined') Object.assign(globalThis, require('./core.js'));

/* Sodium, mg per 100 g, in the same order as FOODS. Plain foods are without added salt; peanuts and peanut butter are the salted kind. */
const FOOD_NA = [0, 124, 74, 102, 92, 56, 111, 75, 32, 247, 416, 16, 2, 122, 1, 1, 6, 1, 27, 5, 2, 69, 1, 1, 8, 1, 7, 6, 455, 426, 410, 43, 371, 1860, 1, 2, 0];
/* Per 100 g, from USDA FoodData Central, SR Legacy: name, kcal, protein, fat, carbohydrate, typical serving in g */
const FOODS = [
  ['Rice, white, cooked', 130, 2.38, .21, 28.6, 160], ['Egg, hard-boiled', 155, 12.6, 10.6, 1.12, 50], ['Chicken breast, roasted, no skin', 165, 31, 3.57, 0, 100],
  ['Chicken thigh with skin, cooked', 232, 23.3, 14.7, 0, 100], ['Bangus (milkfish), cooked', 190, 26.3, 8.63, 0, 100], ['Tilapia, cooked', 128, 26.2, 2.65, 0, 100],
  ['Shrimp, cooked', 99, 24, .28, .2, 100], ['Ground beef 80/20, cooked', 270, 25.8, 17.8, 0, 100], ['Pork belly, raw weight', 518, 9.34, 53, 0, 100],
  ['Tuna in water, drained', 86, 19.4, .96, 0, 100], ['Tuna in oil, drained', 198, 29.1, 8.21, 0, 100], ['Tofu, fried', 270, 18.8, 20.2, 8.86, 50], ['Monggo, boiled', 105, 7.02, .38, 19.2, 200],
  ['Kangkong, boiled', 20, 2.08, .24, 3.7, 100], ['Eggplant, boiled', 35, .83, .23, 8.73, 100], ['Squash, cooked', 37, .89, .35, 8.85, 100], ['Okra, boiled', 22, 1.87, .21, 4.51, 80],
  ['Green beans, boiled', 35, 1.89, .28, 7.88, 100], ['Sweet potato (kamote), boiled', 76, 1.37, .14, 17.7, 150], ['Potato, boiled', 86, 1.71, .1, 20, 150], ['Cucumber', 15, .65, .11, 3.63, 100], ['Carrot, raw', 41, .93, .24, 9.58, 60],
  ['Banana', 89, 1.09, .33, 22.8, 100], ['Mango', 60, .82, .38, 15, 150], ['Papaya', 43, .47, .26, 10.8, 150], ['Apple', 52, .26, .17, 13.8, 180], ['Avocado', 160, 2, 14.7, 8.53, 100],
  ['Oats, dry', 379, 13.2, 6.52, 67.7, 40], ['Whole-wheat bread', 252, 12.4, 3.5, 42.7, 60], ['Peanut butter', 598, 22.2, 51.4, 22.3, 32], ['Peanuts, roasted', 587, 24.4, 49.7, 21.3, 30],
  ['Milk, whole', 61, 3.15, 3.25, 4.8, 244], ['Milk powder, whole', 496, 26.3, 26.7, 38.4, 30], ['Instant noodles, dry', 440, 10.2, 17.6, 60.3, 55], ['Sugar', 387, 0, 0, 100, 5], ['Coffee, black', 1, .12, .02, 0, 240], ['Cooking oil', 884, 0, 100, 0, 14]
].map(([name, kcal, p, f, c, g], i) => ({ name, kcal, p, f, c, g, na: FOOD_NA[i] }));
const ACTIVITY = [[1.2, 'Mostly sitting'], [1.375, 'Light exercise 1–3 days a week'], [1.55, 'Moderate exercise 3–5 days a week'], [1.725, 'Hard exercise 6–7 days a week'], [1.9, 'Very hard training or physical job']];
const MEASURES = [['kg', 'Weight', 'kg', 20, 400], ['height', 'Height', 'cm', 90, 250], ['waist', 'Waist', 'cm', 30, 250], ['neck', 'Neck', 'cm', 15, 90], ['hip', 'Hips', 'cm', 40, 250], ['chest', 'Chest', 'cm', 40, 250], ['arm', 'Upper arm', 'cm', 10, 90], ['thigh', 'Thigh', 'cm', 20, 130]];
const KCAL_PER_KG = 7700;
const byDate = a => [...a].sort((x, y) => x.date < y.date ? -1 : 1);

/* ---------- body ---------- */
const latest = (S, f) => { const e = byDate(S.body).filter(x => x[f]).pop(); return e ? e[f] : null; };
const ageOn = (birth, now) => { if (!isDate(birth) || birth > now) return null; const [a, b] = [birth, now].map(s => s.split('-').map(Number)); return b[0] - a[0] - (b[1] < a[1] || (b[1] === a[1] && b[2] < a[2]) ? 1 : 0); };
const bmi = (kg, cm) => kg && cm ? kg / (cm / 100) ** 2 : null;
const bmiClass = b => b < 18.5 ? 'Underweight' : b < 25 ? 'Healthy range' : b < 30 ? 'Overweight' : 'Obesity range';
const whtrClass = r => r < .4 ? 'Below the usual range' : r < .5 ? 'Healthy range' : r < .6 ? 'Increased health risk' : 'High health risk';
/** US Navy circumference method, centimetres. */
function navyFat(sex, cm, waist, neck, hip) {
  const g = sex === 'm' ? waist - neck : waist + hip - neck;
  if (!cm || !waist || !neck || (sex === 'f' && !hip) || !['m', 'f'].includes(sex) || !(g > 0)) return null;
  const L = Math.log10, d = sex === 'm' ? 1.0324 - .19077 * L(g) + .15456 * L(cm) : 1.29579 - .35004 * L(g) + .221 * L(cm), r = 495 / d - 450;
  return r >= 3 && r <= 65 ? r : null;
}
/** Daily smoothed weight. Missing days are filled in on a straight line, then recent days count more. */
function trend(body) {
  const w = byDate(body.filter(x => x.kg)), out = []; let t = null;
  w.forEach((x, n) => {
    const prev = w[n - 1], gap = prev ? dayDiff(x.date, prev.date) : 1;
    for (let i = 1; i <= gap; i++) {
      const kg = prev ? prev.kg + (x.kg - prev.kg) * i / gap : x.kg;
      t = t === null ? kg : t + .1 * (kg - t);
      out.push({ date: prev ? addDays(prev.date, i) : x.date, kg: i === gap ? x.kg : null, trend: t });
    }
  });
  return out;
}
/** Weight change in kg per week: best-fit line through weigh-ins of the last `days` days. Null until there is enough data. */
function weeklyRate(body, now, days = 28) {
  const pts = byDate(body.filter(x => x.kg && x.date <= now && dayDiff(now, x.date) < days)).map(x => [dayDiff(x.date, now), x.kg]);
  if (pts.length < 4 || pts[pts.length - 1][0] - pts[0][0] < 13) return null;
  return lineSlope(pts);
}
const slope = w => { const pts = w.map(x => [dayDiff(x.date, w[0].date), x.kg]); return pts.length >= 3 && new Set(pts.map(p => p[0])).size >= 3 ? lineSlope(pts) : null; };
function lineSlope(pts) {
  const mx = pts.reduce((t, p) => t + p[0], 0) / pts.length, my = pts.reduce((t, p) => t + p[1], 0) / pts.length;
  return pts.reduce((t, [x, y]) => t + (x - mx) * (y - my), 0) / pts.reduce((t, [x]) => t + (x - mx) ** 2, 0) * 7;
}
const currentKg = S => { const t = trend(S.body); return t.length ? t[t.length - 1].trend : null; };

/* ---------- calories ---------- */
const bmrOf = (sex, kg, cm, age) => 10 * kg + 6.25 * cm - 5 * age + (sex === 'm' ? 5 : -161);
/** Daily use worked out from logged food and weight change, or the reason it is not ready yet.
 *  Skips the first week (mostly water), incomplete days, and moves the goal by at most 10% at a time. */
function adaptive(S, now, formula) {
  const P = S.profile, first = byDate(S.body).find(x => x.kg), lim = [addDays(now, -28), first && addDays(first.date, 7), P.since && addDays(P.since, 7)].filter(Boolean), from = lim.sort().pop();
  if (P.tdeeOn && dayDiff(now, P.tdeeOn) < 14) return { why: `You updated this on ${P.tdeeOn}. It can be worked out again after 2 weeks.` };
  const asked = new Set(pending(S, now).map(([i]) => addDays(S.start, i)));
  const full = S.daily.filter(d => { if (!d.complete || d.date < from || d.date >= now || asked.has(d.date)) return false; const e = dayFood(S, d.date); return !e.part && e.kcal >= formula * .4; });
  const body = S.body.filter(x => x.kg && x.date >= from), rate = weeklyRate(body, now, 29), mid = addDays(from, Math.floor(dayDiff(now, from) / 2));
  if (full.length < 14) return { why: `Mark ${14 - full.length} more day${full.length === 13 ? '' : 's'} as fully logged. The first week, days with missing nutrition and days with unanswered meals don’t count.` };
  if (rate === null || body.length < 6) return { why: 'Weigh in at least 6 times across 2 weeks, not counting your first week.' };
  const half = [body.filter(x => x.date < mid), body.filter(x => x.date >= mid)].map(slope);
  if (half.every(x => x !== null) && Math.abs(half[0] - half[1]) > .8) return { why: 'Your weight is still changing unevenly, which is often water. Keep logging for another week.' };
  const eaten = full.reduce((t, d) => t + dayFood(S, d.date).kcal, 0) / full.length, tdee = eaten - rate / 7 * KCAL_PER_KG;
  if (tdee < formula * .7 || tdee > formula * 1.4) return { why: 'The result looks unrealistic. Check that every food and weigh-in is correct.' };
  const now0 = P.tdee || formula, use = Math.round(clamp(tdee, now0 * .9, now0 * 1.1));
  return { tdee: Math.round(tdee), use, low: tdee < formula * .9, days: full.length, eaten: Math.round(eaten), rate };
}
/** The look someone wants: [id, label, protein in g per kg, lowest and highest sensible]. */
const LOOKS = [['slim', 'Slimmer: lose weight', 1.6, 1.2, 2], ['lean', 'Lean and toned: less fat, keep muscle', 1.8, 1.6, 2.2], ['muscle', 'Muscular: build size and strength', 1.8, 1.6, 2.2], ['fit', 'Fit and healthy: stay about the same', 1.4, 1.2, 1.8]];
/** Lose, gain or stay: the target weight decides; without one, the chosen look does. */
const goalFor = (look, kg, goalKg) => goalKg && kg ? (Math.abs(goalKg - kg) < 1 ? 'maintain' : goalKg < kg ? 'lose' : 'gain') : look === 'slim' ? 'lose' : look === 'muscle' ? 'gain' : 'maintain';
/** Suggested protein. Extra body fat needs little protein, so while losing weight it is based on the target weight, but never on less than a BMI of 25. */
function suggestProtein(P, kg, cm, dir, kcal) {
  const look = P.look || (P.goal === 'lose' ? 'slim' : P.goal === 'gain' ? 'muscle' : 'fit'), at = b => b * (cm / 100) ** 2, cut = dir < 0 && (look === 'lean' || look === 'muscle');
  let [, , per, lo, hi] = LOOKS.find(x => x[0] === look); if (cut) { per = 2; hi = 2.4; } if (P.gkg) per = P.gkg;
  const ref = dir < 0 ? Math.min(kg, Math.max(P.goalKg || 0, at(25))) : Math.min(kg, at(30)), most = Math.round(kcal * .35 / 4), raw = Math.round(per * ref), g = Math.min(raw, most);
  const base = Math.abs(ref - kg) < .05 ? 'your weight now' : P.goalKg && Math.abs(ref - P.goalKg) < .05 ? 'your target weight' : dir < 0 ? 'the weight at BMI 25 for your height' : 'the weight at BMI 30 for your height';
  const why = `${per} g for each kg, using ${ref.toFixed(1)} kg (${base}). ` + (cut ? 'It is set higher because you are losing weight and want to keep muscle.' : look === 'muscle' ? 'In studies, muscle gains levelled off at about 1.6 g per kg, so this leaves some room.' : look === 'slim' ? 'This helps protect muscle while you lose weight.' : look === 'lean' ? 'This supports muscle while you train.' : 'This suits most people who exercise.') + (raw > most ? ' Held at 35% of your calories.' : '');
  return { g, lo: Math.min(g, Math.round(lo * ref)), hi: Math.max(g, Math.min(most, Math.round(hi * ref))), why };
}
/** Calorie and macro goals, or the reason none are given. */
function goals(S, now) {
  const P = S.profile, kg = currentKg(S), cm = latest(S, 'height'), age = ageOn(P.birth, now);
  const need = [!P.sex && 'sex', age === null && 'birth date', !cm && 'height', !kg && 'weight'].filter(Boolean);
  if (need.length) return { ok: false, setup: true, why: 'Add your ' + need.join(', ') + ' to get calorie and protein goals.' };
  if (age < 18) return { ok: false, why: 'Calorie goals are only for adults 18 and over. You can still track food, training and growth. Ask a doctor or dietitian for nutrition goals.' };
  if (P.care) return { ok: false, why: 'Calorie goals are off because you chose “pregnant, breastfeeding, or under medical or eating-disorder care”. Please follow your own clinician’s advice.' };
  const bmr = bmrOf(P.sex, kg, cm, age), formula = bmr * P.activity, tdee = P.tdee || formula, low = 18.5 * (cm / 100) ** 2, notes = [];
  let dir = P.goal === 'lose' ? -1 : P.goal === 'gain' ? 1 : 0;
  if (dir < 0 && (kg <= low || (P.goalKg && P.goalKg < low))) { dir = 0; notes.push(`Weight loss is off: for your height, a BMI of 18.5 is ${low.toFixed(1)} kg.`); }
  if (dir && P.goalKg && (P.goalKg - kg) * dir <= 0) { dir = 0; notes.push('You have reached your goal weight, so this is a maintenance goal.'); }
  const rate = Math.min(P.rate, kg * .01), floor = Math.min(P.sex === 'm' ? 1500 : 1200, tdee);
  let kcal = tdee + dir * rate * KCAL_PER_KG / 7;
  if (kcal < floor) { kcal = floor; notes.push(`Kept at ${Math.round(floor)} kcal so the goal doesn’t get too low. Expect slower progress than you chose.`); }
  kcal = Math.round(kcal / 10) * 10;
  const sug = suggestProtein(P, kg, cm, dir, kcal), p = P.ownP || sug.g, f = Math.round(kcal * .25 / 9);
  return { ok: true, bmr: Math.round(bmr), formula: Math.round(formula), tdee: Math.round(tdee), kcal, p, sug, f, c: Math.max(0, Math.round((kcal - p * 4 - f * 9) / 4)), dir, rate: (kcal - tdee) * 7 / KCAL_PER_KG, notes };
}
const proteinGoal = (S, now) => { const g = goals(S, now); return g.ok ? g.p : S.target; };
/** Expected goal date at the actual recent pace, or null. */
function goalDate(S, now) {
  const r = weeklyRate(S.body, now), kg = currentKg(S), g = S.profile.goalKg;
  if (!r || !kg || !g || (g - kg) * r <= 0) return null;
  const days = Math.ceil((g - kg) / r * 7); return days <= 730 ? addDays(now, days) : null;
}

/* ---------- daily log ---------- */
const dayFood = (S, date) => { const list = S.food.filter(x => x.date === date), o = { list, part: list.some(x => x.part) }; ['kcal', 'p', 'f', 'c'].forEach(k => { o[k] = sum(list, k); }); o.na = list.reduce((t, x) => t + (x.na || 0), 0); o.naPart = list.some(x => typeof x.na !== 'number'); return o; };
const dayRec = (S, date) => S.daily.find(d => d.date === date) || { date, water: 0, sleep: 0, steps: 0, complete: false };
function setDay(S, date, change) { let r = S.daily.find(d => d.date === date); if (!r) { r = dayRec(S, date); S.daily.push(r); } Object.assign(r, change); }
/** Days in a row with anything logged. Today does not break the streak until it is over. */
function streak(S, now) {
  const on = new Set([...S.food, ...S.body, ...S.workouts, ...S.daily.filter(d => d.water || d.sleep || d.steps || d.complete)].map(x => x.date));
  let d = on.has(now) ? now : addDays(now, -1), n = 0; while (on.has(d)) { n++; d = addDays(d, -1); } return n;
}

/* ---------- training ---------- */
/** Estimated one-rep max (Epley). Unreliable for long sets, so none is given above 12 reps. */
const oneRM = (kg, reps) => !kg || !reps || reps > 12 ? null : reps === 1 ? kg : kg * (1 + reps / 30);
const sameEx = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();
function records(S) {
  const m = new Map();
  byDate(S.workouts).filter(w => w.type === 'strength').forEach(w => {
    const k = w.name.trim().toLowerCase(), r = m.get(k) || { name: w.name, kg: 0, rm: 0, reps: 0 };
    r.last = w; r.kg = Math.max(r.kg, w.kg); r.rm = Math.max(r.rm, oneRM(w.kg, w.reps) || 0); if (!w.kg) r.reps = Math.max(r.reps, w.reps); m.set(k, r);
  });
  return [...m.values()];
}
/** What a new strength entry beats, compared with earlier entries. */
function beats(S, w) {
  const old = records(S).find(r => sameEx(r.name, w.name)); if (!old) return '';
  if (w.kg > old.kg) return 'New heaviest weight!';
  if ((oneRM(w.kg, w.reps) || 0) > old.rm + 1e-9) return 'New best estimated 1-rep max!';
  return !w.kg && !old.kg && w.reps > old.reps ? 'New most reps!' : '';
}
const weekCardio = (S, now) => S.workouts.filter(w => w.type === 'cardio' && w.date <= now && dayDiff(now, w.date) < 7).reduce((t, w) => t + w.min * (w.hard ? 2 : 1), 0);
const weekStrengthDays = (S, now) => new Set(S.workouts.filter(w => w.type === 'strength' && w.date <= now && dayDiff(now, w.date) < 7).map(w => w.date)).size;

if (typeof module !== 'undefined') module.exports = { FOODS, ACTIVITY, MEASURES, latest, ageOn, bmi, bmiClass, whtrClass, navyFat, trend, weeklyRate, currentKg, bmrOf, adaptive, LOOKS, goalFor, suggestProtein, goals, proteinGoal, goalDate, dayFood, dayRec, setDay, streak, oneRM, records, beats, weekCardio, weekStrengthDays };
