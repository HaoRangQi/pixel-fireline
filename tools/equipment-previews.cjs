#!/usr/bin/env node
// Generate offline catalogue photography from the game's own meshes and material.
// Uses a private headless Chromium profile; never connects to an existing browser.
// node fireline/tools/equipment-previews.cjs
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const net = require('node:net');
const { spawn } = require('node:child_process');
const { pathToFileURL } = require('node:url');

const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, 'verification/2026-11-26-expansion/thumbnails/assets');
const PORT = +(process.env.FIRELINE_PREVIEW_CDP_PORT || 9539);
const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const read = file => fs.readFileSync(path.join(ROOT, file), 'utf8');
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

function between(source, begin, end) {
  const a = source.indexOf(begin), b = source.indexOf(end, a + begin.length);
  if (a < 0 || b < 0) throw new Error(`Model capture anchor changed: ${begin}`);
  return source.slice(a, b);
}

function replaceOnce(source, old, value) {
  if (source.split(old).length !== 2) throw new Error(`Model capture statement changed: ${old}`);
  return source.replace(old, value);
}

function buildCapturePage() {
  const three = read('vendor/three.module.min.js');
  const split = three.lastIndexOf('export{');
  const exports = three.slice(split + 7, three.lastIndexOf('}')).split(',').map(item => {
    const [local, pub] = item.trim().split(' as '); return `${pub || local}:${local}`;
  }).join(',');
  const threeClassic = `var THREE=(()=>{${three.slice(0, split)};return {${exports}}})();`;
  let legacy = read('src/49-viewmodels.js');
  // The old builders merge hands into their Soup. Suppress their shared hand
  // helper and the two additional palm/sleeve statements in this capture only.
  legacy = replaceOnce(legacy,
    '    S.box(0.1, 0.06, 0.12, 0.02, -0.055, 0.06, VMC.grip, { l: L_LEATHER, rough: 0.8 });', '');
  legacy = replaceOnce(legacy,
    '    S.box(0.115, 0.06, 0.18, 0.02, -0.075, 0.31, VMC.sleeve, { l: L_CLOTH, r: [0.35, 0.2, 0] });', '');
  const soldier = read('src/50-soldier.js');
  const colors = between(soldier, '  const uni = C(', '\n\n  K.pelvis');
  const vest = between(soldier, '    S.box(0.35, 0.34, 0.16,', '    // 背包、卷毯、天线');
  const helmet = between(soldier, '    // 头盔', '    // 侧耳罩');
  const sources = ['00-util.js', '05-data.js', '06-arsenal.js', '07-modern-arsenal.js', '10-gfx.js', '49-modern-models.js']
    .map(file => read('src/' + file)).join('\n');
  const capture = `
const WIDTH=600, HEIGHT=360;
const R={cam:new THREE.PerspectiveCamera(),scene:new THREE.Scene()};
const tex=makeDetailTextures();SH.uTexA.value=tex.albedo;SH.uTexH.value=tex.height;
const material=litMaterial('viewmodel');
const MAT={world:material,viewmodel:material};
const WEAPON={models:{},muzzles:{},parts:{}};
vmHand=()=>{};
buildViewModels();
const armor=new THREE.Group();
function addArmorPart(build, position) {
  const S=new Soup();build(S);const mesh=new THREE.Mesh(S.build(),material);
  mesh.position.fromArray(position);armor.add(mesh);
}
${colors}
addArmorPart(S=>{${vest}},[-.14,-.10,0]);
addArmorPart(S=>{${helmet}},[.27,.08,.03]);
armor.rotation.y=-.45;
WEAPON.models.armor=armor;
const scene=new THREE.Scene();scene.background=new THREE.Color(0xb8c0bd);
scene.add(new THREE.HemisphereLight(0xf4f5f1,0x697b83,2.6));
const key=new THREE.DirectionalLight(0xfff3db,4.2);key.position.set(3,5,2);scene.add(key);
const fill=new THREE.DirectionalLight(0xd9e8ff,1.7);fill.position.set(-3,1,-2);scene.add(fill);
const renderer=new THREE.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
renderer.setPixelRatio(1);renderer.setSize(WIDTH,HEIGHT);renderer.outputColorSpace=THREE.SRGBColorSpace;
renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.25;
document.body.appendChild(renderer.domElement);
const camera=new THREE.OrthographicCamera(-1,1,.6,-.6,.01,30);
const shots={},evidence={};
const point=new THREE.Vector3();
for(const [id,model] of Object.entries(WEAPON.models)) {
  model.removeFromParent();model.visible=true;
  // Modern weapons expose hand groups and optional spare/loading parts.
  for(const [name,part] of Object.entries(WEAPON.parts[id]||{})) {
    if(name==='handL'||name==='handR'||!part.visible)part.removeFromParent();
  }
  scene.add(model);model.updateMatrixWorld(true);
  const center=new THREE.Box3().setFromObject(model).getCenter(new THREE.Vector3());
  const angle=id==='armor'?new THREE.Vector3(1.25,.8,4):id==='knife'?new THREE.Vector3(4,3,1.45):new THREE.Vector3(4,1.1,1.45);
  camera.position.copy(center).add(angle.normalize().multiplyScalar(5));camera.lookAt(center);camera.updateMatrixWorld(true);
  let minX=Infinity,maxX=-Infinity,minY=Infinity,maxY=-Infinity,vertices=0;
  model.traverseVisible(mesh=>{
    if(!mesh.isMesh)return;
    mesh.material=material;
    const pos=mesh.geometry.attributes.position;vertices+=pos.count;
    for(let i=0;i<pos.count;i++){
      point.fromBufferAttribute(pos,i).applyMatrix4(mesh.matrixWorld).applyMatrix4(camera.matrixWorldInverse);
      minX=Math.min(minX,point.x);maxX=Math.max(maxX,point.x);minY=Math.min(minY,point.y);maxY=Math.max(maxY,point.y);
    }
  });
  const frameW=Math.max((maxX-minX)/.84,(maxY-minY)/.66*WIDTH/HEIGHT);
  const frameH=frameW*HEIGHT/WIDTH,cx=(minX+maxX)/2,cy=(minY+maxY)/2;
  camera.left=cx-frameW/2;camera.right=cx+frameW/2;camera.top=cy+frameH/2;camera.bottom=cy-frameH/2;
  camera.updateProjectionMatrix();renderer.render(scene,camera);
  shots[id]=renderer.domElement.toDataURL('image/webp',.9);
  evidence[id]={width:WIDTH,height:HEIGHT,triangles:vertices/3,projectedPixels:[(maxX-minX)/frameW*WIDTH,(maxY-minY)/frameH*HEIGHT],bodyOnly:true};
  scene.remove(model);
}
window.PREVIEW_OUTPUT={shots,evidence};
window.verifyPreviews=async()=>{
  const results={};
  for(const [id,src] of Object.entries(shots)){
    const img=new Image();img.src=src;await img.decode();
    const c=document.createElement('canvas');c.width=WIDTH;c.height=HEIGHT;
    const ctx=c.getContext('2d');ctx.drawImage(img,0,0);const rgba=ctx.getImageData(0,0,WIDTH,HEIGHT).data;
    const bg=[rgba[0],rgba[1],rgba[2]];let x0=WIDTH,y0=HEIGHT,x1=-1,y1=-1,count=0;
    for(let y=0;y<HEIGHT;y++)for(let x=0;x<WIDTH;x++){
      const i=(y*WIDTH+x)*4;
      if(Math.max(Math.abs(rgba[i]-bg[0]),Math.abs(rgba[i+1]-bg[1]),Math.abs(rgba[i+2]-bg[2]))>24){
        x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);count++;
      }
    }
    if(img.naturalWidth!==WIDTH||img.naturalHeight!==HEIGHT||count<1200||x0<20||x1>WIDTH-20||y0<55||y1>HEIGHT-55)throw Error('Incomplete or empty preview: '+id);
    results[id]={decoded:true,width:img.naturalWidth,height:img.naturalHeight,contentPixels:count,visibleBounds:[x0,y0,x1,y1]};
  }
  return results;
};
window.showContactSheet=()=>{
  document.body.replaceChildren();document.body.style.cssText='margin:0;display:grid;grid-template-columns:repeat(4,300px);background:#10151a;gap:0;';
  for(const [id,src] of Object.entries(shots)){
    const figure=document.createElement('figure');figure.style.cssText='margin:0;padding:10px 10px 14px;color:#e7dfcd;font:15px system-ui;';
    const image=new Image();image.src=src;image.style.cssText='display:block;width:280px;height:168px;';
    const caption=document.createElement('figcaption');caption.style.cssText='padding-top:7px;';caption.textContent=(WEAPONS[id]?.name||'防弹衣 + 头盔')+' · '+id;
    figure.append(image,caption);document.body.append(figure);
  }
};
`;
  return '<!doctype html><meta charset="utf-8"><title>FIRELINE equipment capture</title><style>body{margin:0}</style><body><script>' +
    threeClassic + '\n' + sources + '\n' + legacy + '\n' + capture + '</script>';
}

async function ensureFreePort() {
  await new Promise((resolve, reject) => {
    const probe = net.createServer();
    probe.once('error', () => reject(new Error(`Port ${PORT} is in use; choose FIRELINE_PREVIEW_CDP_PORT`)));
    probe.listen(PORT, '127.0.0.1', () => probe.close(resolve));
  });
}

async function main() {
  await ensureFreePort();
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'fireline-equipment-'));
  const page = path.join(temp, 'capture.html');
  fs.writeFileSync(page, buildCapturePage());
  const browser = spawn(CHROME, ['--headless=new', '--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist',
    '--force-device-scale-factor=1', '--window-size=1200,1120', '--remote-debugging-port=' + PORT,
    '--user-data-dir=' + path.join(temp, 'profile'), '--mute-audio', 'about:blank'], { stdio: 'ignore' });
  let socket;
  try {
    let tab;
    for (let n=0;n<80&&!tab;n++) {
      await sleep(150);
      try { tab=(await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json()).find(t=>t.type==='page'); } catch {}
    }
    if (!tab) throw new Error('Private capture browser did not start');
    socket = new WebSocket(tab.webSocketDebuggerUrl);
    await new Promise((resolve,reject)=>{socket.addEventListener('open',resolve);socket.addEventListener('error',reject);});
    let counter=0;const pending=new Map(),errors=[];
    socket.addEventListener('message',event=>{
      const message=JSON.parse(event.data);
      if(message.id&&pending.has(message.id)){pending.get(message.id)(message);pending.delete(message.id);}
      if(message.method==='Runtime.exceptionThrown')errors.push(message.params.exceptionDetails);
    });
    const send=(method,params={})=>new Promise(resolve=>{const id=++counter;pending.set(id,resolve);socket.send(JSON.stringify({id,method,params}));});
    const evaluate=async expression=>{
      const message=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});
      if(message.error||message.result.exceptionDetails)throw Error(JSON.stringify(message.error||message.result.exceptionDetails));
      return message.result.result.value;
    };
    await send('Runtime.enable');await send('Page.enable');
    await send('Emulation.setDeviceMetricsOverride',{width:1200,height:1120,deviceScaleFactor:1,mobile:false});
    await send('Page.navigate',{url:pathToFileURL(page).href});
    let output;
    for(let n=0;n<100&&!output;n++){
      await sleep(150);if(errors.length)throw Error(JSON.stringify(errors));
      output=await evaluate('window.PREVIEW_OUTPUT');
    }
    if(!output)throw Error('Model render did not finish');
    const decoded=await evaluate('window.verifyPreviews()');
    fs.mkdirSync(OUT,{recursive:true});
    let totalBytes=0;
    for(const [id,uri] of Object.entries(output.shots)){
      const bytes=Buffer.from(uri.split(',')[1],'base64');totalBytes+=bytes.length;
      fs.writeFileSync(path.join(OUT,id+'.webp'),bytes);
      Object.assign(output.evidence[id],decoded[id],{bytes:bytes.length});
    }
    const source='// Generated by node fireline/tools/equipment-previews.cjs from actual game models.\n' +
      '// Static 600×360 WebP; no hands, sleeves or live rendering in the catalogue.\n' +
      'const UI_EQUIPMENT_SHOTS = '+JSON.stringify(output.shots,null,2)+';\n';
    fs.writeFileSync(path.join(ROOT,'src/48-equipment-previews.js'),source);
    const report={command:'node fireline/tools/equipment-previews.cjs',count:Object.keys(output.shots).length,
      imageBytes:totalBytes,embeddedBytes:Buffer.byteLength(source),resolution:[600,360],
      sources:['src/49-viewmodels.js','src/49-modern-models.js','src/50-soldier.js','src/10-gfx.js'],
      material:'litMaterial(viewmodel), original vertex colors and detail texture array',
      capture:'Orthographic side/front 3/4 studio view; visible mesh bounds fit within 84% width and 66% height',
      armor:'Original torso vest, pouches and shoulder pads plus original helmet; body, face, backpack and cloth excluded',
      items:output.evidence};
    fs.writeFileSync(path.join(OUT,'manifest.json'),JSON.stringify(report,null,2)+'\n');
    await evaluate('window.showContactSheet();true');
    await sleep(150);
    const screenshot=await send('Page.captureScreenshot',{format:'png',captureBeyondViewport:true});
    fs.writeFileSync(path.join(OUT,'contact-sheet.png'),Buffer.from(screenshot.result.data,'base64'));
    console.log(JSON.stringify({count:report.count,imageBytes:totalBytes,embeddedBytes:report.embeddedBytes,out:OUT}));
  } finally {
    socket?.close();browser.kill();
    await new Promise(resolve=>browser.exitCode!==null?resolve():browser.once('exit',resolve));
    fs.rmSync(temp,{recursive:true,force:true});
  }
}
main().catch(error=>{console.error(error);process.exitCode=1;});
