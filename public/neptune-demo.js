import {button, el} from './ui.js';
import {predictionParameters} from './research-actions.js';
import {NEPTUNE_TRUE_EPHEMERIS_1846} from './neptune-grounding.js';

export function renderNeptuneBrief({hasTurns, busy, configured, restart}) {
  const brief = el('section', null, 'demo-conversation-intro');
  if (hasTurns) {
    if (restart) {
      const reset = button('重新开始', restart, 'ns-brief-link');
      reset.disabled = busy;
      brief.append(reset);
    }
    return brief;
  }
  brief.append(
    el('h2', '从天王星的轨道偏差开始'),
    el('p', '1845 年，天王星的观测黄经与七行星星历相差约 133″。我可以比对案例档案，提出候选解释，再用 Prolog 检查哪些解释与观测冲突。'),
  );
  if (!configured) brief.append(el('p', '实时对话需要在服务端配置模型密钥。你也可以打开下方的历史推演。', 'ns-muted-note'));

  const references = el('details', null, 'demo-references');
  references.open = true;
  references.append(el('summary', '案例回放'));
  for (const [url, title] of [
    ['/?case=neptune&state=N2', '海王星 · 仪器误差能解释轨道偏差吗？'],
    ['/?case=pluto&state=S7', '冥王星 · 一圈尘埃能解释轨道摄动吗？'],
  ]) {
    const link = el('a', title);
    link.href = url;
    references.append(link);
  }
  brief.append(references);
  return brief;
}

function newPrunedLabels(entry, alreadySeen) {
  const seen = new Set(alreadySeen);
  const labels = [];
  for (const branch of entry.prunedStates || []) {
    if (!branch.prolog?.ok || !branch.prolog.conflicts?.length) continue;
    const label = branch.shortTitle || branch.title;
    if (!label || label === '冲突规则补丁' || branch.title?.startsWith('规则冲突剪枝') || seen.has(label)) continue;
    seen.add(label);
    labels.push(label);
  }
  return labels;
}

export function neptuneTurnFinding(entry, {action, verified, failed, previouslyPrunedLabels = []}) {
  const verification = entry.prologVerification;
  const window = predictionParameters(verification?.toolVerification) || predictionParameters(verification);
  if (verified && window) {
    const measured = NEPTUNE_TRUE_EPHEMERIS_1846;
    return {
      title: '模拟巡天命中预测天区',
      summary: `预报黄经为 ${window.longitudeDeg}° ± ${window.toleranceDeg}°。模拟报告记录到黄经 ${measured.longitudeDeg}° 的 ${measured.magnitude.toFixed(1)} 等目标，次夜复测呈逆行。位置预报得到支持，质量和轨道参数仍需独立检验。`,
    };
  }
  if (action?.action === 'request_experiment' && action.parameters && (!failed || action.sourceTitle || predictionParameters(verification?.toolVerification))) {
    const {longitudeDeg, toleranceDeg} = action.parameters;
    return {
      title: '已有可供巡天检验的位置预报',
      summary: (action.sourceTitle ? `《${action.sourceTitle}》给出的` : '符号查询给出的') +
        `搜索中心为黄经 ${longitudeDeg}°，容差为 ±${toleranceDeg}°。`,
    };
  }
  if (failed) {
    return {
      title: '本轮模型尚未通过检验',
      summary: '这次计算没有给出可采用的新结论。',
    };
  }
  if (entry.context?.followUpAfterTest) {
    return {title: entry.discovery?.title || '关于这次观测', summary: entry.discovery?.summary || ''};
  }
  const pruned = newPrunedLabels(entry, previouslyPrunedLabels);
  if (pruned.length) {
    const hypotheses = entry.discovery?.hypotheses || [];
    const cited = hypotheses.filter(h => pruned.includes(h.label)).flatMap(h => h.evidence || []);
    const source = entry.context?.evidence?.find(item => cited.includes(item.id) && item.summary);
    return {
      title: pruned.length === 1 ? `「${pruned[0]}」与当前约束冲突` : `${pruned.length} 个候选解释与当前约束冲突`,
      summary: source?.summary || 'Prolog 在对应的假说分支上推出了冲突。可展开查看触发的证据和规则。',
    };
  }
  if (entry.prunedStates?.length) {
    return {title: '已复核当前约束', summary: '本轮没有新增被排除的假说。'};
  }
  return {title: entry.discovery?.title || '本轮推演', summary: entry.discovery?.summary || ''};
}

export function renderNeptuneTrace(entry, numericalRun, verified, previouslyPrunedLabels = []) {
  const trace = el('ul', null, 'demo-tool-trace');
  trace.setAttribute('aria-label', '本轮工具执行记录');
  const verification = entry.prologVerification;
  function row(tool, result, tone) {
    const line = el('li');
    line.dataset.tone = tone || 'pass';
    line.append(el('strong', tool), el('span', result));
    trace.append(line);
  }

  if (!verification?.ok) {
    row('Prolog', verification?.error ? '本轮规则执行中断' : '尚无执行结果', 'fail');
  } else {
    const query = Number.isInteger(verification.clauseCount) ? `载入 ${verification.clauseCount} 条子句` : '查询完成';
    const pruned = newPrunedLabels(entry, previouslyPrunedLabels);
    let result = '主线未推出冲突';
    let tone = 'pass';
    if (verification.conflicts?.length) {
      result = `主线出现 ${verification.conflicts.length} 项冲突`;
      tone = 'fail';
    } else if (pruned.length) {
      result = '排除' + pruned.map(label => `「${label}」`).join('、');
      tone = 'prune';
    } else if (verified && !verification.toolVerification) result = '已核对模拟观测';
    row('Prolog', query + ' · ' + result, tone);
  }
  if (!entry.context?.followUpAfterTest && verification?.toolVerification?.ok && predictionParameters(verification.toolVerification)) {
    row('预报核对', verified ? '已匹配预测与模拟巡天报告' : '已读取预报天区');
  }
  if (numericalRun) {
    if (!numericalRun.ok) row('数值检验', '模型未能求值', 'fail');
    else {
      const failed = numericalRun.checks?.filter(check => !check.passed) || [];
      const count = numericalRun.checks?.length || 0;
      row('数值检验', failed.length ? `${failed.length} 项未通过`
        : count ? `${count} 项通过` : '模型已求值，本轮未设置检验项', failed.length ? 'fail' : 'pass');
    }
  }
  return trace;
}
