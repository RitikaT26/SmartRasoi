from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import List

app = FastAPI(title="SmartRasoi API")

# Enable CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Mock Data
INGREDIENTS_DB = [
    {"id": 1, "name": "Paneer", "calories_per_100g": 265, "protein": 14, "carbs": 1.2},
    {"id": 2, "name": "Daal (Moong)", "calories_per_100g": 347, "protein": 24, "carbs": 63},
    {"id": 3, "name": "Spinach", "calories_per_100g": 23, "protein": 2.9, "carbs": 3.6},
    {"id": 4, "name": "Rice", "calories_per_100g": 130, "protein": 2.7, "carbs": 28},
    {"id": 5, "name": "Chicken Breast", "calories_per_100g": 165, "protein": 31, "carbs": 0},
    {"id": 6, "name": "Roti (Whole Wheat)", "calories_per_100g": 297, "protein": 10, "carbs": 60},
]

# Models
class Ingredient(BaseModel):
    id: int
    name: str
    calories_per_100g: float
    protein: float
    carbs: float

class InventoryItem(BaseModel):
    id: int
    quantity_g: float

class CalculateVitalsRequest(BaseModel):
    ingredients: List[InventoryItem]

class CalculateVitalsResponse(BaseModel):
    total_calories: float
    total_protein: float
    total_carbs: float
    health_grade: str

class ChatRequest(BaseModel):
    message: str
    inventory: List[str]

class ChatResponse(BaseModel):
    reply: str


@app.get("/ingredients", response_model=List[Ingredient])
def get_ingredients():
    return INGREDIENTS_DB

@app.post("/calculate-vitals", response_model=CalculateVitalsResponse)
def calculate_vitals(request: CalculateVitalsRequest):
    total_calories = 0.0
    total_protein = 0.0
    total_carbs = 0.0
    
    db_map = {item["id"]: item for item in INGREDIENTS_DB}
    
    for item in request.ingredients:
        db_item = db_map.get(item.id)
        if db_item:
            ratio = item.quantity_g / 100.0
            total_calories += db_item["calories_per_100g"] * ratio
            total_protein += db_item["protein"] * ratio
            total_carbs += db_item["carbs"] * ratio
            
    # Simple Health Grade Logic
    grade = "C"
    if total_protein > 20 and total_calories < 600:
        grade = "A"
    elif total_protein > 10 and total_calories < 800:
        grade = "B"
    elif total_calories > 1000:
        grade = "D"
        if total_carbs > 150:
            grade = "F"
            
    return CalculateVitalsResponse(
        total_calories=round(total_calories, 2),
        total_protein=round(total_protein, 2),
        total_carbs=round(total_carbs, 2),
        health_grade=grade
    )

@app.post("/rasoi-gpt", response_model=ChatResponse)
def rasoi_gpt(request: ChatRequest):
    msg = request.message.lower()
    reply = "I'm your SmartRasoi Assistant! How can I help you cook healthy today?"
    
    if "leftovers" in msg:
        inv_str = ", ".join(request.inventory) if request.inventory else "nothing"
        reply = f"Since you have {inv_str} left, let's make something creative! If you have rice and daal, a quick Khichdi is perfect."
    elif "healthy" in msg:
        reply = "For a healthy meal, focus on protein-rich ingredients like Daal, Paneer, or Chicken, paired with plenty of Spinach!"
    elif "traditional" in msg:
        reply = "Traditional Indian meals offer great balance. Try some fresh Roti with a comforting bowl of Daal."
        
    return ChatResponse(reply=reply)
