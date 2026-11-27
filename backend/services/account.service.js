import { ACCOUNT_STATUS, NOTIFICATION_TYPES } from '../constants/index.js';
import { Pharmacy, Rider } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { notify } from './notification.service.js';
import { releaseOffersFor } from './dispatch.service.js';
import { serializeForAdmin, serializePharmacy, serializeRider } from '../serializers/account.serializer.js';

/* ----------------------------- Self-service ----------------------------- */

export async function getPharmacyProfile(profileId) {
  const pharmacy = await Pharmacy.findById(profileId);
  if (!pharmacy) throw ApiError.notFound('Pharmacy not found');
  return serializePharmacy(pharmacy);
}

export async function getRiderProfile(profileId) {
  const rider = await Rider.findById(profileId);
  if (!rider) throw ApiError.notFound('Rider not found');
  return serializeRider(rider);
}

/** Updates editable pharmacy details (any account status, so pending pharmacies can fix typos). */
export async function updatePharmacyProfile(profileId, { phone, gstin, servicePincodes }) {
  const pharmacy = await Pharmacy.findById(profileId);
  if (!pharmacy) throw ApiError.notFound('Pharmacy not found');
  if (phone !== undefined) pharmacy.phone = phone;
  if (gstin !== undefined) pharmacy.gstin = gstin;
  if (servicePincodes !== undefined) pharmacy.servicePincodes = servicePincodes;
  await pharmacy.save();
  return serializePharmacy(pharmacy);
}

/** `pharmacy` is the approved profile loaded by requireApproved. */
export async function setPharmacyAvailability(pharmacy, isOnline) {
  pharmacy.isOnline = isOnline;
  await pharmacy.save();
  // Going offline hands any open offer straight to the next pharmacy instead of waiting 7 minutes.
  if (!isOnline) await releaseOffersFor(pharmacy._id);
  return serializePharmacy(pharmacy);
}

/** Riders cannot go offline while holding an active delivery. */
export async function setRiderAvailability(rider, isOnline) {
  if (!isOnline && rider.currentDelivery) {
    throw ApiError.conflict('Complete your active delivery before going offline', 'ACTIVE_DELIVERY');
  }
  rider.isOnline = isOnline;
  await rider.save();
  return serializeRider(rider);
}

/* -------------------------------- Admin -------------------------------- */

const KINDS = {
  pharmacy: { Model: Pharmacy, userField: 'owner', serialize: serializePharmacy, label: 'pharmacy' },
  rider: { Model: Rider, userField: 'user', serialize: serializeRider, label: 'rider' },
};

export async function listAccounts(kind, { status }) {
  const { Model, userField, serialize } = KINDS[kind];
  const filter = status ? { accountStatus: status } : {};
  const docs = await Model.find(filter).sort({ createdAt: -1 }).populate(userField, 'name email phone role createdAt');
  return docs.map((d) => serializeForAdmin(d, serialize, userField));
}

/**
 * Approve / reject / suspend. Any non-approved status forces the account offline.
 * Suspending a rider mid-delivery is blocked; the admin must reassign first.
 */
export async function updateAccountStatus(kind, id, { accountStatus, reason }, adminUserId) {
  const { Model, userField, serialize, label } = KINDS[kind];
  const profile = await Model.findById(id);
  if (!profile) throw ApiError.notFound(`${label} not found`);

  if (kind === 'rider' && accountStatus !== ACCOUNT_STATUS.APPROVED && profile.currentDelivery) {
    throw ApiError.conflict('Rider has an active delivery; reassign it first', 'ACTIVE_DELIVERY');
  }

  profile.accountStatus = accountStatus;
  profile.statusReason = accountStatus === ACCOUNT_STATUS.APPROVED ? undefined : reason;
  profile.statusUpdatedAt = new Date();
  profile.statusUpdatedBy = adminUserId;
  if (accountStatus !== ACCOUNT_STATUS.APPROVED) profile.isOnline = false;
  await profile.save();
  if (kind === 'pharmacy' && accountStatus !== ACCOUNT_STATUS.APPROVED) await releaseOffersFor(profile._id);

  const verb = { APPROVED: 'approved', REJECTED: 'rejected', SUSPENDED: 'suspended' }[accountStatus];
  await notify({
    user: profile[userField],
    type: NOTIFICATION_TYPES.ACCOUNT,
    title: `Account ${verb}`,
    message:
      accountStatus === ACCOUNT_STATUS.APPROVED
        ? `Your ${label} account has been approved. You can now go online.`
        : `Your ${label} account was ${verb}. Reason: ${reason}`,
  });

  await profile.populate(userField, 'name email phone role createdAt');
  return serializeForAdmin(profile, serialize, userField);
}
