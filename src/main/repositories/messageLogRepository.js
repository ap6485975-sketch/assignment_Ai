const BaseRepository = require('./baseRepository');

/**
 * MessageLogRepository managing operations on the 'message_logs' table.
 */
class MessageLogRepository extends BaseRepository {
  /**
   * Logs a message transmission to the database.
   * @returns {Promise<{id: number, changes: number}>} Creation metadata.
   */
  async log({ phone, name, message, type, status, timestamp }) {
    const sql = `
      INSERT INTO message_logs (recipient_phone, recipient_name, message, type, status, timestamp)
      VALUES (?, ?, ?, ?, ?, ?)
    `;
    return this.run(sql, [phone, name, message, type, status, timestamp]);
  }

  /**
   * Fetches logged messages, optionally searching content or filtering category.
   * @param {string} [searchQuery=''] - Optional filter text.
   * @param {string} [typeFilter=''] - Optional type filter ('Absentee' or 'Late Fee').
   * @returns {Promise<Array<Object>>} List of logged messages.
   */
  async getAll(searchQuery = '', typeFilter = '') {
    let sql = 'SELECT * FROM message_logs';
    const params = [];
    const clauses = [];

    if (searchQuery) {
      clauses.push('(recipient_name LIKE ? OR recipient_phone LIKE ? OR message LIKE ?)');
      params.push(`%${searchQuery}%`, `%${searchQuery}%`, `%${searchQuery}%`);
    }

    if (typeFilter) {
      clauses.push('type = ?');
      params.push(typeFilter);
    }

    if (clauses.length > 0) {
      sql += ' WHERE ' + clauses.join(' AND ');
    }
    sql += ' ORDER BY id DESC LIMIT 100';

    return this.all(sql, params);
  }
}

module.exports = new MessageLogRepository();
