import { Router } from 'express';
import { ROLES } from '../constants/index.js';
import * as accountCtrl from '../controllers/account.controller.js';
import * as orderCtrl from '../controllers/pharmacyOrder.controller.js';
import { authenticate } from '../middleware/authenticate.js';
import { authorize } from '../middleware/authorize.js';
import { requireApproved } from '../middleware/requireApproved.js';
import { validate } from '../middleware/validate.js';
import { availabilitySchema, pharmacyProfileUpdateSchema } from '../validators/account.validators.js';
import { idParam } from '../validators/common.js';
import { pharmacyOrdersQuery, pharmacyStatusSchema } from '../validators/order.validators.js';
import {
  inventoryCreateSchema,
  inventoryListQuery,
  inventoryUpdateSchema,
  pharmacyCatalogQuery,
  statsQuery,
} from '../validators/inventory.validators.js';

const router = Router();
router.use(authenticate, authorize(ROLES.PHARMACY));

// Available to every pharmacy account (pending ones use it to show their status).
router.get('/me', accountCtrl.getPharmacyMe);
router.patch('/me', validate({ body: pharmacyProfileUpdateSchema }), accountCtrl.updatePharmacyMe);

// Everything below is operational and requires an APPROVED account.
router.use(requireApproved);
router.patch('/me/availability', validate({ body: availabilitySchema }), accountCtrl.setPharmacyAvailability);

router.get('/offers', orderCtrl.offers);
router.post('/offers/:id/accept', validate({ params: idParam }), orderCtrl.accept);
router.post('/offers/:id/reject', validate({ params: idParam }), orderCtrl.reject);

router.get('/orders', validate({ query: pharmacyOrdersQuery }), orderCtrl.list);
router.get('/orders/:id', validate({ params: idParam }), orderCtrl.get);
router.patch('/orders/:id/status', validate({ params: idParam, body: pharmacyStatusSchema }), orderCtrl.advance);
router.post('/orders/:id/confirm-return', validate({ params: idParam }), orderCtrl.confirmReturn);

router.get('/catalog', validate({ query: pharmacyCatalogQuery }), orderCtrl.catalog);
router.get('/inventory', validate({ query: inventoryListQuery }), orderCtrl.listInventory);
router.post('/inventory', validate({ body: inventoryCreateSchema }), orderCtrl.addInventory);
router.patch('/inventory/:id', validate({ params: idParam, body: inventoryUpdateSchema }), orderCtrl.updateInventory);

router.get('/stats/summary', validate({ query: statsQuery }), orderCtrl.stats);

export default router;
