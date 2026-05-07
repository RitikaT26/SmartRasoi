const API_BASE_URL = "http://localhost:8000";

// State
let inventory = [];
let availableIngredients = [];

// DOM Elements
document.addEventListener("DOMContentLoaded", () => {
    initApp();
});

async function initApp() {
    // 1. Fetch available ingredients
    try {
        const response = await fetch(`${API_BASE_URL}/ingredients`);
        if (response.ok) {
            availableIngredients = await response.json();
            populateIngredientSelect();
        }
    } catch (e) {
        console.error("Error fetching ingredients:", e);
    }

    // 2. Setup intersection observers for smooth reveal
    setupIntersectionObserver();

    // 3. Setup event listeners
    setupEventListeners();
    
    // 4. Initial calculations if needed
    updateUI();
}

function populateIngredientSelect() {
    const select = document.getElementById("ingredient-select");
    if (!select) return;
    
    availableIngredients.forEach(ing => {
        const option = document.createElement("option");
        option.value = ing.id;
        option.textContent = ing.name;
        select.appendChild(option);
    });
}

function setupEventListeners() {
    // Add Ingredient Form
    const addForm = document.getElementById("add-ingredient-form");
    if (addForm) {
        addForm.addEventListener("submit", (e) => {
            e.preventDefault();
            const id = parseInt(document.getElementById("ingredient-select").value);
            const qty = parseFloat(document.getElementById("ingredient-qty").value);
            
            if (id && qty) {
                addToInventory(id, qty);
                addForm.reset();
            }
        });
    }

    // Chat UI
    const fab = document.getElementById("chat-fab");
    const chatWindow = document.getElementById("chat-window");
    const closeChat = document.getElementById("close-chat");
    const chatInput = document.getElementById("chat-input-field");
    const sendBtn = document.getElementById("send-chat-btn");

    if (fab && chatWindow) {
        fab.addEventListener("click", () => {
            chatWindow.style.display = chatWindow.style.display === "flex" ? "none" : "flex";
        });

        closeChat.addEventListener("click", () => {
            chatWindow.style.display = "none";
        });

        const sendMessage = () => {
            const msg = chatInput.value.trim();
            if (msg) {
                appendChatMessage(msg, "user");
                chatInput.value = "";
                sendToRasoiGPT(msg);
            }
        };

        sendBtn.addEventListener("click", sendMessage);
        chatInput.addEventListener("keypress", (e) => {
            if (e.key === "Enter") sendMessage();
        });
    }
}

function setupIntersectionObserver() {
    const reveals = document.querySelectorAll(".reveal");
    const observer = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                entry.target.classList.add("active");
            }
        });
    }, { threshold: 0.1 });

    reveals.forEach(reveal => observer.observe(reveal));
}

function addToInventory(id, qty) {
    const existing = inventory.find(i => i.id === id);
    if (existing) {
        existing.quantity_g += qty;
    } else {
        inventory.push({ id, quantity_g: qty });
    }
    updateUI();
}

async function updateUI() {
    renderInventory();
    await calculateVitals();
}

function renderInventory() {
    const list = document.getElementById("inventory-list");
    if (!list) return;

    list.innerHTML = "";
    if (inventory.length === 0) {
        list.innerHTML = "<li class='inventory-item' style='justify-content:center; color:#757575;'>Your Rasoi is empty.</li>";
        return;
    }

    inventory.forEach(item => {
        const ing = availableIngredients.find(a => a.id === item.id);
        if (ing) {
            const li = document.createElement("li");
            li.className = "inventory-item";
            li.innerHTML = `
                <span class="item-name">${ing.name}</span>
                <span class="item-qty">${item.quantity_g}g</span>
            `;
            list.appendChild(li);
        }
    });
}

async function calculateVitals() {
    const vitalsCard = document.getElementById("vitals-card");
    if (!vitalsCard || inventory.length === 0) {
        resetVitalsUI();
        return;
    }

    try {
        const response = await fetch(`${API_BASE_URL}/calculate-vitals`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ ingredients: inventory })
        });
        
        if (response.ok) {
            const data = await response.json();
            document.getElementById("val-calories").textContent = `${data.total_calories} kcal`;
            document.getElementById("val-protein").textContent = `${data.total_protein}g`;
            document.getElementById("val-carbs").textContent = `${data.total_carbs}g`;
            
            const gradeEl = document.getElementById("health-grade-val");
            gradeEl.textContent = data.health_grade;
            
            // Color code grade
            if (data.health_grade === 'A') gradeEl.style.borderColor = '#4CAF50';
            else if (data.health_grade === 'B') gradeEl.style.borderColor = '#8BC34A';
            else if (data.health_grade === 'C') gradeEl.style.borderColor = '#FFC107';
            else gradeEl.style.borderColor = '#F44336';
        }
    } catch (e) {
        console.error("Error calculating vitals:", e);
    }
}

function resetVitalsUI() {
    if(document.getElementById("val-calories")) {
        document.getElementById("val-calories").textContent = "0 kcal";
        document.getElementById("val-protein").textContent = "0g";
        document.getElementById("val-carbs").textContent = "0g";
        document.getElementById("health-grade-val").textContent = "-";
        document.getElementById("health-grade-val").style.borderColor = "var(--color-healthy-green)";
    }
}

async function sendToRasoiGPT(message) {
    const invNames = inventory.map(i => {
        const ing = availableIngredients.find(a => a.id === i.id);
        return ing ? ing.name : "";
    }).filter(n => n);

    appendChatMessage("Typing...", "bot", "loading-msg");

    try {
        const response = await fetch(`${API_BASE_URL}/rasoi-gpt`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ message: message, inventory: invNames })
        });

        const loadingMsg = document.getElementById("loading-msg");
        if (loadingMsg) loadingMsg.remove();

        if (response.ok) {
            const data = await response.json();
            appendChatMessage(data.reply, "bot");
        } else {
            appendChatMessage("Sorry, I'm having trouble connecting to the kitchen.", "bot");
        }
    } catch (e) {
        const loadingMsg = document.getElementById("loading-msg");
        if (loadingMsg) loadingMsg.remove();
        appendChatMessage("Network error.", "bot");
    }
}

function appendChatMessage(text, sender, id = null) {
    const body = document.getElementById("chat-body");
    if (!body) return;

    const div = document.createElement("div");
    div.className = `chat-message message-${sender}`;
    if (id) div.id = id;
    div.textContent = text;
    
    body.appendChild(div);
    body.scrollTop = body.scrollHeight;
}
