const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const fs = require('fs');

let db = null;

function getDbPath(appDataPath) {
  const dbDir = path.join(appDataPath, 'SchoolManager');
  if (!fs.existsSync(dbDir)) {
    fs.mkdirSync(dbDir, { recursive: true });
  }
  return path.join(dbDir, 'database.db');
}

function initializeDatabase(appDataPath) {
  const dbPath = getDbPath(appDataPath);
  console.log('Initializing SQLite database at:', dbPath);

  return new Promise((resolve, reject) => {
    db = new sqlite3.Database(dbPath, (err) => {
      if (err) {
        console.error('Database connection error:', err);
        return reject(err);
      }
      
      // Sequential table creations using callbacks to avoid race conditions on startup
      db.run('PRAGMA foreign_keys = ON;', (err) => {
        if (err) return reject(err);
        
        db.run(`
          CREATE TABLE IF NOT EXISTS classes (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT UNIQUE NOT NULL,
            grade TEXT NOT NULL
          )
        `, (err) => {
          if (err) return reject(err);
          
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
          `, (err) => {
            if (err) return reject(err);
            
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
            `, (err) => {
              if (err) return reject(err);
              
              db.run(`
                CREATE TABLE IF NOT EXISTS attendance (
                  id INTEGER PRIMARY KEY AUTOINCREMENT,
                  student_id INTEGER NOT NULL,
                  date TEXT NOT NULL,
                  status TEXT CHECK(status IN ('Present', 'Absent')) NOT NULL,
                  UNIQUE(student_id, date),
                  FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE
                )
              `, (err) => {
                if (err) return reject(err);
                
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
                `, (err) => {
                  if (err) return reject(err);
                  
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
                  `, (err) => {
                    if (err) return reject(err);
                    
                    db.run(`
                      CREATE TABLE IF NOT EXISTS settings (
                        key TEXT PRIMARY KEY,
                        value TEXT NOT NULL
                      )
                    `, (err) => {
                      if (err) return reject(err);
                      
                      // Run default settings insertions
                      const defaultSettings = [
                        ["school_name", "St. George Luxury Academy"],
                        ["school_logo", ""],
                        ["backup_path", ""],
                        ["whatsapp_api_url", "https://api.whatsapp.com/send"],
                        ["whatsapp_api_token", ""],
                        ["whatsapp_sender_id", ""],
                        ["whatsapp_mode", "mock"],
                        ["monthly_fee_amount", "5000"]
                      ];
                      
                      let inserted = 0;
                      if (defaultSettings.length === 0) {
                        resolve(dbPath);
                        return;
                      }
                      
                      defaultSettings.forEach(([key, val]) => {
                        db.run(
                          "INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)",
                          [key, val],
                          (err) => {
                            if (err) return reject(err);
                            inserted++;
                            if (inserted === defaultSettings.length) {
                              resolve(dbPath);
                            }
                          }
                        );
                      });
                    });
                  });
                });
              });
            });
          });
        });
      });
    });
  });
}

// Wrapper utility functions
function runQuery(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.run(sql, params, function(err) {
      if (err) return reject(err);
      resolve({ id: this.lastID, changes: this.changes });
    });
  });
}

function getQuery(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.get(sql, params, (err, row) => {
      if (err) return reject(err);
      resolve(row);
    });
  });
}

function allQuery(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.all(sql, params, (err, rows) => {
      if (err) return reject(err);
      resolve(rows);
    });
  });
}

// Transaction execution helper
function execTransaction(queries) {
  return new Promise((resolve, reject) => {
    db.serialize(() => {
      db.run('BEGIN TRANSACTION');
      let promises = queries.map(q => {
        return new Promise((res, rej) => {
          db.run(q.sql, q.params || [], function(err) {
            if (err) return rej(err);
            res(this.lastID);
          });
        });
      });

      Promise.all(promises)
        .then((results) => {
          db.run('COMMIT', (err) => {
            if (err) return reject(err);
            resolve(results);
          });
        })
        .catch((err) => {
          db.run('ROLLBACK', () => {
            reject(err);
          });
        });
    });
  });
}

module.exports = {
  initializeDatabase,
  getDbPath,
  runQuery,
  getQuery,
  allQuery,
  execTransaction
};
