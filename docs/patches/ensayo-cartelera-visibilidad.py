from pathlib import Path
from hashlib import sha256
import sys
# Ensayo aislado. No publica ni aplica cambios sobre el archivo original.
if len(sys.argv)!=3:
 raise SystemExit('Uso: ensayo-cartelera-visibilidad.py RESPALDO_EXACTO_WORKER DESTINO_QA_NUEVO')
base=Path(sys.argv[1]).read_bytes()
assert sha256(base).hexdigest()=='e8e92443ac4170bc1b82e5326de863bc198b551437b2bf180292e2e8213de5c5'
d=Path(sys.argv[2])
d.mkdir(exist_ok=False)
(d/'worker-original.mjs').write_bytes(base)
s=base.decode()
def once(a,b):
 global s
 assert s.count(a)==1,(s.count(a),a)
 s=s.replace(a,b)
point="    if (path === '/api/eventos') {"
once(point,"""    const eventVisibilityKey='event-visibility:';
    const eventStatus=e=>String(e?.estado||e?.status||'published').toLowerCase();
    const eventLegacyPublic=e=>!!e&&e.visible!==false&&eventStatus(e)==='published';
    let hiddenEventsRequest;
    async function eventHiddenIds(){
      if(!hasD1())throw Error('La visibilidad de Cartelera requiere D1');
      const db=typeof env.DB.withSession==='function'?env.DB.withSession('first-primary'):env.DB;
      return hiddenEventsRequest ||= db.prepare("SELECT key FROM settings WHERE key LIKE 'event-visibility:%'").all().then(result=>new Set((result.results||[]).map(r=>r.key.slice(eventVisibilityKey.length))));
    }
    async function eventPublicRows(rows,predicate=eventLegacyPublic){
      const hidden=await eventHiddenIds();return rows.filter(e=>predicate(e)&&!hidden.has(String(e.id)));
    }
    async function eventAdminCatalogue(){
      const hidden=await eventHiddenIds(),catalog=new Map();
      const [pub,approved]=await Promise.all([getArray('eventos_publicados'),getArray('cartelera_aprobada')]);
      for(const e of [...pub,...approved]){
        if(!e?.id)continue;
        const id=String(e.id),old=catalog.get(id);
        catalog.set(id,old&&!eventLegacyPublic(old)&&eventLegacyPublic(e)?old:{...old,...e});
      }
      const db=typeof env.DB.withSession==='function'?env.DB.withSession('first-primary'):env.DB;
      const rows=await db.prepare("SELECT id,title,status,data_json FROM events ORDER BY id").all();
      for(const r of rows.results||[]){
        const e={...safeJSON(r.data_json,{}),id:r.id,titulo:r.title,estado:r.status};
        const old=catalog.get(String(e.id));
        if(!old||(!eventLegacyPublic(e)&&eventLegacyPublic(old)))catalog.set(String(e.id),{...old,...e});
      }
      return {catalog,hidden};
    }
    const publicVisibilityPaths=new Set(['/api/cartelera','/api/evento','/api/cartelera_aprobada','/api/eventos_publicados','/sitemap.xml','/api/seo/sitemap','/api/cartelera_slider','/api/public/federated-feed','/api/collections']);
    if(((request.method==='GET'&&publicVisibilityPaths.has(path)) && !(path==='/api/public/federated-feed'&&url.searchParams.get('kind')==='job'))||
       (isAdmin()&&((path==='/api/eventos'&&request.method==='PUT')||path==='/api/admin/events/visibility'))){
      try{await eventHiddenIds()}catch{const res=json({error:'No se pudo verificar la visibilidad de Cartelera'},503);res.headers.set('Cache-Control','no-store');return res}
    }
    if(path==='/api/cartelera_slider'&&request.method==='GET'){
      const config=await getObject('cartelera_slider');
      if(isAdmin())return json(config,200,{'Cache-Control':'private, no-store'});
      const {catalog,hidden}=await eventAdminCatalogue();
      const brand=await platformConfig();
      const origins=new Set([url.origin,'https://uadavstream.com.ar','https://www.uadavstream.com.ar']);
      try{origins.add(new URL(brand?.seo?.canonical_origin).origin)}catch{}
      const state=new Map([...catalog].map(([id,e])=>[id.trim().toLowerCase(),eventLegacyPublic(e)&&!hidden.has(id)]));
      const hostOrigin='https://uadavstream.com.ar';
      const linkInfo=(value,allowRelative)=>{
        const raw=String(value||'').trim();
        if(!raw||raw.startsWith('//'))return null;
        const relative=raw.startsWith('/');
        if(relative&&!allowRelative)return null;
        try{const parsed=new URL(raw,hostOrigin);if(!['https:','http:'].includes(parsed.protocol)||parsed.username||parsed.password)return null;
          if(!relative&&!/^https?:[/][/]/i.test(raw))return null;return {parsed,raw,relative}
        }catch{return null}
      };
      const slides=[];
      for(const row of Array.isArray(config.slides)?config.slides:[]){
        if(!row?.title||row.active===false)continue;
        const link=linkInfo(row.link,true);
        if(link&&(link.relative||origins.has(link.parsed.origin))&&/^[/](?:evento|cartelera)(?:[.]html)?[/]?$/i.test(link.parsed.pathname)){
          const id=String(link.parsed.searchParams.get('id')||'').trim().toLowerCase();
          if(id&&state.get(id)!==true)continue;
        }
        slides.push({title:String(row.title).slice(0,180),description:String(row.description||'').slice(0,500),image:linkInfo(row.image,false)?.raw||'',link:link?.raw||'',button:String(row.button||'').slice(0,80),active:true});
        if(slides.length===6)break;
      }
      return json({mode:['mixed','custom','featured','generic','off'].includes(config.mode)?config.mode:'mixed',seconds:Math.max(8,Math.min(30,Number(config.seconds)||12)),slides},200,{'Cache-Control':'no-store'});
    }

    if(path==='/api/admin/events/visibility'){
      if(!isAdmin())return json({error:'No autorizado'},401);
      if(!hasD1())return json({error:'D1 requerido para cambiar visibilidad'},503);
      const reply=(body,status=200)=>{const res=json(body,status);res.headers.set('Cache-Control','private, no-store');return res};
      const {catalog,hidden}=await eventAdminCatalogue();
      if(request.method==='GET')return reply({visibility_supported:true,visibility_writable:true,hidden_edit_supported:true,items:[...catalog].map(([id,e])=>hidden.has(id)?{...e,estado:'hidden'}:e)});
      if(request.method!=='POST')return reply({error:'Método no permitido'},405);
      const b=await request.json().catch(()=>({})),id=String(b.id||'').trim(),e=catalog.get(id);
      if(!e)return reply({error:'Evento no encontrado'},404);
      if(!['hide','publish'].includes(b.action))return reply({error:'Acción inválida'},400);
      if(!eventLegacyPublic(e))return reply({error:'Esta ficha histórica no se puede republicar desde este control'},409);
      const key=eventVisibilityKey+id;
      if(b.action==='hide'){
        await env.DB.prepare("INSERT INTO settings(key,value_json,updated_at) VALUES(?,?,?) ON CONFLICT(key) DO UPDATE SET value_json=excluded.value_json,updated_at=excluded.updated_at").bind(key,JSON.stringify({hidden:true}),isoNow()).run();
      }else{
        await env.DB.prepare("DELETE FROM settings WHERE key=?").bind(key).run();
      }
      return reply({success:true,item:{...e,estado:b.action==='hide'?'hidden':'published'}});
    }

"""+point)
once("        items=items.filter(e=>{\n          if(String(e.estado||'published')!=='published') return false;", "        items=(await eventPublicRows(items)).filter(e=>{")
a="if(request.method==='GET')return json(await getArray(key)); if(!isAdmin())return json({error:'No autorizado'},401);"
segment=s.index("    if (path === '/api/cartelera_aprobada'")
assert a in s[segment:segment+1000]
s=s[:segment]+s[segment:].replace(a,"if(request.method==='GET'){const items=await getArray(key);return json(isAdmin()?items:await eventPublicRows(items))} if(!isAdmin())return json({error:'No autorizado'},401);",1)
once("const id=String(url.searchParams.get('id')||'').trim(); if(!id)return json({error:'ID requerido'},400);\n      if(hasD1())", "const id=String(url.searchParams.get('id')||'').trim(); if(!id)return json({error:'ID requerido'},400);\n      if((await eventHiddenIds()).has(id))return json({error:'Evento no encontrado'},404);\n      if(hasD1())")
once("const item=all.find(x=>String(x.id)===id && String(x.estado||'published')==='published');","const item=all.find(x=>String(x.id)===id&&eventLegacyPublic(x));")
once("const events=(await getArray('eventos_publicados')).filter(e=>e?.visible!==false).slice(0,50000);","const events=(await eventPublicRows(await getArray('eventos_publicados'))).slice(0,50000);")
once("const events=(await getArray('cartelera_aprobada')).filter(x=>x&&!['deleted','expired','cancelled','cancelado','vencido'].includes(String(x.estado||'published').toLowerCase())).map(x=>({...x,feed_type:'event'}));","const events=kind==='job'?[]:(await eventPublicRows(await getArray('cartelera_aprobada'))).map(x=>({...x,feed_type:'event'}));")
once("const events=(await getArray('eventos_publicados')).filter(x=>x&&String(x.estado||'published').toLowerCase()!=='hidden');","const events=await eventPublicRows(await getArray('eventos_publicados'));")
# Public manual collections may store snapshots instead of resolving the event again.
# Keep the stored collection intact so a later republication restores its entry.
once("          if(mode==='manual')return col;", """          if(mode==='manual'){
            if(!Array.isArray(col.items))return col;
            const items=col.items.filter(item=>{
              const kind=String(item?.type||item?.entity_type||'').trim().toLowerCase();
              const id=String(item?.event_id??((kind==='event'||kind==='evento')?(item?.id??item?.entity_id??''):'')).trim();
              return !id||!hiddenCollectionEvents.has(id);
            });
            return items.length===col.items.length?col:{...col,items};
          }""")
once("        const events=await eventPublicRows(await getArray('eventos_publicados'));\n        const norm=", "        const events=await eventPublicRows(await getArray('eventos_publicados'));\n        const hiddenCollectionEvents=await eventHiddenIds();\n        const norm=")
# An ordinary edit must never accept visibility fields or apply the caller's status.
once("const before={...list[i]}; list[i]={...list[i],...b,id:list[i].id,estado:'published',actualizado:isoNow()};","const before={...list[i]};const {estado:_state,status:_status,visible:_visible,...fields}=b;list[i]={...list[i],...fields,id:list[i].id,estado:before.estado||before.status||'published',actualizado:isoNow()};")
# A separate endpoint prevents a downgraded server from accepting an edit via its unsafe legacy PUT.
once("    if (path === '/api/cartelera') {", """    if (path === '/api/cartelera' || path === '/api/admin/events/hidden-edit') {
      const hiddenEdit=path==='/api/admin/events/hidden-edit';
      if(hiddenEdit){
        if(!isAdmin())return json({error:'No autorizado'},401);
        if(request.method!=='PATCH')return json({error:'Método no permitido'},405);
        if(!hasD1())return json({error:'D1 requerido para editar eventos ocultos'},503);
      }""")
legacy_update="      if(request.method==='PUT'){\n        const b=await request.json().catch(()=>({})); const list=await getArray(key); const i=list.findIndex(x=>String(x.id)===String(b.id)); if(i<0)return json({error:'Show no encontrado'},404);"
once(legacy_update,legacy_update.replace("request.method==='PUT'","request.method==='PUT'||(hiddenEdit&&request.method==='PATCH')"))
once("const before={...list[i]};const {estado:", """const before={...list[i]};const hiddenRows=hiddenEdit?await eventHiddenIds():null;if(hiddenEdit&&!hiddenRows.has(String(before.id))&&eventStatus(before)!=='hidden')return json({error:'El evento ya no está oculto. Actualizá la lista antes de editar.'},409);
        const {estado:""")
once("await audit('update_event','event',list[i].id,{}); return json({success:true,item:list[i],d1_sync:d1sync});","await audit('update_event','event',list[i].id,{}); return json({success:true,item:hiddenEdit?{...list[i],estado:'hidden'}:list[i],d1_sync:d1sync});")
# Pending highlight records may be old snapshots. Only copy fields belonging to the highlight action.
start=s.index("        if(body?.action==='reject' || body?.action==='reject_feature')")
end=s.index("        return json({error:'Acción no reconocida'},400);",start)
s=s[:start]+"""        if(['reject','reject_feature','feature_paid'].includes(body?.action)){
          const paid=body.action==='feature_paid'&&body.destacado_pagado===true;
          const fields={destacado_pagado:paid,destacado_estado:body.action==='feature_paid'?(paid?'pagado':'cancelado'):'rechazado',destacado_solicitado:false,destacado_revision_en:isoNow()};
          if(body.action==='feature_paid'){fields.destacado_desde=paid?isoNow():null;fields.destacado_hasta=String(body.destacado_hasta||'').slice(0,40)}
          const pub=await getArray('eventos_publicados'),cat=await getArray('cartelera_aprobada');
          const pi=pub.findIndex(x=>String(x.id)===String(item.id)),ci=cat.findIndex(x=>String(x.id)===String(item.id));
          if(pi<0&&ci<0)return json({error:'No existe un evento publicado asociado al destaque'},409);
          if(pi>=0){pub[pi]={...pub[pi],...fields};await putJSON('eventos_publicados',pub)}
          if(ci>=0){cat[ci]={...cat[ci],...fields};await putJSON('cartelera_aprobada',cat)}
          const canonical=ci>=0?cat[ci]:pub[pi],hidden=await eventHiddenIds();
          await safeD1('sync_event_feature',()=>syncEventsD1([canonical]));
          list.splice(i,1);await putJSON('eventos_pendientes',list);
          return json({success:true,item:hidden.has(String(item.id))?{...canonical,estado:'hidden'}:canonical});
        }
"""+s[end:]
(d/'worker-candidate.mjs').write_text(s)
# Rescue shares the visibility contract with the candidate but cannot change it.
# Still permits ordinary operations that preserve visibility; no mutation of the source.
needle="      if(request.method!=='POST')return reply({error:'Método no permitido'},405);"
begin=s.index("    if(path==='/api/admin/events/visibility'){")
end=s.index("    if (path === '/api/eventos') {",begin)
section=s[begin:end]
assert section.count(needle)==1
mutable=section.index(needle)
section=section[:mutable].replace('visibility_writable:true','visibility_writable:false')+"""      if(request.method==='POST')return reply({error:'Los cambios de visibilidad están en pausa. Se conservan los eventos ocultos.'},409);
      return reply({error:'Método no permitido'},405);
    }

"""
(d/'worker-rescue.mjs').write_text(s[:begin]+section+s[end:])

