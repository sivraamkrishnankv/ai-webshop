# Product Images Setup Guide

This guide explains how to add product images using Supabase Storage.

## ✅ What's Been Implemented

1. **Product Model Updated**: Added optional `image_url` field to store Supabase Storage URLs
2. **Storage Functions**: Added helper functions in `postgres_service.py` for uploading/deleting images
3. **Upload Endpoint**: Created `/products/{product_id}/upload-image` API endpoint
4. **Frontend Display**: Updated product cards to display images from Supabase Storage

## 📋 Setup Steps

### 1. Create Supabase Storage Bucket

1. Go to your Supabase Dashboard: https://supabase.com/dashboard
2. Select your project
3. Navigate to **Storage** in the left sidebar
4. Click **"New bucket"**
5. Name it: `product-images`
6. Make it **Public** (so images can be accessed via URL)
7. Click **"Create bucket"**

### 2. Update Database Schema (Optional)

If your `products` table doesn't have an `image_url` column yet, add it:

**Option A: Via Supabase Dashboard**
1. Go to **Table Editor** → `products` table
2. Click **"Add column"**
3. Name: `image_url`
4. Type: `text`
5. Default: `NULL`
6. Click **"Save"**

**Option B: Via SQL Editor**
```sql
ALTER TABLE products 
ADD COLUMN image_url TEXT;
```

### 3. Update Environment Variables (if needed)

Make sure your `.env` file has:
```
POSTGRES_API_URL=your_supabase_url
POSTGRES_API_SECRET=your_supabase_anon_key
```

**Note**: For storage operations, you might need the `service_role_key` instead of `anon_key` for admin operations. However, with proper RLS policies, the `anon_key` should work for public buckets.

### 4. Set Storage Policies (Important!)

In Supabase Dashboard → Storage → `product-images` bucket → Policies:

**For Public Read Access:**
```sql
-- Allow anyone to read images
CREATE POLICY "Public Access" ON storage.objects
FOR SELECT
USING (bucket_id = 'product-images');
```

**For Upload Access (if needed):**
```sql
-- Allow authenticated users to upload
CREATE POLICY "Authenticated users can upload" ON storage.objects
FOR INSERT
WITH CHECK (bucket_id = 'product-images' AND auth.role() = 'authenticated');
```

Or for development, you can make it fully public:
```sql
-- Allow anyone to upload (for development only!)
CREATE POLICY "Public Upload" ON storage.objects
FOR INSERT
WITH CHECK (bucket_id = 'product-images');
```

## 🚀 How to Upload Images

### Method 1: Using the API Endpoint

```bash
# Upload an image for product ID 1
curl -X POST "http://localhost:8001/products/1/upload-image" \
  -F "file=@/path/to/image.jpg"
```

### Method 2: Direct Supabase Storage Upload (Python)

```python
from postgres_service import upload_product_image

# Read image file
with open("product-image.jpg", "rb") as f:
    image_data = f.read()

# Upload and get URL
image_url = upload_product_image(
    file_path="products/product-1.jpg",
    file_content=image_data,
    content_type="image/jpeg"
)

# Update product
product.image_url = image_url
update_product(1, product)
```

### Method 3: Via Supabase Dashboard

1. Go to **Storage** → `product-images` bucket
2. Click **"Upload file"**
3. Upload your image
4. Copy the public URL
5. Update the product in your database with that URL

## 📝 Example: Adding Images to Existing Products

```python
from postgres_service import get_all_products, update_product, upload_product_image
from models import Product

products = get_all_products()

for product_data in products:
    product = Product(**product_data)
    
    # Upload image (replace with your actual image path)
    with open(f"images/{product.id}.jpg", "rb") as f:
        image_data = f.read()
    
    image_url = upload_product_image(
        file_path=f"products/product-{product.id}.jpg",
        file_content=image_data,
        content_type="image/jpeg"
    )
    
    if image_url:
        product.image_url = image_url
        update_product(product.id, product)
        print(f"Updated product {product.id} with image: {image_url}")
```

## 🎨 Frontend Display

The frontend automatically displays images if `product.image_url` exists. Images are displayed with:
- Full width/height coverage
- Object-fit: cover (maintains aspect ratio)
- Fallback to placeholder if no image URL

## 🔍 Testing

1. **Test Image Upload:**
   ```bash
   curl -X POST "http://localhost:8001/products/1/upload-image" \
     -F "file=@test-image.jpg"
   ```

2. **Verify in Frontend:**
   - Start your frontend: `cd frontend && npm run dev`
   - Check if images appear in product cards

3. **Check Supabase Storage:**
   - Go to Storage → `product-images` bucket
   - Verify files are uploaded

## 🛠️ Troubleshooting

### Images not displaying?
1. Check if `image_url` is set in the database
2. Verify the Supabase Storage bucket is **public**
3. Check browser console for CORS or 404 errors
4. Verify the URL format: `https://[project].supabase.co/storage/v1/object/public/product-images/products/product-1.jpg`

### Upload fails?
1. Check Storage bucket exists and is named `product-images`
2. Verify Storage policies allow uploads
3. Check if you're using the correct Supabase keys
4. Review backend logs for error messages

### CORS issues?
- Supabase Storage should handle CORS automatically for public buckets
- If issues persist, check Supabase project settings

## 📚 Additional Resources

- [Supabase Storage Documentation](https://supabase.com/docs/guides/storage)
- [Supabase Python Client](https://github.com/supabase/supabase-py)
- [FastAPI File Upload](https://fastapi.tiangolo.com/tutorial/request-files/)

