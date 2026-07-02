const express = require('express');
const { body, param } = require('express-validator');
const { validate } = require('../middleware/validate');
const { requireAuth } = require('../middleware/auth');
const { listMessages, sendMessage } = require('../controllers/messageController');

const router = express.Router();

router.use(requireAuth);

router.get('/:matchId', [param('matchId').isMongoId()], validate, listMessages);
router.post(
  '/:matchId',
  [param('matchId').isMongoId(), body('text').isString().trim().isLength({ min: 1, max: 2000 })],
  validate,
  sendMessage
);

module.exports = router;
