import { defineConfig } from '@prisma/config';

export default defineConfig({
  datasource: {
    url: "postgresql://neondb_owner:npg_3RHBNfzwi6XK@ep-old-band-asu9soaq-pooler.c-4.eu-central-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require"
  },
});