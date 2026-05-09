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
import { Plus, Trash2, Edit, ExternalLink, Code2, Palette, Server } from "lucide-react";

interface Topic { id: string; name: string; category: string; }
interface Resource { id: string; title: string; description: string | null; url: string; resource_type: string; topic_id: string; estimated_minutes: number; topic?: Topic; }

const categoryConfig: Record<string, { icon: any; gradient: string; border: string }> = {
  HTML: { icon: Code2, gradient: "from-orange-500 to-red-500", border: "border-orange-500/30" },
  CSS: { icon: Palette, gradient: "from-blue-500 to-cyan-500", border: "border-blue-500/30" },
  javascript: { icon: Server, gradient: "from-violet-500 to-purple-500", border: "border-violet-500/30" },
};

export default function AdminResources() {
  const [resources, setResources] = useState<Resource[]>([]);
  const [topics, setTopics] = useState<Topic[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [activeCategory, setActiveCategory] = useState<string | null>(null);
  const [form, setForm] = useState({ title: "", description: "", url: "", resource_type: "video", topic_id: "", estimated_minutes: 30 });

  useEffect(() => { fetchData(); }, []);

  const fetchData = async () => {
    try {
      const [resData, topicsData] = await Promise.all([
        apiCall('/api/admin/resources'),
        apiCall('/api/admin/topics'),
      ]);
      setResources(resData.resources || []);
      setTopics(topicsData.topics || []);
    } catch (e) { console.error(e); }
    setLoading(false);
  };

  const resetForm = () => { setForm({ title: "", description: "", url: "", resource_type: "video", topic_id: "", estimated_minutes: 30 }); setEditId(null); };

  const handleSave = async () => {
    if (!form.title || !form.url || !form.topic_id) { toast.error("Fill required fields"); return; }
    setSaving(true);
    try {
      if (editId) {
        await apiCall(`/api/admin/resources/${editId}`, { method: 'PUT', body: JSON.stringify(form) });
        toast.success("Updated");
      } else {
        await apiCall('/api/admin/resources', { method: 'POST', body: JSON.stringify(form) });
        toast.success("Added");
      }
      setDialogOpen(false); resetForm(); fetchData();
    } catch (e: any) { toast.error(e.message); }
    setSaving(false);
  };

  const handleEdit = (r: Resource) => {
    setForm({ title: r.title, description: r.description || "", url: r.url, resource_type: r.resource_type, topic_id: r.topic_id, estimated_minutes: r.estimated_minutes ?? 30 });
    setEditId(r.id); setDialogOpen(true);
  };

  const handleDelete = async (id: string) => {
    try {
      await apiCall(`/api/admin/resources/${id}`, { method: 'DELETE' });
      toast.success("Deleted"); fetchData();
    } catch (e: any) { toast.error(e.message); }
  };

  const categories = ["HTML", "CSS", "JavaScript"];
  const filteredResources = activeCategory ? resources.filter(r => r.topic?.category === activeCategory) : resources;

  if (loading) return <div className="flex items-center justify-center py-20"><div className="h-8 w-8 rounded-full border-2 border-secondary border-t-transparent animate-spin" /></div>;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex gap-2">
          <Button variant={activeCategory === null ? "default" : "outline"} size="sm" onClick={() => setActiveCategory(null)}>All</Button>
          {categories.map(cat => <Button key={cat} variant={activeCategory === cat ? "default" : "outline"} size="sm" onClick={() => setActiveCategory(cat)}>{cat}</Button>)}
        </div>
        <Button onClick={() => { resetForm(); setDialogOpen(true); }}><Plus className="h-4 w-4 mr-2" />Add Resource</Button>
      </div>

      <div className="grid gap-3">
        {filteredResources.map(r => (
          <Card key={r.id} className="shadow-card">
            <CardContent className="flex items-center justify-between py-4">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-medium text-sm">{r.title}</span>
                  <Badge variant="outline" className="text-xs capitalize">{r.resource_type}</Badge>
                  <Badge variant="secondary" className="text-xs">{r.topic?.name}</Badge>
                  <Badge variant="outline" className="text-xs">{r.estimated_minutes}min</Badge>
                </div>
                {r.description && <p className="text-xs text-muted-foreground mt-1 truncate">{r.description}</p>}
              </div>
              <div className="flex items-center gap-2 ml-4">
                <Button variant="ghost" size="sm" onClick={() => window.open(r.url, '_blank')}><ExternalLink className="h-4 w-4" /></Button>
                <Button variant="ghost" size="sm" onClick={() => handleEdit(r)}><Edit className="h-4 w-4" /></Button>
                <Button variant="ghost" size="sm" onClick={() => handleDelete(r.id)}><Trash2 className="h-4 w-4 text-destructive" /></Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>{editId ? "Edit Resource" : "Add Resource"}</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div><Label>Title *</Label><Input value={form.title} onChange={e => setForm({...form, title: e.target.value})} /></div>
            <div><Label>URL *</Label><Input value={form.url} onChange={e => setForm({...form, url: e.target.value})} placeholder="https://" /></div>
            <div><Label>Description</Label><Textarea value={form.description} onChange={e => setForm({...form, description: e.target.value})} /></div>
            <div><Label>Type</Label>
              <Select value={form.resource_type} onValueChange={v => setForm({...form, resource_type: v})}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {["video","document","tutorial","article"].map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div><Label>Topic *</Label>
              <Select value={form.topic_id} onValueChange={v => setForm({...form, topic_id: v})}>
                <SelectTrigger><SelectValue placeholder="Select topic" /></SelectTrigger>
                <SelectContent>{topics.map(t => <SelectItem key={t.id} value={t.id}>{t.name} ({t.category})</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div><Label>Estimated Minutes</Label><Input type="number" min="5" value={form.estimated_minutes} onChange={e => setForm({...form, estimated_minutes: parseInt(e.target.value)})} /></div>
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
