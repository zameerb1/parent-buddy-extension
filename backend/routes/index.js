const express = require('express');
const router = express.Router();

const statusRouter = require('./status.js');
const checkRouter = require('./check.js');
const videoRouter = require('./video.js');
const logRouter = require('./log.js');
const tabsRouter = require('./tabs.js');
const internetRouter = require('./internet.js');
const timeRouter = require('./time.js');

// Mount route handlers
router.use('/status', statusRouter);
router.use('/check', checkRouter);
router.use('/video', videoRouter);
router.use('/log', logRouter);
router.use('/tabs', tabsRouter);
router.use('/internet', internetRouter);
router.use('/time', timeRouter);

module.exports = router;
