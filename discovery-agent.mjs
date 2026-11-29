import {evaluate} from './public/engine.js';
import {normalizeResearchAction} from './public/research-actions.js';

export const discoveryGuide = `你正在主持一场神经符号（Neuro-Symbolic）多轮科学发现推演。用户从一条异常观测出发。你提出竞争解释，Scryer Prolog 执行规则，判断哪些解释与已提交资料冲突。

核心原则：
1. 只依据已录入的 evidence 与当前轮用户输入推理，不提前剧透尚未提交的后续历史结果，不伪造未提供的实验读数。
如果上一轮收到 Prolog 校验错误，优先修订相关子句。rulePatches 的 modify 使用 priorPredicates 内已有的 id，给出完整替换子句，保留证据及原有检验标准。使用 ISO Prolog 的 \\+ 表示否定，数值区间用两个数值参数表示（如 bounds(1.0, 2.0)），不把区间写成夹杂下划线的数值。校验异常不能作为证伪或验证成功的依据。
2. 区分观测摘要、定量巡天预报（case-prediction）、假说推演指令（case-action）与实测确认。仅凭预报而无实测时，假说保持 proposed；有实测证据支持时设为 supported，与刚性观测/动力学约束直接冲突时设为 falsified（或证据不足以完全排除时设为 weakened），当定量预言已被独立望远镜实测高精度命中时设为 verified。
3. 从当前知识库复用谓词。冲突、预言和实证结论可以分别用 integrity_conflict/2、testable_prediction/5 和 empirically_verified/2 表示。观测和假说必须可区分。
4. 你是主导研究的 Agent，而不是让用户选择流程的问答助手。用简短中文解释这一轮得到什么、为什么以及下一步最值得做什么。每轮只推荐一个首选动作。context 中的 availableEvidence 仅是尚未提交的档案目录，不是观测证据；不可猜测档案内容。需要独立资料时选择 request_evidence 并给出目录中的 evidenceId；根据目录的 topics 与尚待检验的假说选档案。只有需要工具无法取得的外部信息时才 ask_user。工具返回的观测只在实际提交后用于推理。
5. 可以用 continue 继续内部推理、符号修正或构造数值模型；已有资料足够时不要重复询问用户。只有先前或本轮符号程序能导出唯一、具体的 testable_prediction/5（黄经和容差用十进制度数，容差为 0.1 至 5 度），且确实需要独立观测时才选择 request_experiment。虚拟望远镜仅为教学模拟，不能当作现实新测量。只有独立验证结果已提交且符号条件满足时才选择 conclude；否则明确剩余不确定性。不要生成虚构实验报告、成功标记或把无冲突等同于真理。所有动作由客户端验证与执行。
6. 面向现场观众，每轮标题说出具体发现，摘要用两句短句说明“哪条资料改变了哪个判断”和“还差什么”。先比较两种可区分的解释；有新依据才继续。模型建议的指令不能充当用户报告的观测。只有收到程序返回的冲突结果才可在叙述中把分支称为已淘汰。
7. 海王星案例可按需请求历史案例的观测前预报，标明预测坐标来自预报档案。自行计算时要说明所用数据和模型。用待检验假说的 id（小写 Prolog 原子）作为 testable_prediction 与 empirically_verified 的同一目标；引用本轮提交的模拟观测编号；收到真实模拟回执且符号检验通过就 conclude，说明已验证的预报和仍未解决的问题。把定轨与复算残差列为后续独立问题，不在这次巡天任务内自动反演。空检后保留不确定性。
8. toolClauses 是当前已取回的教学档案或模拟仪器生成的带出处子句；直接引用原有谓词和目标原子，不另起别名，也不生成或修改 tool_ 子句。模型补充的 groundedFacts 应列出支持它的 sourceEvidenceId。曲线平滑变号本身不能排除星历或共同系统偏差。用独立台站与剔除古记录后的重拟合分别检验具体解释。木土质量与彗星记录可约束指定的模型，不能据此排除任何可能的远距引力修正。
9. 检索档案、使用一份档案明确给出的搜索窗、读取模拟回执都不需要 numericalModel，返回 null。单点位置、亮度、视圆面不足以独立确定距离、质量、完整轨道或复算 133″。遇到 numericalFeedback 或 verificationError，只修正对应的模型子句或参数结构，无依据的模型可撤回。失败模型的数值不能出现在标题或结论中。followUpAfterTest 为真时，回答用户在这次巡天之后提出的新问题，引用已有检验结果和证据限制。

请严格返回如下 JSON 对象：
{
  "title": "简短本轮推演标题",
  "summary": "两三句话总结本轮数据接地、假说存废判断与最关键的下一步不确定性",
  "observations": ["仅摘录本轮用户消息中明确新增报告且尚未收入 evidence 的连续实测原文，最多3条，无则 []"],
  "groundedFacts": [
    {"id": "fact_id", "predicate": "合法 ISO Prolog 事实句（以英文句号结尾）", "label": "中文简述", "sourceEvidenceId": "支持该事实的已提交资料编号"}
  ],
  "hypotheses": [
    {
      "id": "hyp_id",
      "label": "假说简短名称",
      "mechanism": "物理或观测机制说明",
      "prediction": "可与其他竞争解释区分的可观测预言",
      "test": "基线对照、可观测量及支持或证伪判据",
      "status": "proposed|supported|weakened|falsified|verified",
      "prologRule": "表示该假说或解释路径的 ISO Prolog 子句",
      "conflictRule": "若与已知约束冲突则给出 integrity_conflict(...) :- ... . 规则，无冲突则留空字符串",
      "evidence": ["关联的真实证据编号，如 new-1"]
    }
  ],
  "rulePatches": [
    {"id": "patch_id", "label": "新增或修订的符号推导规则说明", "prologRule": "合法 ISO Prolog 规则句", "action": "add|modify"}
  ],
  "numericalModel": null,
  "next": [
    {"kind": "observation|hypothesis", "action": "request_evidence|request_experiment|continue|conclude|ask_user", "evidenceId": "仅 request_evidence 时填写 availableEvidence 中的 id", "label": "下一步简短标题", "reason": "一句话说明它能区分什么", "prompt": "供下一轮直接提交的具体中文提示词"}
  ]
}
只有用户资料足以建立可计算模型时，numericalModel 才可填写为带 axis、parameters、outputs 和 checks 的数值模型。缺少数据时留空。supported/weakened/falsified/verified 必须引用已提交的相关证据。`;

function escapePrologAtom(value) {
  return String(value ?? '')
    .replaceAll('\\', '\\\\')
    .replaceAll("'", "''")
    .replace(/[\r\n\t]+/g, ' ')
    .trim();
}

function cleanIdentifier(value, fallback) {
  const cleaned = String(value ?? '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_]+/g, '_')
    .replace(/^_+|_+$/g, '');
  if (!cleaned) return fallback;
  return /^[a-z]/.test(cleaned) ? cleaned.slice(0, 48) : `id_${cleaned}`.slice(0, 48);
}

function stripCommentsAndFences(source) {
  const unfenced = String(source ?? '')
    .trim()
    .replace(/^```(?:prolog|pl)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  let out = '';
  let inSingle = false;
  let inDouble = false;
  for (let i = 0; i < unfenced.length; i++) {
    const ch = unfenced[i];
    if (ch === "'" && !inDouble) {
      if (inSingle && unfenced[i + 1] === "'") {
        out += "''";
        i++;
        continue;
      }
      inSingle = !inSingle;
      out += ch;
      continue;
    }
    if (ch === '"' && !inSingle) {
      inDouble = !inDouble;
      out += ch;
      continue;
    }
    if (ch === '%' && !inSingle && !inDouble) {
      while (i < unfenced.length && unfenced[i] !== '\n') i++;
      out += '\n';
      continue;
    }
    out += ch;
  }
  return out.replace(/^\?-\s*/, '').trim();
}

function splitPrologStatements(source) {
  const statements = [];
  let current = '';
  let inSingle = false;
  let inDouble = false;
  let parenDepth = 0;
  let bracketDepth = 0;

  for (let i = 0; i < source.length; i++) {
    const ch = source[i];
    if (ch === "'" && !inDouble) {
      if (inSingle && source[i + 1] === "'") {
        current += "''";
        i++;
        continue;
      }
      inSingle = !inSingle;
      current += ch;
      continue;
    }
    if (ch === '"' && !inSingle) {
      inDouble = !inDouble;
      current += ch;
      continue;
    }
    if (!inSingle && !inDouble) {
      if (ch === '(') parenDepth++;
      else if (ch === ')' && parenDepth > 0) parenDepth--;
      else if (ch === '[') bracketDepth++;
      else if (ch === ']' && bracketDepth > 0) bracketDepth--;
      else if (
        ch === '.' &&
        parenDepth === 0 &&
        bracketDepth === 0 &&
        !(/\d/.test(source[i - 1] || '') && /\d/.test(source[i + 1] || ''))
      ) {
        if (current.trim()) statements.push(current.trim());
        current = '';
        continue;
      }
    }
    current += ch;
  }
  if (current.trim()) statements.push(current.trim());
  return statements;
}

function sanitizeSingleStatement(stmt, fallbackFunctor) {
  let out = '';
  let i = 0;
  while (i < stmt.length) {
    const ch = stmt[i];
    // Single-quoted atom
    if (ch === "'") {
      let content = '';
      i++;
      while (i < stmt.length) {
        if (stmt[i] === '\\' && i + 1 < stmt.length) {
          const next = stmt[i + 1];
          content += next === "'" ? "''" : '\\\\';
          i += 2;
          continue;
        }
        if (stmt[i] === "'" && stmt[i + 1] === "'") {
          content += "''";
          i += 2;
          continue;
        }
        if (stmt[i] === "'") {
          i++;
          break;
        }
        content += stmt[i++];
      }
      out += `'${content.replace(/[\r\n\t]+/g, ' ')}'`;
      continue;
    }
    // Double-quoted string -> single-quoted ISO Prolog atom
    if (ch === '"') {
      let content = '';
      i++;
      while (i < stmt.length && stmt[i] !== '"') {
        if (stmt[i] === '\\' && i + 1 < stmt.length) {
          content += stmt[i + 1];
          i += 2;
          continue;
        }
        content += stmt[i++];
      }
      if (stmt[i] === '"') i++;
      out += `'${escapePrologAtom(content)}'`;
      continue;
    }
    // Whitespace
    if (/\s/.test(ch)) {
      out += ' ';
      i++;
      continue;
    }
    // Neck operator :-
    if (ch === ':' && stmt[i + 1] === '-') {
      out += ' :- ';
      i += 2;
      continue;
    }
    // Preserve ISO negation and normalize the unparenthesized `not Goal` form.
    const negation = stmt.slice(i).match(/^(?:\\\+|not\s+(?=[a-z][A-Za-z0-9_]*\s*\())/);
    if (negation) {
      out += '\\+ ';
      i += negation[0].length;
      continue;
    }
    // Structural punctuation
    if ('(),[]|'.includes(ch)) {
      out += ch === ',' ? ', ' : ch;
      i++;
      continue;
    }
    // Only accept whole numeric tokens, including a scientific-notation exponent.
    const numMatch = stmt.slice(i).match(/^-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?(?=$|[\s(),\[\]|=<>+\-*/:]|\.(?!\d))/);
    if (numMatch && (ch !== '-' || /(?:^|[(\[,]|:-)\s*$/.test(out))) {
      out += numMatch[0];
      i += numMatch[0].length;
      continue;
    }
    // ASCII identifier (possibly hyphenated -> quote if hyphenated)
    const idMatch = stmt.slice(i).match(/^[A-Za-z_][A-Za-z0-9_]*(?:-[A-Za-z0-9_]+)*/);
    if (idMatch && !/[^\x20-\x7E]/.test(stmt[i + idMatch[0].length] || '')) {
      const token = idMatch[0];
      i += token.length;
      if (token.includes('-')) {
        out += `'${escapePrologAtom(token)}'`;
      } else {
        out += token;
      }
      continue;
    }
    // Standard safe Prolog infix operators (=, \=, =<, >=, <, >, +, -, *, /)
    const opMatch = stmt.slice(i).match(/^(?:\\==|==|\\=|=<|>=|=:=|=\\=|[=<>+\-*/])/);
    if (opMatch) {
      out += ` ${opMatch[0]} `;
      i += opMatch[0].length;
      continue;
    }
    // Any non-ASCII or arbitrary text chunk -> wrap as single-quoted ISO Prolog atom
    let rawChunk = '';
    while (i < stmt.length && !/[\s(),\[\]|'"]/.test(stmt[i]) && !(stmt[i] === ':' && stmt[i + 1] === '-')) {
      rawChunk += stmt[i++];
    }
    if (rawChunk) {
      out += `'${escapePrologAtom(rawChunk)}'`;
    } else {
      i++;
    }
  }

  let normalized = out.replace(/\s+/g, ' ').replace(/\(\s+/g, '(').replace(/\s+\)/g, ')').trim();
  if (!normalized) return `${fallbackFunctor}(unspecified).`;

  // Ensure head functor is lowercase (variables cannot be clause heads in ISO Prolog)
  if (/^[A-Z_][A-Za-z0-9_]*\s*(?:\(|:-|\[|$)/.test(normalized)) {
    const firstWord = normalized.match(/^[A-Z_][A-Za-z0-9_]*/)[0];
    const fixedHead = firstWord.startsWith('_')
      ? `p${firstWord.toLowerCase()}`
      : firstWord.toLowerCase();
    normalized = fixedHead + normalized.slice(firstWord.length);
  }

  // Validate structural balance & head/body non-emptiness
  if (!isStructurallyValidClause(normalized)) {
    return `${fallbackFunctor}('${escapePrologAtom(stmt.slice(0, 180))}').`;
  }
  return normalized + '.';
}

function isStructurallyValidClause(clause) {
  let inSingle = false;
  let paren = 0;
  let bracket = 0;
  let topLevelNecks = 0;
  let neckIndex = -1;

  for (let i = 0; i < clause.length; i++) {
    const ch = clause[i];
    if (ch === "'") {
      if (inSingle && clause[i + 1] === "'") {
        i++;
        continue;
      }
      inSingle = !inSingle;
      continue;
    }
    if (inSingle) continue;
    if (ch === '(') {
      if (clause[i + 1] === ')') return false; // empty parens foo() invalid in ISO Prolog
      paren++;
    } else if (ch === ')') {
      paren--;
      if (paren < 0) return false;
    } else if (ch === '[') {
      bracket++;
    } else if (ch === ']') {
      bracket--;
      if (bracket < 0) return false;
    } else if (ch === ':' && clause[i + 1] === '-' && paren === 0 && bracket === 0) {
      topLevelNecks++;
      neckIndex = i;
      i++;
    }
  }
  if (inSingle || paren !== 0 || bracket !== 0 || topLevelNecks > 1) return false;
  const head = (neckIndex >= 0 ? clause.slice(0, neckIndex) : clause).trim();
  const body = neckIndex >= 0 ? clause.slice(neckIndex + 2).trim() : 'true';
  if (!head || !body) return false;
  if (!/^(?:[a-z][A-Za-z0-9_]*|'[^']*')/.test(head)) return false;
  if (/[,:(]$/.test(head) || /[,:(]$/.test(body)) return false;
  return true;
}

export function sanitizePrologClause(raw, fallbackFunctor = 'grounded_note', options = {}) {
  const {allowEmpty = false} = options;
  const safeFunctor = cleanIdentifier(fallbackFunctor, 'grounded_note');
  if (typeof raw !== 'string') {
    return allowEmpty ? '' : `${safeFunctor}(unspecified).`;
  }
  const trimmed = raw.trim();
  if (!trimmed || /^(?:none|null|nil|n\/a|false|无|暂无|-)$/i.test(trimmed)) {
    return allowEmpty ? '' : `${safeFunctor}(unspecified).`;
  }
  const stripped = stripCommentsAndFences(trimmed);
  if (!stripped) return allowEmpty ? '' : `${safeFunctor}(unspecified).`;
  const statements = splitPrologStatements(stripped);
  if (!statements.length) return allowEmpty ? '' : `${safeFunctor}(unspecified).`;
  return statements.map((stmt) => sanitizeSingleStatement(stmt, safeFunctor)).join('\n');
}

function hypothesisClauses(item, index, label) {
  const id = cleanIdentifier(item?.id, `hyp_${index + 1}`);
  const prologRule = item?.prologRule
    ? sanitizePrologClause(item.prologRule, 'hypothesis')
    : `hypothesis('${escapePrologAtom(label)}').`;
  const conflictRule = sanitizePrologClause(item?.conflictRule, 'integrity_conflict', {allowEmpty: true});
  return {id, prologRule, conflictRule};
}

export function normalizeDiscovery(output, evidence, prompt, {availableEvidence = [], agentInitiated = false, neptuneLab = false} = {}) {
  const text = (value, max) => (typeof value === 'string' ? value.trim().slice(0, max) : '');
  const known = new Map(evidence.map((item) => [item.id, item]));
  const refsByTurnId = new Map();
  const quotes = new Set(evidence.map((item) => item.text));
  const observations = [];

  if (!agentInitiated && Array.isArray(output.observations)) {
    for (const [index, quote] of output.observations.slice(0, 3).entries()) {
      if (
        typeof quote !== 'string' ||
        !quote.trim() ||
        quote.length > 4000 ||
        !prompt.includes(quote) ||
        quotes.has(quote)
      )
        continue;
      const item = {
        id: crypto.randomUUID(),
        title: '本轮用户报告的观测',
        text: quote,
        kind: 'observation',
        source: '摘自用户消息 · 来源待核对',
      };
      observations.push(item);
      quotes.add(quote);
      known.set(item.id, item);
      refsByTurnId.set(`new-${index + 1}`, item.id);
    }
  }

  // Ground only this turn’s submitted observations and model clauses.
  const groundedFacts = [];
  const rulePatches = [];
  const seenFactPredicates = new Set();
  const seenRulePredicates = new Set();

  if (Array.isArray(output.groundedFacts)) {
    for (const [index, gf] of output.groundedFacts.slice(0, 6).entries()) {
      const rawPred = gf?.predicate ?? gf?.code ?? '';
      if (typeof rawPred !== 'string' || !rawPred.trim()) continue;
      const sourceEvidenceId = refsByTurnId.get(gf.sourceEvidenceId) ?? gf.sourceEvidenceId;
      if (neptuneLab && !known.has(sourceEvidenceId)) continue;
      const predicate = sanitizePrologClause(rawPred, 'grounded_fact');
      if (seenFactPredicates.has(predicate)) continue;
      seenFactPredicates.add(predicate);
      groundedFacts.push({
        id: cleanIdentifier(gf?.id, `gf_${index + 1}`),
        predicate,
        label: text(gf?.label, 140) || '本轮数据接地事实',
        ...(known.has(sourceEvidenceId) && {sourceEvidenceId}),
      });
    }
  }

  for (const [index, obs] of observations.entries()) {
    const predicate = `user_observation('obs_${index + 1}', '${escapePrologAtom(obs.text.slice(0, 160))}').`;
    if (!seenFactPredicates.has(predicate)) {
      seenFactPredicates.add(predicate);
      groundedFacts.push({
        id: `obs_ground_${index + 1}`,
        predicate,
        label: `用户实测陈述接地 · ${obs.text.slice(0, 40)}`,
        sourceEvidenceId: obs.id,
      });
    }
  }

  if (Array.isArray(output.rulePatches)) {
    for (const [index, rp] of output.rulePatches.slice(0, 6).entries()) {
      const rawRule = rp?.prologRule ?? rp?.code ?? '';
      if (typeof rawRule !== 'string' || !rawRule.trim()) continue;
      const prologRule = sanitizePrologClause(rawRule, 'derived_rule');
      if (seenRulePredicates.has(prologRule)) continue;
      seenRulePredicates.add(prologRule);
      rulePatches.push({
        id: cleanIdentifier(rp?.id, `patch_${index + 1}`),
        label: text(rp?.label, 140) || '符号推导规则修订',
        prologRule,
        action: rp?.action === 'modify' ? 'modify' : 'add',
      });
    }
  }

  const allowedActiveStatuses = ['supported', 'weakened', 'falsified', 'verified'];
  const hypotheses = (Array.isArray(output.hypotheses) ? output.hypotheses : [])
    .slice(0, 5)
    .map((item, index) => {
      const refs = Array.isArray(item?.evidence) ? item.evidence : [];
      const ids = [...new Set(refs.map((id) => refsByTurnId.get(id) ?? id))].filter((id) =>
        known.has(id),
      );
      const hasObservation = ids.some(
        (id) => !['case-prediction', 'case-action'].includes(known.get(id)?.kind),
      );
      const status =
        allowedActiveStatuses.includes(item?.status) && hasObservation ? item.status : 'proposed';
      const label = text(item?.label || item?.title, 50);
      const mechanism = text(item?.mechanism || item?.description || item?.explanation, 500);
      const prediction = text(item?.prediction, 500);
      const test = text(item?.test, 650);
      const {id, prologRule, conflictRule} = hypothesisClauses(item, index, label);
      return {
        id,
        label,
        mechanism,
        prediction,
        test,
        status,
        prologRule,
        conflictRule,
        evidence: ids,
      };
    })
    .filter(({label, mechanism, prediction, test}) => label && mechanism && prediction && test);

  const next = (Array.isArray(output.next) ? output.next : [])
    .slice(0, 3)
    .filter((item) => item && typeof item === 'object')
    .map((item) => {
      const rawKind = String(item.kind || '');
      const kind =
        rawKind === 'hypothesis' || /(?:假说|机制|反演|修改|hypothesis|model|action)/i.test(rawKind)
          ? 'hypothesis'
          : 'observation';
      const label = text(item.label || item.title, 75);
      const nextPrompt = text(item.prompt || item.label, 700);
      const reason = text(item.reason || item.detail, 250) || (label ? '推进下一步实证检验与机制区分' : '');
      return {kind, label, reason, prompt: nextPrompt, ...normalizeResearchAction(item, availableEvidence.map((entry) => entry.id))};
    })
    .filter(({label, reason, prompt: nextPrompt}) => label && reason && nextPrompt);

  const title = text(output.title, 70);
  const summary = text(output.summary, 1500);
  if (!title || !summary || !hypotheses.length || !next.length)
    throw Error('模型没有返回完整的假说、检验和下一步。请重试。');

  const result = {
    title,
    summary,
    observations,
    groundedFacts,
    hypotheses,
    rulePatches,
    next,
  };

  if (output.numericalModel) {
    const run = evaluate(output.numericalModel);
    if (run.ok) result.numericalModel = output.numericalModel;
    else result.numericalError = run.errors.join('；').slice(0, 500) || '数值模型无法执行';
  }

  return result;
}

export function discoveryEvidence(entries, archives = []) {
  return (Array.isArray(entries) ? entries : [])
    .slice(-30)
    .filter((item) => typeof item?.id === 'string' && typeof item.text === 'string')
    .map(({id, title, text, kind}) => {
      const archive = archives.find(item => item.id === id && item.text === text && item.kind === kind);
      return {
        id: id.slice(0, 40),
        title: String(title || id).slice(0, 150),
        text: text.slice(0, 4000),
        kind: ['attachment', 'case-prediction', 'case-action'].includes(kind) ? kind : 'observation',
        source: archive?.source || '本轮或此前提交的资料',
      };
    });
}
