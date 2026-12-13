import { withTransaction } from '../config/database.js';
import * as auditLogRepository from '../repositories/auditLogRepository.js';
import * as whatsappLogRepository from '../repositories/whatsappLogRepository.js';
import { AppError } from '../utils/AppError.js';

const VALID_WA_STATUSES = new Set(['queued', 'sent', 'delivered', 'failed']);

function formatWhatsAppLog(row) {
  return {
    id: row.message_code,
    applicantId: row.registration_number || null,
    recipient: row.recipient_phone,
    name: row.recipient_name,
    type: row.msg_type,
    content: row.msg_content,
    status: row.delivery_status,
    createdAt: row.created_at ? new Date(row.created_at).toISOString() : null,
  };
}

export async function listWhatsAppLogs({ status = '' } = {}) {
  const cleanStatus = String(status || '').trim();
  if (cleanStatus && !VALID_WA_STATUSES.has(cleanStatus)) {
    throw new AppError('Filter status WhatsApp tidak valid', 400, 'VALIDATION_ERROR');
  }

  const rows = await whatsappLogRepository.findLogs({ status: cleanStatus });
  return rows.map(formatWhatsAppLog);
}

export async function retryWhatsAppLog(messageCode, adminUser) {
  const existing = await whatsappLogRepository.findByMessageCode(messageCode);
  if (!existing) {
    throw new AppError('Log WhatsApp tidak ditemukan', 404, 'NOT_FOUND');
  }

  const updated = await withTransaction(async (conn) => {
    const row = await whatsappLogRepository.markAsDelivered(messageCode, conn);

    await auditLogRepository.createAuditLog(
      {
        actorUserId: adminUser.id,
        actorLabel: `${adminUser.name} (adm_${String(adminUser.id).padStart(2, '0')})`,
        actionDescription: `Mengirim ulang pesan WhatsApp ${messageCode} ke ${row.recipient_phone}`,
        entityType: 'whatsapp_log',
        entityCode: messageCode,
      },
      conn,
    );

    return row;
  });

  return formatWhatsAppLog(updated);
}
