import { drizzle } from 'drizzle-orm/neon-serverless';
import { drizzle as drizzlePg } from 'drizzle-orm/node-postgres';
import { Pool as NeonPool, neonConfig } from '@neondatabase/serverless';
import { Pool as PgPool } from 'pg';
import ws from "ws";
import * as schema from "@shared/schema";

if (!process.env.DATABASE_URL) {
  throw new Error(
    "DATABASE_URL must be set. Did you forget to provision a database?",
  );
}

// Check if running on Replit (Neon) or local (standard PostgreSQL)
const isReplit = process.env.REPL_ID || process.env.REPLIT_DEPLOYMENT;
const isNeonUrl = process.env.DATABASE_URL?.includes('neon.tech');

let db: ReturnType<typeof drizzle> | ReturnType<typeof drizzlePg>;
let pool: NeonPool | PgPool;

if (isReplit || isNeonUrl) {
  // Use Neon serverless driver for Replit/Neon cloud
  neonConfig.webSocketConstructor = ws;
  pool = new NeonPool({ connectionString: process.env.DATABASE_URL });
  db = drizzle({ client: pool as NeonPool, schema });
  console.log('[DB] Connected using Neon serverless driver');
} else {
  // Use standard pg driver for local PostgreSQL
  pool = new PgPool({ connectionString: process.env.DATABASE_URL });
  db = drizzlePg({ client: pool as PgPool, schema });
  console.log('[DB] Connected using standard PostgreSQL driver');
}

export { db, pool };