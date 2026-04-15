"use client";

import * as React from "react";
import AdminUsersPanel from "@/components/PFSuser/AdminUsersPanel";
import { ChartBar } from "@/components/PFSuser/barChart";
import CountCards from "@/components/PFSuser/countCards";
import LatestShipments from "@/components/PFSuser/latestShipments";
import { getScopeFromSession, readSession } from "@/lib/session";

type Scope = "all" | "mine";

export default function Dashboard() {
  const [scope, setScope] = React.useState<Scope>(getScopeFromSession);
  const [isAdmin, setIsAdmin] = React.useState(false);

  React.useEffect(() => {
    const syncSessionState = () => {
      const session = readSession();
      const role = session?.role;

      setIsAdmin(role === "admin");
      setScope(getScopeFromSession());
    };

    syncSessionState();
    window.addEventListener("session-changed", syncSessionState);

    return () => {
      window.removeEventListener("session-changed", syncSessionState);
    };
  }, []);

  return (
    <div className="flex">
      {/* Main content area */}
      <div className="flex w-full justify-center">
        <div className="w-full max-w-7xl m-4 flex flex-col gap-6">
          {isAdmin && <AdminUsersPanel />}

          <CountCards scope={scope} />
          <div className="bg-white p-6 w-full">
            <ChartBar scope={scope} />
          </div>
          <LatestShipments />
        </div>
      </div>
    </div>
  );
}
