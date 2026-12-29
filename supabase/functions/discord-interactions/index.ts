// Deploy: supabase functions deploy discord-interactions --no-verify-jwt
import { createClient } from 'npm:@supabase/supabase-js@2';
import { createHandler } from './handler.js';

const keys = Deno.env.get('SUPABASE_SECRET_KEYS');
const secretKey = keys ? JSON.parse(keys).default : Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');

const db = createClient(Deno.env.get('SUPABASE_URL')!, secretKey!, {
  auth: { persistSession: false, autoRefreshToken: false },
});

Deno.serve(createHandler(db, Deno.env.get('DISCORD_PUBLIC_KEY')));
