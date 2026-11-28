const express = require("express");
const http = require("http");
const { Server } = require("socket.io");

const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: "*" } });
const PORT = process.env.PORT || 3000;
const MAX_PLAYERS = 4;

const ENEMY_START = {
  guard1: { id:"guard1", x:-8, z:-10, hp:4, maxHp:4 },
  guard2: { id:"guard2", x:8, z:-12, hp:4, maxHp:4 },
  guard3: { id:"guard3", x:0, z:-22, hp:5, maxHp:5 },
  guard4: { id:"guard4", x:-13, z:-22, hp:4, maxHp:4 },
  guard5: { id:"guard5", x:13, z:-22, hp:4, maxHp:4 }
};

const rooms = new Map();
const colors = ["#ff3b4e","#42d9ff","#ffcf4a","#bd72ff"];

function freshRoom(code, hostName, isPublic = true) {
  return {
    code,
    name: `${hostName || "Hunter"}'s Arena`,
    isPublic,
    status: "waiting",
    players: new Map(),
    enemies: JSON.parse(JSON.stringify(ENEMY_START)),
    startedAt: Date.now()
  };
}
function publicRoomState(room) {
  return { players:[...room.players.values()], enemies:room.enemies };
}
function lobbyList() {
  return [...rooms.values()]
    .filter(r => r.isPublic && r.players.size > 0)
    .map(r => ({
      code:r.code, name:r.name, players:r.players.size, maxPlayers:MAX_PLAYERS,
      status:r.status, map:"BLOOD YARD"
    }))
    .sort((a,b) => (a.status === "waiting" ? -1 : 1) - (b.status === "waiting" ? -1 : 1));
}
function publishLobbyList() { io.emit("lobbyList", lobbyList()); }
function makeCode() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code;
  do { code = Array.from({length:5},()=>chars[Math.floor(Math.random()*chars.length)]).join(""); }
  while (rooms.has(code));
  return code;
}
function leaveCurrentRoom(socket) {
  const oldCode = socket.data.roomCode;
  if (!oldCode) return;
  const oldRoom = rooms.get(oldCode);
  socket.leave(oldCode);
  socket.data.roomCode = null;
  if (!oldRoom) return;
  oldRoom.players.delete(socket.id);
  socket.to(oldCode).emit("playerLeft", socket.id);
  io.to(oldCode).emit("roomInfo",{count:oldRoom.players.size,max:MAX_PLAYERS});
  if (oldRoom.players.size === 0) rooms.delete(oldCode);
  publishLobbyList();
}
function enterRoom(socket, room, playerName) {
  if (room.players.size >= MAX_PLAYERS) {
    socket.emit("joinError","Bu sunucu dolu. Başka bir sunucu seç.");
    return;
  }
  leaveCurrentRoom(socket);
  const player = {
    id:socket.id, name:playerName, color:colors[room.players.size%4],
    x:(Math.random()-.5)*5, z:8+Math.random()*2, rotation:0
  };
  socket.join(room.code);
  socket.data.roomCode = room.code;
  room.players.set(socket.id,player);
  socket.emit("joined",{roomCode:room.code,playerId:socket.id,state:publicRoomState(room)});
  socket.to(room.code).emit("playerJoined",player);
  io.to(room.code).emit("roomInfo",{count:room.players.size,max:MAX_PLAYERS});
  publishLobbyList();
}

app.use(express.static("public"));
app.get("/health", (_req,res) => res.json({ok:true, service:"HELL RUN matchmaking"}));

io.on("connection", socket => {
  socket.emit("lobbyList", lobbyList());

  socket.on("requestRoomList", () => socket.emit("lobbyList", lobbyList()));

  socket.on("createRoom", ({playerName, visibility="public"} = {}) => {
    playerName = String(playerName || "Hunter").trim().slice(0,16) || "Hunter";
    const isPublic = visibility !== "private";
    const code = makeCode();
    const room = freshRoom(code, playerName, isPublic);
    rooms.set(code, room);
    enterRoom(socket, room, playerName);
  });

  socket.on("quickMatch", ({playerName} = {}) => {
    playerName = String(playerName || "Hunter").trim().slice(0,16) || "Hunter";
    const room = [...rooms.values()].find(r => r.isPublic && r.status === "waiting" && r.players.size < MAX_PLAYERS);
    if (room) return enterRoom(socket, room, playerName);
    const code = makeCode();
    const newRoom = freshRoom(code, playerName, true);
    rooms.set(code, newRoom);
    enterRoom(socket, newRoom, playerName);
  });

  socket.on("joinRoom", ({ roomCode, playerName }) => {
    roomCode = String(roomCode || "").toUpperCase().replace(/[^A-Z0-9]/g,"").slice(0,10);
    playerName = String(playerName || "Hunter").trim().slice(0,16) || "Hunter";
    if (!roomCode) return socket.emit("joinError","Lütfen sunucu kodu gir.");
    let room = rooms.get(roomCode);
    if (!room) {
      room = freshRoom(roomCode, playerName, false);
      rooms.set(roomCode,room);
    }
    enterRoom(socket, room, playerName);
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
    if (Object.values(room.enemies).every(e=>e.hp<=0)) room.status="cleared";
    publishLobbyList();
  });

  socket.on("disconnect",()=>{
    const code=socket.data.roomCode,room=rooms.get(code);
    if(!room)return;
    room.players.delete(socket.id);
    socket.to(code).emit("playerLeft",socket.id);
    io.to(code).emit("roomInfo",{count:room.players.size,max:MAX_PLAYERS});
    if(room.players.size===0)rooms.delete(code);
    publishLobbyList();
  });
});

server.listen(PORT,()=>console.log(`HELL RUN matchmaking hazır: http://localhost:${PORT}`));
