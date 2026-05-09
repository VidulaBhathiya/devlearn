import { useEffect, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { apiCall } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Plus, Trash2, Edit } from "lucide-react";

interface Topic { id: string; name: string; category: string; }
interface Question { id: string; question_text: string; option_a: string; option_b: string; option_c: string; option_d: string; correct_option: string; difficulty: string; topic_id: string; topic?: Topic; }

export default function AdminQuestions() {
  const [questions, setQuestions] = useState<Question[]>([]);
  const [topics, setTopics] = useState<Topic[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [activeCategory, setActiveCategory] = useState<string | null>(null);
  const [form, setForm] = useState({ question_text: "", option_a: "", option_b: "", option_c: "", option_d: "", correct_option: "a", difficulty: "medium", topic_id: "" });

  useEffect(() => { fetchData(); }, []);

  const fetchData = async () => {
    try {
      const [qData, tData] = await Promise.all([
        apiCall('/api/admin/questions'),
        apiCall('/api/admin/topics'),
      ]);
      setQuestions(qData.questions || []);
      setTopics(tData.topics || []);
    } catch (e) { console.error(e); }
    setLoading(false);
  };

  const resetForm = () => { setForm({ question_text: "", option_a: "", option_b: "", option_c: "", option_d: "", correct_option: "a", difficulty: "medium", topic_id: "" }); setEditId(null); };

  const handleSave = async () => {
    if (!form.question_text || !form.option_a || !form.topic_id) { toast.error("Fill required fields"); return; }
    setSaving(true);
    try {
      if (editId) {
        await apiCall(`/api/admin/questions/${editId}`, { method: 'PUT', body: JSON.stringify(form) });
        toast.success("Updated");
      } else {
        await apiCall('/api/admin/questions', { method: 'POST', body: JSON.stringify(form) });
        toast.success("Added");
      }
      setDialogOpen(false); resetForm(); fetchData();
    } catch (e: any) { toast.error(e.message); }
    setSaving(false);
  };

  const handleEdit = (q: Question) => {
    setForm({ question_text: q.question_text, option_a: q.option_a, option_b: q.option_b, option_c: q.option_c, option_d: q.option_d, correct_option: q.correct_option, difficulty: q.difficulty, topic_id: q.topic_id });
    setEditId(q.id); setDialogOpen(true);
  };

  const handleDelete = async (id: string) => {
    try {
      await apiCall(`/api/admin/questions/${id}`, { method: 'DELETE' });
      toast.success("Deleted"); fetchData();
    } catch (e: any) { toast.error(e.message); }
  };

  const filtered = activeCategory ? questions.filter(q => q.topic?.category === activeCategory) : questions;

  if (loading) return <div className="flex items-center justify-center py-20"><div className="h-8 w-8 rounded-full border-2 border-secondary border-t-transparent animate-spin" /></div>;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex gap-2">
          <Button variant={activeCategory === null ? "default" : "outline"} size="sm" onClick={() => setActiveCategory(null)}>All</Button>
          {["HTML","CSS","JavaScript"].map(cat => <Button key={cat} variant={activeCategory === cat ? "default" : "outline"} size="sm" onClick={() => setActiveCategory(cat)}>{cat}</Button>)}
        </div>
        <Button onClick={() => { resetForm(); setDialogOpen(true); }}><Plus className="h-4 w-4 mr-2" />Add Question</Button>
      </div>

      <div className="space-y-3">
        {filtered.map(q => (
          <Card key={q.id} className="shadow-card">
            <CardContent className="flex items-start justify-between py-4 gap-4">
              <div className="flex-1 min-w-0">
                <p className="font-medium text-sm mb-1">{q.question_text}</p>
                <div className="flex gap-2 flex-wrap">
                  <Badge variant="secondary" className="text-xs">{q.topic?.name}</Badge>
                  <Badge variant="outline" className="text-xs capitalize">{q.difficulty}</Badge>
                  <Badge variant="outline" className="text-xs">Correct: {q.correct_option.toUpperCase()}</Badge>
                </div>
              </div>
              <div className="flex gap-2 shrink-0">
                <Button variant="ghost" size="sm" onClick={() => handleEdit(q)}><Edit className="h-4 w-4" /></Button>
                <Button variant="ghost" size="sm" onClick={() => handleDelete(q.id)}><Trash2 className="h-4 w-4 text-destructive" /></Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader><DialogTitle>{editId ? "Edit Question" : "Add Question"}</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div><Label>Question *</Label><Textarea value={form.question_text} onChange={e => setForm({...form, question_text: e.target.value})} /></div>
            {["a","b","c","d"].map(opt => (
              <div key={opt}><Label>Option {opt.toUpperCase()} *</Label><Input value={form[`option_${opt}` as keyof typeof form] as string} onChange={e => setForm({...form, [`option_${opt}`]: e.target.value})} /></div>
            ))}
            <div className="grid grid-cols-2 gap-4">
              <div><Label>Correct Answer</Label>
                <Select value={form.correct_option} onValueChange={v => setForm({...form, correct_option: v})}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{["a","b","c","d"].map(o => <SelectItem key={o} value={o}>{o.toUpperCase()}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div><Label>Difficulty</Label>
                <Select value={form.difficulty} onValueChange={v => setForm({...form, difficulty: v})}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{["easy","medium","hard"].map(d => <SelectItem key={d} value={d}>{d}</SelectItem>)}</SelectContent>
                </Select>
              </div>
            </div>
            <div><Label>Topic *</Label>
              <Select value={form.topic_id} onValueChange={v => setForm({...form, topic_id: v})}>
                <SelectTrigger><SelectValue placeholder="Select topic" /></SelectTrigger>
                <SelectContent>{topics.map(t => <SelectItem key={t.id} value={t.id}>{t.name} ({t.category})</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="flex gap-2 justify-end">
              <Button variant="outline" onClick={() => setDialogOpen(false)}>Cancel</Button>
              <Button onClick={handleSave} disabled={saving}>{saving ? "Saving..." : "Save"}</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
