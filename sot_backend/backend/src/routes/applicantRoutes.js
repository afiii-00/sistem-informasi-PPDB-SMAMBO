import { Router } from 'express';
import {
  getMyApplication,
  getMyDocumentFile,
  submitApplication,
  updateDraft,
  uploadDocument,
} from '../controllers/applicantController.js';
import { authenticate, authorizeRole } from '../middleware/authMiddleware.js';
import { uploadSingleDocument } from '../middleware/uploadMiddleware.js';

const router = Router();

router.use(authenticate, authorizeRole('applicant'));

router.get('/me', getMyApplication);
router.patch('/:registrationNumber', updateDraft);
router.post('/:registrationNumber/documents/:docType', uploadSingleDocument, uploadDocument);
router.get('/:registrationNumber/documents/:docType/file', getMyDocumentFile);
router.post('/:registrationNumber/submit', submitApplication);

export default router;
