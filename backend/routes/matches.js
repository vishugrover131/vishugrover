const express = require('express');
const { param } = require('express-validator');
const { validate } = require('../middleware/validate');
const { requireAuth } = require('../middleware/auth');
const { likeUser, passUser, listMatches } = require('../controllers/matchController');

const router = express.Router();

router.use(requireAuth);

router.get('/', listMatches);
router.post('/like/:userId', [param('userId').isMongoId()], validate, likeUser);
router.post('/pass/:userId', [param('userId').isMongoId()], validate, passUser);

module.exports = router;
