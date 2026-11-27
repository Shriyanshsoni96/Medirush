import { Router } from 'express';
import { ROLES } from '../constants/index.js';
import * as accountCtrl from '../controllers/account.controller.js';
import * as admin from '../services/admin.service.js';
import { authenticate } from '../middleware/authenticate.js';
import { authorize } from '../middleware/authorize.js';
import { validate } from '../middleware/validate.js';
import { accountStatusQuery, accountStatusUpdateSchema } from '../validators/account.validators.js';
import {
  adminCancelSchema,
  adminDeliveriesQuery,
  adminOrdersQuery,
  assignRiderSchema,
  categoryCreateSchema,
  categoryUpdateSchema,
  medicineCreateSchema,
  medicineUpdateSchema,
  templateCreateSchema,
  templateUpdateSchema,
} from '../validators/admin.validators.js';
import { idParam } from '../validators/common.js';
import { created, ok } from '../utils/respond.js';

const router = Router();
router.use(authenticate, authorize(ROLES.ADMIN));

// Account approvals
for (const kind of ['pharmacy', 'rider']) {
  const base = kind === 'pharmacy' ? '/pharmacies' : '/riders';
  router.get(base, validate({ query: accountStatusQuery }), accountCtrl.listAccounts(kind));
  router.patch(
    `${base}/:id/status`,
    validate({ params: idParam, body: accountStatusUpdateSchema }),
    accountCtrl.updateAccountStatus(kind)
  );
}

// Orders
router.get('/orders', validate({ query: adminOrdersQuery }), async (req, res) => ok(res, await admin.listOrders(req.valid.query)));
router.post('/orders/:id/cancel', validate({ params: idParam, body: adminCancelSchema }), async (req, res) =>
  ok(res, await admin.cancelOrder(req.valid.params.id, req.user.id, req.valid.body))
);
router.post('/orders/:id/unlock-code', validate({ params: idParam }), async (req, res) =>
  ok(res, await admin.unlockDeliveryCode(req.valid.params.id))
);

// Deliveries
router.get('/deliveries', validate({ query: adminDeliveriesQuery }), async (req, res) => ok(res, await admin.listDeliveries(req.valid.query)));
router.post('/deliveries/:id/assign', validate({ params: idParam, body: assignRiderSchema }), async (req, res) =>
  ok(res, await admin.assignRider(req.valid.params.id, req.valid.body.riderId, req.user.id))
);
router.post('/deliveries/:id/unassign', validate({ params: idParam }), async (req, res) =>
  ok(res, await admin.unassignRider(req.valid.params.id, req.user.id))
);

// Master catalog
router.post('/medicines', validate({ body: medicineCreateSchema }), async (req, res) => created(res, await admin.createMedicine(req.valid.body)));
router.patch('/medicines/:id', validate({ params: idParam, body: medicineUpdateSchema }), async (req, res) =>
  ok(res, await admin.updateMedicine(req.valid.params.id, req.valid.body))
);
router.post('/categories', validate({ body: categoryCreateSchema }), async (req, res) => created(res, await admin.createCategory(req.valid.body)));
router.patch('/categories/:id', validate({ params: idParam, body: categoryUpdateSchema }), async (req, res) =>
  ok(res, await admin.updateCategory(req.valid.params.id, req.valid.body))
);
router.post('/templates', validate({ body: templateCreateSchema }), async (req, res) => created(res, await admin.createTemplate(req.valid.body)));
router.patch('/templates/:id', validate({ params: idParam, body: templateUpdateSchema }), async (req, res) =>
  ok(res, await admin.updateTemplate(req.valid.params.id, req.valid.body))
);

export default router;
