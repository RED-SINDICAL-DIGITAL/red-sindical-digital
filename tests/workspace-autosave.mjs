import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';

const html=await readFile(new URL('../mi-espacio-artista.html',import.meta.url),'utf8');
const mark=html.slice(html.indexOf('function scheduleAutosave()'),html.indexOf('function checkWorkspaceWorker()'));
const save=html.slice(html.indexOf('async function save(automatic=false)'),html.indexOf("\n$('save').onclick"));
assert(mark.startsWith('function scheduleAutosave()')&&save.startsWith('async function save(automatic=false)'));

function setup(){
 const timers=new Map(),nodes={save:{},status:{textContent:'',after(n){nodes[n.id]=n}},content:{querySelectorAll:()=>[]}},calls=[];
 let responder;
 const ctx={
  state:{revision:1,published:true,artist_id:'ART-TEST',data:{kit:{name:'Maga',bio:'Original'},shows:[],quotes:[],agenda:[],leads:[]}},
  profileForKit:{id:'ART-TEST',claimed:true,claim_status:'approved'},
  canEditWorkspace(){return ctx.profileForKit?.claimed===true&&ctx.profileForKit?.claim_status==='approved'&&ctx.state?.artist_id===ctx.profileForKit?.id},
  dirty:true,busy:false,editVersion:1,autosaveTimer:null,autosavePaused:false,autosaveConflict:false,
  JSON,Date,setTimeout:fn=>{const id=timers.size+1;timers.set(id,fn);return id},
  clearTimeout:id=>timers.delete(id),$:id=>nodes[id]||null,confirm:()=>true,
  location:{reload(){}},document:{querySelectorAll:()=>[],createElement:()=>({})},
  renders:0,render(){ctx.renders++},
  call:async(path,opt)=>{assert.equal(path,'artist/workspace');calls.push(JSON.parse(opt.body));return responder(path,opt)}
 };
 vm.createContext(ctx);vm.runInContext(mark+'\n'+save,ctx);
 return{ctx,calls,nodes,timers,set:h=>responder=h};
}
let s=setup(),release;
s.set(()=>new Promise(r=>release=r));
const first=s.ctx.save(true);
await new Promise(r=>setImmediate(r));
assert.equal(s.ctx.busy,true);
assert.equal(s.nodes.save.disabled,true);
s.ctx.state.data.kit.bio='Latest typing';s.ctx.mark();
release({success:true,revision:2,published:true});
await first;
assert.equal(s.calls[0].data.kit.bio,'Original');
assert.equal(s.ctx.state.data.kit.bio,'Latest typing');
assert.equal(s.ctx.state.revision,2);
assert.equal(s.ctx.dirty,true);
assert.equal(s.ctx.renders,0);
assert.equal(s.calls[0].publication,undefined);
assert(s.timers.size>0);

s=setup();
s.set(async()=>{throw Object.assign(Error('Conflict'),{status:409})});
await s.ctx.save(true);
assert.equal(s.ctx.dirty,true);
assert.equal(s.ctx.autosaveConflict,true);
assert.equal(s.ctx.autosavePaused,true);
assert.equal(s.ctx.state.revision,1);
assert(s.nodes.reloadWorkspace);
s.ctx.mark();
assert.equal(s.ctx.autosavePaused,true);

for(const result of [{},{success:false,revision:2,published:true},{success:true,revision:1,published:true},{success:true,revision:2}]){
 s=setup();s.set(async()=>result);
 await s.ctx.save(true);
 assert.equal(s.ctx.dirty,true);
 assert.equal(s.ctx.state.revision,1);
 assert.equal(s.ctx.autosavePaused,true);
 assert.match(s.nodes.status.textContent,/No pudimos confirmar/);
}

s=setup();s.set(async()=>({success:true,revision:2,published:true}));
await s.ctx.save(false);
assert.equal(s.ctx.dirty,false);
assert.equal(s.ctx.state.revision,2);
assert.equal(s.calls[0].publication,undefined);
assert.equal(s.ctx.renders,1);

s=setup();s.ctx.profileForKit.claim_status='rejected';
s.set(async()=>{throw Error('Unapproved owner must not write')});
await s.ctx.save(false);
assert.equal(s.calls.length,0);
assert.equal(s.ctx.dirty,true);

console.log('PASS: private workspace autosave keeps latest typing and revisions, fails closed on conflicts, blocks unapproved edits and never publishes legacy Press Kit.');
