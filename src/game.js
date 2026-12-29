import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import "./style.css";

const $ = (id) => document.getElementById(id);
const money = (value) => "R " + Math.round(value).toLocaleString("en-ZA");
const jobs = [
  { id:1, title:"Quarry aggregate", from:"Kya Sands Depot", to:"Randfontein Quarry", km:24, pay:6850, cargo:"Crushed stone", weight:"32 t", type:"offroad", surface:"gravel", icon:"▧", note:"Rutted quarry access road" },
  { id:2, title:"Farm feed delivery", from:"Randfontein", to:"Magalies farm route", km:19, pay:5240, cargo:"Bagged animal feed", weight:"18 t", type:"offroad", surface:"mud", icon:"▤", note:"Narrow muddy farm tracks" },
  { id:3, title:"Industrial machinery", from:"Wadeville Works", to:"Vereeniging Industrial", km:47, pay:12800, cargo:"Heavy machinery", weight:"28 t", type:"heavy", surface:"asphalt", icon:"⚙", note:"Wide highway and industrial yard" },
  { id:4, title:"Timber haul", from:"Hartbeespoort", to:"Brits Timber Yard", km:31, pay:9650, cargo:"Fresh-cut timber", weight:"26 t", type:"offroad", surface:"gravel", icon:"▥", note:"Forest service road and steep bends" },
  { id:5, title:"Cold-chain freight", from:"Boksburg Logistics", to:"Pretoria North", km:58, pay:15400, cargo:"Refrigerated food", weight:"21 t", type:"road", surface:"asphalt", icon:"❄", note:"Long highway run" },
  { id:6, title:"Fuel depot transfer", from:"Alberton Depot", to:"Springs Industrial", km:39, pay:11200, cargo:"Industrial supplies", weight:"24 t", type:"heavy", surface:"asphalt", icon:"▰", note:"Heavy vehicle route" },
  { id:7, title:"Mountain supply run", from:"Hekpoort", to:"Hillside Store", km:26, pay:8900, cargo:"Building materials", weight:"20 t", type:"offroad", surface:"mud", icon:"▲", note:"Steep, narrow hillside road" },
  { id:8, title:"Container connection", from:"City Deep Terminal", to:"Rosslyn Freight Park", km:64, pay:17600, cargo:"40 ft container", weight:"29 t", type:"road", surface:"asphalt", icon:"▣", note:"Ring road and toll route" }
];

const state = {
  screen:"home", quality:"low", activeJob:null, speed:0, distance:0, fuel:92,
  engine:100, load:100, balance:24500, deliveries:0, rating:4.8,
  gear:1, diff:false, handbrake:false, paused:false, camera:0, lateralOffset:0, renderedSurface:'asphalt',
  weather:"clear", surfaceOverride:"mixed", steer:0, throttle:0, brake:0,
  progress:0, lastTime:0, rainTime:0, noticeTimer:0, trafficCount:4,
  currentSurface:"asphalt", notification:"", engineStarted:false, audio:null,
  truck:null, trailerWheels:[], traffic:[], policeSeen:false, active:true
};
const input = { up:false, down:false, left:false, right:false };
let scene, camera, renderer, clock, loader, truckRoot, ground, rainPoints, rainPositions;
let roadObjects=[], sceneryObjects=[], mapCtx=null, miniCtx=null, raf=0;
let worldReady=false, manifest={models:{}}, canvasOk=false, wiperElement=null;
const vehicleMaterials = {};
const weatherLabel = {clear:"CLEAR",rain:"RAIN",fog:"FOG",snow:"SNOW"};
const roadColors = {asphalt:0x454b4b,gravel:0x8a7b60,mud:0x594735,snow:0xb9c3c5};

function toast(message) {
  const el=$("toast"); el.textContent=message; el.classList.add("show");
  clearTimeout(toast.timer); toast.timer=setTimeout(()=>el.classList.remove("show"),2500);
}
function notify(message) {
  const el=$("drive-notice"); if (!el) return;
  el.textContent=message; el.classList.remove("show"); void el.offsetWidth; el.classList.add("show");
}
function updateMoney() {
  $("balance-side").textContent=money(state.balance);
  $("balance-home").textContent=money(state.balance);
  $("deliveries").textContent=String(state.deliveries).padStart(2,"0");
  $("rating").innerHTML=state.rating.toFixed(1)+" <sup>/ 5.0</sup>";
}
function setScreen(name) {
  state.screen=name;
  const worldCanvas=$("world");
  if(name==="drive") $("world-frame").appendChild(worldCanvas);
  else if(name==="home") $("hero-scene").appendChild(worldCanvas);
  else if(name==="garage") $("garage-scene").appendChild(worldCanvas);
  document.querySelectorAll(".screen").forEach(el=>el.classList.toggle("active",el.id==="screen-"+name));
  document.querySelectorAll(".nav-item").forEach(el=>el.classList.toggle("active",el.dataset.screen===name));
  const labels={home:"Overview",jobs:"Freight market",garage:"Garage",map:"Route map",drive:"Drive",settings:"Settings"};
  $("crumb-current").textContent=labels[name]||name;
  if (name==="drive"||name==="home"||name==="garage") requestAnimationFrame(resizeRenderer);
  if (name==="map") drawRegionalMap();
}
function createRenderer() {
  const canvas=$("world");
  try {
    renderer=new THREE.WebGLRenderer({canvas,antialias:false,alpha:false,powerPreference:"low-power",stencil:false,depth:true});
    renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,state.quality==="low"?.75:1.15));
    renderer.setSize(canvas.clientWidth||800,canvas.clientHeight||460,false);
    renderer.shadowMap.enabled=state.quality==="high";
    renderer.shadowMap.type=THREE.PCFSoftShadowMap;
    renderer.outputColorSpace=THREE.SRGBColorSpace;
    renderer.toneMapping=THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure=1.05;
    canvasOk=true;
  } catch (e) {
    canvasOk=false;
    toast("3D graphics are unavailable on this device. Try updating the graphics driver.");
    return;
  }
  scene=new THREE.Scene();
  scene.background=new THREE.Color(0x93a9ae);
  scene.fog=new THREE.Fog(0x9aa9a5,180,720);
  camera=new THREE.PerspectiveCamera(62,1,0.1,1400);
  camera.position.set(0,5,19);
  clock=new THREE.Clock();
  loader=new GLTFLoader();
  const hemi=new THREE.HemisphereLight(0xd8e8ef,0x404437,1.8); scene.add(hemi);
  const sun=new THREE.DirectionalLight(0xffe5b8,2.3); sun.position.set(-60,90,20);
  sun.castShadow=state.quality==="high"; sun.shadow.mapSize.set(1024,1024); scene.add(sun);
  const fill=new THREE.DirectionalLight(0x8ab8d0,.5); fill.position.set(25,25,-60); scene.add(fill);
  ground=new THREE.Mesh(new THREE.PlaneGeometry(2200,4200),new THREE.MeshStandardMaterial({color:0x68785c,roughness:1}));
  ground.rotation.x=-Math.PI/2; ground.position.set(0,-.12,-1750); ground.receiveShadow=true; scene.add(ground);
  buildRoad();
  buildScenery();
  buildTruck();
  buildTraffic();
  buildRain();
  loadBundledModels();
  resizeRenderer();
  worldReady=true;
}

function material(color,roughness=0.85) { return new THREE.MeshStandardMaterial({color,roughness}); }
function box(parent,w,h,d,color,x,y,z,rough=0.8) {
  const mesh=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),material(color,rough));
  mesh.position.set(x,y,z); mesh.castShadow=true; mesh.receiveShadow=true; parent.add(mesh); return mesh;
}
function wheel(parent,x,y,z,r=.48) {
  const mesh=new THREE.Mesh(new THREE.CylinderGeometry(r,r,.25,10),material(0x141719,1));
  mesh.rotation.z=Math.PI/2; mesh.position.set(x,y,z); mesh.castShadow=true;
  const hub=new THREE.Mesh(new THREE.CylinderGeometry(r*.34,r*.34,.27,10),material(0x9aa3a4,.35));
  hub.rotation.z=Math.PI/2; hub.position.copy(mesh.position); parent.add(mesh,hub);
  return mesh;
}
function buildFallbackTruck() {
  const group=new THREE.Group();
  box(group,2.42,2.62,3.2,0x173e47,0,2.15,-4.05,.4);
  box(group,2.32,.7,.12,0x15272d,0,2.45,-5.68,.4);
  box(group,1.86,1.0,.08,0x8aa0a3,0,2.84,-5.72,.18);
  box(group,2.5,.2,3.45,0xa5aeb0,0,.84,-3.95,.4);
  box(group,2.47,.45,9.2,0xe6e8e1,0,1.72,3.0,.85);
  box(group,2.55,.12,9.3,0x8e9997,0,.93,3.0);
  box(group,2.5,.16,.13,0xe0e3da,0,1.98,7.63);
  for (const z of [-5.05,-2.75,4.8,6.55]) for (const x of [-1.34,1.34]) state.trailerWheels.push(wheel(group,x,.56,z,.48));
  box(group,.14,.8,.14,0x879296,-1.25,3.12,-5.2);
  box(group,.14,.8,.14,0x879296,1.25,3.12,-5.2);
  for (const x of [-.85,.85]) box(group,.36,.18,.15,0xf2dda2,x,1.55,-5.78);
  return group;
}
function buildTruck() {
  truckRoot=buildFallbackTruck();
  scene.add(truckRoot);
  truckRoot.position.set(roadCenter(0),0,0);
  state.truck=truckRoot;
}
function loadBundledModels() {
  fetch("./assets/manifest.json").then(r=>r.ok?r.json():null).then(data=>{
    if (!data) return;
    manifest=data;
    if (manifest.models.semi) {
      loader.load(manifest.models.semi,(gltf)=>{
        const model=gltf.scene;
        model.scale.setScalar(.68);
        model.rotation.y=Math.PI;
        model.position.set(0,0,0);
        model.traverse(obj=>{if(obj.isMesh){obj.castShadow=true;obj.receiveShadow=true;obj.frustumCulled=true;}});
        scene.remove(truckRoot); truckRoot=new THREE.Group(); truckRoot.add(model); scene.add(truckRoot); state.truck=truckRoot;
        state.trailerWheels=[];
        toast("Truck model loaded from bundled assets.");
      },undefined,()=>{});
    }
    if (manifest.models.police) {
      loader.load(manifest.models.police,(gltf)=>{
        const police=normalizeImportedVehicle(gltf.scene,2.7);
        police.userData.isPolice=true;
        if (state.traffic[0]) { scene.remove(state.traffic[0].group); state.traffic[0].group=police; scene.add(police); }
      },undefined,()=>{});
    }
    const carPath=manifest.models.npcCar || manifest.models.utilityCar;
    if (carPath) loader.load(carPath,(gltf)=>{
      state.traffic.forEach((vehicle,index)=>{
        if (index===0 && vehicle.group.userData.isPolice) return;
        const clone=normalizeImportedVehicle(gltf.scene,2.8);
        clone.position.copy(vehicle.group.position);
        clone.userData.isImported=true;
        scene.remove(vehicle.group); vehicle.group=clone; scene.add(clone);
      });
    },undefined,()=>{});
  }).catch(()=>{});
}
function normalizeImportedVehicle(source,length) {
  const group=new THREE.Group(), clone=source.clone(true);
  const box3=new THREE.Box3().setFromObject(clone), size=box3.getSize(new THREE.Vector3());
  const max=Math.max(size.x,size.y,size.z)||1;
  clone.scale.setScalar(length/max);
  const centered=new THREE.Box3().setFromObject(clone);
  clone.position.y-=centered.min.y;
  group.add(clone); return group;
}

function roadCenter(z) { return Math.sin((z+180)/155)*8 + Math.sin(z/410)*11; }
function buildRoad() {
  const segment=18;
  for (let i=0;i<92;i++) {
    const z=80-i*segment, next=roadCenter(z-segment*.5), angle=Math.atan2(roadCenter(z-segment)-roadCenter(z),segment);
    const road=new THREE.Mesh(new THREE.BoxGeometry(11.4,.18,segment+.4),material(0x454b4a,.94));
    road.position.set(next,.01,z-segment/2); road.rotation.y=angle; road.receiveShadow=true; scene.add(road); roadObjects.push(road);
    for (const side of [-1,1]) {
      const line=new THREE.Mesh(new THREE.BoxGeometry(.12,.025,segment*.62),material(0xd8d2b5,.7));
      line.position.set(next+side*5.25,.12,z-segment/2); line.rotation.y=angle; scene.add(line);
      if(i%2===0){
        const dash=new THREE.Mesh(new THREE.BoxGeometry(.13,.027,segment*.55),material(0xe4d9aa,.65));
        dash.position.set(next,.125,z-segment/2); dash.rotation.y=angle; scene.add(dash);
      }
    }
    if (i%2===0) {
      const shoulder=box(scene,1.0,.22,segment,0x9a8c72,next+7,.04,z-segment/2);
      shoulder.rotation.y=angle;
    }
  }
  for (let i=0;i<8;i++) {
    const z=-30-i*125, x=roadCenter(z);
    for(const side of [-1,1]){
      const rail=box(scene,.16,.7,42,0x7c8985,x+side*8,1.0,z);
      rail.rotation.y=Math.atan2(roadCenter(z-20)-roadCenter(z+20),40);
      for(let post=0;post<6;post++) box(scene,.16,1.1,.16,0x7c8985,x+side*8,.48,z-20+post*8);
    }
  }
}
function buildTree(x,z,scale=1) {
  const group=new THREE.Group();
  const trunk=new THREE.Mesh(new THREE.CylinderGeometry(.18*scale,.25*scale,2.3*scale,6),material(0x5a4834));
  trunk.position.y=1.15*scale; group.add(trunk);
  const leaves=new THREE.Mesh(new THREE.ConeGeometry(1.45*scale,4.7*scale,7),material(0x405b45));
  leaves.position.y=4*scale; group.add(leaves);
  group.position.set(x,0,z); scene.add(group); sceneryObjects.push(group);
}
function buildBuilding(x,z,w=14,h=7,d=12,color=0x8b8270) {
  const g=new THREE.Group();
  box(g,w,h,d,color,0,h/2,0,1);
  box(g,w*.45,h*.22,.18,0x34434a,0,h*.64,-d/2-.1);
  for(let i=0;i<4;i++) box(g,w*.16,.12,.18,0xc0b8a2,-w*.34+i*w*.22,h*.82,-d/2-.12);
  g.position.set(x,0,z); scene.add(g); sceneryObjects.push(g);
}
function buildScenery() {
  for(let i=0;i<58;i++){
    const z=45-i*30-rand(i*4)*35;
    const side=i%2?1:-1;
    const x=roadCenter(z)+side*(18+rand(i*9)*38);
    buildTree(x,z,.75+rand(i*5)*.65);
  }
  for(let i=0;i<8;i++){
    const z=-45-i*180;
    const side=i%2?1:-1;
    buildBuilding(roadCenter(z)+side*(34+rand(i*11)*14),z,12+rand(i)*13,5+rand(i+1)*9,10+rand(i+2)*8,i%3?0x8d887a:0x69787a);
  }
  // Small culverts and water cuts add a visual landmark to the roadside.
  for(let i=0;i<2;i++){
    const z=-260-i*390, x=roadCenter(z)+((i%2)?-26:26);
    const water=new THREE.Mesh(new THREE.BoxGeometry(16,.08,30),new THREE.MeshStandardMaterial({color:0x326c7b,roughness:.22,metalness:.15}));
    water.position.set(x,-.01,z); scene.add(water); sceneryObjects.push(water);
  }
}
function rand(seed){const x=Math.sin(seed*127.1+311.7)*43758.5453;return x-Math.floor(x);}
function makeCar(color,police=false) {
  const group=new THREE.Group();
  box(group,1.75,.66,3.1,police?0xe6e6dc:color,0,.78,0,.45);
  box(group,1.5,.63,1.55,police?0xf1f2e9:0x31434b,0,1.39,-.08,.3);
  box(group,1.55,.12,.16,police?0x182228:color,0,1.8,-.92,.35);
  for(const z of [-1,1]) for(const x of [-.95,.95]) wheel(group,x,.43,z, .32);
  if(police){
    box(group,1.05,.12,.22,0x1c2a33,0,1.79,-.08);
    const red=new THREE.Mesh(new THREE.BoxGeometry(.28,.11,.18),new THREE.MeshBasicMaterial({color:0xf13b38}));
    const blue=new THREE.Mesh(new THREE.BoxGeometry(.28,.11,.18),new THREE.MeshBasicMaterial({color:0x378cff}));
    red.position.set(-.25,1.9,-.08); blue.position.set(.25,1.9,-.08); group.add(red,blue);
    group.userData.isPolice=true; group.userData.siren=[red,blue];
  }
  return group;
}
function buildTraffic() {
  const colors=[0x7c8d91,0x9d6a4d,0x738e78,0xc6c5bd,0x5b7187,0x9b916d,0x283b49];
  for(let i=0;i<9;i++){
    const police=i===0;
    const group=makeCar(colors[i%colors.length],police);
    group.scale.setScalar(police?1.05:.92);
    const z=-80-i*120;
    group.position.set(roadCenter(z)+(i%2?2.0:-2.0),0,z);
    scene.add(group);
    state.traffic.push({group,z,speed:police?16:18+rand(i+22)*18,lane:i%2?2.1:-2.1,police});
  }
}
function buildRain() {
  if(rainPoints){scene.remove(rainPoints);rainPoints.geometry.dispose();rainPoints.material.dispose();}
  const count=state.quality==="low"?340:850;
  rainPositions=new Float32Array(count*3);
  for(let i=0;i<count;i++){
    rainPositions[i*3]=(Math.random()-.5)*90;
    rainPositions[i*3+1]=Math.random()*32+1;
    rainPositions[i*3+2]=(Math.random()-.5)*100;
  }
  const geo=new THREE.BufferGeometry(); geo.setAttribute("position",new THREE.BufferAttribute(rainPositions,3));
  const mat=new THREE.PointsMaterial({color:0xc6d8e0,size:.12,transparent:true,opacity:.62});
  rainPoints=new THREE.Points(geo,mat); rainPoints.visible=false; scene.add(rainPoints);
}
function resizeRenderer() {
  if(!renderer||!camera)return;
  const canvas=$("world"), rect=canvas.getBoundingClientRect();
  if(!rect.width||!rect.height)return;
  const scale=Number($("render-scale")?.value||70)/100;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,(state.quality==="low"?.7:1.1)*scale/.7));
  renderer.setSize(rect.width,rect.height,false);
  camera.aspect=rect.width/rect.height; camera.updateProjectionMatrix();
}

function setWeather(weather) {
  state.weather=weather;
  const clear=new THREE.Color(0x93a9ae), cloudy=new THREE.Color(0x657986), fog=new THREE.Color(0x9ba8a5), snowy=new THREE.Color(0xaebdc5);
  if(scene){
    scene.background.copy(weather==="clear"?clear:weather==="rain"?cloudy:weather==="fog"?fog:snowy);
    scene.fog.color.copy(scene.background);
    scene.fog.near=weather==="fog"?35:weather==="rain"?70:180;
    scene.fog.far=weather==="fog"?240:weather==="rain"?410:720;
  }
  if(rainPoints)rainPoints.visible=weather==="rain"||weather==="snow";
  if(rainPoints)rainPoints.material.color.set(weather==="snow"?0xffffff:0xc6d8e0);
  $("weather-mini").textContent=(weather==="clear"?"☀ ":weather==="rain"?"☂ ":weather==="fog"?"≋ ":"❄ ")+weatherLabel[weather];
  $("weather-chip").textContent=(weather==="clear"?"☀ ":"")+weatherLabel[weather];
  if(wiperElement)wiperElement.classList.toggle("wipers-on",weather==="rain");
}
function setQuality(mode) {
  state.quality=mode;
  document.querySelectorAll("[data-quality]").forEach(btn=>btn.classList.toggle("active",btn.dataset.quality===mode));
  if(renderer){
    renderer.shadowMap.enabled=mode==="high";
    renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,mode==="low"?.7:1.15));
    buildRain();
    resizeRenderer();
  }
  toast(mode==="low"?"Performance mode enabled.":"High graphics enabled.");
}

function drawJobs(filter="all") {
  const filtered=jobs.filter(job=>filter==="all"||job.type===filter);
  $("jobs-grid").innerHTML=filtered.map(job=>jobCard(job)).join("");
  $("recommended-jobs").innerHTML=jobs.slice(0,3).map(job=>contractCard(job)).join("");
  document.querySelectorAll("[data-job]").forEach(btn=>btn.addEventListener("click",()=>startJob(Number(btn.dataset.job))));
  $("job-count").textContent=String(jobs.length).padStart(2,"0");
}
function contractCard(job) {
  return '<article class="contract-card"><div class="contract-top"><div class="cargo-icon">'+job.icon+'</div><span class="tag '+(job.type==="offroad"?"offroad":"")+'">'+job.type.toUpperCase()+'</span></div><h4>'+job.title+'</h4><p class="muted">'+job.from+' → '+job.to+'</p><div class="contract-meta"><span>'+job.km+' KM</span><strong>'+money(job.pay)+'</strong></div></article>';
}
function jobCard(job) {
  return '<article class="job-card"><div class="job-top"><span class="tag '+(job.type==="offroad"?"offroad":"")+'">'+job.type.toUpperCase()+'</span><span class="cargo-icon">'+job.icon+'</span></div><h3>'+job.title+'</h3><div class="route">'+job.from+' &nbsp;→&nbsp; '+job.to+'</div><p class="muted">'+job.note+'</p><div class="job-data"><div><small>DISTANCE</small><strong>'+job.km+' KM</strong></div><div><small>CARGO</small><strong>'+job.weight+'</strong></div><div><small>PAYOUT</small><strong>'+money(job.pay)+'</strong></div></div><button data-job="'+job.id+'">ACCEPT CONTRACT →</button></article>';
}
function startJob(id) {
  const job=jobs.find(item=>item.id===id); if(!job)return;
  state.activeJob=job; state.distance=0;state.progress=0;state.load=100;state.policeSeen=false;state.speed=0;state.paused=false;
  $("drive-title").textContent=job.title;
  $("drive-route").textContent=job.from+" → "+job.to+" · "+job.km+" km";
  $("payout").textContent=money(job.pay); $("remaining").textContent=job.km+" km";
  $("drive-notice").textContent="CONTRACT ACCEPTED";
  state.surfaceOverride=job.surface==="asphalt"?"asphalt":"mixed";
  setScreen("drive"); ensureAudio(); audioStart(); notify("CONTRACT ACCEPTED");
  toast("Load collected. Your route is ready.");
}
function endDrive() {
  if(state.activeJob){
    if(state.progress>=1){
      const reward=Math.round(state.activeJob.pay*(state.load/100));
      state.balance+=reward;state.deliveries++;state.rating=Math.min(5,state.rating+.02);
      toast("Delivered safely. You earned "+money(reward)+".");
      notify("DELIVERY COMPLETED · "+money(reward));
    }else toast("Contract ended early. No delivery bonus awarded.");
  }
  state.activeJob=null; state.speed=0; state.throttle=0;state.brake=0; audioStop();
  updateMoney();setScreen("garage");
}
function finishJob() {
  if(!state.activeJob)return;
  state.progress=1;state.distance=state.activeJob.km;
  notify("DELIVERY COMPLETED");
  const reward=Math.round(state.activeJob.pay*(state.load/100));
  state.balance+=reward;state.deliveries++;state.rating=Math.min(5,state.rating+.03);
  updateMoney(); toast("Delivery complete — "+money(reward)+" added to your account.");
  state.activeJob=null;state.speed=0;state.throttle=0; audioStop();
  setTimeout(()=>setScreen("garage"),1900);
}

function createAudio() {
  if(state.audio)return;
  const Ctx=window.AudioContext||window.webkitAudioContext;
  if(!Ctx)return;
  const ctx=new Ctx();
  const master=ctx.createGain();master.gain.value=.28;master.connect(ctx.destination);
  const engine=ctx.createOscillator(), engineFilter=ctx.createBiquadFilter(), engineGain=ctx.createGain();
  engine.type="sawtooth";engine.frequency.value=48;engineFilter.type="lowpass";engineFilter.frequency.value=180;
  engineGain.gain.value=0;engine.connect(engineFilter);engineFilter.connect(engineGain);engineGain.connect(master);engine.start();
  const engine2=ctx.createOscillator(), engine2Gain=ctx.createGain();
  engine2.type="triangle";engine2.frequency.value=94;engine2Gain.gain.value=0;engine2.connect(engine2Gain);engine2Gain.connect(master);engine2.start();
  const buffer=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate),data=buffer.getChannelData(0);
  for(let i=0;i<data.length;i++)data[i]=(Math.random()*2-1)*.24;
  const noise=ctx.createBufferSource();noise.buffer=buffer;noise.loop=true;
  const rainFilter=ctx.createBiquadFilter();rainFilter.type="lowpass";rainFilter.frequency.value=650;
  const rainGain=ctx.createGain();rainGain.gain.value=0;noise.connect(rainFilter);rainFilter.connect(rainGain);rainGain.connect(master);noise.start();
  state.audio={ctx,master,engine,engine2,engineGain,engine2Gain,rainGain};
}
function ensureAudio(){createAudio();if(state.audio&&state.audio.ctx.state==="suspended")state.audio.ctx.resume();}
function audioStart(){ensureAudio();state.engineStarted=true;if(state.audio){state.audio.engineGain.gain.setTargetAtTime(.06,state.audio.ctx.currentTime,.25);state.audio.engine2Gain.gain.setTargetAtTime(.024,state.audio.ctx.currentTime,.25);}}
function audioStop(){state.engineStarted=false;if(state.audio){state.audio.engineGain.gain.setTargetAtTime(0,state.audio.ctx.currentTime,.2);state.audio.engine2Gain.gain.setTargetAtTime(0,state.audio.ctx.currentTime,.2);}}
function audioUpdate(){
  if(!state.audio)return;const a=state.audio,now=a.ctx.currentTime;
  a.engine.frequency.setTargetAtTime(42+state.speed*.52+state.throttle*22,now,.08);
  a.engine2.frequency.setTargetAtTime(85+state.speed*.95,now,.08);
  a.engineGain.gain.setTargetAtTime(state.engineStarted?(.045+state.throttle*.055):0,now,.1);
  a.engine2Gain.gain.setTargetAtTime(state.engineStarted?(.016+state.throttle*.018):0,now,.12);
  a.rainGain.gain.setTargetAtTime(state.weather==="rain"?.045:state.weather==="snow"?.01:0,now,.4);
}
function horn(){
  ensureAudio();if(!state.audio)return;
  const ctx=state.audio.ctx;
  [380,510].forEach((f,i)=>{const o=ctx.createOscillator(),g=ctx.createGain();o.type="sawtooth";o.frequency.value=f;g.gain.setValueAtTime(.0001,ctx.currentTime);g.gain.exponentialRampToValueAtTime(.09,ctx.currentTime+.04);g.gain.exponentialRampToValueAtTime(.0001,ctx.currentTime+.75);o.connect(g);g.connect(state.audio.master);o.start();o.stop(ctx.currentTime+.8);});
  vibrate(80);
}
function vibrate(duration=60){
  if(!$("vibration")?.checked)return;
  if(navigator.vibrate)navigator.vibrate(duration);
  const pad=getPad();const actuator=pad?.vibrationActuator;
  if(actuator?.playEffect)actuator.playEffect("dual-rumble",{duration,strongMagnitude:.45,weakMagnitude:.3}).catch(()=>{});
}
function getPad(){return navigator.getGamepads?Array.from(navigator.getGamepads()).find(Boolean):null;}
function readGamepad(){
  const pad=getPad();if(!pad)return;
  const axis=pad.axes[0]||0;
  state.steer=Math.abs(axis)>.12?axis:0;
  state.throttle=pad.buttons[7]?.value||0;
  state.brake=pad.buttons[6]?.value||0;
  if(pad.buttons[0]?.pressed&&!state._padHorn){horn();state._padHorn=true;} if(!pad.buttons[0]?.pressed)state._padHorn=false;
  if(pad.buttons[1]?.pressed&&!state._padGear){state.gear=Math.min(13,state.gear+1);state._padGear=true;}if(!pad.buttons[1]?.pressed)state._padGear=false;
}

function setDriveUi() {
  $("speed").textContent=String(Math.round(state.speed)).padStart(3,"0");
  $("gear").textContent=state.gear===0?"R":state.gear===1?"1":String(state.gear);
  $("fuel").textContent=Math.round(state.fuel)+"%";
  $("engine-health").textContent=Math.round(state.engine)+"%";
  $("load-health").textContent=Math.round(state.load)+"%";
  $("distance").textContent="DIST "+state.distance.toFixed(1)+" KM";
  $("surface-label").textContent=state.currentSurface.toUpperCase();
  $("road-alert").textContent="ROAD: "+state.currentSurface.toUpperCase()+(state.diff?" · DIFF LOCK":"");
  if(state.activeJob){
    $("remaining").textContent=Math.max(0,state.activeJob.km-state.distance).toFixed(1)+" km";
    $("drive-title").textContent=state.activeJob.title;
  }
}
function surfaceAtDistance(){
  if(state.surfaceOverride!=="mixed")return state.surfaceOverride;
  if(!state.activeJob)return "asphalt";
  const p=state.progress;
  if(state.activeJob.surface==="mud")return p<.22?"asphalt":p<.78?"mud":"gravel";
  if(state.activeJob.surface==="gravel")return p<.27?"asphalt":p<.9?"gravel":"asphalt";
  return state.activeJob.surface;
}
function updatePhysics(dt){
  if(state.paused||state.screen!=="drive"||!state.activeJob){state.throttle=0;return;}
  readGamepad();
  const surface=surfaceAtDistance(),wet=state.weather==="rain"?0.72:state.weather==="snow"?.52:1;
  const offroad=surface==="mud"||surface==="gravel"||surface==="snow";
  const diffFactor=state.diff?1.3:1;
  const surfaceLimit=surface==="mud"?(state.diff?34:18):surface==="gravel"?54:surface==="snow"?26:110;
  const gearLimits=[18,29,40,51,62,73,84,93,101,108,114,119,124];
  if($("automatic").checked)state.gear=Math.min(13,Math.max(1,Math.floor(state.speed/9)+1));
  const gearLimit=gearLimits[Math.max(0,Math.min(12,state.gear-1))];
  const traction=surface==="mud"?(state.diff?1.0:.48):surface==="gravel"?.78:surface==="snow"?.46:1;
  const gearPower=state.gear<=2?1.3:Math.max(.55,1.22-(state.gear-2)*.055);
  const acceleration=state.throttle*10.2*wet*diffFactor*traction*gearPower;
  const braking=state.brake*23;
  state.speed=THREE.MathUtils.clamp(state.speed+(acceleration-braking-(state.speed>0?1.8:0))*dt,0,Math.min(surfaceLimit,gearLimit));
  if(state.handbrake)state.speed=Math.max(0,state.speed-30*dt);
  const steeringGrip=wet*(surface==="mud"?.54:surface==="gravel"?.72:surface==="snow"?.45:1);
  const steering=state.steer*state.speed*.035*steeringGrip;
  state.lateralOffset=THREE.MathUtils.clamp(state.lateralOffset+steering*dt,-12,12);
  truckRoot.position.z-=state.speed*dt*.22;
  if(truckRoot.position.z < -1580)truckRoot.position.z=40;
  truckRoot.position.x=roadCenter(truckRoot.position.z)+state.lateralOffset;
  const laneOffset=state.lateralOffset;
  if(Math.abs(laneOffset)>6.6){
    state.currentSurface=surface==="asphalt"?"gravel":surface;
    state.speed=Math.max(0,state.speed-(state.weather==="rain"?8:4)*dt);
    state.load=Math.max(60,state.load-.8*dt);
    if(Math.random()<.008)vibrate(35);
  }else state.currentSurface=surface;
  if(state.currentSurface!==state.renderedSurface){
    state.renderedSurface=state.currentSurface;
    roadObjects.forEach(road=>road.material.color.setHex(roadColors[state.currentSurface]||roadColors.asphalt));
  }
  const target=state.speed>0?Math.min(1,state.speed/90)*.5:0;
  truckRoot.rotation.y=THREE.MathUtils.lerp(truckRoot.rotation.y,-state.steer*.12,.06);
  truckRoot.rotation.z=THREE.MathUtils.lerp(truckRoot.rotation.z,-state.steer*.025,.05);
  truckRoot.position.y=Math.sin(performance.now()*.012)*.018*target+(offroad?Math.sin(performance.now()*.035)*.035:0);
  state.distance+=state.speed*dt/3600;
  if(state.activeJob)state.progress=Math.min(1,state.distance/state.activeJob.km);
  state.fuel=Math.max(0,state.fuel-(state.throttle*.03+state.speed*.00004)*dt);
  if(state.fuel<=0){state.speed=Math.max(0,state.speed-10*dt);state.throttle=0;notify("OUT OF FUEL — FIND A SERVICE DEPOT");}
  state.traffic.forEach(vehicle=>{
    vehicle.z+=vehicle.speed*dt*.22;
    if(vehicle.z>90)vehicle.z=-1450-Math.random()*220;
    const roadX=roadCenter(vehicle.z);
    vehicle.group.position.x=THREE.MathUtils.lerp(vehicle.group.position.x,roadX+vehicle.lane,.04);
    vehicle.group.position.z=vehicle.z;
    if(vehicle.police){vehicle.group.userData.siren?.forEach((light,i)=>light.material.color.setHex(Math.floor(performance.now()/260)%2===i?0xff3832:0x326fff));}
    const gap=Math.abs(vehicle.z-truckRoot.position.z);
    if(gap<5&&Math.abs(vehicle.group.position.x-truckRoot.position.x)<2.3){
      state.speed=Math.max(0,state.speed-17*dt);state.engine=Math.max(65,state.engine-2*dt);state.load=Math.max(60,state.load-4*dt);
    }
  });
  if(state.activeJob&&!state.policeSeen&&state.progress>.24&&state.activeJob.type!=="offroad"){
    state.policeSeen=true;notify("TRAFFIC CHECKPOINT AHEAD");
    setTimeout(()=>{if(state.screen==="drive")toast("Checkpoint cleared. Keep a safe speed.");},1800);
  }
  if(state.progress>=1)finishJob();
  audioUpdate();setDriveUi();drawMiniMap();
  const cameraOffset=state.camera===0?new THREE.Vector3(0,5.6,17):state.camera===1?new THREE.Vector3(0,2.3,-1.2):new THREE.Vector3(0,8,26);
  const targetCamera=truckRoot.position.clone().add(cameraOffset);
  camera.position.lerp(targetCamera,.08);
  camera.lookAt(truckRoot.position.x,state.camera===1?2.1:1.8,truckRoot.position.z-7);
  if(state.weather==="rain"||state.weather==="snow")updateRain(dt);
}
function updateRain(dt){
  if(!rainPoints||!rainPoints.visible)return;
  const p=rainPoints.geometry.attributes.position;
  for(let i=0;i<p.count;i++){
    const y=p.getY(i)-(state.weather==="snow"?dt*2.4:dt*22);
    p.setY(i,y<0?25:y);
    if(y<0)p.setZ(i,truckRoot.position.z+(Math.random()-.5)*80);
  }
  p.needsUpdate=true;
}
function drawMiniMap(){
  const c=$("mini-map");if(!c)return;const ctx=c.getContext("2d");if(!ctx)return;
  const w=c.width,h=c.height;ctx.clearRect(0,0,w,h);ctx.fillStyle="#17252a";ctx.fillRect(0,0,w,h);
  ctx.strokeStyle="#68736d";ctx.lineWidth=9;ctx.lineCap="round";ctx.beginPath();
  for(let i=0;i<=50;i++){const z=i/50*140-70,x=90+Math.sin((z+180)/155)*44+Math.sin(z/410)*22;if(i===0)ctx.moveTo(x,10+i*3.2);else ctx.lineTo(x,10+i*3.2);}ctx.stroke();
  ctx.fillStyle="#e5b95f";ctx.beginPath();ctx.arc(90,145,5,0,Math.PI*2);ctx.fill();
  ctx.fillStyle="#86c9a1";ctx.beginPath();ctx.arc(90,24,4,0,Math.PI*2);ctx.fill();
  ctx.fillStyle="#e8eeee";ctx.beginPath();ctx.moveTo(90,80);ctx.lineTo(84,92);ctx.lineTo(96,92);ctx.closePath();ctx.fill();
}
function drawRegionalMap(){
  const canvas=$("route-map");if(!canvas)return;const ctx=canvas.getContext("2d");if(!ctx)return;
  const w=canvas.width,h=canvas.height;ctx.clearRect(0,0,w,h);ctx.fillStyle="#17262b";ctx.fillRect(0,0,w,h);
  ctx.strokeStyle="#20363a";ctx.lineWidth=1;
  for(let x=0;x<w;x+=38){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,h);ctx.stroke();}
  for(let y=0;y<h;y+=38){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(w,y);ctx.stroke();}
  const nodes=[{x:470,y:320,n:"Johannesburg"},{x:260,y:280,n:"Randfontein"},{x:660,y:480,n:"Vereeniging"},{x:670,y:140,n:"Hartbeespoort"},{x:610,y:300,n:"Boksburg"},{x:340,y:490,n:"Magaliesburg"}];
  ctx.strokeStyle="#b7b8a4";ctx.lineWidth=5;ctx.beginPath();ctx.moveTo(nodes[0].x,nodes[0].y);ctx.lineTo(nodes[1].x,nodes[1].y);ctx.lineTo(nodes[5].x,nodes[5].y);ctx.stroke();
  ctx.strokeStyle="#c89b54";ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(nodes[0].x,nodes[0].y);ctx.lineTo(nodes[2].x,nodes[2].y);ctx.lineTo(nodes[4].x,nodes[4].y);ctx.stroke();
  ctx.setLineDash([8,7]);ctx.strokeStyle="#b98754";ctx.beginPath();ctx.moveTo(nodes[1].x,nodes[1].y);ctx.lineTo(nodes[5].x,nodes[5].y);ctx.lineTo(nodes[3].x,nodes[3].y);ctx.stroke();ctx.setLineDash([]);
  nodes.forEach((n,i)=>{ctx.fillStyle=i===0?"#e7b95e":"#7dbb99";ctx.beginPath();ctx.arc(n.x,n.y,7,0,Math.PI*2);ctx.fill();ctx.fillStyle="#e5ece6";ctx.font="bold 15px sans-serif";ctx.fillText(n.n,n.x+13,n.y+5);});
  ctx.fillStyle="#7d8e8e";ctx.font="12px sans-serif";ctx.fillText("SOUTH AFRICA · GAUTENG",22,31);
}

function animate(time){
  raf=requestAnimationFrame(animate);
  const dt=Math.min(.04,clock?clock.getDelta():.016);
  if(!worldReady||!renderer||!scene)return;
  if(state.screen==="drive"&&state.activeJob&&!state.paused){
    if(input.up)state.throttle=1;else if(!getPad())state.throttle=0;
    if(input.down)state.brake=1;else if(!getPad())state.brake=0;
    if(input.left)state.steer=-1;else if(input.right)state.steer=1;else if(!getPad())state.steer=0;
    updatePhysics(dt);
  }else{
    state.speed=0;
    const t=time*.00015;
    camera.position.set((truckRoot?.position.x||0)+Math.sin(t)*7,5.4,(truckRoot?.position.z||0)+20);
    camera.lookAt(truckRoot?.position.x||0,1,truckRoot?.position.z||0);
    if(truckRoot)truckRoot.rotation.y=Math.sin(time*.00025)*.035;
    audioUpdate();
  }
  renderer.render(scene,camera);
}

function bindControls(){
  document.querySelectorAll("[data-screen]").forEach(btn=>btn.addEventListener("click",()=>setScreen(btn.dataset.screen)));
  document.querySelectorAll(".filter").forEach(btn=>btn.addEventListener("click",()=>{
    document.querySelectorAll(".filter").forEach(x=>x.classList.toggle("active",x===btn));drawJobs(btn.dataset.filter);
  }));
  document.querySelectorAll("[data-quality]").forEach(btn=>btn.addEventListener("click",()=>setQuality(btn.dataset.quality)));
  $("quick-drive").addEventListener("click",()=>{if(state.activeJob)setScreen("drive");else setScreen("jobs");});
  $("garage-drive").addEventListener("click",()=>{if(state.activeJob)setScreen("drive");else setScreen("jobs");});
  $("camera-btn").addEventListener("click",()=>{state.camera=(state.camera+1)%3;toast(["Chase camera","Cab camera","High camera"][state.camera]);});
  $("pause-btn").addEventListener("click",pauseGame);
  $("resume-btn").addEventListener("click",resumeGame);
  $("quit-drive").addEventListener("click",()=>{$("pause-modal").classList.add("hidden");endDrive();});
  $("end-drive").addEventListener("click",endDrive);
  $("render-scale").addEventListener("input",()=>{resizeRenderer();});
  $("traffic-density").addEventListener("change",e=>{state.trafficCount=Number(e.target.value);state.traffic.forEach((v,i)=>v.group.visible=i<state.trafficCount);});
  $("weather-select").addEventListener("change",e=>setWeather(e.target.value));
  $("surface-select").addEventListener("change",e=>{state.surfaceOverride=e.target.value;toast("Road surface set to "+e.target.value+".");});
  $("brake-touch").addEventListener("pointerdown",()=>{input.down=true;state.brake=1;});
  $("brake-touch").addEventListener("pointerup",()=>{input.down=false;state.brake=0;});
  $("throttle-touch").addEventListener("pointerdown",()=>{input.up=true;state.throttle=1;ensureAudio();});
  $("throttle-touch").addEventListener("pointerup",()=>{input.up=false;state.throttle=0;});
  $("steer-left").addEventListener("pointerdown",()=>{input.left=true;state.steer=-1;});
  $("steer-left").addEventListener("pointerup",()=>{input.left=false;state.steer=0;});
  $("steer-right").addEventListener("pointerdown",()=>{input.right=true;state.steer=1;});
  $("steer-right").addEventListener("pointerup",()=>{input.right=false;state.steer=0;});
  $("mobile-horn").addEventListener("click",horn);
  $("mobile-gear").addEventListener("click",()=>{state.gear=Math.min(13,state.gear+1);setDriveUi();});
  window.addEventListener("keydown",e=>{
    const key=e.key.toLowerCase();
    if(["arrowup","arrowdown","arrowleft","arrowright"," "].includes(key))e.preventDefault();
    if(key==="w"||key==="arrowup"){input.up=true;state.throttle=1;ensureAudio();}
    if(key==="s"||key==="arrowdown"){input.down=true;state.brake=1;}
    if(key==="a"||key==="arrowleft"){input.left=true;state.steer=-1;}
    if(key==="d"||key==="arrowright"){input.right=true;state.steer=1;}
    if(key==="q"){state.gear=Math.max(1,state.gear-1);setDriveUi();}
    if(key==="e"){state.gear=Math.min(13,state.gear+1);setDriveUi();}
    if(key==="v"){state.diff=!state.diff;toast(state.diff?"Differential lock engaged.":"Differential lock released.");}
    if(key===" "){state.handbrake=true;}
    if(key==="c"){state.camera=(state.camera+1)%3;toast("Camera view changed.");}
    if(key==="h"){horn();}
    if(key==="escape"&&state.screen==="drive")pauseGame();
  });
  window.addEventListener("keyup",e=>{
    const key=e.key.toLowerCase();
    if(key==="w"||key==="arrowup"){input.up=false;state.throttle=0;}
    if(key==="s"||key==="arrowdown"){input.down=false;state.brake=0;}
    if(key==="a"||key==="arrowleft"){input.left=false;state.steer=input.right?1:0;}
    if(key==="d"||key==="arrowright"){input.right=false;state.steer=input.left?-1:0;}
    if(key===" ")state.handbrake=false;
  });
  window.addEventListener("blur",()=>{input.up=input.down=input.left=input.right=false;state.throttle=state.brake=state.steer=0;});
  window.addEventListener("resize",resizeRenderer);
  window.addEventListener("orientationchange",()=>setTimeout(resizeRenderer,220));
}
function pauseGame(){if(!state.activeJob)return;state.paused=true;$("pause-modal").classList.remove("hidden");}
function resumeGame(){state.paused=false;$("pause-modal").classList.add("hidden");ensureAudio();}
function init(){
  bindControls();drawJobs();updateMoney();
  createRenderer();
  if(canvasOk){raf=requestAnimationFrame(animate);}
  const now=new Date();$("clock").textContent=now.toLocaleTimeString("en-ZA",{hour:"2-digit",minute:"2-digit"});
  setInterval(()=>{$("clock").textContent=new Date().toLocaleTimeString("en-ZA",{hour:"2-digit",minute:"2-digit"});},30000);
  setScreen("home");drawRegionalMap();
  if(!canvasOk)$("world").insertAdjacentHTML("afterend",'<p class="muted">The 3D renderer could not start. The menus and route planner remain available.</p>');
}
init();
