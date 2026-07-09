const fs = require('fs');
const path = require('path');
const { getDatabasePath } = require('../database/connection');

/**
 * BackupService managing database file exports and duplication.
 */
class BackupService {
  /**
   * Duplicates the active SQLite database file to a specified backup folder.
   * @param {string} destinationDir - Directory where backup file should be placed.
   * @returns {Promise<{success: boolean, path?: string, error?: string}>} Outcome details.
   */
  async backup(destinationDir) {
    try {
      const sourcePath = getDatabasePath();
      if (!sourcePath || !fs.existsSync(sourcePath)) {
        throw new Error('Active SQLite database file is missing or not initialized.');
      }

      if (!fs.existsSync(destinationDir)) {
        throw new Error('Specified destination directory does not exist.');
      }

      // Generate localized date-time name
      const now = new Date();
      const timestamp = now.toISOString()
        .replace(/T/, '_')
        .replace(/\..+/, '')
        .replace(/:/g, '-');
      
      const fileName = `school_backup_${timestamp}.db`;
      const finalDestPath = path.join(destinationDir, fileName);

      // Perform synchronous node file duplication
      fs.copyFileSync(sourcePath, finalDestPath);
      console.log(`[BackupService] Database copied to: ${finalDestPath}`);

      return { success: true, path: finalDestPath };
    } catch (err) {
      console.error('[BackupService] Backup operation failed:', err);
      return { success: false, error: err.message };
    }
  }
}

module.exports = new BackupService();
