const {test}=require('node:test'), assert=require('node:assert/strict'), vm=require('node:vm'), fs=require('node:fs');
const raw=fs.readFileSync('index-v117.html','utf8');
const source=raw.slice(raw.indexOf('let homeAdminSectionTurn=0;'),raw.indexOf('async function loadTrends()'));
function make(feeds){
 const reads=[],rows=[],nonEvent={id:'radio-previous',entityType:'radios'},old={id:'hidden-event',entityType:'eventos'};
 rows.push(old,nonEvent);const snapshots=[],css=new Set(['home-custom-eventos','home-custom-radios']);
 const capture=()=>snapshots.push(rows.map(x=>x.id));
 let index=0, refreshes=0;
 const sb={document:{
 querySelectorAll:()=>rows.filter(x=>x.entityType==='eventos').map(entry=>({remove:()=>rows.splice(rows.indexOf(entry),1)})),
 body:{classList:{remove:k=>css.delete(k),toggle:(k,enabled)=>enabled?css.add(k):css.delete(k)}}
 },cfg:async(path,o)=>{reads.push([path,o?.fresh]);if(path==='secciones')return [{tipo_contenido:'eventos'}];if(path.startsWith('public/federated-feed'))return feeds[index++]();return []},
 arr:x=>Array.isArray(x)?x:[], yt(){},card(){},wire(){},go(){},homeSavedLayout:null,homeSavedVisibility:null,$(){},applyOrder(){},renderUnifiedArtists(){},loadEvents(){refreshes++},
 homeArtistSectionIds:[],homeArtistSelections:[],window:{UADAVHomeSections:{defaultReplacements:()=>[],mount(newRows){rows.splice(0,rows.length,...newRows);capture()},async loadModels(_s,_c,{pools,onInitial}){const list=[nonEvent,...(pools.eventos||[]).map(x=>({id:x.id,entityType:'eventos'}))];onInitial(list);return list}}}};
 vm.createContext(sb);vm.runInContext(source,sb);return{sb,rows,reads,snapshots,css,refreshes:()=>refreshes};
}
test('Home custom Cartelera clears stale cards while keeping other sections, and verifies fresh data before drawing',async()=>{
 let release; const a=make([()=>new Promise(r=>release=r)]);
 const next=a.sb.loadAdminHomeSections(); assert.deepEqual(a.rows.map(x=>x.id),['radio-previous']);assert(!a.css.has('home-custom-eventos'));assert(a.css.has('home-custom-radios'));
 await new Promise(setImmediate);release([{id:'visible-event'}]);await next;
 assert.deepEqual(a.rows.map(x=>x.id),['radio-previous','visible-event']);assert(a.reads.some(([p,f])=>p==='collections'&&f===true));assert(a.reads.some(([p,f])=>p.startsWith('public/federated-feed')&&f===true));
});
test('a delayed editorial request cannot restore an event after a second visibility check fails',async()=>{
 let release;const a=make([()=>new Promise(r=>release=r),()=>null]);
 const first=a.sb.loadAdminHomeSections();await new Promise(setImmediate);
 await a.sb.loadAdminHomeSections();
 release([{id:'hidden-event'}]);await first;
 assert(a.snapshots.every(row=>!row.includes('hidden-event')));
 assert.deepEqual(a.rows.map(x=>x.id),['radio-previous']);
});
test('returning to a page revalidates both default and editorial event shelves',async()=>{
 const a=make([()=>[]]);a.sb.revalidateHomeEventSurfaces();
 assert.equal(a.refreshes(),1);
 assert.deepEqual(a.rows.map(x=>x.id),['radio-previous']);
 await new Promise(setImmediate);
 assert.match(raw,/pageshow',event=>\{if\(event.persisted\)revalidateHomeEventSurfaces\(\)/);
 assert.match(raw,/visibilitychange',\(\)=>\{if\(!document.hidden\)revalidateHomeEventSurfaces\(\)/);
});
