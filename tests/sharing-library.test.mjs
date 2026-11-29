import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {sharedTrees} from '../shared-trees.mjs';
import {researchContext} from '../public/library-context.js';

test('bulk retrieval includes a late matching source and preserves exact relevant excerpts',()=>{
  const docs=Array.from({length:25},(_,i)=>({id:String(i),name:'记录'+i,text:'背景'.repeat(100)}));
  docs.at(-1).text='其他'.repeat(5000)+'两组鼻塞评分变化';
  const context=researchContext(docs,'鼻塞评分变化');
  assert.equal(context.length,12);
  assert.equal(context[0].id,'24');
  assert.ok(context[0].text.includes('两组鼻塞评分变化'));
  assert.equal(researchContext(docs,'鼻塞评分变化','3')[0].id,'3');
});
test('shared snapshots survive roundtrip, discard attachments, and reject invalid ancestry',async()=>{
  const tmp=await mkdtemp(path.join(os.tmpdir(),'science-share-'));process.env.XIANGLI_SHARE_DIR=tmp;
  const send=v=>sharedTrees(new Request('http://site/api/trees',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(v)}));
  try{
    const step={id:'S0',parent:null,title:'观察',assessment:'单条记录',hypothesis:'',criterion:'',next:'取得对照',sources:'',compared:[]};
    const tree={question:'为什么变化？',steps:[step],files:[{text:'PRIVATE_RAW'}]};
    const [a,b]=await Promise.all([send(tree),send(tree)]);
    assert.equal(a.status,201);const {id}=await a.json();assert.equal((await b.json()).id,id);
    const read=await sharedTrees(new Request('http://site/api/trees/'+id));
    assert.deepEqual(await read.json(),{question:tree.question,steps:[step]});
    step.parent='S0';assert.equal((await send(tree)).status,400);
  }finally{delete process.env.XIANGLI_SHARE_DIR;await rm(tmp,{recursive:true,force:true});}
});
