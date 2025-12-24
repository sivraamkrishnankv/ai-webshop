'use client';

import { FormEvent, useMemo, useState } from 'react';
import { apiFetch } from './apiFetch';
import type { Product } from './ProductList';

type FormState = {
  id?: number;
  name: string;
  price: string;
  description: string;
  file?: File[] | null;
};

const emptyForm: FormState = {
  name: '',
  price: '',
  description: '',
  file: null,
};

type Props = {
  products: Product[];
  onChange: () => Promise<void> | void;
};

export function AdminPanel({ products, onChange }: Props) {
  const [form, setForm] = useState<FormState>(emptyForm);
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const isEditing = useMemo(() => !!form.id, [form.id]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setMessage(null);
    setSubmitting(true);
    try {
      const body = {
        name: form.name,
        price: Number(form.price),
        description: form.description,
      };
      const res = await apiFetch(isEditing ? `/products/${form.id}` : '/products', {
        method: isEditing ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        const text = await res.text();
        throw new Error(text || 'Failed to save product');
      }
      const data = await res.json();
      const savedId = Array.isArray(data) ? data[0]?.id : data?.id ?? form.id;

      if (form.file && savedId) {
        const fd = new FormData();
        fd.append('file', form.file);
        const uploadRes = await apiFetch(`/products/${savedId}/upload-image`, {
          method: 'POST',
          body: fd,
        });
        if (!uploadRes.ok) {
          const uploadText = await uploadRes.text();
          throw new Error(uploadText || 'Image upload failed');
        }
      }

      setMessage(isEditing ? 'Product updated' : 'Product created');
      setForm(emptyForm);
      await onChange();
    } catch (err: any) {
      setMessage(err?.message || 'Something went wrong');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: number) => {
    setMessage(null);
    setSubmitting(true);
    try {
      const res = await apiFetch(`/products/${id}`, { method: 'DELETE' });
      if (!res.ok) {
        const text = await res.text();
        throw new Error(text || 'Failed to delete product');
      }
      setMessage('Product deleted');
      if (form.id === id) setForm(emptyForm);
      await onChange();
    } catch (err: any) {
      setMessage(err?.message || 'Delete failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="rounded-lg border bg-white p-4 shadow-sm space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">Admin Panel</h2>
        {message && <div className="text-sm text-gray-600">{message}</div>}
      </div>

      <form className="grid gap-3 sm:grid-cols-2" onSubmit={handleSubmit}>
        <div className="flex flex-col gap-2">
          <label className="text-sm font-medium">Name</label>
          <input
            className="input"
            value={form.name}
            onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
            required
          />
        </div>
        <div className="flex flex-col gap-2">
          <label className="text-sm font-medium">Price</label>
          <input
            className="input"
            type="number"
            min={0}
            step="0.01"
            value={form.price}
            onChange={(e) => setForm((p) => ({ ...p, price: e.target.value }))}
            required
          />
        </div>
        <div className="flex flex-col gap-2 sm:col-span-2">
          <label className="text-sm font-medium">Description</label>
          <textarea
            className="input min-h-[80px]"
            value={form.description}
            onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
            required
          />
        </div>
        <div className="flex flex-col gap-2">
          <label className="text-sm font-medium">Image</label>
          <input
            type="file"
            accept="image/*"
            onChange={(e) => setForm((p) => ({ ...p, file: e.target.files?.[0] }))}
          />
        </div>
        <div className="flex items-end justify-end gap-2 sm:col-span-2">
          {isEditing && (
            <button
              type="button"
              className="text-sm underline"
              onClick={() => setForm(emptyForm)}
              disabled={submitting}
            >
              Cancel edit
            </button>
          )}
          <button
            type="submit"
            className="btn-primary"
            disabled={submitting}
          >
            {submitting ? 'Saving...' : isEditing ? 'Update product' : 'Create product'}
          </button>
        </div>
      </form>

      <div className="space-y-2">
        <h3 className="text-sm font-semibold text-gray-700">Manage Products</h3>
        <div className="divide-y rounded border">
          {products.map((product) => (
            <div
              key={product.id}
              className="flex flex-col gap-2 p-3 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="space-y-1">
                <div className="font-medium">{product.name}</div>
                <div className="text-sm text-gray-600">${product.price}</div>
                <div className="text-xs text-gray-500">ID: {product.id}</div>
              </div>
              <div className="flex gap-2">
                <button
                  className="btn-secondary"
                  onClick={() =>
                    setForm({
                      id: product.id,
                      name: product.name,
                      price: String(product.price),
                      description: product.description,
                      file: null,
                    })
                  }
                  disabled={submitting}
                >
                  Edit
                </button>
                <button
                  className="btn-danger"
                  onClick={() => handleDelete(product.id)}
                  disabled={submitting}
                >
                  Delete
                </button>
              </div>
            </div>
          ))}
          {products.length === 0 && (
            <div className="p-3 text-sm text-gray-600">No products yet.</div>
          )}
        </div>
      </div>
    </div>
  );
}

