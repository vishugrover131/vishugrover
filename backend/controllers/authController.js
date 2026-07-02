const bcrypt = require('bcryptjs');
const User = require('../models/User');
const { signToken } = require('../utils/jwt');

const MIN_AGE_YEARS = 18;

function calcAge(dob) {
  const diff = Date.now() - new Date(dob).getTime();
  return Math.abs(new Date(diff).getUTCFullYear() - 1970);
}

async function register(req, res, next) {
  try {
    const { name, email, password, dateOfBirth, gender, interestedIn } = req.body;

    if (calcAge(dateOfBirth) < MIN_AGE_YEARS) {
      return res.status(400).json({ error: `You must be at least ${MIN_AGE_YEARS} to join` });
    }

    const existing = await User.findOne({ email: email.toLowerCase() });
    if (existing) return res.status(409).json({ error: 'Email already registered' });

    const passwordHash = await bcrypt.hash(password, 10);

    const user = await User.create({
      name,
      email: email.toLowerCase(),
      passwordHash,
      dateOfBirth,
      gender,
      interestedIn: interestedIn || [],
    });

    const token = signToken(user._id.toString());
    res.status(201).json({ token, user: user.toPublicProfile() });
  } catch (err) {
    next(err);
  }
}

async function login(req, res, next) {
  try {
    const { email, password } = req.body;
    const user = await User.findOne({ email: (email || '').toLowerCase() });
    if (!user) return res.status(401).json({ error: 'Invalid email or password' });

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) return res.status(401).json({ error: 'Invalid email or password' });

    user.lastActiveAt = new Date();
    await user.save();

    const token = signToken(user._id.toString());
    res.json({ token, user: user.toPublicProfile() });
  } catch (err) {
    next(err);
  }
}

module.exports = { register, login };
