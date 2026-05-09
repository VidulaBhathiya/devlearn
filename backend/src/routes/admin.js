const express = require('express');
const router = express.Router();
const { supabaseAdmin } = require('../supabase');
const authMiddleware = require('../middleware/auth');

const adminMiddleware = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const { data, error } = await supabaseAdmin
      .from('user_roles').select('role').eq('user_id', userId);
    if (error) {
      if (req.user.email === 'vidulabhathiya@gmail.com') return next();
      return res.status(403).json({ error: 'Admin access required' });
    }
    const roles = (data || []).map(r => r.role);
    if (!roles.includes('admin')) {
      if (req.user.email === 'vidulabhathiya@gmail.com') return next();
      return res.status(403).json({ error: 'Admin access required' });
    }
    next();
  } catch (err) {
    return res.status(403).json({ error: 'Admin access required' });
  }
};

router.get('/overview', authMiddleware, adminMiddleware, async (req, res) => {
  const [{ count: users },{ count: questions },{ count: resources },{ count: attempts },{ data: recentUsers }] = await Promise.all([
    supabaseAdmin.from('profiles').select('*', { count: 'exact', head: true }),
    supabaseAdmin.from('quiz_questions').select('*', { count: 'exact', head: true }),
    supabaseAdmin.from('learning_resources').select('*', { count: 'exact', head: true }),
    supabaseAdmin.from('quiz_attempts').select('*', { count: 'exact', head: true }),
    supabaseAdmin.from('profiles').select('*').order('created_at', { ascending: false }).limit(5)
  ]);
  return res.json({ stats: { users, questions, resources, attempts }, recentUsers: recentUsers || [] });
});

router.get('/questions', authMiddleware, adminMiddleware, async (req, res) => {
  const { data, error } = await supabaseAdmin.from('quiz_questions').select('*, topic:topics(id, name, category)').order('created_at', { ascending: false });
  if (error) return res.status(500).json({ error: error.message });
  return res.json({ questions: data || [] });
});

router.post('/questions', authMiddleware, adminMiddleware, async (req, res) => {
  const { topic_id, question_text, option_a, option_b, option_c, option_d, correct_option, difficulty } = req.body;
  const { data, error } = await supabaseAdmin.from('quiz_questions').insert({ topic_id, question_text, option_a, option_b, option_c, option_d, correct_option, difficulty }).select().single();
  if (error) return res.status(500).json({ error: error.message });
  return res.json({ question: data });
});

router.put('/questions/:id', authMiddleware, adminMiddleware, async (req, res) => {
  const { data, error } = await supabaseAdmin.from('quiz_questions').update(req.body).eq('id', req.params.id).select().single();
  if (error) return res.status(500).json({ error: error.message });
  return res.json({ question: data });
});

router.delete('/questions/:id', authMiddleware, adminMiddleware, async (req, res) => {
  const { error } = await supabaseAdmin.from('quiz_questions').delete().eq('id', req.params.id);
  if (error) return res.status(500).json({ error: error.message });
  return res.json({ success: true });
});

router.get('/resources', authMiddleware, adminMiddleware, async (req, res) => {
  const { data, error } = await supabaseAdmin.from('learning_resources').select('*, topic:topics(id, name, category)').order('created_at', { ascending: false });
  if (error) return res.status(500).json({ error: error.message });
  return res.json({ resources: data || [] });
});

router.post('/resources', authMiddleware, adminMiddleware, async (req, res) => {
  const { topic_id, title, description, url, resource_type, estimated_minutes } = req.body;
  const { data, error } = await supabaseAdmin.from('learning_resources').insert({ topic_id, title, description, url, resource_type, estimated_minutes }).select().single();
  if (error) return res.status(500).json({ error: error.message });
  return res.json({ resource: data });
});

router.put('/resources/:id', authMiddleware, adminMiddleware, async (req, res) => {
  const { data, error } = await supabaseAdmin.from('learning_resources').update(req.body).eq('id', req.params.id).select().single();
  if (error) return res.status(500).json({ error: error.message });
  return res.json({ resource: data });
});

router.delete('/resources/:id', authMiddleware, adminMiddleware, async (req, res) => {
  const { error } = await supabaseAdmin.from('learning_resources').delete().eq('id', req.params.id);
  if (error) return res.status(500).json({ error: error.message });
  return res.json({ success: true });
});

router.get('/users', authMiddleware, adminMiddleware, async (req, res) => {
  const { data, error } = await supabaseAdmin.from('profiles').select('*, user_roles(role)').order('created_at', { ascending: false });
  if (error) return res.status(500).json({ error: error.message });
  return res.json({ users: data || [] });
});

router.get('/topics', authMiddleware, adminMiddleware, async (req, res) => {
  const { data, error } = await supabaseAdmin.from('topics').select('*').order('name');
  if (error) return res.status(500).json({ error: error.message });
  return res.json({ topics: data || [] });
});

router.post('/topics', authMiddleware, adminMiddleware, async (req, res) => {
  const { name, category } = req.body;
  const { data, error } = await supabaseAdmin.from('topics').insert({ name, category }).select().single();
  if (error) return res.status(500).json({ error: error.message });
  return res.json({ topic: data });
});

router.delete('/topics/:id', authMiddleware, adminMiddleware, async (req, res) => {
  const { error } = await supabaseAdmin.from('topics').delete().eq('id', req.params.id);
  if (error) return res.status(500).json({ error: error.message });
  return res.json({ success: true });
});

module.exports = router;