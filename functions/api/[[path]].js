import bcrypt from 'bcryptjs';
import { createClient } from '@supabase/supabase-js';

const json = (body, status = 200) => Response.json(body, { status });
const fail = (status, message) => json({ message }, status);

function db(env) {
  if (!env.SUPABASE_URL || !env.SUPABASE_KEY) throw new Error('Supabase secrets are not configured');
  return createClient(env.SUPABASE_URL, env.SUPABASE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

async function auth(request, supabase) {
  const token = request.headers.get('Authorization');
  if (!token) return null;
  try {
    const bytes = Uint8Array.from(atob(token), (character) => character.charCodeAt(0));
    const username = new TextDecoder().decode(bytes);
    const { data } = await supabase.from('users').select('id, username').eq('username', username).single();
    return data || null;
  } catch { return null; }
}

export async function onRequest({ request, env, params }) {
  let supabase;
  try { supabase = db(env); } catch (error) { return fail(500, error.message); }
  const path = `/api/${Array.isArray(params.path) ? params.path.join('/') : params.path || ''}`;
  const method = request.method;

  try {
    if (path === '/api/version' && method === 'GET') return json({ version: '1.0.0' });

    if (path === '/api/register' && method === 'POST') {
      const { username, password } = await request.json();
      if (!username || !password) return fail(400, 'Username and password are required');
      const hashedPassword = await bcrypt.hash(password, 10);
      const { error } = await supabase.from('users').insert([{ username, password: hashedPassword, list: [] }]);
      if (error?.code === '23505') return fail(409, 'User already exists');
      if (error) throw error;
      return json({ message: 'User registered successfully' }, 201);
    }

    if (path === '/api/login' && method === 'POST') {
      const { username, password } = await request.json();
      if (!username || !password) return fail(400, 'Username and password are required');
      const { data: user } = await supabase.from('users').select('username, password').eq('username', username).single();
      if (!user || !(await bcrypt.compare(password, user.password))) return fail(401, 'Invalid credentials');
      const bytes = new TextEncoder().encode(username);
      const token = btoa(String.fromCharCode(...bytes));
      return json({ message: 'Login successful', token });
    }

    const user = await auth(request, supabase);
    if (path === '/api/list' && method === 'GET') {
      if (!user) return fail(401, 'Unauthorized');
      const { data, error } = await supabase.from('users').select('list').eq('id', user.id).single();
      if (error) throw error;
      return json(data?.list || []);
    }
    if (path === '/api/list' && method === 'POST') {
      if (!user) return fail(401, 'Unauthorized');
      const { list } = await request.json();
      const { error } = await supabase.from('users').update({ list }).eq('id', user.id);
      if (error) throw error;
      return json({ message: 'List saved successfully' });
    }

    const publicList = path.match(/^\/api\/list\/(.+)$/);
    if (publicList && method === 'GET') {
      const username = decodeURIComponent(publicList[1]);
      const { data, error } = await supabase.from('users').select('list').eq('username', username).single();
      if (error || !data) return fail(404, 'User not found');
      return json(data.list || []);
    }

    if (path === '/api/users/search' && method === 'GET') {
      const term = new URL(request.url).searchParams.get('username');
      if (!term) return fail(400, 'Username query parameter is required');
      const { data, error } = await supabase.from('users').select('username').ilike('username', `%${term}%`);
      if (error) throw error;
      return json(data || []);
    }

    if (path === '/api/profile' || path === '/api/friends') {
      if (!user) return fail(401, 'Unauthorized');
      const { data, error } = await supabase.from('friendships')
        .select('friend:users!friendships_friend_id_fkey(username)').eq('user_id', user.id);
      if (error) throw error;
      const friends = (data || []).map((item) => item.friend.username);
      return path === '/api/profile' ? json({ username: user.username, friends }) : json(friends);
    }

    if (path === '/api/friends/add' && method === 'POST') {
      if (!user) return fail(401, 'Unauthorized');
      const { friendUsername } = await request.json();
      if (!friendUsername) return fail(400, 'Friend username is required');
      if (friendUsername === user.username) return fail(400, 'You cannot add yourself as a friend');
      const { data: friend } = await supabase.from('users').select('id').eq('username', friendUsername).single();
      if (!friend) return fail(404, 'User to be added not found');
      const { data: existing, error: checkError } = await supabase.from('friendships').select('id')
        .or(`and(user_id.eq.${user.id},friend_id.eq.${friend.id}),and(user_id.eq.${friend.id},friend_id.eq.${user.id})`);
      if (checkError) throw checkError;
      if (existing?.length) return fail(409, 'This user is already your friend');
      const { error } = await supabase.from('friendships').insert([
        { user_id: user.id, friend_id: friend.id }, { user_id: friend.id, friend_id: user.id },
      ]);
      if (error?.code === '23505') return fail(409, 'This user is already your friend');
      if (error) throw error;
      return json({ message: `Successfully added ${friendUsername} as a friend` });
    }

    return fail(404, 'Not found');
  } catch (error) {
    console.error('Pages Function error:', error);
    return fail(500, 'Internal server error');
  }
}
