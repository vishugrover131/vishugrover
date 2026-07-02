import { useCallback, useEffect, useState, type FormEvent } from "react";
import { supabase } from "../lib/supabase";
import type {
  CouponRow,
  RestaurantRow,
} from "../types/database";
import DataTable, { type DataTableColumn } from "../components/DataTable";
import { StatusBadge } from "../components/StatusBadge";
import ConfirmDialog from "../components/ConfirmDialog";
import { formatDate } from "../lib/format";

const emptyRestaurantForm = {
  name: "",
  city: "",
  address: "",
  cuisine: "",
  image_url: "",
  is_active: true,
};

const emptyCouponForm = {
  restaurant_id: "",
  code: "",
  discount_offer: "",
  terms: "",
  expiry_date: "",
  is_active: true,
};

export default function Coupons() {
  const [restaurants, setRestaurants] = useState<RestaurantRow[]>([]);
  const [coupons, setCoupons] = useState<CouponRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [restaurantForm, setRestaurantForm] = useState(emptyRestaurantForm);
  const [editingRestaurantId, setEditingRestaurantId] = useState<string | null>(null);
  const [showRestaurantForm, setShowRestaurantForm] = useState(false);

  const [couponForm, setCouponForm] = useState(emptyCouponForm);
  const [editingCouponId, setEditingCouponId] = useState<string | null>(null);
  const [showCouponForm, setShowCouponForm] = useState(false);

  const [deleteRestaurantTarget, setDeleteRestaurantTarget] =
    useState<RestaurantRow | null>(null);
  const [deleteCouponTarget, setDeleteCouponTarget] = useState<CouponRow | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    const [restaurantsRes, couponsRes] = await Promise.all([
      supabase.from("restaurants").select("*").order("name", { ascending: true }),
      supabase.from("coupons").select("*").order("code", { ascending: true }),
    ]);

    if (restaurantsRes.error) setError(restaurantsRes.error.message);
    else setRestaurants(restaurantsRes.data ?? []);

    if (couponsRes.error) setError(couponsRes.error.message);
    else setCoupons(couponsRes.data ?? []);

    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  function startEditRestaurant(row: RestaurantRow) {
    setEditingRestaurantId(row.id);
    setRestaurantForm({
      name: row.name,
      city: row.city,
      address: row.address ?? "",
      cuisine: row.cuisine ?? "",
      image_url: row.image_url ?? "",
      is_active: row.is_active,
    });
    setShowRestaurantForm(true);
  }

  function startNewRestaurant() {
    setEditingRestaurantId(null);
    setRestaurantForm(emptyRestaurantForm);
    setShowRestaurantForm(true);
  }

  async function submitRestaurant(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const payload = {
      name: restaurantForm.name.trim(),
      city: restaurantForm.city.trim(),
      address: restaurantForm.address.trim() || null,
      cuisine: restaurantForm.cuisine.trim() || null,
      image_url: restaurantForm.image_url.trim() || null,
      is_active: restaurantForm.is_active,
    };

    const result = editingRestaurantId
      ? await supabase.from("restaurants").update(payload).eq("id", editingRestaurantId)
      : await supabase.from("restaurants").insert(payload);

    if (result.error) {
      setError(result.error.message);
      return;
    }

    setNotice(editingRestaurantId ? "Restaurant updated." : "Restaurant created.");
    setShowRestaurantForm(false);
    setRestaurantForm(emptyRestaurantForm);
    setEditingRestaurantId(null);
    load();
  }

  async function handleDeleteRestaurant() {
    if (!deleteRestaurantTarget) return;
    const { error: err } = await supabase
      .from("restaurants")
      .delete()
      .eq("id", deleteRestaurantTarget.id);
    if (err) {
      setError(err.message);
      return;
    }
    setNotice("Restaurant deleted.");
    setDeleteRestaurantTarget(null);
    load();
  }

  function startEditCoupon(row: CouponRow) {
    setEditingCouponId(row.id);
    setCouponForm({
      restaurant_id: row.restaurant_id,
      code: row.code,
      discount_offer: row.discount_offer,
      terms: row.terms ?? "",
      expiry_date: row.expiry_date,
      is_active: row.is_active,
    });
    setShowCouponForm(true);
  }

  function startNewCoupon() {
    setEditingCouponId(null);
    setCouponForm({
      ...emptyCouponForm,
      restaurant_id: restaurants[0]?.id ?? "",
    });
    setShowCouponForm(true);
  }

  async function submitCoupon(e: FormEvent) {
    e.preventDefault();
    setError(null);

    if (!couponForm.restaurant_id) {
      setError("Select a restaurant for this coupon.");
      return;
    }

    const payload = {
      restaurant_id: couponForm.restaurant_id,
      code: couponForm.code.trim(),
      discount_offer: couponForm.discount_offer.trim(),
      terms: couponForm.terms.trim() || null,
      expiry_date: couponForm.expiry_date,
      is_active: couponForm.is_active,
    };

    const result = editingCouponId
      ? await supabase.from("coupons").update(payload).eq("id", editingCouponId)
      : await supabase.from("coupons").insert(payload);

    if (result.error) {
      setError(result.error.message);
      return;
    }

    setNotice(editingCouponId ? "Coupon updated." : "Coupon created.");
    setShowCouponForm(false);
    setCouponForm(emptyCouponForm);
    setEditingCouponId(null);
    load();
  }

  async function handleDeleteCoupon() {
    if (!deleteCouponTarget) return;
    const { error: err } = await supabase
      .from("coupons")
      .delete()
      .eq("id", deleteCouponTarget.id);
    if (err) {
      setError(err.message);
      return;
    }
    setNotice("Coupon deleted.");
    setDeleteCouponTarget(null);
    load();
  }

  const restaurantColumns: DataTableColumn<RestaurantRow>[] = [
    { key: "name", header: "Name", render: (row) => row.name },
    { key: "city", header: "City", render: (row) => row.city },
    { key: "cuisine", header: "Cuisine", render: (row) => row.cuisine ?? "-" },
    {
      key: "active",
      header: "Active",
      render: (row) =>
        row.is_active ? (
          <StatusBadge label="active" tone="success" />
        ) : (
          <StatusBadge label="inactive" tone="neutral" />
        ),
    },
    {
      key: "actions",
      header: "Actions",
      render: (row) => (
        <div className="gap-8">
          <button className="btn btn-outline btn-sm" onClick={() => startEditRestaurant(row)}>
            Edit
          </button>
          <button
            className="btn btn-danger btn-sm"
            onClick={() => setDeleteRestaurantTarget(row)}
          >
            Delete
          </button>
        </div>
      ),
    },
  ];

  const couponColumns: DataTableColumn<CouponRow>[] = [
    { key: "code", header: "Code", render: (row) => <span className="mono">{row.code}</span> },
    {
      key: "restaurant",
      header: "Restaurant",
      render: (row) =>
        restaurants.find((r) => r.id === row.restaurant_id)?.name ?? row.restaurant_id,
    },
    { key: "offer", header: "Offer", render: (row) => row.discount_offer },
    { key: "expiry", header: "Expires", render: (row) => formatDate(row.expiry_date) },
    {
      key: "active",
      header: "Active",
      render: (row) =>
        row.is_active ? (
          <StatusBadge label="active" tone="success" />
        ) : (
          <StatusBadge label="inactive" tone="neutral" />
        ),
    },
    {
      key: "actions",
      header: "Actions",
      render: (row) => (
        <div className="gap-8">
          <button className="btn btn-outline btn-sm" onClick={() => startEditCoupon(row)}>
            Edit
          </button>
          <button className="btn btn-danger btn-sm" onClick={() => setDeleteCouponTarget(row)}>
            Delete
          </button>
        </div>
      ),
    },
  ];

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Restaurants &amp; Coupons</h1>
          <p className="page-subtitle">Manage date-coupon partners and offers.</p>
        </div>
      </div>

      {notice && <div className="banner banner-success">{notice}</div>}
      {error && <div className="banner banner-danger">{error}</div>}

      <div className="flex-between" style={{ marginBottom: 10 }}>
        <h2 className="section-title" style={{ margin: 0 }}>
          Restaurants
        </h2>
        <button className="btn btn-primary btn-sm" onClick={startNewRestaurant}>
          + Add restaurant
        </button>
      </div>
      <DataTable
        columns={restaurantColumns}
        rows={restaurants}
        rowKey={(row) => row.id}
        loading={loading}
        emptyMessage="No restaurants yet."
      />

      <div className="flex-between" style={{ margin: "28px 0 10px" }}>
        <h2 className="section-title" style={{ margin: 0 }}>
          Coupons
        </h2>
        <button
          className="btn btn-primary btn-sm"
          onClick={startNewCoupon}
          disabled={restaurants.length === 0}
        >
          + Add coupon
        </button>
      </div>
      <DataTable
        columns={couponColumns}
        rows={coupons}
        rowKey={(row) => row.id}
        loading={loading}
        emptyMessage="No coupons yet."
      />

      {showRestaurantForm && (
        <div className="modal-overlay" onClick={() => setShowRestaurantForm(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h3 className="modal-title">
              {editingRestaurantId ? "Edit restaurant" : "New restaurant"}
            </h3>
            <form onSubmit={submitRestaurant}>
              <div className="form-row">
                <label>Name</label>
                <input
                  className="input"
                  value={restaurantForm.name}
                  onChange={(e) =>
                    setRestaurantForm({ ...restaurantForm, name: e.target.value })
                  }
                  required
                />
              </div>
              <div className="form-row">
                <label>City</label>
                <input
                  className="input"
                  value={restaurantForm.city}
                  onChange={(e) =>
                    setRestaurantForm({ ...restaurantForm, city: e.target.value })
                  }
                  required
                />
              </div>
              <div className="form-row">
                <label>Address</label>
                <input
                  className="input"
                  value={restaurantForm.address}
                  onChange={(e) =>
                    setRestaurantForm({ ...restaurantForm, address: e.target.value })
                  }
                />
              </div>
              <div className="form-row">
                <label>Cuisine</label>
                <input
                  className="input"
                  value={restaurantForm.cuisine}
                  onChange={(e) =>
                    setRestaurantForm({ ...restaurantForm, cuisine: e.target.value })
                  }
                />
              </div>
              <div className="form-row">
                <label>Image URL</label>
                <input
                  className="input"
                  value={restaurantForm.image_url}
                  onChange={(e) =>
                    setRestaurantForm({ ...restaurantForm, image_url: e.target.value })
                  }
                />
              </div>
              <div className="checkbox-row">
                <input
                  id="restaurant-active"
                  type="checkbox"
                  checked={restaurantForm.is_active}
                  onChange={(e) =>
                    setRestaurantForm({ ...restaurantForm, is_active: e.target.checked })
                  }
                />
                <label htmlFor="restaurant-active">Active</label>
              </div>
              <div className="modal-actions">
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={() => setShowRestaurantForm(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">
                  {editingRestaurantId ? "Save changes" : "Create restaurant"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showCouponForm && (
        <div className="modal-overlay" onClick={() => setShowCouponForm(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h3 className="modal-title">{editingCouponId ? "Edit coupon" : "New coupon"}</h3>
            <form onSubmit={submitCoupon}>
              <div className="form-row">
                <label>Restaurant</label>
                <select
                  className="input"
                  value={couponForm.restaurant_id}
                  onChange={(e) =>
                    setCouponForm({ ...couponForm, restaurant_id: e.target.value })
                  }
                  required
                >
                  <option value="" disabled>
                    Select a restaurant
                  </option>
                  {restaurants.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name} ({r.city})
                    </option>
                  ))}
                </select>
              </div>
              <div className="form-row">
                <label>Code</label>
                <input
                  className="input"
                  value={couponForm.code}
                  onChange={(e) => setCouponForm({ ...couponForm, code: e.target.value })}
                  required
                />
              </div>
              <div className="form-row">
                <label>Discount offer</label>
                <input
                  className="input"
                  value={couponForm.discount_offer}
                  onChange={(e) =>
                    setCouponForm({ ...couponForm, discount_offer: e.target.value })
                  }
                  placeholder="e.g. 20% off for two"
                  required
                />
              </div>
              <div className="form-row">
                <label>Terms</label>
                <textarea
                  className="input"
                  rows={2}
                  value={couponForm.terms}
                  onChange={(e) => setCouponForm({ ...couponForm, terms: e.target.value })}
                />
              </div>
              <div className="form-row">
                <label>Expiry date</label>
                <input
                  className="input"
                  type="date"
                  value={couponForm.expiry_date}
                  onChange={(e) =>
                    setCouponForm({ ...couponForm, expiry_date: e.target.value })
                  }
                  required
                />
              </div>
              <div className="checkbox-row">
                <input
                  id="coupon-active"
                  type="checkbox"
                  checked={couponForm.is_active}
                  onChange={(e) =>
                    setCouponForm({ ...couponForm, is_active: e.target.checked })
                  }
                />
                <label htmlFor="coupon-active">Active</label>
              </div>
              <div className="modal-actions">
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={() => setShowCouponForm(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">
                  {editingCouponId ? "Save changes" : "Create coupon"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {deleteRestaurantTarget && (
        <ConfirmDialog
          title="Delete restaurant"
          message={`Delete "${deleteRestaurantTarget.name}"? This also removes its coupons.`}
          confirmLabel="Delete"
          danger
          onConfirm={handleDeleteRestaurant}
          onCancel={() => setDeleteRestaurantTarget(null)}
        />
      )}

      {deleteCouponTarget && (
        <ConfirmDialog
          title="Delete coupon"
          message={`Delete coupon "${deleteCouponTarget.code}"?`}
          confirmLabel="Delete"
          danger
          onConfirm={handleDeleteCoupon}
          onCancel={() => setDeleteCouponTarget(null)}
        />
      )}
    </div>
  );
}
