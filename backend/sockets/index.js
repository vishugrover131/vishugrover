const { verifyToken } = require('../utils/jwt');
const Match = require('../models/Match');

function initSockets(io) {
  io.use((socket, next) => {
    try {
      const token = socket.handshake.auth?.token;
      if (!token) return next(new Error('Missing auth token'));
      const payload = verifyToken(token);
      socket.userId = payload.sub;
      next();
    } catch (err) {
      next(new Error('Invalid or expired token'));
    }
  });

  io.on('connection', async (socket) => {
    socket.join(`user:${socket.userId}`);

    // Join rooms for every match this user is part of, so message broadcasts reach them.
    const matches = await Match.find({ users: socket.userId }).select('_id');
    matches.forEach((m) => socket.join(`match:${m._id}`));

    socket.on('match:join', (matchId) => {
      socket.join(`match:${matchId}`);
    });

    socket.on('typing', ({ matchId, isTyping }) => {
      socket.to(`match:${matchId}`).emit('typing', { matchId, userId: socket.userId, isTyping });
    });
  });
}

module.exports = initSockets;
