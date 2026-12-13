import { withTransaction } from '../config/database.js';
import * as announcementRepository from '../repositories/announcementRepository.js';
import * as auditLogRepository from '../repositories/auditLogRepository.js';
import { AppError } from '../utils/AppError.js';

function formatAnnouncement(row) {
  return {
    id: Number(row.id),
    title: row.title,
    body: row.body,
    isPinned: Boolean(row.is_pinned),
    isPublished: Boolean(row.is_published),
    publishedAt: row.published_at ? new Date(row.published_at).toISOString() : null,
    createdAt: row.created_at ? new Date(row.created_at).toISOString() : null,
  };
}

export async function listAnnouncements() {
  const rows = await announcementRepository.findAllAnnouncements();
  return rows.map(formatAnnouncement);
}

export async function createAnnouncement(adminUser, payload = {}) {
  const title = typeof payload.title === 'string' ? payload.title.trim() : '';
  const body = typeof payload.body === 'string' ? payload.body.trim() : '';
  const isPinned = Boolean(payload.isPinned);
  const isPublished = payload.isPublished === undefined ? true : Boolean(payload.isPublished);

  const errors = [];
  if (!title || title.length < 3) errors.push({ field: 'title', message: 'Judul pengumuman minimal 3 karakter' });
  if (!body || body.length < 5) errors.push({ field: 'body', message: 'Isi pengumuman minimal 5 karakter' });
  if (errors.length > 0) {
    throw new AppError('Data pengumuman tidak valid', 400, 'VALIDATION_ERROR', errors);
  }

  const created = await withTransaction(async (conn) => {
    const row = await announcementRepository.createAnnouncement(
      { title, body, isPinned, isPublished, createdBy: adminUser.id },
      conn,
    );

    await auditLogRepository.createAuditLog(
      {
        actorUserId: adminUser.id,
        actorLabel: `${adminUser.name} (adm_${String(adminUser.id).padStart(2, '0')})`,
        actionDescription: `Membuat pengumuman baru: ${title}`,
        entityType: 'announcement',
        entityCode: String(row.id),
      },
      conn,
    );

    return row;
  });

  return formatAnnouncement(created);
}

export async function updateAnnouncement(id, adminUser, payload = {}) {
  const numericId = Number.parseInt(id, 10);
  if (Number.isNaN(numericId) || numericId <= 0) {
    throw new AppError('ID pengumuman tidak valid', 400, 'VALIDATION_ERROR');
  }

  const existing = await announcementRepository.findAnnouncementById(numericId);
  if (!existing) {
    throw new AppError('Pengumuman tidak ditemukan', 404, 'NOT_FOUND');
  }

  const columnValues = {};
  if (payload.title !== undefined) {
    const cleanTitle = String(payload.title || '').trim();
    if (cleanTitle.length < 3) {
      throw new AppError('Judul pengumuman minimal 3 karakter', 400, 'VALIDATION_ERROR');
    }
    columnValues.title = cleanTitle;
  }
  if (payload.body !== undefined) {
    const cleanBody = String(payload.body || '').trim();
    if (cleanBody.length < 5) {
      throw new AppError('Isi pengumuman minimal 5 karakter', 400, 'VALIDATION_ERROR');
    }
    columnValues.body = cleanBody;
  }
  if (payload.isPinned !== undefined) {
    columnValues.is_pinned = payload.isPinned ? 1 : 0;
  }
  if (payload.isPublished !== undefined) {
    const pub = Boolean(payload.isPublished);
    columnValues.is_published = pub ? 1 : 0;
    if (pub && !existing.published_at) {
      columnValues.published_at = new Date();
    }
  }

  const updated = await withTransaction(async (conn) => {
    const row = await announcementRepository.updateAnnouncementById(numericId, columnValues, conn);

    await auditLogRepository.createAuditLog(
      {
        actorUserId: adminUser.id,
        actorLabel: `${adminUser.name} (adm_${String(adminUser.id).padStart(2, '0')})`,
        actionDescription: `Memperbarui pengumuman #${numericId}: ${row.title}`,
        entityType: 'announcement',
        entityCode: String(numericId),
      },
      conn,
    );

    return row;
  });

  return formatAnnouncement(updated);
}

export async function deleteAnnouncement(id, adminUser) {
  const numericId = Number.parseInt(id, 10);
  if (Number.isNaN(numericId) || numericId <= 0) {
    throw new AppError('ID pengumuman tidak valid', 400, 'VALIDATION_ERROR');
  }

  const existing = await announcementRepository.findAnnouncementById(numericId);
  if (!existing) {
    throw new AppError('Pengumuman tidak ditemukan', 404, 'NOT_FOUND');
  }

  await withTransaction(async (conn) => {
    await announcementRepository.deleteAnnouncementById(numericId, conn);
    await auditLogRepository.createAuditLog(
      {
        actorUserId: adminUser.id,
        actorLabel: `${adminUser.name} (adm_${String(adminUser.id).padStart(2, '0')})`,
        actionDescription: `Menghapus pengumuman #${numericId}: ${existing.title}`,
        entityType: 'announcement',
        entityCode: String(numericId),
      },
      conn,
    );
  });

  return { id: numericId };
}
