require('dotenv').config();
const express = require('express');
const cors = require('cors');

const authRoutes = require('./routes/auth');
const quizRoutes = require('./routes/quiz');
const studyPlanRoutes = require('./routes/studyPlan');
const dashboardRoutes = require('./routes/dashboard');
const adminRoutes = require('./routes/admin');

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors({ origin: true, credentials: true }));
app.use(express.json());

app.use('/api/auth', authRoutes);
app.use('/api/quiz', quizRoutes);
app.use('/api/study-plan', studyPlanRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/admin', adminRoutes);

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', message: 'DevLearn API running!' });
});

// Recommendations - direct route
const { supabaseAdmin } = require('./supabase');
const authMiddleware = require('./middleware/auth');
app.get('/api/recommendations', authMiddleware, async (req, res) => {
  const userId = req.user.id;
  const { data, error } = await supabaseAdmin
    .from('resource_recommendations')
    .select(`
      id, reason,
      resource:learning_resources(id, title, description, url, resource_type, estimated_minutes),
      topic:topics(name, category)
    `)
    .eq('user_id', userId);
  if (error) return res.status(500).json({ error: error.message });
  return res.json({ recommendations: data || [] });
});

app.listen(PORT, () => {
  console.log(`DevLearn Backend running on http://localhost:${PORT}`);
}).on('error', (err) => {
  console.error('Server error:', err.message);
});

process.on('uncaughtException', (err) => {
  console.error('ERROR:', err.message);
  console.error(err.stack);
});
