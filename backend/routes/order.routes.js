import { Router } from 'express';
import { ROLES } from '../constants/index.js';
import * as ctrl from '../controllers/order.controller.js';
import { authenticate } from '../middleware/authenticate.js';
import { authorize } from '../middleware/authorize.js';
import { validate } from '../middleware/validate.js';
import { idParam } from '../validators/common.js';
import {
  demoPaymentSchema,
  myOrdersQuery,
  placeOrderSchema,
  quoteSchema,
  reviewSchema,
} from '../validators/order.validators.js';

const router = Router();
router.use(authenticate, authorize(ROLES.CUSTOMER));

router.post('/quote', validate({ body: quoteSchema }), ctrl.quote);
router.post('/', validate({ body: placeOrderSchema }), ctrl.place);
router.get('/my', validate({ query: myOrdersQuery }), ctrl.listMine);
router.get('/:id', validate({ params: idParam }), ctrl.getMine);
router.post('/:id/payment/demo', validate({ params: idParam, body: demoPaymentSchema }), ctrl.demoPay);
router.post('/:id/payment/switch-to-cod', validate({ params: idParam }), ctrl.switchToCod);
router.patch('/:id/cancel', validate({ params: idParam }), ctrl.cancel);
router.post('/:id/review', validate({ params: idParam, body: reviewSchema }), ctrl.review);
router.post('/:id/reorder', validate({ params: idParam }), ctrl.reorder);

export default router;
