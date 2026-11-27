/**
 * Creates the first MediRush admin account (there is no public admin sign-up).
 * Reads details from environment variables so the password never appears in shell history
 * arguments or in the repository:
 *
 *   ADMIN_NAME="Ops Admin" ADMIN_EMAIL=ops@yourdomain.in ADMIN_PHONE=9xxxxxxxxx ADMIN_PASSWORD=... npm run create:admin
 *
 * (On Render: run it once from the service Shell with those variables set.)
 */
import { z } from 'zod';
import { env } from '../config/env.js';
import { connectDB, disconnectDB } from '../config/db.js';
import { ROLES } from '../constants/index.js';
import { User } from '../models/index.js';
import { email, mobile, password, personName } from '../validators/common.js';

const schema = z.object({ ADMIN_NAME: personName, ADMIN_EMAIL: email, ADMIN_PHONE: mobile, ADMIN_PASSWORD: password });

export async function createAdmin(input) {
  const { ADMIN_NAME, ADMIN_EMAIL, ADMIN_PHONE, ADMIN_PASSWORD } = schema.parse(input);
  if (await User.exists({ $or: [{ email: ADMIN_EMAIL }, { phone: ADMIN_PHONE }] })) {
    throw new Error('A user with this email or phone already exists');
  }
  const passwordHash = await User.hashPassword(ADMIN_PASSWORD, env.BCRYPT_ROUNDS);
  const user = await User.create({ name: ADMIN_NAME, email: ADMIN_EMAIL, phone: ADMIN_PHONE, passwordHash, role: ROLES.ADMIN });
  return { id: String(user._id), email: user.email };
}

if (process.argv[1]?.endsWith('create-admin.js')) {
  try {
    await connectDB(env.MONGODB_URI);
    const admin = await createAdmin(process.env);
    console.log(`Admin created: ${admin.email}`);
  } catch (err) {
    const msg = err instanceof z.ZodError ? err.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ') : err.message;
    console.error(`Could not create admin — ${msg}`);
    process.exitCode = 1;
  } finally {
    await disconnectDB();
  }
}
