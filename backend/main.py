from fastapi import FastAPI, HTTPException, UploadFile, File, Depends, Header
from pydantic import BaseModel
from fastapi.middleware.cors import CORSMiddleware
import os
import google.generativeai as genai
from dotenv import load_dotenv
from jose import jwt, JWTError
from postgres_service import (
    add_product,
    get_all_products,
    get_product_by_id,
    update_product,
    delete_product,
    upload_product_image,
)
from models import Product, ProductCreate, ProductUpdate

# 1. Load Environment Variables
load_dotenv()

# 2. Configure Gemini
genai.configure(api_key=os.getenv("GEMINI_API_KEY"))

SUPABASE_JWT_SECRET = (
    os.getenv("SUPABASE_JWT_SECRET")
    or os.getenv("JWT_SECRET")
    or os.getenv("POSTGRES_JWT_SECRET")
)

API_ORIGINS = os.getenv("API_CORS_ORIGINS", "http://localhost:3000").split(",")

app = FastAPI()

# 3. Enable CORS (Allows frontend to talk to backend)
app.add_middleware(
    CORSMiddleware,
    allow_origins=[origin.strip() for origin in API_ORIGINS],
    allow_methods=["*"],
    allow_headers=["*"],
    allow_credentials=True,
)


class ChatRequest(BaseModel):
    message: str


class AuthContext(BaseModel):
    user_id: str
    role: str
    access_token: str


def _decode_token(token: str) -> AuthContext:
    if not SUPABASE_JWT_SECRET:
        raise HTTPException(
            status_code=500,
            detail="JWT secret not configured. Set SUPABASE_JWT_SECRET.",
        )
    try:
        payload = jwt.decode(
            token,
            SUPABASE_JWT_SECRET,
            algorithms=["HS256"],
            options={"verify_aud": False},
        )
                # Extract role from JWT payload - check multiple possible locations
        user_metadata = (
            payload.get("user_metadata")
            or payload.get("raw_user_meta_data")
            or payload.get("user", {}).get("user_metadata")
            or payload.get("user", {}).get("raw_user_meta_data")
            or {}
        )
        # Extract role from JWT payload - check multiple possible locations
        user_metadata = (
            payload.get("user_metadata")
            or payload.get("raw_user_meta_data")
            or payload.get("user", {}).get("user_metadata")
            or payload.get("user", {}).get("raw_user_meta_data")
            or {}
        )

                # Prioritize user_metadata role, ignore payload.role if it's just "authenticated"
                # Get role from user_metadata first (where admin/user is stored), fallback to payload
        role = user_metadata.get("role")
        if not role or role in ["authenticated", "anon"]:
            role = payload.get("role") if payload.get("role") not in ["authenticated", "anon"] else "user"
            
        sub = payload.get("sub") or payload.get("user_id")
        if not sub:
            raise HTTPException(status_code=401, detail="Invalid token: missing subject")
        return AuthContext(user_id=sub, role=role, access_token=token)
    except JWTError as exc:
        raise HTTPException(status_code=401, detail=f"Invalid token: {exc}") from exc


def get_current_user(authorization: str = Header(None)) -> AuthContext:
    if not authorization or not authorization.lower().startswith("bearer "):
        raise HTTPException(status_code=401, detail="Missing or invalid Authorization header")
    token = authorization.split(" ", 1)[1]
    return _decode_token(token)


def require_admin(user: AuthContext = Depends(get_current_user)) -> AuthContext:
    if user.role != "admin":
        raise HTTPException(status_code=403, detail="Admin role required")
    return user


@app.get("/products")
def get_products(authorization: str | None = Header(None)):
    token = None
    if authorization and authorization.lower().startswith("bearer "):
        token = authorization.split(" ", 1)[1]
    try:
        products = get_all_products(access_token=token)
        if products is None:
            return []
        if not isinstance(products, list):
            print(f"Warning: get_all_products returned non-list: {type(products)}")
            return []
        return products
    except Exception as e:
        print(f"Error fetching products: {e}")
        raise HTTPException(status_code=500, detail=f"Failed to fetch products from database: {str(e)}")


@app.post("/products")
def create_product(payload: ProductCreate, user: AuthContext = Depends(require_admin)):
    created = add_product(payload, access_token=user.access_token)
    if not created:
        raise HTTPException(status_code=500, detail="Failed to create product")
    return created


@app.put("/products/{product_id}")
def edit_product(product_id: int, payload: ProductUpdate, user: AuthContext = Depends(require_admin)):
    updated = update_product(product_id, payload, access_token=user.access_token)
    if updated is None:
        raise HTTPException(status_code=404, detail="Product not found or not updated")
    return updated


@app.delete("/products/{product_id}")
def remove_product(product_id: int, user: AuthContext = Depends(require_admin)):
    delete_product(product_id, access_token=user.access_token)
    return {"status": "ok"}


@app.post("/products/{product_id}/upload-image")
async def upload_product_image_endpoint(
    product_id: int,
    file: UploadFile = File(...),
    user: AuthContext = Depends(require_admin),
):
    """
    Upload an image for a product and update the product's image_url.
    """
    try:
        file_content = await file.read()

        file_extension = file.filename.split(".")[-1] if "." in file.filename else "jpg"
        file_path = f"products/product-{product_id}.{file_extension}"

        image_url = upload_product_image(
            file_path, file_content, file.content_type or "image/jpeg", access_token=user.access_token
        )

        if not image_url:
            raise HTTPException(status_code=500, detail="Failed to upload image")

        product_data = get_product_by_id(product_id, access_token=user.access_token)
        if not product_data or len(product_data) == 0:
            raise HTTPException(status_code=404, detail="Product not found")

        update_product(product_id, ProductUpdate(image_url=image_url), access_token=user.access_token)

        return {"image_url": image_url, "message": "Image uploaded successfully"}

    except HTTPException:
        raise
    except Exception as e:
        print(f"Error uploading image: {e}")
        raise HTTPException(status_code=500, detail=f"Failed to upload image: {str(e)}")


@app.post("/chat")
async def chat_with_assistant(request: ChatRequest):
    try:
        system_instruction = (
            "You are a helpful shopping assistant for a tech store.\n"
            "Use the supplied catalog context to answer questions."
        )

        model = genai.GenerativeModel(
            model_name="gemini-2.5-flash",
            system_instruction=system_instruction
        )

        response = model.generate_content(request.message)

        return {"reply": response.text}

    except Exception as e:
        print(f"Error: {e}")
        raise HTTPException(status_code=500, detail="AI Assistant is sleeping")

