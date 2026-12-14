"use strict";

// Per-account daily generation quota. Protects the owner's provider token
// from being drained by a public demo while keeping the limit generous
// enough for real use. Only successful generations are recorded, so only
// they count against the quota.
function generationsToday(generations, today) {
  return generations.filter(
    (generation) =>
      typeof generation.createdAt === "string" &&
      generation.createdAt.slice(0, 10) === today,
  ).length;
}

function quotaStatus(generations, today, dailyLimit) {
  const used = generationsToday(generations, today);
  return {
    used,
    dailyLimit,
    remaining: Math.max(0, dailyLimit - used),
    exceeded: used >= dailyLimit,
  };
}

module.exports = { generationsToday, quotaStatus };
