import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "../lib/supabase";
import { useAuth } from "../context/AuthContext";
import type { ReportRow } from "../types/database";
import DataTable, { type DataTableColumn } from "../components/DataTable";
import { ReportStatusBadge } from "../components/StatusBadge";
import ConfirmDialog from "../components/ConfirmDialog";
import { formatDateTime } from "../lib/format";

interface ReportWithNames extends ReportRow {
  reporter_name: string | null;
  reported_name: string | null;
}

export default function Reports() {
  const { session } = useAuth();
  const [reports, setReports] = useState<ReportWithNames[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState("open");
  const [actionTarget, setActionTarget] = useState<ReportWithNames | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);

    const { data, error: err } = await supabase
      .from("reports")
      .select(
        "*, reporter:profiles!reports_reporter_id_fkey(first_name), reported:profiles!reports_reported_id_fkey(first_name)"
      )
      .order("created_at", { ascending: false });

    if (err) {
      setError(err.message);
      setLoading(false);
      return;
    }

    const mapped = ((data ?? []) as unknown as (ReportRow & {
      reporter: { first_name: string | null } | null;
      reported: { first_name: string | null } | null;
    })[]).map((r) => ({
      ...r,
      reporter_name: r.reporter?.first_name ?? null,
      reported_name: r.reported?.first_name ?? null,
    }));

    setReports(mapped);
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function updateStatus(report: ReportWithNames, status: ReportRow["status"]) {
    if (!session) return;
    setError(null);

    const { error: err } = await supabase
      .from("reports")
      .update({
        status,
        reviewed_by: session.user.id,
        reviewed_at: new Date().toISOString(),
      })
      .eq("id", report.id);

    if (err) {
      setError(err.message);
      return;
    }
    setNotice(`Report marked as ${status}.`);
    load();
  }

  async function handleActionAndSuspend(reason?: string) {
    if (!actionTarget || !session) return;
    setError(null);

    const { error: sErr } = await supabase
      .from("profiles")
      .update({ is_suspended: true, suspension_reason: reason ?? null })
      .eq("id", actionTarget.reported_id);

    if (sErr) {
      setError(sErr.message);
      return;
    }

    const { error: rErr } = await supabase
      .from("reports")
      .update({
        status: "actioned",
        reviewed_by: session.user.id,
        reviewed_at: new Date().toISOString(),
      })
      .eq("id", actionTarget.id);

    if (rErr) {
      setError(rErr.message);
      return;
    }

    setActionTarget(null);
    setNotice("Report actioned and reported user suspended.");
    load();
  }

  const filtered =
    statusFilter === "all" ? reports : reports.filter((r) => r.status === statusFilter);

  const columns: DataTableColumn<ReportWithNames>[] = [
    {
      key: "reporter",
      header: "Reporter",
      render: (row) => (
        <Link to={`/users/${row.reporter_id}`}>
          {row.reporter_name ?? row.reporter_id}
        </Link>
      ),
    },
    {
      key: "reported",
      header: "Reported user",
      render: (row) => (
        <Link to={`/users/${row.reported_id}`}>
          {row.reported_name ?? row.reported_id}
        </Link>
      ),
    },
    { key: "reason", header: "Reason", render: (row) => row.reason },
    {
      key: "details",
      header: "Details",
      render: (row) => (
        <span className="text-sm muted">{row.details ?? "-"}</span>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (row) => <ReportStatusBadge status={row.status} />,
    },
    { key: "created", header: "Filed", render: (row) => formatDateTime(row.created_at) },
    {
      key: "actions",
      header: "Actions",
      render: (row) => (
        <div className="gap-8">
          {row.status !== "reviewed" && (
            <button
              className="btn btn-outline btn-sm"
              onClick={() => updateStatus(row, "reviewed")}
            >
              Mark reviewed
            </button>
          )}
          {row.status !== "actioned" && (
            <button
              className="btn btn-danger btn-sm"
              onClick={() => setActionTarget(row)}
            >
              Action + suspend
            </button>
          )}
          {row.status !== "dismissed" && (
            <button
              className="btn btn-outline btn-sm"
              onClick={() => updateStatus(row, "dismissed")}
            >
              Dismiss
            </button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Reports</h1>
          <p className="page-subtitle">{filtered.length} reports</p>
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
          <option value="open">Open</option>
          <option value="reviewed">Reviewed</option>
          <option value="actioned">Actioned</option>
          <option value="dismissed">Dismissed</option>
        </select>
      </div>

      <DataTable
        columns={columns}
        rows={filtered}
        rowKey={(row) => row.id}
        loading={loading}
        emptyMessage="No reports found."
      />

      {actionTarget && (
        <ConfirmDialog
          title="Action report and suspend user"
          message={`This will suspend ${
            actionTarget.reported_name ?? actionTarget.reported_id
          } and mark the report as actioned.`}
          confirmLabel="Action + suspend"
          danger
          requireReason
          reasonLabel="Suspension reason"
          onConfirm={(reason) => handleActionAndSuspend(reason)}
          onCancel={() => setActionTarget(null)}
        />
      )}
    </div>
  );
}
