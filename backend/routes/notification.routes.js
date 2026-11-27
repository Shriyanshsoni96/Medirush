import { Router } from 'express';
import { z } from 'zod';
import * as svc from '../services/notification.service.js';
import { authenticate } from '../middleware/authenticate.js';
import { validate } from '../middleware/validate.js';
import { idParam } from '../validators/common.js';
import { paginationQuery } from '../utils/pagination.js';
import { ok } from '../utils/respond.js';

/** In-app notifications for any signed-in user (all four apps poll these). */
const router = Router();
router.use(authenticate);

const listQuery = z.object({
  unreadOnly: z.enum(['true', 'false']).transform((v) => v === 'true').optional(),
  ...paginationQuery,
});

router.get('/', validate({ query: listQuery }), async (req, res) => ok(res, await svc.listNotifications(req.user.id, req.valid.query)));
router.get('/unread-count', async (req, res) => ok(res, await svc.unreadCount(req.user.id)));
router.patch('/read-all', async (req, res) => ok(res, await svc.markAllRead(req.user.id)));
router.patch('/:id/read', validate({ params: idParam }), async (req, res) => ok(res, await svc.markRead(req.user.id, req.valid.params.id)));

export default router;
