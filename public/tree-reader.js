import {renderSharedTree} from './casebook.js';
import {el,button} from './ui.js';
import {decisionRule,measuredDifference} from './research-tree.js';

const get=id=>document.getElementById(id);
function stage(step) {
  if (step.suggested) return '待检验的解释';
  if (step.compared?.length) return '解释对照';
  if (step.title === '明确问题与已知条件') return '起点';
  if (/^检验「|^提出可检验/.test(step.title)) return '假说';
  if (step.title === '对照预测') return '预测';
  return '研究记录';
}
function titleOf(step) {
  if (step.treeLabel) return step.treeLabel;
  if (step.compared?.length) return '比较两种解释';
  if (step.title === '明确问题与已知条件') return '初始观测';
  if (step.sources && stage(step)==='研究记录') {
    const finding=measuredDifference(step.assessment);
    if(finding) return finding;
  }
  return step.title.replace(/^检验「(.+)」$/, '$1');
}
try {
  const key=new URLSearchParams(location.search).get('id');
  if(!/^[a-f0-9]{32}$/.test(key||''))throw Error('分享链接不完整');
  const r=await fetch('/api/trees/'+key);
  if(!r.ok)throw Error(r.status===404?'找不到这份推演树':'推演树暂时无法载入');
  const {question,steps}=await r.json();
  for (const step of steps) {
    if(step.title==='确定对照方法，等待资料') {
      step.title='对照预测';step.assessment=step.criterion || step.assessment;
    }
    if(step.next==='核对模型假设和计算结果，再决定结论能用在哪些条件下。')step.next='';
    step.treeLabel=titleOf(step);
  }
  const route=steps.find(step=>stage(step)==='假说');
  const headline=question.length>54 ? steps[0].treeLabel!=='初始观测' ? steps[0].treeLabel : route ? route.treeLabel+'？' : question : question;
  get('question').textContent=headline;
  if(headline!==question){get('original').hidden=false;get('original').querySelector('p').textContent=question;}
  get('restart').href='/?question='+encodeURIComponent(question);
  document.title=headline+' · 象理推演树';
  const tried=steps.filter(s=>!s.suggested);
  get('guide').textContent=tried.length+' 步'+(tried.length<steps.length?' · '+(steps.length-tried.length)+' 条待检验':'');
  const memory={};
  function select(i){
    const step=steps[i], basis=get('basis'), kind=stage(step);
    renderSharedTree(get('tree'),steps,i,select,memory);
    basis.replaceChildren(el('small',(step.suggested?'':step.id+' / ')+kind),el('h3',step.treeLabel));
    const shown=new Set([step.treeLabel]);
    const add=(parent,label,value)=>{
      value=value?.trim();
      if(!value||shown.has(value))return;
      if(label)parent.append(el('h4',label));
      parent.append(el('p',value));shown.add(value);
    };
    const more=el('details');more.append(el('summary','查看依据'));
    if(step.compared?.length){
      for(const id of step.compared){
        const j=steps.findIndex(s=>s.id===id);
        if(j<0)continue;
        const branch=steps.find(s=>s.id===steps[j].parent);
        basis.append(button(branch && stage(branch)==='假说' ? branch.treeLabel : steps[j].treeLabel,()=>select(j)));
        add(basis,'',decisionRule(steps[j].criterion));
      }
    }else if(step.suggested||kind==='假说'){
      add(basis,'',step.hypothesis);add(basis,'怎么检验',decisionRule(step.criterion));
    }else{
      const report=step.assessment.split(/\n\s*\n/)[0];
      // Keep the full original reading, including limits, with its source.
      const pivot=report.search(/[，；]但/);
      if(pivot>0 && /[0-9]/.test(report.slice(0,pivot)) && /观测|记录|模拟/.test(report.slice(0,pivot))){
        add(basis,'',report.slice(0,pivot)+'。');add(more,'原记录',report);
      }else add(basis,'',report);
      add(more,'假说',step.hypothesis);add(more,'怎么检验',decisionRule(step.criterion));
    }
    if(step.next&&!steps.some(s=>s.title===step.next))add(more,'下一步',step.next);
    add(more,'来源',step.sources);
    if(more.childElementCount>1)basis.append(more);
  }
  select(steps.indexOf(tried.at(-1) || steps[0]));
}catch(e){get('question').textContent=e.message;get('restart').hidden=true;}
