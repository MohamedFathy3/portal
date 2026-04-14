// app/admin/allUsers/page.tsx
"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ArrowLeft, Plus } from "lucide-react";
import { useUsers } from "@/hooks/useUsers";
import { mapUserRole } from "@/lib/api/users";

function RoleBadge({ role }: { role: string }) {
  if (role === "admin")
    return <Badge className="bg-purple-600 text-white hover:bg-purple-600">{mapUserRole(role)}</Badge>;
  if (role === "customer_service")
    return <Badge className="bg-blue-600 text-white hover:bg-blue-600">{mapUserRole(role)}</Badge>;
  return <Badge className="bg-slate-500 text-white hover:bg-slate-500">{mapUserRole(role)}</Badge>;
}

export default function AllUsersPage() {
  const router = useRouter();
  const { users, loading, error } = useUsers();

  const sorted = React.useMemo(() => {
    return [...users].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }, [users]);

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between gap-3">
        <Button variant="ghost" className="gap-2" onClick={() => router.push("/admin")}>
          <ArrowLeft className="h-4 w-4" />
          Back to dashboard
        </Button>

        <Button
          className="gap-2 bg-orange-500 hover:bg-orange-600"
          onClick={() => router.push("/admin/allUsers/addNewUser")}
        >
          <Plus className="h-4 w-4" />
          Add New User
        </Button>
      </div>

      <Card className="bg-white border-muted/60">
        <CardHeader>
          <CardTitle className="text-base">All Users</CardTitle>
        </CardHeader>

        <CardContent>
          <div className="rounded-lg border">
            <div className="grid grid-cols-12 bg-muted/40 text-[#9b9b9b] text-xs font-medium px-4 py-3">
              <div className="col-span-3">USERNAME</div>
              <div className="col-span-5">EMAIL</div>
              <div className="col-span-2">ROLE</div>
              <div className="col-span-2 text-right">CREATED</div>
            </div>

            <div className="divide-y">
              {sorted.map((u) => (
                <div
                  key={u.id}
                  className="grid grid-cols-12 items-center px-4 py-3 cursor-pointer hover:bg-muted/20"
                  onClick={() => router.push(`/admin/allUsers/${encodeURIComponent(String(u.id))}`)}
                >
                  <div className="col-span-3 text-sm font-medium text-[#121826]">{u.name}</div>
                  <div className="col-span-5 text-sm text-muted-foreground">{u.email}</div>
                  <div className="col-span-2">
                    <RoleBadge role={u.role} />
                  </div>
                  <div className="col-span-2 text-right text-xs text-muted-foreground">
                    {new Date(u.createdAt).toLocaleDateString()}
                  </div>
                </div>
              ))}

              {loading && (
                <div className="px-4 py-10 text-center text-sm text-muted-foreground">
                  Loading users...
                </div>
              )}

              {!loading && error && (
                <div className="px-4 py-10 text-center text-sm text-muted-foreground">
                  {error}
                </div>
              )}

              {!loading && !error && sorted.length === 0 && (
                <div className="px-4 py-10 text-center text-sm text-muted-foreground">
                  No users found.
                </div>
              )}
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
