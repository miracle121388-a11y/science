import {dialog,el,button} from './ui.js';
import {reviewStep} from './step-review.js';
import {researchTree} from './research-tree.js';
export function shareResearch(s,states) {
  const question = states.find(st=>st.build?.question)?.build.question || s.title;
  const steps=researchTree(states).map(st=>{
    if (st.suggested) return {id:st.id,parent:st.parent,suggested:true,title:st.title,hypothesis:st.hypothesis,criterion:st.criterion,compared:[],assessment:'',next:'',sources:''};
    const msg=s.messages.find(m=>m.entryId && m.entryId===st.entryId);
    const review=reviewStep(st,msg,states);
    return {id:st.id,parent:st.parent??null,compared:st.compared||[],title:st.title||st.id,
      ...(st.treeLabel && {treeLabel:st.treeLabel}),
      assessment:[...review.metrics.map(m=>m.label+' '+m.value),review.summary].filter(Boolean).join('。'),hypothesis:st.build?.hypothesis||'',criterion:review.criterion||'',
      next:review.action.kind==='evidence' ? review.action.why||'' : '',sources:(msg?.sourceNames||st.build?.sourceNames||[]).join('、')};
  });
  const d=dialog('分享推演树');
  d.append(el('p',question),el('p','分享当前推演树和来源名称。原始附件保留在本机。'));
  const status=el('p');status.setAttribute('role','status');
  const make=button('生成只读链接', async()=>{
    make.disabled=true;
    try{
      const r=await fetch('/api/trees',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({question,steps})});
      const data=await r.json();
      if(!r.ok || !data.id)throw Error(data.error||'生成失败');
      const url=new URL('/tree.html',location.origin);url.searchParams.set('id',data.id);
      const link=el('a','打开分享页');link.href=url;link.target='_blank';link.rel='noopener';
      const field=el('input');field.readOnly=true;field.value=url.href;field.setAttribute('aria-label','分享链接');
      d.append(field,link,button('复制链接',async()=>{try{await navigator.clipboard.writeText(url.href);status.textContent='链接已复制。';}catch{field.select();status.textContent='已选中链接，可以复制。';}}));
      make.remove();
    }catch(e){status.textContent=e.message;make.disabled=false;}
  },'primary-btn');d.append(make,status);
}
