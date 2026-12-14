/**
 * Server-side administrative script to provision an authorized host account.
 * Requires SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in environment or .env.
 * Never hardcodes credentials; prompts interactively or reads HOST_EMAIL / HOST_PASSWORD.
 */

import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline/promises';
import { stdin as input, stdout as output } from 'node:process';
import { createClient } from '@supabase/supabase-js';

function loadDotEnvIfPresent() {
  const envPath = path.resolve(process.cwd(), '.env');
  if (!fs.existsSync(envPath)) return;
  const content = fs.readFileSync(envPath, 'utf8');
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eqIndex = line.indexOf('=');
    if (eqIndex <= 0) continue;
    const key = line.slice(0, eqIndex).trim();
    let value = line.slice(eqIndex + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (!(key in process.env)) {
      process.env[key] = value;
    }
  }
}

async function main() {
  loadDotEnvIfPresent();

  const supabaseUrl = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').trim();
  const serviceRoleKey = (
    process.env.SUPABASE_SECRET_KEY ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    ''
  ).trim();

  if (
    !supabaseUrl ||
    !serviceRoleKey ||
    serviceRoleKey === 'your-supabase-secret-key' ||
    serviceRoleKey === 'your-supabase-service-role-key'
  ) {
    console.error(
      'Missing SUPABASE_URL or SUPABASE_SECRET_KEY / SUPABASE_SERVICE_ROLE_KEY. Configure them in .env or environment variables before running.',
    );
    process.exit(1);
  }

  const rl = readline.createInterface({ input, output });
  let email = (process.env.HOST_EMAIL || '').trim().toLowerCase();
  let password = process.env.HOST_PASSWORD || '';

  try {
    if (!email) {
      email = (await rl.question('Enter host email address: ')).trim().toLowerCase();
    }
    if (!password) {
      password = await rl.question('Enter temporary host password (min 8 chars): ');
    }
  } finally {
    rl.close();
  }

  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    console.error('Invalid email address provided.');
    process.exit(1);
  }

  if (!password || password.length < 8) {
    console.error('Password must be at least 8 characters long.');
    process.exit(1);
  }

  const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const { data: createdAuth, error: createError } = await supabaseAdmin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });

  if (createError || !createdAuth.user) {
    console.error('Failed to create Supabase Auth user:', createError?.message || 'Unknown error');
    process.exit(1);
  }

  const { error: profileError } = await supabaseAdmin.from('host_profiles').upsert(
    {
      id: createdAuth.user.id,
      email,
      role: 'host',
    },
    { onConflict: 'id' },
  );

  if (profileError) {
    console.error('Auth user created, but inserting host_profiles failed:', profileError.message);
    process.exit(1);
  }

  console.log(`Authorized host provisioned successfully: ${email} (id: ${createdAuth.user.id})`);
}

main().catch((err) => {
  console.error('Unexpected provisioning error:', err);
  process.exit(1);
});
