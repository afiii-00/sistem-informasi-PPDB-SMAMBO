import { Router } from 'express';
import { adminController } from '../controllers/adminController.js';
import { authenticate, authorizeRole } from '../middleware/authMiddleware.js';

const router = Router();

router.use(authenticate, authorizeRole('admin'));

router.get('/dashboard', adminController.getDashboard);

router.get('/applicants', adminController.listApplicants);
router.get('/applicants/:registrationNumber', adminController.getApplicantDetail);
router.get('/applicants/:registrationNumber/documents/:docType/file', adminController.downloadDocumentFile);
router.patch('/applicants/:registrationNumber/documents/:docType', adminController.verifyDocument);
router.post('/applicants/:registrationNumber/approve-documents', adminController.approveAllDocuments);
router.post('/applicants/:registrationNumber/request-revision', adminController.requestRevision);
router.post('/applicants/:registrationNumber/result', adminController.setResult);

router.get('/reports', adminController.getReports);
router.get('/reports/export', adminController.exportReports);

router.get('/settings', adminController.getSettings);
router.put('/settings', adminController.updateSettings);

router.get('/whatsapp-logs', adminController.getWhatsAppLogs);
router.post('/whatsapp-logs/send', adminController.sendWhatsAppMessage);
router.post('/whatsapp-logs/:messageCode/retry', adminController.retryWhatsAppLog);

router.get('/audit-logs', adminController.getAuditLogs);

router.get('/announcements', adminController.listAnnouncements);
router.post('/announcements', adminController.createAnnouncement);
router.patch('/announcements/:id', adminController.updateAnnouncement);
router.delete('/announcements/:id', adminController.deleteAnnouncement);

export default router;
