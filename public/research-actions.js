// Shared, allowlisted interaction protocol. No tool runs from model text alone.

export function normalizeResearchAction(raw, allowedArchiveIds = []) {
  if (!raw || typeof raw !== 'object') return {};
  const action = raw.action;
  if (action === 'request_evidence' && allowedArchiveIds.includes(raw.evidenceId))
    return {action, evidenceId: raw.evidenceId};
  if (['request_experiment', 'continue', 'conclude', 'ask_user'].includes(action))
    return {action};
  return action ? {action: 'ask_user'} : {};
}

export function predictionParameters(verification) {
  if (verification?.ok !== true || verification.conflicts?.length) return null;
  const candidates = verification.predictions || [];
  if (candidates.length !== 1) return null;
  function degrees(value) {
    if (typeof value !== 'number' && typeof value !== 'string') return NaN;
    const s = String(value).trim();
    const match = /^(?:(?:deg|degrees|longitude_deg|tolerance_deg)\(\s*)?([+-]?(?:\d+(?:\.\d+)?|\.\d+))(?:\s*\))?$/.exec(s);
    if (!match || s.includes('(') !== s.includes(')')) return NaN;
    return Number(match[1]);
  }
  const longitudeDeg = degrees(candidates[0].lon), toleranceDeg = degrees(candidates[0].tol);
  if (!Number.isFinite(longitudeDeg) || longitudeDeg < 0 || longitudeDeg > 360 ||
      !Number.isFinite(toleranceDeg) || toleranceDeg < 0.1 || toleranceDeg > 5) return null;
  return {longitudeDeg, toleranceDeg, useStarChart: true};
}

export function resolveResearchAction(turn, {archives = [], groundedIds = [], verification, numericalFailure = false} = {}) {
  const suggestion = turn?.next?.[0];
  if (!suggestion) return null;
  const base = {label: suggestion.label, reason: suggestion.reason, prompt: suggestion.prompt};
  const allowed = archives.filter(a => !groundedIds.includes(a.id));
  const {action, evidenceId} = normalizeResearchAction(suggestion, allowed.map(a => a.id));
  if (action === 'request_evidence') {
    const archive = allowed.find(a => a.id === evidenceId);
    return {...base, action, evidenceId, title: archive.title};
  }
  if (action === 'request_experiment') {
    const parameters = predictionParameters(verification);
    if (archives.length && parameters && !numericalFailure) return {...base, action, parameters};
    return {action: 'ask_user', label: '完善可检验预言', reason: '尚无唯一、有效的符号定量预言，或本轮数值检验未通过；不能自动执行巡天。', prompt: '请检查当前数值模型和符号知识库，建立唯一的定量预言及检验条件。'};
  }
  if (action === 'conclude') {
    if (verification?.ok === true && !verification.conflicts?.length && verification.verified?.length && !numericalFailure)
      return {...base, action};
    return {action: 'ask_user', label: '继续验证', reason: '当前执行结果不足以确认发现。', prompt: '请指出尚缺的独立证据或未通过的检验。'};
  }
  if (action === 'continue') return {...base, action};
  return {...base, action: 'ask_user'};
}
