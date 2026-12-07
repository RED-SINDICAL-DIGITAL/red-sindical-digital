#!/usr/bin/env python3
"""Produce scoped Bolsa modules from the exact active production module. Does not deploy."""
from pathlib import Path
from hashlib import sha256
import sys

base_hash='2aafec7ea965df6022bfb23b2e7ee32fb4f48405ef42e19467fcd6840fcd5b63'
source=Path(sys.argv[1]).read_bytes()
if sha256(source).hexdigest()!=base_hash: raise SystemExit('La base no coincide con el Worker 5651e95a.')
base=source.decode()
out=Path(sys.argv[2]);out.mkdir(parents=True,exist_ok=False)

def create(writable):
 s=base
 def one(old,new):
  nonlocal s
  if s.count(old)!=1: raise SystemExit(f'Ancla ambigua: {old[:100]}')
  s=s.replace(old,new)
 one("    // --- BOLSA DE TRABAJO ---", """    // --- BOLSA DE TRABAJO ---
    const jobWrites=__WRITES__;
    const jobStatusPrefix='job-app-status:';
    const jobApplicationStates=new Set(['recibida','pendiente','en_revision','en_proceso','aprobada','rechazada','aceptada','finalizada']);
    const jobPrivate=(body,status=200)=>{const res=json(body,status);res.headers.set('Cache-Control','private, no-store');return res};
    const jobReadDb=()=>typeof env.DB.withSession==='function'?env.DB.withSession('first-primary'):env.DB;
    const jobDefaultState=item=>item.estado||'pendiente';
    function jobStatusShape(item,row){
      const current=safeJSON(row?.value_json,null);
      if(row&&(!current||!jobApplicationStates.has(current.estado)||!Number.isSafeInteger(current.revision)||current.revision<1))throw Error('Estado de postulación inválido');
      return {estado:current?.estado??jobDefaultState(item),revision:current?.revision??0,actualizado:row?.updated_at||item.actualizado||item.creado};
    }
    async function jobCurrentState(item){
      if(!hasD1())throw Error('D1 requerido');
      const row=await jobReadDb().prepare('SELECT value_json, updated_at FROM settings WHERE key=?').bind(jobStatusPrefix+item.id).first();
      return jobStatusShape(item,row)
    }""".replace('__WRITES__','true' if writable else 'false'))
 one("      if(request.method==='GET') return json(list.filter(x=>x&&x.activo!==false));","""      if(request.method==='GET'){
        if(url.searchParams.get('admin')!=='1')return json(list.filter(x=>x&&x.activo!==false));
        if(!isAdmin())return jobPrivate({error:'No autorizado'},401);
        return jobPrivate({items:list.filter(Boolean),visibility_supported:true,visibility_writable:jobWrites});
      }""")
 one("if(i<0)return json({error:'No encontrado'},404);Object.assign(list[i],b,{id:list[i].id});await putJSON('bolsa_trabajo',list); const d1sync=await safeD1('sync_jobs',()=>syncJobsD1(list));","if(i<0)return json({error:'No encontrado'},404);if(!jobWrites&&Object.hasOwn(b,'activo')&&(list[i].activo!==false)!==(b.activo!==false))return jobPrivate({error:'Los cambios de visibilidad están en pausa.'},409);Object.assign(list[i],b,{id:list[i].id});await putJSON('bolsa_trabajo',list); const d1sync=await safeD1('sync_jobs',()=>syncJobsD1(list));")
 one("      return json({success:true,id:item.id,estado:item.estado||'pendiente',actualizado:item.actualizado||item.creado});","""      try{
        const state=await jobCurrentState(item);
        return jobPrivate({success:true,id:item.id,estado:state.estado,actualizado:state.actualizado});
      }catch{return jobPrivate({error:'No se pudo confirmar el estado de la postulación.'},503)}""")
 one("""    if (path === '/api/bolsa_trabajo/postulaciones' && request.method === 'GET') {
      if(!isAdmin())return json({error:'No autorizado'},401); const items=await getArray('postulaciones_trabajo'); return json(items.map(({consulta_hash,...item})=>item));
    }""","""    if (path === '/api/bolsa_trabajo/postulaciones' && request.method === 'GET') {
      if(!isAdmin())return jobPrivate({error:'No autorizado'},401);
      const items=await getArray('postulaciones_trabajo');
      try{
        if(!hasD1())throw Error('D1 requerido');
        const rows=await jobReadDb().prepare("SELECT key,value_json,updated_at FROM settings WHERE key LIKE 'job-app-status:%'").all();
        const states=new Map((rows.results||[]).map(row=>[row.key,row]));
        const output=items.filter(Boolean).map(({consulta_hash,...item})=>({...item,...jobStatusShape(item,states.get(jobStatusPrefix+item.id))}));
        return jobPrivate(url.searchParams.get('admin')==='1'?{items:output,status_writable:jobWrites}:output)
      }catch{return jobPrivate({error:'No se pudo confirmar la lista de postulaciones.'},503)}
    }
    if(path==='/api/bolsa_trabajo/postulaciones/estado'&&request.method==='POST'){
      if(!isAdmin())return jobPrivate({error:'No autorizado'},401);
      if(!jobWrites)return jobPrivate({error:'Los cambios de estado están en pausa.'},409);
      const b=await request.json().catch(()=>null);
      if(!b||typeof b.id!=='string'||!/^POST-[A-Z0-9-]{5,60}$/.test(b.id)||!jobApplicationStates.has(b.estado)||!Number.isSafeInteger(b.revision)||b.revision<0||b.revision>=Number.MAX_SAFE_INTEGER)return jobPrivate({error:'Revisá el estado y la versión de la postulación.'},400);
      const items=await getArray('postulaciones_trabajo'),item=items.find(x=>x?.id===b.id);
      if(!item)return jobPrivate({error:'Postulación no encontrada.'},404);
      try{
        const state=await jobCurrentState(item);
        if(state.revision!==b.revision)return jobPrivate({error:'La postulación cambió. Se vuelve a cargar su estado actual.'},409);
        if(state.estado===b.estado)return jobPrivate({success:true,id:b.id,...state,changed:false});
        const revision=state.revision+1,actualizado=isoNow(),key=jobStatusPrefix+b.id;
        const value=JSON.stringify({estado:b.estado,revision,operation:crypto.randomUUID()});
        const save=state.revision===0
          ?env.DB.prepare('INSERT OR IGNORE INTO settings(key,value_json,updated_at) VALUES(?,?,?)').bind(key,value,actualizado)
          :env.DB.prepare("UPDATE settings SET value_json=?,updated_at=? WHERE key=? AND json_extract(value_json,'$.revision')=?").bind(value,actualizado,key,state.revision);
        const auditNote=env.DB.prepare("INSERT INTO audit_log(actor_type,actor_name,action,entity_type,entity_id,meta_json,created_at) SELECT 'admin','Administración','job_application_status','job_application',?,?,? WHERE EXISTS(SELECT 1 FROM settings WHERE key=? AND value_json=?)").bind(b.id,JSON.stringify({before:state.estado,after:b.estado,revision}),actualizado,key,value);
        const [changed]=await env.DB.batch([save,auditNote]);
        if(Number(changed?.meta?.changes)!==1)return jobPrivate({error:'La postulación cambió. Se vuelve a cargar su estado actual.'},409);
        return jobPrivate({success:true,id:b.id,estado:b.estado,revision,actualizado,changed:true})
      }catch{return jobPrivate({error:'No se pudo confirmar el cambio de estado.'},503)}
    }""")
 return s

for name,writable in [('worker-bolsa-candidate.mjs',True),('worker-bolsa-rescue.mjs',False)]:
 data=create(writable).encode();(out/name).write_bytes(data);print(name,sha256(data).hexdigest())
