import * as applicationRepository from '../repositories/applicationRepository.js';
import * as settingsRepository from '../repositories/settingsRepository.js';
import * as whatsappLogRepository from '../repositories/whatsappLogRepository.js';

export async function getDashboardSummary() {
  const [statsRow, settings, recentApplicantRows, recentWaRows] = await Promise.all([
    applicationRepository.getDashboardStats(),
    settingsRepository.getSettings(),
    applicationRepository.getRecentApplicants(5),
    whatsappLogRepository.getRecentLogs(5),
  ]);

  const totalApplicants = Number(statsRow?.total_applicants || 0);
  const waitingVerification = Number(statsRow?.waiting_verification || 0);
  const needsRevision = Number(statsRow?.needs_revision || 0);
  const accepted = Number(statsRow?.accepted || 0);
  const quota = Number(settings?.quota || 200);
  const quotaPercent = quota > 0 ? Math.round((totalApplicants / quota) * 100) : 0;

  const recentApplicants = recentApplicantRows.map((row) => ({
    id: row.registration_number,
    registrationNumber: row.registration_number,
    name: row.applicant_name,
    email: row.email,
    phone: row.phone,
    schoolOrigin: row.school_origin,
    track: row.track,
    avgScore: Number(row.average_score),
    status: row.application_status,
    createdAt: row.created_at ? new Date(row.created_at).toISOString() : null,
  }));

  const recentWhatsAppLogs = recentWaRows.map((row) => ({
    messageCode: row.message_code,
    registrationNumber: row.registration_number || null,
    recipientPhone: row.recipient_phone,
    recipientName: row.recipient_name,
    msgType: row.msg_type,
    msgContent: row.msg_content,
    deliveryStatus: row.delivery_status,
    sentAt: row.sent_at ? new Date(row.sent_at).toISOString() : null,
  }));

  return {
    stats: {
      totalApplicants,
      waitingVerification,
      needsRevision,
      accepted,
      quota,
      quotaPercent,
    },
    recentApplicants,
    recentWhatsAppLogs,
  };
}
