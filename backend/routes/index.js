import { Router } from 'express';
import mongoose from 'mongoose';
import { publicBusinessConfig } from '../config/business.js';
import { ok } from '../utils/respond.js';
import authRoutes from './auth.routes.js';
import pharmacyRoutes from './pharmacy.routes.js';
import riderRoutes from './rider.routes.js';
import adminRoutes from './admin.routes.js';
import catalogRoutes from './catalog.routes.js';
import customerRoutes from './customer.routes.js';
import addressRoutes from './address.routes.js';
import orderRoutes from './order.routes.js';
import notificationRoutes from './notification.routes.js';

const router = Router();

router.get('/health', (_req, res) =>
  ok(res, { status: 'ok', db: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected' })
);
router.get('/config/public', (_req, res) => ok(res, publicBusinessConfig()));

router.use('/auth', authRoutes);
router.use('/', catalogRoutes);
router.use('/customers', customerRoutes);
router.use('/addresses', addressRoutes);
router.use('/orders', orderRoutes);
router.use('/notifications', notificationRoutes);
router.use('/pharmacy', pharmacyRoutes);
router.use('/rider', riderRoutes);
router.use('/admin', adminRoutes);

export default router;
