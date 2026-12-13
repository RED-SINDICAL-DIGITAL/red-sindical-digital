const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const admin=readFileSync(new URL('../admin.html','file://'+__filename),'utf8');
const worker=readFileSync(new URL('../worker.js','file://'+__filename),'utf8');
const A=Object.getPrototypeOf(async()=>{}).constructor;
const part=(code,start,end)=>{const a=code.indexOf(start),b=code.indexOf(end,a);assert.ok(a>=0&&b>a);return code.slice(a,b)};
const run=new A('scope','with(scope){'+part(worker,"    if(path==='/api/admin/import'","      if(entity==='artists')")+'    }}');
const norm=x=>String(x||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
const normalize=new Function('decodeImportText','parseImportJSON','nowId',part(admin,'function normalizeImportRow','function sheetEntity')+'return normalizeImportRow;')(x=>String(x).trim(),()=>({}),()=>'temporary');
const approved={id:'EX',nombre:'Primera',nombre_artistico:'Primera',ciudad:'San Miguel',afiliado_verificado:true,visible:true};
const settings={visible:true,origin:'Delegación Tucumán'};
const rows=Array.from({length:120},(_,i)=>normalize({id:'EX',Nombre:i===0?'Primera':('Prueba '+i),Ciudad:'San Miguel',Provincia:'Tucumán',Afiliado:[' SÍ ',false,''][i%3],visible:true,afiliado_verificado:true,email:'private@example.invalid'},'artist_delegation',settings));
let stored=[approved], writes=0, seq=0, validDB=true, corrupt=false, omitDBSync=false;
const d1Rows=new Map();
async function request(rows,confirm,allowed=true,d1=true){
 const env={UADAV_DB:{get:async()=>corrupt?'corruption':JSON.stringify(stored)},DB:{prepare:sql=>({all:async()=>sql.includes('artist_deletions')?{success:validDB,results:[{channel_id:'UC-OLD'}]}:{success:validDB,results:[{name:'Solo D1',city:'San Miguel',data_json:'{}'}]},bind:(...ids)=>({all:async()=>({success:true,results:ids.map(x=>d1Rows.get(x)).filter(Boolean)})})})}};
 return run({env,path:'/api/admin/import',request:{method:'POST',json:async()=>({entity:'artist_delegation',rows,confirm_delegated_affiliation:confirm})},isAdmin:()=>allowed,json:(body,status=200)=>({body,status}),normalizeSearchText:norm,safeJSON:(x,f)=>{try{return JSON.parse(x)}catch{return f}},allCanonicalArtists:async()=>stored,hasD1:()=>d1,ensureD1Schema:async()=>({ready:validDB}),isoNow:()=>'',crypto:{randomUUID:()=>String(++seq)},putJSON:async(k,v)=>{assert.equal(k,'artistas');stored=v;writes++},syncArtistsD1:async items=>{if(!omitDBSync)for(const x of items)d1Rows.set(x.id,{id:x.id,visible:Number(x.visible),verified:Number(x.afiliado_verificado)})},safeD1:async(label,f)=>{if(!d1)return {ok:false,skipped:true};try{return {ok:true,value:await f()}}catch(e){return {ok:false,error:e.message}}},audit:async()=>{}});
}
async function checkAdminFlow(){
 const file={name:'Tucumán.json',size:100,text:async()=>JSON.stringify([{Nombre:'Prueba',Ciudad:'Tafí Viejo',Provincia:'Tucumán',Afiliado:'Sí',visible:true}])};
 const nodes={importFile:{files:[file]},importEntity:{value:'artist_delegation'},importOrigin:{value:'Delegación Tucumán'},importVisible:{value:'true'},importPreview:{},importCommit:{},importApproveDelegation:{checked:true},importApproveDelegationLabel:{},delegationImportHint:{}};
 const S={view:'imports',cache:{}},win={},calls=[],confirms=[];let supported=false;
 new Function('window','document','S','$','nowId','toast','confirm','api',
  part(admin,'S.importRows=[];S.importBatches=[];','async function fetchExportRows'))(
   win,{createElement:()=>({set innerHTML(text){this.value=text}})},S,id=>nodes[id],()=>'tmp',()=>{},msg=>(confirms.push(msg),true),async(path,options)=>path==='admin/import/artist-delegation-capability'?(supported?{accepts_artist_delegation:'hidden-reviewed-v1'}:{}):(calls.push([path,options.body]),{success:true}));
 await win.previewImport();
 assert.equal(nodes.importCommit.disabled,true);
 assert.match(nodes.importPreview.textContent,/todavía no está habilitada/);
 assert.equal(calls.length,0);
 supported=true;
 await win.previewImport();
 assert.match(nodes.importPreview.textContent,/1 Sí, 0 No y 0 sin dato/);
 assert.equal(nodes.importApproveDelegation.checked,false);
 assert.equal(nodes.importApproveDelegation.disabled,false);
 assert.equal(nodes.importCommit.disabled,false);
 assert.equal(calls.length,0);
 await win.commitImport();
 assert.equal(calls[0][1].confirm_delegated_affiliation,false);
 assert.equal(calls[0][1].rows[0].visible,false);
 assert.match(confirms[0],/No se verificará ninguna afiliación/);
 await win.previewImport();
 nodes.importApproveDelegation.checked=true;
 await win.commitImport();
 assert.equal(calls[1][1].confirm_delegated_affiliation,true);
 assert.match(confirms[1],/1 filas declaradas Sí/);
}
async function main(){
 await checkAdminFlow();
 assert.equal(rows[0].afiliacion_declarada,'si');
 assert.equal(rows[1].afiliacion_declarada,'no');
 assert.equal(rows[2].afiliacion_declarada,'');
 assert.equal(rows[0].visible,false);
 assert.equal(Object.hasOwn(rows[0],'id'),false);
 assert.equal(Object.hasOwn(rows[0],'afiliado_verificado'),false);
 assert.match(admin,/confirm_delegated_affiliation:approve/);
 assert.equal((await request(rows,true,false)).status,401);
 assert.equal((await request([...rows,{...rows[0],provincia:''}],true)).status,400);
 corrupt=true; assert.equal((await request(rows,true)).status,503); corrupt=false;
 validDB=false; assert.equal((await request(rows,true)).status,503); validDB=true;
 assert.equal(writes,0);
 const imported=await request(rows,true);
 assert.equal(imported.body.created,119);
 assert.equal(imported.body.skipped,1);
 assert.equal(imported.body.verified,39);
 assert.equal(imported.body.d1_sync.value.count,119);
 assert.deepEqual(stored[0],approved);
 assert.ok(stored.slice(1).every(x=>!x.visible&&!Object.hasOwn(x,'email')&&!Object.hasOwn(x,'afiliacion_declarada')));
 const retry=await request(rows,false);
 assert.equal(retry.body.created,0);
 assert.equal(retry.body.skipped,120);
 assert.equal(writes,1);
 assert.equal((await request([{...rows[3],nombre_artistico:'Solo D1'},{...rows[3],nombre_artistico:'Baja',canal:'https://youtube.com/channel/UC-OLD'}],true)).body.skipped,2);
 assert.equal((await request([{...rows[3],nombre_artistico:'Nueva',afiliacion_declarada:'si'}],false)).body.verified,0);
 assert.equal(stored.at(-1).afiliado_verificado,false);
 omitDBSync=true;
 const partial=await request([{...rows[3],nombre_artistico:'Desincronizada'}],true);
 assert.equal(partial.status,503);
 assert.match(partial.body.error,/No repitas/);
 assert.equal(stored.at(-1).visible,false);
 console.log('Carga de delegaciones: 120 filas, duplicados, bajas, 3 estados, permiso, D1 y falla parcial aprobados.');
}
main().catch(err=>{console.error(err);process.exitCode=1});
