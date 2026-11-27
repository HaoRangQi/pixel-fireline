// 52-viewmodel-motion.js — 只消费武器状态，更新第一人称表现。
function updateViewmodelMotion(dt) {
  const w = currentWeapon();
  updateModernViewmodelParts();
  // 视角模型位置
  const spd = Math.hypot(PLAYER.vx, PLAYER.vz);
  PLAYER.walkPhase += dt * (2.2 + spd * 1.4) * Math.min(1, spd / 1.5 + 0.15);
  const freeAim = 1 - WEAPON.adsK;
  const bobK = Math.min(1, spd / GAME.walk) * freeAim;
  const swayTX = clamp(-PLAYER.lookDX * 0.55, -0.035, 0.035), swayTY = clamp(PLAYER.lookDY * 0.4, -0.03, 0.03);
  WEAPON.swayX = damp(WEAPON.swayX, swayTX, 9, dt); WEAPON.swayY = damp(WEAPON.swayY, swayTY, 9, dt);
  PLAYER.lookDX *= Math.pow(0.001, dt); PLAYER.lookDY *= Math.pow(0.001, dt);
  const view = w.view || VIEW.hip, scale = w.vmScale || 1;
  const modern = Boolean(WEAPON.parts[w.id]);
  const reloadP = PLAYER.reloadMax > 0 ? clamp(1 - PLAYER.reloadT / PLAYER.reloadMax, 0, 1) : 0;
  const stagedShell = w.reloadMode === 'shell';
  const reloadK = PLAYER.reloadT > 0 ? (modern ? (stagedShell ? (PLAYER.reloadPhase === 'start' ? smooth(0,1,reloadP) : PLAYER.reloadPhase === 'end' ? 1-smooth(0,1,reloadP) : 1) : Math.min(smooth(0,.12,reloadP),1-smooth(.9,1,reloadP))) : 1) : 0;
  // 瞄具高度属于各枪的局部模型，乘模型比例后才得到相机中的眼线偏移。
  const aimY = w.sightY === undefined ? view[1] : -w.sightY * scale;
  const ax = view[0] * freeAim + WEAPON.swayX * freeAim + Math.sin(PLAYER.walkPhase) * 0.012 * bobK - (modern ? .14 * reloadK : 0);
  const ay = lerp(view[1], aimY, WEAPON.adsK) + WEAPON.swayY * freeAim - Math.abs(Math.cos(PLAYER.walkPhase)) * 0.01 * bobK - WEAPON.switchK * 0.22 + (modern ? .18 : -.045) * reloadK;
  const az = lerp(view[2], VIEW.adsZ, WEAPON.adsK) + WEAPON.kick * 0.045 + WEAPON.switchK * 0.08 - (modern ? .055 * reloadK : 0);
  const g = WEAPON.models[PLAYER.cur];
  if (g) {
    const dbg = WEAPON.dbgLock;
    const vmYaw = (w.vmYaw === undefined ? -0.1 : w.vmYaw) * (1 - WEAPON.adsK);
    const vmRoll = (w.vmRoll === undefined ? 0.03 : w.vmRoll) * (1 - WEAPON.adsK);
    g.position.set(dbg ? dbg.pos[0] : ax, dbg ? dbg.pos[1] : ay, dbg ? dbg.pos[2] : az);
    // ADS后坐由相机承载，枪模只后移；避免再次抬枪盖住已在移动的瞄准线。
    g.rotation.set(WEAPON.kick * 0.11 * freeAim + WEAPON.switchK * 0.5 + (modern ? .09 : .24) * reloadK + (dbg ? dbg.rot?.[0] || 0 : 0), PI + WEAPON.swayX * 0.6 * freeAim + vmYaw + (modern ? .56 * reloadK : 0) + (dbg ? dbg.rot?.[1] || 0 : 0), (modern ? -.12 : .42) * reloadK + WEAPON.swayX * 0.8 * freeAim + vmRoll + (dbg ? dbg.rot?.[2] || 0 : 0));
    const scopedHide = PLAYER.scoped && WEAPON.adsK > 0.55;
    g.visible = PLAYER.alive && !scopedHide && g === WEAPON.models[PLAYER.cur];
    g.scale.setScalar(dbg ? dbg.scale : scale);
  }
  // 摄像机 FOV
  let fov = lerp(GAME.fov, GAME.fovAds, WEAPON.adsK);
  if (PLAYER.scoped && WEAPON.adsK > 0.5) fov = lerp(GAME.fovAds, SNIPER_WEAPONS.includes(w.id) ? scopeFieldOfView(SETTINGS.scopeZoom) : w.scope, clamp((WEAPON.adsK - 0.5) / 0.5, 0, 1));
  if (Math.abs(fov - WEAPON.lastFov) > 0.02) { R.cam.fov = fov; R.cam.updateProjectionMatrix(); WEAPON.lastFov = fov; }
}

function scopeFieldOfView(zoom = SETTINGS.scopeZoom) {
  return 2 * Math.atan(Math.tan(GAME.fov * PI / 360) / clamp(Number(zoom) || SETTINGS_DEFAULT.scopeZoom, 2, 12)) * 180 / PI;
}

function resetViewmodelParts(id) {
  const sets=id?[WEAPON.parts[id]]:Object.values(WEAPON.parts);
  for(const parts of sets)if(parts)for(const part of Object.values(parts)) {
    const bind=part.userData.bind;
    part.position.copy(bind.position);part.quaternion.copy(bind.quaternion);part.scale.copy(bind.scale);part.visible=bind.visible;
  }
}
function viewmodelPartPose(part, offset, rotation=[0,0,0]) {
  if(!part)return;
  part.position.add(new THREE.Vector3(...offset));
  part.rotateX(rotation[0]);part.rotateY(rotation[1]);part.rotateZ(rotation[2]);
}
function viewmodelPartPath(part, progress, frames) {
  if(!part)return;
  let a=frames[0],b=frames[frames.length-1];
  for(let i=1;i<frames.length;i++)if(progress<=frames[i][0]) {a=frames[i-1];b=frames[i];break;}
  const t=smooth(a[0],b[0],progress),pos=[0,1,2].map(i=>lerp(a[1][i],b[1][i],t));
  const rot=[0,1,2].map(i=>lerp(a[2]?.[i]||0,b[2]?.[i]||0,t));
  viewmodelPartPose(part,pos,rot);
}
function animateMagazineReload(parts,p) {
  const mag=parts.magazine,spare=parts.spareMagazine;
  mag.visible=p<.39||p>.77;
  spare.visible=p>=.39&&p<=.77;
  viewmodelPartPath(mag,p,[[0,[0,0,0]],[.18,[0,0,0]],[.39,[.065,-.19,-.04],[0,0,-.18]],[.77,[0,0,0]],[1,[0,0,0]]]);
  viewmodelPartPath(spare,p,[[0,[.16,-.26,-.12],[.1,0,-.3]],[.39,[.16,-.26,-.12],[.1,0,-.3]],[.56,[.09,-.16,-.025],[.05,0,-.1]],[.72,[0,-.018,0]],[.77,[0,0,0]],[1,[0,0,0]]]);
  const hand=parts.handL,base=hand.userData.bind.position,seat=mag.userData.bind.position;
  const reach=[seat.x-base.x+.025,seat.y-base.y-.075,seat.z-base.z+.025];
  viewmodelPartPath(hand,p,[[0,[0,0,0]],[.15,reach,[0,.1,-.45]],[.39,[reach[0]+.065,reach[1]-.19,reach[2]-.04],[0,.1,-.6]],[.56,[reach[0]+.09,reach[1]-.16,reach[2]-.025],[0,.1,-.5]],[.74,reach,[0,.1,-.45]],[.88,[-.02,.08,-.28],[0,-.2,-.1]],[1,[0,0,0]]]);
  const boltPull=smooth(.81,.86,p)*(1-smooth(.87,.94,p));
  viewmodelPartPose(parts.bolt,[0,0,-.065*boltPull]);
}
function animateShellReload(parts,p) {
  const hand=parts.handL;
  if(PLAYER.reloadPhase === 'start') {
    viewmodelPartPose(hand,[-.06*smooth(0,1,p),-.12*smooth(0,1,p),-.3*smooth(0,1,p)]);
  } else if(PLAYER.reloadPhase === 'insert') {
    parts.shell.visible=p<.91;
    viewmodelPartPath(parts.shell,p,[[0,[-.085,-.17,-.12],[.15,0,.25]],[.24,[-.046,-.09,-.055],[.1,0,.1]],[.69,[0,-.005,.018]],[.91,[0,.012,.055]],[1,[0,.012,.055]]]);
    viewmodelPartPath(hand,p,[[0,[-.06,-.12,-.3],[0,0,-.3]],[.26,[-.035,-.072,-.37],[0,0,-.35]],[.7,[0,-.01,-.38],[0,0,-.4]],[1,[-.06,-.12,-.3],[0,0,-.3]]]);
  } else if(PLAYER.reloadPhase === 'end') {
    const k=1-smooth(0,1,p);viewmodelPartPose(hand,[-.06*k,-.12*k,-.3*k]);
  }
}
function animateBeltReload(parts,p) {
  const open=smooth(.07,.19,p)*(1-smooth(.81,.96,p));
  // EVOLYS opens its lateral cover around the longitudinal hinge; the top rail stays fixed.
  viewmodelPartPose(parts.feedCover,[0,0,0],[0,0,1.65*open]);
  parts.ammoBox.visible=p<.35||p>.71;parts.spareAmmoBox.visible=p>=.35&&p<=.71;
  parts.belt.visible=p<.24||p>.62;
  viewmodelPartPath(parts.ammoBox,p,[[0,[0,0,0]],[.23,[0,0,0]],[.35,[.075,-.24,-.03],[0,0,.15]],[.71,[0,0,0]],[1,[0,0,0]]]);
  viewmodelPartPath(parts.spareAmmoBox,p,[[0,[.16,-.29,-.06],[0,0,.25]],[.35,[.16,-.29,-.06],[0,0,.25]],[.56,[.04,-.12,-.015]],[.71,[0,0,0]],[1,[0,0,0]]]);
  viewmodelPartPath(parts.belt,p,[[0,[0,0,0]],[.62,[.08,.04,-.03],[0,0,.4]],[.77,[0,0,0]],[1,[0,0,0]]]);
  const base=parts.handL.userData.bind.position,cover=parts.feedCover.userData.bind.position,box=parts.ammoBox.userData.bind.position;
  const atCover=[cover.x-base.x+.05,cover.y-base.y-.07,cover.z-base.z],atBox=[box.x-base.x+.02,box.y-base.y-.07,box.z-base.z];
  viewmodelPartPath(parts.handL,p,[[0,[0,0,0]],[.12,atCover,[0,.3,-.2]],[.22,atCover,[0,.3,-.2]],[.3,atBox,[0,.15,-.5]],[.4,[atBox[0]+.1,atBox[1]-.24,atBox[2]-.03],[0,.15,-.5]],[.65,atBox,[0,.15,-.4]],[.75,atCover,[0,.3,-.2]],[.88,atCover,[0,.3,-.2]],[1,[0,0,0]]]);
  viewmodelPartPose(parts.bolt,[0,0,-.07*smooth(.9,.94,p)*(1-smooth(.96,1,p))]);
}
function animateMRADBolt(parts,p) {
  const lift=smooth(.08,.2,p)*(1-smooth(.75,.91,p));
  const back=smooth(.2,.42,p)*(1-smooth(.59,.77,p));
  viewmodelPartPose(parts.bolt,[0,0,-.118*back],[0,0,-.88*lift]);
  const hand=parts.handR,base=hand.userData.bind.position,bolt=parts.bolt.userData.bind.position;
  const grip=smooth(.05,.19,p)*(1-smooth(.8,1,p));
  viewmodelPartPose(hand,[(bolt.x-base.x+.045)*grip,(bolt.y-base.y-.016)*grip,(bolt.z-base.z-.035)*grip-.118*back],[0,0,-.65*lift]);
}
function updateModernViewmodelParts() {
  resetViewmodelParts();
  const parts=WEAPON.parts[PLAYER.cur];
  if(!parts||!PLAYER.alive)return;
  if(PLAYER.reloadT>0&&PLAYER.reloadMax>0) {
    const p=clamp(1-PLAYER.reloadT/PLAYER.reloadMax,0,1);
    const w=currentWeapon();
    if(w.reloadMode === 'shell')animateShellReload(parts,p);
    else if(w.reloadMode === 'belt')animateBeltReload(parts,p);
    else animateMagazineReload(parts,p);
  } else if(PLAYER.cur === 'mrad' && PLAYER.fireCd>0) {
    animateMRADBolt(parts,clamp(1-PLAYER.fireCd/WEAPONS.mrad.bolt,0,1));
  }
}
