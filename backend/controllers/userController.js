const User = require('../models/User');

function defaultAvailabilityMs() {
  const minutes = Number(process.env.DEFAULT_AVAILABILITY_MINUTES || 60);
  return minutes * 60 * 1000;
}

async function getMe(req, res) {
  res.json({ user: req.user.toPublicProfile() });
}

async function updateMe(req, res, next) {
  try {
    const allowed = ['name', 'bio', 'photos', 'city', 'interestedIn', 'meetupRadiusMeters'];
    for (const field of allowed) {
      if (req.body[field] !== undefined) req.user[field] = req.body[field];
    }
    await req.user.save();
    res.json({ user: req.user.toPublicProfile() });
  } catch (err) {
    next(err);
  }
}

async function updateLocation(req, res, next) {
  try {
    const { latitude, longitude, city } = req.body;
    req.user.location = { type: 'Point', coordinates: [longitude, latitude] };
    req.user.locationUpdatedAt = new Date();
    if (city !== undefined) req.user.city = city;
    await req.user.save();
    res.json({ user: req.user.toPublicProfile() });
  } catch (err) {
    next(err);
  }
}

async function updateAvailability(req, res, next) {
  try {
    const { isAvailableNow, durationMinutes } = req.body;

    if (isAvailableNow) {
      if (!req.user.location || !req.user.location.coordinates) {
        return res.status(400).json({ error: 'Set your location before going available' });
      }
      const ms = durationMinutes ? Number(durationMinutes) * 60 * 1000 : defaultAvailabilityMs();
      req.user.isAvailableNow = true;
      req.user.availableUntil = new Date(Date.now() + ms);
    } else {
      req.user.isAvailableNow = false;
      req.user.availableUntil = null;
    }
    req.user.lastActiveAt = new Date();
    await req.user.save();
    res.json({ user: req.user.toPublicProfile() });
  } catch (err) {
    next(err);
  }
}

async function blockUser(req, res, next) {
  try {
    const { userId } = req.params;
    if (userId === req.user._id.toString()) {
      return res.status(400).json({ error: 'Cannot block yourself' });
    }
    if (!req.user.blockedUsers.some((id) => id.toString() === userId)) {
      req.user.blockedUsers.push(userId);
      await req.user.save();
    }
    res.json({ blockedUsers: req.user.blockedUsers });
  } catch (err) {
    next(err);
  }
}

module.exports = { getMe, updateMe, updateLocation, updateAvailability, blockUser };
