const express = require("express");
const http = require("http");
const { Server } = require("socket.io");

const app = express();
const server = http.createServer(app);
const io = new Server(server);
const PORT = process.env.PORT || 3000;
const MAX_PLAYERS = 4;

const ENEMY_START = {
  guard1: { id:"guard1", x:-8, z:-10, hp:4, maxHp:4 },
  guard2: { id:"guard2", x:8, z:-12, hp:4, maxHp:4 },
  guard3: { id:"guard3", x:0, z:-22, hp:5, maxHp:5 },
  guard4: { id:"guard4", x:-13, z:-22, hp:4, maxHp:4 },
  guard5: { id:"guard5", x:13, z:-22, hp:4, maxHp:4 }
};

function freshRoom() {
  return {
    players: new Map(),
    enemies: JSON.parse(JSON.stringify(ENEMY_START)),
    startedAt: Date.now()
  };
}
function publicRoomState(room) {
  return { players:[...room.players.values()], enemies:room.enemies };
}

app.use(express.static("public"));

io.on("connection", socket => {
  socket.on("joinRoom", ({ roomCode, playerName }) => {
    roomCode = String(roomCode || "HELL").toUpperCase().replace(/[^A-Z0-9]/g,"").slice(0,10) || "HELL";
    playerName = String(playerName || "Hunter").trim().slice(0,16) || "Hunter";
    let room = rooms.get(roomCode);
    if (!room) { room=freshRoom(); rooms.set(roomCode,room); }
    if (room.players.size >= MAX_PLAYERS) {
      socket.emit("joinError","Bu oda dolu. En fazla 4 oyuncu katılabilir."); return;
    }
    const colors=["#ff3b4e","#42d9ff","#ffcf4a","#bd72ff"];
    const player={id:socket.id,name:playerName,color:colors[room.players.size%4],x:(Math.random()-.5)*5,z:8+Math.random()*2,rotation:0};
    socket.join(roomCode); socket.data.roomCode=roomCode; room.players.set(socket.id,player);
    socket.emit("joined",{roomCode,playerId:socket.id,state:publicRoomState(room)});
    socket.to(roomCode).emit("playerJoined",player);
    io.to(roomCode).emit("roomInfo",{count:room.players.size,max:MAX_PLAYERS});
  });

  socket.on("playerMove",data=>{
    const room=rooms.get(socket.data.roomCode); if(!room)return;
    const p=room.players.get(socket.id); if(!p)return;
    p.x=Math.max(-25,Math.min(25,Number(data.x)||0));
    p.z=Math.max(-30,Math.min(15,Number(data.z)||0));
    p.rotation=Number(data.rotation)||0;
    socket.to(socket.data.roomCode).emit("playerMoved",p);
  });

  socket.on("damageEnemy",({enemyId,damage=1})=>{
    const room=rooms.get(socket.data.roomCode); if(!room)return;
    const enemy=room.enemies[enemyId]; if(!enemy || enemy.hp<=0)return;
    enemy.hp=Math.max(0,enemy.hp-Math.max(1,Math.min(2,Number(damage)||1)));
    io.to(socket.data.roomCode).emit("enemyUpdate",{enemyId,hp:enemy.hp,dead:enemy.hp===0,by:socket.id});
  });

  socket.on("disconnect",()=>{
    const code=socket.data.roomCode,room=rooms.get(code); if(!room)return;
    room.players.delete(socket.id);
    socket.to(code).emit("playerLeft",socket.id);
    io.to(code).emit("roomInfo",{count:room.players.size,max:MAX_PLAYERS});
    if(room.players.size===0)rooms.delete(code);
  });
});
const rooms=new Map();
server.listen(PORT,()=>console.log(`Kayıp Dünyalar: HELL RUN hazır http://localhost:${PORT}`));
