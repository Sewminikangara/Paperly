import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    projects: [
      {
        extends: true,
        test: { name: 'unit', include: ['test/unit/**/*.test.ts'], setupFiles: ['test/setup.ts'] },
      },
      {
        extends: true,
        test: {
          name: 'integration',
          include: ['test/integration/**/*.test.ts'],
          setupFiles: ['test/setup.ts'],
          // Each file creates its own database, so files run in parallel without interfering.
          maxWorkers: 3,
          hookTimeout: 60_000,
          testTimeout: 20_000,
        },
      },
    ],
  },
});
