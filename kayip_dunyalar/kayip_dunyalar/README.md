# HELL RUN — Global Matchmaking Prototype

## Features
- Public global lobby list for players connected to this deployed HELL RUN service
- Quick Match joins a waiting public room or creates one
- Create public rooms with generated 5-character room codes
- Join public rooms from the server browser
- Private/friend rooms remain joinable by room code
- Up to 4 players per room

## Deploy
Node.js 18+.
- Build: `npm install`
- Start: `npm start`
- Root directory in Render: `kayip_dunyalar` if this repository folder is nested under that directory.

## Important hosting note
The public server browser lists rooms held by this single running Node.js process. It is a global list for all players using this deployed game URL, not a list of unrelated third-party game servers or separate geographic regions. The current in-memory room list resets when the service restarts or sleeps. For persistent multi-instance matchmaking, use a shared database/Redis and a Socket.IO adapter in a later production upgrade.
