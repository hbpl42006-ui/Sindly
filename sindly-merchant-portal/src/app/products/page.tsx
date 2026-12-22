"use client";

import React, { useCallback, useEffect, useState } from "react";
import { PortalShell } from "@/components/PortalShell";
import {
  createProduct,
  deleteProduct,
  deleteProductImage,
  fetchCategories,
  fetchProducts,
  updateInventory,
  updateProduct,
  uploadProductImage,
} from "@/lib/api";
import { ImageUpload } from "@/components/ImageUpload";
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
  const [editing, setEditing] = useState<MerchantProduct | null>(null);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [removeImage, setRemoveImage] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const resetForm = () => {
    setEditing(null);
    setName("");
    setDescription("");
    setSku("");
    setPrice("");
    setStock("10");
    setImageFile(null);
    setRemoveImage(false);
    setProgress(null);
    setShowForm(false);
  };

  const startEdit = (p: MerchantProduct) => {
    setEditing(p);
    setName(p.name);
    setDescription(p.description || "");
    setCategoryId(p.category ? String(p.category) : "");
    setImageFile(null);
    setRemoveImage(false);
    setNotice(null);
    setError(null);
    setShowForm(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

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

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setNotice(null);
    let saved: MerchantProduct | null = editing;
    try {
      // 1) text fields first
      if (editing) {
        saved = await updateProduct(editing.id, {
          name: name.trim(),
          description: description.trim(),
          category: categoryId ? Number(categoryId) : null,
        });
      } else {
        saved = await createProduct({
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
      }
      // 2) then the image, for that same product
      if (imageFile) {
        setProgress(0);
        await uploadProductImage(saved.id, imageFile, setProgress);
      } else if (editing && removeImage && editing.image_url) {
        await deleteProductImage(saved.id);
      }
      setProgress(null);
      resetForm();
      setNotice(editing ? "Product updated." : "Product added.");
      await load();
    } catch (err) {
      setProgress(null);
      const msg = err instanceof Error ? err.message : "Could not save product.";
      if (saved && !editing) {
        // Product exists already; switch to edit mode so a retry only re-uploads the image.
        setEditing(saved);
        setError(`Product was saved, but the image failed: ${msg} Fix it and press Save again.`);
        await load();
      } else {
        setError(msg);
      }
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
          onClick={() => (showForm ? resetForm() : setShowForm(true))}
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

      {notice && (
        <div className="mb-4 p-3 rounded-lg bg-green-50 border border-green-200 text-green-700 text-sm">
          {notice}
        </div>
      )}

      {showForm && (
        <form
          onSubmit={handleSave}
          className="bg-white border border-slate-200 rounded-xl p-5 mb-6 grid grid-cols-1 md:grid-cols-2 gap-4"
        >
          <div className="md:col-span-2 -mb-2 text-sm font-semibold text-slate-800">
            {editing ? `Edit product: ${editing.name}` : "New product"}
          </div>
          <ImageUpload
            existingUrl={editing?.image_url}
            file={imageFile}
            onFile={setImageFile}
            removed={removeImage}
            onRemoveExisting={setRemoveImage}
            progress={progress}
          />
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
          {!editing && (
            <>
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
            </>
          )}
          <div className="md:col-span-2">
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 bg-orange-600 text-white text-sm font-semibold rounded-lg hover:bg-orange-700 disabled:opacity-60"
            >
              {saving ? (progress !== null ? "Uploading image..." : "Saving...") : editing ? "Save Changes" : "Save Product"}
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
              <div className="flex items-start justify-between mb-3 gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-14 h-14 shrink-0 rounded-lg overflow-hidden bg-slate-100 border border-slate-200 flex items-center justify-center text-[10px] text-slate-400">
                    {product.image_url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={product.image_url}
                        alt={product.name}
                        loading="lazy"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      "No image"
                    )}
                  </div>
                  <div className="min-w-0">
                    <h2 className="font-bold text-slate-900 truncate">{product.name}</h2>
                    <p className="text-xs text-slate-500">
                      {product.category_name || "Uncategorized"} ·{" "}
                      {product.is_active ? "Active" : "Inactive"}
                    </p>
                  </div>
                </div>
                <div className="flex gap-3 shrink-0">
                  <button
                    onClick={() => startEdit(product)}
                    className="text-xs text-orange-600 font-medium hover:underline"
                  >
                    Edit
                  </button>
                  <button
                    onClick={() => handleDelete(product.id)}
                    className="text-xs text-red-600 font-medium hover:underline"
                  >
                    Delete
                  </button>
                </div>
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
