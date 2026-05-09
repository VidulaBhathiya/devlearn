const express = require('express');
const router = express.Router();
const { supabaseAdmin } = require('../supabase');
const authMiddleware = require('../middleware/auth');

// GET /api/dashboard
router.get('/', authMiddleware, async (req, res) => {
  const userId = req.user.id;

  const { data: attempt } = await supabaseAdmin
    .from('quiz_attempts')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!attempt) {
    return res.json({ hasQuizData: false, scores: {}, weakAreas: [], studyPlan: null });
  }

  const { data: answers } = await supabaseAdmin
    .from('quiz_answers')
    .select('is_correct, question_id')
    .eq('attempt_id', attempt.id);

  const questionIds = (answers || []).map(a => a.question_id);
  const { data: questions } = await supabaseAdmin
    .from('quiz_questions')
    .select('id, topic_id')
    .in('id', questionIds);

  const topicIds = [...new Set((questions || []).map(q => q.topic_id))];
  const { data: topics } = await supabaseAdmin
    .from('topics')
    .select('id, name, category')
    .in('id', topicIds);

  const topicPerf = {};
  for (const answer of (answers || [])) {
    const q = (questions || []).find(x => x.id === answer.question_id);
    const t = (topics || []).find(x => x.id === q?.topic_id);
    if (!t) continue;
    if (!topicPerf[t.id]) topicPerf[t.id] = { name: t.name, category: t.category, correct: 0, total: 0 };
    topicPerf[t.id].total++;
    if (answer.is_correct) topicPerf[t.id].correct++;
  }

  const topicPerformance = Object.values(topicPerf).map(t => ({
    ...t,
    percentage: t.total > 0 ? Math.round((t.correct / t.total) * 100) : 0
  }));

  // Category scores
  const scores = {};
  for (const tp of topicPerformance) {
    const cat = tp.category;
    if (!scores[cat]) scores[cat] = { correct: 0, total: 0 };
    scores[cat].correct += tp.correct;
    scores[cat].total += tp.total;
  }
  const categoryScores = {};
  for (const [cat, s] of Object.entries(scores)) {
    categoryScores[cat] = s.total > 0 ? Math.round((s.correct / s.total) * 100) : 0;
  }

  return res.json({
    hasQuizData: true,
    latestAttempt: { score: attempt.score, total: attempt.total_questions },
    topicPerformance,
    scores: categoryScores,
    weakAreas: topicPerformance.filter(t => t.percentage < 60).map(t => t.name)
  });
});

// GET /api/recommendations  
router.get('/recommendations', authMiddleware, async (req, res) => {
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

module.exports = router;
