// server.js
// Custom server so a single Node process serves both the Next.js app and
// the Socket.IO websocket endpoint. Run with `npm run dev` or `npm start`.
const { createServer } = require("http");
const next = require("next");
const { Server } = require("socket.io");

const dev = process.env.NODE_ENV !== "production";
const port = process.env.PORT || 3000;
const app = next({ dev });
const handle = app.getRequestHandler();

app.prepare().then(async () => {
  const httpServer = createServer((req, res) => handle(req, res));
  const io = new Server(httpServer, {
    cors: { origin: "*" },
  });

  const { registerSocketHandlers } = await import("./socket/index.js");
  registerSocketHandlers(io);

  httpServer.listen(port, () => {
    console.log(`> Private Ludo ready on http://localhost:${port}`);
  });
});
