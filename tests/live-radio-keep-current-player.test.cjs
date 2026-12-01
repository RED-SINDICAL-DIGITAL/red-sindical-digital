'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const test = require('node:test');

const app = fs.readFileSync(path.join(__dirname, '..', 'app.html'), 'utf8');
const live = fs.readFileSync(path.join(__dirname, '..', 'en-vivo.html'), 'utf8');
const helperStart = app.indexOf('function validRadioStreamURL(raw)');
const playStart = app.indexOf('function playRadio(r={})', helperStart);
const playEnd = app.indexOf(" $('favMedia')?.addEventListener", playStart);
const actualPlayEnd = playEnd > -1 ? playEnd : app.indexOf("$('favMedia')?.addEventListener", playStart);
assert.ok(helperStart > 0 && playStart > helperStart && actualPlayEnd > playStart, 'radio handoff source functions exist');
const helperSource = app.slice(helperStart, playStart);
const playSource = app.slice(playStart, actualPlayEnd);
const validRadioStreamURL = vm.runInNewContext(helperSource + ';validRadioStreamURL', {URL});

test('valid radio URL requires a real parsed hostname', () => {
  for (const candidate of ['', 'https://', 'http://', 'https:///', 'https://?x=1', 'https://#test',
    'mailto:radio@example.com', '/radio.mp3', 'ftp://radio.example.com/live', 'not-a-url',
    'https://user:pass@radio.example.com/live']) {
    assert.equal(validRadioStreamURL(candidate), false, 'must reject ' + candidate);
  }
  for (const candidate of ['https://radio.example.com/live', 'http://stream.example.org:8000/radio',
    ' https://radio.example.com/live?format=mp3 ']) {
    assert.equal(validRadioStreamURL(candidate), true, 'must accept ' + candidate);
  }
});

test('invalid radio URL never interrupts current media or selects a silent radio', () => {
  const calls = {close:0,play:0,selected:0,toast:0};
  const radio = {src:'',muted:false,play(){calls.play++; return Promise.resolve()}, pause(){}, load(){}};
  const field = {textContent:'',src:''};
  const context = {
    validRadioStreamURL, platformModules:{radio:true}, closeContent(){calls.close++},
    toast(){calls.toast++}, saveRadioForReload(){}, ra:radio, rd:{classList:{add(){}}},
    $(){return field}, window:{dispatchEvent(){calls.selected++}}, CustomEvent:class {},
    emitRadioState(){}, currentRadio:null
  };
  const playRadio=vm.runInNewContext(playSource+';playRadio',context);
  assert.equal(playRadio({stream_url:'https://'}),false);
  assert.equal(calls.close,0);
  assert.equal(calls.play,0);
  assert.equal(calls.selected,0);
  assert.equal(context.currentRadio,null);
  assert.equal(calls.toast,1);
});

test('valid radio handoff uses the existing player', () => {
  assert.ok(playSource.indexOf('if(!validRadioStreamURL(u))') < playSource.indexOf('closeContent()'));
  assert.ok(playSource.includes('ra.play().then('));
  assert.ok(live.includes('h.playRadio(radio)'));
  assert.ok(live.includes('host?.playContent'));
  assert.ok(app.includes("d.type==='uadav:radio-play'"));
  assert.ok(app.includes("d.type==='uadav:content-play'"));
});

test('compact live interface preserves both source sections', () => {
  assert.ok(live.includes('id="uadav-live-compact-20261201"'));
  assert.ok(live.includes('id="liveRadios"'));
  assert.ok(live.includes('id="verified"'));
});

test('clicking a live transmission card sends the selected item to the existing shell', () => {
  const start=live.indexOf('function openItem(b)');
  const end=live.indexOf('async function get(path)',start);
  assert.ok(start>0&&end>start,'live card handler present');
  let received=null;
  const shell={playContent(item){received=item;return true}};
  const parent={UADAVShellHost:shell};
  const context={
    window:{parent}, location:{origin:'https://uadavstream.com.ar'},
    ytId:()=>'', encodeURIComponent, URL
  };
  vm.runInNewContext(live.slice(start,end)+';openItem',context)({
    dataset:{
      provider:'youtube',video:'abcdefghijk',
      url:'https://www.youtube.com/watch?v=abcdefghijk',
      title:'Señal de prueba',artist:'Artista de prueba',thumb:'/thumb.jpg'
    }
  });
  assert.ok(received,'player receives the clicked live card');
  assert.equal(received.video_id,'abcdefghijk');
  assert.equal(received.title,'Señal de prueba');
});

test('radio cards have a direct click handler that delegates to the shared shell', () => {
  assert.match(live,/querySelectorAll\('\[data-live-radio\]'\)\.forEach\(b=>b\.onclick=/);
  assert.ok(live.includes('if(h?.playRadio){h.playRadio(radio);return}'));
  assert.ok(live.includes("location.href='/radio.html?id='"));
});
