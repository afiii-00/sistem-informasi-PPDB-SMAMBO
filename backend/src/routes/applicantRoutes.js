import { Router } from 'express';
import { applicantController } from '../controllers/applicantController.js';
import { authenticate, authorizeRole } from '../middleware/authMiddleware.js';
import { uploadDocumentFile } from '../middleware/uploadMiddleware.js';

const router = Router();

router.use(authenticate, authorizeRole('applicant', 'admin'));

router.get('/me', applicantController.getMe);
router.get('/:registrationNumber', applicantController.getByRegNo);
router.patch('/:registrationNumber', applicantController.update);
router.post('/:registrationNumber/documents/:docType', uploadDocumentFile, applicantController.uploadDocument);
router.post('/:registrationNumber/submit', applicantController.submit);

export default router;
