import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { apiCall } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { CheckCircle2, XCircle, ArrowRight, Trophy, Code2, Palette, Zap, Sparkles, Target, Brain } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

interface Question {
  id: string;
  question_text: string;
  option_a: string;
  option_b: string;
  option_c: string;
  option_d: string;
  correct_option?: string;
  topic_id: string;
}

export default function Quiz() {
  const { user, refreshProfile } = useAuth();
  const navigate = useNavigate();
  const [questions, setQuestions] = useState<Question[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);
  const [showResult, setShowResult] = useState(false);
  const [answers, setAnswers] = useState<{ questionId: string; selected: string; correct: boolean }[]>([]);
  const [quizComplete, setQuizComplete] = useState(false);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [started, setStarted] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);

  const startQuiz = async (category: string) => {
    setSelectedCategory(category);
    setStarted(true);
    setLoading(true);
    try {
      const data = await apiCall(`/api/quiz/questions?category=${category}`);
      if (!data.questions || data.questions.length === 0) {
        toast.error(`No ${category} questions available yet.`);
        setLoading(false);
        setStarted(false);
        return;
      }
      setQuestions(data.questions);
    } catch (e) {
      toast.error("Failed to load questions");
      setStarted(false);
    }
    setLoading(false);
  };

  const handleSelect = (option: string) => {
    if (showResult) return;
    setSelected(option);
  };

  const handleSubmitAnswer = async () => {
    if (!selected) return;
    const question = questions[currentIndex];
    try {
      const data = await apiCall('/api/quiz/check-answer', {
        method: 'POST',
        body: JSON.stringify({ question_id: question.id, selected_option: selected }),
      });
      const { is_correct, correct_option } = data;
      const updatedQuestions = [...questions];
      updatedQuestions[currentIndex] = { ...question, correct_option };
      setQuestions(updatedQuestions);
      setAnswers([...answers, { questionId: question.id, selected, correct: is_correct }]);
      setShowResult(true);
    } catch (err) {
      toast.error("Failed to check answer");
    }
  };

  const handleNext = () => {
    if (currentIndex + 1 >= questions.length) {
      finishQuiz();
    } else {
      setCurrentIndex(currentIndex + 1);
      setSelected(null);
      setShowResult(false);
    }
  };

  const finishQuiz = async () => {
    setSubmitting(true);
    const allAnswers = [...answers];
    try {
      await apiCall('/api/quiz/submit', {
        method: 'POST',
        body: JSON.stringify({
          answers: allAnswers.map(a => ({
            question_id: a.questionId,
            selected_option: a.selected,
            is_correct: a.correct,
          })),
          category: selectedCategory,
        }),
      });
      await refreshProfile();
      setQuizComplete(true);
    } catch (e) {
      toast.error("Failed to save quiz results");
    }
    setSubmitting(false);
  };

  const currentQ = questions[currentIndex];
  const progress = questions.length > 0 ? ((currentIndex + (showResult ? 1 : 0)) / questions.length) * 100 : 0;
  const userName = user?.user_metadata?.full_name || "Learner";

  if (quizComplete) {
    const score = answers.filter((a) => a.correct).length;
    const percentage = Math.round((score / questions.length) * 100);
    const isPerfect = percentage === 100;
    const getHeading = () => {
      if (percentage === 100) return `Perfect score, ${userName}! 🎉`;
      if (percentage >= 80) return `Amazing work, ${userName}! 🎉`;
      if (percentage >= 60) return `Good effort, ${userName}! 💪`;
      if (percentage >= 40) return `Keep going, ${userName}! 📚`;
      return `Don't give up, ${userName}! 🚀`;
    };
    const getSubtext = () => {
      if (percentage === 100) return "You aced every single question!";
      if (percentage >= 80) return "Great job! Just a few topics to brush up on.";
      if (percentage >= 60) return "Solid foundation! Your study plan will help fill the gaps.";
      return "Let's build a study plan to get you up to speed!";
    };
    return (
      <DashboardLayout>
        <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.6 }} className="max-w-lg mx-auto text-center space-y-6 py-12">
          <motion.div initial={{ scale: 0, rotate: -180 }} animate={{ scale: 1, rotate: 0 }} transition={{ delay: 0.2, type: "spring", stiffness: 200 }} className="h-24 w-24 rounded-2xl accent-gradient flex items-center justify-center mx-auto shadow-glow">
            <Trophy className="h-12 w-12 text-accent-foreground" />
          </motion.div>
          <h1 className="text-3xl font-display font-bold">{getHeading()}</h1>
          <div className="text-6xl font-display font-bold text-secondary">{percentage}%</div>
          <p className="text-muted-foreground">{getSubtext()}</p>
          <p className="text-sm text-muted-foreground/70">You scored {score} out of {questions.length} questions correctly.</p>
          <div className="flex flex-wrap gap-4 justify-center">
            <Button asChild><a href="/dashboard">View Dashboard</a></Button>
            {!isPerfect && (
              <>
                <Button variant="secondary" asChild><a href="/recommendations">View Resources</a></Button>
                <Button variant="heroOutline" asChild><a href="/study-plan">Generate Study Plan</a></Button>
              </>
            )}
          </div>
        </motion.div>
      </DashboardLayout>
    );
  }

  if (!started) {
    const categories = [
      { name: "HTML", icon: Code2, description: "Structure & semantics — headings, forms, tables, and accessibility basics.", gradient: "from-[hsl(25,95%,53%)] to-[hsl(0,84%,60%)]", bgGlow: "hsl(25 95% 53% / 0.12)", borderAccent: "hsl(25 95% 53% / 0.3)", textAccent: "hsl(25 95% 53%)" },
      { name: "CSS", icon: Palette, description: "Layout & styling — flexbox, grid, responsive design, and animations.", gradient: "from-[hsl(210,80%,55%)] to-[hsl(190,80%,50%)]", bgGlow: "hsl(210 80% 55% / 0.12)", borderAccent: "hsl(210 80% 55% / 0.3)", textAccent: "hsl(210 80% 55%)" },
      { name: "JavaScript", icon: Zap, description: "Logic & interactivity — variables, functions, DOM manipulation, and async.", gradient: "from-[hsl(270,60%,55%)] to-[hsl(280,70%,50%)]", bgGlow: "hsl(270 60% 55% / 0.12)", borderAccent: "hsl(270 60% 55% / 0.3)", textAccent: "hsl(270 60% 55%)" },
    ];
    return (
      <DashboardLayout>
        <div className="max-w-4xl mx-auto space-y-10 py-8">
          <div className="text-center space-y-4">
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-secondary/10 text-secondary text-sm font-medium">
              <Sparkles className="h-4 w-4" /> Personalized Assessment
            </div>
            <h1 className="text-4xl md:text-5xl font-display font-bold">Ready to test your skills, <span className="bg-gradient-to-r from-secondary to-[hsl(200,70%,50%)] bg-clip-text text-transparent">{userName}</span>?</h1>
            <p className="text-muted-foreground text-lg max-w-xl mx-auto">Choose a track below and we'll craft a personalized learning path based on your results.</p>
          </div>
          <div className="grid md:grid-cols-3 gap-6">
            {categories.map((cat, index) => {
              const Icon = cat.icon;
              return (
                <motion.div key={cat.name} initial={{ opacity: 0, y: 40 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 + index * 0.15 }} whileHover={{ y: -8 }}>
                  <Card className="group relative overflow-hidden border-0 shadow-card hover:shadow-elevated transition-shadow cursor-pointer h-full" style={{ background: cat.bgGlow }} onClick={() => startQuiz(cat.name)}>
                    <CardContent className="relative pt-8 pb-6 flex flex-col items-center gap-4 text-center">
                      <div className={`h-16 w-16 rounded-2xl bg-gradient-to-br ${cat.gradient} flex items-center justify-center shadow-lg`}>
                        <Icon className="h-8 w-8 text-primary-foreground" />
                      </div>
                      <h3 className="font-display font-bold text-xl">{cat.name}</h3>
                      <p className="text-sm text-muted-foreground leading-relaxed">{cat.description}</p>
                      <Button variant="outline" size="sm" className="mt-2" style={{ borderColor: cat.borderAccent, color: cat.textAccent }}>
                        Start {cat.name} Quiz <ArrowRight className="h-3.5 w-3.5 ml-1" />
                      </Button>
                    </CardContent>
                  </Card>
                </motion.div>
              );
            })}
          </div>
          <p className="text-center text-sm text-muted-foreground/60">💡 Each quiz contains up to 20 questions · Results shape your study plan</p>
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="max-w-3xl mx-auto space-y-8">
        <div>
          <h1 className="text-2xl font-display font-bold">{selectedCategory} Quiz</h1>
          <p className="text-muted-foreground mt-1">Let's see what you know, {userName}!</p>
        </div>
        {loading ? (
          <div className="flex flex-col items-center justify-center py-20 gap-4">
            <div className="h-10 w-10 rounded-full border-2 border-secondary border-t-transparent animate-spin" />
            <p className="text-sm text-muted-foreground">Loading questions...</p>
          </div>
        ) : questions.length === 0 ? (
          <Card><CardContent className="py-12 text-center"><p className="text-muted-foreground">No questions available yet.</p></CardContent></Card>
        ) : (
          <>
            <div className="space-y-2">
              <div className="flex justify-between text-sm text-muted-foreground">
                <span>Question {currentIndex + 1} of {questions.length}</span>
                <span>{Math.round(progress)}%</span>
              </div>
              <Progress value={progress} className="h-2.5 [&>div]:bg-secondary" />
            </div>
            <AnimatePresence mode="wait">
              <motion.div key={currentIndex} initial={{ opacity: 0, x: 40 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -40 }} transition={{ duration: 0.3 }}>
                <Card className="shadow-card border-0">
                  <CardHeader><CardTitle className="font-display text-lg leading-relaxed">{currentQ?.question_text}</CardTitle></CardHeader>
                  <CardContent className="space-y-3">
                    {["a", "b", "c", "d"].map((opt, i) => {
                      const text = currentQ?.[`option_${opt}` as keyof Question] as string;
                      const isSelected = selected === opt;
                      const isCorrect = opt === currentQ?.correct_option;
                      let borderClass = "border-border hover:border-secondary/50";
                      if (showResult) {
                        if (isCorrect) borderClass = "border-green-500 bg-green-500/10";
                        else if (isSelected && !isCorrect) borderClass = "border-destructive bg-destructive/10";
                      } else if (isSelected) {
                        borderClass = "border-secondary bg-secondary/10";
                      }
                      return (
                        <motion.button key={opt} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.08 }} onClick={() => handleSelect(opt)} disabled={showResult}
                          className={`w-full text-left p-4 rounded-xl border-2 transition-all duration-200 ${borderClass} flex items-center gap-3`}>
                          <span className="h-8 w-8 rounded-full border-2 border-current flex items-center justify-center text-sm font-bold shrink-0 uppercase">{opt}</span>
                          <span className="flex-1">{text}</span>
                          {showResult && isCorrect && <CheckCircle2 className="h-5 w-5 text-green-500 shrink-0" />}
                          {showResult && isSelected && !isCorrect && <XCircle className="h-5 w-5 text-destructive shrink-0" />}
                        </motion.button>
                      );
                    })}
                    <div className="flex justify-end gap-3 pt-4">
                      {!showResult ? (
                        <Button onClick={handleSubmitAnswer} disabled={!selected} size="lg">Submit Answer</Button>
                      ) : (
                        <Button onClick={handleNext} disabled={submitting} size="lg">
                          {currentIndex + 1 >= questions.length ? (submitting ? "Finishing..." : "Finish Quiz 🎉") : <><span>Next</span><ArrowRight className="h-4 w-4" /></>}
                        </Button>
                      )}
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            </AnimatePresence>
          </>
        )}
      </div>
    </DashboardLayout>
  );
}
