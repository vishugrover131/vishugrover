const express = require('express');
const { body } = require('express-validator');
const { validate } = require('../middleware/validate');
const { register, login } = require('../controllers/authController');

const router = express.Router();

router.post(
  '/register',
  [
    body('name').trim().isLength({ min: 1, max: 60 }),
    body('email').isEmail(),
    body('password').isLength({ min: 8 }).withMessage('Password must be at least 8 characters'),
    body('dateOfBirth').isISO8601().toDate(),
    body('gender').isIn(['man', 'woman', 'nonbinary', 'other']),
    body('interestedIn').optional().isArray(),
  ],
  validate,
  register
);

router.post(
  '/login',
  [body('email').isEmail(), body('password').isString().notEmpty()],
  validate,
  login
);

module.exports = router;
