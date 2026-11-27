import { Router } from 'express';
import * as ctrl from '../controllers/catalog.controller.js';
import { validate } from '../middleware/validate.js';
import { listLimitQuery, medicineSearchQuery, pincodeQuery, slugParam } from '../validators/catalog.validators.js';

/** Public catalog endpoints (no login needed). */
const router = Router();

router.get('/categories', ctrl.categories);

router.get('/medicines', validate({ query: medicineSearchQuery }), ctrl.searchMedicines);
router.get('/medicines/popular', validate({ query: listLimitQuery }), ctrl.popularMedicines);
router.get('/medicines/:slug', validate({ params: slugParam, query: pincodeQuery }), ctrl.medicine);

router.get('/templates', ctrl.templates);
router.get('/templates/:slug', validate({ params: slugParam, query: pincodeQuery }), ctrl.template);

router.get('/pharmacies/featured', validate({ query: listLimitQuery }), ctrl.featuredPharmacies);

export default router;
