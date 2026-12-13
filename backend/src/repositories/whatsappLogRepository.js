import { pool } from '../config/database.js';

export const whatsappLogRepository = {
  async findAll({ status = '', limit = 200 } = {}, conn = pool) {
    const whereClause = status ? 'WHERE w.delivery_status = ?' : '';
    const params = status ? [status, String(Number(limit))] : [String(Number(limit))];
    const [rows] = await conn.execute(
      `SELECT w.*, a.registration_number
       FROM whatsapp_logs w
       LEFT JOIN applications a ON a.id = w.application_id
       ${whereClause}
       ORDER BY w.created_at DESC
       LIMIT ?`,
      params
    );
    return rows;
  },

  async findByCode(messageCode, conn = pool) {
    const [rows] = await conn.execute(
      `SELECT w.*, a.registration_number
       FROM whatsapp_logs w
       LEFT JOIN applications a ON a.id = w.application_id
       WHERE w.message_code = ?
       LIMIT 1`,
      [messageCode]
    );
    return rows[0] || null;
  },

  async create(
    {
      messageCode,
      applicationId = null,
      recipientPhone,
      recipientName,
      msgType,
      msgContent,
      deliveryStatus = 'queued',
      providerMessageId = null,
      errorMessage = null,
    },
    conn = pool
  ) {
    const [result] = await conn.execute(
      `INSERT INTO whatsapp_logs (
        message_code, application_id, recipient_phone, recipient_name,
        msg_type, msg_content, delivery_status, provider_message_id, error_message, sent_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        messageCode,
        applicationId,
        recipientPhone,
        recipientName,
        msgType,
        msgContent,
        deliveryStatus,
        providerMessageId,
        errorMessage,
        deliveryStatus === 'sent' || deliveryStatus === 'delivered' ? new Date() : null,
      ]
    );
    return result.insertId;
  },

  async updateDeliveryStatus(messageCode, { deliveryStatus, providerMessageId = null, errorMessage = null }, conn = pool) {
    await conn.execute(
      `UPDATE whatsapp_logs
       SET delivery_status = ?,
           provider_message_id = ?,
           error_message = ?,
           sent_at = CASE WHEN ? IN ('sent', 'delivered') THEN NOW() ELSE sent_at END
       WHERE message_code = ?`,
      [deliveryStatus, providerMessageId, errorMessage, deliveryStatus, messageCode]
    );
    return this.findByCode(messageCode, conn);
  },
};
