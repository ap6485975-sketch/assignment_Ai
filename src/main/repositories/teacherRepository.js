const BaseRepository = require('./baseRepository');

/**
 * TeacherRepository managing operations on the 'teachers' table.
 */
class TeacherRepository extends BaseRepository {
  /**
   * Fetches all teachers, joining the name of their assigned class.
   * @param {string} [searchQuery=''] - Optional filter for name or email.
   * @returns {Promise<Array<Object>>} List of teachers.
   */
  async getAll(searchQuery = '') {
    let sql = `
      SELECT t.*, c.name as class_name 
      FROM teachers t
      LEFT JOIN classes c ON t.class_id = c.id
    `;
    const params = [];
    if (searchQuery) {
      sql += ' WHERE t.name LIKE ? OR t.email LIKE ? OR c.name LIKE ?';
      params.push(`%${searchQuery}%`, `%${searchQuery}%`, `%${searchQuery}%`);
    }
    sql += ' ORDER BY t.name ASC';
    return this.all(sql, params);
  }

  /**
   * Fetches a teacher by ID.
   * @param {number} id - Record ID.
   * @returns {Promise<Object|undefined>} The teacher row.
   */
  async getById(id) {
    return this.get('SELECT * FROM teachers WHERE id = ?', [id]);
  }

  /**
   * Fetches a teacher by their Email (login identifier).
   * @param {string} email - Teacher email.
   * @returns {Promise<Object|undefined>} The teacher row.
   */
  async getByEmail(email) {
    return this.get('SELECT * FROM teachers WHERE email = ?', [email]);
  }

  /**
   * Checks if a class is already assigned to a teacher.
   * @param {number} classId - The class ID.
   * @param {number} [excludeTeacherId=null] - Exclude specific teacher (useful for updates).
   * @returns {Promise<Object|undefined>} The teacher row.
   */
  async getTeacherByClass(classId, excludeTeacherId = null) {
    let sql = 'SELECT * FROM teachers WHERE class_id = ?';
    const params = [classId];
    if (excludeTeacherId) {
      sql += ' AND id != ?';
      params.push(excludeTeacherId);
    }
    return this.get(sql, params);
  }

  /**
   * Inserts a new educator record.
   * @param {Object} teacherData - Details of the teacher.
   * @param {string} teacherData.name - Teacher's name.
   * @param {string} teacherData.email - Email address.
   * @param {string} teacherData.phone - Phone number.
   * @param {string} teacherData.password - Access passcode.
   * @param {number|null} teacherData.classId - Assigned class ID.
   * @returns {Promise<{id: number, changes: number}>} Creation metadata.
   */
  async create({ name, email, phone, password, classId }) {
    return this.run(
      'INSERT INTO teachers (name, email, phone, password, class_id) VALUES (?, ?, ?, ?, ?)',
      [name, email, phone, password, classId]
    );
  }

  /**
   * Updates an existing educator record.
   * @param {number} id - Record ID to edit.
   * @param {Object} teacherData - Updated teacher details.
   * @returns {Promise<{id: number, changes: number}>} Update metadata.
   */
  async update(id, { name, email, phone, password, classId }) {
    return this.run(
      'UPDATE teachers SET name = ?, email = ?, phone = ?, password = ?, class_id = ? WHERE id = ?',
      [name, email, phone, password, classId, id]
    );
  }

  /**
   * Deletes an educator record.
   * @param {number} id - Record ID.
   * @returns {Promise<{id: number, changes: number}>} Deletion metadata.
   */
  async delete(id) {
    return this.run('DELETE FROM teachers WHERE id = ?', [id]);
  }
}

module.exports = new TeacherRepository();
