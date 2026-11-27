import * as catalog from '../services/catalog.service.js';
import { ok } from '../utils/respond.js';

export const categories = async (_req, res) => ok(res, await catalog.listCategories());
export const searchMedicines = async (req, res) => ok(res, await catalog.searchMedicines(req.valid.query));
export const popularMedicines = async (req, res) => ok(res, await catalog.popularMedicines(req.valid.query));
export const medicine = async (req, res) => ok(res, await catalog.getMedicine(req.valid.params.slug, req.valid.query));
export const templates = async (_req, res) => ok(res, await catalog.listTemplates());
export const template = async (req, res) => ok(res, await catalog.getTemplate(req.valid.params.slug, req.valid.query));
export const featuredPharmacies = async (req, res) => ok(res, await catalog.featuredPharmacies(req.valid.query));
