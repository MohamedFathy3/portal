// app/admin/allUsers/addNewUser/page.tsx
"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ArrowLeft, Save } from "lucide-react";
import { useCreateUser } from "@/hooks/useCreateUser";
import { showError } from "@/lib/utils/showError";
import { showSuccess } from "@/lib/utils/showSuccess";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

type Role = "admin" | "customer_service" | "user";

export default function AddNewUserPage() {
  const router = useRouter();
  const { createUser, loading, error } = useCreateUser();

  const [email, setEmail] = React.useState("");
  const [name, setName] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [role, setRole] = React.useState<Role>("customer_service");

  const formIsValid =
    email.trim().includes("@") &&
    name.trim().length >= 3 &&
    password.trim().length >= 6;

  const handleSave = async () => {
    if (!formIsValid) return;

    try {
      await createUser({
        name: name.trim(),
        email: email.trim(),
        password: password.trim(),
        role,
      });

      showSuccess("User created successfully");
      router.push("/admin/allUsers");
    } catch (err) {
      showError(err instanceof Error ? err.message : undefined);
    }
  };

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between gap-3">
        <Button variant="ghost" className="gap-2" onClick={() => router.push("/admin/allUsers")}>
          <ArrowLeft className="h-4 w-4" />
          Back to users
        </Button>

        <Button
          className="gap-2 bg-orange-500 hover:bg-orange-600"
          onClick={handleSave}
          disabled={!formIsValid || loading}
        >
          <Save className="h-4 w-4" />
          {loading ? "Saving..." : "Save"}
        </Button>
      </div>

      <Card className="bg-white border-muted/60">
        <CardHeader>
          <CardTitle className="text-base">Add New User</CardTitle>
        </CardHeader>

        <CardContent className="space-y-6">
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            <div className="space-y-2">
              <Label>Username</Label>
              <Input
                placeholder="Enter username"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>

            <div className="space-y-2">
              <Label>Email</Label>
              <Input
                type="email"
                placeholder="name@company.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>

            <div className="space-y-2">
              <Label>Password</Label>
              <Input
                type="password"
                placeholder="Min 6 characters"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>

            <div className="space-y-2">
              <Label>Role</Label>
              <Select value={role} onValueChange={(v) => setRole(v as Role)}>
                <SelectTrigger>
                  <SelectValue placeholder="Select role" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="admin">Admin</SelectItem>
                  <SelectItem value="customer_service">Customer Service</SelectItem>
                  <SelectItem value="user">User (Tracking)</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {error ? <div className="text-sm text-muted-foreground">{error}</div> : null}
        </CardContent>
      </Card>
    </div>
  );
}
