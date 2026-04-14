// app/admin/allUsers/[id]/page.tsx
"use client";

import * as React from "react";
import { useRouter, useParams } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ArrowLeft, Pencil } from "lucide-react";
import { useUsers } from "@/hooks/useUsers";
import { mapUserRole } from "@/lib/api/users";

function RoleBadge({ role }: { role: string }) {
  if (role === "admin")
    return <Badge className="bg-purple-600 text-white hover:bg-purple-600">{mapUserRole(role)}</Badge>;
  if (role === "customer_service")
    return <Badge className="bg-blue-600 text-white hover:bg-blue-600">{mapUserRole(role)}</Badge>;
  return <Badge className="bg-slate-500 text-white hover:bg-slate-500">{mapUserRole(role)}</Badge>;
}

export default function UserProfilePage() {
  const router = useRouter();
  const params = useParams<{ id: string }>();
  const userId = params?.id;
  const { users, loading, error } = useUsers();
  const user = React.useMemo(
    () => users.find((entry) => String(entry.id) === userId) ?? null,
    [userId, users]
  );

  if (loading) {
    return (
      <div className="p-6">
        <Card className="bg-white border-muted/60">
          <CardContent className="p-6 text-sm text-muted-foreground">
            Loading user...
          </CardContent>
        </Card>
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-6">
        <Card className="bg-white border-muted/60">
          <CardContent className="p-6 text-sm text-muted-foreground">{error}</CardContent>
        </Card>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="p-6">
        <Card className="bg-white border-muted/60">
          <CardContent className="p-6 text-sm text-muted-foreground">
            User not found.
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6">
      {/* Top actions */}
      <div className="flex items-center justify-between gap-3">
        <Button variant="ghost" className="gap-2" onClick={() => router.push("/admin/allUsers")}>
          <ArrowLeft className="h-4 w-4" />
          Back to users
        </Button>

        <Button
          className="gap-2 bg-orange-500 hover:bg-orange-600"
          onClick={() => router.push(`/admin/allUsers/${encodeURIComponent(user.id)}/edit`)}
        >
          <Pencil className="h-4 w-4" />
          Edit
        </Button>
      </div>

      {/* User details */}
      <Card className="bg-white border-muted/60">
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-base">User Details</CardTitle>
          <RoleBadge role={user.role} />
        </CardHeader>

        <CardContent className="space-y-4 text-sm">
          <div className="rounded-lg border p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">User ID</span>
              <span className="font-medium text-[#121826]">{user.id}</span>
            </div>

            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Username</span>
              <span className="font-medium text-[#121826]">{user.name}</span>
            </div>

            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Email</span>
              <span className="font-medium text-[#121826]">{user.email}</span>
            </div>

            {/*  Password intentionally NOT shown */}
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Password</span>
              <span className="text-muted-foreground italic">
                Hidden for security
              </span>
            </div>

            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Created</span>
              <span className="font-medium text-[#121826]">
                {new Date(user.createdAt).toLocaleString()}
              </span>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
