from fastapi import FastAPI, HTTPException
from pydantic import BaseModel
from fastapi.middleware.cors import CORSMiddleware
import os
import google.generativeai as genai
from dotenv import load_dotenv

# 1. Load Environment Variables
load_dotenv()

# 2. Configure Gemini
genai.configure(api_key=os.getenv("GEMINI_API_KEY"))

app = FastAPI()

# 3. Enable CORS (Allows frontend to talk to backend)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# 4. Mock Database
products = [
    {"id": 1, "name": "Minimalist Watch", "price": 120, "desc": "Sleek design, leather strap."},
    {"id": 2, "name": "Mechanical Keyboard", "price": 85, "desc": "Clicky blue switches, RGB."},
    {"id": 3, "name": "Noise Cancelling Headphones", "price": 250, "desc": "Active noise cancellation."},
    {"id": 4, "name": "Gaming Mouse", "price": 45, "desc": "High DPI, programmable buttons."},
    {"id": 5, "name": "Gaming Mouse", "price": 45, "desc": "High DPI, programmable buttons."},
]

class ChatRequest(BaseModel):
    message: str

@app.get("/products")
def get_products():
    return products

@app.post("/chat")
def chat_with_assistant(request: ChatRequest):
    try:
        # Prepare the System Instruction (The "Context")
        system_instruction = (
            "You are a helpful shopping assistant for a tech store.\n"
            f"Here is our current inventory: {str(products)}.\n"
            "Answer user questions based ONLY on this inventory. "
            "If a user asks for something we don't have, politely decline."
        )

        # Initialize the Model
        model = genai.GenerativeModel(
            model_name="gemini-2.5-flash",
            system_instruction=system_instruction
        )

        # Generate Response
        response = model.generate_content(request.message)
        
        return {"reply": response.text}

    except Exception as e:
        # Simple error handling to help you debug
        print(f"Error: {e}")
        raise HTTPException(status_code=500, detail="AI Assistant is sleeping")

# To run: uvicorn main:app --reload --port 8000