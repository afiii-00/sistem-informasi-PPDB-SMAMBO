import { pool } from '../config/database.js';

export async function getNextMessageSequence(conn = pool) {
  const [rows] = await conn.execute(
    `SELECT COALESCE(MAX(CAST(SUBSTRING_INDEX(message_code, '-', -1) AS UNSIGNED)), 0) AS max_seq
     FROM whatsapp_logs
     WHERE message_code LIKE 'MSG-%'`,
  );
  return Number(rows[0]?.max_seq || 0) + 1;
}

export async function createLog(
  {
    messageCode,
    applicationId = null,
    recipientPhone,
    recipientName = '',
    msgType,
    msgContent,
    deliveryStatus = 'delivered',
  },
  conn = pool,
) {
  const [result] = await conn.execute(
    `INSERT INTO whatsapp_logs (
       message_code,
       application_id,
       recipient_phone,
       recipient_name,
       msg_type,
       msg_content,
       delivery_status,
       sent_at
     ) VALUES (?, ?, ?, ?, ?, ?, ?, NOW())`,
    [messageCode, applicationId, recipientPhone, recipientName, msgType, msgContent, deliveryStatus],
  );
  return result.insertId;
}

export async function getRecentLogs(limit = 5, conn = pool) {
  const safeLimit = Number.parseInt(limit, 10) || 5;
  const [rows] = await conn.execute(
    `SELECT
       w.message_code,
       a.registration_number,
       w.recipient_phone,
       w.recipient_name,
       w.msg_type,
       w.msg_content,
       w.delivery_status,
       w.sent_at,
       w.created_at
     FROM whatsapp_logs w
     LEFT JOIN applications a ON a.id = w.application_id
     ORDER BY w.created_at DESC
     LIMIT ?`,
    [safeLimit],
  );
  return rows;
}

export async function findLogs({ status = '' } = {}, conn = pool) {
  const params = [];
  let whereClause = '';
  if (status) {
    whereClause = 'WHERE w.delivery_status = ?';
    params.push(status);
  }

  const [rows] = await conn.execute(
    `SELECT
       w.id,
       w.message_code,
       a.registration_number,
       w.recipient_phone,
       w.recipient_name,
       w.msg_type,
       w.msg_content,
       w.delivery_status,
       w.sent_at,
       w.created_at
     FROM whatsapp_logs w
     LEFT JOIN applications a ON a.id = w.application_id
     ${whereClause}
     ORDER BY w.created_at DESC`,
    params,
  );
  return rows;
}

export async function findByMessageCode(messageCode, conn = pool) {
  const [rows] = await conn.execute(
    `SELECT
       w.id,
       w.message_code,
       a.registration_number,
       w.recipient_phone,
       w.recipient_name,
       w.msg_type,
       w.msg_content,
       w.delivery_status,
       w.sent_at,
       w.created_at
     FROM whatsapp_logs w
     LEFT JOIN applications a ON a.id = w.application_id
     WHERE w.message_code = ?
     LIMIT 1`,
    [messageCode],
  );
  return rows[0] || null;
}

export async function markAsDelivered(messageCode, conn = pool) {
  await conn.execute(
    `UPDATE whatsapp_logs
     SET delivery_status = 'delivered',
         error_message = NULL,
         sent_at = NOW()
     WHERE message_code = ?`,
    [messageCode],
  );
  return findByMessageCode(messageCode, conn);
}
