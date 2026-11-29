import {mkdir,readFile,readdir,link,unlink,writeFile} from 'node:fs/promises';
import {createHash,randomUUID} from 'node:crypto';
import {homedir} from 'node:os';
import path from 'node:path';

const maxBytes=192*1024;
const directory=()=>process.env.XIANGLI_SHARE_DIR || path.join(homedir(),'.local','share','xiangli','trees');
const response=(status,value)=>Response.json(value,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
function validate(value){
  if(typeof value?.question!=='string' || !value.question.trim() || value.question.length>3000 ||
    !Array.isArray(value.steps) || !value.steps.length || value.steps.length>256)throw Error();
  const seen=new Set();
  const steps=value.steps.map(s=>{
    if(!/^S\d+$/.test(s.id) || seen.has(s.id) || (s.parent!==null && !seen.has(s.parent)))throw Error();
    const row={id:s.id,parent:s.parent};
    for(const k of ['title','assessment','hypothesis','criterion','next','sources']){
      if(typeof s[k]!=='string' || s[k].length>5000)throw Error();
      row[k]=s[k];
    }
    if(s.suggested === true) row.suggested=true;
    if(typeof s.treeLabel==='string' && s.treeLabel.length<=120) row.treeLabel=s.treeLabel;
    if(!Array.isArray(s.compared) || !s.compared.every(id=>seen.has(id)))throw Error();
    row.compared=[...new Set(s.compared)];seen.add(s.id);return row;
  });
  return {question:value.question,steps};
}
let lastWrite=Promise.resolve(),writes=[];
async function store(dir,bytes,id){
  await mkdir(dir,{recursive:true,mode:0o700});
  const final=path.join(dir,id+'.json');
  try{await readFile(final);return true;}catch(e){if(e.code!=='ENOENT')throw e;}
  writes=writes.filter(t=>Date.now()-t<60000);
  if(writes.length>=60 || (await readdir(dir)).length>=20000)return false;
  const tmp=path.join(dir,randomUUID()+'.tmp');
  await writeFile(tmp,bytes,{mode:0o600,flag:'wx'});
  try{await link(tmp,final);}catch(e){if(e.code!=='EEXIST')throw e;}finally{await unlink(tmp);}
  writes.push(Date.now());return true;
}
export async function sharedTrees(req){
  const route=new URL(req.url).pathname;
  const dir=directory();
  if(req.method==='GET' && /^\/api\/trees\/[a-f0-9]{32}$/.test(route)){
    try{return response(200,JSON.parse(await readFile(path.join(dir,route.slice(-32)+'.json'),'utf8')));}
    catch(e){return response(e.code==='ENOENT'?404:503,{error:e.code==='ENOENT'?'找不到这份分享':'暂时无法读取分享'});}
  }
  if(route!=='/api/trees' || req.method!=='POST')return response(404,{error:'接口不存在'});
  if(!req.headers.get('content-type')?.startsWith('application/json'))return response(415,{error:'需要 JSON 格式'});
  let data;
  try{
    const chunks=[];let total=0;
    for await(const chunk of req.body){total+=chunk.length;if(total>maxBytes)return response(413,{error:'树快照过大'});chunks.push(chunk);}
    data=JSON.stringify(validate(JSON.parse(Buffer.concat(chunks).toString())));
  }catch{return response(400,{error:'推演树快照无效或超出容量'});}
  const id=createHash('sha256').update(data).digest('hex').slice(0,32);
  const result=lastWrite.then(()=>store(dir,data,id));lastWrite=result.catch(()=>{});
  try{return await result ? response(201,{id}) : response(429,{error:'分享容量暂满，请稍后重试'});}
  catch{return response(503,{error:'分享存储暂不可用'});}
}
