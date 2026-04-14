"use client";

import Image from "next/image";
import { Input } from "./ui/input";
import { Button } from "./ui/button";
import { User, Key } from "lucide-react";
import { useRouter } from "next/navigation";
import * as React from "react";
import { login } from "@/lib/api/auth";
import { writeSession, type Role } from "@/lib/session";

function redirectForRole(role: Role) {
  if (role === "admin") return "/admin";
  if (role === "customerService") return "/customerService";
  return "/user/track";
}

export default function AuthenticationForm() {
  const router = useRouter();
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [error, setError] = React.useState("");
  const [isLoading, setIsLoading] = React.useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setIsLoading(true);

    try {
      const result = await login(email.trim(), password);

      window.localStorage.setItem("auth_token", result.token);

      writeSession({
        userId: String(result.data.id),
        role: result.data.role,
        email: result.data.email,
        username: result.data.name,
        loginAt: new Date().toISOString(),
        token: result.token,
      });

      router.push(redirectForRole(result.data.role));
    } catch (err) {
      const message =
        err instanceof Error && err.message
          ? err.message
          : "Invalid credentials";

      console.warn("Login failed:", err);
      setError(message);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen">
      {/* Image */}
      <div className="relative hidden w-1/2 lg:block">
        <Image
          src="/login.jpg"
          alt="Logistics Background"
          fill
          className="object-cover"
          priority
        />
        <div className="absolute inset-0 bg-black/40" />
        <div className="absolute bottom-20 left-10 right-10 z-10">
          <p className="text-white text-center text-2xl font-normal">
            Streamline your logistics operations with real-time tracking and
            comprehensive fleet management.
          </p>
        </div>
      </div>

      {/* Form */}
      <div className="flex w-full lg:w-1/2 items-center justify-center px-6">
        <form className="flex w-full max-w-sm flex-col gap-4" onSubmit={handleSubmit}>
          <h3 className="text-[32px] font-bold text-center text-[#37384e]">
            Welcome Back
          </h3>

          <p className="text-[16px] font-medium text-center text-[#9aa0b3]">
            Enter your credentials to access your dashboard
          </p>
          <label className="text-sm font-medium text-[#37384e]">Email</label>
          <div className="relative">
            <User className="absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-[#9aa0b3]" />
            <Input
              type="text"
              placeholder="Email"
              required
              className="h-12 pl-10"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <label className="text-sm font-medium text-[#37384e]">Password</label>
          <div className="relative">
            <Key className="absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-[#9aa0b3]" />
            <Input
              type="password"
              placeholder="Password"
              required
              className="h-12 pl-10"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>

          {error ? (
            <p className="text-sm text-red-500" role="alert">
              {error}
            </p>
          ) : null}

          <span className="flex justify-end text-[14px] font-medium text-[#f26d21] cursor-pointer">
            Forgot Password?
          </span>

          <Button
            type="submit"
            className="mt-4 bg-[#f26d21] hover:bg-[#f26d21]/60 font-bold text-xl"
            size="xl"
            disabled={isLoading}
          >
            {isLoading ? "Logging In..." : "Log In"}
          </Button>

          <p className="text-center text-[14px] font-medium text-[#9aa0b3]">
            Do not have an account?{" "}
            <span className="text-[#f26d21] cursor-pointer">Request Access</span>
          </p>
        </form>
      </div>
    </div>
  );
}
