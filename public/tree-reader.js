import {renderSharedTree} from './casebook.js';
import {el} from './ui.js';
const get=id=>document.getElementById(id);
try {
  const key=new URLSearchParams(location.search).get('id');
  if(!/^[a-f0-9]{32}$/.test(key||''))throw Error('分享链接不完整');
  const r=await fetch('/api/trees/'+key);
  if(!r.ok)throw Error(r.status===404?'找不到这份推演树':'推演树暂时无法载入');
  const {question,steps}=await r.json();
  get('question').textContent=question;
  get('restart').href='/?question='+encodeURIComponent(question);
  document.title=question+' · 象理推演树';
  get('guide').textContent=steps.length+' 个步骤。点树上的节点，查看当时的判断和检验方法。';
  const memory={};
  function select(i){
    const step=steps[i];
    renderSharedTree(get('tree'),steps,i,select,memory);
    const basis=get('basis');basis.replaceChildren();
    if(step.compared?.length) {
      basis.append(el('h3','两种解释分别怎样检验'));
      for(const id of step.compared) {
        const at=steps.findIndex(s=>s.id===id);
        if(at<0)continue;
        const branch=steps[at], link=el('button',id+' · '+(branch.hypothesis||branch.title),'cb-button');
        link.onclick=()=>select(at);basis.append(link,el('p',branch.criterion||branch.assessment));
      }
    }
    for(const [name,value] of [['待检验解释',step.hypothesis],['怎样区分',step.criterion],['本步分析来源',step.sources],['下一步',step.next]]){
      if(value)basis.append(el('h3',name),el('p',value));
    }
  }
  select(steps.length-1);
}catch(e){get('question').textContent=e.message;get('restart').hidden=true;}
