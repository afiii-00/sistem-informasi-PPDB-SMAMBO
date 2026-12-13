import * as auditLogRepository from '../repositories/auditLogRepository.js';

export async function listAuditLogs({ limit = 100 } = {}) {
  const rows = await auditLogRepository.findRecentAuditLogs(limit);
  return rows.map((row) => ({
    id: Number(row.id),
    actor: row.actor_label,
    action: row.action_description,
    entityType: row.entity_type,
    entityCode: row.entity_code,
    createdAt: row.created_at ? new Date(row.created_at).toISOString() : null,
  }));
}
