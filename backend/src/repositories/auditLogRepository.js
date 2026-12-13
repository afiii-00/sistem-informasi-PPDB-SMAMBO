import { pool } from '../config/database.js';

export const auditLogRepository = {
  async findAll({ limit = 100 } = {}, conn = pool) {
    const [rows] = await conn.execute(
      `SELECT id, actor_user_id, actor_label, action_description, entity_type, entity_code, details_json, created_at
       FROM audit_logs
       ORDER BY created_at DESC, id DESC
       LIMIT ?`,
      [String(Number(limit))]
    );
    return rows;
  },

  async create(
    { actorUserId = null, actorLabel, actionDescription, entityType = 'application', entityCode = null, details = null },
    conn = pool
  ) {
    const [result] = await conn.execute(
      `INSERT INTO audit_logs (
        actor_user_id, actor_label, action_description, entity_type, entity_code, details_json
      ) VALUES (?, ?, ?, ?, ?, ?)`,
      [actorUserId, actorLabel, actionDescription, entityType, entityCode, details ? JSON.stringify(details) : null]
    );
    return result.insertId;
  },
};
