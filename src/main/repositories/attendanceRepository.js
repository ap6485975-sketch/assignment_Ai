const BaseRepository = require('./baseRepository');

/**
 * AttendanceRepository managing operations on the 'attendance' table.
 */
class AttendanceRepository extends BaseRepository {
  /**
   * Fetches attendance marked for a specific class division and date.
   * @param {number} classId - Academic class ID.
   * @param {string} date - Date in string format YYYY-MM-DD.
   * @returns {Promise<Array<Object>>} Marked attendance records.
   */
  async getByClassAndDate(classId, date) {
    const sql = `
      SELECT student_id, status FROM attendance 
      WHERE date = ? AND student_id IN (SELECT id FROM students WHERE class_id = ?)
    `;
    return this.all(sql, [date, classId]);
  }

  /**
   * Fetches the absentee list flagged today.
   * Supports filtering by class if a teacher is logged in.
   * @param {string} date - Date YYYY-MM-DD.
   * @param {number|null} [classId=null] - Optional class filter.
   * @returns {Promise<Array<Object>>} List of absent students.
   */
  async getAbsenteesByDate(date, classId = null) {
    let sql = `
      SELECT a.*, s.name as student_name, c.name as class_name, s.parent_phone 
      FROM attendance a
      JOIN students s ON a.student_id = s.id
      JOIN classes c ON s.class_id = c.id
      WHERE a.date = ? AND a.status = 'Absent'
    `;
    const params = [date];
    if (classId) {
      sql += ' AND s.class_id = ?';
      params.push(classId);
    }
    sql += ' ORDER BY s.name ASC';
    return this.all(sql, params);
  }

  /**
   * Save a list of attendance logs inside a transaction.
   * @param {Array<{studentId: number, status: string}>} records - Attendance records list.
   * @param {string} date - Marking date YYYY-MM-DD.
   * @returns {Promise<void>}
   */
  async saveBulk(records, date) {
    const queries = records.map(r => ({
      sql: `INSERT INTO attendance (student_id, date, status)
            VALUES (?, ?, ?)
            ON CONFLICT(student_id, date)
            DO UPDATE SET status = excluded.status`,
      params: [r.studentId, date, r.status]
    }));
    await this.execTransaction(queries);
  }
}

module.exports = new AttendanceRepository();
