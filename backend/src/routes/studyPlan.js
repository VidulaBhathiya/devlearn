const express = require('express');
const router = express.Router();
const { supabaseAdmin } = require('../supabase');
const authMiddleware = require('../middleware/auth');

const ML_API_URL = process.env.ML_API_URL || 'http://localhost:5001';

// ML API - sessions needed calculation
async function calculateSessionsNeeded(resourceMinutes, dailyMinutes, daysPerWeek = 5) {
  try {
    const response = await fetch(`${ML_API_URL}/predict-sessions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        resource_duration_mins: resourceMinutes,
        hours_per_day: dailyMinutes / 60,
        days_per_week: daysPerWeek
      })
    });
    const data = await response.json();
    console.log(`ML API: ${resourceMinutes}min → ${data.sessions_needed} sessions`);
    return data.sessions_needed || Math.ceil(resourceMinutes / dailyMinutes);
  } catch (e) {
    console.log('ML API fallback:', e.message);
    return Math.ceil(resourceMinutes / dailyMinutes);
  }
}

// GET /api/study-plan
router.get('/', authMiddleware, async (req, res) => {
  const userId = req.user.id;

  const { data: plan, error } = await supabaseAdmin
    .from('study_plans')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) return res.status(500).json({ error: error.message });
  if (!plan) return res.json({ plan: null });

  const { data: items } = await supabaseAdmin
    .from('study_plan_items')
    .select(`
      id, scheduled_date, duration_minutes, is_completed,
      topic:topics(name, category),
      resource:learning_resources(title, url, resource_type, estimated_minutes)
    `)
    .eq('plan_id', plan.id)
    .order('scheduled_date');

  return res.json({ plan: { ...plan, items: items || [] } });
});

// POST /api/study-plan/generate
router.post('/generate', authMiddleware, async (req, res) => {
  const { hours_per_day, preferred_days } = req.body;
  const userId = req.user.id;

  if (!hours_per_day || !preferred_days || preferred_days.length === 0) {
    return res.status(400).json({ error: 'hours_per_day and preferred_days required' });
  }

  const dailyMinutes = Math.round(hours_per_day * 60);

  // Get quiz performance
  const { data: attempts } = await supabaseAdmin
    .from('quiz_attempts')
    .select('id')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(3);

  const attemptIds = (attempts || []).map(a => a.id);
  let answersWithTopics = [];

  if (attemptIds.length > 0) {
    const { data } = await supabaseAdmin
      .from('quiz_answers')
      .select('is_correct, question:quiz_questions(topic_id)')
      .in('attempt_id', attemptIds);
    answersWithTopics = data || [];
  }

  // Calculate per-topic performance
  const topicPerf = {};
  for (const ans of answersWithTopics) {
    const topicId = ans.question?.topic_id;
    if (!topicId) continue;
    if (!topicPerf[topicId]) topicPerf[topicId] = { correct: 0, total: 0 };
    topicPerf[topicId].total++;
    if (ans.is_correct) topicPerf[topicId].correct++;
  }

  // Get recommendations
  const { data: recommendations } = await supabaseAdmin
    .from('resource_recommendations')
    .select('topic_id, resource_id')
    .eq('user_id', userId);

  // Get all topics and resources
  const { data: topics } = await supabaseAdmin.from('topics').select('id, name, category');
  const { data: resources } = await supabaseAdmin
    .from('learning_resources')
    .select('id, title, topic_id, estimated_minutes, resource_type');

  // Determine target topics
  const seenResourceIds = new Set();
  const uniqueRecs = (recommendations || []).filter(r => {
    if (seenResourceIds.has(r.resource_id)) return false;
    seenResourceIds.add(r.resource_id);
    return true;
  });

  const recommendedTopicIds = new Set(uniqueRecs.map(r => r.topic_id));

  let targetTopicIds;
  if (recommendedTopicIds.size > 0) {
    targetTopicIds = recommendedTopicIds;
  } else {
    targetTopicIds = new Set(
      (topics || [])
        .filter(t => {
          const perf = topicPerf[t.id];
          if (!perf) return true;
          return (perf.correct / perf.total) < 0.7;
        })
        .map(t => t.id)
    );
  }

  // Sort topics by weakness
  const sortedTopics = (topics || [])
    .filter(t => targetTopicIds.has(t.id))
    .sort((a, b) => {
      const scoreA = topicPerf[a.id] ? topicPerf[a.id].correct / topicPerf[a.id].total : 0;
      const scoreB = topicPerf[b.id] ? topicPerf[b.id].correct / topicPerf[b.id].total : 0;
      return scoreA - scoreB;
    });

  const topicPriority = new Map(sortedTopics.map((t, i) => [t.id, i]));

  // Build candidate items using ML API
  const usedResourceIds = new Set();
  const candidateItems = [];

  const targetResources = (resources || [])
    .filter(r => targetTopicIds.has(r.topic_id))
    .sort((a, b) => (topicPriority.get(a.topic_id) ?? 999) - (topicPriority.get(b.topic_id) ?? 999));

  for (const resource of targetResources) {
    if (usedResourceIds.has(resource.id)) continue;
    const duration = Number(resource.estimated_minutes);
    if (!isFinite(duration) || duration <= 0) continue;

    // ML API: calculate sessions needed
    const sessionsNeeded = await calculateSessionsNeeded(duration, dailyMinutes, preferred_days.length);

    usedResourceIds.add(resource.id);
    candidateItems.push({
      topic_id: resource.topic_id,
      resource_id: resource.id,
      duration_minutes: duration,
      sessions_needed: sessionsNeeded
    });
  }

  // Fallback
  if (candidateItems.length === 0 && sortedTopics.length > 0) {
    for (const topic of sortedTopics) {
      candidateItems.push({
        topic_id: topic.id,
        resource_id: null,
        duration_minutes: dailyMinutes,
        sessions_needed: 1
      });
    }
  }

  // Generate schedulable dates (next 28 days)
  const weekDays = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const preferredDaySet = new Set(preferred_days);
  const schedulableDates = [];
  const today = new Date();

  for (let i = 0; i < 28; i++) {
    const date = new Date(today);
    date.setDate(today.getDate() + i);
    if (preferredDaySet.has(weekDays[date.getDay()])) {
      const iso = `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;
      schedulableDates.push(iso);
    }
  }

  // Greedy packing with splits
  const pendingItems = candidateItems.map(item => ({
    topic_id: item.topic_id,
    resource_id: item.resource_id,
    remaining_minutes: item.duration_minutes
  }));

  const validItems = [];

  for (const scheduledDate of schedulableDates) {
    let remainingMinutes = dailyMinutes;

    while (remainingMinutes > 0 && pendingItems.length > 0) {
      const current = pendingItems[0];
      const allocated = Math.min(remainingMinutes, current.remaining_minutes);

      if (allocated <= 0) { pendingItems.shift(); continue; }

      validItems.push({
        topic_id: current.topic_id,
        resource_id: current.resource_id,
        scheduled_date: scheduledDate,
        duration_minutes: allocated,
        is_completed: false
      });

      current.remaining_minutes -= allocated;
      remainingMinutes -= allocated;

      if (current.remaining_minutes <= 0) pendingItems.shift();
    }

    if (pendingItems.length === 0) break;
  }

  // Delete old plan
  await supabaseAdmin.from('study_plans').delete().eq('user_id', userId);

  // Create new plan
  const startDate = today.toISOString().split('T')[0];
  const endDate = new Date(Date.now() + 28*24*60*60*1000).toISOString().split('T')[0];

  const { data: newPlan, error: planError } = await supabaseAdmin
    .from('study_plans')
    .insert({
      user_id: userId,
      name: 'DevLearn Study Plan',
      hours_per_day,
      preferred_days,
      start_date: startDate,
      end_date: endDate
    })
    .select()
    .single();

  if (planError) return res.status(500).json({ error: planError.message });

  if (validItems.length > 0) {
    const itemsWithPlanId = validItems.map(item => ({ ...item, plan_id: newPlan.id }));
    await supabaseAdmin.from('study_plan_items').insert(itemsWithPlanId);
  }

  return res.json({
    success: true,
    plan_id: newPlan.id,
    items_count: validItems.length,
    message: `Study plan generated with ${validItems.length} sessions!`
  });
});

// PATCH /api/study-plan/items/:id/complete
router.patch('/items/:id/complete', authMiddleware, async (req, res) => {
  const { id } = req.params;
  const { is_completed } = req.body;

  const { error } = await supabaseAdmin
    .from('study_plan_items')
    .update({ is_completed })
    .eq('id', id);

  if (error) return res.status(500).json({ error: error.message });
  return res.json({ success: true });
});

module.exports = router;