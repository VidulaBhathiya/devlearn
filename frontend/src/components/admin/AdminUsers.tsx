import { useEffect, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { apiCall } from "@/integrations/supabase/client";
import { Users } from "lucide-react";

export default function AdminUsers() {
  const [users, setUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchUsers = async () => {
      try {
        const data = await apiCall('/api/admin/users');
        setUsers(data.users || []);
      } catch (e) { console.error(e); }
      setLoading(false);
    };
    fetchUsers();
  }, []);

  if (loading) return <div className="flex items-center justify-center py-20"><div className="h-8 w-8 rounded-full border-2 border-secondary border-t-transparent animate-spin" /></div>;

  return (
    <div className="space-y-3">
      {users.length === 0 ? (
        <Card><CardContent className="py-12 text-center"><Users className="h-12 w-12 text-muted-foreground mx-auto mb-4" /><p className="text-muted-foreground">No users yet</p></CardContent></Card>
      ) : (
        users.map(u => (
          <Card key={u.id} className="shadow-card">
            <CardContent className="flex items-center justify-between py-4">
              <div>
                <p className="font-medium text-sm">{u.full_name || "Unknown"}</p>
                <p className="text-xs text-muted-foreground">{new Date(u.created_at).toLocaleDateString()}</p>
              </div>
              <div className="flex items-center gap-2">
                {(u.user_roles || []).map((r: any) => (
                  <Badge key={r.role} variant={r.role === 'admin' ? 'default' : 'secondary'} className="capitalize">{r.role}</Badge>
                ))}
                <Badge variant="outline" className="text-xs">{u.has_taken_quiz ? "Quiz Done" : "No Quiz"}</Badge>
              </div>
            </CardContent>
          </Card>
        ))
      )}
    </div>
  );
}
