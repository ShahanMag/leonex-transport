const express = require('express');
const router = express.Router();
const backupController = require('../controllers/backupController');

/**
 * GET /api/backup/download
 * Whole database as one zip (one Extended JSON file per collection). Admin / superadmin only.
 */
router.get('/download', backupController.downloadBackup);

module.exports = router;
