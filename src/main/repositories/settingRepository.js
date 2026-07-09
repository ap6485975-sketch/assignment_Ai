const BaseRepository = require('./baseRepository');

/**
 * SettingRepository managing operations on the 'settings' table.
 */
class SettingRepository extends BaseRepository {
  /**
   * Fetches all settings rows.
   * @returns {Promise<Array<{key: string, value: string}>>} List of settings.
   */
  async getAll() {
    return this.all('SELECT * FROM settings');
  }

  /**
   * Retrieves a setting value by its unique key.
   * @param {string} key - Setting key name.
   * @returns {Promise<string|null>} The setting value string or null.
   */
  async getVal(key) {
    const row = await this.get('SELECT value FROM settings WHERE key = ?', [key]);
    return row ? row.value : null;
  }

  /**
   * Updates or Inserts a setting value.
   * @param {string} key - Setting key.
   * @param {string} value - Setting value.
   * @returns {Promise<{id: number, changes: number}>} Metadata.
   */
  async setVal(key, value) {
    return this.run(
      'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
      [key, String(value)]
    );
  }
}

module.exports = new SettingRepository();
