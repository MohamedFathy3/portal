"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { usePageTitle } from "@/hooks/usePageTitle";
import { clearSession, readSession } from "@/lib/session";

interface NavbarProps {
  userName?: string;
  role?: string;
  avatarUrl?: string;
  title?: string;
  titleOverride?: string;
}

function formatRole(role?: string) {
  if (role === "customerService") return "Customer Service";
  if (role === "admin") return "Admin";
  if (role === "user") return "User";
  return role ?? "";
}

export default function Navbar({
  userName,
  role,
  avatarUrl,
  title,
  titleOverride,
}: NavbarProps): import("react/jsx-runtime").JSX.Element {
  const [open, setOpen] = useState(false);
  const [sessionUser, setSessionUser] = useState(() => readSession());
  const router = useRouter();

  const autoTitle = usePageTitle();
  const resolvedTitle = titleOverride ?? title ?? autoTitle;

  useEffect(() => {
    const syncSession = () => {
      setSessionUser(readSession());
    };

    syncSession();
    window.addEventListener("session-changed", syncSession);

    return () => {
      window.removeEventListener("session-changed", syncSession);
    };
  }, []);

  const resolvedUserName = useMemo(() => {
    const sessionName = sessionUser?.username?.trim();
    const propName = userName?.trim();
    return sessionName || propName || "Guest";
  }, [sessionUser, userName]);

  const resolvedRole = useMemo(() => {
    const sessionRole = formatRole(sessionUser?.role);
    const propRole = role?.trim();
    return sessionRole || propRole || "";
  }, [role, sessionUser]);

  const handleLogout = () => {
    clearSession();

    router.replace("/");
    setOpen(false);
  };

  const profileImage =
    avatarUrl && avatarUrl.trim() !== "" ? avatarUrl : "/profile.png";

  return (
    <nav className="h-20 bg-white border-b flex items-center justify-between px-6">
      <h1 className="text-xl font-semibold">{resolvedTitle}</h1>

      <div className="relative">
        <button
          onClick={() => setOpen(!open)}
          className="flex items-center gap-3 bg-white px-4 py-2 rounded-lg hover:bg-gray-100 transition"
        >
          <div className="text-left pr-4">
            <p className="text-md font-semibold leading-tight">{resolvedUserName}</p>
            <p className="text-xs text-gray-600 leading-tight">{resolvedRole}</p>
          </div>

          <Image
            src={profileImage}
            alt="Profile"
            width={40}
            height={40}
            className="rounded-full object-cover"
            priority
          />
        </button>

        {open && (
          <div className="absolute right-0 mt-2 w-32 bg-white border rounded-lg shadow-md z-50">
            <button
              onClick={handleLogout}
              className="w-full text-left px-4 py-2 text-sm hover:bg-gray-100 rounded-lg"
            >
              Logout
            </button>
          </div>
        )}
      </div>
    </nav>
  );
}
