const BaseRepository = require('./baseRepository');

/**
 * ClassRepository managing operations on the 'classes' table.
 */
class ClassRepository extends BaseRepository {
  /**
   * Fetches all academic classes, counting students and joining assigned teacher details.
   * @param {string} [searchQuery=''] - Optional filter for name or grade level.
   * @returns {Promise<Array<Object>>} List of classes.
   */
  async getAll(searchQuery = '') {
    let sql = `
      SELECT c.*, 
        (SELECT COUNT(*) FROM students s WHERE s.class_id = c.id) as student_count,
        t.name as teacher_name
      FROM classes c
      LEFT JOIN teachers t ON t.class_id = c.id
    `;
    const params = [];
    if (searchQuery) {
      sql += ' WHERE c.name LIKE ? OR c.grade LIKE ?';
      params.push(`%${searchQuery}%`, `%${searchQuery}%`);
    }
    sql += ' ORDER BY c.name ASC';
    return this.all(sql, params);
  }

  /**
   * Fetches a single class by its ID.
   * @param {number} id - Class record ID.
   * @returns {Promise<Object|undefined>} The class row.
   */
  async getById(id) {
    return this.get('SELECT * FROM classes WHERE id = ?', [id]);
  }

  /**
   * Fetches a single class by its Name.
   * @param {string} name - Class display name.
   * @returns {Promise<Object|undefined>} The class row.
   */
  async getByName(name) {
    return this.get('SELECT * FROM classes WHERE name = ?', [name]);
  }

  /**
   * Inserts a new class division.
   * @param {Object} classData - Details of the class.
   * @param {string} classData.name - Class Name.
   * @param {string} classData.grade - Grade level.
   * @returns {Promise<{id: number, changes: number}>} Creation metadata.
   */
  async create({ name, grade }) {
    return this.run('INSERT INTO classes (name, grade) VALUES (?, ?)', [name, grade]);
  }

  /**
   * Updates an existing class division.
   * @param {number} id - The class ID to modify.
   * @param {Object} classData - Updated class details.
   * @param {string} classData.name - Class Name.
   * @param {string} classData.grade - Grade level.
   * @returns {Promise<{id: number, changes: number}>} Update metadata.
   */
  async update(id, { name, grade }) {
    return this.run('UPDATE classes SET name = ?, grade = ? WHERE id = ?', [name, grade, id]);
  }

  /**
   * Deletes a class division (cascades to delete students).
   * @param {number} id - Class record ID.
   * @returns {Promise<{id: number, changes: number}>} Deletion metadata.
   */
  async delete(id) {
    return this.run('DELETE FROM classes WHERE id = ?', [id]);
  }

  /**
   * Returns the total count of classes in the system.
   * @returns {Promise<number>} Count of classes.
   */
  async count() {
    const row = await this.get('SELECT COUNT(*) as count FROM classes');
    return row ? row.count : 0;
  }
}

module.exports = new ClassRepository();
