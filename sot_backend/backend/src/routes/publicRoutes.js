import { Router } from 'express';
import { getPublicAnnouncements, getPublicInfo } from '../controllers/publicController.js';

const router = Router();

router.get('/info', getPublicInfo);
router.get('/announcements', getPublicAnnouncements);

export default router;
