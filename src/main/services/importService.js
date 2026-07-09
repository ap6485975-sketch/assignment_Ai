const fs = require('fs');
const path = require('path');
const Papa = require('papaparse');
const XLSX = require('xlsx');
const classRepository = require('../repositories/classRepository');
const studentRepository = require('../repositories/studentRepository');

/**
 * ImportService managing Excel & CSV student imports.
 */
class ImportService {
  /**
   * Parses a CSV or Excel file and returns the raw rows as JSON array.
   * @param {string} filePath - Absolute path to file.
   * @returns {Promise<Array<Object>>} Extracted rows.
   */
  async parseFile(filePath) {
    if (!fs.existsSync(filePath)) {
      throw new Error(`File does not exist at: ${filePath}`);
    }

    const ext = path.extname(filePath).toLowerCase();

    if (ext === '.csv') {
      const csvContent = fs.readFileSync(filePath, 'utf8');
      const parsed = Papa.parse(csvContent, { header: true, skipEmptyLines: true });
      return parsed.data;
    } else if (ext === '.xlsx' || ext === '.xls') {
      const workbook = XLSX.readFile(filePath);
      const sheetName = workbook.SheetNames[0];
      const sheet = workbook.Sheets[sheetName];
      const data = XLSX.utils.sheet_to_json(sheet);
      return data;
    } else {
      throw new Error('Unsupported spreadsheet extension. Please upload .csv or .xlsx formats.');
    }
  }

  /**
   * Normalizes keys and inserts multiple student profiles in a single database transaction.
   * Creates classes automatically if class division does not exist and no override ID is set.
   * @param {Array<Object>} rows - Parsed file rows.
   * @param {number|null} [overrideClassId=null] - Overrides file mapped class with specific class ID.
   * @returns {Promise<{imported: number, classesCreated: number}>} Results summary.
   */
  async executeImport(rows, overrideClassId = null) {
    if (!rows || rows.length === 0) {
      throw new Error('No records were extracted from spreadsheet to process.');
    }

    // 1. Normalize Column headers
    const normalized = rows.map(r => ({
      name: this.findKey(r, ['name', 'student name', 'student_name', 'fullname']),
      roll: this.findKey(r, ['roll', 'roll number', 'roll_number', 'roll no', 'rollno', 'student_roll']),
      className: this.findKey(r, ['class', 'class name', 'class_name', 'division', 'grade']),
      parentName: this.findKey(r, ['parent name', 'parent_name', 'guardian name', 'guardian_name', 'parent']),
      parentPhone: this.findKey(r, ['phone', 'parent phone', 'parent_phone', 'parent mobile', 'parent_mobile', 'parent phone number', 'whatsapp']),
      parentEmail: this.findKey(r, ['email', 'parent email', 'parent_email', 'guardian email', 'parent_email_address'])
    }));

    // Filter valid records (Name and Roll are required)
    const validRows = normalized.filter(item => item.name && item.roll);

    if (validRows.length === 0) {
      throw new Error('Spreadsheet formatting mismatch. Headers must map to Name and Roll Number.');
    }

    // 2. Fetch existing classes
    const classes = await classRepository.getAll();
    const classMap = {};
    classes.forEach(c => {
      classMap[c.name.toLowerCase()] = c.id;
    });

    const queries = [];
    let classesCreatedCount = 0;
    
    // We execute transactions via BaseRepository
    for (const row of validRows) {
      let targetClassId = overrideClassId;

      if (!targetClassId) {
        const classStr = (row.className || 'General Division').trim();
        const classKey = classStr.toLowerCase();

        if (classMap[classKey]) {
          targetClassId = classMap[classKey];
        } else {
          // Dynamically auto-create classes if missing
          const classResult = await classRepository.create({ name: classStr, grade: 'General' });
          targetClassId = classResult.id;
          classMap[classKey] = targetClassId; // Cache
          classesCreatedCount++;
        }
      }

      queries.push({
        sql: `INSERT OR REPLACE INTO students (name, roll_number, class_id, parent_name, parent_phone, parent_email)
              VALUES (?, ?, ?, ?, ?, ?)`,
        params: [
          row.name,
          row.roll,
          targetClassId,
          row.parentName || 'Parent Guardian',
          row.parentPhone || '+0000000',
          row.parentEmail || 'parent@school.com'
        ]
      });
    }

    // Run database transaction
    await studentRepository.execTransaction(queries);

    return {
      imported: validRows.length,
      classesCreated: classesCreatedCount
    };
  }

  /**
   * Helper to look up key names case-insensitively.
   * @private
   */
  findKey(obj, options) {
    const keys = Object.keys(obj);
    for (const opt of options) {
      const found = keys.find(k => k.trim().toLowerCase() === opt);
      if (found) return obj[found];
    }
    return '';
  }
}

module.exports = new ImportService();
