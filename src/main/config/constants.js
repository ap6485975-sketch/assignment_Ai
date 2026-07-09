/**
 * Application-wide configuration keys and system constants.
 */
module.exports = {
  SETTINGS_KEYS: {
    SCHOOL_NAME: 'school_name',
    SCHOOL_LOGO: 'school_logo',
    BACKUP_PATH: 'backup_path',
    WHATSAPP_MODE: 'whatsapp_mode',
    WHATSAPP_API_URL: 'whatsapp_api_url',
    WHATSAPP_API_TOKEN: 'whatsapp_api_token',
    WHATSAPP_SENDER_ID: 'whatsapp_sender_id',
    MONTHLY_FEE_AMOUNT: 'monthly_fee_amount'
  },
  
  DEFAULT_SETTINGS: {
    school_name: 'St. George Luxury Academy',
    school_logo: '',
    backup_path: '',
    whatsapp_mode: 'mock',
    whatsapp_api_url: 'https://api.whatsapp.com/send',
    whatsapp_api_token: '',
    whatsapp_sender_id: '',
    monthly_fee_amount: '5000'
  },

  WHATSAPP_MODES: {
    MOCK: 'mock',
    LIVE: 'live'
  },

  ATTENDANCE_STATUS: {
    PRESENT: 'Present',
    ABSENT: 'Absent'
  },

  FEE_STATUS: {
    PAID: 'Paid',
    UNPAID: 'Unpaid'
  },

  MESSAGE_TYPES: {
    ABSENTEE: 'Absentee',
    LATE_FEE: 'Late Fee'
  },

  MESSAGE_STATUS: {
    DELIVERED: 'Delivered',
    FAILED: 'Failed'
  }
};
