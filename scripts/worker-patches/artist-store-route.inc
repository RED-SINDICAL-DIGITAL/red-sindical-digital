    if(path==='/api/artist/store'||path==='/api/public/artist-store'){
      const readOnly={'Cache-Control':'private, no-store'};
      const reply=(b,status=200)=>json(b,status,readOnly);
      const visible=()=>reply({enabled:false});
      const validLink=value=>{
        if(typeof value!=='string'||value.length>1500||/[\x00-\x20\x7f]/.test(value))return '';
        try{const u=new URL(value),host=u.hostname.toLowerCase(),labels=host.split('.');
          if(u.protocol!=='https:'||u.username||u.password||u.port||labels.length<2||!labels.every(x=>/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/.test(x))||!/[a-z]{2,}$/.test(labels.at(-1))||['localhost','local','internal','test','invalid'].includes(labels.at(-1)))return '';
          return u.href
        }catch{return ''}
      };
      const findArtist=async id=>{if(await uadavDeletedArtist(env,id))return null;const item=await artistFromD1(id);return item&&String(item.id)===id?item:(await allCanonicalArtists()).find(a=>String(publicArtistFromItem(a).id)===id)};
      if(!hasD1())return path.startsWith('/api/public/')?visible():reply({error:'La tienda no está disponible todavía.'},503);
      try{
        // The active D1 owner record is authoritative. Catalog claim IDs may lag after a transfer.
        const storeDB=typeof env.DB.withSession==='function'?env.DB.withSession('first-primary'):env.DB;
        if(path.startsWith('/api/public/')){
          if(request.method!=='GET')return reply({error:'Método no permitido'},405);
          const id=String(url.searchParams.get('artist_id')||'').trim();
          if(!id||id.length>160)return visible();
          const row=await storeDB.prepare("SELECT s.url,s.claim_id FROM artist_store_settings s JOIN artist_owners o ON o.artist_id=s.artist_id AND o.claim_id=s.claim_id AND o.status='active' WHERE s.artist_id=? AND s.enabled=1").bind(id).first();
          if(!row||!validLink(row.url))return visible();
          const a=await findArtist(id);
          if(!a||a.claimed!==true||a.claim_status!=='approved'||!uadavArtistPublicVisible(a))return visible();
          return reply({enabled:true,url:validLink(row.url)});
        }
        if(!['GET','PUT'].includes(request.method))return reply({error:'Método no permitido'},405);
        const token=String(request.headers.get('Authorization')||'').replace(/^Bearer\s+/i,'');
        if(!/^[a-zA-Z0-9_-]{12,120}$/.test(token))return reply({error:'Abrí Mi perfil para gestionar tu tienda.'},401);
        const access=safeJSON(await uadavReadArtistAccess(token,env),null);
        if(!access?.artist_id||!access?.claim_id||!Number.isFinite(Number(access.expires))||Number(access.expires)<=Date.now())return reply({error:'Tu acceso venció. Volvé a Mi perfil.'},401);
        const id=String(access.artist_id),claim=String(access.claim_id);
        const owned=await storeDB.prepare("SELECT claim_id FROM artist_owners WHERE artist_id=? AND claim_id=? AND status='active'").bind(id,claim).first();
        const a=owned?await findArtist(id):null;
        if(!a||a.claimed!==true||a.claim_status!=='approved')return reply({error:'La tienda es solo para artistas con un perfil propio aprobado.'},403);
        const current=await storeDB.prepare('SELECT claim_id,url,enabled,revision FROM artist_store_settings WHERE artist_id=?').bind(id).first();
        const mine=current?.claim_id===claim,revision=mine?Number(current.revision):0;
        if(request.method==='GET')return reply({enabled:mine&&current.enabled===1,url:mine?validLink(current.url):'',revision});
        const raw=await request.text();
        if(raw.length>4500)return reply({error:'El enlace es demasiado largo.'},413);
        let data;try{data=JSON.parse(raw)}catch{return reply({error:'Datos inválidos.'},400)}
        if(!data||typeof data.enabled!=='boolean'||!Number.isInteger(data.revision)||data.revision<0)return reply({error:'Datos inválidos.'},400);
        if(data.revision!==revision)return reply({error:'La tienda cambió en otro dispositivo. Volvé a abrirla antes de guardar.'},409);
        const link=typeof data.url==='string'?data.url.trim():'';
        const normalized=validLink(link);
        if((link||data.enabled)&&!normalized)return reply({error:'Ingresá un enlace HTTPS válido, sin credenciales ni puertos especiales.'},400);
        const stored=await storeDB.prepare(`INSERT INTO artist_store_settings (artist_id,claim_id,url,enabled,revision,updated_at)
          SELECT ?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM artist_owners WHERE artist_id=? AND claim_id=? AND status='active')
          ON CONFLICT(artist_id) DO UPDATE SET claim_id=excluded.claim_id,url=excluded.url,enabled=excluded.enabled,revision=excluded.revision,updated_at=excluded.updated_at
          WHERE (artist_store_settings.claim_id=excluded.claim_id AND artist_store_settings.revision=?)
             OR (artist_store_settings.claim_id<>excluded.claim_id AND ?=0)`).bind(id,claim,normalized,data.enabled?1:0,revision+1,isoNow(),id,claim,revision,revision).run();
        if(Number(stored?.meta?.changes)!==1)return reply({error:'El titular o la tienda cambió. No se guardaron los datos.'},409);
        return reply({success:true,url:normalized,enabled:data.enabled,revision:revision+1});
      }catch{return path.startsWith('/api/public/')?visible():reply({error:'No se pudo confirmar la tienda. Intentá de nuevo.'},503)}
    }
