const http = require('http');
const https = require('https');
const settingRepository = require('../repositories/settingRepository');
const messageLogRepository = require('../repositories/messageLogRepository');
const { SETTINGS_KEYS, WHATSAPP_MODES } = require('../config/constants');

/**
 * WhatsApp service managing mock and live gateways transmissions.
 */
class WhatsAppService {
  /**
   * Transmits a message to a student's parent and logs the outcome in message logs.
   * @param {string} phone - Target phone number.
   * @param {string} name - Recipient student name.
   * @param {string} message - Text body of the message.
   * @param {string} type - Notification category ('Absentee' or 'Late Fee').
   * @returns {Promise<{success: boolean, error?: string, mode: string}>} Result of transmission.
   */
  async sendMessage(phone, name, message, type) {
    const timestamp = new Date().toLocaleString();
    const mode = await settingRepository.getVal(SETTINGS_KEYS.WHATSAPP_MODE) || WHATSAPP_MODES.MOCK;

    if (mode === WHATSAPP_MODES.MOCK) {
      // Simulate network transmission latency offline
      await new Promise(res => setTimeout(res, 600));

      await messageLogRepository.log({
        phone,
        name,
        message,
        type,
        status: 'Delivered',
        timestamp
      });
      return { success: true, mode: WHATSAPP_MODES.MOCK };
    }

    // Live gateway delivery
    try {
      const url = await settingRepository.getVal(SETTINGS_KEYS.WHATSAPP_API_URL);
      const token = await settingRepository.getVal(SETTINGS_KEYS.WHATSAPP_API_TOKEN) || '';
      const instanceId = await settingRepository.getVal(SETTINGS_KEYS.WHATSAPP_SENDER_ID) || '';

      if (!url) {
        throw new Error('WhatsApp API Endpoint URL is not configured in settings.');
      }

      // Format number to digits
      const cleanPhone = phone.replace(/[^\d+]/g, '');

      // Execute POST request to WhatsApp Gateway Node API
      const result = await this.postRequest(url, {
        token,
        instance_id: instanceId,
        to: cleanPhone,
        body: message
      });

      if (result.success) {
        await messageLogRepository.log({
          phone,
          name,
          message,
          type,
          status: 'Delivered',
          timestamp
        });
        return { success: true, mode: WHATSAPP_MODES.LIVE };
      } else {
        throw new Error(result.error || 'Gateway returned non-success response.');
      }
    } catch (err) {
      console.error('[WhatsAppService] Send failed:', err);
      // Log failure state
      await messageLogRepository.log({
        phone,
        name,
        message,
        type,
        status: 'Failed',
        timestamp
      });
      return { success: false, error: err.message, mode: WHATSAPP_MODES.LIVE };
    }
  }

  /**
   * Helper to perform native HTTP/HTTPS POST payloads without adding npm packages.
   * @private
   */
  postRequest(urlStr, data) {
    return new Promise((resolve) => {
      try {
        const url = new URL(urlStr);
        const postData = JSON.stringify(data);

        const options = {
          hostname: url.hostname,
          port: url.port || (url.protocol === 'https:' ? 443 : 80),
          path: url.pathname + url.search,
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Content-Length': Buffer.byteLength(postData)
          }
        };

        const client = url.protocol === 'https:' ? https : http;

        const req = client.request(options, (res) => {
          let body = '';
          res.on('data', chunk => body += chunk);
          res.on('end', () => {
            if (res.statusCode >= 200 && res.statusCode < 300) {
              resolve({ success: true, data: body });
            } else {
              resolve({ success: false, error: `HTTP ${res.statusCode}: ${body}` });
            }
          });
        });

        req.on('error', err => resolve({ success: false, error: err.message }));
        req.write(postData);
        req.end();
      } catch (err) {
        resolve({ success: false, error: err.message });
      }
    });
  }
}

module.exports = new WhatsAppService();
