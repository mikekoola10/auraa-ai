
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    // Enable Jest-compatible APIs
    globals: true,
    // Define the test environment
    environment: 'node',
  },
});
