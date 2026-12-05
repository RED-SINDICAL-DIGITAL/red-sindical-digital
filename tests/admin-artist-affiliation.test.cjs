const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const text=fs.readFileSync(require('node:path').join(__dirname,'../admin.html'),'utf8');
const line=(prefix)=>text.split('\n').find(x=>x.startsWith(prefix));

test('El acceso directo enfoca afiliación sin guardar ni cambiar acceso o visibilidad',()=>{
 let focus=0,scrolled=0,modalArgs=[];
 const fields={aVerified:{focus(){focus++},scrollIntoView(){scrolled++}}};
 const artist=Object.freeze({id:'ART-QA',afiliado_verificado:false,self_managed:false,visible:false});
 const c={S:{cache:{artists:[artist]}},window:{UADAVProfileDisplay:{form:()=>''}},modal:(...a)=>modalArgs.push(a),$:id=>fields[id],f:()=>'',ta:()=>'',sel:(id,label,val)=>id+':'+val,arr:x=>x||[],esc:String};
 vm.runInNewContext(line('window.editArtist='),c);
 c.window.editArtist(0,true);
 assert.equal(focus,1);assert.equal(scrolled,1);
 assert.match(modalArgs[0][1],/aVerified:false/);
 assert.match(modalArgs[0][1],/Solo el Admin confirma afiliación/);
 assert.equal(artist.afiliado_verificado,false);assert.equal(artist.self_managed,false);assert.equal(artist.visible,false);
 c.window.editArtist(0);assert.equal(focus,1);
});

test('El filtro de afiliación combina estado y nombre, sin afectar otras vistas',()=>{
 const rows=[{dataset:{affiliation:'verified'},textContent:'Luz',style:{}},{dataset:{affiliation:'unverified'},textContent:'Luz Dos',style:{}},{dataset:{affiliation:'unverified'},textContent:'Sal',style:{}}];
 const filter={value:'unverified'},q={value:'luz'},status={};
 const el={main:{querySelectorAll:()=>rows},globalSearch:q,artistAffiliationFilter:filter,adminSearchStatus:status};
 const c={$:id=>el[id]};vm.runInNewContext(line('function applySearch()'),c);
 c.applySearch();assert.deepEqual(rows.map(r=>r.style.display),['none','','none']);assert.match(status.textContent,/1 de 3/);
 q.value='';c.applySearch();assert.deepEqual(rows.map(r=>r.style.display),['none','','']);assert.equal(status.hidden,false);
 delete el.artistAffiliationFilter;c.applySearch();assert.deepEqual(rows.map(r=>r.style.display),['','','']);assert.equal(status.hidden,true);
});

test('El catálogo distingue afiliación confirmada de autogestión',()=>{
 const row=line("if(tab==='catalog')");
 assert.match(row,/afiliado_verificado===true/);
 assert.match(row,/self_managed\?'Autogestionado'/);
 assert.match(row,/Editar afiliación/);
 assert.match(row,/editArtist\(\$\{i\},true\)/);
});
