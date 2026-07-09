const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const fs = require('fs');

let dbInstance = null;
let dbPath = null;

/**
 * Returns the absolute path where the database file is stored.
 * Creates the directory if it does not exist.
 * @param {string} appDataPath - Electron App userData folder path.
 * @returns {string} The path to the database file.
 */
function getDatabaseFilePath(appDataPath) {
  const dbDir = path.join(appDataPath, 'SchoolManager');
  if (!fs.existsSync(dbDir)) {
    fs.mkdirSync(dbDir, { recursive: true });
  }
  return path.join(dbDir, 'database.db');
}

/**
 * Connects to the SQLite database and returns the instance.
 * @param {string} appDataPath - Electron App userData folder path.
 * @returns {Promise<sqlite3.Database>} Resolves with the Database connection handle.
 */
function connect(appDataPath) {
  if (dbInstance) {
    return Promise.resolve(dbInstance);
  }

  dbPath = getDatabaseFilePath(appDataPath);
  console.log(`[Database] Connecting to SQLite database at: ${dbPath}`);

  return new Promise((resolve, reject) => {
    dbInstance = new sqlite3.Database(dbPath, (err) => {
      if (err) {
        console.error('[Database] Failed to open connection:', err);
        dbInstance = null;
        return reject(err);
      }
      
      // Enforce foreign key constraints
      dbInstance.run('PRAGMA foreign_keys = ON;', (pragmaErr) => {
        if (pragmaErr) {
          console.error('[Database] Failed to enforce PRAGMA foreign_keys:', pragmaErr);
          return reject(pragmaErr);
        }
        console.log('[Database] Connected successfully. Foreign key support enabled.');
        resolve(dbInstance);
      });
    });
  });
}

/**
 * Returns the currently active database instance.
 * @throws {Error} If connection is not initialized.
 * @returns {sqlite3.Database} The active Database handle.
 */
function getDatabase() {
  if (!dbInstance) {
    throw new Error('Database connection has not been initialized. Call connect() first.');
  }
  return dbInstance;
}

/**
 * Returns the path to the database file on disk.
 * @returns {string} The path to the database file.
 */
function getDatabasePath() {
  return dbPath;
}

/**
 * Closes the currently active database connection.
 * @returns {Promise<void>} Resolves when the connection is closed.
 */
function close() {
  if (!dbInstance) {
    return Promise.resolve();
  }

  return new Promise((resolve, reject) => {
    dbInstance.close((err) => {
      if (err) {
        console.error('[Database] Error closing connection:', err);
        return reject(err);
      }
      console.log('[Database] Connection closed successfully.');
      dbInstance = null;
      resolve();
    });
  });
}

module.exports = {
  connect,
  getDatabase,
  getDatabasePath,
  close
};
