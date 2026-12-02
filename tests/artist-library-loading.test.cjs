'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const source=fs.readFileSync('uadav-artist-library-v136.js','utf8');
const start=source.indexOf(' const controls=(kind,target)=>');
const end=source.indexOf('\n let tab=',start);
assert.ok(start>=0&&end>start,'Artist library controls must remain extractable');
const build=new Function('s','document','esc','load',source.slice(start,end)+'\nreturn controls;');
function setup(state,{tile=false}={}){
 const el={innerHTML:'',attrs:{},setAttribute(k,v){this.attrs[k]=v},querySelector(){return null}};
 const target={querySelector(selector){return selector==='.tile'&&tile?{}:null},querySelectorAll(){return []},appendChild(){}};
 const document={getElementById(){return el},createElement(){return el}};
 const controls=build({videos:state},document,String,()=>{});
 controls('videos',target);
 return el;
}
test('first load shows three noninteractive placeholder cards',()=>{
 const el=setup({loading:true,loaded:false,error:'',hasItems:false});
 assert.equal((el.innerHTML.match(/aspect-ratio:16\/9/g)||[]).length,3);
 assert.match(el.innerHTML,/aria-hidden="true"/);
 assert.equal(el.attrs['aria-busy'],'true');
 assert.match(el.innerHTML,/Cargando contenido/);
});
test('existing tiles do not display placeholders while loading next page',()=>{
 const el=setup({loading:true,loaded:true,error:'',hasItems:true},{tile:true});
 assert.doesNotMatch(el.innerHTML,/youtube-loading-grid/);
});
test('finished load removes placeholders and busy state',()=>{
 const el=setup({loading:false,loaded:true,error:'',hasItems:true,cursor:null});
 assert.doesNotMatch(el.innerHTML,/youtube-loading-grid/);
 assert.equal(el.attrs['aria-busy'],'false');
});
test('errors preserve retry and show no stale loading placeholders',()=>{
 const el=setup({loading:false,loaded:false,error:'No disponible',hasItems:false});
 assert.match(el.innerHTML,/Reintentar/);
 assert.doesNotMatch(el.innerHTML,/youtube-loading-grid/);
});

test('artist landing shows placeholders only for enabled discovered video channels',()=>{
 const html=fs.readFileSync('artista.html','utf8');
 assert.match(html,/a\.discovered&&a\.youtube_auto_content!==false&&display\.videos&&channelReference\(a\)/);
 assert.match(html,/artist-lookup-skeleton/);
 assert.match(source,/initialLoading\.style\.display=state\.loading&&!state\.hasItems\?'grid':'none'/);
});
