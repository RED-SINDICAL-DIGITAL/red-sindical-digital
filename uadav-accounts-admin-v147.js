(function(g){
 'use strict';
 const el=(tag,text)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n};
 async function render(host,api,go){
  host.replaceChildren(el('h1','Cuentas personales'),el('p','La cuenta guarda la biblioteca y conecta los dispositivos. Los perfiles de artista se administran por separado.'));
  const tools=el('div');tools.style.cssText='display:flex;flex-wrap:wrap;gap:10px;margin:16px 0';
  const search=el('input');search.type='search';search.placeholder='Buscar por nombre';search.maxLength=100;search.className='input';
  search.style.cssText='min-width:0;min-height:44px;flex:1 1 220px';search.setAttribute('aria-label','Buscar cuentas personales');
  const refresh=el('button','Actualizar');refresh.className='btn';refresh.style.minHeight='44px';
  const status=el('p');status.setAttribute('role','status');status.setAttribute('aria-live','polite');
  const list=el('div');list.style.cssText='display:grid;gap:12px;grid-template-columns:repeat(auto-fit,minmax(min(100%,300px),1fr))';
  const more=el('button','Cargar más cuentas');more.className='btn';more.hidden=true;more.style.minHeight='44px';
  tools.append(search,refresh);host.append(tools,status,list,more);
  const mounted=()=>host.isConnected&&tools.parentNode===host;
  let generation=0,rows=[],offset=0,timer,confirmedQuery=null;
  const query=()=>search.value.trim();
  const clearResults=()=>{rows=[];offset=0;confirmedQuery=null;list.replaceChildren();more.hidden=true};
  function paint(){
   list.replaceChildren();
   for(const a of rows){
    const row=el('section');row.className='card card-pad';row.style.cssText='min-width:0;overflow-wrap:anywhere';
    const name=a.name||'Mi cuenta',date=new Date(a.updated_at);
    row.append(el('h2',name),el('p',Number(a.devices||0)+' dispositivos activos · '+Number(a.artists||0)+' artistas administrados'),
      el('small','Último guardado: '+(a.updated_at&&!Number.isNaN(date.getTime())?date.toLocaleString('es-AR'):'Sin fecha')));
    const actions=el('div');actions.style.cssText='display:flex;flex-wrap:wrap;gap:8px;margin-top:14px';
    const remove=el('button','Eliminar cuenta personal');remove.className='btn btn-danger';remove.style.minHeight='44px';
    remove.disabled=!Number.isInteger(Number(a.artists))||a.artists==null||Number(a.artists)!==0;
    if(remove.disabled){
     row.append(el('p','Si administra artistas, primero revisá cómo transferir sus perfiles.'));
     const artists=el('button','Revisar artistas');artists.className='btn';artists.style.minHeight='44px';artists.onclick=()=>go('artists');actions.append(artists);
    }
    remove.onclick=()=>{
     if(!mounted()||confirmedQuery!==query()||!row.isConnected)return;
     g.UADAVProfileRemoval.open({
      title:'Eliminar cuenta de '+name,
      description:'Se borrará su nombre, foto y biblioteca sincronizada. Todos sus dispositivos perderán acceso. No borra pagos ni contrataciones.',
      onConfirm:async()=>{
       if(!mounted()||confirmedQuery!==query()||!row.isConnected)throw Error('La lista cambió. Buscá la cuenta otra vez.');
       const fresh=await api('admin/accounts?id='+encodeURIComponent(a.id)),current=fresh.items?.[0];
       if(!mounted()||confirmedQuery!==query()||!row.isConnected)throw Error('La lista cambió. Buscá la cuenta otra vez.');
       if(!current)throw Error('Esta cuenta ya no existe. Actualizá la lista.');
       if(current.id!==a.id||current.revision==null||current.revision!==a.revision||current.name!==a.name||current.artists==null||Number(current.artists)!==0){
        throw Error('La cuenta cambió desde que la abriste. Actualizá la lista antes de continuar.');
       }
       const d=await api('admin/accounts',{method:'DELETE',body:{account_id:a.id,revision:current.revision,confirm:'ELIMINAR'}});
       if(!d?.success)throw Error('No se confirmó la eliminación.');
       if(mounted())await load(false,'Cuenta personal eliminada. ');
      }
     });
    };
    actions.append(remove);row.append(actions);list.append(row);
   }
  }
  async function load(append=false,prefix=''){
   if(!mounted())return;
   clearTimeout(timer);
   const term=query();
   append=append&&confirmedQuery===term;
   const turn=++generation,requestedOffset=append?offset:0;
   if(!append)clearResults();
   refresh.disabled=more.disabled=true;list.setAttribute('aria-busy','true');
   status.textContent=prefix+(append?'Cargando más cuentas…':'Cargando cuentas…');
   try{
    const d=await api('admin/accounts?search='+encodeURIComponent(term)+'&offset='+requestedOffset);
    if(turn!==generation||!mounted())return;
    if(!Array.isArray(d?.items)||d.items.some(item=>!item||typeof item.id!=='string'))throw Error('Lista inválida');
    rows=append?[...new Map([...rows,...d.items].map(x=>[x.id,x])).values()]:d.items;
    offset=d.next_offset;
    more.hidden=!(d.has_more===true&&Number.isInteger(offset)&&offset>requestedOffset);
    confirmedQuery=term;paint();
    status.textContent=prefix+(rows.length?rows.length+(rows.length===1?' cuenta cargada.':' cuentas cargadas.'):term?'No hay cuentas con este nombre.':'No hay cuentas personales para mostrar.');
   }catch{
    if(turn!==generation||!mounted())return;
    status.textContent=prefix+(append?'No se pudieron cargar más cuentas. Podés reintentar.':'No se pudo cargar la lista de cuentas. Probá con Actualizar.');
   }finally{
    if(turn===generation&&mounted()){
     list.removeAttribute('aria-busy');refresh.disabled=more.disabled=false;
    }
   }
  }
  search.oninput=()=>{
   generation++;clearTimeout(timer);clearResults();more.disabled=true;refresh.disabled=false;
   status.textContent='Buscando cuentas…';list.setAttribute('aria-busy','true');
   timer=setTimeout(()=>load(false),300);
  };
  search.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();load(false)}};
  refresh.onclick=()=>load(false);more.onclick=()=>load(true);await load(false);
 }
 g.UADAVAccountsAdmin={render};
})(globalThis);
