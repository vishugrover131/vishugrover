require('dotenv').config();
const http = require('http');
const { Server } = require('socket.io');

const createApp = require('./app');
const connectDB = require('./config/db');
const initSockets = require('./sockets');

async function start() {
  await connectDB(process.env.MONGODB_URI);

  const app = createApp();
  const server = http.createServer(app);

  const io = new Server(server, {
    cors: { origin: process.env.CORS_ORIGIN || '*' },
  });
  app.set('io', io);
  initSockets(io);

  const port = process.env.PORT || 5000;
  server.listen(port, () => console.log(`Server listening on port ${port}`));
}

start().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
