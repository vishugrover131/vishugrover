import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "../lib/supabase";
import { useAuth } from "../context/AuthContext";
import type { VerificationRequestRow } from "../types/database";
import ConfirmDialog from "../components/ConfirmDialog";
import { formatDateTime } from "../lib/format";

interface VerificationRow extends VerificationRequestRow {
  first_name: string | null;
  city: string | null;
}

const SIGNED_URL_TTL_SECONDS = 60 * 10;

export default function Verifications() {
  const { session } = useAuth();
  const [rows, setRows] = useState<VerificationRow[]>([]);
  const [signedUrls, setSignedUrls] = useState<
    Record<string, { doc: string | null; selfie: string | null }>
  >({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [rejectTarget, setRejectTarget] = useState<VerificationRow | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);

    const { data, error: err } = await supabase
      .from("verification_requests")
      .select("*, profile:profiles!verification_requests_profile_id_fkey(first_name, city)")
      .eq("status", "pending")
      .order("created_at", { ascending: true });

    if (err) {
      setError(err.message);
      setLoading(false);
      return;
    }

    const mapped = ((data ?? []) as unknown as (VerificationRequestRow & {
      profile: { first_name: string | null; city: string | null } | null;
    })[]).map((r) => ({
      ...r,
      first_name: r.profile?.first_name ?? null,
      city: r.profile?.city ?? null,
    }));

    setRows(mapped);
    setLoading(false);

    const urlEntries = await Promise.all(
      mapped.map(async (r) => {
        const [docRes, selfieRes] = await Promise.all([
          supabase.storage
            .from("verification-docs")
            .createSignedUrl(r.id_document_url, SIGNED_URL_TTL_SECONDS),
          supabase.storage
            .from("verification-docs")
            .createSignedUrl(r.selfie_url, SIGNED_URL_TTL_SECONDS),
        ]);
        return [
          r.id,
          {
            doc: docRes.data?.signedUrl ?? null,
            selfie: selfieRes.data?.signedUrl ?? null,
          },
        ] as const;
      })
    );
    setSignedUrls(Object.fromEntries(urlEntries));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function handleApprove(row: VerificationRow) {
    if (!session) return;
    setError(null);
    const now = new Date().toISOString();

    const { error: vErr } = await supabase
      .from("verification_requests")
      .update({ status: "verified", reviewed_by: session.user.id, reviewed_at: now })
      .eq("id", row.id);
    if (vErr) {
      setError(vErr.message);
      return;
    }

    const { error: pErr } = await supabase
      .from("profiles")
      .update({ verification_status: "verified" })
      .eq("id", row.profile_id);
    if (pErr) {
      setError(pErr.message);
      return;
    }

    setNotice(`Approved verification for ${row.first_name ?? row.profile_id}.`);
    load();
  }

  async function handleReject(reason?: string) {
    if (!session || !rejectTarget) return;
    setError(null);
    const now = new Date().toISOString();

    const { error: vErr } = await supabase
      .from("verification_requests")
      .update({
        status: "rejected",
        reviewer_notes: reason ?? null,
        reviewed_by: session.user.id,
        reviewed_at: now,
      })
      .eq("id", rejectTarget.id);
    if (vErr) {
      setError(vErr.message);
      return;
    }

    const { error: pErr } = await supabase
      .from("profiles")
      .update({ verification_status: "rejected" })
      .eq("id", rejectTarget.profile_id);
    if (pErr) {
      setError(pErr.message);
      return;
    }

    setNotice(`Rejected verification for ${rejectTarget.first_name ?? rejectTarget.profile_id}.`);
    setRejectTarget(null);
    load();
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Verifications queue</h1>
          <p className="page-subtitle">{rows.length} pending requests</p>
        </div>
      </div>

      {notice && <div className="banner banner-success">{notice}</div>}
      {error && <div className="banner banner-danger">{error}</div>}

      {loading && <p className="muted">Loading...</p>}
      {!loading && rows.length === 0 && (
        <div className="card">
          <p className="muted text-sm">No pending verification requests.</p>
        </div>
      )}

      {rows.map((row) => (
        <div className="card" key={row.id}>
          <div className="flex-between">
            <div>
              <h2 className="card-title" style={{ marginBottom: 4 }}>
                <Link to={`/users/${row.profile_id}`}>
                  {row.first_name ?? row.profile_id}
                </Link>
              </h2>
              <p className="muted text-sm">
                {row.city ?? "Unknown city"} &middot; submitted{" "}
                {formatDateTime(row.created_at)}
              </p>
            </div>
            <div className="gap-8">
              <button className="btn btn-success" onClick={() => handleApprove(row)}>
                Approve
              </button>
              <button className="btn btn-danger" onClick={() => setRejectTarget(row)}>
                Reject
              </button>
            </div>
          </div>

          <div className="photo-grid" style={{ marginTop: 16 }}>
            <div>
              <div className="detail-field-label">ID document</div>
              {signedUrls[row.id]?.doc ? (
                <img
                  className="photo-thumb"
                  src={signedUrls[row.id]!.doc!}
                  alt="ID document"
                />
              ) : (
                <div className="photo-thumb muted text-sm">Loading preview...</div>
              )}
            </div>
            <div>
              <div className="detail-field-label">Selfie</div>
              {signedUrls[row.id]?.selfie ? (
                <img
                  className="photo-thumb"
                  src={signedUrls[row.id]!.selfie!}
                  alt="Selfie"
                />
              ) : (
                <div className="photo-thumb muted text-sm">Loading preview...</div>
              )}
            </div>
          </div>
        </div>
      ))}

      {rejectTarget && (
        <ConfirmDialog
          title="Reject verification"
          message={`Provide reviewer notes for rejecting ${rejectTarget.first_name ?? rejectTarget.profile_id}.`}
          confirmLabel="Reject"
          danger
          requireReason
          reasonLabel="Reviewer notes"
          onConfirm={(reason) => handleReject(reason)}
          onCancel={() => setRejectTarget(null)}
        />
      )}
    </div>
  );
}
