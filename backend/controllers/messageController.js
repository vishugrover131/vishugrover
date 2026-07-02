const Match = require('../models/Match');
const Message = require('../models/Message');

async function assertParticipant(matchId, userId) {
  const match = await Match.findById(matchId);
  if (!match) return null;
  const isParticipant = match.users.some((u) => u.toString() === userId.toString());
  return isParticipant ? match : null;
}

async function listMessages(req, res, next) {
  try {
    const { matchId } = req.params;
    const match = await assertParticipant(matchId, req.user._id);
    if (!match) return res.status(403).json({ error: 'Not part of this match' });

    const messages = await Message.find({ match: matchId })
      .sort({ createdAt: 1 })
      .limit(200);

    res.json({ messages });
  } catch (err) {
    next(err);
  }
}

async function sendMessage(req, res, next) {
  try {
    const { matchId } = req.params;
    const { text } = req.body;

    const match = await assertParticipant(matchId, req.user._id);
    if (!match) return res.status(403).json({ error: 'Not part of this match' });

    const message = await Message.create({
      match: matchId,
      sender: req.user._id,
      text,
    });

    match.lastMessageAt = new Date();
    await match.save();

    const io = req.app.get('io');
    if (io) {
      io.to(`match:${matchId}`).emit('message:new', message);
    }

    res.status(201).json({ message });
  } catch (err) {
    next(err);
  }
}

module.exports = { listMessages, sendMessage };
