const mongoose = require('mongoose');
const Like = require('../models/Like');
const Match = require('../models/Match');
const User = require('../models/User');

async function likeUser(req, res, next) {
  try {
    const me = req.user;
    const { userId } = req.params;

    if (userId === me._id.toString()) {
      return res.status(400).json({ error: 'Cannot like yourself' });
    }

    const target = await User.findById(userId);
    if (!target) return res.status(404).json({ error: 'User not found' });

    await Like.findOneAndUpdate(
      { from: me._id, to: userId },
      { from: me._id, to: userId },
      { upsert: true, setDefaultsOnInsert: true }
    );

    const reciprocal = await Like.findOne({ from: userId, to: me._id });
    if (!reciprocal) {
      return res.json({ matched: false });
    }

    let match = await Match.findOne({ users: { $all: [me._id, userId], $size: 2 } });
    if (!match) {
      match = await Match.create({ users: [me._id, userId] });
    }

    const io = req.app.get('io');
    if (io) {
      io.to(`user:${userId}`).emit('match:new', {
        matchId: match._id,
        user: me.toPublicProfile(),
      });
      io.to(`user:${me._id}`).emit('match:new', {
        matchId: match._id,
        user: target.toPublicProfile(),
      });
    }

    res.json({ matched: true, matchId: match._id });
  } catch (err) {
    next(err);
  }
}

async function passUser(req, res, next) {
  try {
    const { userId } = req.params;
    await Like.deleteOne({ from: req.user._id, to: userId });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
}

async function listMatches(req, res, next) {
  try {
    const matches = await Match.find({ users: req.user._id })
      .sort({ lastMessageAt: -1, createdAt: -1 })
      .populate('users', 'name photos city isAvailableNow availableUntil dateOfBirth');

    const shaped = matches.map((m) => {
      const other = m.users.find((u) => u._id.toString() !== req.user._id.toString());
      return {
        matchId: m._id,
        user: other ? other.toPublicProfile() : null,
        lastMessageAt: m.lastMessageAt,
        createdAt: m.createdAt,
      };
    });

    res.json({ matches: shaped });
  } catch (err) {
    next(err);
  }
}

module.exports = { likeUser, passUser, listMatches };
