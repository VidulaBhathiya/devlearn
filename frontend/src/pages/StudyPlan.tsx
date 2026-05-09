import { useEffect, useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { apiCall } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Calendar, Clock, CheckCircle2, Plus, Sparkles } from "lucide-react";

const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

interface PlanItem {
  id: string;
  scheduled_date: string | null;
  duration_minutes: number;
  is_completed: boolean;
  topic: { name: string; category: string } | null;
  resource: { title: string; url: string; resource_type: string } | null;
}

interface Plan {
  id: string;
  name: string;
  hours_per_day: number;
  preferred_days: string[];
  start_date: string;
  end_date: string | null;
  items: PlanItem[];
}

export default function StudyPlan() {
  const { user } = useAuth();
  const [plan, setPlan] = useState<Plan | null>(null);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [selectedDays, setSelectedDays] = useState<string[]>(["Monday", "Wednesday", "Friday"]);
  const [dayHours, setDayHours] = useState<Record<string, string>>({
    Monday: "1", Tuesday: "1", Wednesday: "1", Thursday: "1",
    Friday: "1", Saturday: "1", Sunday: "1"
  });
  const [showForm, setShowForm] = useState(false);
  const [filterCompleted, setFilterCompleted] = useState(false);

  useEffect(() => { fetchPlan(); }, [user]);

  const fetchPlan = async () => {
    if (!user) return;
    try {
      const data = await apiCall('/api/study-plan');
      setPlan(data.plan ? { ...data.plan, preferred_days: data.plan.preferred_days || [], items: data.plan.items || [] } : null);
    } catch (e) {
      console.error('fetchPlan error', e);
    }
    setLoading(false);
  };

  const toggleDay = (day: string) => {
    setSelectedDays(prev => prev.includes(day) ? prev.filter(d => d !== day) : [...prev, day]);
  };

  const updateDayHours = (day: string, value: string) => {
    setDayHours(prev => ({ ...prev, [day]: value }));
  };

  const getAvgHours = () => {
    if (selectedDays.length === 0) return 1;
    const total = selectedDays.reduce((sum, day) => sum + parseFloat(dayHours[day] || "1"), 0);
    return total / selectedDays.length;
  };

  const generatePlan = async () => {
    if (!user || selectedDays.length === 0) {
      toast.error("Please select at least one day");
      return;
    }
    setCreating(true);
    try {
      const avgHours = getAvgHours();
      const data = await apiCall('/api/study-plan/generate', {
        method: 'POST',
        body: JSON.stringify({
          hours_per_day: avgHours,
          preferred_days: selectedDays,
          day_hours: dayHours
        }),
      });
      toast.success(`Study plan generated with ${data.items_count} sessions!`);
      setShowForm(false);
      fetchPlan();
    } catch (e: any) {
      toast.error(e?.message || "Failed to generate study plan");
    } finally {
      setCreating(false);
    }
  };

  const toggleComplete = async (itemId: string, completed: boolean) => {
    try {
      await apiCall(`/api/study-plan/items/${itemId}/complete`, {
        method: 'PATCH',
        body: JSON.stringify({ is_completed: !completed }),
      });
      fetchPlan();
    } catch (e) {
      toast.error("Failed to update");
    }
  };

  return (
    <DashboardLayout>
      <div className="space-y-8">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-display font-bold">Study Plan</h1>
            <p className="text-muted-foreground mt-1">Your personalized learning schedule</p>
          </div>
          <Button variant="hero" onClick={() => setShowForm(true)}>
            <Plus className="h-4 w-4 mr-2" />
            {plan ? "New Plan" : "Create Plan"}
          </Button>
        </div>

        {showForm && (
          <Card className="shadow-card border-2 border-secondary/20">
            <CardHeader>
              <CardTitle className="font-display">Set Your Availability</CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="space-y-3">
                <Label>Select study days & hours per day</Label>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {DAYS.map((day) => (
                    <div key={day} className={`flex items-center gap-3 p-3 rounded-lg border-2 transition-colors ${selectedDays.includes(day) ? "border-secondary bg-secondary/10" : "border-border"}`}>
                      <Checkbox
                        checked={selectedDays.includes(day)}
                        onCheckedChange={() => toggleDay(day)}
                      />
                      <span className="text-sm font-medium w-24">{day}</span>
                      {selectedDays.includes(day) && (
                        <div className="flex items-center gap-2 ml-auto">
                          <Clock className="h-4 w-4 text-muted-foreground" />
                          <input
                            type="number"
                            min="0.5"
                            max="8"
                            step="0.5"
                            value={dayHours[day]}
                            onChange={(e) => updateDayHours(day, e.target.value)}
                            className="w-16 h-8 rounded-md border border-input bg-background px-2 text-sm text-center"
                          />
                          <span className="text-xs text-muted-foreground">hrs</span>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
                {selectedDays.length > 0 && (
                  <p className="text-xs text-muted-foreground">
                    Average: {getAvgHours().toFixed(1)} hrs/day across {selectedDays.length} days
                  </p>
                )}
              </div>
              <div className="flex gap-3">
                <Button onClick={generatePlan} disabled={creating}>
                  <Sparkles className="h-4 w-4 mr-2" />
                  {creating ? "Generating..." : "Generate Plan"}
                </Button>
                <Button variant="outline" onClick={() => setShowForm(false)}>Cancel</Button>
              </div>
            </CardContent>
          </Card>
        )}

        {loading ? (
          <div className="flex items-center justify-center py-20">
            <div className="h-8 w-8 rounded-full border-2 border-secondary border-t-transparent animate-spin" />
          </div>
        ) : plan ? (
          <div className="space-y-4">
            <div className="flex items-center gap-4 text-sm text-muted-foreground">
              <span className="flex items-center gap-1"><Clock className="h-4 w-4" />{plan.hours_per_day}h/day</span>
              <span className="flex items-center gap-1"><Calendar className="h-4 w-4" />{plan.preferred_days?.join(", ")}</span>
            </div>
            <div className="flex items-center gap-3 mb-2">
              <Button variant={filterCompleted ? "default" : "outline"} size="sm" onClick={() => setFilterCompleted(!filterCompleted)}>
                <CheckCircle2 className="h-4 w-4 mr-1" />
                {filterCompleted ? "Showing Completed Only" : "Show Completed Only"}
              </Button>
            </div>
            <div className="space-y-2">
              {plan.items.filter(item => !filterCompleted || item.is_completed).map((item) => (
                <Card key={item.id} className={`shadow-card transition-all ${item.is_completed ? "opacity-60" : ""}`}>
                  <CardContent className="flex items-center gap-4 py-4">
                    <button onClick={() => toggleComplete(item.id, item.is_completed)} className={`h-6 w-6 rounded-full border-2 flex items-center justify-center shrink-0 transition-colors ${item.is_completed ? "bg-green-500 border-green-500" : "border-border hover:border-secondary"}`}>
                      {item.is_completed && <CheckCircle2 className="h-4 w-4 text-white" />}
                    </button>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className={`font-medium text-sm ${item.is_completed ? "line-through" : ""}`}>{item.topic?.name || "Topic"}</span>
                        <span className="text-xs text-muted-foreground">{item.duration_minutes}min</span>
                      </div>
                      {item.resource && (
                        <a href={item.resource.url} target="_blank" rel="noopener noreferrer" className="text-xs text-secondary hover:underline">
                          {item.resource.title}
                        </a>
                      )}
                    </div>
                    <span className="text-xs text-muted-foreground shrink-0">{item.scheduled_date}</span>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        ) : !showForm ? (
          <Card className="shadow-card">
            <CardContent className="py-12 text-center">
              <Calendar className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
              <p className="text-muted-foreground">No study plan yet. Click "Create Plan" to generate one!</p>
            </CardContent>
          </Card>
        ) : null}
      </div>
    </DashboardLayout>
  );
}
