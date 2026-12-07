    if(path==='/api/v7/export'&&request.method==='GET'&&url.searchParams.get('scope')==='bolsa'){
      const flags={'Cache-Control':'private, no-store'};
      if(!isAdmin())return json({error:'No autorizado'},401,flags);
      if(!hasD1())return json({error:'No se puede confirmar el respaldo: D1 no está disponible.'},503,flags);
      try{
        const names=['bolsa_trabajo','postulaciones_trabajo'];
        const readList=async name=>{
          const raw=await env.UADAV_DB.get(name);
          if(raw===null)return [];
          const data=JSON.parse(raw);
          if(!Array.isArray(data))throw Error('Colección inválida');
          return data
        };
        const db=typeof env.DB.withSession==='function'?env.DB.withSession('first-primary'):env.DB;
        const [jobs,apps,statuses]=await Promise.all([readList(names[0]),readList(names[1]),db.prepare("SELECT key,value_json,updated_at FROM settings WHERE key LIKE 'job-app-status:%' ORDER BY key").all()]);
        if(!Array.isArray(statuses.results))throw Error('No se confirmó el listado de estados');
        const out={generated_at:isoNow(),service:'UADAV STREAM',scope:'bolsa',version:VERSION,build:BUILD,kv:{[names[0]]:jobs,[names[1]]:apps},tables:{settings:statuses.results},backup_integrity:{complete:true}};
        const value=await uadavDigest(JSON.stringify(out));
        return json({...out,backup_digest:{algorithm:'SHA-256',format:'json-stringify-without-backup_digest-v1',value}},200,flags)
      }catch{return json({error:'No se pudo confirmar un respaldo completo de Bolsa. No se generó un archivo parcial.'},503,flags)}
    }
