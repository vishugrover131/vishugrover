import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { supabase } from "../lib/supabase";
import { useAuth } from "../context/AuthContext";
import type {
  ProfilePhotoRow,
  ProfileRow,
  ReportRow,
  VerificationRequestRow,
} from "../types/database";
import { VerificationBadge, ReportStatusBadge } from "../components/StatusBadge";
import ConfirmDialog from "../components/ConfirmDialog";
import { formatDate, formatDateTime } from "../lib/format";

interface ReportWithReporter extends ReportRow {
  reporter_name: string | null;
}

export default function UserDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { session } = useAuth();

  const [profile, setProfile] = useState<ProfileRow | null>(null);
  const [photos, setPhotos] = useState<ProfilePhotoRow[]>([]);
  const [pendingVerification, setPendingVerification] =
    useState<VerificationRequestRow | null>(null);
  const [reports, setReports] = useState<ReportWithReporter[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [showRejectDialog, setShowRejectDialog] = useState(false);
  const [showSuspendDialog, setShowSuspendDialog] = useState(false);

  const load = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError(null);

    const [profileRes, photosRes, verificationRes, reportsRes] =
      await Promise.all([
        supabase.from("profiles").select("*").eq("id", id).maybeSingle(),
        supabase
          .from("profile_photos")
          .select("*")
          .eq("profile_id", id)
          .order("position", { ascending: true }),
        supabase
          .from("verification_requests")
          .select("*")
          .eq("profile_id", id)
          .eq("status", "pending")
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle(),
        supabase
          .from("reports")
          .select("*, reporter:profiles!reports_reporter_id_fkey(first_name)")
          .eq("reported_id", id)
          .order("created_at", { ascending: false }),
      ]);

    if (profileRes.error) {
      setError(profileRes.error.message);
      setLoading(false);
      return;
    }
    setProfile(profileRes.data);
    setPhotos(photosRes.data ?? []);
    setPendingVerification(verificationRes.data ?? null);

    if (reportsRes.error) {
      setError(reportsRes.error.message);
    } else {
      const rows = (reportsRes.data ?? []) as unknown as (ReportRow & {
        reporter: { first_name: string | null } | null;
      })[];
      setReports(
        rows.map((r) => ({ ...r, reporter_name: r.reporter?.first_name ?? null }))
      );
    }

    setLoading(false);
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  async function handleApproveVerification() {
    if (!id || !pendingVerification || !session) return;
    setNotice(null);
    setError(null);
    const now = new Date().toISOString();

    const { error: vErr } = await supabase
      .from("verification_requests")
      .update({
        status: "verified",
        reviewed_by: session.user.id,
        reviewed_at: now,
      })
      .eq("id", pendingVerification.id);

    if (vErr) {
      setError(vErr.message);
      return;
    }

    const { error: pErr } = await supabase
      .from("profiles")
      .update({ verification_status: "verified" })
      .eq("id", id);

    if (pErr) {
      setError(pErr.message);
      return;
    }

    setNotice("Verification approved.");
    load();
  }

  async function handleRejectVerification(reason?: string) {
    if (!id || !pendingVerification || !session) return;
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
      .eq("id", pendingVerification.id);

    if (vErr) {
      setError(vErr.message);
      return;
    }

    const { error: pErr } = await supabase
      .from("profiles")
      .update({ verification_status: "rejected" })
      .eq("id", id);

    if (pErr) {
      setError(pErr.message);
      return;
    }

    setShowRejectDialog(false);
    setNotice("Verification rejected.");
    load();
  }

  async function handleToggleSuspend(reason?: string) {
    if (!id || !profile) return;
    setError(null);

    const nextSuspended = !profile.is_suspended;
    const { error: pErr } = await supabase
      .from("profiles")
      .update({
        is_suspended: nextSuspended,
        suspension_reason: nextSuspended ? reason ?? null : null,
      })
      .eq("id", id);

    if (pErr) {
      setError(pErr.message);
      return;
    }

    setShowSuspendDialog(false);
    setNotice(nextSuspended ? "User suspended." : "User unsuspended.");
    load();
  }

  if (loading) return <div className="muted">Loading...</div>;
  if (error && !profile) return <div className="banner banner-danger">{error}</div>;
  if (!profile) return <div className="banner banner-danger">User not found.</div>;

  return (
    <div>
      <Link to="/users" className="back-link">
        &larr; Back to users
      </Link>

      <div className="page-header">
        <div>
          <h1 className="page-title">{profile.full_name ?? profile.first_name ?? "Unnamed user"}</h1>
          <p className="page-subtitle">Joined {formatDate(profile.created_at)}</p>
        </div>
        <div className="gap-8">
          <VerificationBadge status={profile.verification_status} />
        </div>
      </div>

      {notice && <div className="banner banner-success">{notice}</div>}
      {error && <div className="banner banner-danger">{error}</div>}

      <div className="card">
        <h2 className="card-title">Profile</h2>
        <div className="detail-grid">
          <Field label="Full name" value={profile.full_name} />
          <Field label="First name (public)" value={profile.first_name} />
          <Field label="Phone" value={profile.phone} />
          <Field label="Email" value={profile.email} />
          <Field label="Date of birth" value={formatDate(profile.date_of_birth)} />
          <Field label="Gender" value={profile.gender} />
          <Field label="City" value={profile.city} />
          <Field label="Dating intent" value={profile.dating_intent} />
          <Field label="Interests" value={profile.interests.join(", ") || "-"} />
          <Field
            label="Food preferences"
            value={profile.food_preferences.join(", ") || "-"}
          />
          <Field label="Onboarding complete" value={profile.onboarding_complete ? "Yes" : "No"} />
          <Field label="Blocked by admin" value={profile.is_blocked_by_admin ? "Yes" : "No"} />
        </div>
        {profile.bio && (
          <div style={{ marginTop: 16 }}>
            <div className="detail-field-label">Bio</div>
            <div className="detail-field-value">{profile.bio}</div>
          </div>
        )}
      </div>

      <div className="card">
        <h2 className="card-title">Photos</h2>
        {photos.length === 0 ? (
          <p className="muted text-sm">No photos uploaded.</p>
        ) : (
          <div className="photo-grid">
            {photos.map((photo) => (
              <img
                key={photo.id}
                className="photo-thumb"
                src={photo.url}
                alt={`Profile photo ${photo.position}`}
              />
            ))}
          </div>
        )}
      </div>

      <div className="card">
        <div className="flex-between">
          <h2 className="card-title" style={{ marginBottom: 0 }}>
            Verification
          </h2>
          <VerificationBadge status={profile.verification_status} />
        </div>
        {pendingVerification ? (
          <div style={{ marginTop: 12 }}>
            <p className="text-sm muted">
              Pending request submitted {formatDateTime(pendingVerification.created_at)}.
              Review documents on the{" "}
              <Link to="/verifications">Verifications</Link> queue for signed
              image previews.
            </p>
            <div className="gap-8" style={{ marginTop: 10 }}>
              <button className="btn btn-success" onClick={handleApproveVerification}>
                Approve
              </button>
              <button className="btn btn-danger" onClick={() => setShowRejectDialog(true)}>
                Reject
              </button>
            </div>
          </div>
        ) : (
          <p className="text-sm muted" style={{ marginTop: 12 }}>
            No pending verification request.
          </p>
        )}
      </div>

      <div className="card">
        <div className="flex-between">
          <h2 className="card-title" style={{ marginBottom: 0 }}>
            Moderation
          </h2>
        </div>
        <div style={{ marginTop: 12 }}>
          <p className="text-sm">
            Status:{" "}
            <strong>{profile.is_suspended ? "Suspended" : "Active"}</strong>
          </p>
          {profile.is_suspended && profile.suspension_reason && (
            <p className="text-sm muted">Reason: {profile.suspension_reason}</p>
          )}
          <button
            className={profile.is_suspended ? "btn btn-outline" : "btn btn-danger"}
            style={{ marginTop: 8 }}
            onClick={() =>
              profile.is_suspended ? handleToggleSuspend() : setShowSuspendDialog(true)
            }
          >
            {profile.is_suspended ? "Unsuspend user" : "Suspend user"}
          </button>
        </div>
      </div>

      <div className="card">
        <h2 className="card-title">Reports against this user</h2>
        {reports.length === 0 ? (
          <p className="muted text-sm">No reports filed against this user.</p>
        ) : (
          <table className="data-table">
            <thead>
              <tr>
                <th>Reporter</th>
                <th>Reason</th>
                <th>Status</th>
                <th>Filed</th>
              </tr>
            </thead>
            <tbody>
              {reports.map((r) => (
                <tr key={r.id}>
                  <td>{r.reporter_name ?? r.reporter_id}</td>
                  <td>{r.reason}</td>
                  <td>
                    <ReportStatusBadge status={r.status} />
                  </td>
                  <td>{formatDateTime(r.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <button
          className="link-btn"
          style={{ marginTop: 12 }}
          onClick={() => navigate("/reports")}
        >
          Go to Reports queue &rarr;
        </button>
      </div>

      {showRejectDialog && (
        <ConfirmDialog
          title="Reject verification"
          message="Provide a reason the reviewer can use as reviewer_notes."
          confirmLabel="Reject"
          danger
          requireReason
          reasonLabel="Rejection reason"
          onConfirm={(reason) => handleRejectVerification(reason)}
          onCancel={() => setShowRejectDialog(false)}
        />
      )}

      {showSuspendDialog && (
        <ConfirmDialog
          title="Suspend user"
          message="This hides the user from matching and public profiles. Provide a reason."
          confirmLabel="Suspend"
          danger
          requireReason
          reasonLabel="Suspension reason"
          onConfirm={(reason) => handleToggleSuspend(reason)}
          onCancel={() => setShowSuspendDialog(false)}
        />
      )}
    </div>
  );
}

function Field({ label, value }: { label: string; value: string | null | undefined }) {
  return (
    <div>
      <div className="detail-field-label">{label}</div>
      <div className="detail-field-value">{value || "-"}</div>
    </div>
  );
}
