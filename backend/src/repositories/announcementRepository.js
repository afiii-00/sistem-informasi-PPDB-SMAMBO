import { pool } from '../config/database.js';

export const announcementRepository = {
  async findPublished(conn = pool) {
    const [rows] = await conn.execute(
      `SELECT id, title, body, is_pinned, is_published, published_at, created_at
       FROM announcements
       WHERE is_published = 1
       ORDER BY is_pinned DESC, published_at DESC, created_at DESC`
    );
    return rows;
  },

  async findAll(conn = pool) {
    const [rows] = await conn.execute(
      `SELECT id, title, body, is_pinned, is_published, published_at, created_by, created_at, updated_at
       FROM announcements
       ORDER BY is_pinned DESC, created_at DESC`
    );
    return rows;
  },

  async create({ title, body, isPinned = false, isPublished = true, createdBy = null }, conn = pool) {
    const [result] = await conn.execute(
      `INSERT INTO announcements (title, body, is_pinned, is_published, published_at, created_by)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [title, body, isPinned ? 1 : 0, isPublished ? 1 : 0, isPublished ? new Date() : null, createdBy]
    );
    const [rows] = await conn.execute('SELECT * FROM announcements WHERE id = ?', [result.insertId]);
    return rows[0];
  },

  async update(id, { title, body, isPinned, isPublished }, conn = pool) {
    const fields = [];
    const params = [];
    if (title !== undefined) {
      fields.push('title = ?');
      params.push(title);
    }
    if (body !== undefined) {
      fields.push('body = ?');
      params.push(body);
    }
    if (isPinned !== undefined) {
      fields.push('is_pinned = ?');
      params.push(isPinned ? 1 : 0);
    }
    if (isPublished !== undefined) {
      fields.push('is_published = ?');
      params.push(isPublished ? 1 : 0);
      fields.push('published_at = ?');
      params.push(isPublished ? new Date() : null);
    }
    if (fields.length === 0) return null;
    params.push(id);
    await conn.execute(`UPDATE announcements SET ${fields.join(', ')} WHERE id = ?`, params);
    const [rows] = await conn.execute('SELECT * FROM announcements WHERE id = ?', [id]);
    return rows[0] || null;
  },

  async remove(id, conn = pool) {
    const [result] = await conn.execute('DELETE FROM announcements WHERE id = ?', [id]);
    return result.affectedRows > 0;
  },
};
