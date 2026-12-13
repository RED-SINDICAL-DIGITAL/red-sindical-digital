(()=>{
'use strict';
function createFeedback({render,alive=()=>true,schedule=setTimeout,cancel=clearTimeout}){
 let timer=null,dead=false,phase='starting',timedOut=false;
 const show=(text,retry=false)=>{if(!dead&&alive())render({text,retry})};
 const clear=()=>{if(timer!==null){cancel(timer);timer=null}};
 const settle=()=>{clear();phase='settled';timedOut=false};
 const wait=text=>{
  if(timedOut)return;
  show(text);
  if(timer!==null)return;
  timer=schedule(()=>{timer=null;timedOut=true;show('El video no empezó. Podés reintentar sin salir de la app.',true)},12000);
 };
 wait('Preparando video…');
 return{
  ready(){if(!dead&&alive()&&phase==='starting')wait('Tocá reproducir si el video no empieza.')},
  state(value){if(dead||!alive())return;switch(Number(value)){
   case 1:settle();show('Reproduciendo');break;
   case 2:settle();show('En pausa');break;
   case 0:settle();show('El video terminó.');break;
   case 3:phase='buffering';wait('Cargando video…');break;
   case 5:phase='starting';wait('Tocá reproducir para empezar.');break;
   default:phase='starting';wait('Preparando video…')
  }},
  blocked(){if(dead||!alive())return;settle();show('Tocá reproducir en el video para empezar.')},
  error(code){if(dead||!alive())return;settle();const n=Number(code);show(n===100?'Este video no está disponible. Elegí otro contenido.':[101,150].includes(n)?'Este video no permite reproducirse dentro de la app. Elegí otro contenido.':'No pudimos iniciar este video. Podés reintentar.',![100,101,150].includes(n))},
  dispose(){dead=true;clear()}
 };
}
window.UADAVVideoFeedback={createFeedback};
const stage=document.getElementById('mediaStage'),tools=document.getElementById('libraryTools');if(!stage||!tools)return;
let active=null,serial=0,apiPromise=null;window.UADAVVideoFeedback.progress=()=>{try{const p=active?.player;return p?{time:p.getCurrentTime(),duration:p.getDuration(),state:p.getPlayerState()}:null}catch{return null}};window.UADAVVideoFeedback.hasPlayer=()=>!!active?.player;window.UADAVVideoFeedback.command=(name,args=[])=>{const fn=active?.player?.[name];if(typeof fn!=='function')return false;fn.apply(active.player,args);return true};
function api(){
 if(window.UADAVPlaylistPlayer?.api)return window.UADAVPlaylistPlayer.api();
 if(window.YT?.Player)return Promise.resolve(window.YT);
 if(apiPromise)return apiPromise;
 apiPromise=new Promise((resolve,reject)=>{
  const previous=window.onYouTubeIframeAPIReady,script=document.createElement('script');
  const timer=setTimeout(()=>{apiPromise=null;reject(Error('YouTube API timeout'))},12000);
  window.onYouTubeIframeAPIReady=()=>{clearTimeout(timer);try{previous?.()}finally{resolve(window.YT)}};
  script.src='https://www.youtube.com/iframe_api';
  script.onerror=()=>{clearTimeout(timer);apiPromise=null;script.remove();reject(Error('YouTube API unavailable'))};
  document.head.appendChild(script);
 });return apiPromise;
}
function attach(){
 const frame=stage.querySelector('iframe[data-uadav-video]');
 if(active?.frame===frame)return;
 if(active){active.dead=true;active.feedback.dispose();window.UADAVMediaSession?.release(active.player);active.panel.remove();try{active.player?.destroy()}catch{}}
 active=null;if(!frame)return;
 const current={frame,dead:false,player:null,panel:document.createElement('section'),feedback:null};active=current;
 const alive=()=>active===current&&!current.dead&&frame.isConnected;
 const text=document.createElement('p'),retry=document.createElement('button');text.setAttribute('role','status');text.setAttribute('aria-live','polite');text.style.cssText='margin:8px 0;color:#aab5c5;font-size:13px';retry.type='button';retry.className='libBtn';retry.textContent='Reintentar video';retry.hidden=true;
 current.panel.id='videoFeedback';current.panel.append(text,retry);tools.after(current.panel);
 current.feedback=createFeedback({alive,render:state=>{text.textContent=state.text;retry.hidden=!state.retry}});
 retry.onclick=()=>{if(!alive())return;retry.disabled=true;const replacement=frame.cloneNode(false);frame.replaceWith(replacement);attach()};
 frame.id='uadav-single-video-'+(++serial);
 api().then(YT=>{if(!alive())return;current.player=new YT.Player(frame,{events:{
  onReady:()=>{if(alive())current.feedback.ready()},
  onStateChange:e=>{if(alive()){current.feedback.state(e.data);window.dispatchEvent(new CustomEvent('uadav:single-video-state',{detail:{frame,state:e.data}}));window.UADAVMediaSession?.youtube(current.player,e.data,{next:()=>window.dispatchEvent(new CustomEvent('uadav:queue-step',{detail:{delta:1}})),previous:()=>window.dispatchEvent(new CustomEvent('uadav:queue-step',{detail:{delta:-1}}))})}},
  onError:e=>{if(alive()){window.UADAVMediaSession?.release(current.player);current.feedback.error(e.data)}},
  onAutoplayBlocked:()=>{if(alive())current.feedback.blocked()}
 }})}).catch(()=>{if(alive())current.feedback.error(0)});
}
new MutationObserver(attach).observe(stage,{childList:true});attach();
})();
