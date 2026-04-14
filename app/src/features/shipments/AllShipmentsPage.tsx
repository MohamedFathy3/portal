"use client";

import * as React from "react";
import CountCards from "@/components/PFSuser/countCards";
import AllShipmentsTable from "@/components/PFSuser/shipments";
import { getScopeFromSession, type Scope } from "@/lib/session";

export default function AllShipments() {
  const [scope, setScope] = React.useState<Scope>(getScopeFromSession);

  React.useEffect(() => {
    const syncScope = () => setScope(getScopeFromSession());

    syncScope();
    window.addEventListener("session-changed", syncScope);

    return () => {
      window.removeEventListener("session-changed", syncScope);
    };
  }, []);

  return (
    <div className="flex">
      <div className="flex w-full justify-center">
        <div className="w-full max-w-7xl m-4 flex flex-col gap-6">
          <CountCards scope={scope} />
          <AllShipmentsTable scope={scope} />
        </div>
      </div>
    </div>
  );
}
