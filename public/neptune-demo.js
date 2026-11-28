import {button, el} from './ui.js';
import {predictionParameters} from './research-actions.js';

// Keep the same form and listeners when moving between the demo and the workbench.
export function updateDemoComposer(neptuneLab) {
  const composer = document.querySelector('#composer');
  const drawer = document.querySelector('#demoManual');
  // A saved or manually adjusted pane width takes precedence over the demo default.
  if (!document.querySelector('.studio').style.getPropertyValue('--knowledge-width')) {
    document.querySelector('#studioSplit').setAttribute('aria-valuenow', neptuneLab ? '44' : '55');
  }
  if (neptuneLab && !drawer) {
    const details = el('details');
    details.id = 'demoManual';
    details.append(el('summary', '提问与手动工具'));
    composer.before(details);
    details.append(composer);
  } else if (!neptuneLab && drawer) {
    drawer.replaceWith(composer);
  }
}

export function renderNeptuneBrief({hasTurns, busy, configured, restart, onStart}) {
  const card = el('section', null, hasTurns ? 'demo-case-heading' : 'demo-brief');
  if (hasTurns) {
    card.append(el('h2', '天王星的轨道偏差'));
    if (restart) {
      const reset = button('重新开始', restart, 'ns-brief-link');
      reset.disabled = busy;
      card.append(reset);
    }
    return card;
  }

  card.append(
    el('p', '1845 年  /  神经符号科学发现', 'demo-dateline'),
    el('h2', '天王星为何偏离了预测轨道？'),
  );
  const reading = el('figure', null, 'demo-reading');
  const amount = el('strong', '133');
  amount.append(el('span', '″'));
  amount.setAttribute('aria-label', '约 133 角秒');
  const scale = el('div', null, 'demo-arc-scale');
  scale.setAttribute('aria-hidden', 'true');
  for (const value of [0, 60, 120, 180]) scale.append(el('span', String(value)));
  reading.append(amount, el('figcaption', '实测黄经与七行星星历的偏差'), scale);
  card.append(reading);
  card.append(el('p', 'Agent 调取档案、提出假说。Prolog 检验哪些假说与证据冲突。形成预测后，由你启动模拟巡天。', 'demo-intro'));
  if (configured && onStart && !busy) {
    card.append(button('开始研究', onStart, 'primary-btn demo-start'));
  } else if (!configured) {
    const replay = el('a', '查看历史推演', 'demo-start');
    replay.href = '/?case=neptune';
    card.append(el('p', '实时推演需要在服务端配置模型密钥。', 'demo-service-note'), replay);
  }
  return card;
}

export function renderNeptuneFinding(entry, numericalRun, concluded) {
  const box = el('section', null, 'demo-finding');
  const verification = entry.prologVerification;
  const pruned = (entry.prunedStates || []).filter(state => state.prolog?.ok && state.prolog.conflicts?.length);
  const failed = numericalRun?.checks?.find(check => !check.passed);
  let title;
  let detail;
  if (!verification?.ok) {
    title = verification?.error ? '符号校验未完成' : '等待符号校验';
    detail = verification?.error;
  } else if (numericalRun && (!numericalRun.ok || failed)) {
    title = '数值检验未通过';
    detail = failed?.label || numericalRun.errors?.[0];
  } else if (verification.conflicts?.length) {
    title = '当前规则存在冲突';
    const conflict = verification.conflicts[0];
    detail = `${conflict.conflictType} · ${conflict.detail}`;
  } else if (concluded) {
    title = '模拟巡天命中预测天区';
    detail = '模拟望远镜报告已提交，Prolog 从当前规则推出验证结论。';
  } else if (pruned.length) {
    title = `排除「${pruned[0].shortTitle || pruned[0].title}」`;
    const hypothesis = entry.discovery.hypotheses?.find(item => item.label === pruned[0].shortTitle);
    const cited = entry.context?.evidence?.find(item => item.summary && hypothesis?.evidence?.includes(item.id));
    detail = cited?.summary || 'Prolog 在这一分支上推出冲突，后续推演将沿其他解释继续。';
  } else {
    const prediction = predictionParameters(verification);
    if (prediction) {
      title = `预测黄经 ${prediction.longitudeDeg}° ± ${prediction.toleranceDeg}°`;
      detail = '这组坐标来自 Prolog 的预测查询，可用模拟望远镜检验。';
    } else {
      title = '当前规则未推出冲突';
      detail = '候选解释仍可接受后续观测的检验。';
    }
  }
  box.append(el('h3', '检验结果'), el('strong', title));
  if (detail) box.append(el('p', detail));

  const titles = (entry.submittedEvidence || []).map(item => item.title).filter(Boolean);
  if (titles.length) box.append(el('p', '本轮资料　' + titles.join('、'), 'demo-source-note'));
  return box;
}
