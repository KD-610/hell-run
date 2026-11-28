# HELL RUN — METAL CAMPAIGN

Browser FPS co-op prototype with 5 metal-themed sectors, global public room browser, quick match, room codes, 3 enemy archetypes, enemy pursuit/attacks, crushers, punch/parry and 3 weapon variants.

## Deploy
- Node.js 18+
- Build command: `npm install`
- Start command: `npm start`
- Render Root Directory: `kayip_dunyalar` (if repository files are inside this folder)

## Controls
- WASD: move
- Mouse: aim
- Left click: fire
- 1 / 2 / 3: revolver / scattergun / rail cannon
- Space: jump
- Shift: dash
- F: punch
- Q: parry (brief timing window)
- Ctrl: sprint

Music and sound are generated with Web Audio after the player interacts with the game canvas. Public rooms are shared by all players connected to this single server process. Room state is in memory and resets on server restart/sleep; use shared Redis/database plus Socket.IO adapter for a scaled multi-instance deployment.
