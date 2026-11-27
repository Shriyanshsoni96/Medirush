import { env } from './env.js';

/** Only the three MediRush frontends (from CORS_ORIGINS) may call the API from a browser. */
export const corsOptions = {
  origin(origin, callback) {
    // Non-browser clients (curl, Postman, server-to-server) send no Origin header.
    if (!origin) return callback(null, true);
    if (env.corsOrigins.includes(origin)) return callback(null, true);
    return callback(null, false);
  },
  methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  maxAge: 600,
};
