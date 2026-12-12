# Working agreements
- Make one conventional commit per independent change. Stage explicit paths only.
- Keep chess decisions in src/game.ts and cover rule changes with regression tests.
- Keep renderer offline, sandboxed and free of Node APIs.
- Run npm test and npm run build before delivery. Verify archives separately from native launches.
- Never commit dependencies, runtime downloads or release binaries.
