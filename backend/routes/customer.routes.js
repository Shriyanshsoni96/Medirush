import { Router } from 'express';
import { ROLES } from '../constants/index.js';
import * as ctrl from '../controllers/customer.controller.js';
import { authenticate } from '../middleware/authenticate.js';
import { authorize } from '../middleware/authorize.js';
import { authLimiter } from '../middleware/rateLimit.js';
import { validate } from '../middleware/validate.js';
import { frequentQuery, passwordChangeSchema, profileUpdateSchema } from '../validators/customer.validators.js';

const router = Router();
router.use(authenticate, authorize(ROLES.CUSTOMER));

router.get('/me', ctrl.getMe);
router.patch('/me', validate({ body: profileUpdateSchema }), ctrl.updateMe);
router.patch('/me/password', authLimiter, validate({ body: passwordChangeSchema }), ctrl.changePassword);
router.get('/me/frequent', validate({ query: frequentQuery }), ctrl.frequent);

export default router;
