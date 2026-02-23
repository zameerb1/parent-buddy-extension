const express = require('express');
const router = express.Router();
const db = require('../db.js');

/**
 * POST /api/time
 * Receive domain time data from extension
 * Body: { deviceId, domains: { "youtube.com": 15, "reddit.com": 8 } }
 */
router.post('/', (req, res) => {
  const { deviceId, domains } = req.body;

  if (!deviceId || !domains || typeof domains !== 'object') {
    return res.status(400).json({ error: 'deviceId and domains object required' });
  }

  try {
    db.addDomainTime(deviceId, domains);
    res.json({ success: true });
  } catch (error) {
    console.error('Error saving domain time:', error.message);
    res.status(500).json({ error: 'Failed to save time data' });
  }
});

/**
 * GET /api/time?deviceId=...&date=YYYY-MM-DD
 * Get per-domain screen time for a device on a given date (defaults to today)
 */
router.get('/', (req, res) => {
  const { deviceId, date } = req.query;

  if (!deviceId) {
    return res.status(400).json({ error: 'deviceId required' });
  }

  try {
    const domains = db.getDomainTime(deviceId, date || null);
    const total = db.getTotalScreenTime(deviceId, date || null);

    res.json({
      success: true,
      deviceId,
      date: date || new Date().toISOString().slice(0, 10),
      totalSeconds: total,
      domains
    });
  } catch (error) {
    console.error('Error fetching domain time:', error.message);
    res.status(500).json({ error: 'Failed to fetch time data' });
  }
});

/**
 * GET /api/time/range?deviceId=...&start=YYYY-MM-DD&end=YYYY-MM-DD
 * Get aggregated screen time over a date range
 */
router.get('/range', (req, res) => {
  const { deviceId, start, end } = req.query;

  if (!deviceId || !start || !end) {
    return res.status(400).json({ error: 'deviceId, start, and end dates required' });
  }

  try {
    const domains = db.getDomainTimeRange(deviceId, start, end);
    const totalSeconds = domains.reduce((sum, d) => sum + d.seconds, 0);

    res.json({
      success: true,
      deviceId,
      start,
      end,
      totalSeconds,
      domains
    });
  } catch (error) {
    console.error('Error fetching domain time range:', error.message);
    res.status(500).json({ error: 'Failed to fetch time data' });
  }
});

module.exports = router;
