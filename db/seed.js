const classRepository = require('../src/main/repositories/classRepository');
const teacherRepository = require('../src/main/repositories/teacherRepository');
const studentRepository = require('../src/main/repositories/studentRepository');
const attendanceRepository = require('../src/main/repositories/attendanceRepository');
const feeRepository = require('../src/main/repositories/feeRepository');
const messageLogRepository = require('../src/main/repositories/messageLogRepository');

/**
 * Seeds the database with default academic and administrative records for testing.
 * Bypasses seeding if the database already contains class entities.
 * @returns {Promise<void>}
 */
async function seedDatabase() {
  console.log('[Seed] Checking database contents...');

  try {
    const classCount = await classRepository.count();
    if (classCount > 0) {
      console.log('[Seed] Database is already populated. Seeding skipped.');
      return;
    }

    console.log('[Seed] Database is empty. Committing default luxury datasets...');

    // 1. Insert Classes
    const class1 = await classRepository.create({ name: 'Grade 10-A Luxury', grade: '10' });
    const class2 = await classRepository.create({ name: 'Grade 11-B Elite', grade: '11' });
    const class3 = await classRepository.create({ name: 'Grade 12-A Premium', grade: '12' });
    const class4 = await classRepository.create({ name: 'Grade 9-C Standard', grade: '9' });

    // 2. Insert Teachers
    await teacherRepository.create({
      name: 'Lord Arthur Pendragon',
      email: 'teacher1@school.com',
      phone: '+1234567890',
      password: 'password',
      classId: class1.id
    });
    
    await teacherRepository.create({
      name: 'Lady Guinevere',
      email: 'teacher2@school.com',
      phone: '+1234567891',
      password: 'password',
      classId: class2.id
    });

    await teacherRepository.create({
      name: 'Sir Lancelot Du Lac',
      email: 'teacher3@school.com',
      phone: '+1234567892',
      password: 'password',
      classId: class3.id
    });

    // floating admin educator
    await teacherRepository.create({
      name: 'Merlin Ambrosius',
      email: 'admin@school.com',
      phone: '+1234567893',
      password: 'admin',
      classId: null
    });

    // 3. Insert Students
    const studentsData = [
      { name: 'Alexander Wright', roll: '1001', classId: class1.id, parentName: 'Charles Wright', phone: '+15550101', email: 'wright.c@mail.com' },
      { name: 'Beatrice Sterling', roll: '1002', classId: class1.id, parentName: 'Diana Sterling', phone: '+15550102', email: 'sterling.d@mail.com' },
      { name: 'Charles Montgomery', roll: '1003', classId: class1.id, parentName: 'Edward Montgomery', phone: '+15550103', email: 'montgomery.e@mail.com' },
      { name: 'Diana Prince', roll: '1004', classId: class1.id, parentName: 'Hippolyta Prince', phone: '+15550104', email: 'prince.h@mail.com' },
      { name: 'Edward Stark', roll: '1005', classId: class1.id, parentName: 'Ned Stark', phone: '+15550105', email: 'stark.n@mail.com' },
      
      { name: 'Fiona Gallagher', roll: '1101', classId: class2.id, parentName: 'Frank Gallagher', phone: '+15550106', email: 'gallagher.f@mail.com' },
      { name: 'George Harrison', roll: '1102', classId: class2.id, parentName: 'Louise Harrison', phone: '+15550107', email: 'harrison.l@mail.com' },
      { name: 'Helena Ravenclaw', roll: '1103', classId: class2.id, parentName: 'Rowena Ravenclaw', phone: '+15550108', email: 'ravenclaw.r@mail.com' },
      
      { name: 'Ian Malcolm', roll: '1201', classId: class3.id, parentName: 'Jeffrey Malcolm', phone: '+15550109', email: 'malcolm.j@mail.com' },
      { name: 'Julia Roberts', roll: '1202', classId: class3.id, parentName: 'Betty Roberts', phone: '+15550110', email: 'roberts.b@mail.com' }
    ];

    const studentRecords = [];
    for (const student of studentsData) {
      const res = await studentRepository.create({
        name: student.name,
        rollNumber: student.roll,
        classId: student.classId,
        parentName: student.parentName,
        parentPhone: student.phone,
        parentEmail: student.email
      });
      studentRecords.push({ id: res.id, name: student.name });
    }

    // 4. Insert Attendance history (today and yesterday)
    const today = new Date().toISOString().split('T')[0];
    const yesterday = new Date(Date.now() - 86400000).toISOString().split('T')[0];

    const attendanceRecordsToday = [];
    const attendanceRecordsYesterday = [];

    for (let i = 0; i < studentRecords.length; i++) {
      const student = studentRecords[i];
      
      // Today (flag index 1 and 4 as absent)
      let statusToday = 'Present';
      if (i === 1 || i === 4) statusToday = 'Absent';
      attendanceRecordsToday.push({ studentId: student.id, status: statusToday });

      // Yesterday (flag index 2 and 4 as absent)
      let statusYesterday = 'Present';
      if (i === 2 || i === 4) statusYesterday = 'Absent';
      attendanceRecordsYesterday.push({ studentId: student.id, status: statusYesterday });
    }

    await attendanceRepository.saveBulk(attendanceRecordsToday, today);
    await attendanceRepository.saveBulk(attendanceRecordsYesterday, yesterday);

    // 5. Insert Fees ledger records
    const currentMonth = today.substring(0, 7);
    const lastMonth = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().substring(0, 7);
    const feeAmount = 5000;

    for (let i = 0; i < studentRecords.length; i++) {
      const student = studentRecords[i];

      // Last Month
      let statusLast = 'Paid';
      let dateLast = lastMonth + '-05';
      if (i === 2 || i === 5) {
        statusLast = 'Unpaid';
        dateLast = null;
      }
      await feeRepository.toggleStatus(student.id, lastMonth, statusLast, feeAmount, dateLast);

      // Current Month
      let statusCurr = 'Unpaid';
      let dateCurr = null;
      if (i === 0 || i === 3 || i === 7 || i === 9) {
        statusCurr = 'Paid';
        dateCurr = currentMonth + '-04';
      }
      await feeRepository.toggleStatus(student.id, currentMonth, statusCurr, feeAmount, dateCurr);
    }

    // 6. Insert Log Entries
    await messageLogRepository.log({
      phone: '+15550102',
      name: 'Diana Sterling',
      message: 'Dear Parent, Beatrice Sterling was marked ABSENT today from Grade 10-A Luxury. Please contact the school office. - St. George Luxury Academy',
      type: 'Absentee',
      status: 'Delivered',
      timestamp: `${yesterday} 10:15:32`
    });

    await messageLogRepository.log({
      phone: '+15550103',
      name: 'Edward Montgomery',
      message: 'Dear Parent, this is an automated reminder that the school fee of 5000 AED for 2026-06 is pending for Charles Montgomery. Kindly clear as soon as possible. - St. George Luxury Academy',
      type: 'Late Fee',
      status: 'Delivered',
      timestamp: `${yesterday} 14:02:11`
    });

    console.log('[Seed] Seeding sequence completed successfully.');
  } catch (err) {
    console.error('[Seed] Error during seeding sequence:', err);
  }
}

module.exports = { seedDatabase };
