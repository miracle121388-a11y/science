import {button, el} from './ui.js';
import {predictionParameters} from './research-actions.js';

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

export function renderNeptuneTrace(entry, numericalRun, verified) {
  const trace = el('ul', null, 'demo-tool-trace');
  trace.setAttribute('aria-label', '本轮工具执行记录');
  const verification = entry.prologVerification;
  const pruned = (entry.prunedStates || []).filter(state => state.prolog?.ok && state.prolog.conflicts?.length);
  function row(tool, result) {
    const line = el('li');
    line.append(el('strong', tool), el('span', result));
    trace.append(line);
  }

  if (!verification?.ok) {
    row('Prolog', verification?.error || '尚未完成校验');
  } else {
    const query = Number.isInteger(verification.clauseCount) ? `载入 ${verification.clauseCount} 条子句` : '查询完成';
    let result = '主线未推出冲突';
    if (verification.conflicts?.length) result = `主线出现 ${verification.conflicts.length} 项冲突`;
    else if (pruned.length) result = '排除' + pruned.map(branch => `「${branch.shortTitle || branch.title}」`).join('、');
    else if (verified) result = '模拟观测支持先前预测';
    else {
      const prediction = predictionParameters(verification);
      if (prediction) result = `预测黄经 ${prediction.longitudeDeg}° ± ${prediction.toleranceDeg}°`;
    }
    row('Prolog', query + ' · ' + result);
  }

  if (numericalRun) {
    if (!numericalRun.ok) row('数值检验', numericalRun.errors?.[0] || '模型无法求值');
    else {
      const failed = numericalRun.checks?.filter(check => !check.passed) || [];
      const count = numericalRun.checks?.length || 0;
      row('数值检验', failed.length ? `${failed.length} 项未通过 · ${failed[0].label}`
        : count ? `${count} 项通过` : '模型已求值，本轮未设置检验项');
    }
  }
  return trace;
}
