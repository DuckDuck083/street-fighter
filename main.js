const canvas = document.querySelector('#game-canvas');
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x111719);
scene.fog = new THREE.Fog(0x111719, 18, 52);
const camera = new THREE.PerspectiveCamera(75, innerWidth / innerHeight, .05, 100);
camera.position.set(0, 1.65, 8);
let renderer;
try{renderer=new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference:'high-performance', preserveDrawingBuffer:false });}catch(error){canvas.style.background='#1b282d';const fallback=document.createElement('div');fallback.textContent='WEBGL UNAVAILABLE — TRY A HARD REFRESH';fallback.style.cssText='position:absolute;inset:0;display:grid;place-items:center;color:#f1f0ea;background:#1b282d;font:16px monospace;z-index:50';document.querySelector('#game-shell').appendChild(fallback);throw error;}
renderer.setPixelRatio(Math.min(devicePixelRatio, 1)); renderer.setSize(innerWidth, innerHeight); renderer.shadowMap.enabled = false;
renderer.toneMapping = THREE.NoToneMapping || 0; renderer.autoClear=true; renderer.setClearColor(0x406b78,1);

const clock = new THREE.Clock();
const keys = {}; const enemies = []; const obstacles = []; const ammoPacks = []; const medPacks = []; const bloodBursts = [];
const utilityEffects = [];
const enemyProjectiles = [];
const player = { health: 100, stamina: 100, velocity: new THREE.Vector3(), grounded: true, yaw: 0, pitch: 0, recoil: 0, safeX: 0, safeZ: 8, attackUntil: 0, attackType: '', attackCooldown: 0, dead: false };
let started = false, paused = false, contractIndex = 0, targetCount = 4, defeated = 0, audioContext, sensitivity = .0022, feedback = true, pistolUnlocked = false, weaponMode = 'knife', pistolCooldown = 0, ammo = 6, reserveAmmo = 10, reloading = false, triggerHeld = false, difficulty = { enemySpeed: 4.2, enemyDamage: 8, enemyHealth: 60, countBonus: 0 };
const saveKey='street-fighter-progress-v1';
const weaponDefs={
  knife:{name:'Combat Knife',slot:'primary',price:0,damage:28,fireRate:260,range:3.1,description:'Fast close-quarters slash. The family standard.'},
  switchblade:{name:'Switchblade',slot:'primary',price:180,damage:6,fireRate:110,range:2.9,description:'Lightning-fast double slash with low damage per hit.'},
  baseballbat:{name:'Baseball Bat',slot:'primary',price:320,damage:42,fireRate:480,range:4.8,description:'A broad sweeping swing that can hit several enemies.'},
  crowbar:{name:'Crowbar',slot:'primary',price:420,damage:86,fireRate:900,range:3.5,description:'Slow, heavy blunt damage for hard targets.'},
  brassknuckles:{name:'Brass Knuckles',slot:'primary',price:260,damage:30,fireRate:430,range:2.7,description:'Medium punch damage. Consecutive hits build attack speed.'},
  pistol:{name:'Pistol',slot:'secondary',price:0,damage:22,headDamage:55,fireRate:320,range:24,magazine:6,reserve:10,reload:900,description:'A rusty starter sidearm for finishing wounded targets.'},
  revolver:{name:'Revolver',slot:'secondary',price:260,damage:24,headDamage:60,fireRate:430,range:24,magazine:6,reserve:10,reload:1100,description:'An old revolver with limited punch; use it to finish fights.'},
  smg:{name:'SMG',slot:'secondary',price:650,damage:18,headDamage:38,fireRate:100,range:22,magazine:24,reserve:48,reload:1250,description:'Fast spray weapon. Great when the alley gets crowded.'},
  tommygun:{name:'Tommy Gun',slot:'secondary',price:900,damage:20,headDamage:42,fireRate:75,range:24,magazine:50,reserve:150,reload:1650,description:'High-capacity automatic machine gun with a fast firing speed.'},
  shotgun:{name:'Shotgun',slot:'secondary',price:900,damage:75,headDamage:95,fireRate:550,range:14,magazine:5,reserve:15,reload:1400,description:'Close-range street sweeper with serious stopping power.'},
  sniper:{name:'Contract Sniper',slot:'secondary',price:0,damage:220,headDamage:500,fireRate:600,range:70,magazine:5,reserve:15,reload:1500,description:'Extremely powerful scoped rifle issued for Hitman contracts.'},
  serviceRifle:{name:'Service Rifle',slot:'secondary',price:12000,damage:74,fireRate:780,range:48,magazine:5,reserve:25,reload:1750,description:'Old military surplus bolt-action rifle with iron sights. Accurate, versatile, and slower than the contract sniper.'},
  medpack:{name:'First Aid Kit',slot:'utility',price:220,uses:2,description:'Restores 35 health. Two field uses.'},
  adrenaline:{name:'Adrenaline Shot',slot:'utility',price:240,uses:3,description:'Refills stamina and boosts movement briefly.'},
  molotov:{name:'Molotov Cocktail',slot:'utility',price:8500,uses:2,description:'Vintage firebomb. Creates a burning area that damages enemies over time.'},
  throwingknife:{name:'Throwing Knife',slot:'utility',price:7000,uses:3,description:'Three fast silent throws with strong single-target damage.'}
};
delete weaponDefs.smoke;delete weaponDefs.flashbang;
let money=0,ownedWeapons={knife:true,pistol:true,medpack:true},loadout={primary:'knife',secondary:'pistol',utility:'medpack'},ammoState={pistol:{ammo:6,reserve:10},revolver:{ammo:6,reserve:10},smg:{ammo:24,reserve:48},tommygun:{ammo:50,reserve:150},shotgun:{ammo:5,reserve:15},sniper:{ammo:5,reserve:15},serviceRifle:{ammo:5,reserve:25}},utilityUses={medpack:2};
let equippedSlot='primary',adrenalineUntil=0,aiming=false;
let shotWeapon='pistol';
try{const saved=JSON.parse(localStorage.getItem(saveKey)||'null');if(saved){contractIndex=Math.max(0,(saved.level||1)-1);if(saved.difficulty)difficulty=saved.difficulty;if(saved.money!=null)money=saved.money;if(saved.ownedWeapons)ownedWeapons={...ownedWeapons,...saved.ownedWeapons};if(saved.loadout)loadout={...loadout,...saved.loadout};if(saved.ammoState)ammoState={...ammoState,...saved.ammoState};if(saved.utilityUses)utilityUses={...utilityUses,...saved.utilityUses};if(saved.loadout?.melee&&!saved.loadout.primary){loadout.primary=saved.loadout.melee;delete loadout.melee;}const status=document.querySelector('#save-status');if(status)status.textContent=`Saved progress: level ${contractIndex+1}`;}}catch{}
// These are permanent starter items; old saves cannot remove them.
ownedWeapons.knife=true;ownedWeapons.pistol=true;ownedWeapons.medpack=true;
if(!ownedWeapons[loadout.primary])loadout.primary='knife';if(!ownedWeapons[loadout.secondary])loadout.secondary='pistol';if(!ownedWeapons[loadout.utility])loadout.utility='medpack';
if(!weaponDefs[loadout.utility]||weaponDefs[loadout.utility].slot!=='utility')loadout.utility='medpack';delete ownedWeapons.smoke;delete ownedWeapons.flashbang;delete utilityUses.smoke;delete utilityUses.flashbang;
if(!Number.isFinite(utilityUses.medpack)||utilityUses.medpack<1)utilityUses.medpack=2;
const contracts = [
  { name: 'Clear the block', count: 4, flavor: 'Four debts. One alley.' },
  { name: 'Silence the runners', count: 5, flavor: 'Nobody leaves the district.' },
  { name: 'Hold the corner', count: 6, flavor: 'Make the night remember you.' }
];

const mats = { wall: new THREE.MeshStandardMaterial({ color: 0x303638, roughness: .95 }), brick: new THREE.MeshStandardMaterial({ color: 0x4b3430, roughness: 1 }), road: new THREE.MeshStandardMaterial({ color: 0x202527, roughness: 1 }), trim: new THREE.MeshStandardMaterial({ color: 0x80634a, roughness: .7 }), enemy: new THREE.MeshStandardMaterial({ color: 0x824039, roughness: .8 }), hit: new THREE.MeshStandardMaterial({ color: 0xffd1b2 }), skin: new THREE.MeshStandardMaterial({ color: 0xb3795e, roughness: .8 }), suit: new THREE.MeshStandardMaterial({ color: 0x191b1d, roughness: .7 }) };
function box(w, h, d, mat, x, y, z) { const m = new THREE.Mesh(new THREE.BoxGeometry(w,h,d), mat); m.position.set(x,y,z); m.castShadow = true; m.receiveShadow = true; scene.add(m); return m; }
function buildMap() {
  box(48, .2, 75, mats.road, 0, -.1, -12);
  // The original alley walls are opened at this blockout stage so the new
  // district rooms can connect directly to the existing street.
  // The old floating side awnings were removed during the district rebuild.
  for (let z = 20; z > -46; z -= 9) { box(.25, 3.6, .25, mats.trim, -12.25, 1.8, z); box(.25, 3.6, .25, mats.trim, 12.25, 1.8, z); }
  const lamp = new THREE.PointLight(0xe8aa62, 11, 11, 2); lamp.position.set(-6.8, 5.6, 4); scene.add(lamp); box(.15, 2.5, .15, mats.trim, -6.8, 4, 4); box(1.1,.12,.12,mats.trim,-7.3,5.5,4);
  const lamp2 = new THREE.PointLight(0x6f9eae, 8, 12, 2); lamp2.position.set(6.8, 4.7, -15); scene.add(lamp2); box(.15, 2.5, .15, mats.trim, 6.8, 3.4, -15);
  // The combat floor stays clear; no cover blocks or clutter obstacles.
  const hemi = new THREE.HemisphereLight(0x6a7b82, 0x101010, 1.1); scene.add(hemi); const moon = new THREE.DirectionalLight(0x9eb8c5, 1.2); moon.position.set(-8,14,7); moon.castShadow=true; scene.add(moon);
  // District collision boundaries are added by buildDistrictBlockout().
  // Trash cans, alley cover, and decorative blockers are intentionally removed.
  [[-7,-12],[7,-30],[-6,-43],[6,8]].forEach(([x,z])=>{const pack=box(.35,.18,.25,new THREE.MeshStandardMaterial({color:0xd09b42,emissive:0x3d2608}),x,.18,z);pack.userData.collected=false;const beacon=new THREE.Mesh(new THREE.CylinderGeometry(.035,.035,1.25,6),new THREE.MeshBasicMaterial({color:0xffc84d,transparent:true,opacity:.72}));beacon.position.set(x,.78,z);scene.add(beacon);const labelCanvas=document.createElement('canvas');labelCanvas.width=256;labelCanvas.height=64;const labelCtx=labelCanvas.getContext('2d');labelCtx.fillStyle='rgba(8,11,12,.86)';labelCtx.fillRect(3,8,250,48);labelCtx.strokeStyle='#ffc84d';labelCtx.strokeRect(3,8,250,48);labelCtx.fillStyle='#fff1ae';labelCtx.font='bold 24px Arial';labelCtx.textAlign='center';labelCtx.fillText('AMMO // +6',128,40);const label=new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.CanvasTexture(labelCanvas),transparent:true,depthTest:false}));label.position.set(x,1.65,z);label.scale.set(2.2,.55,1);scene.add(label);pack.userData.beacon=beacon;pack.userData.waypoint=label;ammoPacks.push(pack);});
}
function makeKnife() { const group = new THREE.Group(); const handle = new THREE.Mesh(new THREE.BoxGeometry(.105,.42,.11), new THREE.MeshStandardMaterial({color:0x17191b,roughness:.65})); handle.position.y=-.18; const guard = new THREE.Mesh(new THREE.BoxGeometry(.28,.07,.12), new THREE.MeshStandardMaterial({color:0xb58d50,metalness:.6})); guard.position.y=.05; const blade = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshStandardMaterial({color:0xb8c3c5,metalness:.8,roughness:.2,side:THREE.DoubleSide})); const v = new Float32Array([-.06,0,-.03,.06,0,-.03,.02,.95,0,-.02,.95,0,.0,.12,.09,.0,.12,-.09]); blade.geometry.setAttribute('position',new THREE.BufferAttribute(v,3)); blade.geometry.setIndex([0,1,2,0,2,3,4,5,6]); blade.position.y=.07; group.add(handle,guard,blade); group.scale.setScalar(.72); group.position.set(.38,-.38,-.65); group.rotation.set(-.35,-.25,.18); camera.add(group); return group; }
const knife = makeKnife(); scene.add(camera);
function makePistol() { const g=new THREE.Group(); const metal=new THREE.MeshStandardMaterial({color:0x4a4035,roughness:.9,metalness:.35}); const grip=new THREE.Mesh(new THREE.BoxGeometry(.16,.4,.18),new THREE.MeshStandardMaterial({color:0x34251d,roughness:1})); grip.rotation.z=-.18; grip.position.y=-.2; const frame=new THREE.Mesh(new THREE.BoxGeometry(.3,.18,.16),metal); frame.position.y=.1; const barrel=new THREE.Mesh(new THREE.BoxGeometry(.11,.1,.56),metal); barrel.position.set(0,.13,-.32); const chamber=new THREE.Mesh(new THREE.CylinderGeometry(.13,.13,.14,10),metal);chamber.rotation.x=Math.PI/2;chamber.position.set(0,.08,-.02);const flash=new THREE.Mesh(new THREE.ConeGeometry(.1,.34,8),new THREE.MeshBasicMaterial({color:0xffc44f,transparent:true,opacity:.95}));flash.rotation.x=-Math.PI/2;flash.position.set(0,.13,-.64);flash.visible=false;const flashLight=new THREE.PointLight(0xffa52f,0,2.2);flashLight.position.set(0,.13,-.62);g.userData.flash=flash;g.userData.flashLight=flashLight;g.add(grip,frame,barrel,chamber,flash,flashLight);g.position.set(.4,-.38,-.68);g.rotation.set(-.15,-.22,.12);g.visible=false;camera.add(g);return g; }
const pistol = makePistol();
function makeSimpleGun(kind){const g=new THREE.Group();const metal=new THREE.MeshStandardMaterial({color:kind==='smg'?0x26383b:0x51463a,roughness:.75,metalness:.35});const stock=new THREE.Mesh(new THREE.BoxGeometry(kind==='smg'?.18:.22,.18,kind==='smg'?.35:.5),new THREE.MeshStandardMaterial({color:0x1a2021}));stock.position.z=.16;const body=new THREE.Mesh(new THREE.BoxGeometry(kind==='smg'?.25:.34,kind==='smg'?.18:.22,kind==='smg'?.55:.48),metal);body.position.z=-.08;const barrel=new THREE.Mesh(new THREE.BoxGeometry(.09,.09,kind==='smg'?.6:.32),metal);barrel.position.set(0,.04,kind==='smg'?- .58:-.42);const grip=new THREE.Mesh(new THREE.BoxGeometry(.14,.36,.16),new THREE.MeshStandardMaterial({color:0x2a211c}));grip.position.set(0,-.22,.05);g.add(stock,body,barrel,grip);g.position.set(.4,-.38,-.68);g.rotation.set(-.15,-.22,.12);g.visible=false;camera.add(g);return g;}
const weaponModels={pistol,revolver:pistol,smg:makeSimpleGun('smg'),tommygun:makeSimpleGun('tommygun'),shotgun:makeSimpleGun('shotgun'),sniper:makeSimpleGun('sniper')};
const tommyDrum=new THREE.Mesh(new THREE.CylinderGeometry(.16,.16,.12,12),new THREE.MeshStandardMaterial({color:0x171a1b,metalness:.55,roughness:.45}));tommyDrum.rotation.x=Math.PI/2;tommyDrum.position.set(0,-.28,-.08);weaponModels.tommygun.add(tommyDrum);
function makeMedPackModel(){const g=new THREE.Group();const body=new THREE.Mesh(new THREE.BoxGeometry(.34,.25,.16),new THREE.MeshStandardMaterial({color:0xe0e1d6,roughness:.8}));const crossMat=new THREE.MeshBasicMaterial({color:0xb42f2f});const crossV=new THREE.Mesh(new THREE.BoxGeometry(.08,.2,.025),crossMat);const crossH=new THREE.Mesh(new THREE.BoxGeometry(.2,.08,.025),crossMat);crossV.position.set(0,.02,-.09);crossH.position.set(0,.02,-.09);g.add(body,crossV,crossH);g.position.set(.38,-.4,-.62);g.rotation.set(-.18,-.2,.08);g.visible=false;camera.add(g);return g;}
const medPackModel=makeMedPackModel();
function saveArmory(){try{localStorage.setItem(saveKey,JSON.stringify({level:contractIndex+1,difficulty,money,ownedWeapons,loadout,ammoState,utilityUses,savedAt:Date.now()}));}catch{}}
function activeWeapon(){return weaponMode==='knife'?'knife':weaponMode;}
function equipWeapon(id){if(!ownedWeapons[id]){toast('Item not owned');return;}const def=weaponDefs[id];if(def.slot==='utility'){equippedSlot='utility';weaponMode='knife';knife.visible=false;Object.values(weaponModels).forEach(g=>g.visible=false);updateHUD();return;}equippedSlot=def.slot;weaponMode=id;knife.visible=id==='knife';Object.keys(weaponModels).forEach(k=>weaponModels[k].visible=k===id&&id!=='knife');if(id!=='knife'){const state=ammoState[id]||(ammoState[id]={ammo:def.magazine,reserve:def.reserve});ammo=state.ammo;reserveAmmo=state.reserve;}updateHUD();saveArmory();toast(`${def.name} equipped`);}
function weaponForSlot(slot){return loadout[slot];}
function selectSlot(slot){const id=weaponForSlot(slot);if(!id)return;if(slot==='utility'){equippedSlot='utility';weaponMode='knife';knife.visible=false;Object.values(weaponModels).forEach(g=>g.visible=false);updateHUD();toast(`${weaponDefs[id].name} ready`);}else equipWeapon(id);}
function renderMenu(name){document.querySelectorAll('.menu-content').forEach(el=>el.classList.add('hidden'));document.querySelector(`#${name}-content`).classList.remove('hidden');document.querySelector('#menu-panel-title').textContent=name[0].toUpperCase()+name.slice(1);document.querySelector('#menu-panel').classList.remove('hidden');document.querySelector('#start-screen').classList.add('menu-dim');if(name==='loadout')renderLoadout();if(name==='shop')renderShop();if(name==='inventory')renderInventory();}
function closeMenu(){document.querySelector('#menu-panel').classList.add('hidden');document.querySelector('#start-screen').classList.remove('menu-dim');}
function weaponCard(id,action){const w=weaponDefs[id],owned=!!ownedWeapons[id],equipped=Object.values(loadout).includes(id),meta=w.slot==='utility'?`USES ${utilityUses[id]??w.uses}`:`DMG ${w.damage}${w.headDamage?` / HEAD ${w.headDamage}`:''} &nbsp; RATE ${w.fireRate}ms${w.magazine?`<br>MAG ${w.magazine} / RANGE ${w.range}`:''}`;return `<article class="weapon-card ${equipped?'equipped':''}"><div class="slot-label">${w.slot==='primary'?'MELEE':w.slot.toUpperCase()}</div><h3>${w.name}</h3><div class="weapon-meta">${meta}</div><div class="weapon-price">${owned?'<span class="owned-tag">OWNED</span>':`$${w.price}`}</div><div class="weapon-desc">${w.description}</div><button data-action="${action}" data-weapon="${id}">${owned?(equipped?'EQUIPPED':'EQUIP'):'BUY'}</button></article>`;}
function renderLoadout(){const slots=['primary','secondary','utility'];document.querySelector('#loadout-content').innerHTML=slots.map(slot=>{const choices=Object.keys(ownedWeapons).filter(id=>ownedWeapons[id]&&weaponDefs[id].slot===slot);return `<div class="loadout-section"><div class="slot-label">${slot==='primary'?'MELEE':slot.toUpperCase()} SLOT</div><div class="armory-grid">${choices.length?choices.map(id=>weaponCard(id,'equip')).join(''):`<div class="weapon-card"><h3>EMPTY SLOT</h3><div class="weapon-desc">Buy a ${slot} item from the shop.</div></div>`}</div></div>`;}).join('');bindArmoryButtons();}
function renderShop(){document.querySelector('#shop-content').innerHTML=`<div class="money-display">AVAILABLE CASH <b>$${money}</b></div><div class="armory-grid">${Object.keys(weaponDefs).map(id=>weaponCard(id,'buy')).join('')}</div>`;bindArmoryButtons();}
function renderInventory(){const owned=Object.keys(ownedWeapons).filter(id=>ownedWeapons[id]);document.querySelector('#inventory-content').innerHTML=`<div class="money-display">${owned.length} WEAPONS IN LOCKER</div><div class="armory-grid">${owned.map(id=>weaponCard(id,'equip')).join('')}</div>`;bindArmoryButtons();}
function bindArmoryButtons(){document.querySelectorAll('[data-action]').forEach(btn=>btn.onclick=()=>{const id=btn.dataset.weapon;if(btn.dataset.action==='buy'){const w=weaponDefs[id];if(ownedWeapons[id]){toast('Already owned');return;}if(money<w.price){toast('Not enough cash');return;}money-=w.price;ownedWeapons[id]=true;if(w.slot==='utility')utilityUses[id]=w.uses;else ammoState[id]={ammo:w.magazine,reserve:w.reserve};saveArmory();updateHUD();toast(`${w.name} purchased`);renderShop();}else{const slot=weaponDefs[id].slot;loadout[slot]=id;saveArmory();toast(`${weaponDefs[id].name} assigned to ${slot}`);renderLoadout();}});}
function spawnEnemy(x,z) { const g = new THREE.Group(); g.position.set(x,0,z); const variant=Math.floor(Math.random()*3); const type=variant===0?'flanker':variant===1?'tank':'rusher'; const typeColor=type==='flanker'?0x28a9b2:type==='tank'?0x8d3f9e:0xd66c28; const bodyMat=new THREE.MeshStandardMaterial({color:typeColor,roughness:.82}); const body= new THREE.Mesh(new THREE.BoxGeometry(type==='tank'?.82:.65,1.05,.45),bodyMat); body.position.y=.7; const head = new THREE.Mesh(new THREE.BoxGeometry(.45,.45,.45),mats.skin); head.position.y=1.48; body.userData.hitPart='body';head.userData.hitPart='head'; const arm1=boxPart(.16,.75,.16,mats.suit,-.47,.75,0), arm2=boxPart(.16,.75,.16,mats.suit,.47,.75,0); g.add(body,head,arm1,arm2); const healthUI=new THREE.Group(); const barBack=new THREE.Sprite(new THREE.SpriteMaterial({color:0x180f10}));barBack.scale.set(.85,.09,1);const barFill=new THREE.Sprite(new THREE.SpriteMaterial({color:typeColor}));barFill.scale.set(.8,.055,1);barFill.position.x=-.025;healthUI.add(barBack,barFill);healthUI.position.y=2.12;g.add(healthUI); if(variant===0||variant===2){const brim=new THREE.Mesh(new THREE.CylinderGeometry(.34,.34,.06,8),new THREE.MeshStandardMaterial({color:variant===0?0x16191b:0x876b3e,roughness:.8})); brim.position.y=1.75; const crown=new THREE.Mesh(new THREE.CylinderGeometry(.25,.29,.22,8),brim.material); crown.position.y=1.87; g.add(brim,crown);} else {const cap=new THREE.Mesh(new THREE.BoxGeometry(.5,.08,.5),new THREE.MeshStandardMaterial({color:0x29414d,roughness:.8})); cap.position.y=1.75; g.add(cap);} if(variant===2){const tie=new THREE.Mesh(new THREE.BoxGeometry(.08,.45,.03),new THREE.MeshStandardMaterial({color:0xc49a48}));tie.position.set(0,.75,-.24);g.add(tie);} scene.add(g); const maxHealth=difficulty.enemyHealth*(type==='tank'?1.7:1); const e={group:g,type,body,head,arm1,arm2,health:maxHealth,maxHealth,healthFill:barFill,healthUI,critSprite:null,critStart:0,attackAt:0,swingUntil:0,hitUntil:0,hitWave:0,dead:false,phase:Math.random()*6.28,jumpVel:0,nextJump:performance.now()+1200,dodgeDir:Math.random()<.5?-1:1,dodgeUntil:0,nextDodge:performance.now()+700+Math.random()*1000}; enemies.push(e); }
function boxPart(w,h,d,mat,x,y,z) { const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);m.position.set(x,y,z);return m; }
function blockedAt(x,z,r=.42) { return obstacles.some(o=>Math.abs(x-o.x)<o.w/2+r&&Math.abs(z-o.z)<o.d/2+r); }
function resolvePlayerCollision(){if(blockedAt(camera.position.x,camera.position.z,.52)){camera.position.x=player.safeX;camera.position.z=player.safeZ;player.velocity.x=0;player.velocity.z=0;}else{player.safeX=camera.position.x;player.safeZ=camera.position.z;}}
function unstickEnemies(){for(const e of enemies){if(e.dead||!blockedAt(e.group.position.x,e.group.position.z,.42))continue;const to=camera.position.clone().sub(e.group.position);to.y=0;const side=new THREE.Vector3(-to.z,0,to.x).normalize();const options=[side,side.clone().negate(),new THREE.Vector3(to.x,0,to.z).normalize().negate()];for(const v of options){const nx=e.group.position.x+v.x*.16,nz=e.group.position.z+v.z*.16;if(!blockedAt(nx,nz,.42)){e.group.position.x=nx;e.group.position.z=nz;break;}}}}
function updateHUD(){document.querySelector('#health-value').textContent=Math.max(0,Math.ceil(player.health));document.querySelector('#health-bar').style.width=Math.max(0,player.health)+'%';document.querySelector('#contract-progress').textContent=`Targets remaining: ${targetCount-defeated}`;document.querySelector('#progress-bar').style.width=(defeated/targetCount*100)+'%';document.querySelector('#stamina-bar').style.width=player.stamina+'%';const utility=loadout.utility;document.querySelector('#ammo-label').textContent=equippedSlot==='utility'?weaponDefs[utility].name.toUpperCase():(weaponMode==='knife'?'KNIFE READY':(reloading?'RELOADING':weaponDefs[weaponMode]?.name.toUpperCase()||'WEAPON'));document.querySelector('#ammo-count').textContent=equippedSlot==='utility'?`${utilityUses[utility]??0} USES`:weaponMode==='knife'?'—':`${ammo} / ${reserveAmmo}`;document.querySelector('#hud-money').textContent=`$${money}`;document.querySelector('#menu-money').textContent=`$${money}`;[['primary','slot-primary'],['secondary','slot-secondary'],['utility','slot-utility']].forEach(([slot,id])=>{const el=document.querySelector(`#${id}`);if(el){el.classList.toggle('active',equippedSlot===slot);el.querySelector('span').textContent=weaponDefs[loadout[slot]]?.name.toUpperCase()||'EMPTY';}});}
function useUtility(){if(!started||paused||equippedSlot!=='utility')return;const id=loadout.utility,uses=utilityUses[id]??0;if(uses<=0){toast('Utility depleted');return;}utilityUses[id]=uses-1;if(id==='medpack'){player.health=Math.min(100,player.health+35);toast('FIRST AID KIT USED // +35 HP');}else if(id==='adrenaline'){player.stamina=100;adrenalineUntil=performance.now()+5000;document.querySelector('#game-shell').classList.add('adrenaline-boost');setTimeout(()=>document.querySelector('#game-shell').classList.remove('adrenaline-boost'),5000);toast('ADRENALINE // SPEED BOOST x1.75');}else if(id==='flashbang'){const flash=document.querySelector('#utility-flash');flash.classList.remove('utility-flash-active');void flash.offsetWidth;flash.classList.add('utility-flash-active');toast('Flash out');}else if(id==='smoke'){const cloud=new THREE.Mesh(new THREE.SphereGeometry(2.2,12,8),new THREE.MeshBasicMaterial({color:0x566064,transparent:true,opacity:.25,depthWrite:false}));cloud.position.copy(camera.position);cloud.position.y=.9;scene.add(cloud);utilityEffects.push({mesh:cloud,until:performance.now()+4500});toast('Smoke deployed');}saveArmory();updateHUD();}
function completeContract(){if(!started)return;const reward=70+targetCount*8;money+=reward;saveArmory();document.exitPointerLock?.();document.querySelector('#complete-screen').classList.remove('hidden');document.querySelector('#hud').classList.add('hidden');document.querySelector('#completion-copy').textContent=`${contracts[contractIndex%contracts.length].count} targets handled. $${reward} added to the family account.`;started=false;}
function repairHealthBars(){for(const e of enemies){if(!e.healthUI||!e.healthFill)continue;const ratio=Math.max(0,e.health/e.maxHealth);e.healthUI.position.y=2.12;e.healthUI.renderOrder=20;e.healthUI.children.forEach(s=>{if(s.material){s.material.depthTest=false;s.material.depthWrite=false;}});e.healthFill.center.set(.5,.5);e.healthFill.position.x=-.4+(.8*ratio)/2;e.healthFill.scale.x=.8*ratio;}}
function updateUtilityEffects(){const now=performance.now();for(let i=utilityEffects.length-1;i>=0;i--){const fx=utilityEffects[i];if(now>=fx.until){scene.remove(fx.mesh);utilityEffects.splice(i,1);}else{fx.mesh.material.opacity=.15+.1*Math.sin(now*.004);}}}
function beginContract() { const c=contracts[contractIndex%contracts.length]; const level=contractIndex+1; pistolUnlocked=level>=5; weaponMode=pistolUnlocked&&weaponMode==='pistol'?'pistol':'knife'; knife.visible=weaponMode==='knife';pistol.visible=weaponMode==='pistol';ammo=6;reserveAmmo=Math.min(24,reserveAmmo);reloading=false;targetCount=c.count+difficulty.countBonus; defeated=0; player.health=100;player.stamina=100; document.querySelector('#contract-number').textContent=String(level).padStart(2,'0'); document.querySelector('#level-value').textContent=level; document.querySelector('#checkpoint-status').textContent=level%3===0?'CHECKPOINT REACHED':'NEXT CHECKPOINT '+(3-(level%3)); document.querySelector('#weapon-status').textContent=level>=5?(weaponMode==='pistol'?'RUSTY PISTOL // EQUIPPED':'RUSTY PISTOL UNLOCKED // 2 TO EQUIP'):'KNIFE // READY'; document.querySelector('#contract-title').textContent=c.name; clearEnemies(); const spots=[[-8,-5],[8,-11],[-5,-19],[5,-28],[-8,-38],[8,-44]]; for(let i=0;i<targetCount;i++) spawnEnemy(...spots[i%spots.length]); updateHUD(); toast(level===5?'Rusty pistol unlocked':level%3===0?'Checkpoint reached':c.flavor); }
function saveProgress(nextLevel=contractIndex+1){try{localStorage.setItem(saveKey,JSON.stringify({level:nextLevel,difficulty,pistolUnlocked:true,savedAt:Date.now()}));}catch{}}
function clearEnemies() { enemies.splice(0).forEach(e=>scene.remove(e.group)); }
function updateHUD() { document.querySelector('#health-value').textContent=Math.max(0,Math.ceil(player.health)); document.querySelector('#health-bar').style.width=Math.max(0,player.health)+'%'; document.querySelector('#contract-progress').textContent=`Targets remaining: ${targetCount-defeated}`; document.querySelector('#progress-bar').style.width=(defeated/targetCount*100)+'%'; document.querySelector('#stamina-bar').style.width=player.stamina+'%'; document.querySelector('#ammo-label').textContent=reloading?'RELOADING':'PISTOL AMMO'; document.querySelector('#ammo-count').textContent=weaponMode==='pistol'?`${ammo} / ${reserveAmmo}`:'—'; document.querySelector('#slot-knife').classList.toggle('active',weaponMode==='knife'); document.querySelector('#slot-pistol').classList.toggle('active',weaponMode==='pistol'); }
function toast(text) { const el=document.querySelector('#toast'); el.textContent=text; el.classList.add('show'); setTimeout(()=>el.classList.remove('show'),1700); }
function sound(type) { audioContext ||= new AudioContext(); const o=audioContext.createOscillator(), g=audioContext.createGain(); o.type=type==='hit'?'square':'sawtooth'; o.frequency.setValueAtTime(type==='hit'?110:280,audioContext.currentTime); o.frequency.exponentialRampToValueAtTime(type==='hit'?55:100,audioContext.currentTime+.12); g.gain.setValueAtTime(.055,audioContext.currentTime); g.gain.exponentialRampToValueAtTime(.001,audioContext.currentTime+.14); o.connect(g).connect(audioContext.destination); o.start(); o.stop(audioContext.currentTime+.15); }
function attack(type) { const now=performance.now(); if(!started || paused || player.dead || player.attackUntil>now || now<player.attackCooldown)return; const chosen=type==='slash'?'slash':'jab'; player.attackType=chosen; player.attackUntil=now+(chosen==='jab'?310:330); player.attackCooldown=now+(chosen==='jab'?760:340); sound('swing'); }
function showSlashStreak() { const streak=document.querySelector('#slash-streak'); streak.classList.remove('show'); void streak.offsetWidth; streak.classList.add('show'); setTimeout(()=>streak.classList.remove('show'),220); }
function showCriticalHit() { const mark=document.querySelector('#critical-hit');mark.classList.remove('show');void mark.offsetWidth;mark.classList.add('show');setTimeout(()=>mark.classList.remove('show'),650); }
function bulletTracer(point) { const gun=weaponModels[shotWeapon]||pistol;const start=gun.localToWorld(new THREE.Vector3(0,.13,-.64));const geo=new THREE.BufferGeometry().setFromPoints([start,point]);const line=new THREE.Line(geo,new THREE.LineBasicMaterial({color:0xfff1a6}));scene.add(line);setTimeout(()=>{scene.remove(line);geo.dispose();},120); }
function impactMark(e,headshot) { const mark=new THREE.Mesh(new THREE.SphereGeometry(headshot?.09:.06,6,4),new THREE.MeshBasicMaterial({color:headshot?0xff4b3e:0x211516}));mark.position.copy(e.group.position).setY(headshot?1.55:1);scene.add(mark);setTimeout(()=>scene.remove(mark),1400); }
function bloodBurst(e, headshot=false) { const origin=e.group.position.clone().setY(headshot?1.55:1);for(let i=0;i<5;i++){const p=new THREE.Mesh(new THREE.SphereGeometry(.022,4,4),new THREE.MeshBasicMaterial({color:headshot?0xff493d:0xb51e28}));p.position.copy(origin);p.userData.life=.26;p.userData.velocity=new THREE.Vector3((Math.random()-.5)*1.4,Math.random()*1.2,(Math.random()-.5)*1.4);scene.add(p);bloodBursts.push(p);} }
function hitScan(type) { const origin=camera.getWorldPosition(new THREE.Vector3()),dir=new THREE.Vector3(0,0,-1).applyQuaternion(camera.quaternion);const range=type==='pistol'?24:type==='jab'?3.45:3.0;let candidates=[];let tracerEnd=origin.clone().add(dir.clone().multiplyScalar(range));if(type==='pistol'){const ray=new THREE.Raycaster(origin,dir,0,range);const targets=[];for(const e of enemies){if(!e.dead)targets.push(e.body,e.head);}const hit=ray.intersectObjects(targets,false)[0];if(hit){const e=enemies.find(item=>item.body===hit.object||item.head===hit.object);if(e)candidates=[{e,dist:hit.distance,headshot:hit.object===e.head}];tracerEnd=hit.point.clone();}}else{for(const e of enemies){if(e.dead)continue;const body=e.group.position.clone().setY(1),bt=body.sub(origin),bd=bt.length(),bodyHit=bd<range&&dir.dot(bt.normalize())>.58;if(bodyHit)candidates.push({e,dist:bd,headshot:false});}candidates.sort((a,b)=>a.dist-b.dist);}const hits=type==='slash'?candidates:candidates.slice(0,1);if(type==='pistol')bulletTracer(tracerEnd);for(const hit of hits){const damage=type==='pistol'?(hit.headshot?78:32):type==='jab'?52:28;hit.e.health-=damage;hit.e.healthFill.scale.x=.8*Math.max(0,hit.e.health/hit.e.maxHealth);hit.e.hitUntil=performance.now()+260;hit.e.hitWave=performance.now();if(type==='pistol')impactMark(hit.e,hit.headshot);bloodBurst(hit.e,hit.headshot);if(type==='slash')showSlashStreak();if(hit.headshot){showCriticalHit();toast('CRITICAL HIT');}sound('hit');if(hit.e.health<=0){hit.e.dead=true;defeated++;toast('Target handled');if(defeated>=targetCount)setTimeout(completeContract,500);}}if(hits.length)updateHUD(); }
function reloadPistol() { if(!pistolUnlocked||reloading||ammo>=6||reserveAmmo<=0)return;reloading=true;toast('Reloading');updateHUD();setTimeout(()=>{const load=Math.min(6-ammo,reserveAmmo);ammo+=load;reserveAmmo-=load;reloading=false;updateHUD();},900); }
function fireGun(){const now=performance.now(),def=weaponDefs[weaponMode];if(!def||def.slot==='melee'||reloading||now<pistolCooldown)return;const state=ammoState[weaponMode]||(ammoState[weaponMode]={ammo:def.magazine,reserve:def.reserve});ammo=state.ammo;reserveAmmo=state.reserve;if(ammo<=0){reloadPistol();return;}pistolCooldown=now+def.fireRate;ammo--;state.ammo=ammo;shotWeapon=weaponMode;const gun=weaponModels[weaponMode]||pistol;gun.rotation.x=-.28;gun.position.z=-.61;if(gun.userData.flash){gun.userData.flash.visible=true;setTimeout(()=>gun.userData.flash.visible=false,70);}setTimeout(()=>{gun.rotation.x=-.15;gun.position.z=-.68;},120);sound(weaponMode==='shotgun'?'hit':'swing');hitScan('pistol');saveArmory();updateHUD();}
function firePistol(){shotWeapon='pistol';fireGun();}
function fireSelectedGun(){const now=performance.now(),def=weaponDefs[weaponMode];if(!def||def.slot==='melee'||reloading||now<pistolCooldown)return;const state=ammoState[weaponMode]||(ammoState[weaponMode]={ammo:def.magazine,reserve:def.reserve});ammo=state.ammo;reserveAmmo=state.reserve;if(ammo<=0){reloadPistol();return;}pistolCooldown=now+def.fireRate;ammo--;state.ammo=ammo;shotWeapon=weaponMode;const gun=weaponModels[weaponMode]||pistol;gun.rotation.x=-.28;gun.position.z=-.61;setTimeout(()=>{gun.rotation.x=-.15;gun.position.z=-.68;},120);const oldPistol=weaponDefs.pistol;weaponDefs.pistol=def;hitScan('pistol');weaponDefs.pistol=oldPistol;saveArmory();updateHUD();}
function hitScan(type){const origin=camera.getWorldPosition(new THREE.Vector3()),dir=new THREE.Vector3(0,0,-1).applyQuaternion(camera.quaternion),def=weaponDefs[shotWeapon]||weaponDefs.pistol,range=type==='pistol'?def.range:type==='jab'?3.45:3.0;let hits=[],end=origin.clone().add(dir.clone().multiplyScalar(range));if(type==='pistol'){const ray=new THREE.Raycaster(origin,dir,0,range),targets=[];for(const e of enemies){if(!e.dead)targets.push(e.body,e.head);}const hit=ray.intersectObjects(targets,false)[0];if(hit){const e=enemies.find(item=>item.body===hit.object||item.head===hit.object);if(e)hits=[{e,dist:hit.distance,headshot:hit.object===e.head}];end=hit.point.clone();}}else{for(const e of enemies){if(e.dead)continue;const body=e.group.position.clone().setY(1),to=body.sub(origin),dist=to.length();if(dist<range&&dir.dot(to.normalize())>.58)hits.push({e,dist,headshot:false});}hits.sort((a,b)=>a.dist-b.dist);}if(type==='pistol')bulletTracer(end);for(const hit of (type==='slash'?hits:hits.slice(0,1))){const damage=type==='pistol'?(hit.headshot?def.headDamage:def.damage):type==='jab'?52:28;hit.e.health-=damage;hit.e.hitUntil=performance.now()+260;hit.e.hitWave=performance.now();if(type==='pistol')impactMark(hit.e,hit.headshot);bloodBurst(hit.e,hit.headshot);if(type==='slash')showSlashStreak();if(hit.headshot){showCriticalHit();toast('CRITICAL HIT');}sound('hit');if(hit.e.health<=0){hit.e.dead=true;defeated++;toast('Target handled');if(defeated>=targetCount)setTimeout(completeContract,500);}}if(hits.length)updateHUD();}
function firePistol(){shotWeapon='pistol';fireSelectedGun();}
function fireSelectedGun(){const now=performance.now(),def=weaponDefs[weaponMode];if(!def||def.slot==='melee'||reloading||now<pistolCooldown)return;const state=ammoState[weaponMode]||(ammoState[weaponMode]={ammo:def.magazine,reserve:def.reserve});ammo=state.ammo;reserveAmmo=state.reserve;if(ammo<=0){reloadPistol();return;}pistolCooldown=now+def.fireRate;ammo--;state.ammo=ammo;shotWeapon=weaponMode;const gun=weaponModels[weaponMode]||pistol;gun.rotation.x=-.28;gun.position.z=-.61;if(gun.userData.flash){gun.userData.flash.visible=true;setTimeout(()=>gun.userData.flash.visible=false,70);}setTimeout(()=>{gun.rotation.x=-.15;gun.position.z=-.68;},120);const oldPistol=weaponDefs.pistol;weaponDefs.pistol=def;hitScan('pistol');weaponDefs.pistol=oldPistol;saveArmory();updateHUD();}
function attack(type){const now=performance.now();if(weaponMode!=='knife'||!started||paused||player.dead||player.attackUntil>now||now<player.attackCooldown)return;player.attackType=type==='slash'?'slash':'jab';player.attackUntil=now+(type==='jab'?310:330);player.attackCooldown=now+(type==='jab'?760:340);sound('swing');}
function completeContract() { if(!started)return; saveProgress(contractIndex+2); document.exitPointerLock?.(); document.querySelector('#complete-screen').classList.remove('hidden'); document.querySelector('#hud').classList.add('hidden'); document.querySelector('#completion-copy').textContent=`${contracts[contractIndex%contracts.length].count} targets handled. Progress saved for level ${contractIndex+2}.`; started=false; }
function takeDamage(amount) { if(player.dead)return; player.health-=amount; sound('hit'); if(feedback){const shell=document.querySelector('#game-shell'); shell.classList.remove('damage-flash','damage-tilt'); void shell.offsetWidth; shell.classList.add('damage-flash','damage-tilt'); setTimeout(()=>shell.classList.remove('damage-flash','damage-tilt'),260);} updateHUD(); if(player.health<=0){player.dead=true;started=false;document.exitPointerLock?.();document.querySelector('#hud').classList.add('hidden');document.querySelector('#death-screen').classList.remove('hidden');} }
function lockGame() { canvas.requestPointerLock(); }
function startGame() { started=true; paused=false; player.dead=false;camera.position.set(0,1.65,8);player.yaw=0;player.pitch=0;camera.rotation.set(0,0,0);document.querySelector('#start-screen').classList.add('hidden'); document.querySelector('#complete-screen').classList.add('hidden'); document.querySelector('#pause-screen').classList.add('hidden'); document.querySelector('#death-screen').classList.add('hidden'); document.querySelector('#hud').classList.remove('hidden'); beginContract(); lockGame(); }
function openPause() { if(!started)return; paused=true; document.exitPointerLock?.(); document.querySelector('#pause-screen').classList.remove('hidden'); document.querySelector('#hud').classList.add('hidden'); }
function resumeGame() { paused=false; document.querySelector('#pause-screen').classList.add('hidden'); document.querySelector('#hud').classList.remove('hidden'); lockGame(); }
function exitToMenu() { started=false; paused=false; player.dead=false; document.exitPointerLock?.(); clearEnemies(); document.querySelector('#pause-screen').classList.add('hidden'); document.querySelector('#death-screen').classList.add('hidden'); document.querySelector('#hud').classList.add('hidden'); document.querySelector('#start-screen').classList.remove('hidden'); }
function retryContract() { player.dead=false; player.health=100; camera.position.set(0,1.65,8); player.yaw=0; player.pitch=0; camera.rotation.set(0,0,0); startGame(); }
document.querySelector('#play-button').onclick=()=>{const d=document.querySelector('#difficulty-select').value; difficulty=d==='easy'?{enemySpeed:2.4,enemyDamage:3,enemyHealth:32,countBonus:0}:d==='hit-squad'?{enemySpeed:6.5,enemyDamage:13,enemyHealth:78,countBonus:2}:{enemySpeed:3.5,enemyDamage:5,enemyHealth:45,countBonus:1};startGame();}; document.querySelector('#next-button').onclick=()=>{contractIndex++;startGame();}; document.querySelector('#resume-button').onclick=resumeGame; document.querySelector('#exit-button').onclick=exitToMenu; document.querySelector('#retry-button').onclick=retryContract; document.querySelector('#death-exit-button').onclick=exitToMenu; document.querySelector('#settings-button').onclick=()=>document.querySelector('#settings-panel').classList.toggle('hidden'); document.querySelector('#sensitivity-slider').oninput=e=>sensitivity=Number(e.target.value)/100000; document.querySelector('#screen-shake-toggle').onchange=e=>feedback=e.target.checked; canvas.onclick=()=>{ if(started&&!paused&&document.pointerLockElement!==canvas)lockGame(); };
addEventListener('keydown',e=>{if(e.code==='Escape'&&started){paused?resumeGame():openPause();return;} if(e.code==='Digit1'){weaponMode='knife';knife.visible=true;pistol.visible=false;updateHUD();} if(e.code==='Digit2'&&pistolUnlocked){weaponMode='pistol';knife.visible=false;pistol.visible=true;updateHUD();} if(e.code==='KeyR')reloadPistol();keys[e.code]=true; if(e.code==='Space'&&player.grounded&&!paused){player.velocity.y=7.5;player.grounded=false;} }); addEventListener('keyup',e=>keys[e.code]=false);
// Input is routed again below after the loadout system is initialized. Keep
// this early listener limited to primary melee so it cannot double-fire guns
// or consume utility clicks.
addEventListener('mousedown',e=>{if(!started||paused)return;if(e.button===0&&equippedSlot==='primary')attack('slash');if(e.button===2&&equippedSlot==='primary')attack('jab');}); addEventListener('contextmenu',e=>e.preventDefault());
addEventListener('mousemove',e=>{if(document.pointerLockElement!==canvas||!started||paused)return; player.yaw-=e.movementX*sensitivity; player.pitch-=e.movementY*sensitivity; player.pitch=Math.max(-1.4,Math.min(1.4,player.pitch)); camera.rotation.set(player.pitch,player.yaw,0,'YXZ');});
function update(dt) { if(!started||paused)return; const forward=new THREE.Vector3(-Math.sin(player.yaw),0,-Math.cos(player.yaw)); const right=new THREE.Vector3(Math.cos(player.yaw),0,-Math.sin(player.yaw)); const move=new THREE.Vector3(); if(keys.KeyW)move.add(forward);if(keys.KeyS)move.sub(forward);if(keys.KeyD)move.add(right);if(keys.KeyA)move.sub(right);if(move.lengthSq())move.normalize(); const sprinting=(keys.ShiftLeft||keys.ShiftRight)&&move.lengthSq()>0&&player.stamina>0; const adrenalineBoost=performance.now()<adrenalineUntil; const baseSpeed=sprinting?10.5:(keys.KeyA||keys.KeyD?9.6:7.2); const speed=baseSpeed*(adrenalineBoost?1.75:1); player.stamina=THREE.MathUtils.clamp(player.stamina+(sprinting?-28:18)*dt,0,100);player.velocity.x=THREE.MathUtils.damp(player.velocity.x,move.x*speed,20,dt);player.velocity.z=THREE.MathUtils.damp(player.velocity.z,move.z*speed,20,dt);player.velocity.y-=19*dt;camera.position.x+=player.velocity.x*dt;camera.position.z+=player.velocity.z*dt;camera.position.y+=player.velocity.y*dt;if(camera.position.y<=1.65){camera.position.y=1.65;player.velocity.y=0;player.grounded=true;}camera.position.x=THREE.MathUtils.clamp(camera.position.x,-11.8,11.8);camera.position.z=THREE.MathUtils.clamp(camera.position.z,-48.4,23.5);updateHUD();
  const now=performance.now(); if(player.attackUntil>now){const length=player.attackType==='stab'?230:player.attackType==='slash2'?350:player.attackType==='jab'?310:330; const progress=1-(player.attackUntil-now)/length; if(player.attackType==='stab'){knife.rotation.z=.18-Math.sin(progress*Math.PI)*1.4;knife.rotation.x=-.35-Math.sin(progress*Math.PI)*1.2;}else if(player.attackType==='slash2'){knife.rotation.z=.18+Math.sin(progress*Math.PI)*.95;knife.rotation.x=-.35-Math.sin(progress*Math.PI)*.25;}else if(player.attackType==='jab'){knife.position.z=-.65-Math.sin(progress*Math.PI)*.48;knife.position.y=-.38+Math.sin(progress*Math.PI)*.05;knife.rotation.z=.18;knife.rotation.x=-.35-Math.sin(progress*Math.PI)*.45;}else{knife.rotation.z=.18+Math.sin(progress*Math.PI)*1.8;knife.rotation.x=-.35-Math.sin(progress*Math.PI)*.7;}} else {knife.position.z=THREE.MathUtils.damp(knife.position.z,-.65,16,dt);knife.position.y=THREE.MathUtils.damp(knife.position.y,-.38,16,dt);knife.rotation.z=THREE.MathUtils.damp(knife.rotation.z,.18,16,dt);knife.rotation.x=THREE.MathUtils.damp(knife.rotation.x,-.35,16,dt);} if(player.attackUntil>now-dt*1000 && player.attackUntil<=now)hitScan(player.attackType);
  for(const pack of ammoPacks){if(pack.userData.beacon&&!pack.userData.collected){pack.userData.beacon.material.opacity=.5+.25*Math.sin(now*.004);pack.userData.waypoint.material.opacity=.72+.2*Math.sin(now*.004);}const dx=camera.position.x-pack.position.x,dz=camera.position.z-pack.position.z;if(!pack.userData.collected&&Math.hypot(dx,dz)<3.25){pack.userData.collected=true;pack.visible=false;pack.userData.beacon.visible=false;pack.userData.waypoint.visible=false;const gunId=weaponMode!=='knife'?weaponMode:loadout.secondary;const gunDef=weaponDefs[gunId];if(gunDef?.magazine){const state=ammoState[gunId]||(ammoState[gunId]={ammo:gunDef.magazine,reserve:gunDef.reserve});state.reserve=Math.min(24,state.reserve+6);if(gunId===weaponMode){ammo=state.ammo;reserveAmmo=state.reserve;}}toast('Ammo picked up // +6');updateHUD();}}
  for(let i=bloodBursts.length-1;i>=0;i--){const p=bloodBursts[i];p.userData.life-=dt;p.position.addScaledVector(p.userData.velocity,dt);p.userData.velocity.y-=4*dt;if(p.userData.life<=0){scene.remove(p);bloodBursts.splice(i,1);}}
  for(const e of enemies){if(e.dead){e.group.rotation.x=THREE.MathUtils.damp(e.group.rotation.x,-1.5,5,dt);continue;}if(e.rangeDummy){e.group.position.x=e.rangeHome.x;e.group.position.z=e.rangeHome.z;continue;} const to=camera.position.clone().sub(e.group.position);to.y=0;const d=to.length();if(d>1.45){const desired=to.normalize();const speed=difficulty.enemySpeed*(e.type==='rusher'?1.35:e.type==='tank'?.95:1.08);const nx=e.group.position.x+desired.x*dt*speed,nz=e.group.position.z+desired.z*dt*speed;if(!blockedAt(nx,nz)){e.group.position.x=nx;e.group.position.z=nz;}else if(!blockedAt(nx,e.group.position.z)){e.group.position.x=nx;}else if(!blockedAt(e.group.position.x,nz)){e.group.position.z=nz;}e.group.rotation.y=Math.atan2(to.x,to.z);}else if(now>e.attackAt){e.attackAt=now+(e.type==='rusher'?1000:e.type==='tank'?1350:1200);e.swingUntil=now+430;takeDamage(difficulty.enemyDamage*(e.type==='tank'?1.25:1)*(e.modeDamageMultiplier||1));}if(now>e.nextJump&&d<8&&d>3&&e.type==='rusher'){e.jumpVel=4;e.nextJump=now+3000+Math.random()*1300;}e.jumpVel-=18*dt;e.group.position.y+=e.jumpVel*dt;if(e.group.position.y<0){e.group.position.y=0;e.jumpVel=0;}const hurt=Math.max(0,e.hitUntil-now)/260;e.group.position.y+=Math.sin(hurt*Math.PI)*.12;e.group.rotation.z=Math.sin(hurt*Math.PI)*.2;const swing=Math.max(0,e.swingUntil-now)/430;e.arm1.rotation.x=-Math.sin(swing*Math.PI)*1.2;e.arm1.rotation.z=-Math.sin(swing*Math.PI)*.8;e.arm2.rotation.x=-Math.sin(swing*Math.PI)*.9;e.arm2.rotation.z=Math.sin(swing*Math.PI)*1.1;for(const m of e.visuals||[]){if(m?.isMesh)m.material=m===e.head?mats.skin:(e.hitUntil>now?mats.hit:mats.enemy);}}
  for(let i=0;i<enemies.length;i++){if(enemies[i].dead)continue;for(let j=i+1;j<enemies.length;j++){if(enemies[j].dead)continue;const a=enemies[i].group.position,b=enemies[j].group.position,dx=a.x-b.x,dz=a.z-b.z,dist=Math.hypot(dx,dz);if(dist>0&&dist<.72){const push=(.72-dist)*.5;a.x+=dx/dist*push;a.z+=dz/dist*push;b.x-=dx/dist*push;b.z-=dz/dist*push;}}}
}
document.querySelectorAll('.menu-button').forEach(btn=>btn.onclick=()=>renderMenu(btn.dataset.menu));document.querySelector('#menu-close').onclick=closeMenu;document.querySelector('#menu-sensitivity-slider').oninput=e=>sensitivity=Number(e.target.value)/100000;document.querySelector('#menu-screen-shake-toggle').onchange=e=>feedback=e.target.checked;
document.querySelector('#play-button').addEventListener('click',()=>setTimeout(()=>equipWeapon(loadout.primary),0));document.querySelector('#next-button').addEventListener('click',()=>setTimeout(()=>equipWeapon(loadout.primary),0));
addEventListener('keydown',e=>{if(e.code==='Digit1')selectSlot('primary');if(e.code==='Digit2')selectSlot('secondary');if(e.code==='Digit3')selectSlot('utility');if(e.code==='KeyR'&&weaponMode!=='knife')reloadPistol();});
// Gun and utility clicks are routed by the final input router below.
function attack(type){const now=performance.now();if(equippedSlot!=='primary'||weaponMode!=='knife'||!started||paused||player.dead||player.attackUntil>now||now<player.attackCooldown)return;player.attackType=type==='slash'?'slash':'jab';player.attackUntil=now+(type==='jab'?310:330);player.attackCooldown=now+(type==='jab'?760:340);sound('swing');}
function reloadPistol(){const def=weaponDefs[weaponMode];if(!def||def.slot==='melee'||reloading)return;const state=ammoState[weaponMode]||(ammoState[weaponMode]={ammo:def.magazine,reserve:def.reserve});if(state.ammo>=def.magazine||state.reserve<=0)return;reloading=true;toast('Reloading '+def.name);updateHUD();setTimeout(()=>{const load=Math.min(def.magazine-state.ammo,state.reserve);state.ammo+=load;state.reserve-=load;ammo=state.ammo;reserveAmmo=state.reserve;reloading=false;saveArmory();updateHUD();},def.reload);}
function updateHUD(){document.querySelector('#health-value').textContent=Math.max(0,Math.ceil(player.health));document.querySelector('#health-bar').style.width=Math.max(0,player.health)+'%';document.querySelector('#contract-progress').textContent=`Targets remaining: ${targetCount-defeated}`;document.querySelector('#progress-bar').style.width=(defeated/targetCount*100)+'%';document.querySelector('#stamina-bar').style.width=player.stamina+'%';const utility=loadout.utility;document.querySelector('#ammo-label').textContent=equippedSlot==='utility'?weaponDefs[utility].name.toUpperCase():(weaponMode==='knife'?'KNIFE READY':(reloading?'RELOADING':weaponDefs[weaponMode]?.name.toUpperCase()||'WEAPON'));document.querySelector('#ammo-count').textContent=equippedSlot==='utility'?`${utilityUses[utility]??0} USES`:weaponMode==='knife'?'—':`${ammo} / ${reserveAmmo}`;document.querySelector('#hud-money').textContent=`$${money}`;document.querySelector('#menu-money').textContent=`$${money}`;[['primary','slot-primary'],['secondary','slot-secondary'],['utility','slot-utility']].forEach(([slot,id])=>{const el=document.querySelector(`#${id}`);if(el){el.classList.toggle('active',equippedSlot===slot);el.querySelector('span').textContent=weaponDefs[loadout[slot]]?.name.toUpperCase()||'EMPTY';}});}
function addMedPackPickups(){[[-5,-4],[5,-18],[-6,-31],[6,-43],[0,-12]].forEach(([x,z])=>{const g=new THREE.Group();g.position.set(x,.18,z);const body=new THREE.Mesh(new THREE.BoxGeometry(.42,.25,.3),new THREE.MeshStandardMaterial({color:0xe0e1d6,roughness:.8}));const red=new THREE.MeshBasicMaterial({color:0xb42f2f});const v=new THREE.Mesh(new THREE.BoxGeometry(.08,.2,.025),red);const h=new THREE.Mesh(new THREE.BoxGeometry(.2,.08,.025),red);v.position.set(0,.02,-.17);h.position.set(0,.02,-.17);g.add(body,v,h);const beacon=new THREE.Mesh(new THREE.CylinderGeometry(.035,.035,1.1,6),new THREE.MeshBasicMaterial({color:0x72e0a0,transparent:true,opacity:.7}));beacon.position.y=.65;g.add(beacon);const label=makeEnemyLabel('FIRST AID KIT // +25',0x62c58c);label.scale.set(1.45,.18,1);label.position.y=1.2;g.add(label);scene.add(g);medPacks.push({group:g,beacon,label,collected:false});});}
function updateMedPackPickups(){const now=performance.now();for(const pack of medPacks){if(pack.collected)continue;pack.group.rotation.y+=.01;pack.beacon.material.opacity=.5+.25*Math.sin(now*.004);const dx=camera.position.x-pack.group.position.x,dz=camera.position.z-pack.group.position.z;if(Math.hypot(dx,dz)<3.25){pack.collected=true;pack.group.visible=false;player.health=Math.min(100,player.health+25);toast('FIRST AID KIT FOUND // +25 HP');updateHUD();}}}
function resetRoundResources(){for(const id of Object.keys(weaponDefs)){const def=weaponDefs[id];if(def.magazine&&(ownedWeapons[id]||id==='sniper'))ammoState[id]={ammo:def.magazine,reserve:def.reserve};if(def.uses&&ownedWeapons[id])utilityUses[id]=def.uses;}for(const pack of ammoPacks){pack.userData.collected=false;pack.visible=true;if(pack.userData.beacon)pack.userData.beacon.visible=true;if(pack.userData.waypoint)pack.userData.waypoint.visible=true;}for(const pack of medPacks){pack.collected=false;pack.group.visible=true;}}
function loop(){requestAnimationFrame(loop);const dt=Math.min(clock.getDelta(),.05);unstickEnemies();repairHealthBars();updateUtilityEffects();updateEnemyProjectiles(dt);updateMedPackPickups();update(dt);resolvePlayerCollision();renderer.render(scene,camera);} buildMap(); addMedPackPickups(); addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);});

// V0.3 / V0.4 compatibility layer: keeps the existing armory and combat code,
// while adding a mode-aware contract director and a richer enemy roster.
let activeMode='survival', modeWave=1, modeTimer=0, tutorialIndex=0, modeCompleteLock=false;
const modeDefs={
  survival:{name:'Survival',description:'Fight escalating waves and learn the enemy roster.',reward:90},
  hitman:{name:'Hitman',description:'Locate the marked target and eliminate them before the backup closes in.',reward:130},
  timed:{name:'Timed Contracts',description:'Defuse the time bomb by clearing the alley before it detonates.',reward:120}
};
const enemyRoster={
  rival:{name:'Rival Gangster',short:'Gangster',introduced:1,color:0x9c4038,hp:58,speed:1.02,damage:7,behavior:'melee',desc:'Basic melee rival.'},
  gunman:{name:'Rival Gunman',short:'Gunman',introduced:3,color:0x2d7fa0,hp:52,speed:.82,damage:6,behavior:'ranged',desc:'Keeps distance and fires from cover.'},
  enforcer:{name:'Gang Enforcer',short:'Enforcer',introduced:5,color:0x7c3f9c,hp:145,speed:.7,damage:15,behavior:'tank',desc:'Slow, armored, and hits hard.'},
  officer:{name:'Police Officer',short:'Officer',introduced:7,color:0x3858a8,hp:72,speed:.92,damage:7,behavior:'ranged',desc:'Steady law-enforcement shooter.'},
  detective:{name:'Detective',short:'Detective',introduced:9,color:0x50616b,hp:88,speed:1.0,damage:9,behavior:'ranged',desc:'Accurate, alert, and harder to flank.'},
  tactical:{name:'Tactical Officer',short:'Tactical',introduced:11,color:0x35433d,hp:190,speed:.64,damage:18,behavior:'tank',desc:'Heavy armor and high health.'},
  hitman:{name:'Rival Hitman',short:'Hitman',introduced:13,color:0xb34732,hp:78,speed:1.38,damage:12,behavior:'flanker',desc:'Fast and aggressive, with sharp strafes.'},
  federal:{name:'Federal Agent',short:'Federal',introduced:16,color:0x3d3d45,hp:125,speed:1.12,damage:11,behavior:'ranged',desc:'Elite law enforcement with strong aim.'},
  boss:{name:'Rival Crime Boss',short:'Crime Boss',introduced:20,color:0xa56b26,hp:420,speed:.78,damage:24,behavior:'boss',desc:'A powerful boss with backup instincts.'}
};
function rosterForWave(wave){return Object.keys(enemyRoster).filter(id=>enemyRoster[id].introduced<=wave);}
function chooseEnemyType(wave,boss=false){if(boss)return 'boss';const pool=rosterForWave(wave);const liveRanged=enemies.filter(e=>!e.dead&&e.aiKind==='ranged').length;const easy=difficulty.enemyHealth<=45;const rangedCap=easy?1:(wave<7?1:Math.min(2,1+Math.floor(wave/10)));let choice=pool[Math.floor(Math.random()*pool.length)]||'rival';if(enemyRoster[choice]?.behavior==='ranged'&&liveRanged>=rangedCap){const safer=pool.filter(id=>enemyRoster[id].behavior!=='ranged');choice=safer[Math.floor(Math.random()*safer.length)]||'rival';}return choice;}
function makeEnemyHat(g,type,mat){const e=enemyRoster[type];const hatColor=type==='officer'||type==='detective'||type==='tactical'||type==='federal'?0x202b4b:e.color;const brim=new THREE.Mesh(new THREE.CylinderGeometry(.34,.34,.055,8),new THREE.MeshStandardMaterial({color:hatColor,roughness:.8}));brim.position.y=1.75;const crown=new THREE.Mesh(new THREE.CylinderGeometry(.25,.3,.2,8),brim.material);crown.position.y=1.88;g.add(brim,crown);return [brim,crown];}
function makeEnemyLabel(text,color){const c=document.createElement('canvas');c.width=512;c.height=64;const ctx=c.getContext('2d');ctx.fillStyle='rgba(5,8,9,.82)';ctx.fillRect(4,5,504,54);ctx.strokeStyle='#'+color.toString(16).padStart(6,'0');ctx.lineWidth=3;ctx.strokeRect(4,5,504,54);ctx.fillStyle='#f3f0df';ctx.font='bold 27px Arial';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(text.toUpperCase(),256,32);const s=new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.CanvasTexture(c),transparent:true,depthTest:false,depthWrite:false}));s.scale.set(2.2,.28,1);s.position.y=2.5;s.renderOrder=21;return s;}
function spawnEnemy(x,z,type){
  type=type||chooseEnemyType(modeWave);const spec=enemyRoster[type]||enemyRoster.rival;const g=new THREE.Group();g.position.set(x,0,z);
  const bodyMat=new THREE.MeshStandardMaterial({color:spec.color,roughness:.82});const body=new THREE.Mesh(new THREE.BoxGeometry((type==='boss'||spec.behavior==='tank')?.92:.66,1.05,.46),bodyMat);body.position.y=.7;
  const head=new THREE.Mesh(new THREE.BoxGeometry(.45,.45,.45),mats.skin);head.position.y=1.48;body.userData.hitPart='body';head.userData.hitPart='head';
  const arm1=boxPart(.16,.75,.16,bodyMat,-.47,.75,0),arm2=boxPart(.16,.75,.16,bodyMat,.47,.75,0);g.add(body,head,arm1,arm2);
  const legsMat=new THREE.MeshStandardMaterial({color:type==='officer'||type==='detective'||type==='federal'?0x1b2435:0x17191d,roughness:.9});const leg1=boxPart(.2,.7,.2,legsMat,-.18,.05,0),leg2=boxPart(.2,.7,.2,legsMat,.18,.05,0);g.add(leg1,leg2);
  const hat=makeEnemyHat(g,type,bodyMat);const enemyGun=spec.behavior==='ranged'?new THREE.Mesh(new THREE.BoxGeometry(.1,.1,.48),new THREE.MeshStandardMaterial({color:0x17191b,metalness:.45})):null;if(enemyGun){enemyGun.position.set(.5,.72,-.28);enemyGun.rotation.x=-.08;g.add(enemyGun);}if(type==='boss'){const coat=new THREE.Mesh(new THREE.BoxGeometry(1.12,.12,.56),new THREE.MeshStandardMaterial({color:0xd3a54b,metalness:.2}));coat.position.y=1.28;g.add(coat);}
  const healthUI=new THREE.Group();const barBack=new THREE.Sprite(new THREE.SpriteMaterial({color:0x180f10,depthTest:false,depthWrite:false}));barBack.scale.set(type==='boss'?1.45:1,.1,1);const barFill=new THREE.Sprite(new THREE.SpriteMaterial({color:spec.color,depthTest:false,depthWrite:false}));barFill.scale.set(type==='boss'?1.35:.9,.06,1);barFill.position.x=type==='boss'?-.675:-.45;healthUI.add(barBack,barFill);healthUI.position.y=type==='boss'?2.35:2.12;g.add(healthUI);const enemyLabel=makeEnemyLabel(spec.name,spec.color);enemyLabel.position.y=type==='boss'?2.75:2.5;g.add(enemyLabel);scene.add(g);
  const maxHealth=spec.hp*(1+Math.max(0,modeWave-1)*.045)*(difficulty.enemyHealth/60);const e={group:g,type:spec.behavior==='tank'?'tank':spec.behavior==='flanker'?'rusher':'flanker',aiKind:spec.behavior,role:type,displayName:spec.name,body,head,arm1,arm2,enemyGun,health:maxHealth,maxHealth,healthFill:barFill,healthUI,critSprite:null,critStart:0,attackAt:performance.now()+700+Math.random()*900,swingUntil:0,hitUntil:0,hitWave:0,dead:false,phase:Math.random()*6.28,jumpVel:0,nextJump:performance.now()+1400+Math.random()*1500,dodgeDir:Math.random()<.5?-1:1,dodgeUntil:0,nextDodge:performance.now()+500+Math.random()*1200,nextShot:performance.now()+1400+Math.random()*1600,bodyMat,legsMat,hat,visuals:[body,arm1,arm2,leg1,leg2],spec};enemies.push(e);
}
function addNeighborhoodDecor(){
  const sidewalk=new THREE.MeshStandardMaterial({color:0x4a5050,roughness:1});box(2.2,.12,74,sidewalk,-11.5,.03,-12);box(2.2,.12,74,sidewalk,11.5,.03,-12);
  [[-10.2,18],[-10.2,-5],[-10.2,-29],[10.2,7],[10.2,-17],[10.2,-41]].forEach(([x,z])=>{const pole=box(.09,3.2,.09,new THREE.MeshStandardMaterial({color:0x1d2527,metalness:.4}),x,1.6,z);const lamp=new THREE.PointLight(x<0?0xffb15a:0x7eb8c8,3.5,7,2);lamp.position.set(x,3.35,z);scene.add(lamp);box(.42,.08,.18,new THREE.MeshBasicMaterial({color:x<0?0xffc56b:0x8ed9e8}),x,3.22,z);});
}
function modeMenuCard(id){const m=modeDefs[id];return `<article class="weapon-card mode-card ${activeMode===id?'selected':''}" data-mode="${id}"><div class="slot-label">CONTRACT TYPE</div><h3>${m.name}</h3><p>${m.description}</p><div class="mode-reward">BASE PAY $${m.reward}</div></article>`;}
function renderModeMenu(){document.querySelector('#modes-content').innerHTML=`<div class="money-display">SELECT A CONTRACT TYPE</div><div class="armory-grid">${Object.keys(modeDefs).map(modeMenuCard).join('')}</div>`;document.querySelectorAll('[data-mode]').forEach(card=>card.onclick=()=>{activeMode=card.dataset.mode;renderModeMenu();toast(`${modeDefs[activeMode].name} selected`);});}
const tutorialLessons=[['MOVE','WASD moves through the neighborhood. Hold SHIFT to sprint. SPACE jumps. Mouse-look is enabled after you press play.'],['MELEE','Press 1 for the knife. LMB performs a sweeping slash; RMB performs a slower, higher-damage jab.'],['GUNS','Press 2 for your gun. LMB fires, R reloads, and headshots deal critical damage.'],['UTILITY','Press 3 for your utility. LMB uses first aid kits, adrenaline, Molotovs, or throwing knives.'],['CONTRACTS','Clear objectives, collect cash, and use the safehouse Loadout, Shop, and Inventory screens between contracts.']];
function renderTutorialMenu(){document.querySelector('#tutorial-content').innerHTML=`<div class="money-display">A SHORT FIELD GUIDE</div><div class="tutorial-step"><b>WHAT YOU WILL LEARN</b><p>Movement, combat, utilities, contracts, and the safehouse economy.</p></div><button class="primary-button" id="tutorial-start-button">Start tutorial</button>`;document.querySelector('#tutorial-start-button').onclick=()=>startTutorial();}
function renderMenu(name){document.querySelectorAll('.menu-content').forEach(el=>el.classList.add('hidden'));const content=document.querySelector(`#${name}-content`);if(content)content.classList.remove('hidden');document.querySelector('#menu-panel-title').textContent=name==='modes'?'Game Modes':name==='tutorial'?'Tutorial':name[0].toUpperCase()+name.slice(1);document.querySelector('#menu-panel').classList.remove('hidden');document.querySelector('#start-screen').classList.add('menu-dim');if(name==='loadout')renderLoadout();if(name==='shop')renderShop();if(name==='inventory')renderInventory();if(name==='modes')renderModeMenu();if(name==='tutorial')renderTutorialMenu();}
function updateModeHUD(){const mode=modeDefs[activeMode];const modeEl=document.querySelector('#mode-value');if(modeEl)modeEl.textContent=mode.name.toUpperCase();const wavePanel=document.querySelector('#wave-panel');if(!wavePanel)return;wavePanel.classList.toggle('hidden',activeMode!=='survival');if(activeMode==='survival'){const types=rosterForWave(modeWave).map(id=>enemyRoster[id].short).join(' / ');document.querySelector('#wave-title').textContent=`WAVE ${modeWave}`;document.querySelector('#wave-upcoming').textContent=`AVAILABLE: ${types}`;const remaining={};enemies.forEach(e=>{if(!e.dead)remaining[e.role]=(remaining[e.role]||0)+1;});document.querySelector('#wave-remaining').textContent='ON STREET: '+(Object.entries(remaining).map(([id,n])=>`${n} ${enemyRoster[id]?.short||id}`).join(' / ')||'CLEAR');}}
function modeObjective(){const easy=difficulty.enemyHealth<=45;if(activeMode==='tutorial')return 2;if(activeMode==='survival')return Math.min(easy?3:5,1+Math.ceil(modeWave*(easy?.35:.5)));if(activeMode==='hitman')return easy?2:3;if(activeMode==='boss')return 1;return activeMode==='timed'?(easy?2:3)+Math.floor(modeWave/3):2+Math.floor(contractIndex/3);}
function equipCurrentLoadout(){
  const slot=equippedSlot==='utility'||equippedSlot==='secondary'||equippedSlot==='primary'?equippedSlot:'primary';
  const fallback={primary:'knife',secondary:'pistol',utility:'medpack'};
  let id=loadout[slot];
  if(!weaponDefs[id]||weaponDefs[id].slot!==slot||!ownedWeapons[id]){id=fallback[slot];loadout[slot]=id;}
  equipWeapon(id);
}
function beginContract(){const level=contractIndex+1;const count=modeObjective();pistolUnlocked=level>=5;targetCount=count;defeated=0;modeCompleteLock=false;player.health=100;player.stamina=100;modeTimer=activeMode==='timed'?45+modeWave*5:0;reloading=false;clearEnemies();equipCurrentLoadout();document.querySelector('#contract-number').textContent=String(level).padStart(2,'0');document.querySelector('#level-value').textContent=level;document.querySelector('#contract-title').textContent=activeMode==='survival'?`Survive wave ${modeWave}`:modeDefs[activeMode].name;document.querySelector('#checkpoint-status').textContent=level%3===0?'CHECKPOINT REACHED':'NEXT CHECKPOINT '+(3-(level%3));document.querySelector('#weapon-status').textContent=level>=5?'RUSTY PISTOL AVAILABLE // KNIFE REMAINS PRIMARY':'KNIFE // READY';const spots=[[-8,-5],[8,-11],[-5,-19],[5,-28],[-8,-38],[8,-44],[0,-33],[-4,-46]];for(let i=0;i<count;i++){let role=activeMode==='boss'&&i===count-1?'boss':chooseEnemyType(activeMode==='survival'?modeWave:Math.max(level,1));if(activeMode==='hitman'&&i===0)role=chooseEnemyType(Math.max(9,level));spawnEnemy(...spots[i%spots.length],role);if(activeMode==='hitman'&&i===0){enemies[enemies.length-1].isTarget=true;enemies[enemies.length-1].healthUI.scale.setScalar(1.35);toast('TARGET MARKED // FIND THE RED TAG');}}updateModeHUD();updateHUD();toast(activeMode==='survival'?`Wave ${modeWave} // ${count} hostiles`:modeDefs[activeMode].name+' // contract active');}
function startGame(){started=true;paused=false;player.dead=false;camera.position.set(0,1.65,8);player.yaw=0;player.pitch=0;camera.rotation.set(0,0,0);document.querySelector('#start-screen').classList.add('hidden');document.querySelector('#menu-panel').classList.add('hidden');document.querySelector('#complete-screen').classList.add('hidden');document.querySelector('#pause-screen').classList.add('hidden');document.querySelector('#death-screen').classList.add('hidden');document.querySelector('#tutorial-screen').classList.add('hidden');document.querySelector('#hud').classList.remove('hidden');beginContract();lockGame();}
function completeContract(){if(!started||modeCompleteLock)return;modeCompleteLock=true;const reward=modeDefs[activeMode].reward+(activeMode==='survival'?modeWave*20:targetCount*8);money+=reward;saveArmory();updateHUD();toast(`CONTRACT PAID // +$${reward}`);document.exitPointerLock?.();document.querySelector('#complete-screen').classList.remove('hidden');document.querySelector('#hud').classList.add('hidden');document.querySelector('#completion-copy').textContent=`${modeDefs[activeMode].name} complete. $${reward} added to the family account.`;document.querySelector('#next-button').textContent=activeMode==='survival'?'Start next wave':'Start another contract';started=false;}
function startTutorial(){tutorialIndex=0;document.querySelector('#start-screen').classList.add('hidden');document.querySelector('#menu-panel').classList.add('hidden');document.querySelector('#tutorial-screen').classList.remove('hidden');document.querySelector('#tutorial-step').innerHTML=`<b>${tutorialLessons[0][0]}</b><p>${tutorialLessons[0][1]}</p>`;}
function advanceTutorial(){tutorialIndex++;if(tutorialIndex>=tutorialLessons.length){document.querySelector('#tutorial-screen').classList.add('hidden');activeMode='survival';startGame();return;}document.querySelector('#tutorial-step').innerHTML=`<b>${tutorialLessons[tutorialIndex][0]}</b><p>${tutorialLessons[tutorialIndex][1]}</p>`;document.querySelector('#tutorial-next').textContent=tutorialIndex===tutorialLessons.length-1?'Start the streets':'Next lesson';}
function steerEnemyAroundObstacle(e,to,dt){const desired=to.clone().setY(0).normalize();const ahead=e.group.position.clone().addScaledVector(desired,.22);if(!blockedAt(ahead.x,ahead.z,.42))return;const side=new THREE.Vector3(-desired.z,0,desired.x).multiplyScalar(e.dodgeDir);const options=[side,side.clone().negate(),desired.clone().negate()];for(const option of options){const step=e.group.position.clone().addScaledVector(option,.35);if(!blockedAt(step.x,step.z,.42)){e.group.position.x=step.x;e.group.position.z=step.z;return;}}}
function enemyFireFeedback(e,willHit){const start=e.group.localToWorld(new THREE.Vector3(.5,.72,-.52));const target=camera.position.clone();target.y-=.12;const travel=target.clone().sub(start);const distance=travel.length();const velocity=travel.normalize().multiplyScalar(34);const tracerGeo=new THREE.BufferGeometry().setFromPoints([start,target]);const tracer=new THREE.Line(tracerGeo,new THREE.LineBasicMaterial({color:0xffc857,transparent:true,opacity:.95}));scene.add(tracer);setTimeout(()=>{scene.remove(tracer);tracerGeo.dispose();tracer.material.dispose();},150);const bullet=new THREE.Mesh(new THREE.SphereGeometry(.055,6,4),new THREE.MeshBasicMaterial({color:0xffe09a}));bullet.position.copy(start);scene.add(bullet);const flash=new THREE.Mesh(new THREE.SphereGeometry(.13,6,4),new THREE.MeshBasicMaterial({color:0xffb52e,transparent:true,opacity:.9}));flash.position.copy(start);scene.add(flash);setTimeout(()=>{scene.remove(flash);flash.geometry.dispose();flash.material.dispose();},90);enemyProjectiles.push({mesh:bullet,velocity,life:distance/34,damage:willHit?e.spec.damage*.3:0});}
function updateEnemyProjectiles(dt){for(let i=enemyProjectiles.length-1;i>=0;i--){const p=enemyProjectiles[i];p.mesh.position.addScaledVector(p.velocity,dt);p.life-=dt;if(p.life<=0){if(p.damage)takeDamage(p.damage);scene.remove(p.mesh);p.mesh.geometry.dispose();p.mesh.material.dispose();enemyProjectiles.splice(i,1);}}}
function setAiming(value){aiming=Boolean(value&&started&&!paused&&equippedSlot==='secondary'&&weaponMode!=='knife');const overlay=document.querySelector('#scope-overlay');if(overlay)overlay.classList.toggle('hidden',!aiming);const crosshair=document.querySelector('#crosshair');if(crosshair)crosshair.classList.toggle('hidden',aiming);}
function updateAimCamera(dt){camera.fov=THREE.MathUtils.damp(camera.fov,aiming?(weaponMode==='sniper'?28:48):75,14,dt);camera.updateProjectionMatrix();}
function updateModeAI(dt){const now=performance.now();for(const e of enemies){if(e.dead)continue;const to=camera.position.clone().sub(e.group.position);to.y=0;const dist=to.length();steerEnemyAroundObstacle(e,to,dt);if(e.aiKind==='ranged'){e.attackAt=Infinity;const desiredRange=e.role==='federal'?11:e.role==='detective'?10:9;if(dist<desiredRange){const away=to.clone().normalize().negate().multiplyScalar(dt*(e.role==='federal'?1.7:1.3));const nx=e.group.position.x+away.x,nz=e.group.position.z+away.z;if(!blockedAt(nx,nz,.42)){e.group.position.x=nx;e.group.position.z=nz;}}else if(dist<7){const side=new THREE.Vector3(-to.z,0,to.x).normalize().multiplyScalar(e.dodgeDir*dt*1.8);const nx=e.group.position.x+side.x,nz=e.group.position.z+side.z;if(!blockedAt(nx,nz,.42)){e.group.position.x=nx;e.group.position.z=nz;}}if(now>e.nextShot&&dist<22){const shotDelay=e.role==='federal'?4200:e.role==='detective'?3800:e.role==='officer'?3400:3000;e.nextShot=now+shotDelay+Math.random()*900;e.swingUntil=now+300;enemyFireFeedback(e,Math.random()<.38);}}else if(e.aiKind==='flanker'){if(now>e.nextDodge){e.dodgeDir=Math.random()<.5?-1:1;e.nextDodge=now+700+Math.random()*900;}const side=new THREE.Vector3(-to.z,0,to.x).normalize().multiplyScalar(e.dodgeDir*dt*(e.role==='hitman'?2.2:1.15));const nx=e.group.position.x+side.x,nz=e.group.position.z+side.z;if(!blockedAt(nx,nz,.42)){e.group.position.x=nx;e.group.position.z=nz;}}if(e.bodyMat){e.body.material=e.bodyMat;e.arm1.material=e.bodyMat;e.arm2.material=e.bodyMat;}if(e.legsMat)e.group.children.filter(child=>child.position.y<.4).forEach(child=>child.material=e.legsMat);}
  for(const e of enemies){if(e.isTarget&&!e.dead){e.healthUI.children.forEach(s=>{if(s.material)s.material.color.set(0xffd34f);});}}if(defeated>=targetCount)completeContract();updateModeHUD();
}
function updateModeClock(dt){if(!started||activeMode!=='timed')return;modeTimer-=dt;const title=document.querySelector('#contract-title');if(title)title.textContent=`TIME BOMB // ${Math.max(0,Math.ceil(modeTimer))}s`;if(modeTimer<=0&&!modeCompleteLock){toast('TIME BOMB DETONATED // CONTRACT FAILED');player.dead=true;started=false;document.exitPointerLock?.();document.querySelector('#hud').classList.add('hidden');document.querySelector('#death-screen').classList.remove('hidden');}}
let frameFaultShown=false;
function loop(){
  requestAnimationFrame(loop);
  const dt=Math.min(clock.getDelta(),.05);
  const safeStep=(name,fn)=>{try{fn();}catch(error){console.error(`Ledger ${name} failed:`,error);if(!frameFaultShown){frameFaultShown=true;toast(`SYSTEM RECOVERED // ${name.toUpperCase()}`);}}};
  safeStep('collisions',()=>unstickEnemies());
  safeStep('health bars',()=>repairHealthBars());
  safeStep('utilities',()=>updateUtilityEffects());
  safeStep('enemy projectiles',()=>updateEnemyProjectiles(dt));
  safeStep('med packs',()=>updateMedPackPickups());
  safeStep('aim camera',()=>updateAimCamera(dt));
  safeStep('player combat',()=>update(dt));
  safeStep('enemy movement',()=>updateModeAI(dt));
  safeStep('neutral npcs',()=>maintainNeutralNPCs(dt));
  safeStep('contract clock',()=>updateModeClock(dt));
  safeStep('player collision',()=>resolvePlayerCollision());
  safeStep('render',()=>{renderer.setViewport(0,0,renderer.domElement.width,renderer.domElement.height);renderer.clear(true,true,true);renderer.render(scene,camera);});
}
scene.background=new THREE.Color(0x406b78);scene.fog=new THREE.Fog(0x406b78,22,58);scene.add(new THREE.AmbientLight(0x9eb9bd,1.8));
addNeighborhoodDecor();
document.querySelectorAll('.menu-button').forEach(btn=>btn.onclick=()=>renderMenu(btn.dataset.menu));document.querySelector('#menu-close').onclick=closeMenu;
document.querySelector('#play-button').onclick=()=>{const d=document.querySelector('#difficulty-select').value;difficulty=d==='easy'?{enemySpeed:2.4,enemyDamage:3,enemyHealth:32,countBonus:0}:d==='hit-squad'?{enemySpeed:6.5,enemyDamage:13,enemyHealth:78,countBonus:2}:{enemySpeed:3.5,enemyDamage:5,enemyHealth:45,countBonus:0};startGame();};
document.querySelector('#next-button').onclick=()=>{if(activeMode==='survival')modeWave++;else contractIndex++;startGame();};document.querySelector('#tutorial-next').onclick=advanceTutorial;document.querySelector('#tutorial-skip').onclick=()=>{document.querySelector('#tutorial-screen').classList.add('hidden');activeMode='survival';startGame();};

function reloadPistol(){const def=weaponDefs[weaponMode];if(!def||def.slot==='melee'||reloading)return;const state=ammoState[weaponMode]||(ammoState[weaponMode]={ammo:def.magazine,reserve:def.reserve});ammo=state.ammo;reserveAmmo=state.reserve;if(state.ammo>=def.magazine||state.reserve<=0){if(state.reserve<=0)toast('No reserve ammo');return;}reloading=true;toast('Reloading '+def.name);updateHUD();setTimeout(()=>{const load=Math.min(def.magazine-state.ammo,state.reserve);state.ammo+=load;state.reserve-=load;ammo=state.ammo;reserveAmmo=state.reserve;reloading=false;saveArmory();updateHUD();toast(`${def.name} ready`);},def.reload||900);}
function fireSelectedGun(){const now=performance.now(),def=weaponDefs[weaponMode];if(!def||def.slot==='melee'||reloading||now<pistolCooldown)return;const state=ammoState[weaponMode]||(ammoState[weaponMode]={ammo:def.magazine,reserve:def.reserve});ammo=state.ammo;reserveAmmo=state.reserve;if(state.ammo<=0){reloadPistol();return;}pistolCooldown=now+def.fireRate;state.ammo--;ammo=state.ammo;shotWeapon=weaponMode;const gun=weaponModels[weaponMode]||pistol;gun.visible=true;gun.rotation.x=-.28;gun.position.z=-.61;if(gun.userData.flash){gun.userData.flash.visible=true;setTimeout(()=>gun.userData.flash.visible=false,70);}setTimeout(()=>{gun.rotation.x=-.15;gun.position.z=-.68;},120);sound(weaponMode==='shotgun'?'hit':'swing');hitScan('pistol');saveArmory();updateHUD();}
function firePistol(){fireSelectedGun();}
function equipWeapon(id){const def=weaponDefs[id];if(!def||!ownedWeapons[id]){toast('Item not owned');return;}if(def.slot==='utility'){equippedSlot='utility';weaponMode='knife';knife.visible=false;Object.values(weaponModels).forEach(model=>model.visible=false);updateHUD();return;}equippedSlot=def.slot;weaponMode=id;knife.visible=id==='knife';Object.values(weaponModels).forEach(model=>model.visible=false);if(id!=='knife'&&weaponModels[id])weaponModels[id].visible=true;if(id!=='knife'){const state=ammoState[id]||(ammoState[id]={ammo:def.magazine,reserve:def.reserve});ammo=state.ammo;reserveAmmo=state.reserve;}updateHUD();saveArmory();}
function selectSlot(slot){const id=loadout[slot];if(!id||!ownedWeapons[id]){toast('Slot is empty');return;}equipWeapon(id);toast(`${weaponDefs[id].name} ready`);}
loop();

modeDefs.tutorial={name:'Tutorial',description:'A guided safehouse lesson with two practice rivals.',reward:30};
delete modeDefs.boss;
let tutorialPractice=false;
const tutorialGuide=[
  ['WELCOME TO THE FAMILY','This short lesson teaches the controls used in every contract. Press NEXT LESSON to continue.'],
  ['MOVE','WASD moves. SHIFT sprints while stamina lasts. SPACE jumps. Click PLAY at the end to enter the practice alley.'],
  ['MELEE','Press 1 for the knife. LMB slashes in a wide arc. RMB performs a slower, stronger jab.'],
  ['GUNS','Press 2 for your gun. LMB fires. R reloads. Aim at an enemy head for a critical hit.'],
  ['UTILITY','Press 3 for your utility. LMB uses first aid kits, smoke, flashbangs, or adrenaline shots.'],
  ['SAFEHOUSE','Contracts pay cash. Use Loadout to equip owned items, Shop to buy them, and Inventory to review them.']
];
function renderTutorialMenu(){document.querySelector('#tutorial-content').innerHTML=`<div class="money-display">FIELD TRAINING // 6 LESSONS</div><div class="tutorial-step"><b>LEARN THE STREET ROUTINE</b><p>Complete the lessons, then clear two weak practice rivals. You can skip directly to the alley at any time.</p></div><button class="primary-button" id="tutorial-start-button">Begin lessons</button>`;document.querySelector('#tutorial-start-button').onclick=startTutorial;}
function startTutorial(){tutorialIndex=0;document.querySelector('#start-screen').classList.add('hidden');document.querySelector('#menu-panel').classList.add('hidden');document.querySelector('#tutorial-screen').classList.remove('hidden');document.querySelector('#tutorial-step').innerHTML=`<span class="eyebrow">LESSON 1 / ${tutorialGuide.length}</span><h3>${tutorialGuide[0][0]}</h3><p>${tutorialGuide[0][1]}</p>`;document.querySelector('#tutorial-next').textContent='Next lesson';}
function advanceTutorial(){tutorialIndex++;if(tutorialIndex>=tutorialGuide.length){tutorialPractice=true;activeMode='tutorial';document.querySelector('#tutorial-screen').classList.add('hidden');startGame();return;}document.querySelector('#tutorial-step').innerHTML=`<span class="eyebrow">LESSON ${tutorialIndex+1} / ${tutorialGuide.length}</span><h3>${tutorialGuide[tutorialIndex][0]}</h3><p>${tutorialGuide[tutorialIndex][1]}</p>`;document.querySelector('#tutorial-next').textContent=tutorialIndex===tutorialGuide.length-1?'Enter practice alley':'Next lesson';}
function skipTutorial(){tutorialPractice=true;activeMode='tutorial';document.querySelector('#tutorial-screen').classList.add('hidden');startGame();}
function modeObjective(){const easy=difficulty.enemyHealth<=45;if(activeMode==='tutorial')return 2;if(activeMode==='survival')return Math.min(easy?3:5,1+Math.ceil(modeWave*(easy?.35:.5)));if(activeMode==='hitman')return easy?2:3;if(activeMode==='boss')return 1;return activeMode==='timed'?(easy?2:3)+Math.floor(modeWave/3):2+Math.floor(contractIndex/3);}
function beginContract(){const level=contractIndex+1;const count=modeObjective();pistolUnlocked=level>=5;targetCount=count;defeated=0;modeCompleteLock=false;player.health=100;player.stamina=100;modeTimer=activeMode==='timed'?45+modeWave*5:0;reloading=false;clearEnemies();equipCurrentLoadout();document.querySelector('#contract-number').textContent=String(level).padStart(2,'0');document.querySelector('#level-value').textContent=level;document.querySelector('#contract-title').textContent=activeMode==='survival'?`Survive wave ${modeWave}`:activeMode==='tutorial'?'Practice alley':modeDefs[activeMode].name;document.querySelector('#checkpoint-status').textContent=activeMode==='tutorial'?'TRAINING':'NEXT CHECKPOINT '+(3-(level%3));document.querySelector('#weapon-status').textContent=activeMode==='tutorial'?'PRACTICE LOADOUT // NO PENALTY':level>=5?'RUSTY PISTOL AVAILABLE // KNIFE REMAINS PRIMARY':'KNIFE // READY';const spots=[[-7,-8],[7,-14],[-5,-22],[5,-30],[-7,-38],[7,-45],[0,-34],[-4,-46]];for(let i=0;i<count;i++){let role=activeMode==='tutorial'?'rival':activeMode==='boss'&&i===count-1?'boss':activeMode==='survival'&&modeWave>=20&&i===count-1?'boss':chooseEnemyType(activeMode==='survival'?modeWave:Math.max(level,1));spawnEnemy(...spots[i%spots.length],role);}updateModeHUD();updateHUD();toast(activeMode==='tutorial'?'PRACTICE ALLEY // CLEAR TWO RIVALS':activeMode==='survival'?`Wave ${modeWave} // ${count} hostiles`:modeDefs[activeMode].name+' // contract active');}
function completeContract(){if(!started||modeCompleteLock)return;modeCompleteLock=true;const reward=modeDefs[activeMode].reward+(activeMode==='survival'?modeWave*20:targetCount*8);money+=reward;saveArmory();updateHUD();document.exitPointerLock?.();document.querySelector('#complete-screen').classList.remove('hidden');document.querySelector('#hud').classList.add('hidden');document.querySelector('#completion-copy').textContent=activeMode==='tutorial'?`Practice complete. You earned $${reward}. You are ready for a live contract.`:`${modeDefs[activeMode].name} complete. $${reward} added to the family account.`;document.querySelector('#next-button').textContent=activeMode==='tutorial'?'Return to safehouse':activeMode==='survival'?'Start next wave':'Start another contract';started=false;}
function updateModeHUD(){const mode=modeDefs[activeMode]||modeDefs.survival;const modeEl=document.querySelector('#mode-value');if(modeEl)modeEl.textContent=mode.name.toUpperCase();const wavePanel=document.querySelector('#wave-panel');if(!wavePanel)return;wavePanel.classList.toggle('hidden',activeMode!=='survival');if(activeMode==='survival'){const available=rosterForWave(modeWave);document.querySelector('#wave-title').textContent=`WAVE ${modeWave}`;document.querySelector('#wave-upcoming').textContent='AVAILABLE: '+available.map(id=>`${enemyRoster[id].short} x${id==='rival'?Math.max(1,Math.ceil(targetCount*.35)):1}`).join(' / ');const remaining={};enemies.forEach(e=>{if(!e.dead)remaining[e.role]=(remaining[e.role]||0)+1;});document.querySelector('#wave-remaining').textContent='ON STREET: '+(Object.entries(remaining).map(([id,n])=>`${n} ${enemyRoster[id]?.short||id}`).join(' / ')||'CLEAR');}}
document.querySelector('#tutorial-skip').onclick=skipTutorial;document.querySelector('#next-button').onclick=()=>{if(activeMode==='tutorial'){tutorialPractice=false;activeMode='survival';document.querySelector('#complete-screen').classList.add('hidden');exitToMenu();return;}if(activeMode==='survival')modeWave++;else contractIndex++;startGame();};

function maintainNeutralNPCs(dt){if(activeMode!=='hitman')return;for(const e of enemies){if(!e.friendly||e.aggro||e.dead)continue;const away=e.group.position.clone().sub(camera.position);away.y=0;const d=away.length();if(d<3.2&&d>.01){away.normalize();e.group.position.addScaledVector(away,dt*4.5);}e.group.position.x+=Math.cos(performance.now()*.001+e.phase)*dt*.8;e.group.position.z+=Math.sin(performance.now()*.0012+e.phase)*dt*.8;e.group.rotation.y+=dt*.35;}}
function beginContract(){const level=contractIndex+1;const hitmanMode=activeMode==='hitman';const count=hitmanMode?6:modeObjective();pistolUnlocked=level>=5;targetCount=hitmanMode?1:count;defeated=0;modeCompleteLock=false;if(player.health<=0)player.health=100;player.stamina=100;modeTimer=activeMode==='timed'?45+modeWave*5:0;reloading=false;resetRoundResources();clearEnemies();if(hitmanMode){equippedSlot='secondary';weaponMode='sniper';knife.visible=false;medPackModel.visible=false;Object.values(weaponModels).forEach(model=>model.visible=false);weaponModels.sniper.visible=true;const state=ammoState.sniper||(ammoState.sniper={ammo:5,reserve:15});ammo=state.ammo;reserveAmmo=state.reserve;}else{equipCurrentLoadout();}setAiming(false);document.querySelector('#contract-number').textContent=String(level).padStart(2,'0');document.querySelector('#level-value').textContent=level;document.querySelector('#contract-title').textContent=hitmanMode?'Find the hitman':activeMode==='survival'?`Survive wave ${modeWave}`:activeMode==='tutorial'?'Practice alley':modeDefs[activeMode].name;document.querySelector('#checkpoint-status').textContent=hitmanMode?'TARGET IN CROWD':activeMode==='tutorial'?'TRAINING':'NEXT CHECKPOINT '+(3-(level%3));document.querySelector('#weapon-status').textContent=hitmanMode?'CONTRACT SNIPER // HOLD RMB TO AIM':'KNIFE // READY';const spots=[[-7,-8],[7,-14],[-5,-22],[5,-30],[-7,-38],[7,-45],[0,-34],[-4,-46]];for(let i=0;i<count;i++){const role=hitmanMode?(i===0?'hitman':'rival'):activeMode==='tutorial'?'rival':activeMode==='boss'&&i===count-1?'boss':activeMode==='survival'&&modeWave>=20&&i===count-1?'boss':chooseEnemyType(activeMode==='survival'?modeWave:Math.max(level,1));spawnEnemy(...spots[i%spots.length],role);const e=enemies[enemies.length-1];if(hitmanMode&&i>0){e.friendly=true;e.aggro=false;e.type='neutral';e.aiKind='neutral';e.bodyMat.color.set(0x467b5c);e.arm1.material=e.bodyMat;e.arm2.material=e.bodyMat;e.healthUI.children.forEach(s=>{if(s.material)s.material.color.set(0x62c58c);});}if(hitmanMode&&i===0){e.isTarget=true;e.friendly=false;e.aggro=true;e.healthUI.scale.setScalar(1.35);toast('TARGET IN CROWD // CIVILIANS ARE NEUTRAL');}}updateModeHUD();updateHUD();toast(hitmanMode?'The hitman is hiding among the civilians':activeMode==='tutorial'?'PRACTICE ALLEY // CLEAR TWO RIVALS':activeMode==='survival'?`Wave ${modeWave} // ${count} hostiles`:modeDefs[activeMode].name+' // contract active');}
function hitScan(type){const origin=camera.getWorldPosition(new THREE.Vector3()),dir=new THREE.Vector3(0,0,-1).applyQuaternion(camera.quaternion),def=weaponDefs[shotWeapon]||weaponDefs.pistol,range=type==='pistol'?def.range:type==='jab'?3.45:3.0;let hits=[],end=origin.clone().add(dir.clone().multiplyScalar(range));if(type==='pistol'){const ray=new THREE.Raycaster(origin,dir,0,range),targets=[];for(const e of enemies){if(!e.dead)targets.push(e.body,e.head);}const hit=ray.intersectObjects(targets,false)[0];if(hit){const e=enemies.find(item=>item.body===hit.object||item.head===hit.object);if(e)hits=[{e,dist:hit.distance,headshot:hit.object===e.head}];end=hit.point.clone();}}else{for(const e of enemies){if(e.dead)continue;const body=e.group.position.clone().setY(1),to=body.sub(origin),dist=to.length();if(dist<range&&dir.dot(to.normalize())>.58)hits.push({e,dist,headshot:false});}hits.sort((a,b)=>a.dist-b.dist);}if(type==='pistol')bulletTracer(end);for(const hit of (type==='slash'?hits:hits.slice(0,1))){if(hit.e.friendly&&!hit.e.aggro){hit.e.friendly=false;hit.e.aggro=true;hit.e.type='rusher';hit.e.aiKind='flanker';hit.e.bodyMat.color.set(0xa94b36);toast('CIVILIAN AGGRO // WITNESS ATTACKED');}const damage=type==='pistol'?(hit.headshot?def.headDamage:def.damage):type==='jab'?52:28;hit.e.health-=damage;hit.e.hitUntil=performance.now()+260;hit.e.hitWave=performance.now();if(type==='pistol')impactMark(hit.e,hit.headshot);bloodBurst(hit.e,hit.headshot);if(type==='slash')showSlashStreak();if(hit.headshot){showCriticalHit();toast('CRITICAL HIT');}sound('hit');if(hit.e.health<=0){hit.e.dead=true;if(activeMode==='hitman'){if(hit.e.isTarget){defeated=1;toast('HITMAN DOWN');setTimeout(completeContract,500);}}else{defeated++;toast('Target handled');if(defeated>=targetCount)setTimeout(completeContract,500);}}}if(hits.length)updateHUD();}
addEventListener('mousedown',e=>{if(e.button===2&&started&&!paused){if(equippedSlot==='secondary'&&weaponMode!=='knife'){setAiming(weaponMode==='sniper'?!aiming:true);}else{attack('jab');}}});addEventListener('mouseup',e=>{if(e.button===2&&weaponMode!=='sniper')setAiming(false);});
function bulletTracer(point){const gun=weaponModels[shotWeapon]||pistol;const start=gun.localToWorld(new THREE.Vector3(0,.13,-.64));const geo=new THREE.BufferGeometry().setFromPoints([start,point]);const glow=new THREE.Line(geo,new THREE.LineBasicMaterial({color:0xffffff,transparent:true,opacity:1}));const coreGeo=new THREE.BufferGeometry().setFromPoints([start.clone().lerp(point,.08),point]);const core=new THREE.Line(coreGeo,new THREE.LineBasicMaterial({color:0xffb52e,transparent:true,opacity:1}));scene.add(glow,core);setTimeout(()=>{scene.remove(glow,core);geo.dispose();coreGeo.dispose();glow.material.dispose();core.material.dispose();},240);}
function setAiming(value){aiming=Boolean(value&&started&&!paused&&equippedSlot==='secondary'&&weaponMode!=='knife');const sniper=weaponMode==='sniper';const scope=document.querySelector('#scope-overlay');const irons=document.querySelector('#iron-sights');const crosshair=document.querySelector('#crosshair');if(scope)scope.classList.toggle('hidden',!aiming||!sniper);if(irons)irons.classList.toggle('hidden',!aiming||sniper);if(crosshair)crosshair.classList.toggle('hidden',aiming&&sniper);const gun=weaponModels[weaponMode];if(gun&&weaponMode!=='knife'){if(aiming&&!sniper){gun.position.set(.08,-.3,-.86);gun.rotation.set(-.05,0,0);}else{gun.position.set(.4,-.38,-.68);gun.rotation.set(-.15,-.22,.12);}}}
function sniperPenetrationScan(){const origin=camera.getWorldPosition(new THREE.Vector3()),dir=new THREE.Vector3(0,0,-1).applyQuaternion(camera.quaternion),def=weaponDefs.sniper,ray=new THREE.Raycaster(origin,dir,0,def.range),targets=[];for(const e of enemies){if(!e.dead)targets.push(e.body,e.head);}const intersections=ray.intersectObjects(targets,false),seen=new Set(),hits=[];for(const hit of intersections){const enemy=enemies.find(e=>e.body===hit.object||e.head===hit.object);if(enemy&&!seen.has(enemy)){seen.add(enemy);hits.push({e:enemy,headshot:hit.object===enemy.head,point:hit.point});if(hits.length>=4)break;}}const end=hits.length?hits[hits.length-1].point:origin.clone().add(dir.clone().multiplyScalar(def.range));bulletTracer(end);for(const hit of hits){if(hit.e.friendly&&!hit.e.aggro){hit.e.friendly=false;hit.e.aggro=true;hit.e.type='rusher';hit.e.aiKind='flanker';hit.e.bodyMat.color.set(0xa94b36);toast('CIVILIAN AGGRO // WITNESS ATTACKED');}const damage=hit.headshot?def.headDamage:def.damage;hit.e.health-=damage;hit.e.hitUntil=performance.now()+260;impactMark(hit.e,hit.headshot);bloodBurst(hit.e,hit.headshot);if(hit.headshot){showCriticalHit();toast('CRITICAL HIT');}sound('hit');if(hit.e.health<=0){hit.e.dead=true;if(activeMode==='hitman'){if(hit.e.isTarget){defeated=1;toast('HITMAN DOWN');setTimeout(completeContract,500);}}else{defeated++;toast('Target handled');if(defeated>=targetCount)setTimeout(completeContract,500);}}}if(hits.length)updateHUD();}
function fireSelectedGun(){const now=performance.now(),def=weaponDefs[weaponMode];if(!def||def.slot==='melee'||reloading||now<pistolCooldown)return;const state=ammoState[weaponMode]||(ammoState[weaponMode]={ammo:def.magazine,reserve:def.reserve});ammo=state.ammo;reserveAmmo=state.reserve;if(state.ammo<=0){reloadPistol();return;}pistolCooldown=now+def.fireRate;state.ammo--;ammo=state.ammo;shotWeapon=weaponMode;const gun=weaponModels[weaponMode]||pistol;gun.visible=true;gun.rotation.x=-.28;gun.position.z=-.61;if(gun.userData.flash){gun.userData.flash.visible=true;setTimeout(()=>gun.userData.flash.visible=false,70);}setTimeout(()=>{gun.rotation.x=-.15;gun.position.z=-.68;},120);sound(weaponMode==='shotgun'?'hit':'swing');if(weaponMode==='sniper')sniperPenetrationScan();else if(weaponMode==='shotgun'){for(let i=0;i<6;i++)hitScan('pistol');}else hitScan('pistol');saveArmory();updateHUD();}
const baseSpawnEnemy=spawnEnemy;spawnEnemy=function(...args){baseSpawnEnemy(...args);const e=enemies[enemies.length-1];e.aggro=false;e.aggroRange=20+Math.random()*8;e.home=e.group.position.clone();};
const baseModeAI=updateModeAI;updateModeAI=function(dt){const now=performance.now();for(const e of enemies){if(e.dead||e.friendly)continue;const d=e.group.position.distanceTo(camera.position);if(!e.aggro&&d<=e.aggroRange){e.aggro=true;toast(`${e.displayName||e.role} spotted you`);}if(!e.aggro&&e.home)e.group.position.copy(e.home);}baseModeAI(dt);for(const e of enemies){if(!e.dead&&!e.friendly&&!e.aggro&&e.home)e.group.position.copy(e.home);}};
const originalClamp=THREE.MathUtils.clamp;THREE.MathUtils.clamp=function(value,min,max){if(min===-11.8&&max===11.8){min=-69.5;max=69.5;}if(min===-48.4&&max===23.5){min=-89.5;max=39.5;}return originalClamp(value,min,max);};
const baseShotgunHitScan=hitScan;function hitScan(type){if(weaponMode!=='shotgun'||type!=='pistol')return baseShotgunHitScan(type);const origin=camera.getWorldPosition(new THREE.Vector3()),dir=new THREE.Vector3(0,0,-1).applyQuaternion(camera.quaternion),right=new THREE.Vector3(1,0,0).applyQuaternion(camera.quaternion),up=new THREE.Vector3(0,1,0).applyQuaternion(camera.quaternion),def=weaponDefs.shotgun;dir.addScaledVector(right,(Math.random()-.5)*.34);dir.addScaledVector(up,(Math.random()-.5)*.26).normalize();const ray=new THREE.Raycaster(origin,dir,0,def.range),targets=[];for(const e of enemies){if(!e.dead)targets.push(e.body,e.head);}const hit=ray.intersectObjects(targets,false)[0];const end=hit?hit.point.clone():origin.clone().add(dir.clone().multiplyScalar(def.range));bulletTracer(end);if(!hit)return;const enemy=enemies.find(e=>e.body===hit.object||e.head===hit.object);if(!enemy)return;const headshot=hit.object===enemy.head;enemy.health-=(headshot?def.headDamage:def.damage)/6;enemy.hitUntil=performance.now()+260;impactMark(enemy,headshot);bloodBurst(enemy,headshot);if(headshot){showCriticalHit();toast('CRITICAL HIT');}sound('hit');if(enemy.health<=0&&!enemy.dead){enemy.dead=true;if(activeMode==='hitman'){if(enemy.isTarget){defeated=1;setTimeout(completeContract,500);}}else{defeated++;if(defeated>=targetCount)setTimeout(completeContract,500);}}updateHUD();}
function repairEnemyLabels(){for(const e of enemies){const label=e.group.children.find(child=>child.isSprite&&child.position.y>2.3);if(!label)continue;if(!e.labelMaterial)e.labelMaterial=label.material;if(label.material!==e.labelMaterial)label.material=e.labelMaterial;label.material.depthTest=false;label.material.depthWrite=false;label.renderOrder=21;}}
const currentModeAI=updateModeAI;updateModeAI=function(dt){currentModeAI(dt);repairEnemyLabels();};
function reloadPistol(){const def=weaponDefs[weaponMode];if(!def||def.slot!=='secondary'||equippedSlot!=='secondary'||reloading)return;const state=ammoState[weaponMode]||(ammoState[weaponMode]={ammo:def.magazine,reserve:def.reserve});if(state.ammo>=def.magazine||state.reserve<=0)return;reloading=true;setAiming(false);toast('Reloading '+def.name);updateHUD();const gun=weaponModels[weaponMode];const start=performance.now(),duration=def.reload||900,baseY=gun?.position.y??-.38,baseZ=gun?.rotation.z??.12;function animateReload(){if(!reloading||!gun)return;const p=Math.min(1,(performance.now()-start)/duration);gun.rotation.z=baseZ+Math.sin(p*Math.PI)*1.25;gun.position.y=baseY-Math.sin(p*Math.PI)*.24;if(p<1)requestAnimationFrame(animateReload);}if(gun)requestAnimationFrame(animateReload);setTimeout(()=>{const load=Math.min(def.magazine-state.ammo,state.reserve);state.ammo+=load;state.reserve-=load;ammo=state.ammo;reserveAmmo=state.reserve;reloading=false;if(gun){gun.rotation.z=baseZ;gun.position.y=baseY;}saveArmory();updateHUD();toast(`${def.name} ready`);},duration);}
function attack(type){const now=performance.now();if(equippedSlot!=='primary'||weaponMode!=='knife'||!started||paused||player.dead||player.attackUntil>now||now<player.attackCooldown)return;player.attackType=type==='slash'?'slash':'jab';player.attackUntil=now+(type==='jab'?280:260);player.attackCooldown=now+(type==='jab'?600:260);sound('swing');}
Object.assign(weaponDefs,{switchblade:{name:'Switchblade',slot:'primary',price:180,damage:6,fireRate:110,range:2.9,description:'A lightning-fast blade that strikes twice per click, with low damage per hit.'},baseballbat:{name:'Baseball Bat',slot:'primary',price:320,damage:42,fireRate:480,range:4.8,description:'A broad sweeping swing that can hit several enemies.'},crowbar:{name:'Crowbar',slot:'primary',price:420,damage:86,fireRate:900,range:3.5,description:'Slow, heavy blunt damage for hard targets.'}});
function makeSwitchblade(){const g=new THREE.Group();const handleMat=new THREE.MeshStandardMaterial({color:0x171b20,metalness:.55,roughness:.28});const steel=new THREE.MeshStandardMaterial({color:0xd7e0e2,metalness:.9,roughness:.12});const brass=new THREE.MeshStandardMaterial({color:0xc39a4d,metalness:.75,roughness:.2});const handle=new THREE.Mesh(new THREE.BoxGeometry(.105,.48,.075),handleMat);handle.position.y=-.22;handle.rotation.z=-.02;const spine=new THREE.Mesh(new THREE.BoxGeometry(.025,.4,.09),new THREE.MeshStandardMaterial({color:0x56616a,metalness:.7,roughness:.25}));spine.position.set(.045,-.22,.01);const bolster=new THREE.Mesh(new THREE.BoxGeometry(.16,.075,.1),brass);bolster.position.y=.045;const blade=new THREE.Mesh(new THREE.BoxGeometry(.035,.72,.025),steel);blade.position.set(.01,.43,0);blade.rotation.z=-.1;const tip=new THREE.Mesh(new THREE.ConeGeometry(.038,.12,5),steel);tip.position.set(.018,.85,0);tip.rotation.z=-.1;const clip=new THREE.Mesh(new THREE.BoxGeometry(.018,.25,.055),brass);clip.position.set(-.065,-.24,.045);clip.rotation.z=.12;const button=new THREE.Mesh(new THREE.SphereGeometry(.027,8,6),brass);button.position.set(.075,-.04,-.045);g.add(handle,spine,bolster,blade,tip,clip,button);g.position.set(.38,-.38,-.68);g.rotation.set(-.35,-.25,.18);g.visible=false;camera.add(g);return g;}
function makeMeleeProp(kind){const g=new THREE.Group();if(kind==='baseballbat'){const handle=new THREE.Mesh(new THREE.CylinderGeometry(.075,.11,1.45,8),new THREE.MeshStandardMaterial({color:0x6f3d20,roughness:.85}));handle.rotation.z=-.18;handle.position.y=-.05;const cap=new THREE.Mesh(new THREE.CylinderGeometry(.13,.13,.08,8),new THREE.MeshStandardMaterial({color:0x222426,metalness:.4}));cap.rotation.z=-.18;cap.position.y=.67;g.add(handle,cap);g.position.set(.38,-.42,-.72);g.rotation.set(-.35,-.25,.5);}else{const shaft=new THREE.Mesh(new THREE.BoxGeometry(.1,.95,.1),new THREE.MeshStandardMaterial({color:kind==='crowbar'?0x596169:0x34383b,metalness:.7,roughness:.4}));shaft.position.y=-.05;const hook=new THREE.Mesh(new THREE.TorusGeometry(.16,.045,6,10,Math.PI),shaft.material);hook.rotation.z=Math.PI/2;hook.position.set(0,.47,0);g.add(shaft,hook);g.position.set(.38,-.4,-.68);g.rotation.set(-.35,-.25,.18);}g.visible=false;camera.add(g);return g;}
function makeBrassKnuckles(){const g=new THREE.Group();const brass=new THREE.MeshStandardMaterial({color:0xc08a32,metalness:.8,roughness:.24});const dark=new THREE.MeshStandardMaterial({color:0x272321,metalness:.35,roughness:.5});const palm=new THREE.Mesh(new THREE.BoxGeometry(.34,.22,.13),dark);palm.position.set(0,-.17,0);g.add(palm);for(let i=0;i<4;i++){const ring=new THREE.Mesh(new THREE.TorusGeometry(.065,.022,6,10),brass);ring.rotation.x=Math.PI/2;ring.position.set(-.12+i*.08,.02,-.005);g.add(ring);}const bar=new THREE.Mesh(new THREE.BoxGeometry(.34,.055,.08),brass);bar.position.set(0,-.045,0);g.add(bar);g.position.set(.38,-.4,-.7);g.rotation.set(-.35,-.25,.18);g.visible=false;camera.add(g);return g;}
const meleeModels={knife,switchblade:makeSwitchblade(),baseballbat:makeMeleeProp('baseballbat'),crowbar:makeMeleeProp('crowbar')};Object.values(meleeModels).forEach(model=>model.visible=false);meleeModels.knife.visible=true;
function setMeleeVisibility(id){Object.values(meleeModels).forEach(model=>model.visible=false);if(meleeModels[id])meleeModels[id].visible=true;}
function equipWeapon(id){const def=weaponDefs[id];if(!def||(!ownedWeapons[id]&&id!=='knife')){toast('Item not owned');return;}if(def.slot==='utility'){equippedSlot='utility';weaponMode='knife';setMeleeVisibility('knife');medPackModel.visible=id==='medpack';Object.values(weaponModels).forEach(model=>model.visible=false);setAiming(false);updateHUD();return;}equippedSlot=def.slot;weaponMode=id;medPackModel.visible=false;if(def.slot==='primary'){setMeleeVisibility(id);Object.values(weaponModels).forEach(model=>model.visible=false);}else{setMeleeVisibility('knife');Object.values(weaponModels).forEach(model=>model.visible=false);if(weaponModels[id])weaponModels[id].visible=true;const state=ammoState[id]||(ammoState[id]={ammo:def.magazine,reserve:def.reserve});ammo=state.ammo;reserveAmmo=state.reserve;}updateHUD();saveArmory();}
function attack(type){const now=performance.now();if(equippedSlot!=='primary'||!started||paused||player.dead||player.attackUntil>now||now<player.attackCooldown)return;const chosen=weaponMode==='knife'?(type==='slash'?'slash':'jab'):weaponMode==='baseballbat'||weaponMode==='switchblade'?'slash':'jab';player.attackType=chosen;const def=weaponDefs[weaponMode]||weaponDefs.knife;player.attackUntil=now+(weaponMode==='switchblade'?160:weaponMode==='baseballbat'?360:weaponMode==='crowbar'?520:280);player.attackCooldown=now+def.fireRate;sound('swing');}
function hitScan(type){if(equippedSlot!=='primary'||!['knife','switchblade','baseballbat','crowbar'].includes(weaponMode))return baseShotgunHitScan(type);const origin=camera.getWorldPosition(new THREE.Vector3()),dir=new THREE.Vector3(0,0,-1).applyQuaternion(camera.quaternion),def=weaponDefs[weaponMode],range=def.range,candidates=[];for(const e of enemies){if(e.dead)continue;const to=e.group.position.clone().setY(1).sub(origin),dist=to.length();if(dist<=range&&dir.dot(to.normalize())>(weaponMode==='baseballbat'?.2:.5))candidates.push({e,dist});}candidates.sort((a,b)=>a.dist-b.dist);const hits=weaponMode==='baseballbat'?candidates:candidates.slice(0,1);for(const hit of hits){if(hit.e.friendly&&!hit.e.aggro){hit.e.friendly=false;hit.e.aggro=true;hit.e.type='rusher';hit.e.aiKind='flanker';hit.e.bodyMat.color.set(0xa94b36);toast('CIVILIAN AGGRO // WITNESS ATTACKED');}const strikes=weaponMode==='switchblade'?2:1;for(let i=0;i<strikes;i++){hit.e.health-=def.damage;}hit.e.hitUntil=performance.now()+260;bloodBurst(hit.e,false);sound('hit');if(hit.e.health<=0&&!hit.e.dead){hit.e.dead=true;if(activeMode==='hitman'){if(hit.e.isTarget){defeated=1;setTimeout(completeContract,500);}}else{defeated++;if(defeated>=targetCount)setTimeout(completeContract,500);}}}if(hits.length)updateHUD();}
function animateMeleeWeapons(dt){if(!['knife','switchblade','baseballbat','crowbar'].includes(weaponMode))return;if(weaponMode==='switchblade')return;const model=meleeModels[weaponMode];if(!model)return;const now=performance.now();if(player.attackUntil>now){const duration=weaponMode==='baseballbat'?360:weaponMode==='crowbar'?520:280;const p=1-(player.attackUntil-now)/duration;if(weaponMode==='baseballbat'){model.rotation.z=.5-Math.sin(p*Math.PI)*2.2;model.rotation.x=-.35-Math.sin(p*Math.PI)*.5;}else if(weaponMode==='crowbar'){model.position.z=-.68-Math.sin(p*Math.PI)*.55;model.rotation.x=-.35-Math.sin(p*Math.PI)*.8;}}else{model.position.z=THREE.MathUtils.damp(model.position.z,-.68,16,dt);model.rotation.z=THREE.MathUtils.damp(model.rotation.z,weaponMode==='baseballbat'?.5:.18,16,dt);model.rotation.x=THREE.MathUtils.damp(model.rotation.x,-.35,16,dt);}}
const modeAIWithMelee=updateModeAI;updateModeAI=function(dt){modeAIWithMelee(dt);repairEnemyLabels();animateMeleeWeapons(dt);};
let brassCombo=0;
Object.assign(weaponDefs,{brassknuckles:{name:'Brass Knuckles',slot:'primary',price:260,damage:30,fireRate:430,range:2.7,description:'Medium punch damage. Consecutive hits build attack speed until you take damage.'}});meleeModels.brassknuckles=makeBrassKnuckles();
const meleeAttack=attack;attack=function(type){if(weaponMode!=='brassknuckles')return meleeAttack(type);const now=performance.now();if(equippedSlot!=='primary'||!started||paused||player.dead||player.attackUntil>now||now<player.attackCooldown)return;player.attackType='jab';player.attackUntil=now+250;player.attackCooldown=now+Math.max(130,weaponDefs.brassknuckles.fireRate-brassCombo*45);sound('swing');};
const meleeHitScan=hitScan;hitScan=function(type){if(weaponMode!=='brassknuckles')return meleeHitScan(type);const origin=camera.getWorldPosition(new THREE.Vector3()),dir=new THREE.Vector3(0,0,-1).applyQuaternion(camera.quaternion),def=weaponDefs.brassknuckles,candidates=[];for(const e of enemies){if(e.dead)continue;const to=e.group.position.clone().setY(1).sub(origin),dist=to.length();if(dist<=def.range&&dir.dot(to.normalize())>.55)candidates.push({e,dist});}candidates.sort((a,b)=>a.dist-b.dist);const hit=candidates[0];if(!hit)return;const e=hit.e;if(e.friendly&&!e.aggro){e.friendly=false;e.aggro=true;e.type='rusher';e.aiKind='flanker';e.bodyMat.color.set(0xa94b36);toast('CIVILIAN AGGRO // WITNESS ATTACKED');}e.health-=def.damage;e.hitUntil=performance.now()+260;bloodBurst(e,false);sound('hit');brassCombo=Math.min(6,brassCombo+1);if(e.health<=0&&!e.dead){e.dead=true;if(activeMode==='hitman'){if(e.isTarget){defeated=1;setTimeout(completeContract,500);}}else{defeated++;if(defeated>=targetCount)setTimeout(completeContract,500);}}updateHUD();};
const baseDamage=takeDamage;takeDamage=function(amount){brassCombo=0;baseDamage(amount);};
function equipWeapon(id){const def=weaponDefs[id];if(!def||!ownedWeapons[id]){toast('Item not owned');return;}if(def.slot==='utility'){equippedSlot='utility';weaponMode='knife';knife.visible=false;medPackModel.visible=id==='medpack';Object.values(weaponModels).forEach(model=>model.visible=false);setAiming(false);updateHUD();return;}equippedSlot=def.slot;weaponMode=id;knife.visible=id==='knife';medPackModel.visible=false;Object.values(weaponModels).forEach(model=>model.visible=false);if(id!=='knife'&&weaponModels[id])weaponModels[id].visible=true;if(id!=='knife'){const state=ammoState[id]||(ammoState[id]={ammo:def.magazine,reserve:def.reserve});ammo=state.ammo;reserveAmmo=state.reserve;}updateHUD();saveArmory();}
function hitScan(type){const origin=camera.getWorldPosition(new THREE.Vector3()),dirBase=new THREE.Vector3(0,0,-1).applyQuaternion(camera.quaternion),def=weaponDefs[shotWeapon]||weaponDefs.pistol;const dir=dirBase.clone();if(weaponMode==='shotgun'){const right=new THREE.Vector3(1,0,0).applyQuaternion(camera.quaternion);const up=new THREE.Vector3(0,1,0).applyQuaternion(camera.quaternion);dir.addScaledVector(right,(Math.random()-.5)*.34);dir.addScaledVector(up,(Math.random()-.5)*.26).normalize();}const range=type==='pistol'?def.range:type==='jab'?3.45:3.0;let hits=[],end=origin.clone().add(dir.clone().multiplyScalar(range));if(type==='pistol'){const ray=new THREE.Raycaster(origin,dir,0,range),targets=[];for(const e of enemies){if(!e.dead)targets.push(e.body,e.head);}const hit=ray.intersectObjects(targets,false)[0];if(hit){const e=enemies.find(item=>item.body===hit.object||item.head===hit.object);if(e)hits=[{e,dist:hit.distance,headshot:hit.object===e.head}];end=hit.point.clone();}}else{for(const e of enemies){if(e.dead)continue;const body=e.group.position.clone().setY(1),to=body.sub(origin),dist=to.length();if(dist<range&&dir.dot(to.normalize())>.58)hits.push({e,dist,headshot:false});}hits.sort((a,b)=>a.dist-b.dist);}if(type==='pistol')bulletTracer(end);for(const hit of (type==='slash'?hits:hits.slice(0,1))){if(hit.e.friendly&&!hit.e.aggro){hit.e.friendly=false;hit.e.aggro=true;hit.e.type='rusher';hit.e.aiKind='flanker';hit.e.bodyMat.color.set(0xa94b36);toast('CIVILIAN AGGRO // WITNESS ATTACKED');}const pelletScale=weaponMode==='shotgun'?6:1;const damage=type==='pistol'?((hit.headshot?def.headDamage:def.damage)/pelletScale):type==='jab'?52:28;hit.e.health-=damage;hit.e.hitUntil=performance.now()+260;hit.e.hitWave=performance.now();if(type==='pistol')impactMark(hit.e,hit.headshot);bloodBurst(hit.e,hit.headshot);if(type==='slash')showSlashStreak();if(hit.headshot){showCriticalHit();toast(weaponMode==='shotgun'?'SHOTGUN CRITICAL HIT':'CRITICAL HIT');}sound('hit');if(hit.e.health<=0){hit.e.dead=true;if(activeMode==='hitman'){if(hit.e.isTarget){defeated=1;toast('HITMAN DOWN');setTimeout(completeContract,500);}}else{defeated++;toast('Target handled');if(defeated>=targetCount)setTimeout(completeContract,500);}}}if(hits.length)updateHUD();}
function fireSelectedGun(){const now=performance.now(),def=weaponDefs[weaponMode];if(!def||def.slot!=='secondary'||equippedSlot!=='secondary'||reloading||now<pistolCooldown)return;const state=ammoState[weaponMode]||(ammoState[weaponMode]={ammo:def.magazine,reserve:def.reserve});ammo=state.ammo;reserveAmmo=state.reserve;if(state.ammo<=0){reloadPistol();return;}pistolCooldown=now+def.fireRate;state.ammo--;ammo=state.ammo;shotWeapon=weaponMode;const gun=weaponModels[weaponMode]||pistol;gun.visible=true;gun.rotation.x=-.28;gun.position.z=-.61;if(gun.userData.flash){gun.userData.flash.visible=true;setTimeout(()=>gun.userData.flash.visible=false,70);}setTimeout(()=>{gun.rotation.x=-.15;gun.position.z=-.68;},120);sound(weaponMode==='shotgun'?'hit':'swing');if(weaponMode==='shotgun'){for(let i=0;i<6;i++)hitScan('pistol');}else hitScan('pistol');saveArmory();updateHUD();}
let smgTriggerTimer=null;addEventListener('mousedown',e=>{if(e.button!==0||!started||paused||equippedSlot!=='secondary'||weaponMode!=='smg')return;if(smgTriggerTimer)clearInterval(smgTriggerTimer);smgTriggerTimer=setInterval(()=>{if(!started||paused||weaponMode!=='smg'){clearInterval(smgTriggerTimer);smgTriggerTimer=null;return;}fireSelectedGun();},weaponDefs.smg.fireRate);});addEventListener('mouseup',e=>{if(e.button===0&&smgTriggerTimer){clearInterval(smgTriggerTimer);smgTriggerTimer=null;}});addEventListener('blur',()=>{if(smgTriggerTimer){clearInterval(smgTriggerTimer);smgTriggerTimer=null;}});

// Compatibility polish: keep every melee model in the melee slot and make utilities visible in first person.
function makeUtilityProp(kind){const g=new THREE.Group();const colors={adrenaline:0x46b6a2,throwingknife:0xb9c4c6};const body=new THREE.Mesh(new THREE.CylinderGeometry(.11,.14,.3,8),new THREE.MeshStandardMaterial({color:colors[kind]||0x59666b,roughness:.6,metalness:.25}));body.rotation.z=Math.PI/2;const cap=new THREE.Mesh(new THREE.CylinderGeometry(.13,.13,.045,8),new THREE.MeshStandardMaterial({color:0x25292b,metalness:.5}));cap.rotation.z=Math.PI/2;cap.position.x=-.17;g.add(body,cap);if(kind==='throwingknife'){body.scale.set(.45,.7,.45);body.rotation.z=-.75;const blade=new THREE.Mesh(new THREE.BoxGeometry(.035,.38,.07),new THREE.MeshStandardMaterial({color:0xdce5e6,metalness:.85,roughness:.16}));blade.position.set(.12,.16,0);blade.rotation.z=-.35;g.add(blade);}g.position.set(.38,-.4,-.68);g.rotation.set(-.2,-.2,.1);g.visible=false;camera.add(g);return g;}
function makeMolotovModel(){const g=new THREE.Group();const glass=new THREE.MeshStandardMaterial({color:0x5a261d,roughness:.35,metalness:.1});const bottle=new THREE.Mesh(new THREE.CylinderGeometry(.12,.16,.34,10),glass);const neck=new THREE.Mesh(new THREE.CylinderGeometry(.07,.08,.16,10),glass);neck.position.y=.23;const cork=new THREE.Mesh(new THREE.CylinderGeometry(.075,.075,.07,8),new THREE.MeshStandardMaterial({color:0x7a4b2a,roughness:1}));cork.position.y=.345;const rag=new THREE.Mesh(new THREE.ConeGeometry(.075,.2,6),new THREE.MeshBasicMaterial({color:0xd8b879}));rag.position.y=.47;rag.rotation.z=.16;g.add(bottle,neck,cork,rag);g.position.set(.38,-.4,-.68);g.rotation.set(-.2,-.2,.1);g.visible=false;camera.add(g);return g;}
const utilityModels={medpack:medPackModel,adrenaline:makeUtilityProp('adrenaline'),molotov:makeMolotovModel(),throwingknife:makeUtilityProp('throwingknife')};
const equipWeaponVisualFix=equipWeapon;equipWeapon=function(id){const def=weaponDefs[id];if(!def||!ownedWeapons[id]){toast('Item not owned');return;}Object.values(weaponModels).forEach(model=>model.visible=false);Object.values(meleeModels).forEach(model=>model.visible=false);Object.values(utilityModels).forEach(model=>model.visible=false);setAiming(false);if(def.slot==='utility'){equippedSlot='utility';weaponMode='knife';if(utilityModels[id])utilityModels[id].visible=true;updateHUD();toast(`${def.name} ready`);return;}equippedSlot=def.slot;weaponMode=id;if(def.slot==='primary'){setMeleeVisibility(id);}else{const state=ammoState[id]||(ammoState[id]={ammo:def.magazine,reserve:def.reserve});ammo=state.ammo;reserveAmmo=state.reserve;if(weaponModels[id])weaponModels[id].visible=true;}updateHUD();saveArmory();toast(`${def.name} equipped`);};
const useUtilityBase=useUtility;useUtility=function(){const id=loadout.utility;useUtilityBase();if((utilityUses[id]??0)<=0)return;const model=utilityModels[id];if(model){model.visible=false;setTimeout(()=>{if(started&&equippedSlot==='utility')model.visible=true;},420);}};

// Final equipment guard: clear every first-person model before equipping and
// repair invalid/stale saved ammo entries instead of leaving a blank hand.
const stableEquipWeapon=equipWeapon;
equipWeapon=function(id){
  const def=weaponDefs[id];
  if(!def||!ownedWeapons[id]){toast('Item not owned');return;}
  Object.values(weaponModels).forEach(model=>model.visible=false);
  Object.values(meleeModels).forEach(model=>model.visible=false);
  Object.values(utilityModels).forEach(model=>model.visible=false);
  knife.visible=false;pistol.visible=false;medPackModel.visible=false;setAiming(false);
  if(def.slot==='utility'){
    equippedSlot='utility';weaponMode='knife';
    if(utilityModels[id])utilityModels[id].visible=true;
    updateHUD();return;
  }
  equippedSlot=def.slot;weaponMode=id;
  if(def.slot==='primary')setMeleeVisibility(id);
  else{
    const state=ammoState[id]||(ammoState[id]={ammo:def.magazine||0,reserve:def.reserve||0});
    ammo=Number.isFinite(state.ammo)?state.ammo:def.magazine||0;
    reserveAmmo=Number.isFinite(state.reserve)?state.reserve:def.reserve||0;
    state.ammo=ammo;state.reserve=reserveAmmo;
    if(weaponModels[id])weaponModels[id].visible=true;
  }
  updateHUD();saveArmory();
};

// Add clear cover lanes and firing-range style signage to the existing neighborhood.
function addStreetSetDressing(){
  [[-6,15],[6,15],[-6,-18],[6,-18],[-6,-42],[6,-42]].forEach(([x,z])=>{const post=box(.14,1.8,.14,mats.trim,x,.9,z);const lamp=box(1.15,.08,.08,new THREE.MeshBasicMaterial({color:0xffc457,emissive:0x8b4c12}),x,.12+1.8,z);post.userData.streetProp=true;lamp.userData.streetProp=true;});
}
addStreetSetDressing();

// Firing-range tutorial: each station equips a weapon and explains its purpose before moving on.
let tutorialLive=false,tutorialBackup=null;
const rangeSteps=[
  ['MOVEMENT DRILL','Walk between the painted cover blocks with W A S D. Hold SHIFT to sprint and SPACE to jump.','Continue'],
  ['COMBAT KNIFE','Combat knife equipped. LMB performs the wide slash; RMB performs the stronger jab. Hit the practice dummy to feel the range.','Try the knife'],
  ['SWITCHBLADE','Switchblade equipped. Each click strikes twice at very high speed, but each hit deals low damage.','Try the switchblade'],
  ['BASEBALL BAT','Baseball bat equipped. LMB makes a slow, wide sweep that can hit several targets.','Try the bat'],
  ['CROWBAR','Crowbar equipped. It has the slowest swing but the heaviest blunt damage.','Try the crowbar'],
  ['BRASS KNUCKLES','Brass knuckles equipped. Consecutive successful hits build attack speed; taking damage resets the combo.','Try the knuckles'],
  ['RUSTY PISTOL','Pistol equipped. LMB fires one round, R reloads, and headshots deal extra damage. It is a finisher, not your main weapon.','Try the pistol'],
  ['SMG','SMG equipped. Hold LMB to spray. It has light damage but controls crowds with speed.','Try the SMG'],
  ['SHOTGUN','Shotgun equipped. LMB fires a visible spread of pellets; head pellets can score critical hits.','Try the shotgun'],
  ['REVOLVER','Revolver equipped. It fires slowly and hits harder than the rusty pistol, but ammo is limited.','Try the revolver'],
  ['UTILITY BAY','Adrenaline gives a dramatic speed boost, Molotovs burn an area, and throwing knives hit targets at range. Press 3, then LMB.','Try the utilities'],
  ['READY FOR THE STREET','You have handled every weapon station. Press the button to leave the range and take a real contract.','Enter the streets']
];
function showTutorialRangeStep(){const step=rangeSteps[tutorialIndex];const panel=document.querySelector('#tutorial-screen');document.querySelector('#tutorial-step').innerHTML=`<b>${step[0]}</b><p>${step[1]}</p>`;document.querySelector('#tutorial-next').textContent=step[2];panel.classList.remove('hidden');}
function equipTutorialStation(){const ids=['knife','knife','switchblade','baseballbat','crowbar','brassknuckles','pistol','smg','shotgun','revolver','throwingknife'];const id=ids[tutorialIndex];if(id==='throwingknife'){loadout.utility='throwingknife';equipWeapon('throwingknife');}else{equipWeapon(id);}}
function startTutorialRange(){tutorialLive=true;activeMode='tutorial';tutorialIndex=0;tutorialBackup={ownedWeapons:{...ownedWeapons},loadout:{...loadout},ammoState:JSON.parse(JSON.stringify(ammoState)),utilityUses:{...utilityUses}};['knife','pistol','revolver','smg','shotgun','switchblade','baseballbat','crowbar','brassknuckles','medpack','adrenaline','molotov','throwingknife'].forEach(id=>ownedWeapons[id]=true);Object.keys(weaponDefs).forEach(id=>{if(weaponDefs[id].magazine&&!ammoState[id])ammoState[id]={ammo:weaponDefs[id].magazine,reserve:weaponDefs[id].reserve};if(weaponDefs[id].uses&&!utilityUses[id])utilityUses[id]=weaponDefs[id].uses;});loadout={primary:'knife',secondary:'pistol',utility:'medpack'};startGame();document.exitPointerLock?.();for(const e of enemies){e.rangeDummy=true;e.rangeHome=e.group.position.clone();e.friendly=true;e.aggro=false;e.attackAt=Infinity;e.displayName='PRACTICE DUMMY';}showTutorialRangeStep();}
function finishTutorialRange(){tutorialLive=false;document.querySelector('#tutorial-screen').classList.add('hidden');if(tutorialBackup){ownedWeapons=tutorialBackup.ownedWeapons;loadout=tutorialBackup.loadout;ammoState=tutorialBackup.ammoState;utilityUses=tutorialBackup.utilityUses;tutorialBackup=null;}activeMode='survival';startGame();}
function advanceTutorialRange(){if(!tutorialLive){startTutorialRange();return;}if(tutorialIndex>=rangeSteps.length-1){finishTutorialRange();return;}tutorialIndex++;equipTutorialStation();showTutorialRangeStep();}
startTutorial=startTutorialRange;advanceTutorial=advanceTutorialRange;document.querySelector('#tutorial-next').onclick=advanceTutorialRange;
document.querySelector('#tutorial-skip').onclick=()=>{if(tutorialLive)finishTutorialRange();else{document.querySelector('#tutorial-screen').classList.add('hidden');activeMode='survival';startGame();}};
const tutorialAIBase=updateModeAI;updateModeAI=function(dt){if(tutorialLive)for(const e of enemies)if(e.rangeDummy){e.friendly=true;e.aggro=false;}tutorialAIBase(dt);};

// Make the special contracts meaningfully tougher without changing ordinary contracts.
const normalModeObjective=modeObjective;modeObjective=function(){if(activeMode==='boss')return difficulty.enemyHealth<=45?3:4;if(activeMode==='timed')return (difficulty.enemyHealth<=45?4:5)+Math.floor(modeWave/2);return normalModeObjective();};
const normalBeginContract=beginContract;beginContract=function(){normalBeginContract();if(activeMode==='hitman'){modeTimer=0;for(const e of enemies){if(e.isTarget){e.health*=2.15;e.maxHealth=e.health;e.healthFill.scale.x=1.35;e.modeDamageMultiplier=1.8;e.attackAt=performance.now()+450;toast('ELITE HITMAN // HIGH THREAT');}}}else if(activeMode==='boss'){for(const e of enemies){if(e.role==='boss'){e.health*=2.25;e.maxHealth=e.health;e.healthFill.scale.x=1.35;e.modeDamageMultiplier=2.2;e.attackAt=performance.now()+450;toast('CRIME BOSS // HEAVY BACKUP INBOUND');}}}else if(activeMode==='timed'){modeTimer=Math.max(24,(difficulty.enemyHealth<=45?36:27)+modeWave*2);toast(`CLOCK RUNNING // ${Math.ceil(modeTimer)} SECONDS`);}};

// Distinct low-poly silhouettes for each gun.
function makeDetailedGun(kind){const g=new THREE.Group();const dark=new THREE.MeshStandardMaterial({color:0x171c1f,metalness:.65,roughness:.3});const steel=new THREE.MeshStandardMaterial({color:kind==='revolver'?0x75664e:0x3f4b50,metalness:.75,roughness:.24});const wood=new THREE.MeshStandardMaterial({color:0x4b2d1e,roughness:.8});const boxPart=(w,h,d,mat,x,y,z)=>{const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);m.position.set(x,y,z);g.add(m);return m;};const tube=(r,len,mat,x,y,z)=>{const m=new THREE.Mesh(new THREE.CylinderGeometry(r,r,len,8),mat);m.rotation.x=Math.PI/2;m.position.set(x,y,z);g.add(m);return m;};
  if(kind==='revolver'){boxPart(.28,.18,.32,steel,0,.08,-.02);const cylinder=new THREE.Mesh(new THREE.CylinderGeometry(.15,.15,.16,10),steel);cylinder.rotation.x=Math.PI/2;cylinder.position.set(0,.08,-.02);g.add(cylinder);tube(.055,.72,steel,0,.13,-.43);boxPart(.15,.4,.16,wood,0,-.2,.08);boxPart(.08,.08,.18,dark,0,-.04,-.79);}
  else if(kind==='smg'){boxPart(.28,.2,.58,dark,0,.02,-.1);boxPart(.19,.34,.22,wood,0,-.2,.05);boxPart(.13,.42,.2,dark,0,-.28,-.08);boxPart(.17,.38,.12,steel,0,-.23,-.2);tube(.045,.75,steel,0,.06,-.68);boxPart(.18,.12,.4,dark,0,.08,.28);boxPart(.24,.08,.08,steel,0,.13,-1.05);}
  else if(kind==='shotgun'){boxPart(.3,.18,.7,wood,0,-.01,.1);boxPart(.18,.22,.44,steel,0,.08,-.25);tube(.055,.78,steel,-.07,.1,-.73);tube(.055,.78,steel,.07,.1,-.73);boxPart(.12,.22,.34,wood,0,-.2,-.17);boxPart(.28,.08,.16,steel,0,.13,-1.13);}
  else if(kind==='pistol'){boxPart(.25,.13,.48,steel,0,.08,-.12);boxPart(.2,.07,.34,dark,0,.17,-.22);boxPart(.14,.34,.16,wood,0,-.18,.05);boxPart(.06,.16,.2,dark,0,-.08,-.12);tube(.038,.42,steel,0,.1,-.55);boxPart(.18,.055,.08,steel,0,.05,-.79);}
  else {boxPart(.3,.2,.62,steel,0,.02,-.08);boxPart(.16,.4,.18,wood,0,-.21,.04);tube(.045,1.05,steel,0,.1,-.82);boxPart(.12,.12,.2,dark,0,.18,.3);if(kind==='sniper'){tube(.055,.7,dark,0,.29,-.2);boxPart(.08,.08,.18,dark,0,.29,-.55);boxPart(.22,.1,.24,dark,0,-.03,.37);}}
  const flash=new THREE.Mesh(new THREE.ConeGeometry(.1,.3,8),new THREE.MeshBasicMaterial({color:0xffc44f,transparent:true,opacity:.95}));flash.rotation.x=-Math.PI/2;flash.position.set(0,.1,-1.12);flash.visible=false;g.userData.flash=flash;g.add(flash);g.position.set(.4,-.38,-.68);g.rotation.set(-.15,-.22,.12);g.visible=false;camera.add(g);return g;}
weaponModels.pistol=makeDetailedGun('pistol');weaponModels.revolver=makeDetailedGun('revolver');weaponModels.smg=makeDetailedGun('smg');weaponModels.shotgun=makeDetailedGun('shotgun');weaponModels.sniper=makeDetailedGun('sniper');
function makeServiceRifleModel(){
  const g=new THREE.Group();
  const wood=new THREE.MeshStandardMaterial({color:0x6b3d22,roughness:.72,metalness:.05});
  const darkWood=new THREE.MeshStandardMaterial({color:0x352017,roughness:.82});
  const steel=new THREE.MeshStandardMaterial({color:0x3b4244,metalness:.82,roughness:.24});
  const part=(w,h,d,mat,x,y,z)=>{const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);m.position.set(x,y,z);g.add(m);return m;};
  const tube=(r,len,mat,x,y,z)=>{const m=new THREE.Mesh(new THREE.CylinderGeometry(r,r,len,10),mat);m.rotation.x=Math.PI/2;m.position.set(x,y,z);g.add(m);return m;};
  part(.25,.19,.78,wood,0,-.01,.12);part(.24,.24,.42,wood,0,.03,-.32);part(.17,.3,.22,darkWood,0,-.2,.02);
  part(.26,.18,.38,steel,0,.08,-.55);tube(.045,1.35,steel,0,.1,-1.15);part(.12,.1,.28,steel,0,.16,.38);
  part(.06,.16,.08,steel,0,.27,-.12);part(.05,.12,.08,steel,0,.25,-.78);
  const bolt=part(.07,.07,.28,steel,.14,.18,-.43);bolt.rotation.x=-.25;g.userData.bolt=bolt;
  const flash=new THREE.Mesh(new THREE.ConeGeometry(.1,.3,8),new THREE.MeshBasicMaterial({color:0xffc44f,transparent:true,opacity:.95}));flash.rotation.x=-Math.PI/2;flash.position.set(0,.1,-1.82);flash.visible=false;g.userData.flash=flash;g.add(flash);
  g.position.set(.4,-.38,-.68);g.rotation.set(-.15,-.22,.12);g.visible=false;camera.add(g);return g;
}
weaponModels.serviceRifle=makeServiceRifleModel();
pistol.visible=false;

// Procedural visual pass: detailed materials and props keep the game self-contained and browser-friendly.
function urbanTexture(kind){const c=document.createElement('canvas');c.width=256;c.height=256;const x=c.getContext('2d');if(kind==='brick'){x.fillStyle='#403331';x.fillRect(0,0,256,256);for(let y=0;y<256;y+=24){const offset=(y/24%2)*18;for(let xx=-offset;xx<256;xx+=54){x.fillStyle=['#573b36','#4a3431','#65433a'][Math.floor(Math.random()*3)];x.fillRect(xx+2,y+2,50,19);x.strokeStyle='rgba(17,20,20,.45)';x.strokeRect(xx+2,y+2,50,19);}}}else if(kind==='concrete'){x.fillStyle='#596062';x.fillRect(0,0,256,256);for(let i=0;i<90;i++){x.fillStyle=`rgba(18,24,25,${.08+Math.random()*.16})`;x.fillRect(Math.random()*256,Math.random()*256,1+Math.random()*9,1+Math.random()*3);}}else{x.fillStyle='#20282a';x.fillRect(0,0,256,256);for(let i=0;i<180;i++){x.fillStyle=`rgba(125,145,143,${.06+Math.random()*.13})`;x.fillRect(Math.random()*256,Math.random()*256,1+Math.random()*5,1+Math.random()*2);}x.strokeStyle='rgba(190,205,198,.14)';for(let i=0;i<9;i++){x.beginPath();x.moveTo(Math.random()*256,Math.random()*256);x.lineTo(Math.random()*256,Math.random()*256);x.stroke();}}const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.colorSpace=THREE.SRGBColorSpace;return t;}
const brickMap=urbanTexture('brick'),concreteMap=urbanTexture('concrete'),asphaltMap=urbanTexture('asphalt');brickMap.repeat.set(2,4);concreteMap.repeat.set(2,4);asphaltMap.repeat.set(5,9);mats.brick.map=brickMap;mats.brick.roughness=.82;mats.wall.map=concreteMap;mats.wall.roughness=.76;mats.road.map=asphaltMap;mats.road.roughness=.3;mats.road.metalness=.12;Object.values(mats).forEach(mat=>mat.needsUpdate=true);
renderer.shadowMap.enabled=false;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.08;
function urbanBox(w,h,d,mat,x,y,z,rot=0){const m=box(w,h,d,mat,x,y,z);m.rotation.y=rot;return m;}
function addDumpster(){}
function addTrashBag(){}
function addPipe(x,z,h=4,rot=0){const pipe=new THREE.Mesh(new THREE.CylinderGeometry(.07,.07,h,8),new THREE.MeshStandardMaterial({color:0x5c6360,metalness:.7,roughness:.38}));pipe.position.set(x,h/2,z);pipe.rotation.z=rot;scene.add(pipe);const elbow=urbanBox(.32,.08,.08,pipe.material,x+(rot?.16:0),h-.1,z,0);elbow.userData.streetProp=true;}
function addPuddle(x,z,w,d,rot=0){const mat=new THREE.MeshStandardMaterial({color:0x334b52,metalness:.48,roughness:.08,transparent:true,opacity:.72});const p=new THREE.Mesh(new THREE.PlaneGeometry(w,d),mat);p.rotation.x=-Math.PI/2;p.rotation.z=rot;p.position.set(x,.012,z);scene.add(p);}
function addUrbanDetails(){
  addDumpster(-18,8,.08);addDumpster(18,-12,-.12);addDumpster(-18,-38,.04);[[-17,7],[-17,7.7],[19,-12.5],[18.7,-11.6],[-17.3,-38.5]].forEach(([x,z],i)=>addTrashBag(x,z,.7+(i%2)*.18));
  [[-23,-4,5,.02],[-23,-25,4,-.03],[23,12,4,.02],[23,-30,5,-.02]].forEach(v=>addPipe(...v));
  [[-5,14,3.4,1.4,.08],[5,-4,4.2,1.6,-.06],[-6,-24,3.1,1.3,.12],[6,-39,4,1.5,-.1]].forEach(v=>addPuddle(...v));
  const acMat=new THREE.MeshStandardMaterial({color:0x7a817d,metalness:.45,roughness:.5});[[-21,14],[21,-4],[-21,-28],[21,-43]].forEach(([x,z])=>{urbanBox(1.25,.75,.62,acMat,x,4.25,z,x<0?.08:-.08);const fan=new THREE.Mesh(new THREE.TorusGeometry(.22,.035,6,12),new THREE.MeshStandardMaterial({color:0x252a2a,metalness:.65}));fan.position.set(x,4.26,z-.34);fan.rotation.x=Math.PI/2;scene.add(fan);});
  [[-23,17,'MARTY\'S DELI',0xffb14f],[23,-8,'LOAN OFFICE',0x6cc5d1],[-23,-34,'LAUNDROMAT',0xd86e54],[23,-47,'NOODLES',0xffc15c]].forEach(([x,z,label,color])=>{const sign=urbanBox(2.8,.68,.08,new THREE.MeshStandardMaterial({color,emissive:color,emissiveIntensity:.26}),x,3.1,z,x<0?.02:-.02);sign.userData.streetProp=true;});
  [[-10,5],[10,-1],[-10,-20],[10,-31],[-10,-44],[10,15]].forEach(([x,z],i)=>{const litter=urbanBox(.18,.025,.1,new THREE.MeshStandardMaterial({color:i%2?0xa68e62:0x8a3931,roughness:1}),x,.025,z,Math.random()*Math.PI);litter.userData.streetProp=true;});
  const warm=new THREE.PointLight(0xffb866,5,13,2);warm.position.set(-8,4.8,9);warm.castShadow=true;warm.shadow.mapSize.set(512,512);scene.add(warm);const cool=new THREE.PointLight(0x78b8c4,4,14,2);cool.position.set(8,4.5,-26);cool.castShadow=true;cool.shadow.mapSize.set(512,512);scene.add(cool);const sun=new THREE.DirectionalLight(0x9eb8c5,.85);sun.position.set(-10,16,10);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);sun.shadow.camera.left=-30;sun.shadow.camera.right=30;sun.shadow.camera.top=30;sun.shadow.camera.bottom=-30;scene.add(sun);
}
addUrbanDetails();

// First-person presentation layer: hands, weapon sway, recoil, muzzle light, and smooth reload choreography.
function makeFPHand(){const g=new THREE.Group();const sleeve=new THREE.Mesh(new THREE.CylinderGeometry(.16,.2,.75,8),new THREE.MeshStandardMaterial({color:0x22282b,roughness:.85}));sleeve.rotation.z=-.18;sleeve.position.set(.02,-.34,.16);const glove=new THREE.Mesh(new THREE.SphereGeometry(.16,8,6),new THREE.MeshStandardMaterial({color:0x382d29,roughness:.85}));glove.scale.set(1,.7,1.25);glove.position.set(.02,.02,-.05);g.add(sleeve,glove);g.position.set(.36,-.43,-.53);g.rotation.set(-.25,-.2,.1);camera.add(g);return g;}
const fpHand=makeFPHand();
const fpModels=[...Object.values(weaponModels),...Object.values(meleeModels),...Object.values(utilityModels)];fpModels.forEach(model=>{if(model&&!model.userData.fpBase)model.userData.fpBase={position:model.position.clone(),rotation:model.rotation.clone()};});
function currentFPModel(){if(equippedSlot==='secondary')return weaponModels[weaponMode];if(equippedSlot==='utility')return utilityModels[loadout.utility];return meleeModels[weaponMode]||meleeModels.knife;}
function updateFirstPersonPresentation(dt){const now=performance.now(),model=currentFPModel();const moving=Math.min(1,Math.hypot(player.velocity.x,player.velocity.z)/8);const bob=Math.sin(now*.012)*.012*moving,side=Math.cos(now*.006)*.009*moving;for(const item of fpModels){if(item)item.visible=false;}if(model)model.visible=true;fpHand.visible=Boolean(model&&started&&!paused);if(!model||!started||paused)return;const base=model.userData.fpBase||{position:model.position.clone(),rotation:model.rotation.clone()};const recoil=model.userData.recoil||0;model.userData.recoil=Math.max(0,recoil-dt*5.5);if(player.attackUntil<=now&&!reloading){model.position.x=THREE.MathUtils.damp(model.position.x,base.position.x+side,18,dt);model.position.y=THREE.MathUtils.damp(model.position.y,base.position.y+bob,18,dt);model.position.z=THREE.MathUtils.damp(model.position.z,base.position.z+recoil*.1,18,dt);model.rotation.y=THREE.MathUtils.damp(model.rotation.y,base.rotation.y+side*2,18,dt);model.rotation.z=THREE.MathUtils.damp(model.rotation.z,base.rotation.z+recoil*.12,18,dt);}if(weaponMode==='brassknuckles'&&player.attackUntil>now){const p=1-(player.attackUntil-now)/250;model.position.z=base.position.z-Math.sin(p*Math.PI)*.18;model.rotation.x=base.rotation.x-Math.sin(p*Math.PI)*.55;}if(model.userData.flashLight)model.userData.flashLight.intensity=THREE.MathUtils.damp(model.userData.flashLight.intensity,0,24,dt);}
const presentationUpdate=update;update=function(dt){presentationUpdate(dt);updateFirstPersonPresentation(dt);};
const visualFire=fireSelectedGun;fireSelectedGun=function(){visualFire();const gun=weaponModels[weaponMode];if(!gun||equippedSlot!=='secondary')return;gun.userData.recoil=1;if(gun.userData.flash){gun.userData.flash.visible=true;gun.userData.flash.scale.setScalar(1.25);setTimeout(()=>{gun.userData.flash.visible=false;gun.userData.flash.scale.setScalar(1);},75);}if(gun.userData.flashLight){gun.userData.flashLight.intensity=3.5;setTimeout(()=>gun.userData.flashLight.intensity=0,65);}};
const reloadVisual=reloadPistol;reloadPistol=function(){const id=weaponMode,gun=weaponModels[id];if(equippedSlot!=='secondary'||!weaponDefs[id]||reloading)return;const start=performance.now(),duration=weaponDefs[id].reload||900,base=gun?.userData.fpBase;if(gun&&base){const animate=()=>{if(!reloading)return;const p=Math.min(1,(performance.now()-start)/duration),wave=Math.sin(p*Math.PI);gun.position.y=base.position.y-wave*.16;gun.rotation.x=base.rotation.x+wave*(id==='revolver'?.7:.42);if(id==='revolver'&&gun.children[1])gun.children[1].rotation.z=p*Math.PI*2;if(id==='sniper')gun.position.z=base.position.z+wave*.1;if(p<1)requestAnimationFrame(animate);};requestAnimationFrame(animate);}reloadVisual();};

// Local GLB presentation layer.  The existing primitive hitboxes, weapon stats,
// and collision code stay intact; these models are visual children only.
const localGLTFAssets={
  enemy:'./assets/models/enemies/rival-gangster.glb',
  pistol:'./assets/models/weapons/pistol.glb',
  shotgun:'./assets/models/weapons/shotgun.glb',
  barrier:'./assets/models/environment/street-barrier.glb'
};
const gltfCache={};
const gltfLoader=THREE.GLTFLoader?new THREE.GLTFLoader():null;
function loadLocalGLB(key,onReady,onFail){
  if(!gltfLoader){if(onFail)onFail(new Error('GLTFLoader unavailable'));return;}
  // Direct index.html play should never wait on optional file:// model loads.
  if(location.protocol==='file:'){if(onFail)setTimeout(()=>onFail(new Error('Optional assets skipped for file://')),0);return;}
  if(gltfCache[key]){onReady(gltfCache[key].clone(true));return;}
  gltfLoader.load(localGLTFAssets[key],gltf=>{
    gltfCache[key]=gltf.scene;
    onReady(gltf.scene.clone(true));
  },undefined,error=>{console.warn('Optional local GLB unavailable:',key,error);if(onFail)onFail(error);});
}
function prepareImportedModel(root){
  root.traverse(node=>{
    if(!node.isMesh)return;
    node.castShadow=true;node.receiveShadow=true;
    if(node.material){
      const materials=Array.isArray(node.material)?node.material:[node.material];
      node.material=Array.isArray(node.material)?materials.map(mat=>mat.clone()):materials[0].clone();
      const ownedMaterials=Array.isArray(node.material)?node.material:[node.material];
      ownedMaterials.forEach(mat=>{mat.flatShading=false;mat.needsUpdate=true;});
    }
  });
  return root;
}
function hideProceduralWeaponMeshes(group){
  group.traverse(node=>{
    if(!node.isMesh||node===group.userData.flash)return;
    if(node.material){node.visible=false;}
  });
  if(group.userData.flash)group.userData.flash.visible=false;
}
function fitModelToHeight(root,height){
  const bounds=new THREE.Box3().setFromObject(root),size=bounds.getSize(new THREE.Vector3());
  if(size.y>0)root.scale.multiplyScalar(height/size.y);
  const fitted=new THREE.Box3().setFromObject(root),center=fitted.getCenter(new THREE.Vector3());
  root.position.x-=center.x;root.position.z-=center.z;root.position.y-=fitted.min.y;
}
function attachWeaponAsset(id,key,height,rotation){
  const group=weaponModels[id];
  if(!group)return;
  loadLocalGLB(key,root=>{
    prepareImportedModel(root);fitModelToHeight(root,height);root.rotation.set(...rotation);root.position.y-=.1;
    hideProceduralWeaponMeshes(group);root.userData.localAsset=true;group.add(root);
  });
}
attachWeaponAsset('pistol','pistol',.55,[0,Math.PI,0]);
attachWeaponAsset('shotgun','shotgun',.72,[0,Math.PI,0]);

function attachEnemyAsset(enemy){
  if(!enemy||enemy.visualRoot)return;
  const visualRoot=new THREE.Group();visualRoot.name='enemy-visual-asset';enemy.visualRoot=visualRoot;enemy.group.add(visualRoot);
  // Keep the authored silhouette visible until the optional GLB is confirmed.
  // This is important when opening index.html directly, where GLB requests can
  // fail or return an incomplete scene.
  enemy.group.traverse(node=>{
    if(node.isMesh&&node!==visualRoot&&node.parent!==visualRoot){
      node.visible=true;
      if(node.material){node.material.transparent=false;node.material.opacity=1;node.material.depthWrite=true;}
    }
  });
  loadLocalGLB('enemy',root=>{
    prepareImportedModel(root);fitModelToHeight(root,1.82);
    root.rotation.y=Math.PI;root.position.y=.02;
    const tint=enemy.type==='tank'?0.78:enemy.type==='flanker'?1.08:.94;
    root.traverse(node=>{if(node.isMesh&&node.material){const materials=Array.isArray(node.material)?node.material:[node.material];materials.forEach(mat=>{if(mat.color)mat.color.multiplyScalar(tint);});}});
    root.visible=true;
    visualRoot.add(root);
    enemy.assetModel=root;
  },()=>{
    // Double-clicking index.html can block file:// XHR in some browsers. Keep
    // the authored procedural silhouette visible in that case.
    enemy.group.traverse(node=>{
      if(node.isMesh&&node.parent!==visualRoot&&node.material){node.visible=true;node.material.opacity=1;node.material.transparent=false;node.material.depthWrite=true;}
    });
    enemy.group.remove(visualRoot);enemy.visualRoot=null;
  });
}
const spawnEnemyWithAssets=spawnEnemy;
spawnEnemy=function(...args){
  spawnEnemyWithAssets(...args);
  attachEnemyAsset(enemies[enemies.length-1]);
};

// Keep number-key slot switching and the loadout selector on the same equip
// path. The older utility branch only hid weapons, so utilities appeared empty.
selectSlot=function(slot){const id=weaponForSlot(slot);if(id)equipWeapon(id);};

// A few imported street props add authored geometry to the alley. Their visual
// placement is decorative; the pre-existing obstacle list remains authoritative.
function addImportedStreetProp(x,y,z,scale,rot=0){
  loadLocalGLB('barrier',root=>{
    prepareImportedModel(root);root.position.set(x,y,z);root.scale.setScalar(scale);root.rotation.y=rot;scene.add(root);
  });
}
// No imported barrier props: the arena is intentionally a clear slate.

function animateImportedEnemyVisuals(dt){
  const now=performance.now();
  for(const enemy of enemies){
    const root=enemy.visualRoot;if(!root||!enemy.assetModel)continue;
    const walking=Math.min(1,Math.hypot(enemy.vx||0,enemy.vz||0)/5);
    const hit=enemy.hitUntil&&enemy.hitUntil>now?1:0;
    root.position.y=.02+Math.sin(now*.008+enemy.phase)*.018*walking;
    root.rotation.z=THREE.MathUtils.damp(root.rotation.z,hit?-.1:0,18,dt);
    root.scale.x=THREE.MathUtils.damp(root.scale.x,hit?1.04:1,16,dt);
    root.scale.z=THREE.MathUtils.damp(root.scale.z,hit?.96:1,16,dt);
  }
}
const assetAwareUpdate=update;update=function(dt){assetAwareUpdate(dt);animateImportedEnemyVisuals(dt);};

// Final presentation polish: remove any legacy gun mesh that may have been
// re-added by a later equip path, and put the imported weapon on the sight line.
function isInsideLocalAsset(node,group){
  let p=node;
  while(p){if(p.userData&&p.userData.localAsset)return true;p=p.parent;}
  return false;
}
function purgeLegacyWeaponOverlay(){
  Object.values(weaponModels).forEach(group=>group.traverse(node=>{
    if(node.isMesh&&node!==group.userData.flash&&!isInsideLocalAsset(node,group))node.visible=false;
  }));
}
const polishedPresentation=updateFirstPersonPresentation;
updateFirstPersonPresentation=function(dt){
  purgeLegacyWeaponOverlay();
  polishedPresentation(dt);
  const gun=equippedSlot==='secondary'?weaponModels[weaponMode]:null;
  if(gun&&aiming){
    gun.position.lerp(new THREE.Vector3(0,-.32,-.92),Math.min(1,dt*18));
    gun.rotation.x=THREE.MathUtils.damp(gun.rotation.x,-.02,18,dt);
    gun.rotation.y=THREE.MathUtils.damp(gun.rotation.y,0,18,dt);
    gun.rotation.z=THREE.MathUtils.damp(gun.rotation.z,0,18,dt);
  }
};

// Make the knife read as a proper first-person combat blade instead of a tiny
// placeholder: brighter steel, a guard, and a slightly closer presentation.
knife.scale.setScalar(.62);knife.position.set(.36,-.38,-.66);knife.rotation.set(-.3,-.18,.12);
knife.traverse(node=>{if(node.isMesh&&node.material){node.material=Array.isArray(node.material)?node.material.map(m=>m.clone()):node.material.clone();const mats=Array.isArray(node.material)?node.material:[node.material];mats.forEach(m=>{if(m.color)m.color.set(m.color.getHex()===0x202328?0x171a1d:0xe4edf0);m.metalness=.86;m.roughness=.18;});}});
const knifeGuard=new THREE.Mesh(new THREE.BoxGeometry(.24,.055,.07),new THREE.MeshStandardMaterial({color:0x9c7040,metalness:.7,roughness:.25}));knifeGuard.position.set(0,.08,0);knife.add(knifeGuard);
const slashTrail=new THREE.Mesh(new THREE.PlaneGeometry(1.9,.14),new THREE.MeshBasicMaterial({color:0xf4fbff,transparent:true,opacity:0,depthTest:false,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending}));slashTrail.position.set(.02,-.08,-.9);slashTrail.rotation.set(0,0,-.28);slashTrail.renderOrder=40;camera.add(slashTrail);
const slashTrailUpdate=updateFirstPersonPresentation;updateFirstPersonPresentation=function(dt){slashTrailUpdate(dt);const now=performance.now();if(player.attackUntil>now&&player.attackType==='slash'){const p=1-(player.attackUntil-now)/280;slashTrail.visible=true;slashTrail.material.opacity=Math.sin(Math.min(1,p)*Math.PI)*.82;slashTrail.scale.set(1+.45*Math.sin(Math.min(1,p)*Math.PI),1,1);}else{slashTrail.material.opacity=THREE.MathUtils.damp(slashTrail.material.opacity,0,20,dt);slashTrail.visible=slashTrail.material.opacity>.01;}};

// Utilities now have readable gameplay feedback: an actual arm injection,
// flash confusion, and a denser opaque smoke volume that breaks tracking.
function markEnemiesConfused(duration,center,radius){
  const until=performance.now()+duration;
  for(const e of enemies){if(e.dead||e.group.position.distanceTo(center)>radius)continue;e.confusedUntil=until;e.confusedCenter=center.clone();e.confusedNext=0;e.attackAt=until;e.nextShot=until;}
}
const utilityWithEffects=useUtility;useUtility=function(){
  const id=loadout.utility,before=utilityUses[id]??0;
  utilityWithEffects();
  if(before<=0)return;
  const now=performance.now(),model=utilityModels[id];
  if(id==='adrenaline'&&model){
    model.visible=true;model.position.set(.28,-.34,-.72);model.rotation.set(-.4,-.1,.12);
    if(!model.userData.needle){const needle=new THREE.Mesh(new THREE.CylinderGeometry(.018,.018,.32,6),new THREE.MeshStandardMaterial({color:0xc9d3d5,metalness:.8,roughness:.2}));needle.rotation.z=Math.PI/2;needle.position.set(.17,-.04,-.08);model.add(needle);model.userData.needle=needle;}
    const startedAt=now,animate=()=>{if(!started||performance.now()-startedAt>900){model.visible=false;return;}const p=Math.min(1,(performance.now()-startedAt)/900);model.position.x=.28+Math.sin(p*Math.PI)*.12;model.position.y=-.34+Math.sin(p*Math.PI)*.13;model.rotation.z=.12-Math.sin(p*Math.PI)*.7;model.userData.needle.position.z=-.08+Math.sin(p*Math.PI)*.12;requestAnimationFrame(animate);};requestAnimationFrame(animate);toast('ADRENALINE // INJECTING');
  }else if(id==='flashbang'){
    markEnemiesConfused(4200,camera.position,14);toast('FLASHBANG // ENEMIES DISORIENTED');
  }else if(id==='smoke'){
    const material=new THREE.MeshBasicMaterial({color:0x9aa5a5,transparent:true,opacity:.82,depthWrite:false});const cloud=new THREE.Group();cloud.material=material;cloud.position.copy(camera.position);cloud.position.y=.95;
    [[0,0,0,1.5],[1.1,.15,.2,1.05],[-1.0,.1,-.2,1.1],[.25,.7,.25,1.15],[-.35,-.25,.75,.95]].forEach(([x,y,z,s])=>{const puff=new THREE.Mesh(new THREE.SphereGeometry(1.1,12,8),material);puff.position.set(x,y,z);puff.scale.setScalar(s);cloud.add(puff);});scene.add(cloud);utilityEffects.push({mesh:cloud,until:now+6000,smoke:true});markEnemiesConfused(6000,cloud.position,7.5);toast('SMOKE OUT // TRACKING BROKEN');
  }
};
const utilityEffectsUpdate=updateUtilityEffects;updateUtilityEffects=function(){
  utilityEffectsUpdate();
  const now=performance.now();for(const fx of utilityEffects){if(fx.smoke&&fx.mesh.material){fx.mesh.material.opacity=.68+.1*Math.sin(now*.003);fx.mesh.scale.setScalar(1+.08*Math.sin(now*.002));}}
};
const aiWithConfusion=updateModeAI;updateModeAI=function(dt){
  aiWithConfusion(dt);const now=performance.now();
  for(const e of enemies){if(e.dead||!e.confusedUntil||e.confusedUntil<=now)continue;e.attackAt=e.confusedUntil;e.nextShot=e.confusedUntil;const angle=now*.0013+e.phase;const step=dt*(e.aiKind==='ranged'?1.1:.8);const nx=e.group.position.x+Math.cos(angle)*step,nz=e.group.position.z+Math.sin(angle)*step;if(!blockedAt(nx,nz,.45)){e.group.position.x=nx;e.group.position.z=nz;}}
};

// Ledger progression: challenges unlock the right to buy an item; they never
// grant the item for free. Existing owned items remain owned for compatibility.
const weaponChallenges={
  knife:{immediate:true},
  pistol:{immediate:true},
  medpack:{immediate:true},
  revolver:{immediate:true},
  smg:{stat:'pistolKills',goal:18,text:'Get 18 eliminations with the Pistol to prove your aim.'},
  tommygun:{stat:'smgKills',goal:28,text:'Get 28 eliminations with the SMG to master automatic fire.'},
  shotgun:{stat:'closeRangeKills',goal:8,text:'Get 8 close-range eliminations within 7m using any weapon.'},
  sniper:{stat:'longRangeKills',goal:6,text:'Get 6 long-range eliminations beyond 18m using any weapon.'},
  serviceRifle:{stat:'longRangeKills',goal:4,text:'Get 4 long-range eliminations beyond 18m to unlock the Service Rifle.'},
  switchblade:{stat:'meleeKills',goal:12,text:'Complete 12 eliminations with melee attacks.'},
  baseballbat:{immediate:true},
  crowbar:{stat:'meleeKills',goal:16,text:'Complete 16 eliminations with melee attacks.'},
  brassknuckles:{stat:'meleeKills',goal:12,text:'Get 12 eliminations with any melee weapon.'},
  molotov:{stat:'contractsCompleted',goal:4,text:'Complete 4 contracts with utility available.'},
  adrenaline:{immediate:true},
  throwingknife:{stat:'totalKills',goal:10,text:'Get 10 eliminations with any weapon.'}
};
const ledgerStats={totalKills:0,pistolKills:0,smgKills:0,closeRangeKills:0,longRangeKills:0,meleeKills:0,batHits:0,knuckleKills:0,contractsCompleted:0,wavesCompleted:0};
let ledgerChallenges={};
let survivalCheckpoint=1;
try{
  const savedLedger=JSON.parse(localStorage.getItem(saveKey)||'null');
  if(savedLedger?.ledgerStats)Object.keys(ledgerStats).forEach(key=>{ledgerStats[key]=Math.max(0,Number(savedLedger.ledgerStats[key])||0);});
  if(savedLedger?.ledgerChallenges)ledgerChallenges={...savedLedger.ledgerChallenges};
  if(Number.isFinite(savedLedger?.survivalCheckpoint))survivalCheckpoint=Math.max(1,Math.floor(savedLedger.survivalCheckpoint));
}catch{}
const traitPrice=12250;
const traitDefs={
  longStride:{name:'Long Stride',description:'Move faster on foot, whether walking or sprinting.',effect:'Movement speed +15%.'},
  ironLungs:{name:'Iron Lungs',description:'Keep your sprint going longer before stamina runs dry.',effect:'Sprint stamina drain reduced.'},
  fastHands:{name:'Fast Hands',description:'Reload your guns with practiced, efficient movements.',effect:'Reload time -30%.'},
  lastLegs:{name:'Last Legs',description:'When the deal goes bad, adrenaline keeps you moving and protects you.',effect:'At 35 HP or less: speed +18%, damage taken -30%.'},
  lowProfile:{name:'Low Profile',description:'Stay quiet and out of sight until you choose the fight.',effect:'Enemy detection distance -35%.'}
};
let ownedTraits=[],equippedTrait=null;
try{
  const savedTraits=JSON.parse(localStorage.getItem(saveKey)||'null');
  if(Array.isArray(savedTraits?.ownedTraits))ownedTraits=[...new Set(savedTraits.ownedTraits.filter(id=>traitDefs[id]))];
  if(traitDefs[savedTraits?.equippedTrait]&&ownedTraits.includes(savedTraits.equippedTrait))equippedTrait=savedTraits.equippedTrait;
}catch{}
function traitActive(id){return equippedTrait===id;}
// Only the knife, rusty pistol, and basic med pack are immediate starters.
// Everything else remains challenge-locked and now costs enough to feel like
// a meaningful contract reward.
const priceOverrides={medpack:1500,revolver:7000,smg:9500,tommygun:13000,shotgun:10000,sniper:19000,serviceRifle:12000,molotov:6000,adrenaline:5000,throwingknife:7000,switchblade:6000,baseballbat:5500,crowbar:7000,brassknuckles:7000};
Object.entries(priceOverrides).forEach(([id,price])=>{if(weaponDefs[id])weaponDefs[id].price=price;});
Object.values(weaponDefs).forEach(def=>{if(def.price>0)def.price=Math.round(def.price);});
['pistol','revolver','smg','tommygun','shotgun','sniper'].forEach(id=>{const def=weaponDefs[id];if(def){def.damage=Math.round(def.damage*.6);if(def.headDamage)def.headDamage=Math.round(def.headDamage*.6);}});
function challengeProgress(id){const c=weaponChallenges[id];return c?.immediate?1:Math.min(c?.goal||1,ledgerStats[c?.stat]||0);}
function challengeReady(id){const c=weaponChallenges[id];return Boolean(!c||c.immediate||ownedWeapons[id]||challengeProgress(id)>=c.goal||ledgerChallenges[id]);}
function challengeLabel(id){const c=weaponChallenges[id];if(!c||c.immediate)return 'AVAILABLE NOW';const progress=challengeProgress(id);return `${c.text} ${progress}/${c.goal}`;}
function saveLedger(){try{localStorage.setItem(saveKey,JSON.stringify({level:contractIndex+1,difficulty,money,ownedWeapons,loadout,ammoState,utilityUses,ledgerStats,ledgerChallenges,ownedTraits,equippedTrait,survivalCheckpoint,savedAt:Date.now()}));}catch{}}
// Route every legacy autosave call through the ledger-aware serializer so
// firing, reloading, shopping, and contract completion cannot erase challenges.
saveArmory=saveLedger;
function announceCompletedChallenges(){
  for(const [id,c] of Object.entries(weaponChallenges)){if(c.immediate||ledgerChallenges[id]||!c.goal)continue;if(challengeProgress(id)>=c.goal){ledgerChallenges[id]=true;toast(`CHALLENGE COMPLETE // ${weaponDefs[id].name} AVAILABLE IN SHOP`);}}
}
function recordLedgerKills(weaponId,deadBefore){
  const newKills=enemies.filter(e=>e.dead&&!deadBefore.has(e));if(!newKills.length)return;
  const def=weaponDefs[weaponId];if(!def)return;
  ledgerStats.totalKills+=newKills.length;
  if(weaponId==='pistol')ledgerStats.pistolKills+=newKills.length;
  if(weaponId==='smg'||weaponId==='tommygun')ledgerStats.smgKills+=newKills.length;
  if(def.slot==='primary'){ledgerStats.meleeKills+=newKills.length;if(weaponId==='brassknuckles')ledgerStats.knuckleKills+=newKills.length;}
  for(const enemy of newKills){const distance=enemy.group.position.distanceTo(camera.position);if(distance<=7)ledgerStats.closeRangeKills++;if(distance>=18)ledgerStats.longRangeKills++;}
  announceCompletedChallenges();saveLedger();
}
const ledgerHitScan=hitScan;hitScan=function(type){const weaponId=weaponMode;const deadBefore=new Set(enemies.filter(e=>e.dead));const healthBefore=new Map(enemies.filter(e=>!e.dead).map(e=>[e,e.health]));ledgerHitScan(type);if(weaponId==='baseballbat'){for(const [enemy,health] of healthBefore){if(enemy.health<health){ledgerStats.batHits++;const away=enemy.group.position.clone().sub(camera.position);away.y=0;if(away.lengthSq())enemy.group.position.addScaledVector(away.normalize(),.28);}}}recordLedgerKills(weaponId,deadBefore);};
const ledgerSniperScan=sniperPenetrationScan;sniperPenetrationScan=function(){const deadBefore=new Set(enemies.filter(e=>e.dead));ledgerSniperScan();recordLedgerKills('sniper',deadBefore);};
const ledgerCompleteContract=completeContract;completeContract=function(){const wasStarted=started;ledgerCompleteContract();if(wasStarted){ledgerStats.contractsCompleted++;if(activeMode==='survival')ledgerStats.wavesCompleted++;announceCompletedChallenges();saveLedger();}};

// Extra settings and the main-menu-only developer code.
const ledgerSettings={fov:75,reducedMotion:false,highContrast:false};
function applyLedgerSettings(){
  document.querySelector('#game-shell')?.classList.toggle('high-contrast-hud',ledgerSettings.highContrast);
  const menuFov=document.querySelector('#menu-fov-slider');if(menuFov)menuFov.value=ledgerSettings.fov;
  const reduced=document.querySelector('#menu-reduced-motion');if(reduced)reduced.checked=ledgerSettings.reducedMotion;
  const contrast=document.querySelector('#menu-high-contrast');if(contrast)contrast.checked=ledgerSettings.highContrast;
  try{localStorage.setItem(`${saveKey}-settings`,JSON.stringify(ledgerSettings));}catch{}
}
try{Object.assign(ledgerSettings,JSON.parse(localStorage.getItem(`${saveKey}-settings`)||'{}'));}catch{}
applyLedgerSettings();
document.querySelector('#menu-fov-slider').oninput=e=>{ledgerSettings.fov=Number(e.target.value);applyLedgerSettings();};
document.querySelector('#menu-reduced-motion').onchange=e=>{ledgerSettings.reducedMotion=e.target.checked;applyLedgerSettings();};
document.querySelector('#menu-high-contrast').onchange=e=>{ledgerSettings.highContrast=e.target.checked;applyLedgerSettings();};
document.querySelector('#menu-reset-save').onclick=()=>{
  if(!confirm('Reset all saved Ledger data? This cannot be undone.'))return;
  localStorage.removeItem(saveKey);localStorage.removeItem(`${saveKey}-settings`);location.reload();
};
const settingsAimCamera=updateAimCamera;updateAimCamera=function(dt){const target=aiming?(weaponMode==='sniper'?28:48):ledgerSettings.fov;camera.fov=THREE.MathUtils.damp(camera.fov,target,14,dt);camera.updateProjectionMatrix();};
const settingsPresentation=updateFirstPersonPresentation;updateFirstPersonPresentation=function(dt){settingsPresentation(dt);if(ledgerSettings.reducedMotion){const model=currentFPModel();if(model){model.position.x=THREE.MathUtils.damp(model.position.x,model.userData.fpBase?.position.x??model.position.x,18,dt);model.rotation.z=THREE.MathUtils.damp(model.rotation.z,model.userData.fpBase?.rotation.z??model.rotation.z,18,dt);}}};
let devMode=false,devBuffer='';
function showDevPanel(){devMode=true;document.querySelector('#dev-panel').classList.remove('hidden');toast('DEVELOPER MODE ENABLED');}
function closeDevPanel(){document.querySelector('#dev-panel').classList.add('hidden');}
document.querySelector('#dev-cash-button').onclick=()=>{money+=5000;saveLedger();updateHUD();toast('ADMIN // $5,000 ADDED');};
document.querySelector('#dev-unlock-button').onclick=()=>{Object.keys(weaponDefs).forEach(id=>{ownedWeapons[id]=true;if(weaponDefs[id].uses)utilityUses[id]=weaponDefs[id].uses;if(weaponDefs[id].magazine&&!ammoState[id])ammoState[id]={ammo:weaponDefs[id].magazine,reserve:weaponDefs[id].reserve};});saveLedger();updateHUD();toast('ADMIN // ALL WEAPONS UNLOCKED');};
document.querySelector('#dev-challenge-button').onclick=()=>{Object.entries(weaponChallenges).forEach(([id,c])=>{if(c.goal){ledgerStats[c.stat]=Math.max(ledgerStats[c.stat]||0,c.goal);ledgerChallenges[id]=true;}});saveLedger();toast('ADMIN // ALL CHALLENGES COMPLETE');};
document.querySelector('#dev-close-button').onclick=closeDevPanel;
addEventListener('keydown',e=>{
  const menuVisible=!started&&!document.querySelector('#start-screen')?.classList.contains('hidden');
  if(!menuVisible)return;
  if(e.key.length===1){devBuffer=(devBuffer+e.key.toLowerCase()).replace(/[^a-z]/g,'').slice(-14);if(devBuffer.endsWith('mafiagametest')||devBuffer.endsWith('mafiadev'))showDevPanel();}
});

function ledgerWeaponCard(id,action){
  const w=weaponDefs[id],owned=!!ownedWeapons[id],equipped=Object.values(loadout).includes(id),ready=challengeReady(id),c=weaponChallenges[id];
  const meta=w.slot==='utility'?`USES ${utilityUses[id]??w.uses}`:`DMG ${w.damage}${w.headDamage?` / HEAD ${w.headDamage}`:''} &nbsp; RATE ${w.fireRate}ms${w.magazine?`<br>MAG ${w.magazine} / RANGE ${w.range}`:''}`;
  const status=owned?'OWNED':ready?'UNLOCKED // PURCHASE REQUIRED':'LOCKED // CHALLENGE REQUIRED';
  const button=owned?(equipped?'EQUIPPED':'EQUIP'):ready?'BUY':'LOCKED';
  return `<article class="weapon-card ${equipped?'equipped':''} ${!ready&&!owned?'locked-card':''}"><div class="slot-label">${w.slot==='primary'?'MELEE':w.slot.toUpperCase()}</div><h3>${w.name}</h3><div class="weapon-meta">${meta}</div><div class="weapon-price">${owned?'<span class="owned-tag">OWNED</span>':`$${w.price}`}</div><div class="weapon-desc">${w.description}</div><div class="challenge-status">${status}</div><div class="challenge-progress">${challengeLabel(id)}</div><button data-action="${action}" data-weapon="${id}">${button}</button></article>`;
}
weaponCard=ledgerWeaponCard;
bindArmoryButtons=function(){document.querySelectorAll('[data-action]').forEach(btn=>btn.onclick=()=>{const id=btn.dataset.weapon;if(btn.dataset.action==='buy'){const w=weaponDefs[id];if(!challengeReady(id)){toast(`LOCKED // ${challengeLabel(id)}`);return;}if(ownedWeapons[id]){toast('Already owned');return;}if(money<w.price){toast(`Need $${w.price-money} more`);return;}money-=w.price;ownedWeapons[id]=true;if(w.slot==='utility')utilityUses[id]=w.uses;else if(w.magazine)ammoState[id]={ammo:w.magazine,reserve:w.reserve};saveLedger();updateHUD();toast(`${w.name} purchased // added to locker`);renderShop();}else{const slot=weaponDefs[id].slot;loadout[slot]=id;saveLedger();toast(`${weaponDefs[id].name} assigned to ${slot}`);renderLoadout();}});};
const ledgerRenderShop=renderShop;renderShop=function(){ledgerRenderShop();document.querySelectorAll('[data-action]').forEach(btn=>{if(btn.disabled)btn.title='Complete the challenge shown above first';});};

// A new run always starts healthy, including Play/Next Contract after returning
// to the menu. This also clears leftover movement/recoil state from the prior run.
const cleanStartGame=startGame;startGame=function(){
  player.health=100;player.dead=false;player.velocity.set(0,0,0);player.stamina=100;adrenalineUntil=0;
  cleanStartGame();updateHUD();
};

function ensureMuzzleFlash(group){
  if(!group)return;
  if(!group.userData.flash){
    const flash=new THREE.Mesh(new THREE.ConeGeometry(.12,.34,8),new THREE.MeshBasicMaterial({color:0xffe7a0,transparent:true,opacity:.98,depthTest:false}));
    flash.rotation.x=-Math.PI/2;flash.position.set(0,.1,-1.12);flash.visible=false;group.userData.flash=flash;group.add(flash);
  }
  if(!group.userData.flashLight){const light=new THREE.PointLight(0xffa52f,0,2.8);light.position.set(0,.1,-1.05);group.userData.flashLight=light;group.add(light);}
}
Object.values(weaponModels).forEach(ensureMuzzleFlash);
function flashEveryFirearm(group){
  if(!group)return;ensureMuzzleFlash(group);const flash=group.userData.flash,light=group.userData.flashLight;
  flash.visible=true;flash.scale.setScalar(.9+Math.random()*.45);flash.rotation.z=Math.random()*Math.PI;light.intensity=4.5;
  setTimeout(()=>{flash.visible=false;flash.scale.setScalar(1);light.intensity=0;},75);
}
const firearmWithFlash=fireSelectedGun;fireSelectedGun=function(){
  const before=ammo,gun=weaponModels[weaponMode],def=weaponDefs[weaponMode];firearmWithFlash();
  if(equippedSlot==='secondary'&&def?.slot==='secondary'&&before>0&&ammo===before-1)flashEveryFirearm(gun);
};

// Last-resort runtime safety layer for the legacy compatibility stack.
const unsafeAttack=attack;
attack=function(type){try{unsafeAttack(type);}catch(error){console.error('Melee recovered:',error);player.attackType=type==='jab'?'jab':'slash';player.attackUntil=performance.now()+280;player.attackCooldown=performance.now()+300;}};
const unsafeFire=fireSelectedGun;
fireSelectedGun=function(){try{unsafeFire();}catch(error){console.error('Fire recovered:',error);reloading=false;toast('WEAPON RECOVERED // CLICK AGAIN');updateHUD();}};
const unsafeUtility=useUtility;
useUtility=function(){try{unsafeUtility();}catch(error){console.error('Utility recovered:',error);toast('UTILITY RECOVERED // TRY AGAIN');updateHUD();}};

function clearScreenEffects(){
  const flash=document.querySelector('#utility-flash');if(flash){flash.classList.remove('utility-flash-active');flash.style.opacity='0';}
  document.querySelector('#game-shell')?.classList.remove('damage-flash','damage-tilt','adrenaline-boost');
  document.querySelector('#wave-clear-banner')?.classList.add('hidden');
}

const unsafeStartGame=startGame;
startGame=function(){
  clearScreenEffects();
  try{unsafeStartGame();}
  catch(error){
    console.error('Start recovered:',error);
    started=true;paused=false;player.dead=false;player.health=100;player.stamina=100;
    document.querySelector('#start-screen')?.classList.add('hidden');
    document.querySelector('#hud')?.classList.remove('hidden');
    clearEnemies();targetCount=2;defeated=0;
    spawnEnemy(-5,-12,'rival');spawnEnemy(5,-20,'rival');
    equipWeapon('knife');updateHUD();toast('RUN RECOVERED // TWO HOSTILES DEPLOYED');
  }
  if(started&&enemies.filter(e=>!e.dead).length===0){
    targetCount=Math.max(2,targetCount||2);defeated=0;
    spawnEnemy(-5,-12,'rival');spawnEnemy(5,-20,'rival');
    updateHUD();
  }
};

// Never leave a run in a half-started state if an optional visual or saved
// item throws during contract setup. Gameplay gets a small fallback encounter.
const guardedContractStart=beginContract;
beginContract=function(){
  try{guardedContractStart();}
  catch(error){
    console.error('Contract setup recovered:',error);
    clearEnemies();targetCount=2;defeated=0;modeCompleteLock=false;
    spawnEnemy(-5,-12,'rival');spawnEnemy(5,-20,'rival');
    updateHUD();toast('CONTRACT RECOVERED // BACKUP HOSTILES DEPLOYED');
  }
};

// Death sends survival runs back to the last confirmed checkpoint, not the
// wave that was in progress. Other modes keep their normal retry behavior.
document.querySelector('#retry-button').onclick=()=>{
  if(activeMode==='survival'){
    modeWave=Math.max(1,survivalCheckpoint);
    toast(`RETURNING TO CHECKPOINT // WAVE ${modeWave}`);
  }
  document.querySelector('#death-screen')?.classList.add('hidden');
  startGame();
};

// Stable gameplay core. The file previously wrapped the same four functions
// repeatedly; these final implementations are the only ones used by the loop
// for movement, combat, and enemy navigation.
attack=function(type){
  const now=performance.now();
  if(!started||paused||player.dead||equippedSlot!=='primary'||player.attackUntil>now||player.attackCooldown>now)return;
  const id=weaponMode,def=weaponDefs[id]||weaponDefs.knife;
  player.attackType=(type==='jab'||id==='crowbar'||id==='brassknuckles')?'jab':'slash';
  player.attackUntil=now+(id==='switchblade'?110:id==='baseballbat'?360:id==='crowbar'?520:280);
  player.attackCooldown=now+(id==='switchblade'?110:Math.max(180,def.fireRate||280));
  player.attackResolved=false;sound('swing');
};

fireSelectedGun=function(){
  if(!started||paused||player.dead||equippedSlot!=='secondary'||reloading)return;
  const def=weaponDefs[weaponMode];if(!def||!def.magazine)return;
  const now=performance.now();if(now<pistolCooldown)return;
  const state=ammoState[weaponMode]||(ammoState[weaponMode]={ammo:def.magazine,reserve:def.reserve});
  if(state.ammo<=0){reloadPistol();return;}
  const cycle=weaponMode==='tommygun'?Math.max(42,def.fireRate*(player.health<40?.62:1)):def.fireRate;
  pistolCooldown=now+cycle;state.ammo--;ammo=state.ammo;reserveAmmo=state.reserve;shotWeapon=weaponMode;
  const gun=weaponModels[weaponMode]||pistol;if(gun){gun.visible=true;gun.userData.recoil=1;if(gun.userData.flash){gun.userData.flash.visible=true;setTimeout(()=>gun.userData.flash.visible=false,70);}}
  sound('swing');
  try{if(weaponMode==='sniper')sniperPenetrationScan();else if(weaponMode==='shotgun'){for(let i=0;i<6;i++)hitScan('pistol');}else hitScan('pistol');}catch(error){console.error('Gun hit scan recovered:',error);}
  saveArmory();updateHUD();
};

// Initialize the safehouse cash readout immediately on page load. Previously
// it only refreshed after entering gameplay, so saved cash could appear as $0
// on the main menu.
const menuCash=document.querySelector('#menu-money');
if(menuCash)menuCash.textContent=`$${Math.max(0,Number(money)||0)}`;

// A final kill can be reported by both a weapon callback and the live-enemy
// safety check. Lock completion by wave so one wave cannot pay or advance twice.
let lastCompletedSurvivalWave=0;
const waveSafeComplete=completeContract;
completeContract=function(){
  if(activeMode==='survival'){
    if(lastCompletedSurvivalWave===modeWave)return;
    lastCompletedSurvivalWave=modeWave;
  }
  waveSafeComplete();
};
const waveSafeExit=exitToMenu;
exitToMenu=function(){lastCompletedSurvivalWave=0;waveSafeExit();};

// Hitman contracts use a dense crowd: the original six contacts remain, and
// these additional rivals make the target identification problem meaningful.
const crowdHitmanBegin=beginContract;
beginContract=function(){
  crowdHitmanBegin();
  if(activeMode!=='hitman')return;
  for(let i=0;i<10;i++){
    spawnEnemy(0,0,'rival');
    const enemy=enemies[enemies.length-1];
    enemy.friendly=false;enemy.aggro=true;enemy.type='flanker';enemy.aiKind='flanker';
    enemy.bodyMat.color.set(0x46383a);enemy.body.material=enemy.bodyMat;enemy.arm1.material=enemy.bodyMat;enemy.arm2.material=enemy.bodyMat;
  }
  updateModeHUD();
};

// Interior contacts do not broadcast their UI through walls. Once the player
// closes in, the label and health bar become readable again.
function isDistrictInterior(x,z){
  return (x>-45&&x<-25&&z>4&&z<24)||(x>25&&x<45&&z>4&&z<24)||
    (x>-45&&x<-25&&z>-21&&z<1)||(x>25&&x<45&&z>-24&&z<-6)||
    (x>-12&&x<-6&&z>-63&&z<-57);
}
const districtRepairLabels=repairEnemyLabels;
repairEnemyLabels=function(){
  districtRepairLabels();
  for(const enemy of enemies){
    if(!enemy?.group)continue;
    const label=enemy.group.children.find(child=>child.isSprite&&child.position.y>2.3);
    const distance=Math.hypot(enemy.group.position.x-camera.position.x,enemy.group.position.z-camera.position.z);
    const concealed=isDistrictInterior(enemy.group.position.x,enemy.group.position.z)&&distance>12;
    if(label)label.visible=!concealed;
    if(enemy.healthUI)enemy.healthUI.visible=!concealed;
  }
};

function throwUtilityKnife(){
  const origin=camera.getWorldPosition(new THREE.Vector3()),dir=new THREE.Vector3(0,0,-1).applyQuaternion(camera.quaternion).normalize();
  const ray=new THREE.Raycaster(origin,dir,0,18),targets=[];for(const e of enemies){if(!e.dead)targets.push(e.body,e.head);}
  const hit=ray.intersectObjects(targets,false)[0];const end=hit?.point||origin.clone().addScaledVector(dir,18);
  const knifeMesh=new THREE.Mesh(new THREE.BoxGeometry(.045,.045,.48),new THREE.MeshStandardMaterial({color:0xdce5e6,metalness:.85,roughness:.16}));knifeMesh.position.copy(origin);knifeMesh.quaternion.setFromUnitVectors(new THREE.Vector3(0,0,-1),dir);scene.add(knifeMesh);
  const startedAt=performance.now(),travel=()=>{const p=Math.min(1,(performance.now()-startedAt)/130);knifeMesh.position.lerpVectors(origin,end,p);if(p<1)requestAnimationFrame(travel);else{scene.remove(knifeMesh);knifeMesh.geometry.dispose();knifeMesh.material.dispose();}};requestAnimationFrame(travel);
  if(!hit)return;
  const enemy=enemies.find(e=>e.body===hit.object||e.head===hit.object);if(!enemy)return;const headshot=hit.object===enemy.head;enemy.health-=headshot?66:44;enemy.hitUntil=performance.now()+260;impactMark(enemy,headshot);bloodBurst(enemy,headshot);sound('hit');
  if(enemy.health<=0&&!enemy.dead){enemy.dead=true;defeated++;toast('THROWING KNIFE // TARGET HANDLED');if(defeated>=targetCount)setTimeout(completeContract,250);}
  updateHUD();
}

useUtility=function(){
  if(!started||paused||equippedSlot!=='utility')return;
  const id=loadout.utility,uses=utilityUses[id]??0;if(uses<=0){toast('Utility depleted');return;}
  utilityUses[id]=uses-1;
  if(id==='medpack')player.health=Math.min(100,player.health+35);
  if(id==='adrenaline'){player.stamina=100;adrenalineUntil=performance.now()+5000;}
  if(id==='throwingknife')throwUtilityKnife();
  if(id==='molotov')createMolotovFire();
  saveArmory();updateHUD();toast(`${weaponDefs[id]?.name||'Utility'} used`);
};

function createMolotovFire(){
  const forward=new THREE.Vector3(0,0,-1).applyQuaternion(camera.quaternion);forward.y=0;forward.normalize();
  const center=camera.position.clone().addScaledVector(forward,4.4);center.y=.04;
  const group=new THREE.Group();group.position.copy(center);
  const ground=new THREE.Mesh(new THREE.CylinderGeometry(2.25,2.45,.035,16),new THREE.MeshBasicMaterial({color:0xff6a1a,transparent:true,opacity:.68,depthWrite:false}));
  group.add(ground);
  for(let i=0;i<7;i++){const flame=new THREE.Mesh(new THREE.ConeGeometry(.22+Math.random()*.2,.8+Math.random()*.6,7),new THREE.MeshBasicMaterial({color:i%2?0xffb21c:0xff3b16,transparent:true,opacity:.88,depthWrite:false}));flame.position.set((Math.random()-.5)*2.5,.35+Math.random()*.25,(Math.random()-.5)*2.5);group.add(flame);}
  const smoke=new THREE.Mesh(new THREE.SphereGeometry(2.2,12,10),new THREE.MeshBasicMaterial({color:0x252525,transparent:true,opacity:.46,depthWrite:false}));smoke.position.y=1.65;group.add(smoke);scene.add(group);
  utilityEffects.push({mesh:group,until:performance.now()+5200,fire:true,nextDamage:0});
  toast('MOLOTOV IMPACT // AREA BURNING');
}
function damageMolotovEnemy(enemy){
  enemy.health-=9;enemy.hitUntil=performance.now()+220;enemy.hitWave=performance.now();bloodBurst(enemy,false);enemy.healthFill.scale.x=.9*Math.max(0,enemy.health/enemy.maxHealth);
  if(enemy.health>0)return;
  enemy.dead=true;
  if(activeMode==='hitman'){if(!enemy.isTarget)failHitmanContract();else{defeated=1;setTimeout(()=>{if(started)completeContract();},250);}}
  else{defeated++;toast('Target handled // FIRE');if(defeated>=targetCount)setTimeout(completeContract,250);}
}
const utilityEffectsWithFire=updateUtilityEffects;
updateUtilityEffects=function(){
  utilityEffectsWithFire();const now=performance.now();
  for(const fx of utilityEffects){if(!fx.fire||now<fx.nextDamage)continue;fx.nextDamage=now+420;for(const enemy of enemies){if(enemy.dead)continue;const dx=enemy.group.position.x-fx.mesh.position.x,dz=enemy.group.position.z-fx.mesh.position.z;if(Math.hypot(dx,dz)<=2.6)damageMolotovEnemy(enemy);}}
};

update=function(dt){
  if(!started||paused)return;
  const forward=new THREE.Vector3(-Math.sin(player.yaw),0,-Math.cos(player.yaw));
  const right=new THREE.Vector3(Math.cos(player.yaw),0,-Math.sin(player.yaw));
  const move=new THREE.Vector3();if(keys.KeyW)move.add(forward);if(keys.KeyS)move.sub(forward);if(keys.KeyD)move.add(right);if(keys.KeyA)move.sub(right);if(move.lengthSq())move.normalize();
  const sprint=(keys.ShiftLeft||keys.ShiftRight)&&move.lengthSq()>0&&player.stamina>0;const lowHealthBoost=traitActive('lastLegs')&&player.health<=35?1.18:1;const strideBoost=traitActive('longStride')?1.15:1;const speed=(sprint?10.5:7.2)*strideBoost*lowHealthBoost*(performance.now()<adrenalineUntil?1.75:1);
  const staminaDrain=traitActive('ironLungs')?-17:-28;player.stamina=THREE.MathUtils.clamp(player.stamina+(sprint?staminaDrain:18)*dt,0,100);player.velocity.x=THREE.MathUtils.damp(player.velocity.x,move.x*speed,20,dt);player.velocity.z=THREE.MathUtils.damp(player.velocity.z,move.z*speed,20,dt);player.velocity.y-=19*dt;
  const nx=camera.position.x+player.velocity.x*dt,nz=camera.position.z+player.velocity.z*dt;if(!blockedAt(nx,camera.position.z,.52))camera.position.x=nx;if(!blockedAt(camera.position.x,nz,.52))camera.position.z=nz;camera.position.y=Math.max(1.65,camera.position.y+player.velocity.y*dt);if(camera.position.y<=1.65){player.velocity.y=0;player.grounded=true;}
  const now=performance.now();const model=currentFPModel();if(model){const active=player.attackUntil>now;const attackDuration=weaponMode==='switchblade'?110:weaponMode==='baseballbat'?360:weaponMode==='crowbar'?520:280;if(active){const p=Math.min(1,1-(player.attackUntil-now)/attackDuration),wave=Math.sin(p*Math.PI);if(weaponMode==='switchblade'){const handoff=p<.5?p*2:(p-1)*2;model.rotation.z=.18+handoff*1.05;model.rotation.x=-.35-Math.sin(p*Math.PI)*.25;model.position.z=(model.userData.fpBase?.position.z??-.68)-Math.sin(p*Math.PI)*.1;}else{model.rotation.z=(player.attackType==='jab'?.18:.18+wave*1.35);model.rotation.x=-.35-wave*.7;model.position.z=(model.userData.fpBase?.position.z??-.68)-(player.attackType==='jab'?wave*.42:0);}}else if(player.attackUntil&& !player.attackResolved){player.attackResolved=true;try{hitScan(player.attackType==='slash'?'slash':'jab');}catch(error){console.error('Melee hit scan recovered:',error);}}
  }
  updateHUD();
};

updateModeAI=function(dt){
  if(!started||paused)return;const now=performance.now();
  for(const e of enemies){if(e.dead){e.group.visible=false;continue;}if(e.friendly)continue;const dx=camera.position.x-e.group.position.x,dz=camera.position.z-e.group.position.z;const dist=Math.hypot(dx,dz);const detectionRange=(e.aggroRange||28)*(traitActive('lowProfile')?.65:1);if(dist>detectionRange)continue;if(e.aiKind==='ranged'&&dist<24&&now>e.nextShot){e.nextShot=now+(e.role==='federal'?3600:2800)+Math.random()*900;e.swingUntil=now+260;enemyFireFeedback(e,Math.random()<.3);}
    if(dist>1.5){const inv=1/Math.max(dist,.001);const speed=difficulty.enemySpeed*(e.type==='tank'?.82:e.role==='hitman'?1.15:1);const nx=e.group.position.x+dx*inv*speed*dt,nz=e.group.position.z+dz*inv*speed*dt;if(!blockedAt(nx,nz,.42)){e.group.position.x=nx;e.group.position.z=nz;}else if(!blockedAt(nx,e.group.position.z,.42))e.group.position.x=nx;else if(!blockedAt(e.group.position.x,nz,.42))e.group.position.z=nz;e.group.rotation.y=Math.atan2(dx,dz);}else if(now>e.attackAt){e.attackAt=now+1250;takeDamage((e.spec?.damage||difficulty.enemyDamage)*.55);}}
  if(started&&!modeCompleteLock&&targetCount>0&&defeated>=targetCount)completeContract();
};

// Survival chains waves in the arena instead of stopping at a completion
// screen between every round. Other modes keep their normal completion panel.
const normalContractComplete=completeContract;
completeContract=function(){
  if(activeMode!=='survival'){normalContractComplete();return;}
  if(!started||modeCompleteLock)return;
  modeCompleteLock=true;
  const reward=modeDefs.survival.reward+modeWave*20+targetCount*8;
  money+=reward;ledgerStats.contractsCompleted++;ledgerStats.wavesCompleted++;announceCompletedChallenges();saveLedger();
  const clearedWave=modeWave,isCheckpoint=clearedWave%3===0,banner=document.querySelector('#wave-clear-banner'),copy=document.querySelector('#wave-clear-copy');
  if(isCheckpoint)survivalCheckpoint=clearedWave+1;
  if(banner){if(copy)copy.textContent=isCheckpoint?`WAVE ${clearedWave} // CHECKPOINT REACHED // +$${reward}`:`WAVE ${clearedWave} CLEARED // +$${reward} // NEXT WAVE INCOMING`;banner.classList.remove('hidden','show');void banner.offsetWidth;banner.classList.add('show');setTimeout(()=>banner.classList.add('hidden'),isCheckpoint?2600:2400);}
  toast(`WAVE ${clearedWave} CLEARED // +$${reward}`);
  const savedRound={health:player.health,stamina:player.stamina,ammoState:JSON.parse(JSON.stringify(ammoState)),utilityUses:{...utilityUses},equippedSlot,weaponMode};
  if(isCheckpoint){
    saveLedger();document.exitPointerLock?.();document.querySelector('#hud')?.classList.add('hidden');
    const panel=document.querySelector('#complete-screen');if(panel){panel.classList.add('checkpoint-confirm');panel.classList.remove('hidden');panel.querySelector('.eyebrow').textContent='SAFEHOUSE // CHECKPOINT CONFIRMED';panel.querySelector('h2').textContent=`Wave ${clearedWave} secured`;if(copy)document.querySelector('#completion-copy').textContent=`Checkpoint ${survivalCheckpoint} is secured. Your next run starts at Wave ${survivalCheckpoint}. Cash earned: $${reward}.`;document.querySelector('#next-button').textContent=`Confirm // Start Wave ${survivalCheckpoint}`;}
    started=false;modeCompleteLock=false;return;
  }
  modeWave++;
  camera.position.set(0,1.65,8);player.velocity.set(0,0,0);player.grounded=true;modeCompleteLock=false;beginContract();
  player.health=savedRound.health;player.stamina=savedRound.stamina;ammoState=savedRound.ammoState;utilityUses=savedRound.utilityUses;
  const heldId=savedRound.equippedSlot==='utility'?loadout.utility:savedRound.weaponMode;
  if(heldId&&weaponDefs[heldId]&&ownedWeapons[heldId])equipWeapon(heldId);
  updateHUD();saveLedger();
};

addEventListener('mousedown',e=>{
  if(!started||paused||player.dead)return;
  if(e.button===0){
    if(equippedSlot==='secondary')fireSelectedGun();
    else if(equippedSlot==='utility')useUtility();
    else if(equippedSlot==='primary')attack('slash');
  }else if(e.button===2){
    if(equippedSlot==='secondary')setAiming(weaponMode==='sniper'?!aiming:true);
    else if(equippedSlot==='primary')attack('jab');
  }
});

// Stable health bars: keep the fill anchored to the left edge and hide the
// entire UI with the enemy, preventing stretched bars above dead bodies.
repairHealthBars=function(){
  for(const e of enemies){
    if(!e.healthUI||!e.healthFill)continue;
    e.healthUI.visible=!e.dead;
    const ratio=THREE.MathUtils.clamp((e.health||0)/(e.maxHealth||1),0,1);
    e.healthUI.position.y=e.role==='boss'?2.35:2.12;e.healthUI.renderOrder=100;
    for(const child of e.healthUI.children){
      child.renderOrder=100;
      if(child.material){child.material.depthTest=false;child.material.depthWrite=false;child.material.transparent=true;child.material.opacity=1;}
    }
    const fullWidth=e.role==='boss'?1.35:.9;
    for(const child of e.healthUI.children){if(child.isSprite)child.center.set(.5,.5);}
    e.healthFill.position.x=-fullWidth*(1-ratio)/2;
    e.healthFill.scale.set(fullWidth*ratio,e.role==='boss'?.075:.06,1);
  }
};

// Weapon-specific reload choreography, layered over the existing ammo logic.
const reliableReload=reloadPistol;
reloadPistol=function(){
  const id=weaponMode,def=weaponDefs[id],gun=weaponModels[id];
  if(!def||def.slot!=='secondary'||equippedSlot!=='secondary'||reloading)return;
  const base=gun?.userData.fpBase;if(!base)return reliableReload();
  const originalReload=def.reload||900,fastHands=traitActive('fastHands'),duration=originalReload*(fastHands?.7:1);
  const start=performance.now();
  if(fastHands)def.reload=Math.round(duration);
  reliableReload();
  def.reload=originalReload;
  const animate=()=>{
    if(!reloading||!gun)return;
    const p=Math.min(1,(performance.now()-start)/duration),wave=Math.sin(p*Math.PI);
    gun.position.y=base.position.y-wave*(id==='shotgun'?.12:.18);
    if(id==='revolver'){gun.rotation.x=base.rotation.x+wave*.55;gun.rotation.z=base.rotation.z+wave*.18;}
    else if(id==='shotgun'){gun.position.z=base.position.z+wave*.16;gun.rotation.x=base.rotation.x+wave*.24;}
    else if(id==='sniper'){gun.position.z=base.position.z+wave*.12;gun.rotation.x=base.rotation.x+wave*.3;}
    else if(id==='serviceRifle'){gun.position.z=base.position.z+wave*.14;gun.rotation.x=base.rotation.x+wave*.22;if(gun.userData.bolt)gun.userData.bolt.rotation.x=-.25+wave*1.7;}
    else {gun.rotation.x=base.rotation.x+wave*.42;gun.rotation.z=base.rotation.z-wave*.12;}
    if(p<1)requestAnimationFrame(animate);else if(id==='serviceRifle'&&gun.userData.bolt)gun.userData.bolt.rotation.x=-.25;
  };
  requestAnimationFrame(animate);
};

// Cleaner street rhythm: lane paint, curbs, and storefront thresholds make
// the existing alley read as one intentional neighborhood instead of loose props.
function addAlleyCleanup(){
  const paint=new THREE.MeshBasicMaterial({color:0xb7a56c,transparent:true,opacity:.5});
  for(let z=20;z>-47;z-=8){const stripe=new THREE.Mesh(new THREE.PlaneGeometry(.12,2.5),paint);stripe.rotation.x=-Math.PI/2;stripe.position.set(0,.006,z);scene.add(stripe);}
  const curbMat=new THREE.MeshStandardMaterial({color:0x687070,roughness:.95});
  box(.32,.16,74,curbMat,-10.35,.08,-12);box(.32,.16,74,curbMat,10.35,.08,-12);
  const doorMat=new THREE.MeshStandardMaterial({color:0x26343a,roughness:.65,metalness:.25});
  [[-23,9],[23,-8],[-23,-34],[23,-47]].forEach(([x,z])=>{const door=box(.08,2.2,1.3,doorMat,x<0?-23.35:23.35,1.1,z);door.userData.streetProp=true;});
}
addAlleyCleanup();

// THE DISTRICT blockout: a compact set of connected rooms around the original
// alley. Visual geometry and collision boxes are created together so the map
// stays simple, readable, and easy to replace with authored assets later.
const districtSpawnPoints=[];
function districtFloor(x,z,w,d,material=mats.road){box(w,.18,d,material,x,-.1,z);}
function districtWall(x,z,w,d,material=mats.wall){const wall=box(w,3.4,d,material,x,1.7,z);obstacles.push({x,z,w,d});return wall;}
function districtDoor(x,z,w=1.8,d=.45){const door=box(w,2.7,d,new THREE.MeshStandardMaterial({color:0x20282b,roughness:.72}),x,1.35,z);door.userData.locked=true;obstacles.push({x,z,w,d});return door;}
function districtLight(x,y,z,color=0xffb862){const light=new THREE.PointLight(color,4.5,10,2);light.position.set(x,y,z);scene.add(light);box(.3,.06,.3,new THREE.MeshBasicMaterial({color}),x,y-.22,z);}
function districtSpawn(x,z){districtSpawnPoints.push([x,z]);}
function buildDistrictBlockout(){
  const concrete=new THREE.MeshStandardMaterial({color:0x3c4547,roughness:.94});
  const dark=new THREE.MeshStandardMaterial({color:0x242b2d,roughness:1});
  const basement=new THREE.MeshStandardMaterial({color:0x1a2022,roughness:1});
  // Expand the street into a connected perimeter.
  districtFloor(0,-60,42,20);districtWall(-21,-60,.7,20,concrete);districtWall(21,-60,.7,20,concrete);districtWall(0,-70,42,.7,concrete);
  // Warehouse: large west room with a storage room and two entrances.
  districtFloor(-35,14,20,20,concrete);districtWall(-35,4,20,.7,concrete);districtWall(-35,24,20,.7,concrete);districtWall(-45,14,.7,20,concrete);
  districtWall(-25,20,.7,8,concrete);districtWall(-25,8,.7,6,concrete);districtWall(-35,14,.55,7,concrete);districtWall(-35,20,.55,5,concrete);districtLight(-35,20,14,0xffb862);
  // Speakeasy: main bar room plus a backroom, open to the alley and corner.
  districtFloor(35,14,20,20,dark);districtWall(35,4,20,.7,dark);districtWall(35,24,20,.7,dark);districtWall(45,14,.7,20,dark);
  districtWall(25,20,.7,8,dark);districtWall(25,8,.7,6,dark);districtWall(35,18,20,.55,dark);districtWall(27,18,.55,5,dark);districtWall(43,18,.55,5,dark);districtLight(35,12,12,0xff6b39);districtLight(35,20,20,0xffa34f);
  // Office building: short corridor linking three small offices.
  districtFloor(-35,-10,20,22,concrete);districtWall(-35,1,20,.7,concrete);districtWall(-35,-21,20,.7,concrete);districtWall(-45,-10,.7,22,concrete);districtWall(-25,-17,.7,8,concrete);districtWall(-25,-5,.7,8,concrete);districtWall(-35,-10,.55,14,concrete);districtWall(-40,-10,10,.5,concrete);districtLight(-35,-4,0,0x8fc0cf);
  // Basement: dark, narrow rooms and a back shortcut. The staircase is a
  // simple stepped blockout; gameplay collision remains box based.
  districtFloor(35,-15,20,18,basement);districtWall(35,-24,20,.7,basement);districtWall(35,-6,20,.7,basement);districtWall(45,-15,.7,18,basement);districtWall(25,-21,.7,6,basement);districtWall(25,-9,.7,6,basement);districtWall(35,-15,.5,10,basement);districtLight(35,2,-15,0x547d91);
  for(let i=0;i<4;i++){const step=box(1.5,.25+i*.08,1.1,new THREE.MeshStandardMaterial({color:0x30383a}),24.5+i*.38,0.12+i*.04,-2.7-i*.85);obstacles.push({x:step.position.x,z:step.position.z,w:1.5,d:1.1});}
  // Locked doors and a hidden side room remain readable blockout landmarks.
  districtDoor(-25,2,1.6);districtDoor(25,2,1.6);districtDoor(45,-1,1.6);districtDoor(-45,-22,1.6);
  districtFloor(-9,-60,5,5,dark);districtWall(-9,-57.5,5,.45,dark);districtWall(-11.5,-60,.45,5,dark);districtWall(-6.5,-60,.45,5,dark);districtLight(-9,3,-60,0xffc266);
  // Spawn points span the alley, rooms, corridors, and street corner.
  [[-17,15],[-36,10],[-41,20],[-29,20],[17,15],[36,10],[41,20],[29,20],[-17,-10],[-36,-16],[-41,-4],[-29,-4],[17,-15],[36,-20],[41,-10],[29,-10],[-14,-60],[0,-64],[14,-60],[-5,12],[5,-30],[0,-45]].forEach(([x,z])=>districtSpawn(x,z));
}
buildDistrictBlockout();

// Enclose the blockout with a simple high ceiling so it reads as one district
// rather than separate floating rooms. It is above the player and adds no
// gameplay collision.
const districtRoof=box(140,.24,132,new THREE.MeshStandardMaterial({color:0x151b1d,roughness:1}),0,7,-25);
districtRoof.userData.districtRoof=true;

// THE DISTRICT city expansion: broad streets and varied building fronts make
// the original alley read as one neighborhood instead of a repeated room grid.
function buildCityExpansion(){
  const asphalt=new THREE.MeshStandardMaterial({color:0x1b2427,roughness:.86});
  const sidewalk=new THREE.MeshStandardMaterial({color:0x596064,roughness:.94});
  const brickA=new THREE.MeshStandardMaterial({color:0x493638,roughness:.96});
  const brickB=new THREE.MeshStandardMaterial({color:0x37474a,roughness:.94});
  const concrete=new THREE.MeshStandardMaterial({color:0x56575a,roughness:.98});
  const glass=new THREE.MeshStandardMaterial({color:0x3b777d,emissive:0x102b30,roughness:.2,metalness:.18});
  const gold=new THREE.MeshStandardMaterial({color:0xb87935,emissive:0x241307,roughness:.55});
  const cityFloor=(w,d,x,z,mat=asphalt)=>box(w,.16,d,mat,x,-.12,z);
  const facade=(x,z,w,d,h,mat,labelColor)=>{
    box(w,h,d,mat,x,h/2,z);
    const frontZ=z<0?z+d/2+.04:z-d/2-.04;
    for(let row=0;row<Math.min(2,Math.max(2,Math.floor(h/2.2)));row++)for(let col=0;col<Math.min(3,Math.max(2,Math.floor(w/5)));col++){
      const wx=x-w/2+2.2+col*4.6, wy=1.8+row*2.15;
      if(Math.abs(wx-x)>w/2-1.4||wy>h-.6)continue;
      const window=box(1.65,.9,.06,glass,wx,wy,frontZ);window.userData.cityProp=true;
    }
    const sign=box(Math.min(w-2,7),.6,.08,new THREE.MeshStandardMaterial({color:labelColor,emissive:labelColor,emissiveIntensity:.16}),x,h*.58,frontZ+(z<0?.02:-.02));sign.userData.cityProp=true;
    return {x,z,w,d};
  };
  cityFloor(112,18,0,-31);cityFloor(112,13,0,-67);cityFloor(18,112,0,-22);
  box(2.5,.12,112,sidewalk,-11.5,.02,-22);box(2.5,.12,112,sidewalk,11.5,.02,-22);
  box(112,.12,2.5,sidewalk,0,.02,-40);box(112,.12,2.5,sidewalk,0,.02,-58);
  const blocks=[[-56,14,22,24,8,brickA,0x9d4d3d], [56,14,22,24,11,brickB,0xc2823e], [-56,-16,22,25,6,concrete,0x477d83], [56,-17,22,25,9,brickA,0x8a3f4c], [-56,-49,22,20,12,brickB,0xd09a45], [56,-49,22,20,7,concrete,0x5f9b9d], [-56,-78,25,18,10,brickA,0xb55d42], [56,-78,25,18,13,brickB,0x9e783d]];
  for(const [x,z,w,d,h,mat,color] of blocks){const b=facade(x,z,w,d,h,mat,color);obstacles.push(b);}
  // Distinct corner details: a diner canopy, loading dock, and fire escapes.
  box(8,.22,2.3,gold,-56,2.4,1.8);box(7,.2,2.2,gold,56,3.2,-2.2);
  for(const x of [-56,56])for(const z of [14,-49]){box(7,.12,.12,new THREE.MeshStandardMaterial({color:0x171b1c,metalness:.65}),x,3.3,z-10.8);box(.12,2.8,.12,new THREE.MeshStandardMaterial({color:0x171b1c,metalness:.65}),x-3.1,1.9,z-10.8);box(.12,2.8,.12,new THREE.MeshStandardMaterial({color:0x171b1c,metalness:.65}),x+3.1,1.9,z-10.8);}
  for(const [x,z] of [[-22,-31],[22,-31],[-22,-67],[22,-67],[-8,-40],[8,-40]]){const pole=box(.12,4,.12,new THREE.MeshStandardMaterial({color:0x1a2021,metalness:.55}),x,2,z);const lamp=box(.55,.12,.28,new THREE.MeshBasicMaterial({color:0xffc66e,emissive:0xff8b30}),x,4,z);pole.userData.cityProp=true;lamp.userData.cityProp=true;const light=new THREE.PointLight(0xffb267,2.8,9,2);light.position.set(x,3.8,z);scene.add(light);}
  // Painted lane breaks and crosswalks improve orientation in the wider map.
  const paint=new THREE.MeshBasicMaterial({color:0xb9a36b,transparent:true,opacity:.52});
  for(const z of [-31,-67])for(let x=-44;x<=44;x+=4){const mark=new THREE.Mesh(new THREE.PlaneGeometry(1.8,.18),paint);mark.rotation.x=-Math.PI/2;mark.position.set(x,.01,z);scene.add(mark);}
}
buildCityExpansion();

// Keep the expanded blockout enclosed even where an area is intentionally
// open. These are collision-only borders, so they do not add visible clutter.
obstacles.push({x:-46,z:-20,w:.8,d:100},{x:46,z:-20,w:.8,d:100},{x:0,z:-70.5,w:92,d:.8},{x:0,z:30.5,w:92,d:.8});
for(let i=obstacles.length-1;i>=0;i--){const o=obstacles[i];if((o.x===-46||o.x===46)&&o.w===.8&&o.d===100)obstacles.splice(i,1);}
obstacles.push({x:-70,z:-24,w:.8,d:132},{x:70,z:-24,w:.8,d:132},{x:0,z:-90,w:140,d:.8},{x:0,z:40,w:140,d:.8});

// Final low-poly art pass: add readable silhouettes and remove the “debug
// block” feeling without changing collision or combat hitboxes.
function finishEnemySilhouette(e){
  if(!e||e.visualPolish)return;e.visualPolish=true;
  const jacket=new THREE.Mesh(new THREE.BoxGeometry(.34,.5,.035),new THREE.MeshStandardMaterial({color:e.spec?.color||0x563c3b,roughness:.72}));
  jacket.position.set(0,.88,-.245);e.group.add(jacket);
  const collarMat=new THREE.MeshStandardMaterial({color:0xd1c1a2,roughness:.8});
  const collarL=new THREE.Mesh(new THREE.BoxGeometry(.06,.2,.035),collarMat),collarR=collarL.clone();
  collarL.position.set(-.08,1.16,-.27);collarR.position.set(.08,1.16,-.27);collarL.rotation.z=-.35;collarR.rotation.z=.35;e.group.add(collarL,collarR);
  const shoeMat=new THREE.MeshStandardMaterial({color:0x101417,roughness:.92});
  for(const x of [-.18,.18]){const shoe=new THREE.Mesh(new THREE.BoxGeometry(.24,.1,.38),shoeMat);shoe.position.set(x,-.23,-.07);e.group.add(shoe);}
  if(e.role==='officer'||e.role==='detective'||e.role==='federal'){
    const badge=new THREE.Mesh(new THREE.CircleGeometry(.055,8),new THREE.MeshStandardMaterial({color:0xe2b84e,metalness:.6,roughness:.25}));badge.rotation.x=-Math.PI/2;badge.position.set(.1,.92,-.275);e.group.add(badge);
  }
}
const polishedSpawnEnemy=spawnEnemy;
spawnEnemy=function(...args){polishedSpawnEnemy(...args);finishEnemySilhouette(enemies[enemies.length-1]);};

function finishWeaponModels(){
  for(const model of Object.values(weaponModels)){if(!model)continue;model.traverse(node=>{if(!node.isMesh||!node.material)return;node.castShadow=true;node.receiveShadow=true;node.material.roughness=Math.min(node.material.roughness??.7,.82);});}
  const pistolModel=weaponModels.pistol;
  if(pistolModel){
    const sight=new THREE.Mesh(new THREE.BoxGeometry(.045,.035,.09),new THREE.MeshStandardMaterial({color:0xc6a04d,metalness:.5,roughness:.3}));
    sight.position.set(0,.18,-.46);pistolModel.add(sight);
  }
}
finishWeaponModels();

function finishAlleyFacades(){
  const frameMat=new THREE.MeshStandardMaterial({color:0x252d30,metalness:.25,roughness:.7});
  const glassMat=new THREE.MeshStandardMaterial({color:0x6b9ba0,emissive:0x172d31,emissiveIntensity:.45,metalness:.15,roughness:.22});
  const warmMat=new THREE.MeshBasicMaterial({color:0xffbc62});
  [[-23.36,16],[-23.36,0],[-23.36,-17],[-23.36,-42],[23.36,10],[23.36,-5],[23.36,-25],[23.36,-44]].forEach(([x,z],i)=>{
    const window=box(.06,1.25,1.7,glassMat,x,3.05,z);window.userData.streetProp=true;
    box(.08,1.38,.08,frameMat,x+(x<0?.01:-.01),3.05,z-.88);box(.08,1.38,.08,frameMat,x+(x<0?.01:-.01),3.05,z+.88);
    box(.08,.08,1.85,frameMat,x+(x<0?.01:-.01),3.72,z);box(.08,.08,1.85,frameMat,x+(x<0?.01:-.01),2.38,z);
    if(i%2===0){const glow=box(.04,.12,.7,warmMat,x+(x<0?.03:-.03),2.55,z);glow.userData.streetProp=true;}
  });
  scene.fog.color.set(0x263338);scene.background.set(0x263338);renderer.toneMappingExposure=1.18;
}
finishAlleyFacades();

// Darker late-night atmosphere: keep warm storefronts and HUD contrast so the
// alley feels criminal and moody without hiding enemies or pickups.
scene.background.set(0x171b20);scene.fog.color.set(0x171b20);renderer.setClearColor(0x171b20,1);renderer.toneMappingExposure=.88;
scene.traverse(object=>{if(object.isAmbientLight)object.intensity=.95;});

// Make number keys authoritative after all legacy key handlers have run.
addEventListener('keydown',e=>{
  if(e.code==='Digit1'){equipWeapon(loadout.primary||'knife');}
  if(e.code==='Digit2'){equipWeapon(loadout.secondary||'pistol');}
  if(e.code==='Digit3'){equipWeapon(loadout.utility||'medpack');}
});

// Final starter-state guard. Older saves may have been written before the
// utility slot existed, so repair it every time a contract starts.
const ensureStarterUtility=beginContract;
beginContract=function(){
  ownedWeapons.medpack=true;
  if(!weaponDefs[loadout.utility]||weaponDefs[loadout.utility].slot!=='utility')loadout.utility='medpack';
  if(!Number.isFinite(utilityUses.medpack)||utilityUses.medpack<1)utilityUses.medpack=2;
  ensureStarterUtility();
  const displayLevel=activeMode==='survival'?modeWave:contractIndex+1;
  const contractNumber=document.querySelector('#contract-number'),levelValue=document.querySelector('#level-value');
  if(contractNumber)contractNumber.textContent=String(displayLevel).padStart(2,'0');
  if(levelValue)levelValue.textContent=displayLevel;
  updateModeHUD();
  updateHUD();
  saveArmory();
};

// Completion fallback: some attack paths mark an enemy dead before their
// legacy defeated counter updates. Count the actual remaining targets so a
// cleared round can never stall at zero enemies.
const reliableModeAI=updateModeAI;
updateModeAI=function(dt){
  reliableModeAI(dt);
  if(!started||modeCompleteLock||targetCount<=0)return;
  const remaining=enemies.filter(e=>!e.dead&&(activeMode!=='hitman'||e.isTarget)).length;
  if(remaining===0){
    defeated=targetCount;
    updateHUD();
    completeContract();
  }
};

// Final shop controller. Keep the shop list explicit and bind one reliable
// click path so legacy menu handlers cannot double-charge or leave stale cards.
const shopWeaponIds=['knife','pistol','revolver','smg','tommygun','shotgun','sniper','serviceRifle','switchblade','baseballbat','crowbar','brassknuckles','medpack','molotov','adrenaline','throwingknife'];
renderShop=function(){
  const content=document.querySelector('#shop-content');
  if(!content)return;
  const cards=shopWeaponIds.filter(id=>weaponDefs[id]).map(id=>weaponCard(id,'buy')).join('');
  content.innerHTML=`<div class="money-display">AVAILABLE CASH <b>$${Math.max(0,Number(money)||0)}</b></div><div class="armory-grid">${cards}</div>`;
  content.querySelectorAll('[data-action="buy"]').forEach(btn=>{
    btn.onclick=()=>{
      const id=btn.dataset.weapon,w=weaponDefs[id];
      if(!w){toast('SHOP ERROR // ITEM NOT FOUND');return;}
      if(ownedWeapons[id]){toast(`${w.name} already owned`);return;}
      if(!challengeReady(id)){toast(`LOCKED // ${challengeLabel(id)}`);return;}
      const price=Math.max(0,Number(w.price)||0),cash=Math.max(0,Number(money)||0);
      if(cash<price){toast(`NEED $${price-cash} MORE`);return;}
      money=cash-price;ownedWeapons[id]=true;
      if(w.slot==='utility')utilityUses[id]=Number(w.uses)||1;
      else if(w.magazine)ammoState[id]={ammo:w.magazine,reserve:w.reserve||0};
      saveLedger();updateHUD();toast(`${w.name} PURCHASED // ADDED TO LOCKER`);renderShop();
    };
  });
};

function normalizeArmoryState(){
  ownedWeapons.knife=true;ownedWeapons.pistol=true;ownedWeapons.medpack=true;
  if(!weaponDefs[loadout.primary]||weaponDefs[loadout.primary].slot!=='primary'||!ownedWeapons[loadout.primary])loadout.primary='knife';
  if(!weaponDefs[loadout.secondary]||weaponDefs[loadout.secondary].slot!=='secondary'||!ownedWeapons[loadout.secondary])loadout.secondary='pistol';
  if(!weaponDefs[loadout.utility]||weaponDefs[loadout.utility].slot!=='utility'||!ownedWeapons[loadout.utility])loadout.utility='medpack';
  if(!Number.isFinite(utilityUses.medpack)||utilityUses.medpack<1)utilityUses.medpack=2;
  saveLedger();
}
const reliableRenderShop=renderShop;
renderShop=function(){normalizeArmoryState();reliableRenderShop();};
const reliableRenderMenu=renderMenu;
renderMenu=function(name){normalizeArmoryState();reliableRenderMenu(name);};

// Last-resort shop renderer: it does not depend on the layered legacy card
// renderer, so one malformed saved item cannot turn the whole shop panel black.
function hardShopCard(id){
  const w=weaponDefs[id];
  if(!w)return '';
  const owned=Boolean(ownedWeapons[id]),ready=challengeReady(id),status=owned?'OWNED':ready?'AVAILABLE':'LOCKED';
  const button=owned?'OWNED':ready?'BUY':'VIEW CHALLENGE';
  const challengeInfo=ready||owned?'AVAILABLE TO PURCHASE':challengeLabel(id);
  return `<article class="weapon-card ${owned?'equipped':''}"><div class="slot-label">${w.slot==='primary'?'MELEE':String(w.slot).toUpperCase()}</div><h3>${w.name}</h3><div class="weapon-meta">${w.slot==='utility'?`USES ${w.uses||1}`:`DAMAGE ${w.damage||0}${w.headDamage?` / HEAD ${w.headDamage}`:''}${w.magazine?`<br>MAG ${w.magazine} / RANGE ${w.range}`:''}`}</div><div class="weapon-price">${owned?'OWNED':`$${Number(w.price)||0}`}</div><div class="weapon-desc">${w.description||''}</div><div class="challenge-status">${status}</div><div class="challenge-progress">${challengeInfo}</div><button type="button" data-shop-buy="${id}">${button}</button></article>`;
}
function hardRenderShop(){
  const content=document.querySelector('#shop-content');
  if(!content)return;
  const ids=shopWeaponIds.filter(id=>weaponDefs[id]);
  try{
    const rows=[['primary','MELEE'],['secondary','GUNS'],['utility','UTILITY']].map(([slot,label])=>{
      const row=ids.filter(id=>weaponDefs[id].slot===slot);
      return `<section class="shop-row"><h3>${label}</h3><div class="armory-grid">${row.map(hardShopCard).join('')}</div></section>`;
    }).join('');
    content.innerHTML=`<div class="money-display">AVAILABLE CASH <b>$${Math.max(0,Number(money)||0)}</b></div>${rows}`;
  }
  catch(error){console.error('Shop render recovered:',error);content.innerHTML='<div class="money-display">SHOP TEMPORARILY UNAVAILABLE</div><p class="fine-print">Refresh the page to reload the armory.</p>';return;}
  content.querySelectorAll('[data-shop-buy]').forEach(button=>button.onclick=()=>{
    const id=button.dataset.shopBuy,w=weaponDefs[id];
    if(!w){toast('SHOP ITEM ERROR');return;}
    if(ownedWeapons[id]){toast(`${w.name} ALREADY OWNED`);return;}
    if(!challengeReady(id)){button.textContent='CHALLENGE SHOWN';button.closest('.weapon-card')?.classList.add('challenge-open');toast(`CHALLENGE // ${challengeLabel(id)}`);return;}
    const price=Math.max(0,Number(w.price)||0),cash=Math.max(0,Number(money)||0);
    if(cash<price){toast(`NEED $${price-cash} MORE`);return;}
    money=cash-price;ownedWeapons[id]=true;
    if(w.slot==='utility')utilityUses[id]=Number(w.uses)||1;
    if(w.magazine)ammoState[id]={ammo:w.magazine,reserve:w.reserve||0};
    saveLedger();updateHUD();toast(`${w.name} PURCHASED`);hardRenderShop();
  });
}
renderShop=hardRenderShop;
function renderTraits(){
  const content=document.querySelector('#traits-content');
  if(!content)return;
  const cards=Object.entries(traitDefs).map(([id,t])=>{
    const owned=ownedTraits.includes(id),equipped=equippedTrait===id;
    return `<article class="trait-card ${equipped?'equipped':''}"><div class="slot-label">SKILL</div><h3>${t.name}</h3><p>${t.description}</p><div class="trait-effect">${t.effect}</div><div class="weapon-price">${owned?'OWNED':'$'+traitPrice.toLocaleString()}</div><div class="trait-status">${equipped?'EQUIPPED':owned?'READY TO EQUIP':'NOT OWNED'}</div>${owned?`<button type="button" data-trait-equip="${id}">${equipped?'EQUIPPED':'EQUIP'}</button>`:`<button type="button" data-trait-buy="${id}">PURCHASE // $${traitPrice.toLocaleString()}</button>`}</article>`;
  }).join('');
  content.innerHTML=`<div class="money-display">SKILLS <b>AVAILABLE CASH $${Math.max(0,Number(money)||0).toLocaleString()}</b></div><p class="fine-print">Buy skills permanently. Only one can be equipped at a time.</p><div class="trait-grid">${cards}</div>`;
  content.querySelectorAll('[data-trait-buy]').forEach(button=>button.onclick=()=>{
    const id=button.dataset.traitBuy,t=traitDefs[id];
    if(!t||ownedTraits.includes(id))return;
    if(money<traitPrice){toast(`NEED $${traitPrice-money} MORE`);return;}
    money-=traitPrice;ownedTraits.push(id);saveLedger();updateHUD();toast(`${t.name.toUpperCase()} PURCHASED`);renderTraits();
  });
  content.querySelectorAll('[data-trait-equip]').forEach(button=>button.onclick=()=>{
    const id=button.dataset.traitEquip;
    if(!ownedTraits.includes(id))return;
    equippedTrait=id;saveLedger();toast(`${traitDefs[id].name.toUpperCase()} EQUIPPED`);renderTraits();
  });
}
const menuWithShopFallback=renderMenu;
renderMenu=function(name){
  if(name==='traits'){
    try{normalizeArmoryState();}catch(error){console.error('Trait menu normalize recovered:',error);}
    document.querySelectorAll('.menu-content').forEach(el=>el.classList.add('hidden'));
    document.querySelector('#traits-content')?.classList.remove('hidden');
    document.querySelector('#menu-panel-title').textContent='Skills';
    document.querySelector('#menu-panel').classList.remove('hidden');
    document.querySelector('#start-screen').classList.add('menu-dim');
    renderTraits();
    return;
  }
  if(name!=='shop'){menuWithShopFallback(name);return;}
  try{normalizeArmoryState();}catch(error){console.error('Armory normalize recovered:',error);}
  document.querySelectorAll('.menu-content').forEach(el=>el.classList.add('hidden'));
  document.querySelector('#shop-content').classList.remove('hidden');
  document.querySelector('#menu-panel-title').textContent='Shop';
  document.querySelector('#menu-panel').classList.remove('hidden');
  document.querySelector('#start-screen').classList.add('menu-dim');
  hardRenderShop();
};

// Tommy Gun is fully automatic: hold LMB to keep firing, with a hurt-state
// fire-rate bonus while the player's health is below 40.
const automaticUpdate=update;
update=function(dt){
  automaticUpdate(dt);
  if(triggerHeld&&started&&!paused&&equippedSlot==='secondary'&&weaponMode==='tommygun')fireSelectedGun();
};
addEventListener('mousedown',e=>{if(e.button===0&&started&&!paused&&equippedSlot==='secondary'&&weaponMode==='tommygun'){triggerHeld=true;fireSelectedGun();}});
addEventListener('mouseup',e=>{if(e.button===0)triggerHeld=false;});
addEventListener('blur',()=>{triggerHeld=false;});

// Character traits are lightweight modifiers layered onto the existing game
// systems so weapons, contracts, and enemy logic remain unchanged.
const traitSpawnEnemy=spawnEnemy;
const safeDistrictSpawnPoints=[[-18,20],[18,20],[-18,10],[18,10],[-18,-4],[18,-4],[-18,-20],[18,-20],[-18,-38],[18,-38],[-16,-54],[16,-54],[-14,-62],[14,-62]];
spawnEnemy=function(...args){
  if(safeDistrictSpawnPoints.length){
    const candidates=safeDistrictSpawnPoints.filter(([x,z])=>Math.hypot(x-camera.position.x,z-camera.position.z)>9&&enemies.every(e=>e.dead||Math.hypot(x-e.group.position.x,z-e.group.position.z)>3));
    const pool=candidates.length?candidates:safeDistrictSpawnPoints;
    const point=pool[Math.floor(Math.random()*pool.length)];
    args[0]=point[0];args[1]=point[1];
  }
  traitSpawnEnemy(...args);
  const enemy=enemies[enemies.length-1];
  if(enemy&&traitActive('lowProfile'))enemy.aggroRange*=.65;
};
const traitTakeDamage=takeDamage;
takeDamage=function(amount){
  if(traitActive('lastLegs')&&player.health<=35)amount*=.7;
  traitTakeDamage(amount);
};

// Hitman contracts are unforgiving: every person is hostile, but only the
// marked target may be killed. The target keeps the same silhouette as the
// crowd and is identified by a small gold marker and a tougher health bar.
function failHitmanContract(){
  if(activeMode!=='hitman'||!started||modeCompleteLock)return;
  modeCompleteLock=true;player.dead=true;started=false;document.exitPointerLock?.();
  document.querySelector('#hud')?.classList.add('hidden');
  const death=document.querySelector('#death-screen');if(death)death.classList.remove('hidden');
  const copy=death?.querySelector('.lede');if(copy)copy.textContent='Wrong target. The contract is burned and the crew is coming for you.';
  toast('WRONG TARGET // CONTRACT FAILED');
}
const hitmanBeginContract=beginContract;
beginContract=function(){
  hitmanBeginContract();
  if(activeMode!=='hitman'){
    if(activeMode==='timed')toast(`TIME BOMB ARMED // ${Math.ceil(modeTimer)} SECONDS`);
    return;
  }
  const target=enemies.find(enemy=>enemy.isTarget);
  for(const enemy of enemies){
    enemy.friendly=false;enemy.aggro=true;
    enemy.bodyMat.color.set(0x46383a);enemy.body.material=enemy.bodyMat;enemy.arm1.material=enemy.bodyMat;enemy.arm2.material=enemy.bodyMat;
    enemy.hat?.forEach(part=>part.material.color.set(0x292326));
  }
  if(target){
    target.health*=2.5;target.maxHealth=target.health;target.healthFill.material.color.set(0xffc83d);target.healthFill.scale.x=1.35;
    const marker=new THREE.Mesh(new THREE.OctahedronGeometry(.105,0),new THREE.MeshBasicMaterial({color:0xffc83d,depthTest:false,depthWrite:false}));marker.position.y=2.18;marker.renderOrder=30;target.group.add(marker);target.targetMarker=marker;
    toast('HITMAN // ALL CONTACTS HOSTILE // FIND THE GOLD MARKER');
  }
};
const hitmanHitScan=hitScan;
hitScan=function(type){
  if(activeMode==='hitman'&&!started)return;
  const deadBefore=new Set(enemies.filter(enemy=>enemy.dead));
  hitmanHitScan(type);
  if(activeMode!=='hitman')return;
  const wrong=enemies.find(enemy=>enemy.dead&&!deadBefore.has(enemy)&&!enemy.isTarget);
  if(wrong)failHitmanContract();
};
const hitmanSniperScan=sniperPenetrationScan;
sniperPenetrationScan=function(){
  if(activeMode==='hitman'&&!started)return;
  const deadBefore=new Set(enemies.filter(enemy=>enemy.dead));
  hitmanSniperScan();
  if(activeMode!=='hitman')return;
  const wrong=enemies.find(enemy=>enemy.dead&&!deadBefore.has(enemy)&&!enemy.isTarget);
  if(wrong)failHitmanContract();
};

// District combat polish: firearms get controlled random deviation while
// melee remains unaffected. Only the pistol family can score headshots.
const districtGunHitScan=hitScan;
hitScan=function(type){
  if(type!=='pistol'||weaponMode==='knife'||equippedSlot!=='secondary')return districtGunHitScan(type);
  const deadBefore=new Set(enemies.filter(enemy=>enemy.dead));
  const origin=camera.getWorldPosition(new THREE.Vector3());
  const def=weaponDefs[weaponMode]||weaponDefs.pistol;
  const direction=new THREE.Vector3(0,0,-1).applyQuaternion(camera.quaternion);
  const spread=weaponMode==='shotgun'?.34:.006+Math.min(.035,(def.range||24)*.00065);
  const right=new THREE.Vector3(1,0,0).applyQuaternion(camera.quaternion);
  const up=new THREE.Vector3(0,1,0).applyQuaternion(camera.quaternion);
  direction.addScaledVector(right,(Math.random()-.5)*spread).addScaledVector(up,(Math.random()-.5)*(weaponMode==='shotgun'?.26:spread)).normalize();
  const ray=new THREE.Raycaster(origin,direction,0,def.range||24),targets=[];
  for(const enemy of enemies)if(!enemy.dead)targets.push(enemy.body,enemy.head);
  const hit=ray.intersectObjects(targets,false)[0];
  const end=hit?.point||origin.clone().addScaledVector(direction,def.range||24);bulletTracer(end);
  if(!hit)return;
  const enemy=enemies.find(item=>item.body===hit.object||item.head===hit.object);if(!enemy)return;
  if(enemy.friendly&&!enemy.aggro){enemy.friendly=false;enemy.aggro=true;enemy.type='rusher';toast('CIVILIAN AGGRO // WITNESS ATTACKED');}
  const canHeadshot=['pistol','revolver','sniper'].includes(weaponMode);
  const headshot=canHeadshot&&hit.object===enemy.head;
  enemy.health-=headshot?def.headDamage:def.damage/(weaponMode==='shotgun'?6:1);
  enemy.hitUntil=performance.now()+260;impactMark(enemy,headshot);bloodBurst(enemy,headshot);
  if(headshot){showCriticalHit();toast('CRITICAL HIT');}sound('hit');
  if(enemy.health<=0&&!enemy.dead){enemy.dead=true;if(activeMode==='hitman'){if(enemy.isTarget){defeated=1;setTimeout(completeContract,500);}}else{defeated++;toast('Target handled');if(defeated>=targetCount)setTimeout(completeContract,500);}}
  if(activeMode==='hitman'&&!enemy.isTarget&&enemy.dead&&!deadBefore.has(enemy))failHitmanContract();
  updateHUD();
};

// Keep the HUD unambiguous: melee shows no ammunition, while utility keeps its
// use count and firearms show their own magazine/reserve state.
const districtHUD=updateHUD;
updateHUD=function(){
  districtHUD();
  const label=document.querySelector('#ammo-label'),count=document.querySelector('#ammo-count');
  if(equippedSlot==='primary'){if(label)label.textContent=(weaponDefs[weaponMode]?.name||'MELEE').toUpperCase();if(count)count.textContent='—';}
};

// Blood is a short-lived impact effect, never a permanent floating object.
const districtBloodBurst=bloodBurst;
bloodBurst=function(enemy,headshot=false){
  const before=new Set(bloodBursts);districtBloodBurst(enemy,headshot);
  for(const particle of bloodBursts){
    if(before.has(particle))continue;
    setTimeout(()=>{const index=bloodBursts.indexOf(particle);if(index!==-1){scene.remove(particle);bloodBursts.splice(index,1);}},450);
  }
};

// Made Man should punish mistakes; an old ranged-AI multiplier was reducing
// close attacks to roughly four damage, so normalize the final damage path.
const districtDamage=takeDamage;
takeDamage=function(amount){districtDamage(amount*1.75);};

// Final weapon presentation pass: keep every equipped weapon on the same
// material/readability standard and give the bolt-action rifle a distinct
// cycling gesture when fired.
Object.values(weaponModels).forEach(group=>group?.traverse(node=>{
  if(!node.isMesh||!node.material)return;
  const materials=Array.isArray(node.material)?node.material:[node.material];
  materials.forEach(mat=>{if(mat.roughness!=null)mat.roughness=Math.min(mat.roughness,.78);if(mat.metalness!=null)mat.metalness=Math.max(mat.metalness,.12);});
}));
const serviceRifleFire=fireSelectedGun;
fireSelectedGun=function(){
  const id=weaponMode,gun=weaponModels.serviceRifle;
  serviceRifleFire();
  if(id==='serviceRifle'&&gun?.userData.bolt){
    const bolt=gun.userData.bolt;bolt.rotation.x=-.25+.8;
    setTimeout(()=>{bolt.rotation.x=-.25;},150);
  }
};
