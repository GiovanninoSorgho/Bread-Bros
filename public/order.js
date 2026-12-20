// Order page JavaScript
document.addEventListener('DOMContentLoaded', function() {
    initializeOrderPage();
});

// Global variables
let customerData = {};
let currentProduct = 'pain';
let cart = [];
let currentConfiguration = {};

// Delivery variables
let deliveryType = 'pickup';
let deliveryFee = 0;
let deliveryDistance = 0;
let deliveryMap = null;
let deliveryMarker = null;
let restaurantMarker = null;
let routeLine = null;
let searchTimeout = null;

// Restaurant coordinates — loaded from dashboard settings, default: Gatineau QC
let RESTAURANT_COORDS = { lat: 45.4765, lng: -75.7013 };
let RESTAURANT_NAME = 'Bread Bros';

// Delivery fee structure
const DELIVERY_FEES = [
    { maxKm: 3, fee: 2 },
    { maxKm: 5, fee: 3 },
    { maxKm: 8, fee: 5 },
    { maxKm: 12, fee: 7 },
];

function initializeOrderPage() {
    loadOrderSettings();
    checkOrdersOpen();

    setupProductTabs();
    setupFormValidation();
    setupPriceCalculation();
    setupVegetableTypeListeners();
    switchProduct('pain');
}

function loadOrderSettings() {
    const stored = localStorage.getItem('breadbros_settings');
    if (!stored) return;
    const s = JSON.parse(stored);

    // Migrate old Bamako defaults to Gatineau
    if (s.restaurantLat && Math.abs(s.restaurantLat - 12.6392) < 0.01) {
        s.restaurantLat = 45.4765;
        s.restaurantLng = -75.7013;
        localStorage.setItem('breadbros_settings', JSON.stringify(s));
    }

    const lat = parseFloat(s.restaurantLat);
    const lng = parseFloat(s.restaurantLng);
    if (!isNaN(lat) && !isNaN(lng)) {
        RESTAURANT_COORDS = { lat, lng };
    }
    if (s.restaurantName) {
        RESTAURANT_NAME = s.restaurantName;
    }
}

function checkOrdersOpen() {
    const stored = localStorage.getItem('breadbros_settings');
    if (!stored) return;
    const s = JSON.parse(stored);

    if (s.ordersOpen === false) {
        showOrdersClosed(s);
    }
}

function showOrdersClosed(settings) {
    const banner = document.createElement('section');
    banner.id = 'orders-closed-section';
    banner.className = 'orders-closed-section';
    banner.innerHTML = `
        <div class="container">
            <div class="orders-closed-content">
                <div class="orders-closed-icon"><i class="fas fa-store-slash"></i></div>
                <h2>Commandes temporairement fermées</h2>
                <p>Nous ne prenons pas de commandes pour le moment. Revenez bientôt!</p>
                <div class="orders-closed-info">
                    <p><i class="fas fa-calendar"></i> <strong>Jours d'ouverture :</strong> ${settings.openDays || 'Mardi - Samedi'}</p>
                    <p><i class="fas fa-clock"></i> <strong>Horaires :</strong> ${settings.openTime || '10:00'} - ${settings.closeTime || '21:00'}</p>
                    <p><i class="fas fa-truck"></i> <strong>Livraisons :</strong> ${settings.deliveryHours || '11h-13h & 17h-20h'}</p>
                </div>
                <a href="index.html" class="btn-home-closed"><i class="fas fa-home"></i> Retour à l'accueil</a>
            </div>
        </div>
    `;

    const customerSection = document.getElementById('customer-type-section');
    customerSection.style.display = 'none';
    customerSection.parentNode.insertBefore(banner, customerSection);
}

function setupVegetableTypeListeners() {
    const vegetableTypeInputs = document.querySelectorAll('input[name="pain-vegetable-type"]');
    vegetableTypeInputs.forEach(input => {
        input.addEventListener('change', function() {
            toggleVegetableOptions('pain');
        });
    });
}

// Customer Type Selection
function selectCustomerType(type) {
    const customerTypeSection = document.getElementById('customer-type-section');
    const loyaltySection = document.getElementById('loyalty-section');
    const customerInfoSection = document.getElementById('customer-info-section');
    const orderSection = document.getElementById('order-section');
    
    customerTypeSection.style.display = 'none';
    
    if (type === 'new') {
        customerInfoSection.style.display = 'block';
    } else {
        loyaltySection.style.display = 'block';
    }
}

// Loyalty Card Validation
function validateLoyalty() {
    const loyaltyNumber = document.getElementById('loyalty-number').value.toUpperCase();
    
    if (loyaltyNumber.length !== 6) {
        showNotification('Le numéro de fidélité doit contenir 6 caractères', 'error');
        return;
    }
    
    // Simple validation - in real app, this would check against database
    const initials = loyaltyNumber.substring(0, 2);
    const numbers = loyaltyNumber.substring(2);
    
    if (!/^[A-Z]{2}$/.test(initials) || !/^\d{4}$/.test(numbers)) {
        showNotification('Format invalide. Utilisez le format: AB1234', 'error');
        return;
    }
    
    // Simulate customer lookup
    customerData = {
        firstName: 'Client',
        lastName: 'Fidèle',
        email: 'client@example.com',
        phone: '+1234567890',
        loyaltyNumber: loyaltyNumber,
        loyaltyPoints: Math.floor(Math.random() * 100) + 20
    };
    
    document.getElementById('loyalty-section').style.display = 'none';
    document.getElementById('order-section').style.display = 'block';
    
    showNotification(`Bienvenue ${customerData.firstName}! Vous avez ${customerData.loyaltyPoints} points.`, 'success');
}

// Save Customer Information
function saveCustomerInfo() {
    const firstName = document.getElementById('firstName').value.trim();
    const lastName = document.getElementById('lastName').value.trim();
    const email = document.getElementById('email').value.trim();
    const phone = document.getElementById('phone').value.trim();
    
    // Validation
    if (!firstName || !lastName) {
        showNotification('Veuillez remplir vos nom et prénom', 'error');
        return;
    }
    
    if (!validateEmail(email)) {
        showNotification('Veuillez entrer un email valide', 'error');
        return;
    }
    
    if (!validatePhone(phone)) {
        showNotification('Veuillez entrer un numéro de téléphone valide', 'error');
        return;
    }
    
    // Generate loyalty number
    const initials = (firstName.charAt(0) + lastName.charAt(0)).toUpperCase();
    const lastFourDigits = phone.replace(/\D/g, '').slice(-4);
    const loyaltyNumber = initials + lastFourDigits;
    
    customerData = {
        firstName,
        lastName,
        email,
        phone,
        loyaltyNumber,
        loyaltyPoints: 0,
        isNew: true
    };
    
    document.getElementById('customer-info-section').style.display = 'none';
    document.getElementById('order-section').style.display = 'block';
    
    showNotification('Informations sauvegardées! Votre carte de fidélité sera générée après commande.', 'success');
}

// Product Tab Management
function setupProductTabs() {
    const tabs = document.querySelectorAll('.tab-btn');
    tabs.forEach(tab => {
        tab.addEventListener('click', function() {
            const product = this.textContent.toLowerCase().includes('pain') ? 'pain' :
                           this.textContent.toLowerCase().includes('box') ? 'box' :
                           this.textContent.toLowerCase().includes('combo') ? 'combo' : 'extras';
            switchProduct(product);
        });
    });
}

function switchProduct(productType) {
    currentProduct = productType;
    
    // Update tab active state
    document.querySelectorAll('.tab-btn').forEach(tab => tab.classList.remove('active'));
    document.querySelectorAll('.product-config').forEach(config => config.classList.remove('active'));
    
    // Show selected product configuration
    const targetConfig = document.getElementById(`${productType}-config`);
    if (targetConfig) {
        targetConfig.classList.add('active');
    }
    
    // Update active tab
    const tabs = document.querySelectorAll('.tab-btn');
    const tabIndex = productType === 'pain' ? 0 : 
                    productType === 'box' ? 1 : 
                    productType === 'combo' ? 2 : 3;
    if (tabs[tabIndex]) {
        tabs[tabIndex].classList.add('active');
    }
    
    // Reset configuration
    currentConfiguration = {
        type: productType,
        price: getBasePrice(productType)
    };
    
    updatePriceDisplay();
    updateAddToCartButton();
}

function getBasePrice(productType) {
    switch (productType) {
        case 'pain':
            return 0; // Price depends on meat choice
        case 'box':
            return 20;
        case 'combo':
            return 27;
        default:
            return 0;
    }
}

// Price Calculation
function setupPriceCalculation() {
    // Listen to all form inputs
    const orderSection = document.getElementById('order-section');
    if (orderSection) {
        orderSection.addEventListener('change', updateConfiguration);
        orderSection.addEventListener('input', updateConfiguration);
    }
}

function updateConfiguration() {
    const activeConfig = document.querySelector('.product-config.active');
    if (!activeConfig) return;
    
    currentConfiguration = {
        type: currentProduct,
        price: getBasePrice(currentProduct),
        options: {}
    };
    
    // Pain brochette: base = 0, price comes from meat radio data-price
    // Box/Combo: base = 20/27, extras add on top
    const basePrice = getBasePrice(currentProduct);
    let extraPrice = 0;

    const inputs = activeConfig.querySelectorAll('input, select');
    inputs.forEach(input => {
        if (input.type === 'radio' && input.checked && !input.disabled) {
            const price = parseFloat(input.dataset.price) || 0;
            if (input.name.includes('meat') && currentProduct === 'pain') {
                currentConfiguration.price = price;
            }
            currentConfiguration.options[input.name] = {
                value: input.value,
                price: price
            };
        } else if (input.type === 'checkbox' && input.checked && !input.disabled) {
            const price = parseFloat(input.dataset.price) || 0;
            extraPrice += price;
            if (!currentConfiguration.options.extras) {
                currentConfiguration.options.extras = [];
            }
            currentConfiguration.options.extras.push({
                value: input.value || input.id,
                price: price
            });
        } else if (input.tagName === 'SELECT') {
            currentConfiguration.options[input.name] = {
                value: input.value,
                price: 0
            };
        }
    });

    currentConfiguration.price += extraPrice;
    
    updatePriceDisplay();
    updateAddToCartButton();
}

function updatePriceDisplay() {
    const priceDisplay = document.getElementById('current-price');
    if (priceDisplay) {
        priceDisplay.textContent = formatPrice(currentConfiguration.price || 0);
    }
}

function updateAddToCartButton() {
    const addButton = document.querySelector('.btn-add-to-cart');
    if (!addButton) return;
    
    // Check if required fields are selected
    let isValid = false;
    
    if (currentProduct === 'pain') {
        const meatSelected = document.querySelector('input[name="pain-meat"]:checked');
        const vegetableTypeSelected = document.querySelector('input[name="pain-vegetable-type"]:checked');
        let vegetablesSelected = false;
        if (vegetableTypeSelected) {
            const vegType = vegetableTypeSelected.value === 'crus' ? 'pain-raw-vegetables' : 'pain-cooked-vegetables';
            const checkedVegs = document.querySelectorAll(`input[name="${vegType}"]:checked`);
            vegetablesSelected = checkedVegs.length > 0;
        }
        isValid = meatSelected !== null && vegetableTypeSelected !== null && vegetablesSelected;
    } else if (currentProduct === 'box') {
        const baseSelected = document.querySelector('input[name="box-base"]:checked');
        const meatSelected = document.querySelector('input[name="box-meat"]:checked');
        isValid = baseSelected && meatSelected;
    } else if (currentProduct === 'combo') {
        const meatSelected = document.querySelector('input[name="combo-meat"]:checked');
        const sideSelected = document.querySelector('input[name="combo-side"]:checked');
        const drinkSelected = document.querySelector('input[name="combo-drink"]:checked');
        isValid = meatSelected && sideSelected && drinkSelected;
    } else {
        isValid = true; // Extras don't require validation
    }
    
    addButton.disabled = !isValid;
}

// Add to Cart
function addToCart() {
    if (!currentConfiguration.type) {
        showNotification('Veuillez sélectionner un produit', 'error');
        return;
    }
    
    // Create cart item
    const cartItem = {
        id: Date.now(),
        type: currentConfiguration.type,
        price: currentConfiguration.price,
        options: { ...currentConfiguration.options },
        specialNotes: document.getElementById('special-notes')?.value || ''
    };
    
    // Add description
    cartItem.description = generateItemDescription(cartItem);
    
    cart.push(cartItem);
    updateCartCount();

    showNotification(`${cartItem.description} ajouté au panier!`, 'success');

    resetCurrentProduct();
}

function generateItemDescription(item) {
    let description = '';
    
    switch (item.type) {
        case 'pain':
            const meat = item.options['pain-meat']?.value || '';
            description = `Pain Brochette ${meat.charAt(0).toUpperCase() + meat.slice(1)}`;
            break;
        case 'box':
            const base = item.options['box-base']?.value || '';
            const boxMeat = item.options['box-meat']?.value || '';
            description = `Box Gourmande ${base} - ${boxMeat}`;
            break;
        case 'combo':
            const comboMeat = item.options['combo-meat']?.value || '';
            description = `Formule Combo ${comboMeat.charAt(0).toUpperCase() + comboMeat.slice(1)}`;
            break;
        default:
            description = item.type;
    }
    
    return description;
}

function addExtra(extraType, price) {
    const cartItem = {
        id: Date.now(),
        type: 'extra',
        subType: extraType,
        price: price,
        description: getExtraDescription(extraType),
        options: {}
    };
    
    cart.push(cartItem);
    updateCartCount();

    showNotification(`${getExtraDescription(extraType)} ajouté au panier!`, 'success');
}

function getExtraDescription(extraType) {
    const descriptions = {
        'frites': 'Frites',
        'alloco': 'Alloco',
        'bissap': 'Bissap',
        'gingembre': 'Gingembre',
        'citron-menthe': 'Citron-Menthe',
        'oeuf-boulli': 'Œuf Bouilli'
    };
    return descriptions[extraType] || extraType;
}

function resetCurrentProduct() {
    // Reset form inputs
    const activeConfig = document.querySelector('.product-config.active');
    if (activeConfig) {
        const inputs = activeConfig.querySelectorAll('input');
        inputs.forEach(input => {
            if (input.type === 'checkbox' || input.type === 'radio') {
                input.checked = false;
                input.disabled = false;
            }
        });
        
        // Hide both vegetable sections initially
        const rawVegetables = document.getElementById('pain-raw-vegetables');
        const cookedVegetables = document.getElementById('pain-cooked-vegetables');
        if (rawVegetables && cookedVegetables) {
            rawVegetables.style.display = 'none';
            cookedVegetables.style.display = 'none';
            rawVegetables.classList.remove('disabled-section');
            cookedVegetables.classList.remove('disabled-section');
        }
        
        const selects = activeConfig.querySelectorAll('select');
        selects.forEach(select => {
            select.selectedIndex = 0;
        });
    }
    
    // Reset special notes
    const specialNotes = document.getElementById('special-notes');
    if (specialNotes) {
        specialNotes.value = '';
    }
    
    // Reset configuration
    currentConfiguration = {
        type: currentProduct,
        price: getBasePrice(currentProduct)
    };
    
    updatePriceDisplay();
    updateAddToCartButton();
}

// Cart Management
function updateCartCount() {
    const cartCount = document.getElementById('cart-count');
    const cartCountMobile = document.getElementById('cart-count-mobile');
    if (cartCount) cartCount.textContent = cart.length;
    if (cartCountMobile) cartCountMobile.textContent = cart.length;
}

function goToCart() {
    if (cart.length === 0) {
        showNotification('Votre panier est vide', 'info');
        return;
    }

    document.getElementById('customer-type-section').style.display = 'none';
    document.getElementById('loyalty-section').style.display = 'none';
    document.getElementById('customer-info-section').style.display = 'none';
    document.getElementById('order-section').style.display = 'none';
    document.getElementById('delivery-section').style.display = 'none';
    document.getElementById('payment-section').style.display = 'none';
    document.getElementById('confirmation-section').style.display = 'none';

    document.getElementById('cart-section').style.display = 'block';
    updateCartDisplay();
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

function goBackToOrderFromCart() {
    document.getElementById('cart-section').style.display = 'none';
    document.getElementById('order-section').style.display = 'block';
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

function updateCartDisplay() {
    const cartItems = document.getElementById('cart-items');
    const cartTotal = document.getElementById('cart-total');
    const pointsToEarn = document.getElementById('points-to-earn');

    if (!cartItems) return;

    if (cart.length === 0) {
        cartItems.innerHTML = '<p class="empty-cart">Votre panier est vide</p>';
        if (cartTotal) cartTotal.textContent = '$0.00';
        if (pointsToEarn) pointsToEarn.textContent = '0';
        return;
    }

    let total = 0;
    cartItems.innerHTML = cart.map((item, index) => {
        total += item.price;
        return `
            <div class="cart-item">
                <div class="cart-item-details">
                    <h4>${item.description}</h4>
                    <div class="cart-item-options">
                        ${generateOptionsText(item)}
                    </div>
                    ${item.specialNotes ? `<div class="special-notes-display"><i class="fas fa-sticky-note"></i> ${item.specialNotes}</div>` : ''}
                </div>
                <div class="cart-item-actions">
                    <span class="cart-item-price">${formatPrice(item.price)}</span>
                    <div class="cart-item-buttons">
                        <button class="btn-edit" onclick="editCartItem(${item.id})" title="Modifier">
                            <i class="fas fa-pen"></i>
                        </button>
                        <button class="btn-remove" onclick="removeFromCart(${item.id})" title="Supprimer">
                            <i class="fas fa-trash"></i>
                        </button>
                    </div>
                </div>
            </div>
        `;
    }).join('');

    if (cartTotal) cartTotal.textContent = formatPrice(total);
    if (pointsToEarn) pointsToEarn.textContent = Math.floor(total * 4);
}

function editCartItem(itemId) {
    const item = cart.find(i => i.id === itemId);
    if (!item) return;

    if (item.type === 'extra') {
        showNotification('Les extras ne peuvent pas être modifiés, supprimez et rajoutez', 'info');
        return;
    }

    removeFromCart(itemId);

    document.getElementById('cart-section').style.display = 'none';
    document.getElementById('order-section').style.display = 'block';

    switchProduct(item.type);

    setTimeout(() => {
        restoreItemOptions(item);
        showNotification('Modifiez votre article puis rajoutez-le au panier', 'info');
        window.scrollTo({ top: document.getElementById('order-section').offsetTop - 100, behavior: 'smooth' });
    }, 100);
}

function restoreItemOptions(item) {
    if (!item.options) return;

    Object.keys(item.options).forEach(key => {
        if (key === 'extras') return;
        const opt = item.options[key];
        if (!opt || !opt.value) return;

        const input = document.querySelector(`input[name="${key}"][value="${opt.value}"]`);
        if (input) {
            input.checked = true;
            input.dispatchEvent(new Event('change', { bubbles: true }));
        }

        const select = document.querySelector(`select[name="${key}"]`);
        if (select) {
            select.value = opt.value;
        }
    });

    if (item.specialNotes) {
        const notes = document.getElementById('special-notes');
        if (notes) notes.value = item.specialNotes;
    }

    updateConfiguration();
}

function generateOptionsText(item) {
    const labels = {
        'pain-meat': 'Viande',
        'pain-vegetable-type': 'Légumes',
        'pain-sauces': 'Sauces',
        'box-base': 'Base',
        'box-meat': 'Viande',
        'combo-meat': 'Viande',
        'combo-sauce': 'Sauce',
        'combo-side': 'Accompagnement',
        'combo-drink': 'Boisson'
    };

    const valueLabels = {
        'poulet': 'Poulet',
        'boeuf': 'Bœuf',
        'frites': 'Frites',
        'alloco': 'Alloco',
        'banane-plantain': 'Banane Plantain',
        'crus': 'Crus',
        'cuits': 'Cuits',
        'bissap': 'Bissap',
        'gingembre': 'Gingembre',
        'citron-menthe': 'Citron-Menthe',
        'pink-mayo': 'Pink Mayo',
        'mayonnaise': 'Mayonnaise',
        'honey-mustard': 'Honey Mustard',
        'marinade-verte': 'Marinade verte',
        'piment-doux': 'Piment doux',
        'piment-frais': 'Piment frais',
        'arome-maggi': 'Arôme Maggi'
    };

    let parts = [];

    Object.keys(item.options).forEach(key => {
        if (key === 'extras') return;
        const opt = item.options[key];
        if (!opt || !opt.value) return;
        const label = labels[key] || key;
        const val = valueLabels[opt.value] || opt.value;
        parts.push(`<span class="cart-opt"><strong>${label}:</strong> ${val}</span>`);
    });

    if (item.options.extras && item.options.extras.length > 0) {
        const extraNames = item.options.extras
            .map(e => valueLabels[e.value] || e.value)
            .filter(v => v && v !== 'on');
        if (extraNames.length > 0) {
            parts.push(`<span class="cart-opt"><strong>Extras:</strong> ${extraNames.join(', ')}</span>`);
        }
    }

    return parts.join('');
}

function removeFromCart(itemId) {
    cart = cart.filter(item => item.id !== itemId);
    updateCartDisplay();
    updateCartCount();
    showNotification('Produit retiré du panier', 'info');
}

// Checkout Process
function proceedToCheckout() {
    if (cart.length === 0) {
        showNotification('Votre panier est vide', 'error');
        return;
    }

    document.getElementById('cart-section').style.display = 'none';
    document.getElementById('delivery-section').style.display = 'block';

    updateDeliverySummary();
}

function updatePaymentSummary() {
    const paymentSummary = document.getElementById('payment-order-summary');
    const paymentTotal = document.getElementById('payment-total');

    if (!paymentSummary || !paymentTotal) return;

    const subtotal = cart.reduce((sum, item) => sum + item.price, 0);
    const currentDeliveryFee = deliveryType === 'delivery' ? deliveryFee : 0;
    const total = subtotal + currentDeliveryFee;

    let html = cart.map(item => `
        <div class="payment-order-item">
            <span class="payment-item-name">${item.description}</span>
            <span class="payment-item-price">${formatPrice(item.price)}</span>
        </div>
    `).join('');

    if (deliveryType === 'delivery' && currentDeliveryFee > 0) {
        html += `
            <div class="payment-order-item" style="color: var(--secondary-color, #27AE60); font-style: italic;">
                <span class="payment-item-name"><i class="fas fa-motorcycle"></i> Frais de livraison (${deliveryDistance.toFixed(1)} km)</span>
                <span class="payment-item-price">${formatPrice(currentDeliveryFee)}</span>
            </div>
        `;
    } else if (deliveryType === 'pickup') {
        html += `
            <div class="payment-order-item" style="color: var(--text-light, #7F8C8D); font-style: italic;">
                <span class="payment-item-name"><i class="fas fa-walking"></i> Pick-up (gratuit)</span>
                <span class="payment-item-price">$0.00</span>
            </div>
        `;
    }

    paymentSummary.innerHTML = html;
    paymentTotal.textContent = formatPrice(total);

    // Fresh read of Square settings every time payment opens
    reloadSquareSettings();

    document.querySelectorAll('input[name="payment-method"]').forEach(opt => {
        opt.onchange = onPaymentMethodChange;
    });

    // Trigger UI for whichever option is already selected
    const currentSelected = document.querySelector('input[name="payment-method"]:checked');
    if (currentSelected) {
        onPaymentMethodChange.call(currentSelected);
    }
}

let squareCard = null;
let squarePayments = null;
let squareSettings = null;
let squareCardAttached = false;
let squarePaymentConfirmed = null;

function reloadSquareSettings() {
    const stored = localStorage.getItem('breadbros_settings');
    if (!stored) { squareSettings = null; return; }
    squareSettings = JSON.parse(stored);

    if (!squareSettings.squareEnabled || !squareSettings.squareAppId ||
        !squareSettings.squareAccessToken || !squareSettings.squareLocationId) {
        squareSettings = null;
        return;
    }

    if (window.location.protocol !== 'https:' && window.location.hostname !== 'localhost') {
        squareSettings = null;
        return;
    }

    if (!document.getElementById('square-web-sdk')) {
        const script = document.createElement('script');
        script.id = 'square-web-sdk';
        script.src = squareSettings.squareEnv === 'production'
            ? 'https://web.squarecdn.com/v1/square.js'
            : 'https://sandbox.web.squarecdn.com/v1/square.js';
        document.head.appendChild(script);
    }
}

function onPaymentMethodChange() {
    const payButton = document.querySelector('.btn-pay');
    const squareContainer = document.getElementById('square-card-container');
    const errEl = document.getElementById('square-errors');
    const isCard = this.value === 'card';
    const hasSquare = squareSettings !== null;

    if (isCard && hasSquare) {
        squareContainer.style.display = 'block';
        payButton.disabled = true;
        if (errEl) errEl.textContent = '';
        setTimeout(async () => {
            await attachSquareCard();
            payButton.disabled = !squareCardAttached;
        }, 300);
    } else if (isCard && !hasSquare) {
        squareContainer.style.display = 'none';
        payButton.disabled = true;
        if (errEl) errEl.textContent = 'Paiement par carte non disponible — vérifiez la configuration Square dans le dashboard ou choisissez le paiement comptant.';
    } else {
        squareContainer.style.display = 'none';
        if (errEl) errEl.textContent = '';
        payButton.disabled = false;
    }
}

async function attachSquareCard() {
    if (squareCardAttached) return;
    if (!squareSettings) return;

    const container = document.getElementById('card-container');
    const errEl = document.getElementById('square-errors');
    if (!container) return;
    errEl.textContent = 'Chargement du formulaire de paiement...';

    try {
        let waited = 0;
        while (!window.Square && waited < 15000) {
            await new Promise(r => setTimeout(r, 200));
            waited += 200;
        }
        if (!window.Square) {
            throw new Error(window.location.protocol !== 'https:'
                ? 'HTTPS requis — testez sur bread-bros.web.app'
                : 'Impossible de charger Square. Rechargez la page.');
        }

        if (!squarePayments) {
            squarePayments = window.Square.payments(
                squareSettings.squareAppId,
                squareSettings.squareLocationId
            );
        }

        if (squareCard) { try { await squareCard.destroy(); } catch (_) {} }
        squareCard = null;
        container.innerHTML = '';

        await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));

        squareCard = await squarePayments.card({
            style: {
                '.input-container': { borderRadius: '8px' },
                '.message-text': { color: '#E74C3C' }
            }
        });
        await squareCard.attach('#card-container');
        squareCardAttached = true;
        errEl.textContent = '';
    } catch (e) {
        squareCardAttached = false;
        errEl.textContent = 'Erreur: ' + (e.message || 'Formulaire indisponible.');
    }
}

function goBackToCart() {
    document.getElementById('payment-section').style.display = 'none';
    document.getElementById('cart-section').style.display = 'block';
}

function goBackToCartFromDelivery() {
    document.getElementById('delivery-section').style.display = 'none';
    document.getElementById('cart-section').style.display = 'block';
}

function goBackToDelivery() {
    document.getElementById('payment-section').style.display = 'none';
    document.getElementById('delivery-section').style.display = 'block';
}

function proceedToPayment() {
    if (deliveryType === 'delivery' && deliveryDistance === 0) {
        showNotification('Veuillez entrer votre adresse de livraison', 'error');
        return;
    }

    if (deliveryType === 'delivery' && deliveryDistance > 12) {
        showNotification('Livraison non disponible pour cette distance', 'error');
        return;
    }

    document.getElementById('delivery-section').style.display = 'none';
    document.getElementById('payment-section').style.display = 'block';
    updatePaymentSummary();
}

// ==========================================
// DELIVERY MANAGEMENT
// ==========================================

function selectDeliveryType(type) {
    deliveryType = type;

    document.getElementById('btn-pickup').classList.toggle('active', type === 'pickup');
    document.getElementById('btn-delivery').classList.toggle('active', type === 'delivery');

    const addressSection = document.getElementById('delivery-address-section');
    const feeRow = document.getElementById('delivery-fee-row');

    if (type === 'delivery') {
        addressSection.style.display = 'block';
        feeRow.style.display = 'flex';
        initDeliveryMap();
    } else {
        addressSection.style.display = 'none';
        feeRow.style.display = 'none';
        deliveryFee = 0;
        deliveryDistance = 0;
    }

    updateDeliverySummary();
}

function initDeliveryMap() {
    // Force re-read settings from localStorage every time
    const stored = localStorage.getItem('breadbros_settings');
    if (stored) {
        const s = JSON.parse(stored);
        const lat = parseFloat(s.restaurantLat);
        const lng = parseFloat(s.restaurantLng);
        if (!isNaN(lat) && !isNaN(lng) && lat !== 0 && lng !== 0) {
            RESTAURANT_COORDS = { lat, lng };
        }
        if (s.restaurantName) RESTAURANT_NAME = s.restaurantName;
    }

    const mapContainer = document.getElementById('map-container');
    mapContainer.style.display = 'block';

    if (deliveryMap) {
        deliveryMap.setView([RESTAURANT_COORDS.lat, RESTAURANT_COORDS.lng], 13);
        if (restaurantMarker) restaurantMarker.setLatLng([RESTAURANT_COORDS.lat, RESTAURANT_COORDS.lng]);
        deliveryMap.invalidateSize();
        return;
    }

    deliveryMap = L.map('delivery-map').setView([RESTAURANT_COORDS.lat, RESTAURANT_COORDS.lng], 13);

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap'
    }).addTo(deliveryMap);

    const restaurantIcon = L.divIcon({
        html: '<div style="background:#E67E22;color:white;width:36px;height:36px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:16px;box-shadow:0 2px 8px rgba(0,0,0,0.3);border:3px solid white;"><i class="fas fa-store"></i></div>',
        iconSize: [36, 36],
        iconAnchor: [18, 18],
        className: ''
    });

    restaurantMarker = L.marker([RESTAURANT_COORDS.lat, RESTAURANT_COORDS.lng], { icon: restaurantIcon })
        .addTo(deliveryMap)
        .bindPopup(`<strong>${RESTAURANT_NAME}</strong><br>Point de départ`);

    setupAddressSearch();
}

function setupAddressSearch() {
    const input = document.getElementById('delivery-address');
    const suggestionsContainer = document.getElementById('address-suggestions');

    input.addEventListener('input', function () {
        const query = this.value.trim();
        if (searchTimeout) clearTimeout(searchTimeout);

        if (query.length < 1) {
            suggestionsContainer.classList.remove('show');
            return;
        }

        const delay = query.length < 3 ? 200 : 80;
        searchTimeout = setTimeout(() => searchAddress(query), delay);
    });

    input.addEventListener('focus', function () {
        if (this.value.trim().length >= 1) {
            searchAddress(this.value.trim());
        }
    });

    input.addEventListener('keydown', function (e) {
        if (e.key === 'Escape') suggestionsContainer.classList.remove('show');
        if (e.key === 'ArrowDown') {
            e.preventDefault();
            const first = suggestionsContainer.querySelector('.address-suggestion-item');
            if (first) first.focus();
        }
    });

    document.addEventListener('click', function (e) {
        if (!e.target.closest('.address-input-wrapper')) {
            suggestionsContainer.classList.remove('show');
        }
    });
}

let searchController = null;

function searchAddress(query) {
    const suggestionsContainer = document.getElementById('address-suggestions');

    if (searchController) searchController.abort();
    searchController = new AbortController();

    const lat = RESTAURANT_COORDS.lat;
    const lng = RESTAURANT_COORDS.lng;
    const radius = 0.5;
    const viewbox = `${lng - radius},${lat - radius},${lng + radius},${lat + radius}`;

    const params = new URLSearchParams({
        format: 'json',
        q: query,
        limit: '6',
        addressdetails: '1',
        countrycodes: 'ca',
        viewbox: viewbox,
        bounded: '0'
    });

    suggestionsContainer.innerHTML = '<div class="address-suggestion-item loading"><i class="fas fa-spinner fa-spin"></i>Recherche...</div>';
    suggestionsContainer.classList.add('show');

    fetch(`https://nominatim.openstreetmap.org/search?${params}`, {
        headers: { 'Accept-Language': 'fr' },
        signal: searchController.signal
    })
        .then(r => r.json())
        .then(results => {
            if (results.length === 0) {
                suggestionsContainer.innerHTML = '<div class="address-suggestion-item"><i class="fas fa-info-circle"></i>Aucun résultat — précisez l\'adresse</div>';
                suggestionsContainer.classList.add('show');
                return;
            }

            results.sort((a, b) => {
                const distA = Math.hypot(a.lat - lat, a.lon - lng);
                const distB = Math.hypot(b.lat - lat, b.lon - lng);
                return distA - distB;
            });

            suggestionsContainer.innerHTML = results.map((r, i) => {
                const parts = r.display_name.split(', ');
                const main = parts.slice(0, 2).join(', ');
                const secondary = parts.slice(2, 5).join(', ');
                const escapedName = r.display_name.replace(/'/g, "\\'").replace(/"/g, '&quot;');
                return `
                    <div class="address-suggestion-item" tabindex="0"
                         onclick="selectAddress(${r.lat}, ${r.lon}, '${escapedName}')"
                         onkeydown="if(event.key==='Enter')this.click()">
                        <i class="fas fa-map-marker-alt"></i>
                        <div class="suggestion-text">
                            <span class="suggestion-main">${main}</span>
                            <span class="suggestion-secondary">${secondary}</span>
                        </div>
                    </div>
                `;
            }).join('');

            suggestionsContainer.classList.add('show');
        })
        .catch(e => {
            if (e.name === 'AbortError') return;
            suggestionsContainer.innerHTML = '<div class="address-suggestion-item"><i class="fas fa-exclamation-triangle"></i>Erreur de connexion</div>';
            suggestionsContainer.classList.add('show');
        });
}

function selectAddress(lat, lon, displayName) {
    document.getElementById('delivery-address').value = displayName;
    document.getElementById('address-suggestions').classList.remove('show');

    setDeliveryLocation(lat, lon);
}

function detectMyPosition() {
    const btn = document.querySelector('.btn-locate');
    btn.classList.add('loading');
    btn.querySelector('i').className = 'fas fa-spinner';

    if (!navigator.geolocation) {
        showNotification('La géolocalisation n\'est pas supportée par votre navigateur', 'error');
        btn.classList.remove('loading');
        btn.querySelector('i').className = 'fas fa-crosshairs';
        return;
    }

    navigator.geolocation.getCurrentPosition(
        function (position) {
            const lat = position.coords.latitude;
            const lon = position.coords.longitude;

            reverseGeocode(lat, lon);
            setDeliveryLocation(lat, lon);

            btn.classList.remove('loading');
            btn.querySelector('i').className = 'fas fa-crosshairs';
        },
        function (error) {
            let msg = 'Impossible d\'obtenir votre position';
            if (error.code === 1) msg = 'Vous avez refusé l\'accès à la localisation';
            else if (error.code === 2) msg = 'Position non disponible';
            else if (error.code === 3) msg = 'Délai d\'attente dépassé';

            showNotification(msg, 'error');
            btn.classList.remove('loading');
            btn.querySelector('i').className = 'fas fa-crosshairs';
        },
        { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
    );
}

function reverseGeocode(lat, lon) {
    const url = `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lon}&addressdetails=1`;

    fetch(url, {
        headers: { 'Accept-Language': 'fr' }
    })
        .then(response => response.json())
        .then(result => {
            if (result.display_name) {
                document.getElementById('delivery-address').value = result.display_name;
            }
        })
        .catch(() => { });
}

function setDeliveryLocation(lat, lon) {
    if (!deliveryMap) return;

    const deliveryIcon = L.divIcon({
        html: '<div style="background:#27AE60;color:white;width:36px;height:36px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:16px;box-shadow:0 2px 8px rgba(0,0,0,0.3);border:3px solid white;"><i class="fas fa-home"></i></div>',
        iconSize: [36, 36],
        iconAnchor: [18, 18],
        className: ''
    });

    if (deliveryMarker) deliveryMap.removeLayer(deliveryMarker);
    if (routeLine) deliveryMap.removeLayer(routeLine);

    deliveryMarker = L.marker([lat, lon], { icon: deliveryIcon })
        .addTo(deliveryMap)
        .bindPopup('<strong>Votre adresse</strong>')
        .openPopup();

    routeLine = L.polyline(
        [[RESTAURANT_COORDS.lat, RESTAURANT_COORDS.lng], [lat, lon]],
        { color: '#E67E22', weight: 3, dashArray: '8, 8', opacity: 0.8 }
    ).addTo(deliveryMap);

    const bounds = L.latLngBounds(
        [RESTAURANT_COORDS.lat, RESTAURANT_COORDS.lng],
        [lat, lon]
    );
    deliveryMap.fitBounds(bounds, { padding: [50, 50] });

    const distance = calculateDistance(
        RESTAURANT_COORDS.lat, RESTAURANT_COORDS.lng,
        lat, lon
    );

    deliveryDistance = distance;
    deliveryFee = calculateDeliveryFee(distance);

    displayDeliveryInfo(distance, deliveryFee);
    updateDeliverySummary();
}

function calculateDistance(lat1, lon1, lat2, lon2) {
    const R = 6371;
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;
    const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
        Math.sin(dLon / 2) * Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
}

function calculateDeliveryFee(distanceKm) {
    for (const tier of DELIVERY_FEES) {
        if (distanceKm <= tier.maxKm) return tier.fee;
    }
    return -1; // unavailable
}

function displayDeliveryInfo(distance, fee) {
    const infoCard = document.getElementById('delivery-info-card');
    const continueBtn = document.getElementById('btn-continue-delivery');

    document.getElementById('delivery-distance').textContent = `${distance.toFixed(1)} km`;

    const estimatedMinutes = Math.round(distance * 4 + 10);
    document.getElementById('delivery-time').textContent = `${estimatedMinutes} min`;

    const existingMsg = document.querySelector('.delivery-unavailable-msg');
    if (existingMsg) existingMsg.remove();

    if (fee === -1) {
        document.getElementById('delivery-fee').textContent = 'N/A';
        infoCard.style.display = 'block';
        infoCard.style.borderColor = '#E74C3C';

        const msg = document.createElement('div');
        msg.className = 'delivery-unavailable-msg';
        msg.innerHTML = '<i class="fas fa-exclamation-circle"></i>Livraison non disponible au-delà de 12 km.<br>Veuillez choisir le pick-up ou une adresse plus proche.';
        infoCard.insertAdjacentElement('afterend', msg);

        continueBtn.disabled = true;
        deliveryFee = 0;
    } else {
        document.getElementById('delivery-fee').textContent = `$${fee}`;
        infoCard.style.display = 'block';
        infoCard.style.borderColor = '#27AE60';
        continueBtn.disabled = false;
        deliveryFee = fee;
    }
}

function updateDeliverySummary() {
    const subtotal = cart.reduce((sum, item) => sum + item.price, 0);
    const total = subtotal + (deliveryType === 'delivery' ? deliveryFee : 0);

    const subtotalEl = document.getElementById('delivery-subtotal');
    const feeAmountEl = document.getElementById('delivery-fee-amount');
    const totalEl = document.getElementById('delivery-total');

    if (subtotalEl) subtotalEl.textContent = formatPrice(subtotal);
    if (feeAmountEl) feeAmountEl.textContent = deliveryFee > 0 ? formatPrice(deliveryFee) : 'Gratuit';
    if (totalEl) totalEl.textContent = formatPrice(total);
}

async function processPayment() {
    const selectedPayment = document.querySelector('input[name="payment-method"]:checked');

    if (!selectedPayment) {
        showNotification('Veuillez sélectionner un mode de paiement', 'error');
        return;
    }

    const subtotal = cart.reduce((sum, item) => sum + item.price, 0);
    const currentDeliveryFee = deliveryType === 'delivery' ? deliveryFee : 0;
    const total = subtotal + currentDeliveryFee;
    const pointsEarned = Math.floor(subtotal * 4);

    if (selectedPayment.value === 'card' && !squareSettings) {
        showNotification('Paiement par carte non disponible. Veuillez choisir le paiement comptant.', 'error');
        return;
    }

    if (selectedPayment.value === 'card' && squareSettings) {
        if (!squareCard || !squareCardAttached) {
            showNotification('Le formulaire de carte n\'est pas prêt. Veuillez patienter ou réessayer.', 'error');
            return;
        }
    }

    if (selectedPayment.value === 'card' && squareSettings && squareCard) {
        const payBtn = document.querySelector('.btn-pay');
        payBtn.disabled = true;
        payBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Traitement...';
        const errEl = document.getElementById('square-errors');
        errEl.textContent = '';

        try {
            const tokenResult = await squareCard.tokenize();
            if (tokenResult.status !== 'OK') {
                errEl.textContent = tokenResult.errors?.map(e => e.message).join(', ') || 'Erreur de carte';
                payBtn.disabled = false;
                payBtn.innerHTML = '<i class="fas fa-lock"></i> Confirmer et payer';
                return;
            }

            const payResponse = await fetch('/api/pay', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    sourceId: tokenResult.token,
                    amount: total,
                    currency: 'CAD',
                    accessToken: squareSettings.squareAccessToken,
                    environment: squareSettings.squareEnv,
                    orderDetails: {
                        items: cart.map(i => i.description).join(', '),
                        customerName: `${customerData.firstName} ${customerData.lastName}`
                    }
                })
            });

            const payResult = await payResponse.json();

            if (!payResult.success || !payResult.paid) {
                errEl.textContent = payResult.error || 'Le paiement a échoué. Votre carte n\'a pas été débitée.';
                payBtn.disabled = false;
                payBtn.innerHTML = '<i class="fas fa-lock"></i> Confirmer et payer';
                return;
            }

            squarePaymentConfirmed = {
                paymentId: payResult.paymentId,
                status: payResult.status,
                receiptUrl: payResult.receiptUrl,
                amountCharged: payResult.amountCharged
            };

        } catch (e) {
            errEl.textContent = 'Erreur de connexion au serveur de paiement. Votre carte n\'a pas été débitée.';
            payBtn.disabled = false;
            payBtn.innerHTML = '<i class="fas fa-lock"></i> Confirmer et payer';
            return;
        }
    }

    if (customerData.isNew) {
        customerData.loyaltyPoints = pointsEarned;
    } else {
        customerData.loyaltyPoints += pointsEarned;
    }

    const payMethod = (selectedPayment.value === 'card' && squareSettings) ? 'square' : selectedPayment.value;
    showOrderConfirmation(total, pointsEarned, payMethod);
}

function showOrderConfirmation(total, pointsEarned, paymentMethod) {
    saveOrderToDashboard(total, paymentMethod);

    document.getElementById('order-section').style.display = 'none';
    document.getElementById('cart-section').style.display = 'none';
    document.getElementById('delivery-section').style.display = 'none';
    document.getElementById('payment-section').style.display = 'none';

    const confirmationSection = document.getElementById('confirmation-section');
    confirmationSection.style.display = 'block';

    const loyaltyInfo = document.getElementById('loyalty-info');

    let paymentHtml = '';
    if (paymentMethod === 'square' && squarePaymentConfirmed) {
        paymentHtml = `
            <div style="background:#EAFAF1;border:1px solid #27AE60;border-radius:12px;padding:16px;margin-bottom:16px;text-align:left;">
                <p style="color:#27AE60;font-weight:700;margin-bottom:8px;"><i class="fas fa-check-circle"></i> Paiement confirmé</p>
                <p style="font-size:0.85rem;color:#2C3E50;">Montant débité: <strong>$${squarePaymentConfirmed.amountCharged.toFixed(2)}</strong></p>
                <p style="font-size:0.85rem;color:#2C3E50;">ID: <code style="background:#f0f0f0;padding:2px 6px;border-radius:4px;font-size:0.8rem;">${squarePaymentConfirmed.paymentId}</code></p>
                ${squarePaymentConfirmed.receiptUrl ? `<p style="margin-top:8px;"><a href="${squarePaymentConfirmed.receiptUrl}" target="_blank" style="color:#27AE60;font-weight:600;text-decoration:none;"><i class="fas fa-receipt"></i> Voir le reçu</a></p>` : ''}
            </div>
        `;
    } else if (paymentMethod === 'cash') {
        paymentHtml = `
            <div style="background:#FEF9E7;border:1px solid #F39C12;border-radius:12px;padding:16px;margin-bottom:16px;">
                <p style="color:#F39C12;font-weight:700;"><i class="fas fa-money-bill-wave"></i> Paiement comptant</p>
                <p style="font-size:0.85rem;color:#7F8C8D;">À régler à la livraison ou au retrait: <strong>$${total.toFixed(2)}</strong></p>
            </div>
        `;
    }

    if (customerData.isNew) {
        loyaltyInfo.innerHTML = `
            ${paymentHtml}
            <h3>Carte de fidélité créée !</h3>
            <div class="loyalty-card-display">${customerData.loyaltyNumber}</div>
            <p>Conservez ce numéro pour vos prochaines commandes</p>
            <p>Points gagnés: <strong>${pointsEarned} points</strong></p>
            <p>Total de vos points: <strong>${customerData.loyaltyPoints} points</strong></p>
        `;
    } else {
        loyaltyInfo.innerHTML = `
            ${paymentHtml}
            <h3>Points de fidélité mis à jour</h3>
            <p>Points gagnés: <strong>${pointsEarned} points</strong></p>
            <p>Total de vos points: <strong>${customerData.loyaltyPoints} points</strong></p>
        `;
    }

    const customerContact = document.getElementById('customer-contact');
    if (customerContact) {
        customerContact.innerHTML = `
            <strong>${customerData.firstName} ${customerData.lastName}</strong><br>
            <i class="fas fa-envelope" style="color:#E67E22;"></i> ${customerData.email}<br>
            <i class="fas fa-phone" style="color:#E67E22;"></i> ${customerData.phone}
        `;
    }

    showNotification('Commande confirmée!', 'success');
}

function startNewOrder() {
    cart = [];
    currentConfiguration = {};
    deliveryType = 'pickup';
    deliveryFee = 0;
    deliveryDistance = 0;
    squareCardAttached = false;
    squarePaymentConfirmed = null;

    document.getElementById('confirmation-section').style.display = 'none';
    document.getElementById('delivery-section').style.display = 'none';
    document.getElementById('payment-section').style.display = 'none';
    document.getElementById('customer-type-section').style.display = 'block';

    const addressInput = document.getElementById('delivery-address');
    if (addressInput) addressInput.value = '';

    if (deliveryMarker && deliveryMap) {
        deliveryMap.removeLayer(deliveryMarker);
        deliveryMarker = null;
    }
    if (routeLine && deliveryMap) {
        deliveryMap.removeLayer(routeLine);
        routeLine = null;
    }

    const infoCard = document.getElementById('delivery-info-card');
    if (infoCard) infoCard.style.display = 'none';

    const unavailableMsg = document.querySelector('.delivery-unavailable-msg');
    if (unavailableMsg) unavailableMsg.remove();

    updateCartCount();
    resetCurrentProduct();
}

// Form Validation
function setupFormValidation() {
    const forms = document.querySelectorAll('form');
    forms.forEach(form => {
        form.addEventListener('submit', function(e) {
            e.preventDefault();
        });
    });
}

// Utility functions from main script
function toggleVegetableOptions(productType) {
    const rawVegetables = document.getElementById(`${productType}-raw-vegetables`);
    const cookedVegetables = document.getElementById(`${productType}-cooked-vegetables`);
    const vegetableTypeInputs = document.querySelectorAll(`input[name="${productType}-vegetable-type"]`);
    
    let selectedType = null;
    vegetableTypeInputs.forEach(input => {
        if (input.checked) {
            selectedType = input.value;
        }
    });
    
    if (selectedType === 'crus') {
        // Show raw vegetables, hide and disable cooked
        rawVegetables.style.display = 'block';
        rawVegetables.classList.remove('disabled-section');
        cookedVegetables.style.display = 'block';
        cookedVegetables.classList.add('disabled-section');
        
        // Enable raw vegetable checkboxes
        const rawCheckboxes = rawVegetables.querySelectorAll('input[type="checkbox"]');
        rawCheckboxes.forEach(checkbox => {
            checkbox.disabled = false;
        });
        
        // Disable and uncheck cooked vegetable checkboxes
        const cookedCheckboxes = cookedVegetables.querySelectorAll('input[type="checkbox"]');
        cookedCheckboxes.forEach(checkbox => {
            checkbox.disabled = true;
            checkbox.checked = false;
        });
        
    } else if (selectedType === 'cuits') {
        // Show cooked vegetables, hide and disable raw
        cookedVegetables.style.display = 'block';
        cookedVegetables.classList.remove('disabled-section');
        rawVegetables.style.display = 'block';
        rawVegetables.classList.add('disabled-section');
        
        // Enable cooked vegetable checkboxes
        const cookedCheckboxes = cookedVegetables.querySelectorAll('input[type="checkbox"]');
        cookedCheckboxes.forEach(checkbox => {
            checkbox.disabled = false;
        });
        
        // Disable and uncheck raw vegetable checkboxes
        const rawCheckboxes = rawVegetables.querySelectorAll('input[type="checkbox"]');
        rawCheckboxes.forEach(checkbox => {
            checkbox.disabled = true;
            checkbox.checked = false;
        });
        
    } else {
        // No selection, hide both sections
        rawVegetables.style.display = 'none';
        cookedVegetables.style.display = 'none';
    }
    
    // Update configuration after toggling
    updateConfiguration();
}

function showNotification(message, type = 'info') {
    const notification = document.createElement('div');
    notification.className = `notification notification-${type}`;
    notification.textContent = message;
    notification.style.cssText = `
        position: fixed;
        top: 100px;
        right: 20px;
        background: ${type === 'success' ? '#27AE60' : type === 'error' ? '#E74C3C' : '#3498DB'};
        color: white;
        padding: 15px 20px;
        border-radius: 8px;
        box-shadow: 0 4px 12px rgba(0,0,0,0.15);
        z-index: 10000;
        transform: translateX(100%);
        transition: transform 0.3s ease;
        max-width: 300px;
        font-weight: 500;
    `;
    
    document.body.appendChild(notification);
    
    // Animate in
    setTimeout(() => {
        notification.style.transform = 'translateX(0)';
    }, 100);
    
    // Animate out and remove
    setTimeout(() => {
        notification.style.transform = 'translateX(100%)';
        setTimeout(() => {
            if (notification.parentNode) {
                notification.parentNode.removeChild(notification);
            }
        }, 300);
    }, 3000);
}

function formatPrice(price) {
    return `$${price.toFixed(2)}`;
}

function validateEmail(email) {
    const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return re.test(email);
}

function validatePhone(phone) {
    const re = /^[\+]?[1-9][\d]{0,15}$/;
    return re.test(phone.replace(/\s/g, ''));
}

// ==========================================
// SAVE ORDER TO DASHBOARD
// ==========================================

function saveOrderToDashboard(total, paymentMethod) {
    const DASHBOARD_KEY = 'breadbros_dashboard';
    const stored = localStorage.getItem(DASHBOARD_KEY);
    const data = stored ? JSON.parse(stored) : { orders: [], customers: [], notifications: [] };

    const now = new Date().toISOString();
    const orderId = String(Date.now()).slice(-6);

    const orderItems = cart.map(item => ({
        type: item.type,
        description: item.description,
        price: item.price,
        options: item.options || {}
    }));

    const order = {
        id: orderId,
        customer: {
            firstName: customerData.firstName || '',
            lastName: customerData.lastName || '',
            email: customerData.email || '',
            phone: customerData.phone || '',
            loyaltyNumber: customerData.loyaltyNumber || ''
        },
        items: orderItems,
        total: total,
        paymentMethod: paymentMethod || 'cash',
        status: paymentMethod === 'square' ? 'confirmed' : 'new',
        statusHistory: [
            { status: 'new', timestamp: now }
        ],
        specialNotes: cart.map(i => i.specialNotes).filter(Boolean).join('; '),
        deliveryType: deliveryType,
        deliveryAddress: deliveryType === 'delivery' ? (document.getElementById('delivery-address')?.value || '') : '',
        deliveryFee: deliveryType === 'delivery' ? deliveryFee : 0,
        squarePaymentId: squarePaymentConfirmed?.paymentId || null,
        createdAt: now
    };

    if (paymentMethod === 'square') {
        order.statusHistory.push({ status: 'confirmed', timestamp: now });
    }

    data.orders.unshift(order);

    const existingCustomer = data.customers.find(c => c.email === customerData.email);
    if (!existingCustomer && customerData.email) {
        data.customers.push({
            id: 'cust_' + Date.now(),
            firstName: customerData.firstName || '',
            lastName: customerData.lastName || '',
            email: customerData.email || '',
            phone: customerData.phone || '',
            loyaltyNumber: customerData.loyaltyNumber || '',
            loyaltyPoints: customerData.loyaltyPoints || 0,
            isNew: customerData.isNew || false,
            createdAt: now
        });
    } else if (existingCustomer) {
        existingCustomer.loyaltyPoints = customerData.loyaltyPoints || existingCustomer.loyaltyPoints;
    }

    data.notifications.unshift({
        id: Date.now(),
        message: `Nouvelle commande #${orderId} - ${customerData.firstName} ${customerData.lastName} - $${total.toFixed(2)}`,
        timestamp: now,
        read: false
    });

    localStorage.setItem(DASHBOARD_KEY, JSON.stringify(data));
}