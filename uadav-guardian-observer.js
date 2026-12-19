(function(root){'use strict';
  // Data minimization: only aggregate counts and service states are exposed to the view.
  const allowed=['health','admin/d1/status','admin/stats?days=7','admin/exceptions'];
  function number(value){const n=Number(value);return Number.isFinite(n)&&n>=0?Math.round(n):null}
  function status(record,kind){
    if(!record||record.__error)return {state:'unverified',note:'Sin respuesta verificable'};
    if(kind==='health')return record.ok===true||record.status==='ok'?{state:'ok',note:'API respondió correctamente'}:{state:'review',note:'La respuesta no confirmó el estado de la API'};
    if(kind==='d1')return record.configured===true?{state:'ok',note:'D1 configurado en el entorno consultado'}:{state:'review',note:'D1 no fue confirmado'};
    return {state:'ok',note:'Lectura completada'};
  }
  async function collect(reader,{clock=()=>new Date()}={}){
    if(typeof reader!=='function')throw TypeError('Se requiere lector autorizado');
    const replies=await Promise.all(allowed.map(async path=>{
      try{return await reader(path)}catch{return {__error:true}}
    }));
    const [health,d1,stats,exceptions]=replies;
    const services={api:status(health,'health'),d1:status(d1,'d1'),
      metrics:status(stats,'metrics'),exceptions:status(exceptions,'exceptions')};
    const incidents=number(exceptions?.red),warnings=number(exceptions?.yellow);
    const report={
      checkedAt:clock().toISOString(),
      environment:'staging',
      readOnly:true,
      services,
      counts:{
        artists:number(stats?.artists),
        radios:number(stats?.radios),
        publishedEvents:number(stats?.eventos_publicados),
        incidents,
        warnings
      },
      unavailable:allowed.filter((_,i)=>replies[i]?.__error||replies[i]==null)
    };
    report.needsAttention=Object.values(services).some(x=>x.state!=='ok')||((incidents||0)>0);
    return report;
  }
  function summary(data){
    if(!data||data.readOnly!==true||data.environment!=='staging')throw Error('Informe de Guardian inválido');
    const rows=[
      'UADAV Guardian — Observador (solo lectura)',
      'Entorno: staging',
      'Consulta: '+data.checkedAt,
      'API: '+data.services.api.state+' — '+data.services.api.note,
      'D1: '+data.services.d1.state+' — '+data.services.d1.note,
      'Artistas: '+(data.counts.artists??'Sin verificar'),
      'Radios: '+(data.counts.radios??'Sin verificar'),
      'Eventos publicados: '+(data.counts.publishedEvents??'Sin verificar'),
      'Incidentes: '+(data.counts.incidents??'Sin verificar'),
      'Alertas: '+(data.counts.warnings??'Sin verificar'),
      'Pendiente de revisión: '+(data.needsAttention?'Sí':'No'),
      'No se realizaron cambios, cobros ni operaciones bancarias.'
    ];
    return rows.join('\n');
  }
  root.UADAVGuardianObserver={collect,summary};
})(typeof window!=='undefined'?window:globalThis);
