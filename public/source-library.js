import {el,button,dialog} from './ui.js';
import {material} from './materials.js';

let connection;
function openStore() {
  if (!connection) connection = new Promise((resolve,reject) => {
    const r = indexedDB.open('xiangli-source-library',1);
    r.onupgradeneeded = () => r.result.createObjectStore('sources',{keyPath:'id'});
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  }).catch(error => { connection = null; throw error; });
  return connection;
}
async function records(method, value) {
  const db = await openStore();
  return new Promise((resolve,reject) => {
    const tx = db.transaction('sources',method === 'getAll' ? 'readonly':'readwrite');
    const store = tx.objectStore('sources');
    const request = method === 'getAll' ? store.getAll() : store.put(value);
    tx.oncomplete = () => resolve(request.result);
    tx.onabort = tx.onerror = () => reject(tx.error || request.error);
  });
}
async function source(file) {
  const item = await material(file);
  const name = file.webkitRelativePath || file.name;
  const digest = await crypto.subtle.digest('SHA-256', await file.arrayBuffer());
  const hex = Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('');
  item.id = name + '/' + hex;
  item.name = name;
  item.library = true;
  delete item.blob;
  if (!item.data && !item.text.trim()) throw Error('没有可读正文');
  return item;
}
export async function openSourceLibrary({attached=[],onApply,review=false,suggestQuestion=false,initial=[]}) {
  const d = dialog('我的资料库');
  d.classList.add('source-library');
  d.append(el('p','勾选本次研究要用的资料。'));
  const chosen = new Set(attached.filter(f=>f.library).map(f=>f.id));
  const items = new Map();
  const controls=el('div',null,'source-actions'), list=el('div',null,'source-list');
  const status=el('p',null,'source-status');
  status.setAttribute('role','status');
  const search=el('input');
  search.type='search'; search.placeholder='按文件名筛选'; search.setAttribute('aria-label',search.placeholder);
  const files=el('input'), folder=el('input');
  for (const input of [files,folder]) {input.type='file'; input.multiple=true;input.hidden=true;}
  files.accept='.pdf,.docx,.tex,.txt,.csv,.tsv,.md,.json,.png,.jpg,.jpeg,.webp,.bib,.py,.ipynb';
  folder.setAttribute('webkitdirectory','');
  let working=false;
  const apply=button('',async()=>{
    if (working) return;
    working=true; paint();
    try {await onApply([...items.values()].filter(f=>chosen.has(f.id))); d.close();}
    catch(e){status.textContent=e.message;} finally {working=false;paint();}
  },'primary-btn');
  const visible=()=>[...items.values()].filter(f=>f.name.toLowerCase().includes(search.value.trim().toLowerCase())).sort((a,b)=>a.name.localeCompare(b.name));
  function paint(){
    list.replaceChildren();
    for(const f of visible()){
      const row=el('label'),box=el('input');box.type='checkbox';box.checked=chosen.has(f.id);
      box.onchange=()=>{if(box.checked)chosen.add(f.id);else chosen.delete(f.id);update();};
      row.append(box,el('span',f.name),el('small',f.data?'图像':f.text.length+' 字'));list.append(row);
    }
    if(!list.childNodes.length)list.append(el('p',items.size?'没有匹配的资料。':'尚未导入文件'));
    update();
  }
  function update(){apply.textContent=(review?'分析所选资料':suggestQuestion?'载入并拟题':'载入研究')+'（'+chosen.size+'）';apply.disabled=working || (!chosen.size && (review || !attached.some(f=>f.library)));}
  async function ingest(batch){
    if(working || !batch.length)return;
    working=true;paint();
    const rejected=[];let done=0;
    for(const file of batch){
      status.textContent='正在读取 '+(++done)+' / '+batch.length+' · '+file.name;
      try{const f=await source(file);await records('put',f);items.set(f.id,f);chosen.add(f.id);}
      catch(e){rejected.push(file.name+'（'+e.message+'）');}
    }
    status.textContent='已读取 '+(batch.length-rejected.length)+' 份'+(rejected.length?'；未载入 '+rejected.join('、'):'。');
    working=false;paint();
  }
  for(const input of [files,folder]) input.onchange=()=>{const batch=[...input.files];input.value='';ingest(batch);};
  const notes=el('details'),title=el('input'),body=el('textarea');
  title.placeholder='笔记名称';body.placeholder='粘贴原文或观测记录';title.setAttribute('aria-label',title.placeholder);body.setAttribute('aria-label',body.placeholder);
  notes.append(el('summary','粘贴笔记'),title,body,button('存入资料库',async()=>{
    if(working || !title.value.trim() || !body.value.trim()){status.textContent='请填写笔记名称和正文。';return;}
    await ingest([new File([body.value],title.value.trim()+'.txt')]);notes.open=false;
  }));
  const all=button('选中筛选结果',()=>{for(const f of visible())chosen.add(f.id);paint();});
  const none=button('取消选中',()=>{for(const f of visible())chosen.delete(f.id);paint();});
  controls.append(button('批量选文件',()=>files.click()),button('导入文件夹',()=>folder.click()),files,folder);
  search.oninput=paint;
  d.append(controls,notes,search,all,none,list,status,apply);
  const info=el('details');info.append(el('summary','资料如何使用'),el('p','资料保存在此浏览器。每轮最多选取 12 份相关来源、其中最多 2 张图像。长文按相关段落分析。'));d.append(info);
  d.ondragover=e=>e.preventDefault();
  d.ondrop=e=>{e.preventDefault();e.stopPropagation();ingest([...e.dataTransfer.files]);};
  try{for(const f of await records('getAll'))items.set(f.id,f);paint();if(initial.length)await ingest(initial);}
  catch(e){status.textContent='资料库读取失败：'+e.message;apply.disabled=true;}
}
