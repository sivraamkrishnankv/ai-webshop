from supabase import create_client
from dotenv import load_dotenv
from models import Product, ProductCreate, ProductUpdate
import os
from typing import Optional, List, Dict, Any

load_dotenv()

SUPABASE_URL = os.getenv("POSTGRES_API_URL")
SUPABASE_KEY = os.getenv("POSTGRES_API_SECRET")

# Storage bucket name - create this in Supabase Dashboard > Storage
STORAGE_BUCKET = "product-images"


def _get_client(access_token: Optional[str] = None):
    """
    Create a new Supabase client. If a user access token is provided,
    forward it so RLS policies are applied. Falls back to service key.
    """
    client = create_client(SUPABASE_URL, SUPABASE_KEY)
    if access_token:
        try:
            client.postgrest.auth(access_token)
            # storage client shares auth headers; this keeps uploads under the user context
            if hasattr(client, "storage"):
                client.storage.auth(access_token)  # type: ignore[attr-defined]
        except Exception as exc:  # pragma: no cover - defensive only
            print(f"Could not set user token on Supabase client: {exc}")
    return client


# Database helpers
def add_product(product: ProductCreate, access_token: Optional[str] = None):
    client = _get_client(access_token)
    # Exclude 'id' explicitly to avoid sending null values
    data = product.model_dump(exclude={'id'}, exclude_unset=True)
    response = client.table("products").insert(product.model_dump()).execute()
    return response.data


def get_all_products(access_token: Optional[str] = None) -> List[Dict[str, Any]]:
    try:
        client = _get_client(access_token)
        response = client.table("products").select("*").order("id").execute()
        if response.data is None:
            return []
        return response.data if isinstance(response.data, list) else []
    except Exception as e:
        print(f"Error in get_all_products: {e}")
        return []


def get_product_by_id(id: int, access_token: Optional[str] = None):
    client = _get_client(access_token)
    response = client.table("products").select("*").eq("id", id).limit(1).execute()
    return response.data


def update_product(id: int, product: ProductUpdate, access_token: Optional[str] = None):
    client = _get_client(access_token)
    payload = {k: v for k, v in product.model_dump().items() if v is not None}
    response = client.table("products").update(payload).eq("id", id).execute()
    return response.data


def delete_product(id: int, access_token: Optional[str] = None):
    client = _get_client(access_token)
    response = client.table("products").delete().eq("id", id).execute()
    return response.data


# Storage functions for image uploads
def upload_product_image(
    file_path: str,
    file_content: bytes,
    content_type: str = "image/jpeg",
    access_token: Optional[str] = None,
) -> Optional[str]:
    """
    Upload an image to Supabase Storage and return the public URL.

    Args:
        file_path: Path in storage bucket (e.g., "products/product-1.jpg")
        file_content: Binary content of the image file
        content_type: MIME type of the image (e.g., "image/jpeg", "image/png")

    Returns:
        Public URL of the uploaded image, or None if upload fails
    """
    try:
        client = _get_client(access_token)
        client.storage.from_(STORAGE_BUCKET).upload(
            path=file_path,
            file=file_content,
            file_options={"content-type": content_type, "upsert": "true"},
        )
        public_url = client.storage.from_(STORAGE_BUCKET).get_public_url(file_path)
        return public_url
    except Exception as e:
        print(f"Error uploading image: {e}")
        return None


def delete_product_image(file_path: str, access_token: Optional[str] = None) -> bool:
    """
    Delete an image from Supabase Storage.

    Args:
        file_path: Path in storage bucket (e.g., "products/product-1.jpg")

    Returns:
        True if deletion successful, False otherwise
    """
    try:
        client = _get_client(access_token)
        client.storage.from_(STORAGE_BUCKET).remove([file_path])
        return True
    except Exception as e:
        print(f"Error deleting image: {e}")
        return False