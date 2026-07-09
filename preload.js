const { contextBridge, ipcRenderer } = require('electron');

/**
 * Exposes secure main-process bindings to the renderer process context window.
 */
contextBridge.exposeInMainWorld('api', {
  // Window frame controls
  window: {
    minimize: () => ipcRenderer.send('window-minimize'),
    maximize: () => ipcRenderer.send('window-maximize'),
    close: () => ipcRenderer.send('window-close')
  },

  // Class API endpoints
  classes: {
    getAll: (searchQuery) => ipcRenderer.invoke('class-get-all', searchQuery),
    create: (classData) => ipcRenderer.invoke('class-create', classData),
    update: (id, classData) => ipcRenderer.invoke('class-update', { id, classData }),
    delete: (id) => ipcRenderer.invoke('class-delete', id),
    count: () => ipcRenderer.invoke('class-count')
  },

  // Teacher API endpoints
  teachers: {
    getAll: (searchQuery) => ipcRenderer.invoke('teacher-get-all', searchQuery),
    getByEmail: (email) => ipcRenderer.invoke('teacher-get-by-email', email),
    getByClass: (classId, excludeId = null) => ipcRenderer.invoke('teacher-get-by-class', { classId, excludeId }),
    create: (teacherData) => ipcRenderer.invoke('teacher-create', teacherData),
    update: (id, teacherData) => ipcRenderer.invoke('teacher-update', { id, teacherData }),
    delete: (id) => ipcRenderer.invoke('teacher-delete', id)
  },

  // Student API endpoints
  students: {
    getPaginated: (options) => ipcRenderer.invoke('student-get-paginated', options),
    getCount: (filters) => ipcRenderer.invoke('student-get-count', filters),
    getByClass: (classId) => ipcRenderer.invoke('student-get-by-class', classId),
    checkRoll: (classId, rollNumber, excludeId = null) => ipcRenderer.invoke('student-check-roll', { classId, rollNumber, excludeId }),
    create: (studentData) => ipcRenderer.invoke('student-create', studentData),
    update: (id, studentData) => ipcRenderer.invoke('student-update', { id, studentData }),
    delete: (id) => ipcRenderer.invoke('student-delete', id),
    count: () => ipcRenderer.invoke('student-count')
  },

  // Attendance API endpoints
  attendance: {
    getByClassAndDate: (classId, date) => ipcRenderer.invoke('attendance-get-by-class-date', { classId, date }),
    getAbsentees: (date, classId = null) => ipcRenderer.invoke('attendance-get-absentees', { date, classId }),
    save: (records, date) => ipcRenderer.invoke('attendance-save', { records, date })
  },

  // Fee API endpoints
  fees: {
    getByMonth: (month) => ipcRenderer.invoke('fees-get-by-month', month),
    getLate: (currentMonth, dayOfMonth) => ipcRenderer.invoke('fees-get-late', { currentMonth, dayOfMonth }),
    toggleStatus: (studentId, month, status, amount, paymentDate) => 
      ipcRenderer.invoke('fees-toggle-status', { studentId, month, status, amount, paymentDate })
  },

  // Message Logs API endpoints
  messageLogs: {
    getAll: (searchQuery = '', typeFilter = '') => ipcRenderer.invoke('message-log-get-all', { searchQuery, typeFilter })
  },

  // Settings API endpoints
  settings: {
    getAll: () => ipcRenderer.invoke('setting-get-all'),
    get: (key) => ipcRenderer.invoke('setting-get', key),
    set: (key, value) => ipcRenderer.invoke('setting-set', { key, value })
  },

  // WhatsApp transmission
  whatsapp: {
    sendMessage: (phone, name, message, type) => ipcRenderer.invoke('whatsapp-send', { phone, name, message, type })
  },

  // System actions (File dialogs, Backups, and Parsers)
  system: {
    selectDirectory: () => ipcRenderer.invoke('select-directory'),
    backupDatabase: (destPath) => ipcRenderer.invoke('backup-database', destPath),
    parseFile: (filePath) => ipcRenderer.invoke('parse-file', filePath),
    executeImport: (rows, overrideClassId) => ipcRenderer.invoke('execute-import', { rows, overrideClassId }),
    getAppVersion: () => ipcRenderer.invoke('get-app-version')
  }
});
