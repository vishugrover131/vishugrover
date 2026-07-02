import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";
import StatCard from "../components/StatCard";
import type { Database } from "../types/database";

interface Stats {
  totalUsers: number;
  verifiedUsers: number;
  pendingVerifications: number;
  openReports: number;
  activeMatches: number;
  couponsRedeemed: number;
}

type TableName = keyof Database["public"]["Tables"];

async function countRows(
  table: TableName,
  filters?: Record<string, string | boolean>
): Promise<number> {
  let query = supabase.from(table).select("*", { count: "exact", head: true });
  if (filters) {
    for (const [key, value] of Object.entries(filters)) {
      query = query.eq(key as never, value as never);
    }
  }
  const { count, error } = await query;
  if (error) throw error;
  return count ?? 0;
}

export default function Dashboard() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;

    async function load() {
      try {
        const [
          totalUsers,
          verifiedUsers,
          pendingVerifications,
          openReports,
          activeMatches,
          couponsRedeemed,
        ] = await Promise.all([
          countRows("profiles"),
          countRows("profiles", { verification_status: "verified" }),
          countRows("verification_requests", { status: "pending" }),
          countRows("reports", { status: "open" }),
          countRows("matches", { status: "matched" }),
          countRows("coupon_redemptions", { status: "used" }),
        ]);

        if (!isMounted) return;
        setStats({
          totalUsers,
          verifiedUsers,
          pendingVerifications,
          openReports,
          activeMatches,
          couponsRedeemed,
        });
      } catch (err) {
        if (!isMounted) return;
        setError(err instanceof Error ? err.message : "Failed to load stats");
      }
    }

    load();
    return () => {
      isMounted = false;
    };
  }, []);

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Dashboard</h1>
          <p className="page-subtitle">Overview of PlayMatch activity.</p>
        </div>
      </div>

      {error && <div className="banner banner-danger">{error}</div>}

      <div className="stat-grid">
        <StatCard label="Total users" value={stats?.totalUsers ?? "-"} />
        <StatCard label="Verified users" value={stats?.verifiedUsers ?? "-"} />
        <StatCard
          label="Pending verifications"
          value={stats?.pendingVerifications ?? "-"}
        />
        <StatCard label="Open reports" value={stats?.openReports ?? "-"} />
        <StatCard label="Active matches" value={stats?.activeMatches ?? "-"} />
        <StatCard
          label="Coupons redeemed"
          value={stats?.couponsRedeemed ?? "-"}
        />
      </div>
    </div>
  );
}
