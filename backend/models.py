from pydantic import BaseModel, Field
from typing import Optional
from typing import List, Optional

class ProductBase(BaseModel):
    name: str
    price: float
    description: str 
    image_urls: List[str] = []  # URL to image stored in Supabase Storage


class Product(ProductBase):
    id: int


class ProductCreate(ProductBase):
    pass

class ProductUpdate(BaseModel):
    name: Optional[str] = None
    price: Optional[float] = None
    description: Optional[str] = None
    image_urls: Optional[List[str]] = None  # Changed from image_url
    
    class Config:
        populate_by_name = True