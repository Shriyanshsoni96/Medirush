import { z } from 'zod';
import { VEHICLE_TYPES } from '../constants/index.js';
import { addressInput, email, mobile, password, personName, servicePincodes } from './common.js';

const accountFields = { name: personName, email, phone: mobile, password };

export const loginSchema = z.object({
  email,
  password: z.string().min(1, 'Password is required').max(72),
});

export const customerRegisterSchema = z.object(accountFields);

export const pharmacyRegisterSchema = z.object({
  ...accountFields,
  pharmacy: z.object({
    name: z.string().trim().min(2).max(100),
    licenseNumber: z.string().trim().min(4).max(40),
    gstin: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[0-9A-Z]{15}$/, 'GSTIN must be 15 characters')
      .optional(),
    phone: mobile,
    address: addressInput,
    /** Defaults to the pharmacy's own pincode when omitted. */
    servicePincodes: servicePincodes.optional(),
  }),
});

export const riderRegisterSchema = z.object({
  ...accountFields,
  rider: z.object({
    vehicleType: z.enum(VEHICLE_TYPES),
    vehicleNumber: z.string().trim().max(15).optional(),
    drivingLicenseNumber: z.string().trim().max(20).optional(),
    servicePincodes,
  }),
});
