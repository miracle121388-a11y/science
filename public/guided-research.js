/** Limit consecutive provider calls between deliberate user actions. */
export const GUIDED_TURN_LIMIT = 7;

export function researchFingerprint(state, entry, evidence) {
  const clauses = [...new Set((state?.predicates || []).map(item => item.code))].sort();
  return JSON.stringify([
    clauses,
    evidence.map(item => item.id).sort(),
    entry?.discovery?.numericalModel || null,
    (entry?.prunedStates || []).flatMap(item => item.prolog?.conflicts || []),
  ]);
}

/** Every next action is inspected after the preceding turn's real engine results arrive. */
export async function guideResearch({first, inspect, execute, isCurrent, onRound, initialFingerprint}) {
  const seen = new Set([initialFingerprint]);
  const requested = new Set();
  let next = first;
  for (let round = 1; round <= GUIDED_TURN_LIMIT; round++) {
    onRound(round);
    const entry = await next();
    if (!entry || !isCurrent(entry)) return;
    const {action, fingerprint, checkFailed} = inspect(entry);
    if (checkFailed) return {entry, note: '本轮校验未通过，自动推演已暂停。'};
    if (!action || !['continue', 'request_evidence'].includes(action.action)) return;
    if (action.action === 'continue' && seen.has(fingerprint))
      return {entry, note: '本轮没有新的证据、规则或模型，自动推演已暂停。'};
    if (action.action === 'request_evidence' && requested.has(action.evidenceId))
      return {entry, note: '这份档案已经调取过，自动推演已暂停。'};
    if (round === GUIDED_TURN_LIMIT)
      return {entry, note: `已完成 ${round} 轮自动推演，可查看结果后继续。`};
    seen.add(fingerprint);
    if (action.action === 'request_evidence') requested.add(action.evidenceId);
    next = () => execute(entry, action);
  }
}
