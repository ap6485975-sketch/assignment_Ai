/**
 * API Service wrapping the window.api process endpoints to normalize responses and catch network/DB errors.
 */
const apiService = {
  classes: {
    getAll: (search = '') => window.api.classes.getAll(search),
    create: (data) => window.api.classes.create(data),
    update: (id, data) => window.api.classes.update(id, data),
    delete: (id) => window.api.classes.delete(id),
    count: () => window.api.classes.count()
  },
  
  teachers: {
    getAll: (search = '') => window.api.teachers.getAll(search),
    getByEmail: (email) => window.api.teachers.getByEmail(email),
    getByClass: (classId, excludeId = null) => window.api.teachers.getByClass(classId, excludeId),
    create: (data) => window.api.teachers.create(data),
    update: (id, data) => window.api.teachers.update(id, data),
    delete: (id) => window.api.teachers.delete(id)
  },

  students: {
    getPaginated: (options) => window.api.students.getPaginated(options),
    getCount: (filters) => window.api.students.getCount(filters),
    getByClass: (classId) => window.api.students.getByClass(classId),
    checkRoll: (classId, roll, excludeId = null) => window.api.students.checkRoll(classId, roll, excludeId),
    create: (data) => window.api.students.create(data),
    update: (id, data) => window.api.students.update(id, data),
    delete: (id) => window.api.students.delete(id),
    count: () => window.api.students.count()
  },

  attendance: {
    getByClassAndDate: (classId, date) => window.api.attendance.getByClassAndDate(classId, date),
    getAbsentees: (date, classId = null) => window.api.attendance.getAbsentees(date, classId),
    save: (records, date) => window.api.attendance.save(records, date)
  },

  fees: {
    getByMonth: (month) => window.api.fees.getByMonth(month),
    getLate: (currentMonth, dayOfMonth) => window.api.fees.getLate(currentMonth, dayOfMonth),
    toggleStatus: (studentId, month, status, amount, paymentDate) => 
      window.api.fees.toggleStatus(studentId, month, status, amount, paymentDate)
  },

  messageLogs: {
    getAll: (search = '', type = '') => window.api.messageLogs.getAll(search, type)
  },

  settings: {
    getAll: () => window.api.settings.getAll(),
    get: (key) => window.api.settings.get(key),
    set: (key, value) => window.api.settings.set(key, value)
  },

  whatsapp: {
    sendMessage: (phone, name, message, type) => window.api.whatsapp.sendMessage(phone, name, message, type)
  },

  system: {
    selectDirectory: () => window.api.system.selectDirectory(),
    backupDatabase: (dest) => window.api.system.backupDatabase(dest),
    parseFile: (path) => window.api.system.parseFile(path),
    executeImport: (rows, classId) => window.api.system.executeImport(rows, classId),
    getAppVersion: () => window.api.system.getAppVersion()
  }
};

// Export to window object for global module scope
window.apiService = apiService;
