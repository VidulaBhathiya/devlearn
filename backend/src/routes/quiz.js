const express = require('express');
const router = express.Router();
const { supabaseAdmin } = require('../supabase');
const authMiddleware = require('../middleware/auth');

// GET /api/quiz/questions?category=HTML
router.get('/questions', authMiddleware, async (req, res) => {
  const { category } = req.query;

  // Get topic IDs for this category
  let topicQuery = supabaseAdmin.from('topics').select('id');
  if (category) topicQuery = topicQuery.ilike('category', category);
  const { data: topics } = await topicQuery;
  const topicIds = (topics || []).map(t => t.id);

  if (topicIds.length === 0) {
    return res.json({ questions: [] });
  }

  // Get questions (without correct_option for security)
  const { data: questions, error } = await supabaseAdmin
    .from('quiz_questions')
    .select('id, topic_id, question_text, option_a, option_b, option_c, option_d, difficulty')
    .in('topic_id', topicIds)
    .order('created_at');

  if (error) return res.status(500).json({ error: error.message });

  // Shuffle and limit to 20
  const shuffled = (questions || []).sort(() => Math.random() - 0.5).slice(0, 20);

  return res.json({ questions: shuffled });
});

// POST /api/quiz/check-answer
router.post('/check-answer', authMiddleware, async (req, res) => {
  const { question_id, selected_option } = req.body;

  if (!question_id || !selected_option) {
    return res.status(400).json({ error: 'question_id and selected_option required' });
  }

  const { data: question, error } = await supabaseAdmin
    .from('quiz_questions')
    .select('correct_option')
    .eq('id', question_id)
    .maybeSingle();

  if (error || !question) return res.status(404).json({ error: 'Question not found' });

  const is_correct = question.correct_option === selected_option;

  return res.json({ is_correct, correct_option: question.correct_option });
});

// POST /api/quiz/submit - save quiz attempt + generate recommendations
router.post('/submit', authMiddleware, async (req, res) => {
  const { answers, category } = req.body;
  // answers = [{ question_id, selected_option, is_correct }]

  if (!answers || answers.length === 0) {
    return res.status(400).json({ error: 'No answers provided' });
  }

  const userId = req.user.id;
  const score = answers.filter(a => a.is_correct).length;

  // Create quiz attempt
  const { data: attempt, error: attemptError } = await supabaseAdmin
    .from('quiz_attempts')
    .insert({
      user_id: userId,
      score,
      total_questions: answers.length,
      completed_at: new Date().toISOString()
    })
    .select()
    .single();

  if (attemptError) return res.status(500).json({ error: attemptError.message });

  // Save answers
  const answerRows = answers.map(a => ({
    attempt_id: attempt.id,
    question_id: a.question_id,
    selected_option: a.selected_option,
    is_correct: a.is_correct
  }));

  await supabaseAdmin.from('quiz_answers').insert(answerRows);

  // Update profile has_taken_quiz
  await supabaseAdmin
    .from('profiles')
    .update({ has_taken_quiz: true })
    .eq('user_id', userId);

  // Calculate per-topic performance and generate recommendations
  const questionIds = answers.map(a => a.question_id);
  const { data: questions } = await supabaseAdmin
    .from('quiz_questions')
    .select('id, topic_id')
    .in('id', questionIds);

  const topicPerf = {};
  for (const answer of answers) {
    const q = (questions || []).find(x => x.id === answer.question_id);
    if (!q) continue;
    if (!topicPerf[q.topic_id]) topicPerf[q.topic_id] = { correct: 0, total: 0 };
    topicPerf[q.topic_id].total++;
    if (answer.is_correct) topicPerf[q.topic_id].correct++;
  }

  // Find weak topics (< 70%)
  const weakTopicIds = Object.entries(topicPerf)
    .filter(([_, perf]) => (perf.correct / perf.total) < 0.7)
    .map(([topicId]) => topicId);

  // Get resources for weak topics
  if (weakTopicIds.length > 0) {
    const { data: resources } = await supabaseAdmin
      .from('learning_resources')
      .select('id, topic_id')
      .in('topic_id', weakTopicIds);

    if (resources && resources.length > 0) {
      // Delete old recommendations for this user
      await supabaseAdmin
        .from('resource_recommendations')
        .delete()
        .eq('user_id', userId);

      // Insert new recommendations
      const recommendations = resources.map(r => ({
        user_id: userId,
        resource_id: r.id,
        topic_id: r.topic_id,
        reason: 'Based on quiz performance'
      }));

      await supabaseAdmin.from('resource_recommendations').insert(recommendations);
    }
  }

  return res.json({
    message: 'Quiz submitted successfully',
    attempt_id: attempt.id,
    score,
    total: answers.length,
    percentage: Math.round((score / answers.length) * 100)
  });
});

module.exports = router;
