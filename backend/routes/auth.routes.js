import { Router } from 'express';
import * as ctrl from '../controllers/auth.controller.js';
import { authenticate } from '../middleware/authenticate.js';
import { authLimiter } from '../middleware/rateLimit.js';
import { validate } from '../middleware/validate.js';
import {
  customerRegisterSchema,
  loginSchema,
  pharmacyRegisterSchema,
  riderRegisterSchema,
} from '../validators/auth.validators.js';

const router = Router();
const login = validate({ body: loginSchema });

router.post('/customer/register', authLimiter, validate({ body: customerRegisterSchema }), ctrl.registerCustomer);
router.post('/customer/login', authLimiter, login, ctrl.loginCustomer);

router.post('/pharmacy/register', authLimiter, validate({ body: pharmacyRegisterSchema }), ctrl.registerPharmacy);
router.post('/pharmacy/login', authLimiter, login, ctrl.loginPharmacy);

router.post('/rider/register', authLimiter, validate({ body: riderRegisterSchema }), ctrl.registerRider);
router.post('/rider/login', authLimiter, login, ctrl.loginRider);

// Admin accounts are created by the seed script only (no public registration).
router.post('/admin/login', authLimiter, login, ctrl.loginAdmin);

router.get('/me', authenticate, ctrl.me);

export default router;
