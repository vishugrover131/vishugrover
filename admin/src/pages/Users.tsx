import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "../lib/supabase";
import type { ProfileRow } from "../types/database";
import DataTable, { type DataTableColumn } from "../components/DataTable";
import { VerificationBadge, SuspendedBadge } from "../components/StatusBadge";
import { maskEmail, maskPhone, formatDate } from "../lib/format";

const STATUS_OPTIONS = ["all", "unverified", "pending", "verified", "rejected"];

export default function Users() {
  const navigate = useNavigate();
  const [profiles, setProfiles] = useState<ProfileRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [revealed, setRevealed] = useState<Record<string, boolean>>({});

  useEffect(() => {
    let isMounted = true;

    async function load() {
      setLoading(true);
      const { data, error: err } = await supabase
        .from("profiles")
        .select("*")
        .order("created_at", { ascending: false });

      if (!isMounted) return;
      if (err) {
        setError(err.message);
      } else {
        setProfiles(data ?? []);
      }
      setLoading(false);
    }

    load();
    return () => {
      isMounted = false;
    };
  }, []);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return profiles.filter((p) => {
      if (statusFilter !== "all" && p.verification_status !== statusFilter) {
        return false;
      }
      if (!term) return true;
      return (
        (p.full_name ?? "").toLowerCase().includes(term) ||
        (p.first_name ?? "").toLowerCase().includes(term) ||
        (p.city ?? "").toLowerCase().includes(term)
      );
    });
  }, [profiles, search, statusFilter]);

  function toggleReveal(id: string) {
    setRevealed((prev) => ({ ...prev, [id]: !prev[id] }));
  }

  const columns: DataTableColumn<ProfileRow>[] = [
    {
      key: "name",
      header: "Name",
      render: (row) => (
        <div>
          <div style={{ fontWeight: 600 }}>{row.full_name ?? "-"}</div>
          <div className="muted text-sm">{row.first_name ?? ""}</div>
        </div>
      ),
    },
    {
      key: "contact",
      header: "Contact",
      render: (row) => (
        <div>
          <div className="text-sm">
            {revealed[row.id] ? row.phone ?? "-" : maskPhone(row.phone)}
          </div>
          <div className="text-sm muted">
            {revealed[row.id] ? row.email ?? "-" : maskEmail(row.email)}
          </div>
          <button
            className="link-btn"
            onClick={(e) => {
              e.stopPropagation();
              toggleReveal(row.id);
            }}
          >
            {revealed[row.id] ? "Hide" : "Reveal"}
          </button>
        </div>
      ),
    },
    { key: "city", header: "City", render: (row) => row.city ?? "-" },
    { key: "gender", header: "Gender", render: (row) => row.gender ?? "-" },
    {
      key: "verification",
      header: "Verification",
      render: (row) => <VerificationBadge status={row.verification_status} />,
    },
    {
      key: "status",
      header: "Status",
      render: (row) => <SuspendedBadge suspended={row.is_suspended} />,
    },
    {
      key: "created",
      header: "Joined",
      render: (row) => formatDate(row.created_at),
    },
  ];

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Users</h1>
          <p className="page-subtitle">
            {filtered.length} of {profiles.length} profiles
          </p>
        </div>
      </div>

      {error && <div className="banner banner-danger">{error}</div>}

      <div className="toolbar">
        <input
          className="input"
          style={{ maxWidth: 280 }}
          placeholder="Search by name or city"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <select
          className="input"
          style={{ maxWidth: 200 }}
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
        >
          {STATUS_OPTIONS.map((opt) => (
            <option key={opt} value={opt}>
              {opt === "all" ? "All statuses" : opt}
            </option>
          ))}
        </select>
      </div>

      <DataTable
        columns={columns}
        rows={filtered}
        rowKey={(row) => row.id}
        loading={loading}
        onRowClick={(row) => navigate(`/users/${row.id}`)}
        emptyMessage="No users match your filters."
      />
    </div>
  );
}
