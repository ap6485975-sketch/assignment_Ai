const BaseRepository = require('./baseRepository');

/**
 * StudentRepository managing operations on the 'students' table.
 */
class StudentRepository extends BaseRepository {
  /**
   * Fetches a paginated, filtered, and sorted list of students.
   * @param {Object} options - Search options.
   * @param {number} [options.page=1] - Current page number.
   * @param {number} [options.pageSize=10] - Number of items per page.
   * @param {string} [options.search=''] - Search term filtering students, roll numbers, or parents.
   * @param {number|string} [options.classId=''] - Class ID filter.
   * @param {string} [options.sort='name_asc'] - Sorting criteria ('name_asc', 'name_desc', 'roll_asc', 'class_name').
   * @returns {Promise<Array<Object>>} Paginated student rows.
   */
  async getPaginated({ page = 1, pageSize = 10, search = '', classId = '', sort = 'name_asc' }) {
    let sql = `
      SELECT s.*, c.name as class_name 
      FROM students s
      JOIN classes c ON s.class_id = c.id
    `;
    const params = [];
    const filterClauses = [];

    if (search) {
      filterClauses.push('(s.name LIKE ? OR s.roll_number LIKE ? OR s.parent_name LIKE ?)');
      params.push(`%${search}%`, `%${search}%`, `%${search}%`);
    }

    if (classId) {
      filterClauses.push('s.class_id = ?');
      params.push(classId);
    }

    if (filterClauses.length > 0) {
      sql += ' WHERE ' + filterClauses.join(' AND ');
    }

    // Sort mappings
    let sortClause = ' ORDER BY s.name ASC';
    if (sort === 'name_desc') sortClause = ' ORDER BY s.name DESC';
    else if (sort === 'roll_asc') sortClause = ' ORDER BY CAST(s.roll_number AS INTEGER) ASC, s.roll_number ASC';
    else if (sort === 'class_name') sortClause = ' ORDER BY c.name ASC, s.name ASC';
    sql += sortClause;

    // Pagination
    sql += ' LIMIT ? OFFSET ?';
    params.push(pageSize, (page - 1) * pageSize);

    return this.all(sql, params);
  }

  /**
   * Returns the count of students matching specific filters.
   * @param {Object} options - Search filters.
   * @returns {Promise<number>} Count of students.
   */
  async getCount({ search = '', classId = '' }) {
    let sql = 'SELECT COUNT(*) as count FROM students s';
    const params = [];
    const filterClauses = [];

    if (search) {
      filterClauses.push('(s.name LIKE ? OR s.roll_number LIKE ? OR s.parent_name LIKE ?)');
      params.push(`%${search}%`, `%${search}%`, `%${search}%`);
    }

    if (classId) {
      filterClauses.push('s.class_id = ?');
      params.push(classId);
    }

    if (filterClauses.length > 0) {
      sql += ' WHERE ' + filterClauses.join(' AND ');
    }

    const row = await this.get(sql, params);
    return row ? row.count : 0;
  }

  /**
   * Fetches all students in a class.
   * @param {number} classId - The class ID.
   * @returns {Promise<Array<Object>>} List of students in the class.
   */
  async getByClass(classId) {
    return this.all('SELECT * FROM students WHERE class_id = ? ORDER BY name ASC', [classId]);
  }

  /**
   * Fetches a student by class and roll number to check uniqueness.
   * @param {number} classId - Class ID.
   * @param {string} rollNumber - Student Roll Number.
   * @param {number} [excludeId=null] - Exclude specific student ID.
   * @returns {Promise<Object|undefined>} Student record if duplicate.
   */
  async getByRollAndClass(classId, rollNumber, excludeId = null) {
    let sql = 'SELECT * FROM students WHERE class_id = ? AND roll_number = ?';
    const params = [classId, rollNumber];
    if (excludeId) {
      sql += ' AND id != ?';
      params.push(excludeId);
    }
    return this.get(sql, params);
  }

  /**
   * Inserts a student record.
   * @returns {Promise<{id: number, changes: number}>} Creation metadata.
   */
  async create({ name, rollNumber, classId, parentName, parentPhone, parentEmail }) {
    return this.run(
      `INSERT INTO students (name, roll_number, class_id, parent_name, parent_phone, parent_email)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [name, rollNumber, classId, parentName, parentPhone, parentEmail]
    );
  }

  /**
   * Updates an existing student record.
   * @returns {Promise<{id: number, changes: number}>} Update metadata.
   */
  async update(id, { name, rollNumber, classId, parentName, parentPhone, parentEmail }) {
    return this.run(
      `UPDATE students 
       SET name = ?, roll_number = ?, class_id = ?, parent_name = ?, parent_phone = ?, parent_email = ? 
       WHERE id = ?`,
      [name, rollNumber, classId, parentName, parentPhone, parentEmail, id]
    );
  }

  /**
   * Expels a student (removes their file).
   * @param {number} id - Record ID.
   * @returns {Promise<{id: number, changes: number}>} Deletion metadata.
   */
  async delete(id) {
    return this.run('DELETE FROM students WHERE id = ?', [id]);
  }

  /**
   * Returns total count of all students.
   * @returns {Promise<number>} Total count.
   */
  async count() {
    const row = await this.get('SELECT COUNT(*) as count FROM students');
    return row ? row.count : 0;
  }
}

module.exports = new StudentRepository();
