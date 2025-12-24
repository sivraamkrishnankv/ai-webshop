import { useEffect, useState } from 'react';
import { useAuth } from './useAuth';
import { AuthForm } from './AuthForm';
import { ProductList, Product } from './ProductList';
import { supabase } from './supabaseClient';
import { AdminPanel } from './AdminPanel';
import { apiFetch } from './apiFetch';

export function AppShell() {
  const { session, role, loading } = useAuth();
  const [products, setProducts] = useState<Product[]>([]);
  const [productsLoading, setProductsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadProducts = async () => {
    try {
      setProductsLoading(true);
      const res = await apiFetch('/products');
      if (!res.ok) {
        throw new Error(`Failed to load products (${res.status})`);
      }
      const data = await res.json();
      setProducts(Array.isArray(data) ? data : []);
    } catch (err: any) {
      setError(err?.message || 'Unable to fetch products');
    } finally {
      setProductsLoading(false);
    }
  };

  useEffect(() => {
    loadProducts();
  }, []);

  if (loading) return <div className="p-6 text-sm text-gray-600">Loading...</div>;

  return (
    <div className="page">
      <header className="bg-white border-b">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4">
          <div>
            <h1 className="text-xl font-semibold">AI Webshop</h1>
            <p className="text-sm text-gray-600">Supabase auth + admin demo</p>
          </div>
          {session ? (
            <div className="flex items-center gap-3 text-sm">
              <div className="text-right">
                <div className="font-medium">{session.user.email}</div>
                <div className="text-gray-600">Role: {role}</div>
              </div>
              <button
                className="btn-secondary"
                onClick={() => supabase.auth.signOut()}
              >
                Sign out
              </button>
            </div>
          ) : null}
        </div>
      </header>

      <main className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-6">
        {!session && (
          <div className="card">
            <AuthForm />
          </div>
        )}

        {error && <div className="text-sm text-red-600">{error}</div>}

        <ProductList
          items={products}
          onRefresh={loadProducts}
          isAdmin={role === 'admin'}
        />

        {role === 'admin' && (
          <AdminPanel products={products} onChange={loadProducts} />
        )}
      </main>
    </div>
  );
}