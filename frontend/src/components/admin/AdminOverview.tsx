import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { apiCall } from "@/integrations/supabase/client";
import { Users, FileQuestion, Library, TrendingUp, Code2, Palette, Server } from "lucide-react";

export default function AdminOverview() {
  const [stats, setStats] = useState({ users: 0, questions: 0, resources: 0, attempts: 0 });
  const [recentUsers, setRecentUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchStats = async () => {
      try {
        const data = await apiCall('/api/admin/overview');
        setStats(data.stats || { users: 0, questions: 0, resources: 0, attempts: 0 });
        setRecentUsers(data.recentUsers || []);
      } catch (e) { console.error(e); }
      setLoading(false);
    };
    fetchStats();
  }, []);

  if (loading) return <div className="flex items-center justify-center py-20"><div className="h-8 w-8 rounded-full border-2 border-secondary border-t-transparent animate-spin" /></div>;

  const statCards = [
    { title: "Total Users", value: stats.users, icon: Users, color: "text-blue-500" },
    { title: "Quiz Questions", value: stats.questions, icon: FileQuestion, color: "text-orange-500" },
    { title: "Resources", value: stats.resources, icon: Library, color: "text-green-500" },
    { title: "Quiz Attempts", value: stats.attempts, icon: TrendingUp, color: "text-purple-500" },
  ];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {statCards.map((s) => (
          <Card key={s.title} className="shadow-card">
            <CardContent className="pt-6">
              <div className="flex items-center gap-3">
                <s.icon className={`h-8 w-8 ${s.color}`} />
                <div>
                  <p className="text-2xl font-bold">{s.value}</p>
                  <p className="text-xs text-muted-foreground">{s.title}</p>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card className="shadow-card">
        <CardHeader><CardTitle className="font-display">Recent Users</CardTitle></CardHeader>
        <CardContent>
          {recentUsers.length === 0 ? (
            <p className="text-muted-foreground text-sm">No users yet</p>
          ) : (
            <div className="space-y-2">
              {recentUsers.map((u: any) => (
                <div key={u.id} className="flex items-center justify-between py-2 border-b border-border last:border-0">
                  <span className="font-medium text-sm">{u.full_name || "Unknown"}</span>
                  <span className="text-xs text-muted-foreground">{new Date(u.created_at).toLocaleDateString()}</span>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
