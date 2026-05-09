import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { apiCall } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Plus, Trash2 } from "lucide-react";

interface Topic { id: string; name: string; category: string; }

export default function AdminTopics() {
  const [topics, setTopics] = useState<Topic[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ name: "", category: "HTML" });

  const fetchTopics = async () => {
    try {
      const data = await apiCall('/api/admin/topics');
      setTopics(data.topics || []);
    } catch (e) { console.error(e); }
    setLoading(false);
  };

  useEffect(() => { fetchTopics(); }, []);

  const handleAdd = async () => {
    if (!form.name.trim()) return toast.error("Topic name required!");
    try {
      await apiCall('/api/admin/topics', { method: 'POST', body: JSON.stringify(form) });
      toast.success("Topic added!");
      setOpen(false);
      setForm({ name: "", category: "HTML" });
      fetchTopics();
    } catch (e) { toast.error("Failed to add topic"); }
  };

  const handleDelete = async (id: string) => {
    try {
      await apiCall(`/api/admin/topics/${id}`, { method: 'DELETE' });
      toast.success("Topic deleted!");
      fetchTopics();
    } catch (e) { toast.error("Failed to delete topic"); }
  };

  const categoryColor: any = {
    HTML: "bg-orange-100 text-orange-700",
    CSS: "bg-blue-100 text-blue-700",
    JavaScript: "bg-yellow-100 text-yellow-700"
  };

  if (loading) return <div className="flex items-center justify-center py-20"><div className="h-8 w-8 rounded-full border-2 border-secondary border-t-transparent animate-spin" /></div>;

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button onClick={() => setOpen(true)} className="gap-2">
          <Plus className="h-4 w-4" /> Add Topic
        </Button>
      </div>

      <Card className="shadow-card">
        <CardHeader><CardTitle className="font-display">Topics ({topics.length})</CardTitle></CardHeader>
        <CardContent>
          {topics.length === 0 ? (
            <p className="text-muted-foreground text-sm">No topics yet</p>
          ) : (
            <div className="space-y-2">
              {topics.map((t) => (
                <div key={t.id} className="flex items-center justify-between py-2 border-b border-border last:border-0">
                  <div className="flex items-center gap-3">
                    <Badge className={categoryColor[t.category] || "bg-gray-100 text-gray-700"}>{t.category}</Badge>
                    <span className="font-medium text-sm">{t.name}</span>
                  </div>
                  <Button variant="ghost" size="sm" onClick={() => handleDelete(t.id)} className="text-destructive hover:text-destructive">
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Add Topic</DialogTitle></DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label>Topic Name *</Label>
              <Input placeholder="e.g. HTML Tables" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} />
            </div>
            <div className="space-y-2">
              <Label>Category *</Label>
              <Select value={form.category} onValueChange={v => setForm({ ...form, category: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="HTML">HTML</SelectItem>
                  <SelectItem value="CSS">CSS</SelectItem>
                  <SelectItem value="JavaScript">JavaScript</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
              <Button onClick={handleAdd}>Save</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}