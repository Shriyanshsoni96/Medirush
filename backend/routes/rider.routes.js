import { Router } from 'express';
import { ROLES } from '../constants/index.js';
import * as accountCtrl from '../controllers/account.controller.js';
import * as ctrl from '../controllers/rider.controller.js';
import { authenticate } from '../middleware/authenticate.js';
import { authorize } from '../middleware/authorize.js';
import { requireApproved } from '../middleware/requireApproved.js';
import { validate } from '../middleware/validate.js';
import { availabilitySchema } from '../validators/account.validators.js';
import { idParam } from '../validators/common.js';
import { completeSchema, failSchema, historyQuery, riderStepSchema } from '../validators/rider.validators.js';

const router = Router();
router.use(authenticate, authorize(ROLES.RIDER));

// Available to every rider account (pending ones use it to show their status).
router.get('/me', accountCtrl.getRiderMe);

// Everything below is operational and requires an APPROVED account.
router.use(requireApproved);
router.patch('/me/availability', validate({ body: availabilitySchema }), accountCtrl.setRiderAvailability);

router.get('/requests', ctrl.requests);
router.post('/requests/:id/accept', validate({ params: idParam }), ctrl.accept);
router.post('/requests/:id/reject', validate({ params: idParam }), ctrl.reject);

router.get('/deliveries/active', ctrl.active);
router.get('/deliveries', validate({ query: historyQuery }), ctrl.history);
router.get('/deliveries/:id', validate({ params: idParam }), ctrl.get);
router.patch('/deliveries/:id/status', validate({ params: idParam, body: riderStepSchema }), ctrl.advance);
router.post('/deliveries/:id/complete', validate({ params: idParam, body: completeSchema }), ctrl.complete);
router.post('/deliveries/:id/fail', validate({ params: idParam, body: failSchema }), ctrl.fail);

router.get('/earnings/summary', ctrl.earnings);

export default router;
