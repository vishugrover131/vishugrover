const mongoose = require('mongoose');
const User = require('../models/User');
const Like = require('../models/Like');

// Find nearby users who are currently marked "available to meet" within radius,
// sorted closest-first. Excludes self, blocked users, and users already liked.
async function getNearby(req, res, next) {
  try {
    const me = req.user;
    if (!me.location || !me.location.coordinates) {
      return res.status(400).json({ error: 'Set your location first' });
    }

    const maxDistance = Math.min(
      Number(req.query.radius) || me.meetupRadiusMeters || 5000,
      50000
    );

    const alreadyLiked = await Like.find({ from: me._id }).distinct('to');
    const excludeIds = [me._id, ...me.blockedUsers, ...alreadyLiked];

    const genderFilter =
      me.interestedIn && me.interestedIn.length > 0
        ? { gender: { $in: me.interestedIn } }
        : {};

    const results = await User.aggregate([
      {
        $geoNear: {
          near: { type: 'Point', coordinates: me.location.coordinates },
          distanceField: 'distanceMeters',
          maxDistance,
          spherical: true,
          query: {
            _id: { $nin: excludeIds },
            isAvailableNow: true,
            availableUntil: { $gt: new Date() },
            blockedUsers: { $ne: me._id },
            ...genderFilter,
          },
        },
      },
      { $sort: { distanceMeters: 1 } },
      { $limit: 50 },
      {
        $project: {
          name: 1,
          bio: 1,
          photos: 1,
          city: 1,
          gender: 1,
          dateOfBirth: 1,
          isAvailableNow: 1,
          availableUntil: 1,
          distanceMeters: 1,
        },
      },
    ]);

    const now = new Date();
    const people = results.map((u) => ({
      id: u._id,
      name: u.name,
      age: u.dateOfBirth
        ? Math.abs(new Date(now - new Date(u.dateOfBirth)).getUTCFullYear() - 1970)
        : null,
      gender: u.gender,
      bio: u.bio,
      photos: u.photos,
      city: u.city,
      isAvailableNow: u.isAvailableNow,
      availableUntil: u.availableUntil,
      distanceMeters: Math.round(u.distanceMeters),
    }));

    res.json({ people });
  } catch (err) {
    next(err);
  }
}

module.exports = { getNearby };
