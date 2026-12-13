import * as adminApplicantService from '../services/adminApplicantService.js';
import * as adminDashboardService from '../services/adminDashboardService.js';
import * as auditLogService from '../services/auditLogService.js';
import * as documentFileService from '../services/documentFileService.js';
import * as reportService from '../services/reportService.js';
import { sendSuccess } from '../utils/response.js';

export async function getDashboard(req, res, next) {
  try {
    const data = await adminDashboardService.getDashboardSummary();
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Ringkasan dashboard berhasil diambil',
      data,
    });
  } catch (err) {
    return next(err);
  }
}

export async function listApplicants(req, res, next) {
  try {
    const { items, meta } = await adminApplicantService.listApplicants(req.query || {});
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Daftar pendaftar berhasil diambil',
      data: items,
      meta,
    });
  } catch (err) {
    return next(err);
  }
}

export async function getApplicantDetail(req, res, next) {
  try {
    const data = await adminApplicantService.getApplicantDetail(req.params.registrationNumber);
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Detail pendaftar berhasil diambil',
      data,
    });
  } catch (err) {
    return next(err);
  }
}

export async function reviewDocument(req, res, next) {
  try {
    const { registrationNumber, docType } = req.params;
    const data = await adminApplicantService.reviewDocument(
      registrationNumber,
      docType,
      req.user,
      req.body || {},
    );
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Status dokumen berhasil diperbarui',
      data,
    });
  } catch (err) {
    return next(err);
  }
}

export async function approveAllDocuments(req, res, next) {
  try {
    const data = await adminApplicantService.approveAllDocuments(req.params.registrationNumber, req.user);
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Seluruh dokumen ditandai valid dan masuk tahap review akhir',
      data,
    });
  } catch (err) {
    return next(err);
  }
}

export async function requestRevision(req, res, next) {
  try {
    const data = await adminApplicantService.requestRevision(
      req.params.registrationNumber,
      req.user,
      req.body || {},
    );
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Permintaan revisi berkas berhasil dikirim',
      data,
    });
  } catch (err) {
    return next(err);
  }
}

export async function setSelectionResult(req, res, next) {
  try {
    const data = await adminApplicantService.setSelectionResult(
      req.params.registrationNumber,
      req.user,
      req.body || {},
    );
    return sendSuccess(res, {
      statusCode: 200,
      message: `Hasil seleksi berhasil ditetapkan: ${data.statusLabel}`,
      data: {
        registrationNumber: data.registrationNumber,
        status: data.status,
      },
    });
  } catch (err) {
    return next(err);
  }
}

export async function getReports(req, res, next) {
  try {
    const { type, items } = await reportService.getReportData(req.query.type);
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Data laporan berhasil diambil',
      data: items,
      meta: { type, total: items.length },
    });
  } catch (err) {
    return next(err);
  }
}

export async function exportReportsCsv(req, res, next) {
  try {
    const { filename, csvContent } = await reportService.exportReportCsv(req.query.type);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    return res.status(200).send(csvContent);
  } catch (err) {
    return next(err);
  }
}

export async function getAuditLogs(req, res, next) {
  try {
    const data = await auditLogService.listAuditLogs({ limit: req.query.limit });
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Audit log berhasil diambil',
      data,
      meta: { total: data.length },
    });
  } catch (err) {
    return next(err);
  }
}

export async function getApplicantDocumentFile(req, res, next) {
  try {
    const { registrationNumber, docType } = req.params;
    const { filePath, fileName } = await documentFileService.getDocumentFile({
      registrationNumber,
      docType,
      requester: req.user,
    });
    const disposition = req.query.download === '1' ? 'attachment' : 'inline';
    res.setHeader('Content-Disposition', `${disposition}; filename="${encodeURIComponent(fileName)}"`);
    return res.sendFile(filePath);
  } catch (err) {
    return next(err);
  }
}
