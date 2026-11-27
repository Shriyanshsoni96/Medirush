import { Router } from 'express';
import { ROLES } from '../constants/index.js';
import * as ctrl from '../controllers/address.controller.js';
import { authenticate } from '../middleware/authenticate.js';
import { authorize } from '../middleware/authorize.js';
import { validate } from '../middleware/validate.js';
import { addressCreateSchema, addressUpdateSchema } from '../validators/address.validators.js';
import { idParam } from '../validators/common.js';

const router = Router();
router.use(authenticate, authorize(ROLES.CUSTOMER));

router.get('/', ctrl.list);
router.post('/', validate({ body: addressCreateSchema }), ctrl.create);
router.patch('/:id', validate({ params: idParam, body: addressUpdateSchema }), ctrl.update);
router.patch('/:id/default', validate({ params: idParam }), ctrl.setDefault);
router.delete('/:id', validate({ params: idParam }), ctrl.remove);

export default router;
