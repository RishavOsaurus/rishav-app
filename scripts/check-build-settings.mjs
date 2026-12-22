// Stops a build whose Supabase settings are missing or hold a SECRET key.
// Uses the app's own rules, and never prints a value.
// Run with Node 22.18+ (it reads the TypeScript file directly).
import { readEnv } from '../src/lib/env.ts';

try {
  readEnv();
  console.log('Supabase settings: OK');
} catch (error) {
  console.error(error.message);
  process.exit(1);
}
