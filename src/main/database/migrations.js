const { getDatabase } = require('./connection');
const { DEFAULT_SETTINGS } = require('../config/constants');

/**
 * Executes database table creations and initial migrations sequentially.
 * @returns {Promise<void>} Resolves when all migrations are complete.
 */
function runMigrations() {
  const db = getDatabase();
  console.log('[Migrations] Executing table creations...');

  return new Promise((resolve, reject) => {
    // Run sequentially to prevent race conditions on startup
    db.serialize(() => {
      // 1. Classes Table
      db.run(`
        CREATE TABLE IF NOT EXISTS classes (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          name TEXT UNIQUE NOT NULL,
          grade TEXT NOT NULL
        )
      `, (err) => { if (err) return reject(err); });

      // 2. Teachers Table
      db.run(`
        CREATE TABLE IF NOT EXISTS teachers (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          name TEXT NOT NULL,
          email TEXT UNIQUE NOT NULL,
          phone TEXT NOT NULL,
          password TEXT NOT NULL,
          class_id INTEGER UNIQUE,
          FOREIGN KEY (class_id) REFERENCES classes(id) ON DELETE SET NULL
        )
      `, (err) => { if (err) return reject(err); });

      // 3. Students Table
      db.run(`
        CREATE TABLE IF NOT EXISTS students (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          name TEXT NOT NULL,
          roll_number TEXT NOT NULL,
          class_id INTEGER NOT NULL,
          parent_name TEXT NOT NULL,
          parent_phone TEXT NOT NULL,
          parent_email TEXT NOT NULL,
          UNIQUE(class_id, roll_number),
          FOREIGN KEY (class_id) REFERENCES classes(id) ON DELETE CASCADE
        )
      `, (err) => { if (err) return reject(err); });

      // 4. Attendance Table
      db.run(`
        CREATE TABLE IF NOT EXISTS attendance (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          student_id INTEGER NOT NULL,
          date TEXT NOT NULL,
          status TEXT CHECK(status IN ('Present', 'Absent')) NOT NULL,
          UNIQUE(student_id, date),
          FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE
        )
      `, (err) => { if (err) return reject(err); });

      // 5. Fees Table
      db.run(`
        CREATE TABLE IF NOT EXISTS fees (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          student_id INTEGER NOT NULL,
          month TEXT NOT NULL,
          status TEXT CHECK(status IN ('Paid', 'Unpaid')) NOT NULL,
          amount REAL NOT NULL,
          payment_date TEXT,
          UNIQUE(student_id, month),
          FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE
        )
      `, (err) => { if (err) return reject(err); });

      // 6. Message Logs Table
      db.run(`
        CREATE TABLE IF NOT EXISTS message_logs (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          recipient_phone TEXT NOT NULL,
          recipient_name TEXT NOT NULL,
          message TEXT NOT NULL,
          type TEXT NOT NULL,
          status TEXT CHECK(status IN ('Delivered', 'Failed')) NOT NULL,
          timestamp TEXT NOT NULL
        )
      `, (err) => { if (err) return reject(err); });

      // 7. Settings Table
      db.run(`
        CREATE TABLE IF NOT EXISTS settings (
          key TEXT PRIMARY KEY,
          value TEXT NOT NULL
        )
      `, (err) => { 
        if (err) return reject(err); 
        
        // Settings table is created, let's insert default config values
        insertDefaultSettings()
          .then(() => {
            console.log('[Migrations] All migrations completed successfully.');
            resolve();
          })
          .catch(reject);
      });
    });
  });
}

/**
 * Inserts default settings rows if they do not exist.
 * @returns {Promise<void>}
 */
function insertDefaultSettings() {
  const db = getDatabase();
  const promises = [];

  for (const [key, value] of Object.entries(DEFAULT_SETTINGS)) {
    promises.push(
      new Promise((res, rej) => {
        db.run(
          'INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)',
          [key, value],
          (err) => {
            if (err) {
              console.error(`[Migrations] Error seeding setting "${key}":`, err);
              return rej(err);
            }
            res();
          }
        );
      })
    );
  }

  return Promise.all(promises);
}

module.exports = {
  runMigrations
};
