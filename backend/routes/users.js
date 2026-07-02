const express = require('express');
const { body, param } = require('express-validator');
const { validate } = require('../middleware/validate');
const { requireAuth } = require('../middleware/auth');
const {
  getMe,
  updateMe,
  updateLocation,
  updateAvailability,
  blockUser,
} = require('../controllers/userController');
const { getNearby } = require('../controllers/discoveryController');

const router = express.Router();

router.use(requireAuth);

router.get('/me', getMe);

router.patch(
  '/me',
  [
    body('name').optional().trim().isLength({ min: 1, max: 60 }),
    body('bio').optional().isString().isLength({ max: 500 }),
    body('photos').optional().isArray(),
    body('city').optional().isString().isLength({ max: 120 }),
    body('interestedIn').optional().isArray(),
    body('meetupRadiusMeters').optional().isInt({ min: 100, max: 50000 }),
  ],
  validate,
  updateMe
);

router.patch(
  '/me/location',
  [
    body('latitude').isFloat({ min: -90, max: 90 }),
    body('longitude').isFloat({ min: -180, max: 180 }),
    body('city').optional().isString(),
  ],
  validate,
  updateLocation
);

router.patch(
  '/me/availability',
  [
    body('isAvailableNow').isBoolean(),
    body('durationMinutes').optional().isInt({ min: 5, max: 24 * 60 }),
  ],
  validate,
  updateAvailability
);

router.post('/:userId/block', [param('userId').isMongoId()], validate, blockUser);

router.get('/nearby', getNearby);

module.exports = router;
