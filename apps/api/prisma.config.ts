import 'dotenv/config';
import { defineConfig } from 'prisma/config';

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
    seed: 'tsx prisma/seed.ts',
  },
  datasource: {
    // Not `env('DATABASE_URL')`: that refuses to load this file when the
    // variable is missing, and `prisma generate` (run by every build, also on
    // a host that has no database yet) does not need a database. Commands that
    // do connect (migrate, seed) fail with their own message when it is empty.
    url: process.env.DATABASE_URL ?? '',
  },
});
