import { pool } from '../config/database.js';

export async function createAuditLog(
  {
    actorUserId = null,
    actorLabel,
    actionDescription,
    entityType = 'application',
    entityCode = null,
    detailsJson = null,
  },
  conn = pool,
) {
  const serializedDetails = detailsJson ? JSON.stringify(detailsJson) : null;
  const [result] = await conn.execute(
    `INSERT INTO audit_logs (
       actor_user_id,
       actor_label,
       action_description,
       entity_type,
       entity_code,
       details_json
     ) VALUES (?, ?, ?, ?, ?, ?)`,
    [actorUserId, actorLabel, actionDescription, entityType, entityCode, serializedDetails],
  );
  return result.insertId;
}

export async function findRecentAuditLogs(limit = 100, conn = pool) {
  const safeLimit = Math.max(1, Math.min(500, Number.parseInt(limit, 10) || 100));
  const [rows] = await conn.execute(
    `SELECT
       id,
       actor_user_id,
       actor_label,
       action_description,
       entity_type,
       entity_code,
       created_at
     FROM audit_logs
     ORDER BY created_at DESC, id DESC
     LIMIT ?`,
    [safeLimit],
  );
  return rows;
}
