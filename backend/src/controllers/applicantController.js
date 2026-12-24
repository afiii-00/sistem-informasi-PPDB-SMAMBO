import fs from 'node:fs';
import { applicantService } from '../services/applicantService.js';
import { sendSuccess } from '../utils/response.js';

export const applicantController = {
  async getMe(req, res, next) {
    try {
      const data = await applicantService.getMyApplication(req.user.id);
      return sendSuccess(res, {
        message: 'Data pendaftaran berhasil diambil',
        data,
      });
    } catch (err) {
      return next(err);
    }
  },

  async getByRegNo(req, res, next) {
    try {
      const data = await applicantService.getByRegistrationNumber(req.params.registrationNumber, req.user);
      return sendSuccess(res, {
        message: 'Data pendaftaran berhasil diambil',
        data,
      });
    } catch (err) {
      return next(err);
    }
  },

  async update(req, res, next) {
    try {
      const data = await applicantService.updateApplication(req.params.registrationNumber, req.user.id, req.body);
      return sendSuccess(res, {
        message: 'Data formulir berhasil disimpan',
        data,
      });
    } catch (err) {
      return next(err);
    }
  },

  async uploadDocument(req, res, next) {
    try {
      const data = await applicantService.uploadDocument(
        req.params.registrationNumber,
        req.params.docType,
        req.user.id,
        req.file
      );
      return sendSuccess(res, {
        message: 'Dokumen berhasil diunggah',
        data,
      });
    } catch (err) {
      // Do not leave orphaned files on disk when the upload is rejected (e.g. not the owner).
      if (req.file?.path) fs.rm(req.file.path, { force: true }, () => {});
      return next(err);
    }
  },

  async submit(req, res, next) {
    try {
      const data = await applicantService.submitRegistration(req.params.registrationNumber, req.user.id);
      return sendSuccess(res, {
        message: 'Pendaftaran berhasil diajukan ke panitia PPDB',
        data,
      });
    } catch (err) {
      return next(err);
    }
  },
};
