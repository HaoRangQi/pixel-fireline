const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ROOT = path.resolve(__dirname, '..');
const three = fs.readFileSync(path.join(ROOT, 'vendor/three.module.min.js'), 'utf8');
const split = three.lastIndexOf('export{');
const names = three.slice(split + 7, three.lastIndexOf('}')).split(',').map(s => {
  const [local, pub] = s.trim().split(' as '); return `${pub || local}:${local}`;
}).join(',');
const threeScript = new vm.Script(`var THREE=(()=>{${three.slice(0, split)};return {${names}}})();`);

function game(map = 'harbor', options = {}) {
  const noop = () => {};
  const c = vm.createContext({ console, location: { hash: '' },
    document: { createElement: () => ({ getContext: () => ({
      createRadialGradient: () => ({ addColorStop: noop }), fillRect: noop,
    }) }) },
    window: { matchMedia: () => ({ matches: false }) }, matchMedia: () => ({ matches: false }),
    INPUT: { keys: {}, use: false }, UI: { paused: false, shopOpen: false, debugOpen: false },
    syncHUD: noop, syncShop: noop, sfx: noop, hurtFlash: noop,
    clearGrenades: noop, clearDebris: noop, showcaseWeapon: noop,
    fxBlood: noop, fxTracer: noop, fxMuzzle: noop, fxImpact: noop, fxExplosion: noop,
  });
  threeScript.runInContext(c);
  const run = code => vm.runInContext(code, c);
  run(`function msg(key,params={}){return {key,params};}function t(key){return key;}function text(v){return v?.key||v;}`);
  run(`const vectorUniform=()=>({value:new THREE.Vector4()});
    const R={scene:new THREE.Scene(),cam:new THREE.PerspectiveCamera(),renderer:{setClearColor(){}},
      mats:{comp:{uniforms:{uGrade:vectorUniform(),uLift:vectorUniform(),uBloom:vectorUniform()}},
        atmo:{uniforms:{uMistAmb:vectorUniform(),uMist:vectorUniform()}}}};`);
  for (const f of ['00-util.js', '05-data.js','08-objectives.js', '06-arsenal.js', '07-modern-arsenal.js', '10-gfx.js', '25-theme.js', '26-map-data.js', '28-expansion-maps.js', '28-outdoor-maps.js', '29-environment.js', '30-world.js', '31-props.js', '32-build.js', '32-expansion-props.js', '33-snowline.js', '34-redcurtain.js', '35-greenhouse.js', '36-hydrodam.js', '37-market.js', '38-a-outdoor-props.js', '38-coast.js', '38-forest.js', '38-quarry.js', '39-vertical-routes.js', '49-modern-models.js', '49-viewmodels.js', '50-soldier.js', '51-weapon.js', '52-viewmodel-motion.js', '58-bot-squads.js', '59-bot-tactics.js', '60-bots.js', '61-match.js', '62-debug.js']) {
    const source = path.join(ROOT, 'src', f);
    if (fs.existsSync(source)) vm.runInContext(fs.readFileSync(source, 'utf8'), c, { filename: f });
  }
  run(`MAT.world=new THREE.MeshBasicMaterial();MAT.water=new THREE.MeshBasicMaterial();MAT.backdrop=new THREE.MeshBasicMaterial();MAT.viewmodel=new THREE.MeshBasicMaterial({vertexColors:true});
    shatterSoldier=()=>{};initLights();
    if(!MAPS[${JSON.stringify(map)}])throw Error('Unknown simulation map: '+${JSON.stringify(map)});
    initWorld(${JSON.stringify(map)});Object.assign(SETTINGS,${JSON.stringify({ mapId: map, defSize: 12, atkSize: 12, difficulty: 'elite', ...options })});
    startMatch();Object.assign(MATCH.rules,${JSON.stringify(options)});MATCH.phase='live';PLAYER.alive=false;PLAYER.respawnT=0;
    if(MAP.id!==${JSON.stringify(map)})throw Error('Simulation map changed to '+MAP.id);`);
  return run;
}

function simulate(map, options = {}) {
  const run = game(map, options);
  return run(`(()=>{
    const duration=${options.seconds || 45},dt=.05;
    const result={map:MAP.id,seed:'0xF1AE',teamSize:12,seconds:duration,tactics:MATCH.rules.botTactics||'balanced',mode:MATCH.rules.mode||'bomb',shots:0,plants:0,defuses:0,blocked:0,combatFrames:0,stationaryCombatFrames:0,closeTeamFrames:0,aliveFrames:0,movingFrames:0,stalledMoveFrames:0,attackersReachedMid:[],timeline:[],stalls:[]};
    const fire=botFire,go=botGo,engage=botEngage,plant=bombPlantedBy,defuse=bombDefusedBy;
    botFire=(b,...args)=>{const ammo=b.ammo;fire(b,...args);if(b.ammo<ammo)result.shots++;};
    botGo=(b,x,z,...args)=>{b.qaGoal=[x,z];return go(b,x,z,...args);};
    botEngage=(b,...args)=>{b.qaCombat=true;return engage(b,...args);};
    bombPlantedBy=(...args)=>{result.plants++;plant(...args);};bombDefusedBy=(...args)=>{result.defuses++;defuse(...args);};
    const stats=new Map(BOTS.map(b=>[b,{travel:0,still:0,maxStill:0,motionWindow:0,lastX:b.x,lastZ:b.z,combat:0,advance:0,cover:0,investigate:0,idle:0}]));
    const reached=new Set();
    ${options.peace ? "observeBots=()=>null;botFire=()=>{};for(const b of BOTS){b.target=null;b.lastSeen=null;}" : ''}
    for(let step=0;step<duration/dt;step++){
      const wasLive=MATCH.phase==='live'||MATCH.phase==='planted';
      const before=BOTS.map(b=>[b.x,b.z,b.alive,b.deaths]);
      for(const b of BOTS){b.qaGoal=null;b.qaCombat=false;}
      updateBots(dt);updateMatch(dt);
      for(let i=0;i<BOTS.length;i++){
        const b=BOTS[i],s=stats.get(b),old=before[i];
        if(!wasLive||!b.alive||!old[2]||b.deaths!==old[3]){s.still=0;continue;}
        const distance=Math.hypot(b.x-old[0],b.z-old[1]);s.travel+=distance;result.aliveFrames++;
        if(b.cover)s.cover+=dt;else if(b.qaCombat)s.combat+=dt;else if(b.lastSeen)s.investigate+=dt;else if(b.qaGoal)s.advance+=dt;else s.idle+=dt;
        if(b.team==='atk'&&b.z>-4)reached.add(b.id);
        if(botBlocked(b.x,b.z,.285))result.blocked++;
        if(b.qaCombat){result.combatFrames++;if(distance<.001)result.stationaryCombatFrames++;}
        if(BOTS.some(o=>o!==b&&o.alive&&o.team===b.team&&dist2(o.x,o.z,b.x,b.z)<.85*.85))result.closeTeamFrames++;
        const requested=b.qaGoal&&dist2(b.x,b.z,...b.qaGoal)>1.7*1.7;
        if(requested){result.movingFrames++;if(distance<.01)result.stalledMoveFrames++;}
        s.motionWindow+=dt;
        if(s.motionWindow>=1){
          const displacement=Math.hypot(b.x-s.lastX,b.z-s.lastZ);
          s.still=requested&&displacement<.5?s.still+s.motionWindow:0;
          if(s.still>s.maxStill){s.maxStill=s.still;s.stall={id:b.id,team:b.team,x:+b.x.toFixed(2),z:+b.z.toFixed(2),goal:b.qaGoal,routeI:b.routeI,pathI:b.pathI,path:b.path?.map(n=>[n.x,n.z]),target:!!b.target};}
          s.lastX=b.x;s.lastZ=b.z;s.motionWindow=0;
        }
      }
      if((step+1)%200===0)result.timeline.push({t:+((step+1)*dt).toFixed(1),phase:MATCH.phase,bomb:BOMB.state,atkMeanZ:+(BOTS.filter(b=>b.alive&&b.team==='atk').reduce((sum,b)=>sum+b.z,0)/Math.max(1,BOTS.filter(b=>b.alive&&b.team==='atk').length)).toFixed(2)});
    }
    result.attackersReachedMid=[...reached];
    result.stationaryCombat=+(result.stationaryCombatFrames/Math.max(1,result.combatFrames)).toFixed(4);
    result.closeTeam=+(result.closeTeamFrames/Math.max(1,result.aliveFrames)).toFixed(4);
    result.stalledMove=+(result.stalledMoveFrames/Math.max(1,result.movingFrames)).toFixed(4);
    result.stalls=[...stats.values()].filter(s=>s.maxStill>=3).map(s=>({...s.stall,seconds:+s.maxStill.toFixed(1)}));
    result.travel=[...stats.values()].map(s=>+s.travel.toFixed(1));
    result.units=BOTS.map(b=>{const s=stats.get(b);return {id:b.id,team:b.team,lane:b.lane,alive:b.alive,x:+b.x.toFixed(2),z:+b.z.toFixed(2),kills:b.kills,deaths:b.deaths,routeI:b.routeI,goal:b.pathTarget,combat:+s.combat.toFixed(1),advance:+s.advance.toFixed(1),cover:+s.cover.toFixed(1),investigate:+s.investigate.toFixed(1),idle:+s.idle.toFixed(1)};});
    result.score={def:MATCH.defScore,atk:MATCH.atkScore};
    return result;
  })()`);
}

if (require.main === module) {
  const args = process.argv.slice(2), maps = (args[0] || 'harbor,saltcity,railyard').split(',');
  const options = args[1] ? JSON.parse(args[1]) : {};
  console.log(JSON.stringify(maps.map(map => simulate(map, options)), null, 2));
}
module.exports = { game, simulate };
