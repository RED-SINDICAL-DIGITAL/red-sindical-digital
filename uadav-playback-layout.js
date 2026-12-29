(function(){'use strict';const $=id=>document.getElementById(id),stage=$('mediaStage'),dock=$('mediaDock'),radioDock=$('radioDock');if(!stage||!dock)return;
const timelineState=window.UADAVPlaybackQueue.createTimeline();let seekUntil=0,dragging=false;const host=()=>window.UADAVShellHost;let media=null,radio=null,currentNode=null,disposers=[];
const bar=document.createElement('section');bar.id='playbackBar';bar.hidden=true;bar.setAttribute('aria-label','Controles del contenido');
const label=document.createElement('button');label.type='button';label.setAttribute('aria-label','Abrir vista del reproductor');label.onclick=()=>focusPlayer(true);label.id='playbackBarTitle';const controls=document.createElement('div');controls.className='playback-bar-controls';
function button(id,text,aria,fn){const b=document.createElement('button');b.type='button';b.id=id;b.textContent=text;b.setAttribute('aria-label',aria);b.onclick=fn;return b}
function command(name,args=[]){if(radioDock.classList.contains('active')){const audio=$('radioAudio');if(name==='playVideo')(host()?.resumeRadio?.()||audio?.play())?.catch(()=>{});if(name==='pauseVideo')audio?.pause();return}if(stage.querySelector('iframe[data-uadav-video]')&&window.UADAVVideoFeedback?.command?.(name,args))return;const node=stage.querySelector('audio,video,iframe');if(node?.matches('iframe[data-uadav-playlist]')&&window.UADAVPlaylistPlayer?.command?.(name,args))return;if(node?.matches('audio,video')){if(name==='playVideo')node.play().catch(()=>{});if(name==='pauseVideo')node.pause();return}if(node?.matches('iframe[data-uadav-video],iframe[data-uadav-playlist]')){node.contentWindow?.postMessage(JSON.stringify({event:'command',func:name,args}),'https://www.youtube.com')}}
let playing=false;const previous=button('playbackPrevious','⏮︎','Contenido anterior',()=>queue.state().items.length?queue.move(-1):window.UADAVPlaylistPlayer?.step?.(-1)),toggle=button('playbackToggle','▶︎','Reproducir contenido',()=>command((radioDock.classList.contains('active')?!$('radioAudio').paused:playing)?'pauseVideo':'playVideo')),next=button('playbackNext','⏭︎','Contenido siguiente',()=>queue.state().items.length?queue.move(1):window.UADAVPlaylistPlayer?.step?.(1));
const automatic=document.createElement('label');automatic.className='queue-automatic';const check=document.createElement('input');check.type='checkbox';check.checked=true;check.onchange=()=>{if(!check.checked)repeatMode=0;queue.automatic(check.checked);try{localStorage.setItem('uadav_autoplay_v1',check.checked?'1':'0')}catch{}};automatic.append(check,document.createTextNode('Reproducir el siguiente tema'));
controls.append(previous,toggle,next,automatic);const progress=document.createElement('input');progress.id='playbackProgress';progress.type='range';progress.min='0';progress.max='0';progress.step='1';progress.value='0';progress.hidden=true;progress.setAttribute('aria-label','Posición de reproducción');progress.oninput=()=>{const node=stage.querySelector('audio,video,iframe');if(node?.matches('audio,video')&&Number.isFinite(node.duration))node.currentTime=Number(progress.value);else command('seekTo',[Number(progress.value),true])};const volume=document.createElement('input');volume.id='playbackVolume';volume.type='range';volume.min='0';volume.max='1';volume.step='.05';volume.value='.85';volume.setAttribute('aria-label','Volumen del contenido');volume.oninput=()=>{const node=radioDock.classList.contains('active')?$('radioAudio'):stage.querySelector('audio,video,iframe');if(node?.matches('audio,video'))node.volume=Number(volume.value);else command('setVolume',[Number(volume.value)*100])};controls.append(volume);const timeline=document.createElement('div');timeline.className='playback-timeline';const elapsed=document.createElement('time'),durationLabel=document.createElement('time');elapsed.id='playbackElapsed';durationLabel.id='playbackDuration';elapsed.textContent='0:00';durationLabel.textContent='--:--';timeline.append(elapsed,progress,durationLabel);bar.append(label,controls,timeline);document.body.append(bar);
function position(time,duration){if(dragging||Date.now()<seekUntil)return;const stable=timelineState.sample(time,duration);progress.hidden=false;progress.disabled=stable.duration<=0;elapsed.textContent=window.UADAVPlaybackQueue.formatTime(stable.time);durationLabel.textContent=stable.duration?window.UADAVPlaybackQueue.formatTime(stable.duration):'--:--';progress.setAttribute('aria-valuetext',elapsed.textContent+' de '+durationLabel.textContent);progress.max=String(stable.duration||1);progress.value=String(stable.time)}
progress.addEventListener('pointerdown',()=>{dragging=true});for(const event of ['pointerup','pointercancel','blur'])window.addEventListener(event,()=>{dragging=false});progress.addEventListener('input',()=>{seekUntil=Date.now()+800;elapsed.textContent=window.UADAVPlaybackQueue.formatTime(Number(progress.value));timelineState.sample(Number(progress.value),Number(progress.max))});

const side=document.createElement('aside');side.id='radioNowSide';side.hidden=true;side.setAttribute('aria-label','Reproductor de radio y comunidad');
const sideTools=document.createElement('div');sideTools.className='radio-side-tools';
const sideFold=button('radioSideFold','⌄','Minimizar radio',()=>focusPlayer(false)),sideClose=button('radioSideClose','×','Cerrar radio',()=>host()?.closeRadio());const sideFullscreen=button('radioSideFullscreen','','Pantalla completa',toggleFullscreen);sideTools.append(sideFold,sideFullscreen,sideClose);
const station=document.createElement('img');station.className='station-default-art';station.alt='';const art=document.createElement('img');art.className='station-now-art';art.alt='Carátula actual';
const stationName=document.createElement('h2'),track=document.createElement('p');const nowCopy=document.createElement('div');nowCopy.className='radio-side-now';nowCopy.append(art,stationName,track);
const radioFrame=document.createElement('iframe');radioFrame.id='radioCommunityFrame';radioFrame.title='Chat, pedidos e historial de la emisora';
let panelStation='';
function openRadioPanel(section='chatSection'){
 if(!radioDock.classList.contains('active'))return false;
 document.body.classList.remove('radio-side-collapsed');document.body.classList.add('radio-player-focus');
 if(!['chatSection','requestsSection','historySection','aboutRadio'].includes(section))section='chatSection';
 const id=String(radio?.id||radio?.nombre||'');
 if(id&&panelStation!==id){panelStation=id;radioFrame.src='/radio.html?panel=1&id='+encodeURIComponent(id)+'#'+section}
 else radioFrame.contentWindow?.postMessage({type:'uadav:radio-panel-open',section},location.origin);
 updateFullscreenLabel();return true;
}
window.UADAVRadioPanel={open:openRadioPanel};
side.append(sideTools,nowCopy,radioFrame);document.body.append(side);
const queuePanel=document.createElement('section');queuePanel.id='contentQueue';const heading=document.createElement('h3');heading.textContent='A continuación';const queueList=document.createElement('div');queuePanel.append(heading,queueList);dock.querySelector('.mediaCopy')?.append(queuePanel);
const status=document.createElement('p');status.id='queueSourceStatus';status.setAttribute('role','status');queuePanel.append(status);
let repeatMode=0;
function render(s){refreshModes();host()?.updateContentQueue?.(s.items,s.index);if(queueDialog.open)renderDialog(s);previous.disabled=s.index<=0;next.disabled=s.index<0||s.index>=s.items.length-1;queuePanel.hidden=!s.items.length;queueList.replaceChildren();s.items.slice(s.index+1,s.index+7).forEach((item,i)=>{const b=button('',item.title,'Reproducir '+item.title,()=>{const s=queue.state();playQueueItem({...item,__uadavContentQueue:s.items,__uadavContentIndex:s.index+i+1})});queueList.append(b)});if(s.items.length&&s.index===s.items.length-1)status.textContent='Último contenido de esta selección.';else status.textContent=s.items.length?'Continúa dentro de esta selección.':''}
const queueDialog=document.createElement('dialog');queueDialog.id='playbackQueueDialog';queueDialog.setAttribute('aria-labelledby','playbackQueueHeading');
const qTitle=document.createElement('h2');qTitle.id='playbackQueueHeading';qTitle.textContent='Cola de reproducción';const qClose=button('closePlaybackQueue','Cerrar','Cerrar cola',()=>queueDialog.close()),qRows=document.createElement('div');qRows.id='playbackQueueRows';
const qHint=document.createElement('p');qHint.textContent='Ordená y guardá tu selección.';const qSave=button('savePlaybackQueue','Guardar como playlist','Guardar cola como playlist',()=>{const items=queue.state().items;queueDialog.close();host()?.savePlaylist?.(items)});
const qForm=document.createElement('form'),qInput=document.createElement('input'),qLabel=document.createElement('label');qInput.id='queueAddURL';qInput.type='url';qInput.required=true;qInput.placeholder='https://…';qLabel.htmlFor=qInput.id;qLabel.textContent='Agregar un enlace de YouTube o audio/video directo';const qAdd=document.createElement('button');qAdd.type='submit';qAdd.textContent='Agregar al final';const qError=document.createElement('p');qError.setAttribute('role','status');qForm.append(qLabel,qInput,qAdd,qError);qForm.onsubmit=e=>{e.preventDefault();const url=qInput.value.trim();if(!queue.add({url,title:url})){qError.textContent='Usá un enlace reproducible de YouTube o un archivo de audio/video. No se agregan repetidos (máximo 150).';return}qInput.value='';qError.textContent='Agregado a la cola.'};
const qAddDetails=document.createElement('details');qAddDetails.className='queue-add-details';const qAddTitle=document.createElement('summary');qAddTitle.textContent='Agregar un enlace';qAddDetails.append(qAddTitle,qForm);queueDialog.append(qClose,qTitle,qHint,qRows,qAddDetails,qSave);document.body.append(queueDialog);queueDialog.addEventListener('close',()=>{qButton.setAttribute('aria-expanded','false');qButton.focus()});
function renderDialog(s){const openedKey=qRows.querySelector('[data-options-open=true]')?.dataset.queueKey;const active=document.activeElement,focusedRow=active?.closest?.('.playback-queue-row'),focusKey=focusedRow?.dataset.queueKey,focusLabel=qRows.contains(active)?active.getAttribute('aria-label'):null,focusIndex=focusedRow?[...qRows.children].indexOf(focusedRow):-1;qHint.textContent=s.items.length+' contenido'+(s.items.length===1?'':'s')+' · '+Math.max(0,s.items.length-s.index-1)+' pendientes';qRows.replaceChildren();qSave.disabled=!s.items.length;if(!s.items.length){qRows.textContent='Esta fuente administra su propia playlist. Podés guardar el contenido actual desde el botón Playlist.';return}s.items.forEach((item,i)=>{const row=document.createElement('div');row.className='playback-queue-row';row.dataset.queueKey=window.UADAVPlaybackQueue.key(item);if(i===s.index)row.setAttribute('aria-current','true');const play=button('',(i===s.index?'Actual · ':'')+item.title,'Reproducir '+item.title,()=>{playQueueItem({...item,__uadavContentQueue:s.items,__uadavContentIndex:i});renderDialog(queue.state())}),up=button('','↑','Subir '+item.title,()=>queue.reorder(i,i-1)),down=button('','↓','Bajar '+item.title,()=>queue.reorder(i,i+1)),remove=button('','×','Quitar '+item.title,()=>queue.remove(i));up.disabled=i===0;down.disabled=i===s.items.length-1;remove.disabled=i===s.index;let photo='';try{const u=new URL(item.thumbnail||item.imagen||item.poster||'',location.origin);if((item.thumbnail||item.imagen||item.poster)&&u.protocol==='https:'&&!u.username&&!u.password)photo=u.href}catch{}if(photo){const image=document.createElement('img');image.src=photo;image.alt='';image.onerror=()=>image.remove();const name=document.createElement('span');name.textContent=(i===s.index?'Actual · ':'')+item.title;play.replaceChildren(image,name)}const details=document.createElement('span');details.className='queue-item-details';const title=document.createElement('strong');title.textContent=(i===s.index?'Actual · ':'')+item.title;details.append(title);const artist=typeof(item.author||item.artista||item.channelTitle)==='string'?(item.author||item.artista||item.channelTitle):'';if(artist){const subtitle=document.createElement('small');subtitle.textContent=artist;details.append(subtitle)}const thumb=play.querySelector('img');play.replaceChildren(...(thumb?[thumb]:[]),details);iconButton(up,'up');iconButton(down,'down');iconButton(remove,'remove');const actions=document.createElement('div');actions.className='queue-row-actions';actions.hidden=openedKey!==row.dataset.queueKey;if(!actions.hidden)row.dataset.optionsOpen='true';actions.append(up,down,remove);const more=button('','⋮','Opciones de '+item.title,()=>{actions.hidden=!actions.hidden;row.dataset.optionsOpen=String(!actions.hidden);more.setAttribute('aria-expanded',String(!actions.hidden))});iconButton(more,'more');more.setAttribute('aria-expanded',String(!actions.hidden));row.append(play,more,actions);qRows.append(row)});if(focusLabel){const same=[...qRows.querySelectorAll('button')].find(b=>b.getAttribute('aria-label')===focusLabel&&!b.disabled),row=[...qRows.children].find(r=>r.dataset.queueKey===focusKey)||qRows.children[Math.min(Math.max(0,focusIndex),qRows.children.length-1)];(same||row?.querySelector('button'))?.focus({preventScroll:true})}}
const qButton=button('playbackQueueButton','Cola','Abrir cola de reproducción',()=>{if(queueDialog.open){queueDialog.close();return}renderDialog(queue.state());if(matchMedia('(min-width:1100px)').matches)queueDialog.show();else queueDialog.showModal();qButton.setAttribute('aria-expanded','true')}),saveButton=button('playbackSaveButton','＋ Playlist','Guardar contenido en una playlist',()=>host()?.savePlaylist?.());controls.append(qButton,saveButton);qButton.setAttribute('aria-expanded','false');qButton.setAttribute('aria-controls',queueDialog.id);
const fullButton=$('toggleMedia');function updateFullscreenLabel(){if(!fullButton)return;const full=document.body.classList.contains('player-theater');fullButton.title=full?'Salir de pantalla completa':'Pantalla completa';fullButton.setAttribute('aria-label',fullButton.title);iconButton(fullButton,full?'fullscreenExit':'expand');for(const other of [$('fullscreenPlayback'),$('radioSideFullscreen')])if(other){other.setAttribute('aria-label',fullButton.title);other.title=fullButton.title;iconButton(other,full?'fullscreenExit':'expand')}const expandControl=$('expandPlayback');if(expandControl){const opened=(document.body.classList.contains('player-focus')||document.body.classList.contains('radio-player-focus'));expandControl.setAttribute('aria-label',radioDock.classList.contains('active')?(opened?'Minimizar radio':'Abrir radio y comunidad'):opened?'Reducir reproductor':'Ampliar reproductor');iconButton(expandControl,opened?'down':'up')}}
async function leavePlayer(){revealControls(false);if(document.fullscreenElement)try{await document.exitFullscreen()}catch{return}document.body.classList.remove('player-theater','player-focus','player-controls-idle');host()?.setMediaMode('mini');sync()}
async function toggleFullscreen(){if(document.body.classList.contains('player-theater')){document.body.classList.remove('player-theater');updateFullscreenLabel();if(document.fullscreenElement)try{await document.exitFullscreen()}catch{}}else{focusPlayer(true);document.body.classList.add('player-theater');revealControls();updateFullscreenLabel();try{await document.documentElement.requestFullscreen?.()}catch{}}updateFullscreenLabel()}
const fold=button('foldPlayback','⌄','Seguir navegando',leavePlayer);dock.querySelector('.tools')?.prepend(fold);dock.addEventListener('click',e=>{if(dock.classList.contains('mini')&&matchMedia('(max-width:1099px)').matches&&!e.target.closest('button'))host()?.setMediaMode('expanded')});if(fullButton)fullButton.onclick=toggleFullscreen;document.addEventListener('fullscreenchange',()=>{if(!document.fullscreenElement)document.body.classList.remove('player-theater');updateFullscreenLabel()});window.addEventListener('keydown',e=>{if(e.key==='Escape'&&document.body.classList.contains('player-theater')){document.body.classList.remove('player-theater');updateFullscreenLabel()}});
setInterval(()=>{if(document.hidden||!dock.classList.contains('active'))return;const node=stage.querySelector('audio,video,iframe');if(node?.matches('audio,video'))position(node.currentTime,node.duration);else{const data=node?.matches('iframe[data-uadav-playlist]')?window.UADAVPlaylistPlayer?.progress?.():window.UADAVVideoFeedback?.progress?.();if(data?.state===1&&!playing){queue.playing();setPlaying(true)}else if(data?.state===2&&playing)setPlaying(false);if(data&&Number.isFinite(data.duration)&&data.duration>0)position(data.time,data.duration)}},500);
let enabled=true;try{enabled=localStorage.getItem('uadav_autoplay_v1')!=='0'}catch{}check.checked=enabled;
function playQueueItem(item){return host()?.playContent(item,true)}
const queue=window.UADAVPlaybackQueue.create({play:playQueueItem,change:render,auto:enabled});
function finishTrack(){
 const {items,index,started}=queue.state();
 if(!started || index<0 || !repeatMode)return queue.ended();
 if(repeatMode===2 || index===items.length-1){
   const target=repeatMode===2?index:0;
   const selected={...items[target],__uadavContentQueue:items,__uadavContentIndex:target};
   queue.select(selected);
   playQueueItem(selected);
   return;
 }
 queue.ended();
}
function setPlaying(on){const changed=playing!==!!on;playing=!!on;if(changed)revealControls();toggle.setAttribute('aria-label',playing?'Pausar contenido':'Reproducir contenido');iconButton(toggle,playing?'pause':'play')}
function youtubeSubscribe(){const node=currentNode;if(!node?.matches('iframe[data-uadav-video]'))return;try{node.contentWindow?.postMessage(JSON.stringify({event:'listening',id:'uadav-queue'}),'https://www.youtube.com');for(const event of ['onReady','onStateChange','onError'])node.contentWindow?.postMessage(JSON.stringify({event:'command',func:'addEventListener',args:[event]}),'https://www.youtube.com')}catch{}}
function attach(){const node=stage.querySelector('audio,video,iframe');if(node===currentNode)return;disposers.forEach(fn=>fn());disposers=[];currentNode=node;dragging=false;seekUntil=0;timelineState.reset();position(0,0);if(!node)return;const on=(type,fn)=>{node.addEventListener(type,fn);disposers.push(()=>node.removeEventListener(type,fn))};if(node.matches('audio,video')){on('play',()=>{queue.playing();setPlaying(true)});on('pause',()=>setPlaying(false));on('ended',()=>{setPlaying(false);finishTrack()});for(const event of ['timeupdate','durationchange','loadedmetadata'])on(event,()=>position(node.currentTime,node.duration));if(!node.paused){queue.playing();setPlaying(true)}toggle.disabled=false}else{on('load',youtubeSubscribe);youtubeSubscribe();toggle.disabled=!node.matches('iframe[data-uadav-video],iframe[data-uadav-playlist]');if(toggle.disabled)status.textContent='Usá los controles de esta fuente; el cambio automático depende del proveedor.'}}
window.addEventListener('message',event=>{const node=currentNode;if(!node?.matches('iframe[data-uadav-video],iframe[data-uadav-playlist]')||event.source!==node.contentWindow||!['https://www.youtube.com','https://www.youtube-nocookie.com'].includes(event.origin))return;let d=event.data;try{if(typeof d==='string')d=JSON.parse(d)}catch{return}if(d?.event==='onReady'){youtubeSubscribe()}let state=d?.event==='onStateChange'?Number(d.info):d?.event==='infoDelivery'?Number(d.info?.playerState):NaN;if(!window.UADAVVideoFeedback?.hasPlayer?.()){if(state===1){queue.playing();setPlaying(true)}if(state===2)setPlaying(false);if(state===0){setPlaying(false);finishTrack()}}if(d?.event==='infoDelivery')position(Number(d.info?.currentTime),Number(d.info?.duration));if(d?.event==='onError')status.textContent='La fuente no pudo reproducir este contenido. Podés elegir Siguiente.'});
function sync(){refreshModes();updateFullscreenLabel();document.body.classList.toggle('mobile-player-expanded',dock.classList.contains('active')&&dock.classList.contains('expanded'));const mediaActive=dock.classList.contains('active'),radioActive=radioDock.classList.contains('active'),compact=mediaActive&&dock.classList.contains('mini')&&!document.body.classList.contains('player-focus')&&!document.body.classList.contains('player-theater');document.body.classList.toggle('has-mini-video',compact&&!!stage.querySelector('iframe,video'));document.body.classList.toggle('has-mini-audio',compact&&!!stage.querySelector('audio'));document.body.classList.toggle('has-side-player',mediaActive||radioActive);bar.hidden=!mediaActive&&!radioActive;for(const id of ['radioStopPlayback','radioSharePlayback','radioClosePlayback']){const b=$(id);if(b)b.hidden=!radioActive}side.hidden=!radioActive;if(radioActive){if(panelStation!==String(radio?.id||radio?.nombre||''))openRadioPanel()}else{panelStation='';if(radioFrame.hasAttribute('src'))radioFrame.removeAttribute('src');document.body.classList.remove('radio-player-focus','radio-side-collapsed')}document.body.classList.toggle('unified-radio',radioActive);if(radioActive){label.textContent=$('radioName')?.textContent||'Radio';author.textContent=$('radioMeta')?.textContent||'En vivo';cover.src=$('radioArt')?.getAttribute('src')||'/radio-fallback.svg';setPlaying(!$('radioAudio').paused);previous.disabled=true;next.disabled=true;progress.disabled=true;elapsed.textContent='EN VIVO';durationLabel.textContent='';qButton.hidden=true;saveButton.hidden=true;automatic.hidden=true;volume.value=String($('radioAudio').volume)}else{qButton.hidden=false;saveButton.hidden=false;automatic.hidden=false;}if(!radioActive)label.textContent=$('mediaTitle')?.textContent||'Contenido';if(radioActive){toggle.disabled=false;stationName.textContent=radio?.nombre||radio?.name||$('radioName')?.textContent||'Radio';station.src=radio?.default_artwork||radio?.portada||radio?.logo||'/radio-fallback.svg';const current=$('radioArt')?.getAttribute('src')||station.src;art.src=current;track.textContent=$('radioMeta')?.textContent||'En vivo'}attach()}
for(const img of [station,art])img.onerror=()=>{img.onerror=null;img.src='/radio-fallback.svg'};
window.addEventListener('uadav:single-video-state',e=>{if(e.detail.frame!==currentNode)return;const state=Number(e.detail.state);if(state===1){queue.playing();setPlaying(true)}if(state===2)setPlaying(false);if(state===0){setPlaying(false);finishTrack()}});window.addEventListener('uadav:queue-step',e=>{if([1,-1].includes(e.detail?.delta))queue.move(e.detail.delta)});
window.addEventListener('uadav:playlist-queue-state',e=>{if(!stage.querySelector('iframe[data-uadav-playlist]'))return;refreshModes();previous.disabled=e.detail.busy||e.detail.index<=0;next.disabled=e.detail.busy||(!e.detail.more&&e.detail.index>=e.detail.count-1)});window.addEventListener('uadav:playlist-playback',e=>{if(stage.querySelector('iframe[data-uadav-playlist]'))setPlaying(e.detail.playing)});
window.addEventListener('uadav:content-selected',e=>{media=e.detail;radio=null;queue.select(media);sync()});window.addEventListener('uadav:radio-selected',e=>{radio=e.detail;media=null;if(queueDialog.open)queueDialog.close();queue.clear();sync()});window.addEventListener('uadav:player-closed',()=>{if(!dock.classList.contains('active')){queue.clear();document.body.classList.remove('player-theater','player-focus');if(document.fullscreenElement)document.exitFullscreen?.().catch(()=>{})}sync()});
new MutationObserver(sync).observe(dock,{attributes:true,attributeFilter:['class']});new MutationObserver(sync).observe(radioDock,{attributes:true,attributeFilter:['class']});new MutationObserver(sync).observe(stage,{childList:true});for(const id of ['radioArt','radioName','radioMeta','mediaTitle']){const el=$(id);if(el)new MutationObserver(sync).observe(el,{attributes:id==='radioArt',attributeFilter:id==='radioArt'?['src']:undefined,childList:true,subtree:true})}

function svg(name){const paths={stop:'M6 6h12v12H6z',more:'M12 5h.01 M12 12h.01 M12 19h.01',play:'M8 5v14l11-7z',pause:'M7 5h3v14H7z M14 5h3v14h-3z',previous:'M6 5v14 M19 5 9 12l10 7z',next:'M18 5v14 M5 5l10 7-10 7z',queue:'M4 5h16 M4 10h16 M4 15h7 M4 20h7 M16 14v7 M16 14l5-1v6 M16 21h-3 M21 19h-3',playlist:'M4 5h16 M4 10h12 M4 15h8 M17 14v8 M13 18h8',expand:'M8 3H3v5 M16 3h5v5 M3 16v5h5 M21 16v5h-5',up:'m5 15 7-7 7 7',down:'m5 9 7 7 7-7',remove:'m6 6 12 12 M18 6 6 18',fullscreenExit:'M3 8h5V3 M21 8h-5V3 M3 16h5v5 M21 16h-5v5',share:'M15 3h6v6 M21 3 10 14 M10 5H4v16h16v-6',flow:'M5 5v14l10-7z M19 5v14',shuffle:'M3 6h2c4 0 9 12 13 12h3 M17 14l4 4-4 4 M3 18h2c2 0 4-2 6-5 M13 9c2-2 3-3 5-3h3 M17 2l4 4-4 4',repeat:'M3 11V9a3 3 0 0 1 3-3h14 M17 3l3 3-3 3 M21 13v2a3 3 0 0 1-3 3H4 M7 15l-3 3 3 3',heart:'M12 20 3.5 11.5C-2 5 7 0 12 7c5-7 14-2 8.5 4.5z',clock:'M12 7v5l3 2 M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0',library:'M4 4v16 M9 4v16 M14 4l6 15'};const el=document.createElementNS('http://www.w3.org/2000/svg','svg');el.setAttribute('viewBox','0 0 24 24');el.setAttribute('width','20');el.setAttribute('height','20');el.setAttribute('aria-hidden','true');const path=document.createElementNS(el.namespaceURI,'path');path.setAttribute('d',paths[name]||paths.play);path.setAttribute('fill',['play','pause','previous','next','stop'].includes(name)?'currentColor':'none');path.setAttribute('stroke','currentColor');path.setAttribute('stroke-width',name==='more'?'3.5':'1.8');path.setAttribute('stroke-linecap','round');path.setAttribute('stroke-linejoin','round');el.append(path);return el}
function iconButton(b,name){b.replaceChildren(svg(name));b.title=b.getAttribute('aria-label')||''}
for(const [b,name]of [[previous,'previous'],[next,'next'],[toggle,playing?'pause':'play'],[qButton,'queue'],[saveButton,'playlist']])iconButton(b,name);
iconButton(qClose,'remove');iconButton($('closeMedia'),'remove');iconButton($('radioSideFold'),'down');iconButton(sideClose,'remove');iconButton(sideFullscreen,'expand');const metadata=document.createElement('div');metadata.className='playback-metadata';const cover=document.createElement('img'),author=document.createElement('span');cover.id='playbackCover';cover.alt='';author.id='playbackAuthor';metadata.append(cover,label,author);bar.prepend(metadata);
const utilities=document.createElement('div');utilities.className='playback-utilities';const expand=button('expandPlayback','','Ampliar reproductor',()=>focusPlayer(!(document.body.classList.contains('player-focus')||document.body.classList.contains('radio-player-focus')))),fullscreenControl=button('fullscreenPlayback','','Pantalla completa',toggleFullscreen);iconButton(expand,'up');iconButton(fullscreenControl,'expand');utilities.append(volume,qButton,saveButton,expand,fullscreenControl);bar.append(utilities);
automatic.title='Al terminar, reproducir el siguiente tema';check.setAttribute('role','switch');
function focusPlayer(on){if(radioDock.classList.contains('active')){if(on)openRadioPanel();else{document.body.classList.remove('radio-player-focus','player-theater');document.body.classList.add('radio-side-collapsed');if(document.fullscreenElement)document.exitFullscreen?.().catch(()=>{})}updateFullscreenLabel();return}document.body.classList.toggle('player-focus',!!on);if(on)host()?.setMediaMode('expanded');else if(matchMedia('(max-width:1099px)').matches)host()?.setMediaMode('mini');updateFullscreenLabel()}
window.addEventListener('uadav:before-navigate',()=>focusPlayer(false));fold.style.display='';fold.onclick=leavePlayer;iconButton(fold,'down');fold.title='Seguir navegando';
window.addEventListener('keydown',e=>{const active=document.activeElement;if(e.key==='Escape'&&!document.querySelector('.playlistPicker[open],.playback-share[open]')){if(document.getElementById('playbackOptionsDialog')?.open){document.getElementById('playbackOptionsDialog').close()}else if(queueDialog.open){queueDialog.close()}else if(document.body.classList.contains('player-theater')){toggleFullscreen()}else if(document.body.classList.contains('player-focus')||document.body.classList.contains('radio-player-focus')){focusPlayer(false)}else return;e.preventDefault();e.stopImmediatePropagation();return}if(!document.body.classList.contains('player-focus')&&!document.body.classList.contains('player-theater')&&!queueDialog.open)return;if(!['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key)||/TEXTAREA|SELECT/.test(active?.tagName||'')||active?.isContentEditable)return;if(active?.tagName==='INPUT'&&(active.type!=='range'||['ArrowLeft','ArrowRight'].includes(e.key)))return;const scope=queueDialog.open?queueDialog:document;const nodes=[...scope.querySelectorAll(queueDialog.open?'button,input':'#playbackBar button,#playbackBar input,#mediaDock .tools button,#libraryTools button')].filter(el=>!el.disabled&&el.getClientRects().length&&getComputedStyle(el).visibility!=='hidden');const start=active?.getBoundingClientRect?.();if(!start||!nodes.length)return;const x=start.x+start.width/2,y=start.y+start.height/2,horizontal=['ArrowLeft','ArrowRight'].includes(e.key),sign=['ArrowLeft','ArrowUp'].includes(e.key)?-1:1;let best=null,score=Infinity;for(const el of nodes){if(el===active)continue;const r=el.getBoundingClientRect(),dx=r.x+r.width/2-x,dy=r.y+r.height/2-y,forward=(horizontal?dx:dy)*sign;if(forward<4)continue;const distance=forward+Math.abs(horizontal?dy:dx)*2.5;if(distance<score){score=distance;best=el}}if(best){e.preventDefault();e.stopImmediatePropagation();best.focus();best.scrollIntoView({block:'nearest',inline:'nearest'})}},true);
const share=button('sharePlayback','↗ Compartir','Compartir contenido',()=>{if(!media&&!radio)return;const url=radioDock.classList.contains('active')?location.origin+'/radio.html?id='+encodeURIComponent(radio?.id||radio?.nombre||''):window.UADAVPlaybackLinks?.shared(media,location.origin)||media.url||media.href||'';let safe;try{safe=new URL(url);if(!['https:','http:'].includes(safe.protocol)||safe.username||safe.password)return}catch{return}const d=document.createElement('dialog');d.className='playback-share';const title=document.createElement('h2');title.textContent='Compartir';const preview=document.createElement('div');preview.className='playback-share-preview';const thumbnail=document.createElement('img');thumbnail.src=cover.getAttribute('src')||'/assets/uadav-share-card.png';thumbnail.alt='';const description=document.createElement('div'),name=document.createElement('strong'),by=document.createElement('small');name.textContent=radioDock.classList.contains('active')?(radio?.nombre||'Radio'):(media?.title||media?.titulo||'Contenido');by.textContent=author.textContent;description.append(name,by);preview.append(thumbnail,description);const input=document.createElement('input');input.readOnly=true;input.setAttribute('aria-label','Enlace del contenido');input.value=safe.href;const message=document.createElement('p');message.setAttribute('role','status');const copy=button('','Copiar enlace','Copiar enlace',async()=>{try{await navigator.clipboard.writeText(input.value);message.textContent='Enlace copiado.'}catch{input.focus();input.select();message.textContent='Seleccioná y copiá el enlace.'}}),close=button('','Cerrar','Cerrar compartir',()=>d.close());const native=typeof navigator.share==='function'?button('','Compartir…','Compartir en otra aplicación',async()=>{try{await navigator.share({title:media?.title||radio?.nombre||'UADAV STREAM',url:input.value})}catch(error){if(error?.name!=='AbortError')message.textContent='Podés copiar el enlace para compartirlo.'}}):null;d.append(title,preview,input,...(native?[native]:[]),copy,close,message);d.addEventListener('close',()=>{d.remove();(radioDock.classList.contains('active')?$('radioSharePlayback'):$('playbackOptionsButton'))?.focus()});document.body.append(d);d.showModal()});iconButton(share,'share');$('libraryTools')?.append(share);
function metadataSync(){if(radioDock.classList.contains('active'))return;author.textContent=media?.artista||media?.author||media?.channelTitle||'';let image=media?.thumbnail||media?.imagen||media?.poster||media?.foto||'';try{const u=new URL(image,location.origin);if(!image||u.protocol!=='https:'||u.username||u.password)throw Error();image=u.href}catch{image='/assets/uadav-share-card.png'}if(cover.getAttribute('src')!==image)cover.src=image;iconButton(toggle,playing?'pause':'play');document.body.classList.toggle('player-focus',document.body.classList.contains('player-focus')&&dock.classList.contains('active'))}
cover.onerror=()=>{if(radioDock.classList.contains('active')){if(!cover.src.endsWith('/radio-fallback.svg'))cover.src='/radio-fallback.svg';return}if(!cover.src.endsWith('/assets/uadav-share-card.png'))cover.src='/assets/uadav-share-card.png'};
window.addEventListener('uadav:content-selected',metadataSync);window.addEventListener('uadav:single-video-state',metadataSync);window.addEventListener('uadav:playlist-playback',metadataSync);new MutationObserver(metadataSync).observe(toggle,{attributes:true,attributeFilter:['aria-label']});
// Keep native checkbox semantics while presenting familiar, labelled icon controls.
for(const [id,name,label]of [['favMedia','heart','Guardar en Favoritos'],['laterMedia','clock','Ver más tarde'],['playlistMedia','playlist','Agregar a playlist'],['openLibrary','library','Abrir Mi Biblioteca']]){const el=$(id);if(!el)continue;el.title=label;el.setAttribute('aria-label',label);if(el.matches('input')){const wrap=el.closest('label');if(wrap){for(const n of [...wrap.childNodes])if(n!==el)n.remove();wrap.append(svg(name));wrap.title=label}}else{iconButton(el,name);new MutationObserver(()=>{if(!el.querySelector('svg'))iconButton(el,name)}).observe(el,{childList:true})}}
const wakeLayer=document.createElement('div');wakeLayer.id='playbackWakeLayer';wakeLayer.setAttribute('aria-hidden','true');document.body.append(wakeLayer);
let idleTimer=null;
function revealControls(schedule=true){clearTimeout(idleTimer);document.body.classList.remove('player-controls-idle');if(schedule&&document.body.classList.contains('player-theater'))idleTimer=setTimeout(()=>{const busy=queueDialog.open||document.getElementById('playbackOptionsDialog')?.open||document.querySelector('.playlistPicker[open],.playback-share[open]')||(document.activeElement?.matches?.(':focus-visible')&&(bar.contains(document.activeElement)||dock.querySelector('.tools')?.contains(document.activeElement)));if(!busy&&playing&&stage.querySelector('iframe,video'))document.body.classList.add('player-controls-idle')},3000)}
for(const event of ['pointermove','pointerdown','touchstart','keydown','focusin'])document.addEventListener(event,()=>revealControls(),{passive:true});
document.addEventListener('fullscreenchange',()=>revealControls());queueDialog.addEventListener('close',()=>revealControls());
const options=document.createElement('dialog');options.id='playbackOptionsDialog';options.setAttribute('aria-label','Opciones de reproducción');const optionsClose=button('closePlaybackOptions','Cerrar','Cerrar opciones',()=>options.close());const library=$('libraryTools');options.append(optionsClose);if(library)options.append(library);options.append(share,button('stopPlayback','Detener reproducción','Detener reproducción',()=>{options.close();if(radioDock.classList.contains('active'))host()?.closeRadio();else host()?.closeContent()}));document.body.append(options);new MutationObserver(()=>{const feedback=$('videoFeedback');if(feedback&&options.contains(feedback))dock.querySelector('.mediaCopy')?.append(feedback)}).observe(options,{childList:true});const optionsButton=button('playbackOptionsButton','⋮','Más opciones de reproducción',()=>options.showModal());iconButton(optionsButton,'more');controls.append(optionsButton);options.addEventListener('close',()=>{if(!document.querySelector('dialog[open]'))optionsButton.focus()});options.addEventListener('click',e=>{if(e.target.closest('#libraryTools button,#sharePlayback'))options.close()},true);
let originalOrder=null;
const itemKey=item=>item.id+'|'+(item.position??window.UADAVPlaybackQueue.key(item));
function modeQueue(){
 return stage.querySelector('iframe[data-uadav-playlist]')?window.UADAVPlaylistPlayer?.queueState?.():queue.state();
}
const shuffleButton=button('shufflePlayback','','Aleatorio',()=>{
 const state=modeQueue();
 if(!state||state.busy||state.items.length<2)return;
 const {items,index}=state;
 const track=items[index],album=!!stage.querySelector('iframe[data-uadav-playlist]');
 let ordered;
 if(originalOrder){
   const rank=new Map(originalOrder.map((key,i)=>[key,i]));
   ordered=items.slice().sort((a,b)=>(rank.get(itemKey(a))??Infinity)-(rank.get(itemKey(b))??Infinity));
   originalOrder=null;
 }else{
   originalOrder=items.map(itemKey);
   const upcoming=items.slice(index+1);
   const prefix=upcoming.length>=2?items.slice(0,index+1):[track];
   const pool=upcoming.length>=2?upcoming:items.filter(item=>item!==track);
   const first=pool[0];
   for(let i=pool.length-1;i>0;i--){
     const j=Math.floor(Math.random()*(i+1));
     [pool[i],pool[j]]=[pool[j],pool[i]];
   }
   if(pool.length>1&&pool[0]===first)[pool[0],pool[1]]=[pool[1],pool[0]];
   ordered=prefix.concat(pool);
 }
 if(album)window.UADAVPlaylistPlayer.order(ordered);
 else ordered.forEach((item,to)=>{
   const at=items.findIndex(other=>itemKey(other)===itemKey(item));
   if(at!==to)queue.reorder(at,to);
 });
 refreshModes();
});
const repeatButton=button('repeatPlayback','','Repetir',()=>{
 repeatMode=(repeatMode+1)%3;
 if(repeatMode&&!check.checked)check.click();
 refreshModes();
});
function refreshModes(){
 const album=stage.querySelector('iframe[data-uadav-playlist]');
 const {items,index,busy}= (album?window.UADAVPlaylistPlayer?.queueState?.():queue.state())||{items:[],index:-1};
 const available=!radioDock.classList.contains('active')&&index>=0;
 const caption=['Repetir · desactivado','Repetir cola','Repetir un tema'][repeatMode];
 if(window.UADAVPlaylistPlayer)window.UADAVPlaylistPlayer.repeatMode=repeatMode;
 repeatButton.hidden=shuffleButton.hidden=transportStop.hidden=radioDock.classList.contains('active');
 repeatButton.disabled=!available||!!busy;
 if(originalOrder&&!items.some(item=>originalOrder.includes(itemKey(item))))originalOrder=null;
 shuffleButton.disabled=!available||!!busy||items.length<2;
 shuffleButton.setAttribute('aria-pressed',String(!!originalOrder));
 shuffleButton.title=shuffleButton.disabled?'Aleatorio requiere al menos dos temas':originalOrder?'Desactivar aleatorio':'Activar aleatorio';
 repeatButton.title=caption;
 repeatButton.replaceChildren(svg('repeat'));
 if(repeatMode===2){
   const one=document.createElementNS('http://www.w3.org/2000/svg','text');
   one.setAttribute('x','12');one.setAttribute('y','15');one.setAttribute('text-anchor','middle');one.setAttribute('font-size','9');one.setAttribute('fill','currentColor');one.textContent='1';
   repeatButton.firstChild.append(one);
 }
 repeatButton.setAttribute('aria-label',caption);
 repeatButton.setAttribute('aria-pressed',String(!!repeatMode));
}
iconButton(shuffleButton,'shuffle');
const transportStop=button('transportStop','','Detener reproducción',()=>host()?.closeContent());
iconButton(transportStop,'stop');
controls.prepend(shuffleButton);
next.after(repeatButton,transportStop);
options.insertBefore(automatic,share);
const radioStop=button('radioStopPlayback','','Detener radio',()=>{host()?.stopRadio?.();setPlaying(false)}),radioShare=button('radioSharePlayback','','Compartir radio',()=>share.click()),radioClose=button('radioClosePlayback','','Cerrar reproducción de radio',()=>host()?.closeRadio());
for(const [b,icon]of [[radioStop,'stop'],[radioShare,'share'],[radioClose,'remove']]){iconButton(b,icon);b.hidden=true;controls.append(b)}
let panelSwipe=null;for(const surface of [sideTools,nowCopy]){surface.addEventListener('pointerdown',e=>{panelSwipe=matchMedia('(max-width:1099px)').matches&&!e.target.closest('button')?{x:e.clientX,y:e.clientY}:null},{passive:true});surface.addEventListener('pointerup',e=>{if(panelSwipe&&e.clientY-panelSwipe.y>80&&e.clientY-panelSwipe.y>Math.abs(e.clientX-panelSwipe.x)*1.5)focusPlayer(false);panelSwipe=null},{passive:true});surface.addEventListener('pointercancel',()=>{panelSwipe=null})}
const audio=$('radioAudio');for(const event of ['play','pause','error','ended','emptied','abort'])audio?.addEventListener(event,()=>{if(radioDock.classList.contains('active'))setPlaying(!audio.paused&&!audio.ended&&!audio.error)});
let swipe=null,swipeClosedUntil=0;bar.addEventListener('click',e=>{if(Date.now()<swipeClosedUntil&&(!e.target.closest('button,input')||e.target.closest('#playbackBarTitle'))){e.preventDefault();e.stopImmediatePropagation()}},true);bar.addEventListener('pointerdown',e=>{swipe=matchMedia('(max-width:1099px)').matches&&!document.body.classList.contains('player-focus')&&!document.body.classList.contains('player-theater')&&!document.body.classList.contains('mobile-player-expanded')&&(!e.target.closest('button,input')||e.target.closest('#playbackBarTitle'))?{x:e.clientX,y:e.clientY}:null},{passive:true});bar.addEventListener('pointerup',e=>{if(swipe&&e.clientX-swipe.x>90&&e.clientX-swipe.x>Math.abs(e.clientY-swipe.y)*1.5){swipeClosedUntil=Date.now()+500;if(radioDock.classList.contains('active'))focusPlayer(false);else host()?.closeContent()}swipe=null},{passive:true});bar.addEventListener('pointercancel',()=>{swipe=null});
new MutationObserver(()=>{if(!radioDock.classList.contains('active'))document.body.classList.remove('radio-player-focus')}).observe(radioDock,{attributes:true,attributeFilter:['class']});
metadataSync();
const desktopLayout=matchMedia('(min-width:1100px)');
const foldedTools=document.createElement('div');
foldedTools.id='foldedPlaybackTools';
const restoreBar=button('restorePlaybackBar','↑ Mostrar reproductor','Mostrar reproductor',()=>{
 unfold();
 (radioDock.classList.contains('active')?sideFold:fold).focus();
});
foldedTools.append(restoreBar);
document.body.append(foldedTools);
function unfold(){delete document.body.dataset.playbackFold}
function updateRestoreTitle(){
 if(!document.body.dataset.playbackFold)return;
 const name=label.textContent.trim();
 const action='Mostrar reproductor';
 const description=name?action+' · '+name:action;
 restoreBar.textContent='↑ '+(name||action);
 restoreBar.title=description;
 restoreBar.setAttribute('aria-label',description);
}
new MutationObserver(updateRestoreTitle).observe(label,{childList:true,characterData:true,subtree:true});
function hidePanel(){
 if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});
 document.body.classList.remove('player-focus','player-theater','radio-player-focus','player-controls-idle');
 document.body.dataset.playbackFold='hidden';
 updateRestoreTitle();
 restoreBar.focus();
}
function updateFoldControl(){
 for(const control of [fold,sideFold]){
  control.title=desktopLayout.matches?'Ocultar reproductor':'Seguir navegando';
  control.setAttribute('aria-label',control.title);
 }
}
fold.onclick=()=>desktopLayout.matches?hidePanel():leavePlayer();
sideFold.onclick=()=>desktopLayout.matches?hidePanel():focusPlayer(false);
updateFoldControl();
desktopLayout.addEventListener('change',updateFoldControl);
for(const event of ['uadav:player-closed','uadav:radio-selected'])window.addEventListener(event,unfold);
desktopLayout.addEventListener('change',unfold);
const foldedStyle=document.createElement('style');
foldedStyle.textContent=`
#playbackOptionsDialog .queue-automatic:not([hidden]){display:flex;align-items:center;justify-content:space-between;gap:12px;padding:0 12px;min-height:46px;font:inherit;cursor:pointer}
#playbackOptionsDialog .queue-automatic input{order:1;appearance:none;width:36px;height:22px;border-radius:12px;background:radial-gradient(circle at 10px center,white 6px,transparent 7px),#465563;cursor:pointer}
#playbackOptionsDialog .queue-automatic input:checked{background:radial-gradient(circle at 26px center,#082434 6px,transparent 7px),#36c6f4}
#playbackBar :is(#repeatPlayback,#shufflePlayback)[aria-pressed=true]{color:#55d7ff;border-color:currentColor}
#playbackBar [hidden]{display:none!important}
@media(max-width:1099px){
 body[data-page=app]:not(.unified-radio) #playbackBar{grid-template-columns:minmax(0,1fr) auto;grid-template-areas:'metadata utilities' 'transport transport' 'timeline timeline';gap:4px}
 body[data-page=app]:not(.unified-radio) #playbackBar .playback-bar-controls{width:100%;justify-content:space-evenly!important;gap:0;flex-wrap:wrap}
 body[data-page=app]:not(.unified-radio) #playbackBar .playback-bar-controls button:not([hidden]){display:inline-flex!important;min-width:36px;min-height:36px}
 body[data-page=app].has-mini-video #mediaDock.active.mini{bottom:calc(146px + env(safe-area-inset-bottom))!important}
}
#foldedPlaybackTools{display:none}

@media(min-width:1100px){
 body[data-playback-fold] #foldedPlaybackTools{position:fixed;right:16px;bottom:12px;z-index:1400;display:flex;gap:4px;padding:4px;background:#102031;border-radius:24px}
 #foldedPlaybackTools button:focus-visible{outline:2px solid #35c8ed;outline-offset:2px}
 #foldedPlaybackTools button{cursor:pointer;min-height:44px;border-radius:20px;padding:0 14px;background:#172d40;color:white;border:0;max-width:32ch;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
 body[data-page=app][data-playback-fold] #playbackBar,body[data-page=app][data-playback-fold] #radioNowSide,body[data-page=app][data-playback-fold] #mediaDock.active{display:none!important}
 body[data-page=app][data-playback-fold].has-side-player #viewWrap{margin-right:0!important;margin-bottom:0!important;height:calc(100dvh - 136px)!important}
}`;
document.head.append(foldedStyle);

const initial=host()?.playbackState?.();if(initial?.media){media=initial.media;queue.select(media)}radio=initial?.radio||null;sync();
// A restored station is paused. Keep the current view reachable on narrow screens.
if(radio&&$('radioAudio')?.paused&&matchMedia('(max-width:1099px)').matches)focusPlayer(false);
metadataSync();
})();
