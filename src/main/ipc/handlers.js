const { ipcMain, dialog, app } = require('electron');
const classRepository = require('../repositories/classRepository');
const teacherRepository = require('../repositories/teacherRepository');
const studentRepository = require('../repositories/studentRepository');
const attendanceRepository = require('../repositories/attendanceRepository');
const feeRepository = require('../repositories/feeRepository');
const messageLogRepository = require('../repositories/messageLogRepository');
const settingRepository = require('../repositories/settingRepository');
const whatsappService = require('../services/whatsappService');
const backupService = require('../services/backupService');
const importService = require('../services/importService');

/**
 * Registers all ipcMain handles and maps renderer process actions to corresponding repositories/services.
 * @param {BrowserWindow} mainWindow - The main app browser window instance.
 */
function registerIpcHandlers(mainWindow) {
  // --- Class Channels ---
  ipcMain.handle('class-get-all', async (event, searchQuery) => {
    return classRepository.getAll(searchQuery);
  });
  ipcMain.handle('class-create', async (event, classData) => {
    return classRepository.create(classData);
  });
  ipcMain.handle('class-update', async (event, { id, classData }) => {
    return classRepository.update(id, classData);
  });
  ipcMain.handle('class-delete', async (event, id) => {
    return classRepository.delete(id);
  });
  ipcMain.handle('class-count', async () => {
    return classRepository.count();
  });

  // --- Teacher Channels ---
  ipcMain.handle('teacher-get-all', async (event, searchQuery) => {
    return teacherRepository.getAll(searchQuery);
  });
  ipcMain.handle('teacher-get-by-email', async (event, email) => {
    return teacherRepository.getByEmail(email);
  });
  ipcMain.handle('teacher-get-by-class', async (event, { classId, excludeId }) => {
    return teacherRepository.getTeacherByClass(classId, excludeId);
  });
  ipcMain.handle('teacher-create', async (event, teacherData) => {
    return teacherRepository.create(teacherData);
  });
  ipcMain.handle('teacher-update', async (event, { id, teacherData }) => {
    return teacherRepository.update(id, teacherData);
  });
  ipcMain.handle('teacher-delete', async (event, id) => {
    return teacherRepository.delete(id);
  });

  // --- Student Channels ---
  ipcMain.handle('student-get-paginated', async (event, options) => {
    return studentRepository.getPaginated(options);
  });
  ipcMain.handle('student-get-count', async (event, filters) => {
    return studentRepository.getCount(filters);
  });
  ipcMain.handle('student-get-by-class', async (event, classId) => {
    return studentRepository.getByClass(classId);
  });
  ipcMain.handle('student-check-roll', async (event, { classId, rollNumber, excludeId }) => {
    return studentRepository.getByRollAndClass(classId, rollNumber, excludeId);
  });
  ipcMain.handle('student-create', async (event, studentData) => {
    return studentRepository.create(studentData);
  });
  ipcMain.handle('student-update', async (event, { id, studentData }) => {
    return studentRepository.update(id, studentData);
  });
  ipcMain.handle('student-delete', async (event, id) => {
    return studentRepository.delete(id);
  });
  ipcMain.handle('student-count', async () => {
    return studentRepository.count();
  });

  // --- Attendance Channels ---
  ipcMain.handle('attendance-get-by-class-date', async (event, { classId, date }) => {
    return attendanceRepository.getByClassAndDate(classId, date);
  });
  ipcMain.handle('attendance-get-absentees', async (event, { date, classId }) => {
    return attendanceRepository.getAbsenteesByDate(date, classId);
  });
  ipcMain.handle('attendance-save', async (event, { records, date }) => {
    return attendanceRepository.saveBulk(records, date);
  });

  // --- Fee Channels ---
  ipcMain.handle('fees-get-by-month', async (event, month) => {
    return feeRepository.getByMonth(month);
  });
  ipcMain.handle('fees-get-late', async (event, { currentMonth, dayOfMonth }) => {
    return feeRepository.getLateFees(currentMonth, dayOfMonth);
  });
  ipcMain.handle('fees-toggle-status', async (event, { studentId, month, status, amount, paymentDate }) => {
    return feeRepository.toggleStatus(studentId, month, status, amount, paymentDate);
  });

  // --- Message Log Channels ---
  ipcMain.handle('message-log-get-all', async (event, { searchQuery, typeFilter }) => {
    return messageLogRepository.getAll(searchQuery, typeFilter);
  });

  // --- Settings Channels ---
  ipcMain.handle('setting-get-all', async () => {
    return settingRepository.getAll();
  });
  ipcMain.handle('setting-get', async (event, key) => {
    return settingRepository.getVal(key);
  });
  ipcMain.handle('setting-set', async (event, { key, value }) => {
    return settingRepository.setVal(key, value);
  });

  // --- WhatsApp Gateway Channels ---
  ipcMain.handle('whatsapp-send', async (event, { phone, name, message, type }) => {
    return whatsappService.sendMessage(phone, name, message, type);
  });

  // --- System File Dialog & Operations ---
  ipcMain.handle('select-directory', async () => {
    const result = await dialog.showOpenDialog(mainWindow, {
      properties: ['openDirectory']
    });
    return result.canceled ? null : result.filePaths[0];
  });

  ipcMain.handle('backup-database', async (event, destPath) => {
    return backupService.backup(destPath);
  });

  ipcMain.handle('parse-file', async (event, filePath) => {
    return importService.parseFile(filePath);
  });

  ipcMain.handle('execute-import', async (event, { rows, overrideClassId }) => {
    return importService.executeImport(rows, overrideClassId);
  });

  ipcMain.handle('get-app-version', () => {
    return app.getVersion();
  });
}

module.exports = {
  registerIpcHandlers
};
