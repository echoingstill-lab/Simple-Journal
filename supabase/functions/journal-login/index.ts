import { createClient } from 'npm:@supabase/supabase-js@2';
const url = Deno.env.get('SUPABASE_URL')!;
const options = { auth: { persistSession: false, autoRefreshToken: false } };
const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, options);
const headers = { 'Access-Control-Allow-Origin': 'https://simple-journal-mocha.vercel.app', 'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info', 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Cache-Control': 'no-store' };
Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response(null, { headers });
  const deny = () => Response.json({error:'Invalid sign-in'}, {headers, status:400});
  if (req.method !== 'POST') return deny();
  try {
    const { username, password } = await req.json();
    if (typeof username !== 'string' || !/^[a-z0-9_]{3,24}$/.test(username) || typeof password !== 'string' || !password || password.length > 256) return deny();
    const {data: row, error} = await admin.from('journal_usernames').select('owner').eq('username',username).maybeSingle();
    if (error) throw error;
    const email = row ? (await admin.auth.admin.getUserById(row.owner)).data.user?.email : null;
    const client = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, options);
    const {data, error: failure} = await client.auth.signInWithPassword({email:email || 'unknown@example.invalid', password});
    if (failure?.status === 429) return Response.json({error:'Try later'}, {headers,status:429});
    if (!email || !data.session || data.user?.id !== row?.owner) return deny();
    const {access_token, refresh_token} = data.session;
    return Response.json({access_token, refresh_token}, {headers});
  } catch { return Response.json({error:'Unavailable'}, {headers,status:503}); }
});
