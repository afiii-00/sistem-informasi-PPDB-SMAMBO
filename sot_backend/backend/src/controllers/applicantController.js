import * as applicantService from '../services/applicantService.js';
import * as documentFileService from '../services/documentFileService.js';
import { sendSuccess } from '../utils/response.js';

export async function getMyApplication(req, res, next) {
  try {
    const data = await applicantService.getMyApplication(req.user.id);
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Data pendaftaran berhasil diambil',
      data,
    });
  } catch (err) {
    return next(err);
  }
}

export async function updateDraft(req, res, next) {
  try {
    const data = await applicantService.updateDraft(req.params.registrationNumber, req.user.id, req.body || {});
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Draf formulir pendaftaran berhasil disimpan',
      data,
    });
  } catch (err) {
    return next(err);
  }
}

export async function uploadDocument(req, res, next) {
  try {
    const { registrationNumber, docType } = req.params;
    const result = await applicantService.uploadDocument(registrationNumber, docType, req.user.id, req.file);
    return sendSuccess(res, {
      statusCode: 200,
      message: `Dokumen ${result.docLabel} berhasil diunggah`,
      data: result.document,
    });
  } catch (err) {
    return next(err);
  }
}

export async function submitApplication(req, res, next) {
  try {
    const data = await applicantService.submitApplication(req.params.registrationNumber, req.user.id);
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Pendaftaran berhasil diajukan ke panitia PPDB',
      data,
    });
  } catch (err) {
    return next(err);
  }
}

export async function getMyDocumentFile(req, res, next) {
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
