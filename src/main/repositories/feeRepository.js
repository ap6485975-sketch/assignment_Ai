const BaseRepository = require('./baseRepository');

/**
 * FeeRepository managing operations on the 'fees' table.
 */
class FeeRepository extends BaseRepository {
  /**
   * Fetches the marked fee lists for a specific month and class.
   * @param {string} month - Fee month YYYY-MM.
   * @param {number|null} [classId=null] - Optional class filter.
   * @returns {Promise<Array<Object>>} List of marked fee payments for the class.
   */
  async getByMonth(month, classId = null) {
    let sql = 'SELECT student_id, status, payment_date FROM fees WHERE month = ?';
    const params = [month];
    return this.all(sql, params);
  }

  /**
   * Fetches outstanding late fee list.
   * Unpaid entries for months prior to currentMonth, OR currentMonth if today's date is after the 10th.
   * @param {string} currentMonth - Month string YYYY-MM.
   * @param {number} dayOfMonth - Current day of month (e.g. 11).
   * @returns {Promise<Array<Object>>} Unpaid fee standings with student details.
   */
  async getLateFees(currentMonth, dayOfMonth) {
    const sql = `
      SELECT f.*, s.name as student_name, c.name as class_name, s.parent_phone 
      FROM fees f
      JOIN students s ON f.student_id = s.id
      JOIN classes c ON s.class_id = c.id
      WHERE f.status = 'Unpaid' AND (f.month < ? OR (f.month = ? AND ? > 10))
      ORDER BY f.month DESC, s.name ASC
    `;
    return this.all(sql, [currentMonth, currentMonth, dayOfMonth]);
  }

  /**
   * Toggle student's fee status between Paid and Unpaid.
   * @param {number} studentId - Student ID.
   * @param {string} month - Fee Month YYYY-MM.
   * @param {string} status - New Fee Status ('Paid' or 'Unpaid').
   * @param {number} amount - Monthly billing amount.
   * @param {string|null} paymentDate - Date of payment YYYY-MM-DD.
   * @returns {Promise<{id: number, changes: number}>} Metadata.
   */
  async toggleStatus(studentId, month, status, amount, paymentDate) {
    const sql = `
      INSERT INTO fees (student_id, month, status, amount, payment_date)
      VALUES (?, ?, ?, ?, ?)
      ON CONFLICT(student_id, month) 
      DO UPDATE SET status = excluded.status, payment_date = excluded.payment_date
    `;
    return this.run(sql, [studentId, month, status, amount, paymentDate]);
  }
}

module.exports = new FeeRepository();
