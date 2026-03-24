const express = require('express');
const router = express.Router();
const controller = require('../controllers/index');

// Reconciled meetings endpoints
router.get('/reconciled-meetings', controller.getReconciledMeetings);
router.get('/stats', controller.getStats);

// Legacy endpoint
router.get('/data', controller.getData);

module.exports = router;
