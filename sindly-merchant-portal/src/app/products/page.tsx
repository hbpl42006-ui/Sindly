"use client";

import React, { useCallback, useEffect, useState } from "react";
import { PortalShell } from "@/components/PortalShell";
import {
  createProduct,
  deleteProduct,
  fetchCategories,
  fetchProducts,
  updateInventory,
} from "@/lib/api";
import { CategoryOption, MerchantProduct } from "@/lib/types";

export default function ProductsPage() {
  const [products, setProducts] = useState<MerchantProduct[]>([]);
  const [categories, setCategories] = useState<CategoryOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);

  // Add product form state
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [categoryId, setCategoryId] = useState<string>("");
  const [variantName, setVariantName] = useState("1 kg");
  const [sku, setSku] = useState("");
  const [price, setPrice] = useState("");
  const [stock, setStock] = useState("10");
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [prods, cats] = await Promise.all([
        fetchProducts(),
        fetchCategories(),
      ]);
      setProducts(prods);
      setCategories(cats);
      if (cats.length > 0 && !categoryId) {
        setCategoryId(String(cats[0].id));
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load products.");
    } finally {
      setLoading(false);
    }
  }, [categoryId]);

  useEffect(() => {
    load();
  }, [load]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await createProduct({
        name: name.trim(),
        description: description.trim(),
        category: categoryId ? Number(categoryId) : null,
        is_active: true,
        variants: [
          {
            name: variantName.trim(),
            sku: sku.trim(),
            price: price.trim(),
            initial_stock: Number(stock) || 0,
          },
        ],
      });
      setName("");
      setDescription("");
      setSku("");
      setPrice("");
      setStock("10");
      setShowForm(false);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create product.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm("Delete this product?")) return;
    try {
      await deleteProduct(id);
      setProducts((prev) => prev.filter((p) => p.id !== id));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete product.");
    }
  };

  const handleStockUpdate = async (
    variantId: number,
    nextQty: number,
    isInStock: boolean
  ) => {
    try {
      await updateInventory(variantId, {
        quantity_available: Math.max(0, nextQty),
        is_in_stock: isInStock,
      });
      setProducts((prev) =>
        prev.map((p) => ({
          ...p,
          variants: p.variants.map((v) =>
            v.id === variantId
              ? {
                  ...v,
                  quantity_available: Math.max(0, nextQty),
                  is_in_stock: isInStock,
                }
              : v
          ),
        }))
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update stock.");
    }
  };

  return (
    <PortalShell>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Products & Inventory</h1>
          <p className="text-sm text-slate-500">
            Manage your catalog and update variant stock inline.
          </p>
        </div>
        <button
          onClick={() => setShowForm((s) => !s)}
          className="px-4 py-2 bg-orange-600 text-white text-sm font-semibold rounded-lg hover:bg-orange-700"
        >
          {showForm ? "Cancel" : "+ Add Product"}
        </button>
      </div>

      {error && (
        <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm">
          {error}
        </div>
      )}

      {showForm && (
        <form
          onSubmit={handleCreate}
          className="bg-white border border-slate-200 rounded-xl p-5 mb-6 grid grid-cols-1 md:grid-cols-2 gap-4"
        >
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Product Name *
            </label>
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Category
            </label>
            <select
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white"
            >
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <div className="md:col-span-2">
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Description
            </label>
            <input
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Variant Name *
            </label>
            <input
              required
              value={variantName}
              onChange={(e) => setVariantName(e.target.value)}
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              SKU *
            </label>
            <input
              required
              value={sku}
              onChange={(e) => setSku(e.target.value)}
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Price (₹) *
            </label>
            <input
              required
              type="number"
              step="0.01"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Initial Stock *
            </label>
            <input
              required
              type="number"
              min="0"
              value={stock}
              onChange={(e) => setStock(e.target.value)}
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
            />
          </div>
          <div className="md:col-span-2">
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 bg-orange-600 text-white text-sm font-semibold rounded-lg hover:bg-orange-700 disabled:opacity-60"
            >
              {saving ? "Saving..." : "Save Product"}
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <div className="text-sm text-slate-500">Loading products...</div>
      ) : (
        <div className="space-y-4">
          {products.map((product) => (
            <div
              key={product.id}
              className="bg-white border border-slate-200 rounded-xl p-5"
            >
              <div className="flex items-start justify-between mb-3">
                <div>
                  <h2 className="font-bold text-slate-900">{product.name}</h2>
                  <p className="text-xs text-slate-500">
                    {product.category_name || "Uncategorized"} ·{" "}
                    {product.is_active ? "Active" : "Inactive"}
                  </p>
                </div>
                <button
                  onClick={() => handleDelete(product.id)}
                  className="text-xs text-red-600 font-medium hover:underline"
                >
                  Delete
                </button>
              </div>

              <div className="space-y-2">
                {product.variants.map((v) => (
                  <div
                    key={v.id}
                    className="flex flex-wrap items-center justify-between gap-3 bg-slate-50 rounded-lg px-3 py-2 text-sm"
                  >
                    <div>
                      <span className="font-medium text-slate-900">
                        {v.name}
                      </span>{" "}
                      <span className="text-xs text-slate-500">({v.sku})</span>
                      <span className="ml-3 font-semibold text-slate-800">
                        ₹{v.price}
                      </span>
                    </div>

                    <div className="flex items-center gap-3">
                      <div className="flex items-center gap-1">
                        <button
                          onClick={() =>
                            handleStockUpdate(
                              v.id,
                              v.quantity_available - 1,
                              v.is_in_stock
                            )
                          }
                          className="w-7 h-7 rounded border border-slate-300 bg-white font-bold"
                        >
                          -
                        </button>
                        <span className="w-10 text-center font-medium">
                          {v.quantity_available}
                        </span>
                        <button
                          onClick={() =>
                            handleStockUpdate(
                              v.id,
                              v.quantity_available + 1,
                              v.is_in_stock
                            )
                          }
                          className="w-7 h-7 rounded border border-slate-300 bg-white font-bold"
                        >
                          +
                        </button>
                      </div>

                      <button
                        onClick={() =>
                          handleStockUpdate(
                            v.id,
                            v.quantity_available,
                            !v.is_in_stock
                          )
                        }
                        className={`px-2.5 py-1 rounded text-xs font-semibold ${
                          v.is_in_stock
                            ? "bg-green-100 text-green-700"
                            : "bg-red-100 text-red-700"
                        }`}
                      >
                        {v.is_in_stock ? "In Stock" : "Out of Stock"}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </PortalShell>
  );
}
