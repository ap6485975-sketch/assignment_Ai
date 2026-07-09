const { getDatabase } = require('../database/connection');

/**
 * Base Repository providing secure, promise-wrapped database operations.
 * Enforces the use of Prepared Statements to prevent SQL injection vulnerabilities.
 */
class BaseRepository {
  /**
   * Retrieves the current database instance.
   * @protected
   * @returns {sqlite3.Database} The active SQLite database instance.
   */
  get db() {
    return getDatabase();
  }

  /**
   * Runs an INSERT, UPDATE, or DELETE query using prepared statements.
   * @param {string} sql - The SQL statement.
   * @param {Array} [params=[]] - Query parameter bindings.
   * @returns {Promise<{lastID: number, changes: number}>} Resolves with metadata of the execution.
   */
  run(sql, params = []) {
    return new Promise((resolve, reject) => {
      const stmt = this.db.prepare(sql, (err) => {
        if (err) return reject(err);
        
        stmt.run(params, function (runErr) {
          // Finalize statement inside callback to prevent memory leaks
          stmt.finalize();
          if (runErr) return reject(runErr);
          resolve({ id: this.lastID, changes: this.changes });
        });
      });
    });
  }

  /**
   * Fetches a single row from the database using prepared statements.
   * @param {string} sql - The SQL query statement.
   * @param {Array} [params=[]] - Query parameter bindings.
   * @returns {Promise<Object|undefined>} Resolves with the found row or undefined.
   */
  get(sql, params = []) {
    return new Promise((resolve, reject) => {
      const stmt = this.db.prepare(sql, (err) => {
        if (err) return reject(err);

        stmt.get(params, (getErr, row) => {
          stmt.finalize();
          if (getErr) return reject(getErr);
          resolve(row);
        });
      });
    });
  }

  /**
   * Fetches multiple rows from the database using prepared statements.
   * @param {string} sql - The SQL query statement.
   * @param {Array} [params=[]] - Query parameter bindings.
   * @returns {Promise<Array<Object>>} Resolves with an array of found rows.
   */
  all(sql, params = []) {
    return new Promise((resolve, reject) => {
      const stmt = this.db.prepare(sql, (err) => {
        if (err) return reject(err);

        stmt.all(params, (allErr, rows) => {
          stmt.finalize();
          if (allErr) return reject(allErr);
          resolve(rows || []);
        });
      });
    });
  }

  /**
   * Executes a collection of queries inside a secure database Transaction.
   * Rolls back automatically if any query fails.
   * @param {Array<{sql: string, params: Array}>} queries - An array of queries to execute.
   * @returns {Promise<Array<number>>} Resolves with the last inserted IDs of the queries.
   */
  execTransaction(queries) {
    return new Promise((resolve, reject) => {
      this.db.serialize(() => {
        this.db.run('BEGIN TRANSACTION', (beginErr) => {
          if (beginErr) return reject(beginErr);
        });

        const promises = queries.map((q) => {
          return new Promise((res, rej) => {
            const stmt = this.db.prepare(q.sql, (prepErr) => {
              if (prepErr) return rej(prepErr);
              
              stmt.run(q.params || [], function (runErr) {
                stmt.finalize();
                if (runErr) return rej(runErr);
                res(this.lastID);
              });
            });
          });
        });

        Promise.all(promises)
          .then((results) => {
            this.db.run('COMMIT', (commitErr) => {
              if (commitErr) {
                this.db.run('ROLLBACK');
                return reject(commitErr);
              }
              resolve(results);
            });
          })
          .catch((err) => {
            this.db.run('ROLLBACK', () => {
              reject(err);
            });
          });
      });
    });
  }
}

module.exports = BaseRepository;
