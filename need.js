'use strict';
/* Chooses meals, and works out the food budget a goal needs, away from the screen so the app never freezes while it thinks. */
importScripts('prices.js', 'core.js');
onmessage = e => {
  const { key, S, now, goal, mode } = e.data; let val = null, more = false;
  try { usePlace(S.place); if (mode) { planForGoal(S, now, mode, goal); val = { days: S.days, rice: S.rice }; } else { val = budgetForGoal(S, now, goal); more = val > 0; } } catch { /* no answer */ }
  postMessage({ key, val, more });
  // The lowest budget takes longer, so it follows by itself.
  if (more) { let min = null; try { min = minBudgetForGoal(S, now, goal, val); } catch { /* no answer */ } postMessage({ key, val, min }); }
};
