import { pool } from '../config/database.js';

export async function findPublishedAnnouncements(conn = pool) {
  const [rows] = await conn.execute(
    `SELECT id, title, body, is_pinned, published_at
     FROM announcements
     WHERE is_published = 1
     ORDER BY is_pinned DESC, published_at DESC`,
  );
  return rows;
}

export async function findAllAnnouncements(conn = pool) {
  const [rows] = await conn.execute(
    `SELECT id, title, body, is_pinned, is_published, published_at, created_by, created_at, updated_at
     FROM announcements
     ORDER BY is_pinned DESC, created_at DESC`,
  );
  return rows;
}

export async function findAnnouncementById(id, conn = pool) {
  const [rows] = await conn.execute(
    `SELECT id, title, body, is_pinned, is_published, published_at, created_by, created_at, updated_at
     FROM announcements
     WHERE id = ?
     LIMIT 1`,
    [id],
  );
  return rows[0] || null;
}

export async function createAnnouncement({ title, body, isPinned = false, isPublished = true, createdBy = null }, conn = pool) {
  const [result] = await conn.execute(
    `INSERT INTO announcements (title, body, is_pinned, is_published, published_at, created_by)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [title, body, isPinned ? 1 : 0, isPublished ? 1 : 0, isPublished ? new Date() : null, createdBy],
  );
  return findAnnouncementById(result.insertId, conn);
}

const ALLOWED_ANNOUNCEMENT_COLUMNS = new Set(['title', 'body', 'is_pinned', 'is_published', 'published_at']);

export async function updateAnnouncementById(id, columnValues, conn = pool) {
  const entries = Object.entries(columnValues).filter(([col]) => ALLOWED_ANNOUNCEMENT_COLUMNS.has(col));
  if (entries.length === 0) {
    return findAnnouncementById(id, conn);
  }
  const setClause = entries.map(([col]) => `${col} = ?`).join(', ');
  const params = entries.map(([, val]) => val);
  params.push(id);

  await conn.execute(`UPDATE announcements SET ${setClause} WHERE id = ?`, params);
  return findAnnouncementById(id, conn);
}

export async function deleteAnnouncementById(id, conn = pool) {
  const [result] = await conn.execute('DELETE FROM announcements WHERE id = ?', [id]);
  return result.affectedRows > 0;
}
