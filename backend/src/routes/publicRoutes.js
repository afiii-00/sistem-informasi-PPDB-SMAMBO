import { Router } from 'express';
import { publicController } from '../controllers/publicController.js';

const router = Router();
router.get('/info', publicController.getInfo);
router.get('/announcements', publicController.getAnnouncements);

export default router;
