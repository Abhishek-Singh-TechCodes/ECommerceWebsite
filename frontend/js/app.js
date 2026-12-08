const FALLBACK_PRODUCTS = [
    { id: 1, name: "Wireless Mouse", category: "Accessories", price: 799, stock: 25, imageUrl: "images/mouse.jpg", description: "Compact 2.4GHz optical mouse with quiet clicks and ergonomic grip." },
    { id: 2, name: "Mechanical Keyboard", category: "Accessories", price: 2499, stock: 14, imageUrl: "images/keyboard.jpg", description: "Tenkeyless wired keyboard with tactile switches and detachable USB-C cable." },
    { id: 3, name: "USB-C Multiport Hub", category: "Accessories", price: 1299, stock: 18, imageUrl: "images/hub.jpg", description: "Aluminum 5-in-1 adapter with HDMI, two USB 3.0 ports, and SD reader." },
    { id: 4, name: "Padded Laptop Sleeve (15\")", category: "Bags", price: 649, stock: 30, imageUrl: "images/sleeve.jpg", description: "Water-resistant sleeve with soft fleece lining and front charger pocket." },
    { id: 5, name: "Campus Daypack", category: "Bags", price: 1499, stock: 16, imageUrl: "images/backpack.jpg", description: "22L everyday backpack with padded 15.6-inch laptop compartment." },
    { id: 6, name: "LED Study Desk Lamp", category: "Study", price: 899, stock: 20, imageUrl: "images/lamp.jpg", description: "Foldable desk lamp with three brightness levels and USB charging." },
    { id: 7, name: "Ruled Notebook Set (Pack of 3)", category: "Study", price: 299, stock: 50, imageUrl: "images/notebooks.jpg", description: "A5 hardbound notebooks with 160 thick pages each." },
    { id: 8, name: "Insulated Steel Bottle", category: "Lifestyle", price: 549, stock: 35, imageUrl: "images/bottle.jpg", description: "750ml double-wall stainless steel bottle for hot and cold drinks." }
];

const FREE_SHIPPING_THRESHOLD = 999;
const DELIVERY_FEE = 49;

const state = {
    products: [],
    cart: JSON.parse(localStorage.getItem("cm_cart") || "[]"),
    user: JSON.parse(localStorage.getItem("cm_user") || "null"),
    category: "All",
    search: "",
    sort: "default",
    authMode: "login",
    usingBackend: false,
    detailProduct: null,
    detailQty: 1
};

const els = {
    productGrid: document.getElementById("productGrid"),
    noProductsMsg: document.getElementById("noProductsMsg"),
    resultCount: document.getElementById("resultCount"),
    searchInput: document.getElementById("searchInput"),
    categoryTabs: document.getElementById("categoryTabs"),
    sortSelect: document.getElementById("sortSelect"),
    cartCount: document.getElementById("cartCount"),
    cartItems: document.getElementById("cartItems"),
    cartSubtotal: document.getElementById("cartSubtotal"),
    cartDelivery: document.getElementById("cartDelivery"),
    cartTotal: document.getElementById("cartTotal"),
    cartDrawer: document.getElementById("cartDrawer"),
    backdrop: document.getElementById("backdrop"),
    openCartBtn: document.getElementById("openCartBtn"),
    closeCartBtn: document.getElementById("closeCartBtn"),
    checkoutForm: document.getElementById("checkoutForm"),
    shippingAddress: document.getElementById("shippingAddress"),
    authBtn: document.getElementById("authBtn"),
    authModal: document.getElementById("authModal"),
    closeAuthBtn: document.getElementById("closeAuthBtn"),
    loginTabBtn: document.getElementById("loginTabBtn"),
    registerTabBtn: document.getElementById("registerTabBtn"),
    authTitle: document.getElementById("authTitle"),
    authSubmitBtn: document.getElementById("authSubmitBtn"),
    nameFieldWrap: document.getElementById("nameFieldWrap"),
    fullNameInput: document.getElementById("fullNameInput"),
    emailInput: document.getElementById("emailInput"),
    passwordInput: document.getElementById("passwordInput"),
    authForm: document.getElementById("authForm"),
    authError: document.getElementById("authError"),
    productModal: document.getElementById("productModal"),
    closeProductBtn: document.getElementById("closeProductBtn"),
    detailCategory: document.getElementById("detailCategory"),
    detailImage: document.getElementById("detailImage"),
    detailTitle: document.getElementById("detailTitle"),
    detailPrice: document.getElementById("detailPrice"),
    detailStock: document.getElementById("detailStock"),
    detailDesc: document.getElementById("detailDesc"),
    detailQty: document.getElementById("detailQty"),
    detailDecBtn: document.getElementById("detailDecBtn"),
    detailIncBtn: document.getElementById("detailIncBtn"),
    detailAddBtn: document.getElementById("detailAddBtn"),
    navShopBtn: document.getElementById("navShopBtn"),
    navOrdersBtn: document.getElementById("navOrdersBtn"),
    backToShopBtn: document.getElementById("backToShopBtn"),
    shopSection: document.getElementById("shopSection"),
    ordersSection: document.getElementById("ordersSection"),
    ordersList: document.getElementById("ordersList"),
    toast: document.getElementById("toast")
};

function formatPrice(amount) {
    return "\u20B9" + Number(amount).toFixed(2);
}

function showToast(message) {
    els.toast.textContent = message;
    els.toast.classList.remove("hidden");
    clearTimeout(showToast.timer);
    showToast.timer = setTimeout(() => els.toast.classList.add("hidden"), 2500);
}

function saveCart() {
    localStorage.setItem("cm_cart", JSON.stringify(state.cart));
}

function saveUser(user) {
    state.user = user;
    if (user) {
        localStorage.setItem("cm_user", JSON.stringify(user));
    } else {
        localStorage.removeItem("cm_user");
    }
    updateAuthButton();
}

function updateAuthButton() {
    if (state.user) {
        els.authBtn.textContent = state.user.fullName.split(" ")[0] + " (Sign Out)";
    } else {
        els.authBtn.textContent = "Sign In";
    }
}

async function loadProducts() {
    if (window.location.protocol.startsWith("http")) {
        try {
            const res = await fetch("/api/products");
            if (res.ok) {
                const data = await res.json();
                if (Array.isArray(data) && data.length > 0) {
                    state.products = data;
                    state.usingBackend = true;
                    renderProducts();
                    return;
                }
            }
        } catch (err) {
            // Fall back to local catalog if backend is not running.
        }
    }

    state.products = FALLBACK_PRODUCTS;
    state.usingBackend = false;
    renderProducts();
}

function getVisibleProducts() {
    let list = state.products.filter((p) => {
        const matchCategory = state.category === "All" || p.category === state.category;
        const q = state.search.trim().toLowerCase();
        const matchSearch = !q || p.name.toLowerCase().includes(q) || p.description.toLowerCase().includes(q);
        return matchCategory && matchSearch;
    });

    if (state.sort === "price-asc") {
        list = [...list].sort((a, b) => a.price - b.price);
    } else if (state.sort === "price-desc") {
        list = [...list].sort((a, b) => b.price - a.price);
    } else if (state.sort === "name-asc") {
        list = [...list].sort((a, b) => a.name.localeCompare(b.name));
    }
    return list;
}

function stockStatusLabel(stock) {
    if (stock <= 0) return { text: "Out of stock", cls: "out" };
    if (stock <= 15) return { text: "Only " + stock + " left", cls: "low" };
    return { text: "In stock (" + stock + ")", cls: "" };
}

function renderProducts() {
    const items = getVisibleProducts();
    els.productGrid.innerHTML = "";
    els.resultCount.textContent = items.length + (items.length === 1 ? " item" : " items");

    if (items.length === 0) {
        els.noProductsMsg.classList.remove("hidden");
        return;
    }
    els.noProductsMsg.classList.add("hidden");

    for (const product of items) {
        const stockInfo = stockStatusLabel(product.stock);
        const imageSrc = product.imageUrl || "images/mouse.jpg";
        const card = document.createElement("article");
        card.className = "product-card";
        card.innerHTML = `
            <div class="product-image-box">
                <img src="${escapeHtml(imageSrc)}" alt="${escapeHtml(product.name)}" loading="lazy">
                <span class="category-pill">${escapeHtml(product.category)}</span>
            </div>
            <div class="product-body">
                <h3 class="product-title">${escapeHtml(product.name)}</h3>
                <p class="product-desc">${escapeHtml(product.description)}</p>
                <div class="product-footer">
                    <div>
                        <div class="product-price">${formatPrice(product.price)}</div>
                        <div class="stock-note ${stockInfo.cls}">${stockInfo.text}</div>
                    </div>
                    <button type="button" class="btn-primary add-btn" ${product.stock <= 0 ? "disabled" : ""}>Add to Cart</button>
                </div>
            </div>
        `;
        card.querySelector(".product-image-box").addEventListener("click", () => openProductDetail(product));
        card.querySelector(".product-title").addEventListener("click", () => openProductDetail(product));
        card.querySelector(".add-btn").addEventListener("click", () => addToCart(product, 1));
        els.productGrid.appendChild(card);
    }
}

function openProductDetail(product) {
    state.detailProduct = product;
    state.detailQty = 1;
    els.detailCategory.textContent = product.category;
    els.detailImage.src = product.imageUrl || "images/mouse.jpg";
    els.detailImage.alt = product.name;
    els.detailTitle.textContent = product.name;
    els.detailPrice.textContent = formatPrice(product.price);
    els.detailStock.textContent = product.stock > 0 ? product.stock + " available" : "Out of stock";
    els.detailDesc.textContent = product.description;
    els.detailQty.textContent = "1";
    els.detailAddBtn.disabled = product.stock <= 0;

    els.productModal.classList.remove("hidden");
    els.backdrop.classList.remove("hidden");
}

function closeProductDetail() {
    els.productModal.classList.add("hidden");
    syncBackdrop();
}

function addToCart(product, qty = 1) {
    const existing = state.cart.find((item) => item.id === product.id);
    const currentQty = existing ? existing.quantity : 0;
    if (currentQty + qty > product.stock) {
        showToast("Only " + product.stock + " unit(s) available.");
        return;
    }

    if (existing) {
        existing.quantity += qty;
    } else {
        state.cart.push({
            id: product.id,
            name: product.name,
            price: product.price,
            imageUrl: product.imageUrl || "images/mouse.jpg",
            quantity: qty
        });
    }
    saveCart();
    renderCart();
    showToast(product.name + " added to cart.");
}

function updateQuantity(productId, delta) {
    const item = state.cart.find((entry) => entry.id === productId);
    if (!item) return;

    const product = state.products.find((p) => p.id === productId);
    const maxStock = product ? product.stock : 99;
    const nextQty = item.quantity + delta;

    if (nextQty <= 0) {
        removeFromCart(productId);
        return;
    }
    if (nextQty > maxStock) {
        showToast("Only " + maxStock + " unit(s) available.");
        return;
    }

    item.quantity = nextQty;
    saveCart();
    renderCart();
}

function removeFromCart(productId) {
    state.cart = state.cart.filter((item) => item.id !== productId);
    saveCart();
    renderCart();
}

function renderCart() {
    const totalCount = state.cart.reduce((sum, item) => sum + item.quantity, 0);
    const subtotal = state.cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
    const delivery = subtotal === 0 || subtotal >= FREE_SHIPPING_THRESHOLD ? 0 : DELIVERY_FEE;
    const total = subtotal + delivery;

    els.cartCount.textContent = String(totalCount);
    els.cartSubtotal.textContent = formatPrice(subtotal);
    els.cartDelivery.textContent = subtotal === 0 ? formatPrice(0) : (delivery === 0 ? "Free" : formatPrice(delivery));
    els.cartTotal.textContent = formatPrice(total);

    if (state.cart.length === 0) {
        els.cartItems.innerHTML = '<p class="empty-state">Your cart is empty.</p>';
        return;
    }

    els.cartItems.innerHTML = "";
    for (const item of state.cart) {
        const row = document.createElement("div");
        row.className = "cart-item";
        row.innerHTML = `
            <img class="cart-thumb" src="${escapeHtml(item.imageUrl || "images/mouse.jpg")}" alt="${escapeHtml(item.name)}">
            <div class="cart-item-info">
                <div class="cart-item-name">${escapeHtml(item.name)}</div>
                <div class="cart-item-price">${formatPrice(item.price)} x ${item.quantity}</div>
                <button type="button" class="remove-btn">Remove</button>
            </div>
            <div class="qty-controls">
                <button type="button" class="qty-btn dec-btn" aria-label="Decrease quantity">-</button>
                <span>${item.quantity}</span>
                <button type="button" class="qty-btn inc-btn" aria-label="Increase quantity">+</button>
            </div>
        `;
        row.querySelector(".dec-btn").addEventListener("click", () => updateQuantity(item.id, -1));
        row.querySelector(".inc-btn").addEventListener("click", () => updateQuantity(item.id, 1));
        row.querySelector(".remove-btn").addEventListener("click", () => removeFromCart(item.id));
        els.cartItems.appendChild(row);
    }
}

function syncBackdrop() {
    const anyOpen = !els.cartDrawer.classList.contains("hidden")
        || !els.authModal.classList.contains("hidden")
        || !els.productModal.classList.contains("hidden");
    els.backdrop.classList.toggle("hidden", !anyOpen);
}

function openCart() {
    els.cartDrawer.classList.remove("hidden");
    syncBackdrop();
}

function closeCart() {
    els.cartDrawer.classList.add("hidden");
    syncBackdrop();
}

function openAuthModal(mode = "login") {
    setAuthMode(mode);
    els.authError.classList.add("hidden");
    els.authModal.classList.remove("hidden");
    syncBackdrop();
}

function closeAuthModal() {
    els.authModal.classList.add("hidden");
    syncBackdrop();
}

function setAuthMode(mode) {
    state.authMode = mode;
    const isRegister = mode === "register";
    els.loginTabBtn.classList.toggle("active", !isRegister);
    els.registerTabBtn.classList.toggle("active", isRegister);
    els.nameFieldWrap.classList.toggle("hidden", !isRegister);
    els.fullNameInput.required = isRegister;
    els.authTitle.textContent = isRegister ? "Create Account" : "Sign In";
    els.authSubmitBtn.textContent = isRegister ? "Create Account" : "Sign In";
    els.authError.classList.add("hidden");
}

async function handleAuthSubmit(e) {
    e.preventDefault();
    els.authError.classList.add("hidden");

    const email = els.emailInput.value.trim().toLowerCase();
    const password = els.passwordInput.value;
    const fullName = els.fullNameInput.value.trim();

    if (state.authMode === "register" && fullName.length < 2) {
        showAuthError("Please enter your full name.");
        return;
    }

    if (state.usingBackend) {
        const endpoint = state.authMode === "register" ? "/api/register" : "/api/login";
        const payload = state.authMode === "register" ? { fullName, email, password } : { email, password };
        try {
            const res = await fetch(endpoint, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(payload)
            });
            const data = await res.json();
            if (!res.ok) {
                showAuthError(data.error || "Authentication failed.");
                return;
            }
            saveUser(data);
            closeAuthModal();
            els.authForm.reset();
            showToast("Signed in as " + data.fullName + ".");
        } catch (err) {
            showAuthError("Unable to reach server.");
        }
        return;
    }

    const users = JSON.parse(localStorage.getItem("cm_users") || "[]");
    if (state.authMode === "register") {
        if (users.some((u) => u.email === email)) {
            showAuthError("An account with this email already exists.");
            return;
        }
        const newUser = { id: Date.now(), fullName, email, password };
        users.push(newUser);
        localStorage.setItem("cm_users", JSON.stringify(users));
        saveUser({ id: newUser.id, fullName, email });
    } else {
        const matched = users.find((u) => u.email === email && u.password === password);
        if (!matched) {
            showAuthError("Invalid email or password.");
            return;
        }
        saveUser({ id: matched.id, fullName: matched.fullName, email: matched.email });
    }

    closeAuthModal();
    els.authForm.reset();
    showToast("Signed in as " + state.user.fullName + ".");
}

function showAuthError(msg) {
    els.authError.textContent = msg;
    els.authError.classList.remove("hidden");
}

async function handleCheckout(e) {
    e.preventDefault();
    if (state.cart.length === 0) {
        showToast("Add items to your cart before ordering.");
        return;
    }
    if (!state.user) {
        closeCart();
        openAuthModal("login");
        showToast("Please sign in to place an order.");
        return;
    }

    const address = els.shippingAddress.value.trim();
    if (address.length < 5) {
        showToast("Enter a valid delivery address.");
        return;
    }

    if (state.usingBackend) {
        try {
            const res = await fetch("/api/orders", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    userId: state.user.id,
                    shippingAddress: address,
                    items: state.cart.map((i) => ({ productId: i.id, quantity: i.quantity }))
                })
            });
            const data = await res.json();
            if (!res.ok) {
                showToast(data.error || "Order failed.");
                return;
            }
            state.cart = [];
            saveCart();
            renderCart();
            els.shippingAddress.value = "";
            closeCart();
            await loadProducts();
            showToast("Order #" + data.orderId + " placed.");
        } catch (err) {
            showToast("Could not connect to server.");
        }
        return;
    }

    const subtotal = state.cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
    const delivery = subtotal >= FREE_SHIPPING_THRESHOLD ? 0 : DELIVERY_FEE;
    const totalAmount = subtotal + delivery;

    const localOrders = JSON.parse(localStorage.getItem("cm_orders") || "[]");
    const orderId = localOrders.length + 1001;
    localOrders.unshift({
        id: orderId,
        userId: state.user.id,
        shippingAddress: address,
        totalAmount,
        status: "Placed",
        createdAt: new Date().toLocaleString(),
        items: state.cart.map((i) => ({
            name: i.name,
            imageUrl: i.imageUrl,
            quantity: i.quantity,
            unitPrice: i.price
        }))
    });
    localStorage.setItem("cm_orders", JSON.stringify(localOrders));

    state.cart = [];
    saveCart();
    renderCart();
    els.shippingAddress.value = "";
    closeCart();
    showToast("Order #" + orderId + " placed.");
}

async function showOrdersView() {
    els.shopSection.classList.add("hidden");
    els.ordersSection.classList.remove("hidden");
    els.navShopBtn.classList.remove("active");
    els.navOrdersBtn.classList.add("active");

    if (!state.user) {
        els.ordersList.innerHTML = '<p class="empty-state">Sign in to view your order history.</p>';
        return;
    }

    let orders = [];
    if (state.usingBackend) {
        try {
            const res = await fetch("/api/orders?userId=" + encodeURIComponent(state.user.id));
            if (res.ok) {
                orders = await res.json();
            }
        } catch (err) {
            orders = [];
        }
    } else {
        const localOrders = JSON.parse(localStorage.getItem("cm_orders") || "[]");
        orders = localOrders.filter((o) => o.userId === state.user.id);
    }

    if (orders.length === 0) {
        els.ordersList.innerHTML = '<p class="empty-state">No orders placed yet.</p>';
        return;
    }

    els.ordersList.innerHTML = "";
    for (const order of orders) {
        const card = document.createElement("div");
        card.className = "order-card";
        const itemsHtml = (order.items || [])
            .map((i) => `
                <div class="order-item-chip">
                    <img src="${escapeHtml(i.imageUrl || "images/mouse.jpg")}" alt="${escapeHtml(i.name)}">
                    <span>${escapeHtml(i.name)} &times; ${i.quantity}</span>
                </div>
            `)
            .join("");

        card.innerHTML = `
            <div class="order-top">
                <div>
                    <strong>Order #${order.id}</strong>
                    <span class="order-status">${escapeHtml(order.status)}</span>
                </div>
                <strong>${formatPrice(order.totalAmount)}</strong>
            </div>
            <div class="order-meta">${escapeHtml(order.createdAt)} &bull; ${escapeHtml(order.shippingAddress)}</div>
            <div class="order-items-grid">${itemsHtml}</div>
        `;
        els.ordersList.appendChild(card);
    }
}

function showShopView() {
    els.ordersSection.classList.add("hidden");
    els.shopSection.classList.remove("hidden");
    els.navOrdersBtn.classList.remove("active");
    els.navShopBtn.classList.add("active");
}

function escapeHtml(str) {
    return String(str)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");
}

function bindEvents() {
    els.searchInput.addEventListener("input", (e) => {
        state.search = e.target.value;
        renderProducts();
    });

    els.sortSelect.addEventListener("change", (e) => {
        state.sort = e.target.value;
        renderProducts();
    });

    els.categoryTabs.addEventListener("click", (e) => {
        const btn = e.target.closest(".tab-btn");
        if (!btn) return;
        for (const tab of els.categoryTabs.querySelectorAll(".tab-btn")) {
            tab.classList.remove("active");
        }
        btn.classList.add("active");
        state.category = btn.dataset.category;
        renderProducts();
    });

    els.openCartBtn.addEventListener("click", openCart);
    els.closeCartBtn.addEventListener("click", closeCart);
    els.closeAuthBtn.addEventListener("click", closeAuthModal);
    els.closeProductBtn.addEventListener("click", closeProductDetail);

    els.backdrop.addEventListener("click", () => {
        closeCart();
        closeAuthModal();
        closeProductDetail();
    });

    els.detailDecBtn.addEventListener("click", () => {
        if (state.detailQty > 1) {
            state.detailQty -= 1;
            els.detailQty.textContent = String(state.detailQty);
        }
    });

    els.detailIncBtn.addEventListener("click", () => {
        const max = state.detailProduct ? state.detailProduct.stock : 1;
        if (state.detailQty < max) {
            state.detailQty += 1;
            els.detailQty.textContent = String(state.detailQty);
        }
    });

    els.detailAddBtn.addEventListener("click", () => {
        if (!state.detailProduct) return;
        addToCart(state.detailProduct, state.detailQty);
        closeProductDetail();
    });

    els.authBtn.addEventListener("click", () => {
        if (state.user) {
            saveUser(null);
            showToast("Signed out.");
            if (!els.ordersSection.classList.contains("hidden")) {
                showOrdersView();
            }
        } else {
            openAuthModal("login");
        }
    });

    els.loginTabBtn.addEventListener("click", () => setAuthMode("login"));
    els.registerTabBtn.addEventListener("click", () => setAuthMode("register"));
    els.authForm.addEventListener("submit", handleAuthSubmit);
    els.checkoutForm.addEventListener("submit", handleCheckout);

    els.navOrdersBtn.addEventListener("click", showOrdersView);
    els.navShopBtn.addEventListener("click", showShopView);
    els.backToShopBtn.addEventListener("click", showShopView);
    document.getElementById("brandLink").addEventListener("click", (e) => {
        e.preventDefault();
        showShopView();
    });
}

bindEvents();
updateAuthButton();
renderCart();
loadProducts();
