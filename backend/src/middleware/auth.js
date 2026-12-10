import { publicDb } from '../config/supabase.js';

export async function optionalAuth(req, _res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  req.accessToken = token;
  req.user = null;
  if (token) {
    const { data, error } = await publicDb.auth.getUser(token);
    if (!error) req.user = data.user;
  }
  next();
}

export function requireAuth(req, res, next) {
  if (!req.user) return res.status(401).json({ message: 'Please sign in to continue.' });
  next();
}
