import { Router } from 'express';
import {
  approveAllDocuments,
  exportReportsCsv,
  getApplicantDetail,
  getApplicantDocumentFile,
  getAuditLogs,
  getDashboard,
  getReports,
  listApplicants,
  requestRevision,
  reviewDocument,
  setSelectionResult,
} from '../controllers/adminController.js';
import {
  createAnnouncement,
  deleteAnnouncement,
  listAnnouncements,
  updateAnnouncement,
} from '../controllers/announcementController.js';
import { getSettings, updateSettings } from '../controllers/settingsController.js';
import { listWhatsAppLogs, retryWhatsAppLog } from '../controllers/whatsappController.js';
import { authenticate, authorizeRole } from '../middleware/authMiddleware.js';

const router = Router();

router.use(authenticate, authorizeRole('admin'));

router.get('/dashboard', getDashboard);
router.get('/applicants', listApplicants);
router.get('/applicants/:registrationNumber', getApplicantDetail);
router.get('/applicants/:registrationNumber/documents/:docType/file', getApplicantDocumentFile);
router.patch('/applicants/:registrationNumber/documents/:docType', reviewDocument);
router.post('/applicants/:registrationNumber/approve-documents', approveAllDocuments);
router.post('/applicants/:registrationNumber/request-revision', requestRevision);
router.post('/applicants/:registrationNumber/result', setSelectionResult);

router.get('/reports', getReports);
router.get('/reports/export', exportReportsCsv);

router.get('/settings', getSettings);
router.put('/settings', updateSettings);

router.get('/announcements', listAnnouncements);
router.post('/announcements', createAnnouncement);
router.patch('/announcements/:id', updateAnnouncement);
router.delete('/announcements/:id', deleteAnnouncement);

router.get('/whatsapp-logs', listWhatsAppLogs);
router.post('/whatsapp-logs/:messageCode/retry', retryWhatsAppLog);

router.get('/audit-logs', getAuditLogs);

export default router;
