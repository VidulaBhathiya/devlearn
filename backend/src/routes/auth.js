const express = require('express');
const router = express.Router();
const { supabaseAnon, supabaseAdmin } = require('../supabase');

// POST /api/auth/register
router.post('/register', async (req, res) => {
  const { email, password, full_name } = req.body;

  if (!email || !password || !full_name) {
    return res.status(400).json({ error: 'Email, password and full name required' });
  }

  const { data, error } = await supabaseAnon.auth.signUp({
    email,
    password,
    options: {
      data: { full_name }
    }
  });

  if (error) return res.status(400).json({ error: error.message });

  return res.json({
    message: 'Registration successful',
    user: data.user,
    session: data.session
  });
});

// POST /api/auth/login
router.post('/login', async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ error: 'Email and password required' });
  }

  const { data, error } = await supabaseAnon.auth.signInWithPassword({
    email,
    password
  });

  if (error) return res.status(401).json({ error: error.message });

  // Get user role
  const { data: roleData } = await supabaseAdmin
    .from('user_roles')
    .select('role')
    .eq('user_id', data.user.id);

  const roles = (roleData || []).map(r => r.role);
  const role = roles.includes('admin') ? 'admin' : 'user';

  // Get profile
  const { data: profile } = await supabaseAdmin
    .from('profiles')
    .select('has_taken_quiz, full_name')
    .eq('user_id', data.user.id)
    .maybeSingle();

  return res.json({
    message: 'Login successful',
    user: { ...data.user, role, has_taken_quiz: profile?.has_taken_quiz || false },
    session: data.session
  });
});

// POST /api/auth/logout
router.post('/logout', async (req, res) => {
  const { error } = await supabaseAnon.auth.signOut();
  if (error) return res.status(400).json({ error: error.message });
  return res.json({ message: 'Logged out successfully' });
});

module.exports = router;
