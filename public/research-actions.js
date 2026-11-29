import {isGroundedForecast, isSubmittedArchive, matchesTelescopeReceipt} from './neptune-grounding.js';

// Shared, allowlisted interaction protocol. No tool runs from model text alone.

export function normalizeResearchAction(raw, allowedArchiveIds = []) {
  if (!raw || typeof raw !== 'object') return {};
  const action = raw.action;
  if (['request_evidence', 'ask_user'].includes(action) && allowedArchiveIds.includes(raw.evidenceId))
    return {action: 'request_evidence', evidenceId: raw.evidenceId};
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

function forecastFrom(verification) {
  const parameters = predictionParameters(verification);
  const body = verification?.predictions?.[0]?.body;
  return parameters && typeof body === 'string' && /^[a-z][a-z0-9_]*$/.test(body)
    ? {body, ...parameters} : null;
}

// The archive program can finish testing its own pre-registered position even if an
// unrelated model proposal fails. Its proof cannot validate the proposed orbit model.
export function hasVerifiedDiscovery(verification, {neptuneLab = false, evidence = [], numericalFailure = false} = {}) {
  if (!neptuneLab) return !numericalFailure && verification?.ok === true &&
    !verification.conflicts?.length && Boolean(verification.verified?.length);
  const proof = verification?.toolVerification ?? verification;
  const forecast = forecastFrom(proof);
  if (!forecast || !proof.verified?.some(result => result.body === forecast.body)) return false;
  if (verification?.toolVerification) {
    if (!isGroundedForecast(evidence, forecast)) return false;
  } else if (numericalFailure) return false;
  return evidence.some(item => item.simulation?.outcome === 'hit' && matchesTelescopeReceipt(item, forecast));
}

function modelPredictsWindow(turn, run, evidence, forecast) {
  if (!run?.ok || !run.checks?.length || run.checks.some(check => !check.passed)) return false;
  const sources = turn?.hypotheses?.find(hyp => hyp.id === forecast.body)?.evidence || [];
  if (!evidence.some(item => !item.simulation && item.kind !== 'case-prediction' && sources.includes(item.id))) return false;
  const values = run.rows.at(-1);
  const outputs = turn.numericalModel?.outputs || [];
  function hasAngle(name, expected) {
    return outputs.some(column => {
      if (!name.test(column.id + ' ' + (column.label || '')) || !['deg', 'rad'].includes(column.unit)) return false;
      const degrees = values?.[column.id] * (column.unit === 'rad' ? 180 / Math.PI : 1);
      return Math.abs(degrees - expected) < 1e-8;
    });
  }
  return hasAngle(/longitude|(?:^|_)lon(?:_| |$)|黄经/i, forecast.longitudeDeg) &&
    hasAngle(/toleranc|(?:^|_)tol(?:_| |$)|容差/i, forecast.toleranceDeg);
}

function pickArchive(allowed, text) {
  const query = String(text).toLowerCase();
  const scored = allowed.map(archive => {
    const titleParts = archive.title.split(/[与和、的·]/).filter(part => part.length >= 2);
    const terms = [archive.title, ...titleParts, ...(archive.topics || [])];
    const score = [...new Set(terms)].reduce((total, term) =>
      total + (term && query.includes(term.toLowerCase()) ? term.length : 0), 0);
    return {archive, score};
  }).filter(item => item.score > 0).sort((a, b) => b.score - a.score);
  return scored[0]?.archive;
}

function readArchive(archive, reason) {
  return {action: 'request_evidence', evidenceId: archive.id, title: archive.title,
    label: '调取' + archive.title, reason: reason || '这份目录记录与当前待检验的问题相关。',
    prompt: '读取并引用「' + archive.title + '」的已提交内容，检验相关假说。指出档案实际能支持什么，以及还缺哪些数据。'};
}

function repairAction(detail) {
  return {action: 'repair', label: '修复未通过的检验', reason: detail || '本轮程序未通过检验。',
    prompt: '根据实际返回的错误修复本轮提案，沿用已接地事实和上一次可执行的知识库。缺少反演条件时省略数值模型，说明缺项。不要编造拟合结果或将失败提案作为事实。'};
}

export function confirmsExperiment(text, action) {
  if (action?.action !== 'request_experiment') return false;
  return /^(?:好(?:的)?|可以|同意|确认|是(?:的)?|执行(?:模拟)?观测|确认(?:执行)?(?:模拟)?观测|按(?:这个|此)预(?:测|报)(?:执行)?(?:模拟)?观测)[。！!\s]*$/.test(String(text).trim());
}

export function resolveResearchAction(turn, {archives = [], groundedIds = [], evidence = [], verification,
  numericalFailure = false, numericalRun, errorDetail, followUpAfterTest = false} = {}) {
  const suggestions = turn?.next || [];
  const suggestion = suggestions[0] || {};
  const lab = archives.length > 0;
  numericalFailure ||= Boolean(turn?.numericalError);
  const allowed = archives.filter(archive => {
    const record = evidence.find(item => item.id === archive.id);
    if (!record) return !groundedIds.includes(archive.id);
    return archive.text ? !isSubmittedArchive(record, archive.id) : false;
  });
  const base = {label: suggestion.label, reason: suggestion.reason, prompt: suggestion.prompt};
  const action = normalizeResearchAction(suggestion, allowed.map(a => a.id)).action;
  if (!lab) {
    if (!suggestions.length) return null;
    if (action === 'continue' || (action === 'conclude' && hasVerifiedDiscovery(verification, {numericalFailure})))
      return {...base, action};
    return {...base, action: 'ask_user'};
  }

  const failedCandidate = turn?.hypotheses?.find(hyp => hyp._prologCheck?.ok === false);
  const failed = numericalFailure || verification?.ok === false || verification?.toolVerification?.ok === false ||
    Boolean(verification?.conflicts?.length) || Boolean(failedCandidate);
  const failureDetail = errorDetail || verification?.error || turn?.numericalError || failedCandidate?._prologCheck.error;
  // A fresh user question can use the earlier match as context, without automatically
  // launching another experiment or presenting the old result as the new answer.
  if (followUpAfterTest) return failed ? repairAction(failureDetail) : {action: 'answer', label: '已回答追问'};

  if (hasVerifiedDiscovery(verification, {neptuneLab: true, evidence, numericalFailure: numericalFailure || Boolean(failedCandidate)})) {
    return {action: 'conclude', label: '预测天区获模拟观测支持',
      reason: '已提交的模拟报告命中先前登记的天区，Prolog 已核对目标与搜索窗口。行星轨道和 133″ 残差的定量拟合仍需独立检验。'};
  }

  const proof = verification?.toolVerification ?? verification;
  const forecast = forecastFrom(proof);
  const sourceBacked = forecast && isGroundedForecast(evidence, forecast);
  const usable = forecast && ((sourceBacked && (verification?.toolVerification || !failed)) ||
    (!failed && !verification?.toolVerification && modelPredictsWindow(turn, numericalRun, evidence, forecast)));
  const tested = forecast && evidence.find(item => matchesTelescopeReceipt(item, forecast));
  const experiment = usable && !tested ? {
    action: 'request_experiment', label: '检验预测天区',
    ...(sourceBacked ? {sourceTitle: archives.find(item => item.kind === 'case-prediction' &&
      evidence.some(ev => isSubmittedArchive(ev, item.id)))?.title} : {}),
    reason: sourceBacked ? 'Prolog 已从提交的巡天预报中读出目标与搜索窗口。' : '符号查询已给出可用模拟望远镜检验的位置和容差。',
    body: forecast.body, parameters: {longitudeDeg: forecast.longitudeDeg, toleranceDeg: forecast.toleranceDeg, useStarChart: true},
  } : null;

  if (failed) return experiment && sourceBacked && verification?.toolVerification?.ok
    ? experiment : repairAction(failureDetail);

  // Prefer an explicit, relevant catalog request. Never read a fixed list in order.
  const requested = allowed.find(item => suggestion.evidenceId === item.id);
  if (requested && ['request_evidence', 'ask_user'].includes(suggestion.action)) return readArchive(requested, suggestion.reason);
  const requestedText = [suggestion.label, suggestion.reason, suggestion.prompt].filter(Boolean).join(' ');
  const byTopic = pickArchive(allowed, requestedText);
  if (byTopic && (action === 'request_evidence' || action === 'ask_user')) return readArchive(byTopic, suggestion.reason);

  if (experiment) return experiment;
  if (tested) {
    if (tested.simulation.outcome === 'hit')
      return repairAction('模拟报告已提交，但验证程序还没有导出对该预测的匹配。');
    if (byTopic) return readArchive(byTopic, suggestion.reason);
    return {action: 'ask_user', label: '这次巡天没有确认目标', reason: '已检查过同一个搜索窗口。检验新的预报需要不同的坐标依据或观测资料。'};
  }

  if (byTopic) return readArchive(byTopic, suggestion.reason);
  if (['request_experiment', 'conclude'].includes(suggestion.action) || forecast) {
    const forecastArchive = allowed.find(item => item.kind === 'case-prediction');
    if (forecastArchive) return readArchive(forecastArchive, '先查验观测前登记的巡天预报和容差。');
  }
  if (action === 'continue' || action === 'ask_user') {
    const alternative = suggestions.slice(1).find(step => step.action === 'request_evidence' && allowed.some(item => item.id === step.evidenceId));
    if (alternative) return readArchive(allowed.find(item => item.id === alternative.evidenceId), alternative.reason);
    // Generic hand-offs can often be answered by a test already proposed by the agent.
    if (/下一步|哪份|哪个|选择|继续|还需.*资料/.test(requestedText)) {
      const tests = (turn.hypotheses || []).filter(hyp => hyp.status !== 'falsified');
      const relevant = pickArchive(allowed, tests.map(hyp => hyp.label + ' ' + hyp.test).join(' '));
      if (relevant) return readArchive(relevant);
    }
    return {...base, action};
  }
  return {action: 'ask_user', label: '缺少可检验的预测', reason: '需要有来源的预测目标、坐标和容差，或能给出该窗口的已检验模型。'};
}
