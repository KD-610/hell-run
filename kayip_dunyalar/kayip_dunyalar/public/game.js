import * as THREE from "three";
const socket=io();
const $=id=>document.getElementById(id);
let joined=false,myId=null,roomCode="HELL",kills=0,health=100;
const remotes=new Map(),enemyMeshes={},enemyHp={};
const down={},clock=new THREE.Clock();
let lastSend=0,velocityY=0,onGround=true,dashCooldown=0,fireCooldown=0,damageFlash=0;
let pos=new THREE.Vector3(0,1.7,8),yaw=0,pitch=0;
const scene=new THREE.Scene();scene.background=new THREE.Color(0x160b12);scene.fog=new THREE.Fog(0x160b12,24,65);
const camera=new THREE.PerspectiveCamera(85,innerWidth/innerHeight,.08,120);
const renderer=new THREE.WebGLRenderer({antialias:false});
renderer.setSize(innerWidth,innerHeight);renderer.setPixelRatio(Math.min(devicePixelRatio,1.35));renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.BasicShadowMap;document.body.appendChild(renderer.domElement);
scene.add(new THREE.HemisphereLight(0x8e8a9e,0x210b12,1.3));
const redLight=new THREE.PointLight(0xff1d35,35,38);redLight.position.set(0,8,-15);scene.add(redLight);
const keyLight=new THREE.DirectionalLight(0xffc3a8,2.2);keyLight.position.set(-8,18,6);scene.add(keyLight);
const mat=(c,em=0)=>new THREE.MeshStandardMaterial({color:c,roughness:.85,flatShading:true,emissive:em,emissiveIntensity:1});
const M={floor:mat(0x302b32),wall:mat(0x48414a),dark:mat(0x17151b),red:mat(0x9e1829,0x42000a),glow:mat(0xff283f,0xff102b),metal:mat(0x85818b),rust:mat(0x673a36),gold:mat(0xf3b83f,0x4b2600),enemy:mat(0x6c2734,0x270009),eye:mat(0xff1e35,0xff0018)};
const box=new THREE.BoxGeometry(1,1,1), colliders=[];
function block(x,y,z,sx,sy,sz,m,solid=true){const o=new THREE.Mesh(box,m);o.position.set(x,y,z);o.scale.set(sx,sy,sz);o.castShadow=true;o.receiveShadow=true;scene.add(o);if(solid)colliders.push({x,z,hx:sx/2,hz:sz/2});return o;}
function collision(x,z){const r=.38;return colliders.some(c=>x+r>c.x-c.hx&&x-r<c.x+c.hx&&z+r>c.z-c.hz&&z-r<c.z+c.hz);}
function move(dx,dz){if(!collision(pos.x+dx,pos.z))pos.x+=dx;if(!collision(pos.x,pos.z+dz))pos.z+=dz;pos.x=THREE.MathUtils.clamp(pos.x,-24,24);pos.z=THREE.MathUtils.clamp(pos.z,-29,13);}
block(0,-.5,-8,52,1,52,M.floor,false);
for(let x=-25;x<=25;x+=5){block(x,2,-34,4,5,1,M.wall);block(x,2,18,4,5,1,M.wall);}
for(let z=-30;z<=15;z+=5){block(-26,2,z,1,5,5,M.wall);block(26,2,z,1,5,5,M.wall);}
for(let i=0;i<14;i++){let x=(Math.random()-.5)*42,z=-3-Math.random()*25;block(x,.4,z,1.5,.8,1.5,i%2?M.rust:M.dark);}
for(let i=0;i<8;i++){let x=-18+i*5;block(x,3,-31,2,1,1,M.red,false);block(x,4,-31,.25,.25,.25,M.glow,false);}
for(let z=-5;z>-29;z-=7){block(-12,2,z,1.2,4,1.2,M.wall);block(12,2,z,1.2,4,1.2,M.wall);}
for(let i=0;i<8;i++){const p=new THREE.PointLight(0xff2035,7,10);p.position.set((i%4-1.5)*12,3,-5-Math.floor(i/4)*19);scene.add(p);}

function makeEnemy(id,x,z){
 const g=new THREE.Group();g.userData.enemyId=id;const body=new THREE.Mesh(new THREE.BoxGeometry(1.1,1.35,.75),M.enemy);body.position.y=1.05;body.castShadow=true;g.add(body);
 const head=new THREE.Mesh(new THREE.BoxGeometry(.8,.7,.7),M.dark);head.position.y=2.05;g.add(head);
 const eye=new THREE.Mesh(new THREE.BoxGeometry(.5,.12,.12),M.eye);eye.position.set(0,2.08,-.37);g.add(eye);
 const shoulder=new THREE.Mesh(new THREE.BoxGeometry(1.55,.35,.55),M.metal);shoulder.position.y=1.55;g.add(shoulder);
 g.position.set(x,0,z);scene.add(g);enemyMeshes[id]=g;enemyHp[id]=4;
 const bar=block(x,2.8,z,.95,.08,.08,M.glow,false);bar.userData.enemyBar=id;g.userData.bar=bar;
}
const enemyDefs={guard1:[-8,-10],guard2:[8,-12],guard3:[0,-22],guard4:[-13,-22],guard5:[13,-22]};
Object.entries(enemyDefs).forEach(([id,p])=>makeEnemy(id,...p));
function avatar(color){const g=new THREE.Group();const body=new THREE.Mesh(new THREE.BoxGeometry(.7,1,.45),mat(color));body.position.y=1;g.add(body);const head=new THREE.Mesh(new THREE.BoxGeometry(.55,.55,.55),mat(0xb7a5a0));head.position.y=1.8;g.add(head);return g;}
function remote(p){let g=remotes.get(p.id);if(!g){g=avatar(p.color);scene.add(g);remotes.set(p.id,g);}g.position.set(p.x,0,p.z);g.rotation.y=p.rotation||0;}
function toast(t){$("toast").textContent=t;$("toast").classList.add("show");setTimeout(()=>$("toast").classList.remove("show"),2300);}
function updateEnemyHud(){const alive=Object.values(enemyHp).filter(h=>h>0).length;$("enemyCount").textContent="HOSTILES: "+alive;$("mission").textContent=alive?"ELIMINATE ALL HOSTILES":"SECTOR CLEARED";if(!alive)toast("SECTOR CLEARED — ARENA TEMİZLENDİ");}
function applyEnemy(id,hp){enemyHp[id]=hp;const g=enemyMeshes[id];if(!g)return;if(hp<=0){g.visible=false;kills++;$("kills").textContent=kills;}else{g.scale.setScalar(1);g.userData.bar.scale.x=Math.max(.1,hp/4);}updateEnemyHud();}
socket.on("joined",d=>{joined=true;myId=d.playerId;roomCode=d.roomCode;$("roomLabel").textContent="ROOM: "+roomCode;$("joinScreen").style.display="none";Object.values(d.state.players).forEach(p=>{if(p.id!==myId)remote(p);});Object.entries(d.state.enemies||{}).forEach(([id,e])=>applyEnemy(id,e.hp));toast("ARENA'YA HOŞ GELDİN. MUHAFIZLARI İNDİR.");});
socket.on("joinError",m=>$("joinError").textContent=m);
socket.on("lobbyList",renderLobbyList);
socket.on("playerJoined",p=>{remote(p);toast(p.name+" arena'ya girdi");});
socket.on("playerMoved",remote);
socket.on("playerLeft",id=>{const g=remotes.get(id);if(g)scene.remove(g);remotes.delete(id);});
socket.on("roomInfo",d=>$("playersLabel").textContent=`PLAYERS: ${d.count}/${d.max}`);
socket.on("enemyUpdate",d=>applyEnemy(d.enemyId,d.hp));

function playerName(){return $("nameInput").value.trim()||"Hunter";}
function renderLobbyList(rooms){
  const list=$("serverList");
  if(!rooms.length){list.innerHTML='<div class="empty-list">Şu anda açık sunucu yok. İlk sunucuyu sen oluştur!</div>';return;}
  list.innerHTML="";
  rooms.forEach(room=>{
    const row=document.createElement("div");row.className="server-row";
    const info=document.createElement("div");
    const title=document.createElement("div");title.className="server-name";title.textContent=room.name;
    const meta=document.createElement("div");meta.className="server-meta";meta.textContent=`${room.code}  •  ${room.map}  •  ${room.players}/${room.maxPlayers} OYUNCU`;
    info.append(title,meta);
    const status=document.createElement("div");status.className="server-status";status.textContent=room.status==="cleared"?"TAMAMLANDI":"BEKLİYOR";
    const button=document.createElement("button");button.textContent="KATIL";button.disabled=room.players>=room.maxPlayers||room.status==="cleared";
    button.onclick=()=>socket.emit("joinRoom",{roomCode:room.code,playerName:playerName()});
    row.append(info,status,button);list.append(row);
  });
}
$("quickMatchButton").onclick=()=>{$("joinError").textContent="Uygun sunucu aranıyor...";socket.emit("quickMatch",{playerName:playerName()});};
$("createPublicButton").onclick=()=>{$("joinError").textContent="Açık sunucu oluşturuluyor...";socket.emit("createRoom",{playerName:playerName(),visibility:"public"});};
$("refreshButton").onclick=()=>socket.emit("requestRoomList");
$("joinButton").onclick=()=>socket.emit("joinRoom",{roomCode:$("roomInput").value,playerName:playerName()});
["nameInput","roomInput"].forEach(id=>$(id).addEventListener("keydown",e=>{if(e.key==="Enter"&&id==="roomInput")$("joinButton").click();}));

window.addEventListener("keydown",e=>{down[e.code]=true;if(["Space","ArrowUp","ArrowDown"].includes(e.code))e.preventDefault();if(e.code==="ShiftLeft"||e.code==="ShiftRight")dash();});
window.addEventListener("keyup",e=>down[e.code]=false);
renderer.domElement.addEventListener("click",()=>{if(joined&&!document.pointerLockElement)renderer.domElement.requestPointerLock();else if(joined)fire();});
document.addEventListener("mousemove",e=>{if(document.pointerLockElement===renderer.domElement){yaw-=e.movementX*.0022;pitch-=e.movementY*.0022;pitch=THREE.MathUtils.clamp(pitch,-1.35,1.35);}});
document.addEventListener("mousedown",e=>{if(e.button===0&&document.pointerLockElement===renderer.domElement)fire();});
document.addEventListener("pointerlockchange",()=>{$("lockHint").style.display=document.pointerLockElement===renderer.domElement?"none":"block";});
function dash(){if(!joined||dashCooldown>0)return;const dir=new THREE.Vector3((down.KeyD?1:0)-(down.KeyA?1:0),0,(down.KeyS?1:0)-(down.KeyW?1:0));if(dir.lengthSq()===0)dir.set(0,0,-1);dir.normalize().applyAxisAngle(new THREE.Vector3(0,1,0),yaw);move(dir.x*5,dir.z*5);dashCooldown=.8;toast("DASH!");}
const ray=new THREE.Raycaster();
function fire(){
 if(fireCooldown>0)return;
 fireCooldown=.22;
 camera.updateMatrixWorld();
 ray.setFromCamera(new THREE.Vector2(0,0),camera);
 const targets=Object.values(enemyMeshes).filter(g=>g.visible);
 const hits=ray.intersectObjects(targets,true);
 if(hits.length){
   let obj=hits[0].object;
   while(obj && !obj.userData.enemyId) obj=obj.parent;
   const id=obj?.userData.enemyId;
   if(id){socket.emit("damageEnemy",{enemyId:id,damage:1});toast("DIRECT HIT");}
 } else {
   toast("MISS");
 }
 const flash=new THREE.PointLight(0xffbd68,8,5);
 flash.position.copy(camera.position).add(ray.ray.direction.clone().multiplyScalar(1));
 scene.add(flash);
 setTimeout(()=>scene.remove(flash),55);
}
window.addEventListener("resize",()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);});
function animate(){requestAnimationFrame(animate);const dt=Math.min(clock.getDelta(),.04);dashCooldown=Math.max(0,dashCooldown-dt);fireCooldown=Math.max(0,fireCooldown-dt);
if(joined){const f=(down.KeyW?1:0)-(down.KeyS?1:0),s=(down.KeyD?1:0)-(down.KeyA?1:0);if(f||s){const v=new THREE.Vector3(s,0,-f).normalize().applyAxisAngle(new THREE.Vector3(0,1,0),yaw);const speed=down.ControlLeft?13:8;move(v.x*speed*dt,v.z*speed*dt);}
if(down.Space&&onGround){velocityY=7;onGround=false;}velocityY-=18*dt;pos.y+=velocityY*dt;if(pos.y<1.7){pos.y=1.7;velocityY=0;onGround=true;}
camera.position.copy(pos);camera.rotation.order="YXZ";camera.rotation.y=yaw;camera.rotation.x=pitch;
const now=performance.now();if(now-lastSend>60){socket.emit("playerMove",{x:pos.x,z:pos.z,rotation:yaw});lastSend=now;}
for(const [id,g] of Object.entries(enemyMeshes)){if(g.visible){g.lookAt(pos.x,0,pos.z);g.userData.bar.position.set(g.position.x,2.8,g.position.z);}}
}else{camera.position.set(0,9,20);camera.lookAt(0,0,-10);}
renderer.render(scene,camera);}
updateEnemyHud();animate();
