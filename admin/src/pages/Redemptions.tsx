import { useCallback, useEffect, useState } from "react";
import { supabase } from "../lib/supabase";
import type { CouponRedemptionRow } from "../types/database";
import DataTable, { type DataTableColumn } from "../components/DataTable";
import { RedemptionStatusBadge } from "../components/StatusBadge";
import { formatDateTime } from "../lib/format";

interface RedemptionJoined extends CouponRedemptionRow {
  coupon_code: string | null;
  discount_offer: string | null;
  restaurant_name: string | null;
  user_a_name: string | null;
  user_b_name: string | null;
}

interface RawRedemption extends CouponRedemptionRow {
  coupon: {
    code: string;
    discount_offer: string;
    restaurant: { name: string } | null;
  } | null;
  match: {
    user_a: string;
    user_b: string;
    profile_a: { first_name: string | null } | null;
    profile_b: { first_name: string | null } | null;
  } | null;
}

export default function Redemptions() {
  const [rows, setRows] = useState<RedemptionJoined[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState("all");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);

    const { data, error: err } = await supabase
      .from("coupon_redemptions")
      .select(
        `*,
         coupon:coupons(code, discount_offer, restaurant:restaurants(name)),
         match:matches(user_a, user_b,
           profile_a:profiles!matches_user_a_fkey(first_name),
           profile_b:profiles!matches_user_b_fkey(first_name))`
      )
      .order("created_at", { ascending: false });

    if (err) {
      setError(err.message);
      setLoading(false);
      return;
    }

    const mapped = ((data ?? []) as unknown as RawRedemption[]).map((r) => ({
      ...r,
      coupon_code: r.coupon?.code ?? null,
      discount_offer: r.coupon?.discount_offer ?? null,
      restaurant_name: r.coupon?.restaurant?.name ?? null,
      user_a_name: r.match?.profile_a?.first_name ?? null,
      user_b_name: r.match?.profile_b?.first_name ?? null,
    }));

    setRows(mapped);
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function markUsed(row: RedemptionJoined) {
    setError(null);
    const { error: err } = await supabase
      .from("coupon_redemptions")
      .update({ status: "used", used_at: new Date().toISOString() })
      .eq("id", row.id);

    if (err) {
      setError(err.message);
      return;
    }
    setNotice("Redemption marked as used.");
    load();
  }

  const filtered = statusFilter === "all" ? rows : rows.filter((r) => r.status === statusFilter);

  const columns: DataTableColumn<RedemptionJoined>[] = [
    { key: "coupon", header: "Coupon", render: (row) => row.coupon_code ?? "-" },
    { key: "offer", header: "Offer", render: (row) => row.discount_offer ?? "-" },
    {
      key: "restaurant",
      header: "Restaurant",
      render: (row) => row.restaurant_name ?? "-",
    },
    {
      key: "couple",
      header: "Matched couple",
      render: (row) =>
        `${row.user_a_name ?? "?"} & ${row.user_b_name ?? "?"}`,
    },
    {
      key: "status",
      header: "Status",
      render: (row) => <RedemptionStatusBadge status={row.status} />,
    },
    {
      key: "unlocked",
      header: "Unlocked",
      render: (row) => formatDateTime(row.unlocked_at),
    },
    { key: "used", header: "Used", render: (row) => formatDateTime(row.used_at) },
    {
      key: "actions",
      header: "Actions",
      render: (row) =>
        row.status === "unlocked" ? (
          <button className="btn btn-success btn-sm" onClick={() => markUsed(row)}>
            Mark used
          </button>
        ) : (
          <span className="muted text-sm">-</span>
        ),
    },
  ];

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Coupon redemptions</h1>
          <p className="page-subtitle">{filtered.length} redemptions</p>
        </div>
      </div>

      {notice && <div className="banner banner-success">{notice}</div>}
      {error && <div className="banner banner-danger">{error}</div>}

      <div className="toolbar">
        <select
          className="input"
          style={{ maxWidth: 200 }}
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
        >
          <option value="all">All statuses</option>
          <option value="locked">Locked</option>
          <option value="unlocked">Unlocked</option>
          <option value="used">Used</option>
          <option value="expired">Expired</option>
        </select>
      </div>

      <DataTable
        columns={columns}
        rows={filtered}
        rowKey={(row) => row.id}
        loading={loading}
        emptyMessage="No coupon redemptions yet."
      />
    </div>
  );
}
