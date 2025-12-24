## Auth + Admin Setup Notes

### What changed
- Frontend now uses Supabase auth for gating, admin-only panel for product CRUD + image uploads, and uses the API base URL + bearer token on all requests.
- Backend validates Supabase JWTs, enforces admin-only mutations (create/update/delete/upload), and continues to allow public product reads.
- Added Supabase RLS helpers and documented policies for `products` and `product-images` bucket.

### Environment variables
- Frontend (`frontend/.env.local`)
  - `NEXT_PUBLIC_SUPABASE_URL=<your-supabase-url>`
  - `NEXT_PUBLIC_SUPABASE_ANON_KEY=<anon-public-key>`
  - `NEXT_PUBLIC_API_BASE_URL=http://localhost:8001` (or deployed API)
- Backend (`backend/.env`)
  - `POSTGRES_API_URL=<your-supabase-url>`
  - `POSTGRES_API_SECRET=<service_role_key>`
  - `SUPABASE_JWT_SECRET=<supabase-jwt-secret>` (from Supabase project settings)
  - Optional: `API_CORS_ORIGINS=http://localhost:3000`

### Supabase SQL (run in SQL editor)
```sql
-- Role helper reads JWT claim `role` with fallback to 'user'
create or replace function auth_role() returns text
language sql stable as $$
  select coalesce(nullif(current_setting('request.jwt.claims', true)::json->>'role',''),'user');
$$;

-- Products table policies
-- select: open to all (or restrict to authenticated by changing USING)
drop policy if exists products_select_all on products;
create policy products_select_all on products
for select
using (true);

-- insert/update/delete: admin only
drop policy if exists products_admin_insert on products;
create policy products_admin_insert on products
for insert
with check (auth_role() = 'admin');

drop policy if exists products_admin_update on products;
create policy products_admin_update on products
for update
using (auth_role() = 'admin');

drop policy if exists products_admin_delete on products;
create policy products_admin_delete on products
for delete
using (auth_role() = 'admin');

-- Storage bucket policies for `product-images`
-- public read
drop policy if exists product_images_public_read on storage.objects;
create policy product_images_public_read on storage.objects
for select using (bucket_id = 'product-images');

-- admin-only write/delete
drop policy if exists product_images_admin_insert on storage.objects;
create policy product_images_admin_insert on storage.objects
for insert
with check (bucket_id = 'product-images' and auth_role() = 'admin');

drop policy if exists product_images_admin_delete on storage.objects;
create policy product_images_admin_delete on storage.objects
for delete using (bucket_id = 'product-images' and auth_role() = 'admin');
```

### Supabase auth metadata
- During signup the UI sends `user_metadata.role` (`admin` or `user`, default user). Ensure your JWT includes this claim or set `auth_role()` fallback to user.
- Service role key is only used server-side. Client uses anon key.

### Testing checklist
- Create a user, sign in, confirm product list renders.
- Sign up as `admin`, create a product, upload an image, refresh list.
- Verify non-admin cannot access admin panel or mutate via API (403).
- Check bucket `product-images` file URLs are public and appear in UI.

