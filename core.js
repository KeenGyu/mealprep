'use strict';
/* Pure planning and budget logic. No DOM and no storage, so it can be tested with Node. */
if (typeof module !== 'undefined') globalThis.PRICE_PLACES = require('./prices.js');
/* Market prices of the chosen place. 'other' means a place without its own report: Mandaue's prices are only a starting point there. */
let PRICE_DATA = PRICE_PLACES.mandaue, elsewhere = false;
const isPlace = id => id === 'other' || Object.hasOwn(PRICE_PLACES, id);
const usePlace = id => { PRICE_DATA = PRICE_PLACES[id] || PRICE_PLACES.mandaue; elsewhere = id === 'other'; };
const inCebu = () => PRICE_DATA.area === 'Metro Cebu' && !elsewhere;
/** The newest "What's new" entry. Raise it together with NEWS in app.js. */
const NEWS_ID = 22;
const SLOTS = [['b', 'Breakfast'], ['l', 'Lunch'], ['d', 'Dinner']];
/* The budget is only for food. */
const CATS = ['Groceries', 'Eating out', 'Snacks and drinks', 'Other'];
const MAX_DAYS = 31;
const uid = () => Math.random().toString(36).slice(2, 11);
const sum = (a, k) => a.reduce((t, x) => t + (+x[k] || 0), 0);
const round2 = n => Math.round((n + Number.EPSILON) * 100) / 100;
const clamp = (n, lo, hi) => Math.min(Math.max(n, lo), hi);

/* ---------- dates (ISO yyyy-mm-dd strings) ---------- */
const addDays = (iso, n) => new Date(Date.parse(iso) + n * 864e5).toISOString().slice(0, 10);
const dayDiff = (a, b) => Math.round((Date.parse(a) - Date.parse(b)) / 864e5);
const isDate = s => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(Date.parse(s)) && new Date(s).toISOString().slice(0, 10) === s;

/* ---------- starter data ---------- */
const NUT = ['kcal', 'p', 'f', 'c'];
/* Sodium in mg for each starter ingredient's `per` amount. USDA, except tuna (listings run from about 590 to 1,050 a can) and sardines (Ligo).
   Kept apart from NUT so an unknown sodium value never makes calories look incomplete. */
const SODIUM = { egg: 71, tuna: 930, sard: 1690, mong: 15, rice: 5, chik: 45, tokw: 10, gulay: 18, sibu: 4, oil: 0 };
/* Sodium added while cooking, per person per meal. From USDA values for table salt, soy sauce and fish sauce. */
const SEASON = [[0, 'None'], [290, 'A pinch: ⅛ tsp salt'], [580, '¼ tsp salt, or 2 tsp soy sauce'], [880, '1 tbsp soy sauce'], [1160, '½ tsp salt, or 2½ tsp patis']];
/* Pack prices. 'market' = Department of Agriculture report for the chosen place (prices.js). 'store' and 'guess' are weaker and are labelled so in the app. */
/* Rice price depends on the kind and brand, so the user picks one. Ivory at 60 was reported by the user in Mandaue. */
const RICE = { ivory: 'Ivory', rice: 'Well-milled, local', ricep: 'Premium, local', ricei: 'Premium, imported', p20: '₱20 rice program' };
const priceInfo = (id, type = 'ivory') => {
  const m = PRICE_DATA.items, mk = (f, note = '') => ({ kind: 'market', date: PRICE_DATA.asOf, price: round2(f('price')), lo: round2(f('lo')), hi: round2(f('hi')), note });
  return {
    egg: () => mk(k => m.egg[k] * 15, 'Medium eggs, 15 pieces.'), rice: () => type === 'ivory' || !RICE[type] ? inCebu() ? { kind: 'told', date: '2026-12-28', price: 60, lo: 60, hi: 60, note: 'Ivory rice, as reported by a shopper in Mandaue.' } : mk(k => (m.ricep || m.rice)[k], 'No Ivory price for this place, so this is local premium rice.') : type === 'p20' ? { kind: 'told', date: '2026-12-28', price: 20, lo: 20, hi: 20, note: 'Only for people who qualify, and supply is limited. See Market prices.' } : mk(k => (m[type] || m.rice)[k], 'Brands can cost more or less than this.'), mong: () => mk(k => m.mong[k] / 4),
    gulay: () => ({ ...mk(k => (m.sayote[k] + m.cabbage[k]) / 20, 'Halfway between sayote (cheaper) and cabbage, 100 g.'), lo: round2(Math.min(m.sayote.lo, m.cabbage.lo) / 10), hi: round2(Math.max(m.sayote.hi, m.cabbage.hi) / 10) }),
    sibu: () => mk(k => m.tomato[k] * .05 + m.onion[k] * .025, '50 g tomato and 25 g onion.'), oil: () => mk(k => m.oils[k], m.oils.here ? '' : 'From nearby Metro Cebu markets.'),
    chik: () => ({ kind: 'guess', date: '2026-12-28', price: 39, lo: 27, hi: 49, note: 'Boneless breast. The DA lists only whole chicken. Based on ₱387/kg in Davao (January 2026) and Cebu online listings.' }),
    tokw: () => ({ kind: 'guess', date: '2026-12-28', price: 10, lo: 5, hi: 15, note: 'No current Cebu price found. Sellers elsewhere list ₱5–15 a piece.' }),
    tuna: () => ({ kind: 'store', date: '2026-12-28', price: 42, lo: 35, hi: 48, note: '155 g can. Cebu online stores list ₱35 and ₱48.' }),
    sard: () => ({ kind: 'store', date: '2026-12-28', price: 25, lo: 21, hi: 30, note: '155 g can. A Cebu online store lists ₱21; supermarkets nationally ₱22–30.' })
  }[id]();
};
const STARTER = ['egg', 'tuna', 'sard', 'mong', 'rice', 'chik', 'tokw', 'gulay', 'sibu', 'oil'];
/* Nutrition [kcal, protein, fat, carbohydrate] is per `per` units: USDA for raw foods, FNRI for tokwa, can labels for tuna and sardines. */
const starterItems = () => [
  ['egg', 'Eggs', 'pc', 15, false, 1, [71.5, 6.3, 4.76, .36]], ['tuna', 'Canned tuna', 'can', 1, false, 1, [277, 19.4, 19.4, 5.5]], ['sard', 'Canned sardines', 'can', 1, false, 1, [166, 16.6, 6.9, 8.3]],
  ['mong', 'Green monggo', 'g', 250, false, 100, [347, 23.9, 1.15, 62.6]], ['rice', 'Rice', 'g', 1000, false, 100, [360, 6.61, .58, 79.3]], ['chik', 'Chicken breast', 'g', 100, true, 100, [120, 22.5, 2.62, 0]],
  ['tokw', 'Tokwa', 'block', 1, true, 1, [101, 10.6, 5.7, 1.6]], ['gulay', 'Cabbage or sayote', 'serving', 1, false, 1, [25, 1.28, .1, 5.8]], ['sibu', 'Tomato & onion', 'serving', 1, false, 1, [19, .72, .13, 4.28]],
  ['oil', 'Cooking oil', 'ml', 350, false, 100, [813, 0, 92, 0]]
].map(([id, name, unit, pack, , per, n]) => ({ id, name, unit, pack, price: priceInfo(id).price, keep: null, got: '', have: 0, owed: 0, per, nut: { kcal: n[0], p: n[1], f: n[2], c: n[3], na: SODIUM[id] }, src: 'start', pdate: '', nsrc: 'start', brand: '', type: id === 'rice' ? 'ivory' : '' }));
/** Name with its brand or rice type, such as "Rice (Ivory)". */
const fullName = it => { const b = it.brand || RICE[it.type]; return b ? `${it.name} (${b})` : it.name; };
const isStart = it => it.src === 'start' && STARTER.includes(it.id);
/** Low and high price of a pack. A price the user paid or typed has no spread. */
const priceRange = it => { if (!isStart(it)) return [it.price, it.price]; const i = priceInfo(it.id, it.type); return [Math.min(i.lo, it.price), Math.max(i.hi, it.price)]; };
/** Plain statement of where a price comes from. weak = check it before relying on it. */
function priceNote(it, now) {
  if (!isStart(it)) return it.price > 0 ? { text: 'Your price', date: it.pdate, weak: !!it.pdate && dayDiff(now, it.pdate) > 60, old: !!it.pdate && dayDiff(now, it.pdate) > 60, note: '' } : { text: 'No price yet', date: '', weak: true, old: false, note: '' };
  const i = priceInfo(it.id, it.type), old = dayDiff(now, i.date) > (i.kind === 'told' ? 60 : 30);
  return { text: { market: elsewhere ? 'Mandaue price, yours may differ' : `${PRICE_DATA.name} market price (DA)`, store: 'Store listing, check yours', guess: 'Estimate, no local price found', told: it.type === 'p20' ? 'Government price, if you qualify' : 'Reported by a Mandaue shopper' }[i.kind], date: i.kind === 'market' || i.kind === 'told' ? i.date : '', weak: old || (elsewhere && i.kind === 'market') || i.kind === 'store' || i.kind === 'guess' || it.type === 'p20', old, note: i.note };
}
const starterMeals = () => [
  ['b1', 'b', 'Eggs, tomato & rice', '3 whole eggs, tomato/onion, rice', { egg: 3, sibu: 1, rice: 115, oil: 10 }],
  ['b2', 'b', 'Lugaw with egg', 'Rice porridge with 2 eggs', { egg: 2, rice: 80 }],
  ['l1', 'l', 'Tuna flakes', 'Tuna flakes, cabbage or sayote, rice', { tuna: 1, gulay: 1, rice: 115 }],
  ['l2', 'l', 'Sardines', 'Sardines, cabbage or sayote, rice', { sard: 1, gulay: 1, rice: 115 }],
  ['l3', 'l', 'Egg & cabbage stir-fry', '3 eggs, cabbage or sayote, rice', { egg: 3, gulay: 1, rice: 115, oil: 10 }],
  ['d1', 'd', 'Ginisang monggo', 'About 100 g dry monggo, rice', { mong: 100, rice: 115, oil: 10 }],
  ['d2', 'd', 'Chicken breast & tokwa adobo', 'Fresh chicken breast, tokwa, rice', { chik: 100, tokw: 1, rice: 115, oil: 10 }],
  ['d3', 'd', 'Tortang sardinas', 'Sardines, 1 egg, tomato/onion, rice', { sard: 1, egg: 1, sibu: 1, rice: 115, oil: 10 }]
].map(([id, slot, name, desc, ing]) => ({ id, slot, name, desc, own: {}, ing: Object.entries(ing).map(([item, qty]) => ({ item, qty })) }));
/* Extra recipes, using only the starter ingredients. */
const moreMeals = () => [
  ['x1', 'b', 'Tokwa & egg scramble', '1 tokwa, 2 eggs, tomato/onion, rice', { tokw: 1, egg: 2, sibu: 1, rice: 115, oil: 10 }],
  ['x2', 'b', 'Monggo lugaw with egg', 'Porridge of rice and soaked monggo, 1 egg', { mong: 40, egg: 1, rice: 80 }],
  ['x3', 'l', 'Cabbage & tokwa stir-fry', '2 tokwa, cabbage or sayote, rice', { tokw: 2, gulay: 1, rice: 115, oil: 10 }],
  ['x4', 'l', 'Monggo with egg', '75 g dry monggo, 1 egg, rice', { mong: 75, egg: 1, rice: 115, oil: 5 }],
  ['x5', 'd', 'Tuna with sayote', 'Tuna, cabbage or sayote, tomato/onion, rice', { tuna: 1, gulay: 1, sibu: 1, rice: 115 }],
  ['x6', 'd', 'Chicken & sayote soup', 'Fresh chicken breast cooked through, cabbage or sayote, rice', { chik: 100, gulay: 1, rice: 115, oil: 5 }],
  ['x7', 'd', 'Eggs with tomato & cabbage', '3 eggs, tomato/onion, cabbage or sayote, rice', { egg: 3, sibu: 1, gulay: 1, rice: 115, oil: 10 }],
  // Bigger protein portions, so a higher protein goal can be reached when the budget allows.
  ['x8', 'b', 'Chicken & egg rice', '120 g chicken breast, 1 egg, tomato/onion, rice', { chik: 120, egg: 1, sibu: 1, rice: 115, oil: 5 }],
  ['x9', 'l', 'Big chicken & cabbage stir-fry', '200 g chicken breast, cabbage or sayote, rice', { chik: 200, gulay: 1, rice: 115, oil: 10 }],
  ['x10', 'l', 'Chicken with monggo', '120 g chicken breast, 60 g dry monggo, rice', { chik: 120, mong: 60, rice: 115, oil: 5 }],
  ['x11', 'd', 'Big chicken & sayote soup', '200 g chicken breast cooked through, cabbage or sayote, rice', { chik: 200, gulay: 1, rice: 115, oil: 5 }],
  ['x12', 'd', 'Big chicken & tokwa adobo', '150 g chicken breast, 2 tokwa, rice', { chik: 150, tokw: 2, rice: 115, oil: 10 }],
  ['x13', 'b', 'Chicken & tokwa scramble', '100 g chicken breast, 2 tokwa, 1 egg, rice', { chik: 100, tokw: 2, egg: 1, sibu: 1, rice: 115, oil: 5 }],
  ['x14', 'b', 'Big chicken lugaw', 'Rice porridge with 180 g chicken breast and 1 egg', { chik: 180, egg: 1, rice: 80 }],
  ['x15', 'b', 'Big tokwa & egg scramble', '3 tokwa, 2 eggs, tomato/onion, rice', { tokw: 3, egg: 2, sibu: 1, rice: 115, oil: 5 }],
  ['x16', 'l', 'Chicken, tokwa & cabbage', '120 g chicken breast, 2 tokwa, cabbage or sayote, rice', { chik: 120, tokw: 2, gulay: 1, rice: 115, oil: 5 }],
  ['x17', 'l', 'Big tokwa & cabbage stir-fry', '4 tokwa, 1 egg, cabbage or sayote, rice', { tokw: 4, egg: 1, gulay: 1, rice: 115, oil: 5 }],
  ['x18', 'd', 'Chicken & monggo stew', '150 g chicken breast, 60 g dry monggo, rice', { chik: 150, mong: 60, rice: 115, oil: 5 }],
  ['x19', 'd', 'Chicken, egg & tomato', '180 g chicken breast, 1 egg, tomato/onion, rice', { chik: 180, egg: 1, sibu: 1, rice: 115, oil: 5 }]
].map(([id, slot, name, desc, ing]) => ({ id, slot, name, desc, own: {}, ing: Object.entries(ing).map(([item, qty]) => ({ item, qty })) }));
/* Days a food keeps: [in a fridge, without one]. Fridge days stay at or under published storage charts.
   No figures were found for Cebu room temperature, so the second numbers are cautious guesses. 0 = lasts the whole plan. */
const KEEP = { egg: [21, 7], chik: [1, 1], tokw: [1, 1], gulay: [7, 3], sibu: [5, 3] };
const keepDays = (S, it) => typeof it.keep === 'number' ? it.keep : KEEP[it.id] ? KEEP[it.id][S.fridge ? 0 : 1] : 0;
const blankDay = (b = '', l = '', d = '') => ({ b, l, d, done: { b: false, l: false, d: false }, skip: {}, used: {}, log: {} });
const defaults = now => ({
  v: 4, budget: 1485, start: now, people: 1, target: 60, rice: 100, auto: true, fridge: false, eggMax: 4, naMax: 2000, season: null, backup: '', tape: false, place: '', seen: 0, priceDate: '', limits: {},
  items: starterItems(), meals: [...starterMeals(), ...moreMeals()],
  days: Array.from({ length: 14 }, (_, i) => blankDay('b1', i % 2 ? 'l2' : 'l1', i % 2 ? 'd2' : 'd1')),
  extras: [], expenses: [], history: [],
  profile: { sex: '', birth: '', activity: 1.2, goal: 'maintain', rate: .25, goalKg: 0, look: '', ownP: 0, gkg: 0, care: false, tdee: 0, tdeeOn: '', since: '' },
  body: [], food: [], workouts: [], daily: []
});

/** What a new user starts with: recipes and market prices, but no budget, no planned meals and no protein target. */
const FIRST_DAY = '2027-01-01';
const fresh = now => ({ ...defaults(now), budget: 0, target: 0, seen: NEWS_ID, start: now < FIRST_DAY ? FIRST_DAY : now, days: Array.from({ length: 14 }, () => blankDay()) });
/** True if this is still the old sample plan, with nothing recorded by the user. */
const isSample = S => S.budget === 1485 && S.days.length === 14 && ![S.expenses, S.food, S.body, S.workouts, S.daily, S.history, S.extras].some(a => a.length) && !S.profile.sex && S.items.every(x => !x.have && !x.owed)
  && S.days.every((d, i) => !d.done.b && !d.done.l && !d.done.d && !Object.keys(d.skip).length && d.b === 'b1' && d.l === (i % 2 ? 'l2' : 'l1') && d.d === (i % 2 ? 'd2' : 'd1'));
/** Empty the sample values but keep recipes, prices and settings. */
const emptySample = (S, now) => { const F = fresh(now); S.budget = F.budget; S.start = F.start; S.days = F.days; if (S.target === 60) S.target = 0; return S; };

/* ---------- validation: rebuilds every field, so nothing unexpected gets in ---------- */
/* Starter values of version 2. Anything still equal to these was never edited, so it gets the researched value. */
const V2_PRICES = { egg: [15, 100], tuna: [1, 30], sard: [1, 24], mong: [250, 25], rice: [1000, 50], chik: [100, 28], tokw: [1, 15], gulay: [1, 7], sibu: [1, 4] };
const V2_PROTEIN = { b1: 19, b2: 15, l1: 25, l2: 22, l3: 20, d1: 22, d2: 28, d3: 25 };
function migrateV2(o) {
  const base = starterItems(), recipes = starterMeals(), ing = a => JSON.stringify((Array.isArray(a) ? a : []).filter(g => g && g.item !== 'oil').map(g => [g.item, g.qty]));
  const items = (Array.isArray(o.items) ? o.items : []).filter(Boolean).map(x => {
    const b = base.find(y => y.id === x.id && y.name === x.name && y.unit === x.unit); if (!b) return x;
    const old = V2_PRICES[x.id]; return { ...x, per: b.per, nut: b.nut, price: old && x.pack === old[0] && x.price === old[1] ? b.price : x.price };
  });
  if (!items.some(x => x.id === 'oil')) items.push(base.find(x => x.id === 'oil'));
  const meals = o.meals.filter(Boolean).map(m => {
    const b = recipes.find(y => y.id === m.id), same = b && ing(m.ing) === ing(b.ing);
    return { ...m, ing: same ? b.ing : m.ing, own: +m.p > 0 && !(b && +m.p === V2_PROTEIN[m.id]) ? { p: +m.p } : {} };
  });
  return { ...o, v: 3, items, meals };
}
const V1_GROCERIES = {
  'Eggs|45 pcs|300': { egg: 45 }, 'Canned tuna|8 cans|240': { tuna: 8 }, 'Canned sardines|6 cans|140': { sard: 6 }, 'Green monggo|1 kg|100': { mong: 1000 },
  'Rice|5 kg|250': { rice: 5000 }, 'Chicken breast + tokwa|Daily cash fund|300': {}, 'Vegetables & pantry basics|Assorted|155': { gulay: 14, sibu: 14 }
};
function migrateV1(o) {
  const items = starterItems(), base = starterMeals(), find = id => items.find(x => x.id === id);
  const meals = o.meals.filter(Boolean).map(m => { const b = base.find(x => x.id === m.id && x.name === m.name); return { ...m, ing: b ? b.ing : [], own: +m.p > 0 && !(b && +m.p === V2_PROTEIN[m.id]) ? { p: +m.p } : {} }; });
  base.forEach(b => { if (!meals.some(m => m.id === b.id)) meals.push(b); });
  const extras = [];
  o.groceries.filter(Boolean).forEach(g => {
    const map = V1_GROCERIES[`${g.name}|${g.qty}|${g.cost}`];
    if (!map) extras.push(g);
    else if (g.bought) Object.entries(map).forEach(([id, q]) => { find(id).have += q; });
  });
  // Meals already eaten came out of what was bought.
  o.days.forEach(d => SLOTS.forEach(([k]) => {
    if (d && d.done && d.done[k]) (meals.find(m => m.id === d[k]) || { ing: [] }).ing.forEach(g => { const it = find(g.item); it.have = Math.max(0, it.have - g.qty); });
  }));
  return { v: 4, budget: o.budget, start: o.start, people: 1, target: 60, items, meals, days: o.days, extras, expenses: o.expenses, history: [] };
}
/* Version 3 used Metro Manila prices and a 100 g tokwa block. */
const V3_PRICES = { egg: [15, 122], tuna: [1, 43], sard: [1, 25], mong: [250, 37], rice: [1000, 46], chik: [100, 22], tokw: [1, 10], gulay: [1, 7], sibu: [1, 7.5], oil: [350, 38] };
function migrateV3(o) {
  const base = starterItems(), n3 = { tokw: [123, 12.9, 7, 2] };
  return { ...o, v: 4, items: (Array.isArray(o.items) ? o.items : []).filter(Boolean).map(x => {
    const b = base.find(y => y.id === x.id && y.unit === x.unit), was = V3_PRICES[x.id];
    if (!b) return { ...x, src: 'you', nsrc: 'you' };
    const start = x.pack === b.pack && (x.price === was[1] || x.price === b.price), sameNut = !!x.nut && NUT.every((k, i) => x.nut[k] === (n3[x.id] ? n3[x.id][i] : b.nut[k]) || x.nut[k] === b.nut[k]);
    return { ...x, price: start ? b.price : x.price, src: start ? 'start' : 'you', nut: sameNut ? b.nut : x.nut, nsrc: sameNut ? 'start' : 'you' };
  }) };
}
function clean(o) {
  if (!o || typeof o !== 'object') return null;
  if (!Array.isArray(o.meals) || !Array.isArray(o.days) || !Array.isArray(o.expenses) || !isDate(o.start)) return null;
  const old = o.v !== 3 && o.v !== 4;
  if (o.v === 2) o = migrateV3(migrateV2(o));
  else if (o.v === 3) o = migrateV3(o);
  else if (old) { if (!Array.isArray(o.groceries)) return null; o = migrateV1(o); }
  if (typeof o.budget !== 'number' || !isFinite(o.budget) || !o.days.length || o.days.length > MAX_DAYS) return null;
  const str = (v, max = 120) => typeof v === 'string' || typeof v === 'number' ? String(v).slice(0, max) : '';
  const nn = (v, d = 0, max = 1e7) => typeof v === 'number' && isFinite(v) && v >= 0 ? Math.min(v, max) : d;
  const list = (a, f) => {
    const seen = new Set();
    return (Array.isArray(a) ? a : []).filter(x => x && typeof x === 'object').map(x => {
      let id = str(x.id); if (!/^[\w-]{1,40}$/.test(id) || seen.has(id)) id = uid();
      seen.add(id); return f(x, id);
    }).filter(Boolean);
  };
  const cat = c => CATS.includes(c) ? c : 'Other';
  const expense = (x, id) => {
    if (!isDate(x.date)) return null;
    const e = { id, date: x.date, desc: str(x.desc) || 'Expense', amt: nn(x.amt), cat: x.cat ? cat(x.cat) : 'Groceries' };
    if (x.buy && typeof x.buy === 'object') e.buy = { item: str(x.buy.item), qty: nn(x.buy.qty), ...(nn(x.buy.paid) ? { paid: nn(x.buy.paid) } : {}) };
    if (x.extra) e.extra = str(x.extra);
    return e;
  };
  const nutrients = n => Object.fromEntries([...NUT, 'na'].map(k => [k, n && typeof n[k] === 'number' ? nn(n[k], null) : null]));
  const known = n => Object.fromEntries(Object.entries(nutrients(n)).filter(e => e[1] !== null));
  const pick = (v, a, d) => a.includes(v) ? v : d, inR = (v, lo, hi) => typeof v === 'number' && v >= lo && v <= hi ? v : 0;
  const once = a => { const seen = new Set(); return (Array.isArray(a) ? a : []).filter(x => x && isDate(x.date) && !seen.has(x.date) && seen.add(x.date)); };
  const items = list(o.items, (x, id) => ({ id, name: str(x.name) || 'Item', unit: str(x.unit, 20) || 'pc', pack: nn(x.pack) || 1, price: nn(x.price), keep: 'keep' in x ? (typeof x.keep === 'number' ? Math.round(nn(x.keep, 0, 365)) : null) : x.fresh ? (KEEP[id] && KEEP[id][0] === 1 ? null : 1) : KEEP[id] && KEEP[id][0] === 1 ? 0 : null, got: isDate(x.got) ? x.got : '', have: nn(x.have), owed: nn(x.owed), per: nn(x.per) || 1, nut: nutrients(x.nut && !('na' in x.nut) && x.nsrc === 'start' && id in SODIUM ? { ...x.nut, na: SODIUM[id] } : x.nut), src: pick(x.src, ['start', 'you'], 'you'), pdate: isDate(x.pdate) ? x.pdate : '', nsrc: pick(x.nsrc, ['start', 'you'], 'you'), brand: str(x.brand, 40), type: id !== 'rice' ? '' : pick(x.type, Object.keys(RICE), x.src === 'start' ? 'ivory' : '') }));
  const isItem = id => items.some(x => x.id === id);
  const uses = a => (Array.isArray(a) ? a : []).filter(g => g && isItem(g.item)).map(g => ({ item: g.item, qty: nn(g.qty), ...(nn(g.miss) ? { miss: nn(g.miss) } : {}) }));
  const meals = list(o.meals, (m, id) => SLOTS.some(s => s[0] === m.slot) ? { id, slot: m.slot, name: str(m.name) || 'Meal', desc: str(m.desc, 1000), own: known(m.own), ing: uses(m.ing) } : null);
  const food = list(o.food, (x, id) => {
    if (!isDate(x.date)) return null;
    const e = { id, date: x.date, name: str(x.name) || 'Food', kcal: nn(x.kcal), p: nn(x.p), f: nn(x.f), c: nn(x.c) };
    if (typeof x.na === 'number') e.na = nn(x.na); if (x.part) e.part = true; return e;
  });
  const days = o.days.map(d => {
    const r = blankDay(); if (!d || typeof d !== 'object') return r;
    SLOTS.forEach(([k]) => {
      r[k] = meals.some(m => m.id === d[k] && m.slot === k) ? d[k] : '';
      r.done[k] = !!(d.done && d.done[k]);
      if (!r.done[k] && d.skip && d.skip[k] === true) r.skip[k] = true;
      if (r.done[k] && d.used && d.used[k]) r.used[k] = uses(d.used[k]);
      if (r.done[k] && d.log && food.some(x => x.id === d.log[k])) r.log[k] = d.log[k];
    });
    return r;
  });
  const limits = {}; CATS.forEach(c => { const n = nn(o.limits && o.limits[c]); if (n) limits[c] = n; });
  const P = o.profile && typeof o.profile === 'object' ? o.profile : {};
  // Untouched starter prices follow the newest market report shipped with the app.
  usePlace(o.place);
  items.forEach(it => { if (it.src !== 'start') return; const b = starterItems().find(x => x.id === it.id); if (b && b.unit === it.unit && b.pack === it.pack) it.price = priceInfo(it.id, it.type).price; else it.src = 'you'; });
  const R = {
    v: 4, budget: nn(o.budget), start: o.start, people: clamp(Math.round(nn(o.people, 1)) || 1, 1, 20), target: nn(o.target, 60, 500), rice: inR(o.rice, 20, 300) || 100, auto: o.auto !== false, fridge: o.fridge === true, eggMax: o.eggMax === null ? null : nn(o.eggMax, 4, 50), naMax: o.naMax === null ? null : nn(o.naMax, 2000, 20000), season: SEASON.some(x => x[0] === o.season) ? o.season : null,
    backup: isDate(o.backup) ? o.backup : '', tape: o.tape === true, place: isPlace(o.place) ? o.place : '', seen: Math.round(nn(o.seen, 0)), priceDate: isDate(o.priceDate) ? o.priceDate : '', limits, items, meals, days,
    extras: list(o.extras, (x, id) => ({ id, name: str(x.name) || 'Item', qty: str(x.qty), cost: nn(x.cost), bought: !!x.bought })),
    expenses: list(o.expenses, expense),
    history: list(o.history, (h, id) => isDate(h.start) ? { id, start: h.start, len: clamp(Math.round(nn(h.len, 1)), 1, MAX_DAYS), budget: nn(h.budget), eaten: nn(h.eaten), expenses: list(h.expenses, expense) } : null),
    profile: {
      sex: pick(P.sex, ['m', 'f'], ''), birth: isDate(P.birth) ? P.birth : '', activity: pick(P.activity, [1.2, 1.375, 1.55, 1.725, 1.9], 1.2), goal: pick(P.goal, ['lose', 'maintain', 'gain'], 'maintain'),
      rate: pick(P.rate, [.25, .5, .75, 1], .25), goalKg: inR(P.goalKg, 20, 400), look: ['slim', 'lean', 'muscle', 'fit'].includes(P.look) ? P.look : '', ownP: inR(P.ownP, 30, 350), gkg: P.look || P.gkg === 1.6 ? 0 : inR(P.gkg, .8, 2.4), care: !!P.care, tdee: inR(P.tdee, 800, 8000), tdeeOn: isDate(P.tdeeOn) ? P.tdeeOn : '', since: isDate(P.since) ? P.since : ''
    },
    body: once(o.body).map(x => { const e = { date: x.date }; Object.entries({ kg: [20, 400], height: [90, 250], waist: [30, 250], neck: [15, 90], hip: [40, 250], chest: [40, 250], arm: [10, 90], thigh: [20, 130] }).forEach(([k, [lo, hi]]) => { const v = inR(x[k], lo, hi); if (v) e[k] = v; }); return e; }).filter(e => Object.keys(e).length > 1),
    food,
    workouts: list(o.workouts, (w, id) => !isDate(w.date) || !str(w.name) ? null : w.type === 'cardio' ? { id, date: w.date, type: 'cardio', name: str(w.name), min: nn(w.min, 0, 1440), hard: !!w.hard }
      : { id, date: w.date, type: 'strength', name: str(w.name), sets: clamp(Math.round(nn(w.sets, 1)), 1, 50), reps: clamp(Math.round(nn(w.reps, 1)), 1, 1000), kg: nn(w.kg, 0, 1000) }),
    daily: once(o.daily).map(d => ({ date: d.date, water: nn(d.water, 0, 20000), sleep: nn(d.sleep, 0, 24), steps: Math.round(nn(d.steps, 0, 200000)), complete: !!d.complete }))
  };
  // Meals eaten before food tracking existed still belong in the food log.
  if (old) R.days.forEach((d, i) => SLOTS.forEach(([k]) => { if (d.done[k]) logMeal(R, i, k, addDays(R.start, i)); }));
  return R;
}

/* ---------- lookups ---------- */
const itemOf = (S, id) => S.items.find(x => x.id === id);
const mealOf = (S, id) => S.meals.find(m => m.id === id);
/** Ingredients for one person, with the rice portion setting applied. */
const ingOf = (S, m) => m.ing.map(g => g.item === 'rice' && S.rice !== 100 ? { item: g.item, qty: round2(g.qty * S.rice / 100) } : g);
const mealCost = (S, m) => m ? ingOf(S, m).reduce((t, g) => { const it = itemOf(S, g.item); return t + (it ? g.qty / it.pack * it.price : 0); }, 0) * S.people : 0;
/** Nutrition for one person. Own values win over ingredient totals. null = not known. */
function mealNut(S, m) {
  const o = {}, ing = m ? ingOf(S, m) : [];
  [...NUT, 'na'].forEach(k => {
    if (!m) o[k] = 0;
    else if (typeof m.own[k] === 'number') o[k] = m.own[k];
    else o[k] = !ing.length ? null : ing.reduce((t, g) => { const it = itemOf(S, g.item); return t === null || it.nut[k] === null ? null : t + g.qty / it.per * it.nut[k]; }, 0);
  });
  if (S.season && ing.length && o.na !== null && typeof m.own.na !== 'number') o.na += S.season;
  return o;
}
const dayNut = (S, d) => { const o = { kcal: 0, p: 0, f: 0, c: 0, na: 0, naPart: false, part: false }; SLOTS.forEach(([k]) => { const n = mealNut(S, mealOf(S, d[k])); if (n.na === null) o.naPart = true; else o.na += n.na; NUT.forEach(x => { if (n[x] === null) o.part = true; else o[x] += n[x]; }); }); return o; };
/** Eggs for one person in a day's plan. */
const dayEggs = (S, d) => SLOTS.reduce((t, [k]) => t + ((mealOf(S, d[k]) || { ing: [] }).ing.find(g => g.item === 'egg') || { qty: 0 }).qty, 0);
/** Copy an eaten meal into the food log, so later recipe edits never change the past. */
function logMeal(S, i, k, date) {
  const m = mealOf(S, S.days[i][k]); if (!m) return;
  const n = mealNut(S, m), e = { id: uid(), date, name: m.name }; NUT.forEach(x => { e[x] = round2(n[x] || 0); });
  if (n.na !== null) e.na = Math.round(n.na);
  if (NUT.some(x => n[x] === null)) e.part = true;
  S.food.push(e); S.days[i].log[k] = e.id;
}
const isPriced = (S, m) => m.ing.length > 0 && m.ing.every(g => g.qty > 0 && (itemOf(S, g.item) || {}).price > 0);
const dayProtein = (S, d) => dayNut(S, d).p;
const dayCost = (S, d) => SLOTS.reduce((t, [k]) => t + mealCost(S, mealOf(S, d[k])), 0);

/** Where `now` falls in the plan. index is always a usable day. */
function phase(S, now) {
  const off = dayDiff(now, S.start), len = S.days.length;
  return { off, len, index: clamp(off, 0, len - 1), before: off < 0, ended: off >= len, left: clamp(len - Math.max(off, 0), 0, len) };
}

/* ---------- shopping ---------- */
/** Ingredients for uneaten meals from today on, minus the pantry.
 *  hz: number of days to cover (0 = whole plan). dailyFresh: list foods that spoil only for as many days as they keep.
 *  past: also count past meals not confirmed yet, and food eaten with no purchase recorded. */
function shopping(S, now, hz = 0, dailyFresh = false, past = false) {
  const ph = phase(S, now); if (ph.ended && !past) return [];
  const from = past ? 0 : Math.max(ph.off, 0), to = hz ? Math.min(ph.len, from + hz) : ph.len, need = new Map();
  for (let i = from; i < to; i++) for (const [k] of SLOTS) {
    const d = S.days[i], m = !d.done[k] && !(i < ph.off && d.skip[k]) && mealOf(S, d[k]); if (!m) continue;
    for (const g of ingOf(S, m)) {
      const keep = dailyFresh ? keepDays(S, itemOf(S, g.item)) : 0; if (keep && (i < ph.off || i - ph.off >= keep)) continue;
      need.set(g.item, (need.get(g.item) || 0) + g.qty * S.people);
    }
  }
  if (past) S.items.forEach(x => { if (x.owed) need.set(x.id, (need.get(x.id) || 0) + x.owed); });
  const out = [];
  for (const it of S.items) {
    const short = (need.get(it.id) || 0) - it.have; if (short <= 1e-6) continue;
    const packs = Math.ceil(short / it.pack - 1e-9);
    out.push({ item: it, need: need.get(it.id), short, packs, cost: round2(packs * it.price), lo: round2(packs * priceRange(it)[0]), hi: round2(packs * priceRange(it)[1]) });
  }
  return out;
}
/** Pantry foods held longer than they are expected to keep. */
const spoiling = (S, now) => S.items.filter(x => x.have > 0 && x.got && keepDays(S, x) && dayDiff(now, x.got) >= keepDays(S, x));
/** Times a meal is planned for a third or later day in a row, from today on. */
const runs = (S, now) => { const from = Math.max(phase(S, now).off, 2); let n = 0; SLOTS.forEach(([k]) => { for (let i = from; i < S.days.length; i++) { const id = S.days[i][k]; if (id && id === S.days[i - 1][k] && id === S.days[i - 2][k]) n++; } }); return n; };
/** Upcoming days that use the same protein food at breakfast, lunch and dinner. */
const sameAllDay = (S, now) => sameCheck(S, now)();
/** The same count as a quick check. Build it again if recipes or prices change. */
function sameCheck(S, now) {
  const from = phase(S, now).off, main = new Set(proteinValue(S).map(v => v.item.id)), has = new Map(S.meals.map(m => [m.id, m.ing.map(g => g.item).filter(x => main.has(x))]));
  return () => { let n = 0; for (let i = Math.max(from, 0); i < S.days.length; i++) { const d = S.days[i], b = has.get(d.b), l = has.get(d.l), e = has.get(d.d); if (b && l && e && b.some(x => l.includes(x) && e.includes(x))) n++; } return n; };
}
/** Returns a quick check of how far the coming days go over the egg and sodium limits. Build it again if recipes or settings change. */
function limiter(S, now) {
  const from = Math.max(phase(S, now).off, 0), eg = new Map(S.meals.map(m => [m.id, dayEggs(S, { b: m.id })])), na = new Map(S.meals.map(m => [m.id, mealNut(S, m).na || 0])), add = (d, x) => (x.get(d.b) || 0) + (x.get(d.l) || 0) + (x.get(d.d) || 0);
  return () => { const o = { eggs: 0, na: 0 }; for (let i = from; i < S.days.length; i++) { const d = S.days[i]; if (S.eggMax !== null) o.eggs += Math.max(0, add(d, eg) - S.eggMax); if (S.naMax !== null) o.na += Math.max(0, add(d, na) - S.naMax); } return o; };
}
/** The upcoming meal repeated most days in a row, if that is 4 or more. */
function repeats(S, now) {
  let best = null; SLOTS.forEach(([k]) => { let n = 0, was = ''; for (let i = Math.max(phase(S, now).off, 0); i < S.days.length; i++) { const id = S.days[i][k]; n = id && id === was ? n + 1 : 1; was = id; if (id && n > (best ? best.n : 3)) best = { id, n }; } }); return best;
}
/** Past planned meals that were neither marked eaten nor skipped. */
const pending = (S, now) => { const out = []; for (let i = 0; i < Math.min(phase(S, now).off, S.days.length); i++) for (const [k] of SLOTS) { const d = S.days[i]; if (!d.done[k] && !d.skip[k] && mealOf(S, d[k])) out.push([i, k]); } return out; };
/** Usual cost range for a quantity when `paid` is far outside it, else null. Catches typing mistakes. */
function priceOdd(it, paid, amount = it.pack) {
  const seen = it.price > 0 ? [it.price / it.pack] : [], b = STARTER.includes(it.id) && starterItems().find(x => x.id === it.id);
  if (b && b.unit === it.unit) { const i = priceInfo(it.id, it.type || undefined); seen.push(i.lo / b.pack, i.hi / b.pack); }
  if (!seen.length || !(paid > 0) || !(amount > 0)) return null;
  const lo = Math.min(...seen) * amount, hi = Math.max(...seen) * amount;
  return paid > hi * 1.8 || paid < lo / 1.8 ? [round2(lo), round2(hi)] : null;
}
/** Ingredients missing for one planned meal. */
const missing = (S, i, k) => {
  const d = S.days[i], m = mealOf(S, d[k]); if (!m || d.done[k]) return [];
  return ingOf(S, m).filter(g => itemOf(S, g.item).have + 1e-6 < g.qty * S.people).map(g => itemOf(S, g.item));
};
function buyItem(S, id, packs, amt, date) {
  const it = itemOf(S, id), qty = packs * it.pack, paid = round2(Math.min(it.owed, qty)); // first covers food already eaten
  if (!it.have || !it.got) it.got = date; // leftovers keep their older date
  it.owed = round2(it.owed - paid); it.have = round2(it.have + qty - paid); if (amt > 0) { it.price = round2(amt / packs); it.src = 'you'; it.pdate = date; }
  S.expenses.push({ id: uid(), date, desc: `${fullName(it)}, ${round2(qty)} ${it.unit}`, amt, cat: 'Groceries', buy: { item: id, qty, ...(paid ? { paid } : {}) } });
}
function buyExtra(S, id, date) {
  const x = S.extras.find(e => e.id === id); if (!x || x.bought) return;
  x.bought = true; S.expenses.push({ id: uid(), date, desc: x.name + (x.qty ? ` (${x.qty})` : ''), amt: x.cost, cat: 'Groceries', extra: id });
}
/** Deleting a purchase also takes it back out of the pantry. */
function deleteExpense(S, id) {
  const x = S.expenses.find(e => e.id === id); if (!x) return;
  if (x.buy) { const it = itemOf(S, x.buy.item); if (it) { const paid = x.buy.paid || 0, rest = x.buy.qty - paid, take = Math.min(it.have, rest); it.have = round2(it.have - take); it.owed = round2(it.owed + paid + rest - take); } }
  if (x.extra) { const e = S.extras.find(y => y.id === x.extra); if (e) e.bought = false; }
  S.expenses = S.expenses.filter(e => e.id !== id);
}

/* ---------- eating ---------- */
function setDone(S, i, k, on, now) {
  const d = S.days[i]; if (d.done[k] === on) return;
  d.done[k] = on; delete d.skip[k];
  if (on) {
    const m = mealOf(S, d[k]);
    d.used[k] = (m ? ingOf(S, m) : []).map(g => {
      const it = itemOf(S, g.item), need = g.qty * S.people, qty = Math.min(it.have, need), miss = round2(need - qty);
      it.have = round2(it.have - qty); it.owed = round2(it.owed + miss); return { item: g.item, qty, ...(miss ? { miss } : {}) };
    });
    const planned = addDays(S.start, i); logMeal(S, i, k, now && planned > now ? now : planned);
  } else {
    (d.used[k] || []).forEach(u => { const it = itemOf(S, u.item); if (!it) return; const still = Math.min(it.owed, u.miss || 0); it.owed = round2(it.owed - still); it.have = round2(it.have + u.qty + (u.miss || 0) - still); });
    delete d.used[k];
    S.food = S.food.filter(x => x.id !== d.log[k]); delete d.log[k];
  }
}

/* ---------- budget ---------- */
function totals(S, now) {
  const ph = phase(S, now), spent = round2(sum(S.expenses, 'amt'));
  const list = shopping(S, now), other = sum(S.extras.filter(x => !x.bought), 'cost'), toBuy = round2(sum(list, 'cost') + other), lo = round2(sum(list, 'lo') + other), hi = round2(sum(list, 'hi') + other);
  // Food eaten without a recorded purchase, and past meals nobody confirmed, still count. Otherwise the budget looks better than it is.
  const open = S.items.some(x => x.owed > 0) || pending(S, now).length > 0, all = open ? shopping(S, now, 0, false, true) : list, unrec = round2(Math.max(0, sum(all, 'cost') - sum(list, 'cost'))), hiAll = round2(sum(all, 'hi') + other);
  const unpriced = [...new Set([...all.filter(l => !(l.item.price > 0)).map(l => l.item.name), ...S.extras.filter(x => !x.bought && !(x.cost > 0)).map(x => x.name)])];
  const projected = round2(spent + toBuy + unrec), free = round2(S.budget - projected);
  // Without a budget nothing can be over or under it.
  if (!(S.budget > 0)) return { spent, toBuy, lo, hi, unrec, unpriced, noBudget: true, freeLow: 0, projected, free: 0, left: 0, perDay: 0 };
  return { spent, toBuy, lo, hi, unrec, unpriced, freeLow: round2(S.budget - spent - hiAll), projected, free, left: round2(S.budget - spent), perDay: ph.left ? round2(Math.max(0, free) / ph.left) : 0 };
}
/** Protein foods by cost, using the prices in the app. Foods that are mostly carbohydrate or fat are left out. */
const proteinValue = S => S.items.filter(x => x.price > 0 && x.nut.p >= 5 && x.nut.kcal > 0 && x.nut.p * 4 / x.nut.kcal >= .2).map(x => { const amount = 20 / x.nut.p * x.per; return { item: x, amount, cost: round2(amount / x.pack * x.price), kcal: Math.round(amount / x.per * x.nut.kcal) }; }).sort((a, b) => a.cost - b.cost);
const byCat = S => CATS.map(c => ({ cat: c, amt: round2(sum(S.expenses.filter(x => x.cat === c), 'amt')), limit: S.limits[c] || 0 }));

/** Same result as totals().projected, but quick enough to try thousands of plans. */
const quickCost = (S, now) => costCheck(S, now)();
/** The same cost as a quick check for trying many meals. Build it again if anything but the chosen meals changes. */
function costCheck(S, now) {
  const off = phase(S, now).off, at = new Map(S.items.map((x, i) => [x.id, i])), have = S.items.map(x => x.have), uses = new Map(S.meals.map(m => [m.id, ingOf(S, m).map(g => [at.get(g.item), g.qty])]));
  let fixed = sum(S.expenses, 'amt'); S.extras.forEach(x => { if (!x.bought) fixed += x.cost; });
  return () => {
    const need = S.items.map(x => x.owed), used = new Map(); let t = fixed;
    S.days.forEach((d, i) => { for (const [k] of SLOTS) if (d[k] && !d.done[k] && !(i < off && d.skip[k])) used.set(d[k], (used.get(d[k]) || 0) + S.people); });
    used.forEach((n, id) => { const m = uses.get(id); if (m) for (const [i, q] of m) need[i] += q * n; });
    S.items.forEach((x, i) => { const short = need[i] - have[i]; if (short > 1e-6) t += round2(Math.ceil(short / x.pack - 1e-9) * x.price); });
    return round2(t);
  };
}

/* ---------- automatic planner ---------- */
const MODES = { balanced: { cost: .15, protein: 2, bonus: 0, repeat: 1 }, cheap: { cost: 1, protein: .3, bonus: 0, repeat: .3 }, protein: { cost: .02, protein: 4, bonus: 1, repeat: .4 } };
/** With a goal, each gram of protein missing on a day weighs this much, so protein and calories come right after staying in budget. */
const GOAL_PROTEIN = 15, GOAL_KCAL = .5, TRADES = 4000;
/** Refill uneaten meals from today on: stay in budget first, then protein, cost and variety. */
function autoPlan(S, now, mode = 'balanced', goal = {}, rnd = Math.random) {
  const cap = S.budget > 0 ? S.budget : Infinity, target = goal.p || S.target || 60, cache = new Map(S.meals.map(m => [m.id, mealNut(S, m)]));
  const total = (d, x) => SLOTS.reduce((t, [k]) => t + ((cache.get(d[k]) || {})[x] || 0), 0);
  const ph = phase(S, now), w = MODES[mode] || MODES.balanced, open = [], opts = {};
  SLOTS.forEach(([k]) => { opts[k] = S.meals.filter(m => m.slot === k && isPriced(S, m)).map(m => m.id); });
  if (!ph.ended) for (let i = Math.max(ph.off, 0); i < ph.len; i++) SLOTS.forEach(([k]) => { if (!S.days[i].done[k] && opts[k].length) open.push([i, k]); });
  if (!open.length) return { changed: 0, fits: totals(S, now).free >= 0 };
  const limits = limiter(S, now), price = costCheck(S, now), same = sameCheck(S, now);
  const score = () => {
    const cost = price(), lim = limits(); let s = Math.max(0, cost - cap) * 20 + cost * w.cost + (runs(S, now) + same()) * 150 + lim.eggs * 100 + lim.na * .1;
    for (let i = Math.max(ph.off, 0); i < ph.len; i++) { const d = S.days[i], p = total(d, 'p'); s += Math.max(0, target - p) * (goal.p ? GOAL_PROTEIN : w.protein) - p * w.bonus; if (goal.kcal) s += Math.abs(total(d, 'kcal') - goal.kcal) * GOAL_KCAL; }
    SLOTS.forEach(([k]) => {
      const n = {};
      S.days.forEach((d, i) => { if (!d[k]) return; n[d[k]] = (n[d[k]] || 0) + 1; if (i && S.days[i - 1][k] === d[k]) s += 12 * w.repeat; });
      Object.values(n).forEach(c => { s += c * c * w.repeat; });
    });
    return s;
  };
  const read = () => open.map(([i, k]) => S.days[i][k]), write = a => open.forEach(([i, k], n) => { S.days[i][k] = a[n]; });
  const before = read(); let best = null, bestScore = Infinity, poor = true;
  // Three tries, then a few more while the best plan is over budget or repeats a meal three days running.
  for (let run = 0; run < 3 || (poor && run < (goal.p ? 5 : 30)); run++) {
    write(open.map(([, k]) => opts[k][Math.floor(rnd() * opts[k].length)]));
    let cur = score();
    for (let pass = 0, better = true; better && pass < 6; pass++) {
      better = false;
      for (const [i, k] of open) {
        let keep = S.days[i][k];
        for (const id of opts[k]) { S.days[i][k] = id; const s = score(); if (s < cur - 1e-9) { cur = s; keep = id; better = true; } }
        S.days[i][k] = keep;
      }
    }
    if (cur < bestScore) { bestScore = cur; best = read(); poor = runs(S, now) + same() + limits().eggs > 0 || price() > cap; }
  }
  write(best);
  // Trade-offs: change two meals at once, such as a cheaper breakfast to afford a better dinner. One change at a time cannot find these.
  let now2 = bestScore; const pick = a => a[Math.floor(rnd() * a.length)];
  for (let n = 0; n < TRADES; n++) {
    const [i, k] = pick(open), [j, l] = pick(open), a = S.days[i][k], b = S.days[j][l]; if (i === j && k === l) continue;
    S.days[i][k] = pick(opts[k]); S.days[j][l] = pick(opts[l]); const c = score();
    if (c < now2 - 1e-9) now2 = c; else { S.days[i][k] = a; S.days[j][l] = b; }
  }
  best = read();
  // Over budget? Look once more for the cheapest plan before giving up.
  if (mode !== 'cheap' && totals(S, now).free < 0) {
    const over = totals(S, now).free; autoPlan(S, now, 'cheap', goal, rnd);
    if (totals(S, now).free <= over) write(best);
  }
  best = read();
  return { changed: best.filter((id, n) => id !== before[n]).length, fits: totals(S, now).free >= 0 };
}

/** Bring an over-budget plan back within budget by swapping as few uneaten meals as it can.
 *  Changes nothing if the plan already fits, or if no mix of the current recipes would fit. */
/* gram = pesos a gram of protein is worth when choosing swaps. */
function stretch(S, now, gram = .1) {
  const none = { changed: [], fits: true, over: 0 }, over = -totals(S, now).free; if (over <= 0) return none;
  const ph = phase(S, now), copy = () => S.days.map(d => [d.b, d.l, d.d]), put = a => S.days.forEach((d, i) => { [d.b, d.l, d.d] = a[i]; }), before = copy();
  const open = []; if (!ph.ended) for (let i = Math.max(ph.off, 0); i < ph.len; i++) SLOTS.forEach(([k]) => { if (!S.days[i].done[k] && S.days[i][k]) open.push([i, k]); });
  // Packs are bought whole, so one swap may save nothing yet. The part-pack value shows whether it still helps.
  const part = () => shopping(S, now).reduce((t, l) => t + l.short / l.item.pack * l.item.price, 0);
  const limits = limiter(S, now), price = costCheck(S, now), cost = () => price() + limits().eggs * 15 + limits().na * .02 + runs(S, now) * 15 + part() * .5 - S.days.reduce((t, d) => t + dayProtein(S, d), 0) * gram;
  for (let n = 0; n < open.length && price() > S.budget; n++) {
    let best = null, low = cost() - .01;
    for (const [i, k] of open) {
      const was = S.days[i][k];
      for (const m of S.meals) if (m.slot === k && m.id !== was && isPriced(S, m)) { S.days[i][k] = m.id; const c = cost(); if (c < low) { low = c; best = [i, k, m.id]; } }
      S.days[i][k] = was;
    }
    if (!best) break;
    S.days[best[0]][best[1]] = best[2];
  }
  if (totals(S, now).free < 0) autoPlan(S, now, 'cheap');
  const left = totals(S, now).free;
  if (left < 0) { put(before); return { changed: [], fits: false, over: round2(Math.min(over, -left)) }; }
  const changed = []; S.days.forEach((d, i) => SLOTS.forEach(([k], j) => { if (d[k] !== before[i][j]) changed.push({ day: i, slot: k, from: before[i][j], to: d[k] }); }));
  return { changed, fits: true, over: 0 };
}

/** Rice portion (percent) that brings the remaining planned days closest to a calorie goal. */
function fitRice(S, now, kcal) {
  const ph = phase(S, now), days = S.days.slice(Math.max(ph.off, 0)).filter(d => SLOTS.every(([k]) => !d.done[k])); if (!days.length) return S.rice;
  const before = S.rice; let best = before, gap = Infinity;
  for (let r = 40; r <= 200; r += 10) { S.rice = r; const g = days.reduce((t, d) => t + Math.abs(dayNut(S, d).kcal - kcal), 0); if (g < gap - 1e-9) { gap = g; best = r; } }
  S.rice = best; return best;
}

/** Days left in the plan that come within 10% of the protein goal: [reached, all]. */
const proteinDays = (S, now, p) => { const ph = phase(S, now), d = S.days.slice(clamp(ph.off, 0, ph.len)); return [d.filter(x => dayNut(S, x).p >= p * .9).length, d.length]; };
/** About how much this plan would cost if it reached the protein goal, to the next ₱50. null if these recipes cannot do it. Leaves S as it was. */
function budgetForGoal(S, now, goal, rnd = Math.random) {
  const keep = [S.budget, S.rice, S.days];
  try {
    S.days = JSON.parse(JSON.stringify(S.days)); S.budget = 0; const r = planForGoal(S, now, 'balanced', goal, rnd), [ok, all] = proteinDays(S, now, goal.p);
    return all && r.p >= goal.p * .95 && ok >= all * .8 ? Math.ceil(totals(S, now).projected / 50) * 50 : null;
  } finally { [S.budget, S.rice, S.days] = keep; }
}
/** About the lowest budget, to the next ₱50, where a plan was found that fits and comes within 10% of the protein goal every day (calories too, on average).
 *  Searches between half of `from` and `from`. null if none was found. Leaves S as it was. */
function minBudgetForGoal(S, now, goal, from, rnd = Math.random) {
  const keep = [S.budget, S.rice, S.days], start = JSON.stringify(S.days);
  const works = b => { for (let i = 0; i < 2; i++) { S.days = JSON.parse(start); S.rice = keep[1]; S.budget = b; const r = planForGoal(S, now, 'balanced', goal, rnd), [ok, all] = proteinDays(S, now, goal.p); if (r.fits && all && ok === all && Math.abs(r.kcal - goal.kcal) <= goal.kcal * .1) return true; } return false; };
  try {
    let lo = Math.floor(from / 100) * 50, hi = Math.ceil(from / 50) * 50, best = null;
    while (hi - lo > 50) { const mid = Math.round((lo + hi) / 100) * 50; if (works(mid)) best = hi = mid; else lo = mid; }
    return best;
  } finally { [S.budget, S.rice, S.days] = keep; }
}
/** Choose meals and rice portion together so days land near a calorie and protein goal within budget. */
function planForGoal(S, now, mode, goal, rnd = Math.random) {
  const ph = phase(S, now), days = () => S.days.slice(clamp(ph.off, 0, ph.len)), copy = () => S.days.map(d => [d.b, d.l, d.d]);
  const put = a => S.days.forEach((d, i) => { [d.b, d.l, d.d] = a[i]; });
  const score = () => days().reduce((t, d) => { const n = dayNut(S, d); return t + Math.abs(n.kcal - goal.kcal) * GOAL_KCAL + Math.max(0, goal.p - n.p) * GOAL_PROTEIN; }, (over => over > 0 ? 5000 + over * 20 : 0)(-totals(S, now).free));
  const start = copy(); let best = null, low = Infinity;
  for (const r of [40, 60, 80, 100, 125, 150]) {
    put(start); S.rice = r; autoPlan(S, now, mode, goal, rnd); const s = score();
    if (s < low) { low = s; best = [r, copy()]; }
  }
  put(best[1]); S.rice = best[0]; fitRice(S, now, goal.kcal); if (score() > low) S.rice = best[0];
  const n = days().map(d => dayNut(S, d)), avg = k => n.length ? sum(n, k) / n.length : 0;
  return { kcal: avg('kcal'), p: avg('p'), fits: totals(S, now).free >= 0 };
}

/** Use another place's market prices. Prices the user paid or typed stay. */
function setPlace(S, id) {
  if (!isPlace(id)) return; S.place = id; usePlace(id); S.priceDate = PRICE_DATA.asOf;
  S.items.forEach(it => { if (isStart(it)) it.price = priceInfo(it.id, it.type).price; });
}

/* ---------- new plan ---------- */
function newCycle(S, { start, len, budget }) {
  const old = S.days;
  S.history.unshift({ id: uid(), start: S.start, len: old.length, budget: S.budget, eaten: old.reduce((t, d) => t + SLOTS.filter(([k]) => d.done[k]).length, 0), expenses: S.expenses });
  S.start = start; S.budget = budget; S.expenses = []; S.items.forEach(x => { x.owed = 0; });
  S.days = Array.from({ length: clamp(Math.round(len), 1, MAX_DAYS) }, (_, i) => { const d = old[i % old.length]; return blankDay(d.b, d.l, d.d); });
  S.extras = S.extras.filter(x => !x.bought);
}

/* ---------- CSV ---------- */
function toCSV(S) {
  const cell = v => { v = String(v); if (/^[=+\-@\t\r]/.test(v)) v = "'" + v; return `"${v.replace(/"/g, '""')}"`; };
  const rows = [...S.history.flatMap(h => h.expenses), ...S.expenses].sort((a, b) => a.date.localeCompare(b.date));
  return '\ufeff' + [['Date', 'Description', 'Category', 'Amount'], ...rows.map(x => [x.date, x.desc, x.cat, x.amt])].map(r => r.map(cell).join(',')).join('\r\n');
}

if (typeof module !== 'undefined') module.exports = { NEWS_ID, budgetForGoal, minBudgetForGoal, proteinDays, usePlace, setPlace, isPlace, FIRST_DAY, fresh, isSample, emptySample, SODIUM, SEASON, dayEggs, limiter, sameAllDay, quickCost, moreMeals, keepDays, spoiling, runs, repeats, pending, priceOdd, RICE, fullName, priceInfo, priceRange, priceNote, proteinValue, SLOTS, CATS, NUT, uid, sum, round2, clamp, dayDiff, mealNut, dayNut, ingOf, fitRice, planForGoal, stretch, addDays, isDate, defaults, clean, phase, shopping, missing, buyItem, buyExtra, deleteExpense, setDone, totals, byCat, autoPlan, newCycle, toCSV, mealCost, mealOf, itemOf, dayProtein };
