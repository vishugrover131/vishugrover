import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "../lib/supabase";
import type { BlockRow } from "../types/database";
import DataTable, { type DataTableColumn } from "../components/DataTable";
import { formatDateTime } from "../lib/format";

interface BlockWithNames extends BlockRow {
  blocker_name: string | null;
  blocked_name: string | null;
}

export default function Blocks() {
  const [blocks, setBlocks] = useState<BlockWithNames[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;

    async function load() {
      setLoading(true);
      const { data, error: err } = await supabase
        .from("blocks")
        .select(
          "*, blocker:profiles!blocks_blocker_id_fkey(first_name), blocked:profiles!blocks_blocked_id_fkey(first_name)"
        )
        .order("created_at", { ascending: false });

      if (!isMounted) return;
      if (err) {
        setError(err.message);
        setLoading(false);
        return;
      }

      const mapped = ((data ?? []) as unknown as (BlockRow & {
        blocker: { first_name: string | null } | null;
        blocked: { first_name: string | null } | null;
      })[]).map((b) => ({
        ...b,
        blocker_name: b.blocker?.first_name ?? null,
        blocked_name: b.blocked?.first_name ?? null,
      }));

      setBlocks(mapped);
      setLoading(false);
    }

    load();
    return () => {
      isMounted = false;
    };
  }, []);

  const columns: DataTableColumn<BlockWithNames>[] = [
    {
      key: "blocker",
      header: "Blocker",
      render: (row) => (
        <Link to={`/users/${row.blocker_id}`}>{row.blocker_name ?? row.blocker_id}</Link>
      ),
    },
    {
      key: "blocked",
      header: "Blocked user",
      render: (row) => (
        <Link to={`/users/${row.blocked_id}`}>{row.blocked_name ?? row.blocked_id}</Link>
      ),
    },
    { key: "created", header: "Blocked on", render: (row) => formatDateTime(row.created_at) },
  ];

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Blocks</h1>
          <p className="page-subtitle">
            {blocks.length} block relationships (read-only visibility)
          </p>
        </div>
      </div>

      {error && <div className="banner banner-danger">{error}</div>}

      <DataTable
        columns={columns}
        rows={blocks}
        rowKey={(row) => row.id}
        loading={loading}
        emptyMessage="No blocks recorded."
      />
    </div>
  );
}
