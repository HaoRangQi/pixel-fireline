const fs=require('node:fs');
(async()=>{
 const pages=await(await fetch('http://127.0.0.1:9536/json')).json(),page=pages.find(p=>p.type==='page'&&p.url.includes('fireline'));
 const ws=new WebSocket(page.webSocketDebuggerUrl);await new Promise(r=>ws.addEventListener('open',r,{once:true}));let seq=0;const pending=new Map(),events=[];
 ws.addEventListener('message',e=>{const m=JSON.parse(e.data);if(m.id&&pending.has(m.id)){const p=pending.get(m.id);pending.delete(m.id);m.error?p.reject(m.error):p.resolve(m.result)}else if(m.method==='Runtime.exceptionThrown')events.push({error:m.params})});
 const send=(method,params={})=>new Promise((resolve,reject)=>{const id=++seq;pending.set(id,{resolve,reject});ws.send(JSON.stringify({id,method,params}));});
 const read=async(expression)=>{const r=await send('Runtime.evaluate',{expression,returnByValue:true});if(r.exceptionDetails)throw Error(JSON.stringify(r.exceptionDetails));return r.result.value};
 const wait=ms=>new Promise(r=>setTimeout(r,ms));const state=()=>read('FIRELINE.state()');
 const key=async(code,down=true)=>send('Input.dispatchKeyEvent',{type:down?'keyDown':'keyUp',code,key:code.startsWith('Key')?code.slice(3).toLowerCase():code,windowsVirtualKeyCode:code.startsWith('Key')?code.charCodeAt(3):code==='Escape'?27:code==='ControlLeft'?17:0});
 let mouse={x:720,y:456};
 const log=(tag,value)=>{const row={at:new Date().toISOString(),tag,...value};events.push(row);console.log(JSON.stringify(row));};
 const shot=async name=>{const r=await send('Page.captureScreenshot',{format:'png'});fs.writeFileSync('/tmp/'+name+'.png',Buffer.from(r.data,'base64'));};
 const click=async(selector)=>{const p=await read(`(()=>{const e=document.querySelector(${JSON.stringify(selector)});e.scrollIntoView({block:'nearest'});const r=e.getBoundingClientRect();return{x:r.x+r.width/2,y:r.y+r.height/2}})()`);mouse=p;await send('Input.dispatchMouseEvent',{type:'mouseMoved',...p});await wait(60);await send('Input.dispatchMouseEvent',{type:'mousePressed',...p,button:'left',buttons:1,clickCount:1});await wait(60);await send('Input.dispatchMouseEvent',{type:'mouseReleased',...p,button:'left',buttons:0,clickCount:1});};
 const lock=async()=>{if(!await read('!!document.pointerLockElement')){await click('#gl');await wait(150)}if(!await read('!!document.pointerLockElement'))throw Error('pointer lock unavailable');};
 const aim=async(yaw,pitch=0)=>{
  for(let i=0;i<4;i++){
   const st=await state(),p=st.player,ray=await read('FIRELINE.ray()'),actualYaw=Math.atan2(-ray.fwd[0],-ray.fwd[2]),actualPitch=Math.asin(Math.max(-1,Math.min(1,ray.fwd[1]))),dyaw=Math.atan2(Math.sin(yaw-actualYaw),Math.cos(yaw-actualYaw)),dpitch=pitch-actualPitch;
   if(Math.abs(dyaw)<.001&&Math.abs(dpitch)<.001)break;
   const sens=.0022*st.settings.sens*Math.tan(p.fov*Math.PI/360)/Math.tan(66*Math.PI/360);
   const dx=-dyaw/sens,dy=-dpitch/sens;
   mouse.x+=dx;mouse.y+=dy;
   await send('Input.dispatchMouseEvent',{type:'mouseMoved',...mouse});await wait(70);
  }
 };
 const move=async(x,z)=>{
  for(let i=0;i<24;i++){
   const s=await state(),p=s.player;if(!p.alive||s.phase==='matchover')throw Error('mission ended: '+JSON.stringify(s.mission));
   const d=Math.hypot(x-p.x,z-p.z);if(d<.45){log('waypoint',{x:p.x,z:p.z,hp:p.hp});return;}
   await aim(Math.atan2(-(x-p.x),-(z-p.z)));await key('KeyW');await wait(Math.min(500,Math.max(80,d/4.15*1000-60)));await key('KeyW',false);await wait(80);
  }throw Error('stalled at '+JSON.stringify((await state()).player));
 };
 await send('Runtime.enable');await send('Page.bringToFront');
 const actions=JSON.parse(fs.readFileSync(0,'utf8'));
 try{for(const a of actions){
  if(a.type==='menu') {const u=await state();if(u.phase==='matchover')await click('#overMenu');else if(!u.ui.menuOpen){if(!u.ui.paused){await key('Escape');await key('Escape',false)}await click('#pauseQuit');}}
  if(a.type==='config'){await read(`(()=>{for(const [id,v] of Object.entries(${JSON.stringify(a.values||{})})){const e=document.getElementById(id);e.value=v;e.dispatchEvent(new Event('change',{bubbles:true}));}})()`);if(a.difficulty)await click('[data-diff="'+a.difficulty+'"]');}
  if(a.type==='start'){await click('#menuStart');await wait(1000);await lock();log('start',await state());}
  if(a.type==='resume'){await click('#pauseResume');await wait(400);await lock();}
  if(a.type==='lock')await lock();
  if(a.type==='move')await move(a.x,a.z);
  if(a.type==='aim')await aim(a.yaw,a.pitch||0);
  if(a.type==='wait')await wait(a.ms);
  if(a.type==='scopecheck'){await send('Input.dispatchMouseEvent',{type:'mousePressed',...mouse,button:'right',buttons:2,clickCount:1});await wait(700);await key('BracketRight');await key('BracketRight',false);await wait(300);log('scope-increase',{player:(await state()).player});await key('BracketLeft');await key('BracketLeft',false);await send('Input.dispatchMouseEvent',{type:'mouseReleased',...mouse,button:'right',buttons:0,clickCount:1});await wait(300);}
  if(a.type==='key'){await key(a.code);await wait(a.ms||80);await key(a.code,false);}
  if(a.type==='scan'){const st=await state();const targets=st.bots.filter(b=>b.alive&&b.team==='atk').sort((a,b)=>Math.hypot(a.x-st.player.x,a.z-st.player.z)-Math.hypot(b.x-st.player.x,b.z-st.player.z));actions.splice(actions.indexOf(a)+1,0,...targets.map(b=>({type:'shoot',id:b.id})));}
  if(a.type==='shoot'){
   let s=await state();if(!s.player.alive)throw Error('player died');let b=s.bots.find(b=>b.id===a.id);if(!b?.alive)continue;
   await aim(Math.atan2(-(b.x-s.player.x),-(b.z-s.player.z)),Math.atan2((b.crouch>.5?.9:1.1)-s.player.y-1.62,Math.hypot(b.x-s.player.x,b.z-s.player.z)));
   await send('Input.dispatchMouseEvent',{type:'mousePressed',...mouse,button:'right',buttons:2,clickCount:1});await wait(700);
   s=await state();b=s.bots.find(b=>b.id===a.id);
   await aim(Math.atan2(-(b.x-s.player.x),-(b.z-s.player.z)),Math.atan2((b.crouch>.5?.9:1.1)-s.player.y-1.62,Math.hypot(b.x-s.player.x,b.z-s.player.z)));
   const ray=await read('FIRELINE.ray()');log('aim-ray',{ray});if(ray.kind!=='bot'){await send('Input.dispatchMouseEvent',{type:'mouseReleased',...mouse,button:'right',buttons:0,clickCount:1});log('blocked-shot',{target:a.id});continue;}
   await send('Input.dispatchMouseEvent',{type:'mousePressed',...mouse,button:'left',buttons:3,clickCount:1});await send('Input.dispatchMouseEvent',{type:'mouseReleased',...mouse,button:'left',buttons:2,clickCount:1});await wait(1250);await send('Input.dispatchMouseEvent',{type:'mouseReleased',...mouse,button:'right',buttons:0,clickCount:1});await wait(500);
   log('shot',{player:(await state()).player,bots:(await state()).bots});
  }
  if(a.type==='shot')await shot(a.name);
  if(a.type==='state')log('state',await state());
  if(a.type==='awaitRespawn'){const before=(await state()).player.deaths;for(let i=0;i<120;i++){await wait(500);const st=await state();if(st.player.deaths>before&&st.player.alive){log('respawn-kit',{player:st.player});break;}if(i===119)log('respawn-timeout',{player:st.player});}}
  if(a.type==='scorecheck'){await key('Tab');const before=await read('document.querySelector("#scoreBody").innerHTML');await wait(6000);const after=await read('document.querySelector("#scoreBody").innerHTML');log('score-refresh',{changed:before!==after,rows:after});await shot('fireline-repairs-scoreboard');await key('Tab',false);}
  if(a.type==='pause'){await key('Escape');await key('Escape',false);}
 }}catch(e){log('failure',{message:e.message});await shot('fireline-natural-failure');await key('KeyW',false);await key('Escape');await key('Escape',false);process.exitCode=1;}
 fs.appendFileSync('/tmp/fireline-natural-input.jsonl',events.map(e=>JSON.stringify(e)).join('\n')+'\n');ws.close();
})().catch(e=>{console.error(e);process.exit(1)});
