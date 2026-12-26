# LOGOS Card Battle

[그래머 카드 작업 및 출시 기록](Docs/WORKLOG.md)

Web game source: [WebBattle](WebBattle/README.md)

- Live game: https://logos-card-battle.netlify.app/
- This `web-battle` branch contains the standalone React/TypeScript game and Cloudflare server.
- The original Unity project and web game are merged here. Unity commerce bridge: `Assets/LogosNative/`.
- Netlify builds `WebBattle/` on pushes to `web-battle`.
- Server changes require the separate Cloudflare deployment described in [DEPLOY.md](WebBattle/docs/DEPLOY.md).
