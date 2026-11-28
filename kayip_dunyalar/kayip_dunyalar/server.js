const express=require('express');
const http=require('http');
const {Server}=require('socket.io');
const app=express(),server=http.createServer(app),io=new Server(server,{cors:{origin:'*'}});
const PORT=process.env.PORT||3000,MAX=4,rooms=new Map();
const colors=['#ff4055','#42d9ef','#ffd15a','#bd83ff'];
const stages=[
 ['FURNACE ENTRY',[['brute',-8,-12],['drone',8,-16],['stalker',0,-25],['drone',-13,-27]]],
 ['IRON CATACOMBS',[['stalker',-10,-10],['stalker',10,-10],['brute',0,-22],['drone',13,-27],['drone',-13,-27]]],
 ['THE CRUSHING LINE',[['brute',-12,-14],['brute',12,-14],['drone',0,-25],['stalker',-16,-27],['stalker',16,-27]]],
 ['BLACK RESERVOIR',[['drone',-12,-12],['drone',12,-12],['stalker',0,-18],['brute',-10,-28],['brute',10,-28],['stalker',0,-30]]],
 ['THE CORE',[['brute',0,-15],['stalker',-12,-22],['stalker',12,-22],['drone',-16,-30],['drone',16,-30],['brute',0,-32]]]
];
function enemies(level){const o={};stages[level-1][1].forEach(([type,x,z],i)=>{const hp=type==='brute'?7:type==='stalker'?4:3,id=`L${level}_E${i+1}`;o[id]={id,type,x,z,hp,maxHp:hp,attackAt:0};});return o;}
function room(code,host,publicRoom=true){return{code,name:`${host||'Hunter'}'s Arena`,publicRoom,status:'waiting',level:1,players:new Map(),enemies:enemies(1),advance:null};}
function list(){return [...rooms.values()].filter(r=>r.publicRoom&&r.players.size).map(r=>({code:r.code,name:r.name,players:r.players.size,maxPlayers:MAX,status:r.status,map:stages[r.level-1][0],level:r.level}));}
function publish(){io.emit('lobbyList',list());}
function makeCode(){let c;do{c=Math.random().toString(36).slice(2,7).toUpperCase();}while(rooms.has(c));return c;}
function leave(s){const c=s.data.roomCode;if(!c)return;const r=rooms.get(c);s.leave(c);s.data.roomCode=null;if(!r)return;r.players.delete(s.id);s.to(c).emit('playerLeft',s.id);io.to(c).emit('roomInfo',{count:r.players.size,max:MAX});if(!r.players.size){clearTimeout(r.advance);rooms.delete(c);}publish();}
function enter(s,r,name){if(r.players.size>=MAX)return s.emit('joinError','Sunucu dolu.');leave(s);const p={id:s.id,name,color:colors[r.players.size%4],x:(Math.random()-.5)*5,z:9,rotation:0,hp:100};r.players.set(s.id,p);s.join(r.code);s.data.roomCode=r.code;s.emit('joined',{roomCode:r.code,playerId:s.id,state:{players:[...r.players.values()],enemies:r.enemies,level:r.level,levelName:stages[r.level-1][0]}});s.to(r.code).emit('playerJoined',p);io.to(r.code).emit('roomInfo',{count:r.players.size,max:MAX});publish();}
function advance(r){if(r.status!=='cleared')return;if(r.level===5){r.status='campaign-cleared';io.to(r.code).emit('campaignComplete');publish();return;}r.level++;r.enemies=enemies(r.level);r.status='waiting';for(const p of r.players.values()){p.x=0;p.z=9;p.hp=Math.min(100,p.hp+25);}io.to(r.code).emit('levelAdvance',{level:r.level,name:stages[r.level-1][0],enemies:r.enemies});publish();}
app.use(express.static('public'));app.get('/health',(_,res)=>res.json({ok:true,rooms:rooms.size}));
io.on('connection',s=>{
 s.emit('lobbyList',list());s.on('requestRoomList',()=>s.emit('lobbyList',list()));
 s.on('createRoom',({playerName,visibility='public'}={})=>{const n=String(playerName||'Hunter').trim().slice(0,16)||'Hunter',r=room(makeCode(),n,visibility!=='private');rooms.set(r.code,r);enter(s,r,n);});
 s.on('quickMatch',({playerName}={})=>{const n=String(playerName||'Hunter').trim().slice(0,16)||'Hunter';let r=[...rooms.values()].find(x=>x.publicRoom&&x.status==='waiting'&&x.players.size<MAX);if(!r){r=room(makeCode(),n,true);rooms.set(r.code,r);}enter(s,r,n);});
 s.on('joinRoom',({roomCode,playerName}={})=>{const c=String(roomCode||'').toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,10),n=String(playerName||'Hunter').trim().slice(0,16)||'Hunter';if(!c)return s.emit('joinError','Oda kodu gir.');let r=rooms.get(c);if(!r){r=room(c,n,false);rooms.set(c,r);}enter(s,r,n);});
 s.on('playerMove',d=>{const r=rooms.get(s.data.roomCode),p=r?.players.get(s.id);if(!p)return;p.x=Math.max(-24,Math.min(24,+d.x||0));p.z=Math.max(-34,Math.min(14,+d.z||0));p.rotation=+d.rotation||0;s.to(r.code).emit('playerMoved',p);});
 s.on('damageEnemy',({enemyId,damage=1,kind='gun'}={})=>{const r=rooms.get(s.data.roomCode),e=r?.enemies[enemyId];if(!e||e.hp<=0)return;const d=kind==='parry'?3:kind==='punch'?2:Math.max(1,Math.min(2,+damage||1));e.hp=Math.max(0,e.hp-d);io.to(r.code).emit('enemyUpdate',{enemyId,hp:e.hp,dead:e.hp===0,by:s.id});if(Object.values(r.enemies).every(x=>x.hp<=0)&&r.status!=='cleared'){r.status='cleared';io.to(r.code).emit('levelCleared',{level:r.level});r.advance=setTimeout(()=>advance(r),4500);}publish();});
 s.on('parryCounter',({enemyId,damage=12}={})=>{const r=rooms.get(s.data.roomCode),p=r?.players.get(s.id),e=r?.enemies[enemyId];if(p)p.hp=Math.min(100,p.hp+Math.min(20,+damage||12));if(e&&e.hp>0){e.hp=Math.max(0,e.hp-3);io.to(r.code).emit('enemyUpdate',{enemyId,hp:e.hp,dead:e.hp===0,by:s.id});}if(p)s.emit('healthUpdate',{hp:p.hp});});
 s.on('disconnect',()=>leave(s));
});
setInterval(()=>{for(const r of rooms.values()){if(r.status==='cleared')continue;for(const e of Object.values(r.enemies)){if(e.hp<=0)continue;let target=null,best=1e9;for(const p of r.players.values()){const d=Math.hypot(p.x-e.x,p.z-e.z);if(d<best){best=d;target=p;}}if(!target)continue;const range=e.type==='drone'?9:2.15;if(best>range){const speed=e.type==='stalker'?.42:e.type==='brute'?.20:.30;const dx=(target.x-e.x)/Math.max(best,.01)*speed,dz=(target.z-e.z)/Math.max(best,.01)*speed;e.x+=dx;e.z+=dz;io.to(r.code).emit('enemyPosition',{enemyId:e.id,x:e.x,z:e.z});}if(best>range||Date.now()<e.attackAt)continue;e.attackAt=Date.now()+(e.type==='stalker'?850:e.type==='brute'?1400:1150);const damage=e.type==='brute'?17:e.type==='stalker'?12:8;target.hp=Math.max(0,target.hp-damage);io.to(target.id).emit('healthUpdate',{hp:target.hp});io.to(r.code).emit('enemyAttack',{enemyId:e.id,targetId:target.id,damage});if(target.hp===0){target.hp=100;target.x=0;target.z=10;io.to(target.id).emit('respawn',{hp:100});}}}},250);
server.listen(PORT,()=>console.log(`HELL RUN: METAL CAMPAIGN online ${PORT}`));
