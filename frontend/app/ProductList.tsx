import { useEffect, useState } from 'react';
import { apiFetch } from './apiFetch';

export type Product = {
  id: number;
  name: string;
  price: number;
  desc: string;
  image_url?: string | null;
};

type Props = {
  items?: Product[];
  onRefresh?: () => Promise<void> | void;
  isAdmin?: boolean;
};

export function ProductList({ items, onRefresh, isAdmin = false }: Props) {
  const [products, setProducts] = useState<Product[]>(items ?? []);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (items) {
      setProducts(items);
    }
  }, [items]);

  useEffect(() => {
    if (items) return;
    const fetchProducts = async () => {
      try {
        setLoading(true);
        const res = await apiFetch('/products');
        if (!res.ok) {
          throw new Error(`Failed to load products (${res.status})`);
        }
        const data = await res.json();
        setProducts(Array.isArray(data) ? data : []);
      } catch (err: any) {
        setError(err?.message || 'Failed to load products');
      } finally {
        setLoading(false);
      }
    };
    fetchProducts();
  }, [items]);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">Products</h2>
        {onRefresh && (
          <button className="text-sm underline" onClick={() => onRefresh()}>
            Refresh
          </button>
        )}
      </div>
      {loading && <div className="text-sm text-gray-600">Loading products...</div>}
      {error && <div className="text-sm text-red-600">{error}</div>}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {products.map((p) => (
          <div key={p.id} className="rounded-lg border bg-white shadow-sm overflow-hidden">
            <div className="h-48 bg-gray-100 relative">
              {p.image_url ? (
                <img
                  src={p.image_url}
                  alt={p.name}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="absolute inset-0 flex items-center justify-center text-gray-400 text-sm">
                  No image
                </div>
              )}
            </div>
            <div className="p-4 space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="font-semibold">{p.name}</h3>
                <span className="text-blue-600 font-medium">${p.price}</span>
              </div>
              <p className="text-sm text-gray-600 min-h-[40px]">{p.description}</p>
              {isAdmin && <div className="text-xs text-gray-500">ID: {p.id}</div>}
            </div>
          </div>
        ))}
        {!loading && products.length === 0 && (
          <div className="text-sm text-gray-600">No products yet.</div>
        )}
      </div>
    </div>
  );
}