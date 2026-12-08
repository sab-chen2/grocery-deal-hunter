import { loadEnvConfig } from '@next/env';
import { definePrismaConfig } from '@prisma/cli-engine';
import { defineConfig as ormConfig } from '@prisma/orm-postgres/config';

// Match Next.js precedence, including .env.local, while preserving shell overrides.
loadEnvConfig(process.cwd(), process.env.NODE_ENV !== 'production');

export default definePrismaConfig({
  orm: ormConfig({
    contract: "./src/prisma/contract.prisma",
    db: {
      connection: process.env['DATABASE_URL']!,
    },
  }),
});
