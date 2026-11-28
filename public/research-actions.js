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
  function degrees(value, wrappers) {
    if (typeof value === 'number') return value;
    if (typeof value !== 'string') return NaN;
    const token = value.trim();
    const term = /^([a-z_]+)\(\s*([^()]+?)\s*\)$/.exec(token);
    if (term && !wrappers.includes(term[1])) return NaN;
    const number = term ? term[2] : token;
    return /^[+-]?(?:\d+(?:\.\d+)?|\.\d+)$/.test(number) ? Number(number) : NaN;
  }
  const longitudeDeg = degrees(candidates[0].lon, ['deg', 'degrees', 'longitude_deg', 'aquarius_lon_deg']);
  const toleranceDeg = degrees(candidates[0].tol, ['deg', 'degrees', 'tolerance_deg', 'tol_deg']);
  if (!Number.isFinite(longitudeDeg) || longitudeDeg < 0 || longitudeDeg > 360 ||
      !Number.isFinite(toleranceDeg) || toleranceDeg < 0.1 || toleranceDeg > 5) return null;
  return {longitudeDeg, toleranceDeg, useStarChart: true};
}

// A simulated observation tests the prediction that was selected before running the telescope.
export function hasVerifiedDiscovery(verification, {neptuneLab = false, evidence = [], numericalFailure = false} = {}) {
  if (numericalFailure || verification?.ok !== true || verification.conflicts?.length || !verification.verified?.length)
    return false;
  if (!neptuneLab) return true;
  const parameters = predictionParameters(verification);
  const body = verification.predictions?.[0]?.body;
  if (!parameters || !body || !verification.verified.some(result => result.body === body)) return false;
  return evidence.some(({simulation, testedBody}) =>
    testedBody === body && simulation?.outcome === 'hit' && simulation.useStarChart &&
    simulation.longitudeDeg === parameters.longitudeDeg % 360 && simulation.toleranceDeg === parameters.toleranceDeg
  );
}

export function resolveResearchAction(turn, {archives = [], groundedIds = [], evidence = [], verification, numericalFailure = false} = {}) {
  const suggestion = turn?.next?.[0];
  if (!suggestion) return null;
  numericalFailure ||= Boolean(turn.numericalError);
  const base = {label: suggestion.label, reason: suggestion.reason, prompt: suggestion.prompt};
  const allowed = archives.filter(a => !groundedIds.includes(a.id));
  const {action, evidenceId} = normalizeResearchAction(suggestion, allowed.map(a => a.id));
  if (action === 'request_evidence') {
    const archive = allowed.find(a => a.id === evidenceId);
    return {...base, action, evidenceId, title: archive.title};
  }
  if (action === 'request_experiment') {
    const parameters = predictionParameters(verification);
    const body = verification?.predictions?.[0]?.body;
    if (archives.length && parameters && typeof body === 'string' && /^[a-z][a-z0-9_]*$/.test(body) && !numericalFailure) {
      return {...base, action, parameters, body};
    }
    return {action: 'ask_user', label: '完善可检验预言', reason: '尚无唯一、有效的符号定量预言，或本轮数值检验未通过；不能自动执行巡天。', prompt: '请检查当前数值模型和符号知识库，建立唯一的定量预言及检验条件。'};
  }
  if (action === 'conclude') {
    if (hasVerifiedDiscovery(verification, {neptuneLab: archives.length > 0, evidence, numericalFailure}))
      return {...base, action};
    return {action: 'ask_user', label: '继续验证', reason: '当前执行结果不足以确认发现。', prompt: '请指出尚缺的独立证据或未通过的检验。'};
  }
  if (action === 'continue') return {...base, action};
  return {...base, action: 'ask_user'};
}
