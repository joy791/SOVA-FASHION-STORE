const $ = (selector) => document.querySelector(selector);
const INR = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });
const app = $("#app");
const cartCount = $("#cartCount");
const langBtn = $("#langBtn");

const state = {
  lang: localStorage.getItem("sova.lang") || "en",
  products: [],
  categories: [],
  coupons: [],
  reviews: [],
  settings: {},
  cart: JSON.parse(localStorage.getItem("sova.cart") || "[]"),
  adminToken: localStorage.getItem("sova.adminToken") || "",
  admin: null,
  route: location.hash || "#/",
  coupon: null,
};

const t = {
  en: {
    heroTitle: "Modern fashion for everyday confidence",
    heroText: "Shop sarees, kurtis, dresses, co-ord sets and custom outfits from SOVA.",
    shopNow: "Shop Now",
    featured: "Featured Products",
    best: "Best Sellers",
    categories: "Categories",
    addCart: "Add to cart",
    buyNow: "Buy now",
    stock: "Stock",
    low: "Low stock",
    checkout: "Checkout",
    track: "Track Order",
    admin: "Admin Panel",
  },
  bn: {
    heroTitle: "প্রতিদিনের আত্মবিশ্বাসের জন্য আধুনিক ফ্যাশন",
    heroText: "SOVA থেকে শাড়ি, কুর্তি, ড্রেস, কো-অর্ড সেট ও কাস্টম পোশাক কিনুন।",
    shopNow: "শপ করুন",
    featured: "ফিচার্ড পণ্য",
    best: "বেস্ট সেলার",
    categories: "ক্যাটাগরি",
    addCart: "কার্টে যোগ করুন",
    buyNow: "এখন কিনুন",
    stock: "স্টক",
    low: "কম স্টক",
    checkout: "চেকআউট",
    track: "অর্ডার ট্র্যাক",
    admin: "অ্যাডমিন প্যানেল",
  },
};

function tx(key) {
  return t[state.lang][key] || t.en[key] || key;
}

function money(value) {
  return INR.format(Number(value || 0));
}

async function api(path, options = {}) {
  const headers = { "content-type": "application/json", ...(options.headers || {}) };
  if (state.adminToken) headers.authorization = `Bearer ${state.adminToken}`;
  const response = await fetch(path, { ...options, headers });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || "Request failed");
  return data;
}

async function loadData() {
  const [products, categories, coupons, reviews, settings] = await Promise.all([
    api("/api/products"),
    api("/api/categories"),
    api("/api/coupons"),
    api("/api/reviews"),
    api("/api/config"),
  ]);
  Object.assign(state, { products, categories, coupons, reviews, settings });
}

function saveCart() {
  localStorage.setItem("sova.cart", JSON.stringify(state.cart));
  cartCount.textContent = state.cart.reduce((sum, item) => sum + item.qty, 0);
}

function productById(id) {
  return state.products.find((product) => product.id === id);
}

function addToCart(productId, qty = 1) {
  const line = state.cart.find((item) => item.productId === productId);
  if (line) line.qty += qty;
  else state.cart.push({ productId, qty });
  saveCart();
  toast("Product added to cart");
}

function setQty(productId, qty) {
  state.cart = state.cart.map((item) => item.productId === productId ? { ...item, qty } : item).filter((item) => item.qty > 0);
  saveCart();
  render();
}

function cartItems() {
  return state.cart.map((item) => ({ ...item, product: productById(item.productId) })).filter((item) => item.product);
}

function totals() {
  const subtotal = cartItems().reduce((sum, item) => sum + item.product.price * item.qty, 0);
  const discount = state.coupon
    ? state.coupon.type === "percent" ? Math.round(subtotal * (state.coupon.value / 100)) : Number(state.coupon.value)
    : 0;
  return { subtotal, discount, total: Math.max(0, subtotal - discount) };
}

function toast(message) {
  const note = document.createElement("div");
  note.className = "badge";
  note.style.cssText = "position:fixed;right:16px;bottom:86px;z-index:40;background:#202124;color:white;";
  note.textContent = message;
  document.body.append(note);
  setTimeout(() => note.remove(), 1800);
}

function card(product) {
  const low = Number(product.stock) <= 5;
  return `
    <article class="product-card ${low ? "low-stock" : ""}">
      <a class="product-image" href="#/product/${product.id}">
        <img src="${product.image}" alt="${product.name}">
      </a>
      <div class="product-body">
        <span class="badge">${product.category}</span>
        <h3>${state.lang === "bn" && product.nameBn ? product.nameBn : product.name}</h3>
        <div class="price-row"><span><b class="price">${money(product.price)}</b> <span class="old-price">${product.oldPrice ? money(product.oldPrice) : ""}</span></span><span>★ ${product.rating || 4.5}</span></div>
        <div class="meta-row"><small>${tx("stock")}: ${product.stock}</small><small>${low ? tx("low") : "Ready"}</small></div>
        <div class="actions">
          <button class="secondary" data-cart="${product.id}">${tx("addCart")}</button>
          <button class="primary" data-buy="${product.id}">${tx("buyNow")}</button>
        </div>
      </div>
    </article>`;
}

function home() {
  const featured = state.products.filter((product) => product.featured).slice(0, 4);
  const best = state.products.filter((product) => product.bestSeller).slice(0, 4);
  return `
    <section class="hero">
      <div class="hero-copy">
        <span class="eyebrow">SOVA Fashion Store</span>
        <h1>${tx("heroTitle")}</h1>
        <p>${tx("heroText")}</p>
        <div class="actions"><a class="primary" href="#/shop">${tx("shopNow")}</a><a class="secondary" href="#/track">${tx("track")}</a></div>
      </div>
      <div class="hero-art"><img src="assets/sova-logo.jpeg" alt="SOVA"></div>
    </section>
    <section class="section">
      <div class="section-head"><div><h2>${tx("categories")}</h2><p>ক্যাটাগরি অনুযায়ী পণ্য দেখুন</p></div></div>
      <div class="grid category-grid">${state.categories.map((category) => `<a class="card category-card" href="#/shop?category=${encodeURIComponent(category)}"><span class="badge">${category}</span><strong>${category}</strong></a>`).join("")}</div>
    </section>
    <section class="section"><div class="section-head"><div><h2>${tx("featured")}</h2><p>Fresh styles curated for SOVA customers.</p></div><a href="#/shop">View all</a></div><div class="grid product-grid">${featured.map(card).join("")}</div></section>
    <section class="section"><div class="section-head"><div><h2>${tx("best")}</h2><p>Most loved pieces from recent orders.</p></div></div><div class="grid product-grid">${best.map(card).join("")}</div></section>
    <section class="section"><div class="section-head"><div><h2>Reviews & Ratings</h2><p>Customer feedback</p></div></div><div class="grid review-list">${state.reviews.map((review) => `<article class="card"><strong>${"★".repeat(review.rating)}</strong><p>${review.text}</p><small>${review.name}</small></article>`).join("")}</div></section>`;
}

function shop() {
  const params = new URLSearchParams((location.hash.split("?")[1] || ""));
  const activeCategory = params.get("category") || "All";
  const query = params.get("q") || "";
  const filtered = state.products.filter((product) => {
    const categoryOk = activeCategory === "All" || product.category === activeCategory;
    const text = `${product.name} ${product.nameBn || ""} ${product.category}`.toLowerCase();
    return categoryOk && text.includes(query.toLowerCase());
  });
  return `
    <section class="section">
      <div class="section-head"><div><h1 class="page-title">Shop / শপ</h1><p>Search products, choose category, add to cart or buy now.</p></div></div>
      <div class="filters">
        <input id="searchBox" value="${query}" placeholder="Search products / পণ্য খুঁজুন">
        <select id="categoryBox"><option>All</option>${state.categories.map((category) => `<option ${category === activeCategory ? "selected" : ""}>${category}</option>`).join("")}</select>
      </div>
      <div class="grid product-grid">${filtered.length ? filtered.map(card).join("") : `<div class="empty">No product found.</div>`}</div>
    </section>`;
}

function productDetail(id) {
  const product = productById(id);
  if (!product) return `<section class="section"><div class="empty">Product not found.</div></section>`;
  const reviews = state.reviews.filter((review) => review.productId === id);
  return `
    <section class="section detail-layout">
      <div class="panel"><img src="${product.image}" alt="${product.name}" style="width:100%;border-radius:8px;max-height:560px;object-fit:cover"></div>
      <aside class="panel">
        <span class="badge">${product.category}</span>
        <h1>${state.lang === "bn" && product.nameBn ? product.nameBn : product.name}</h1>
        <p class="muted">${product.description}</p>
        <p><b class="price">${money(product.price)}</b> <span class="old-price">${product.oldPrice ? money(product.oldPrice) : ""}</span></p>
        <p>Rating: ★ ${product.rating || 4.5} (${product.reviews || reviews.length} reviews)</p>
        <p>${tx("stock")}: ${product.stock}</p>
        <div class="actions"><button class="secondary" data-cart="${product.id}">${tx("addCart")}</button><button class="primary" data-buy="${product.id}">${tx("buyNow")}</button></div>
        <hr>
        <h3>Customer Reviews</h3>
        ${reviews.map((review) => `<p><b>${"★".repeat(review.rating)} ${review.name}</b><br>${review.text}</p>`).join("") || `<p class="muted">No reviews yet.</p>`}
      </aside>
    </section>`;
}

function cart() {
  const items = cartItems();
  return `
    <section class="section cart-layout">
      <div class="panel">
        <h1>Cart / কার্ট</h1>
        ${items.length ? items.map((item) => `
          <div class="line-item">
            <img src="${item.product.image}" alt="${item.product.name}">
            <div><strong>${item.product.name}</strong><br><small>${money(item.product.price)} x ${item.qty}</small></div>
            <div class="qty"><button data-qty="${item.productId}" data-value="${item.qty - 1}">-</button><span>${item.qty}</span><button data-qty="${item.productId}" data-value="${item.qty + 1}">+</button></div>
          </div>`).join("") : `<div class="empty">Your cart is empty.</div>`}
      </div>
      <aside class="panel totals">${totalHtml()}<a class="primary" href="#/checkout">${tx("checkout")}</a></aside>
    </section>`;
}

function totalHtml() {
  const value = totals();
  return `<h3>Order Summary</h3><dl><dt>Subtotal</dt><dd>${money(value.subtotal)}</dd><dt>Discount</dt><dd>-${money(value.discount)}</dd><dt>Total</dt><dd>${money(value.total)}</dd></dl>`;
}

function checkout() {
  if (!state.cart.length) return `<section class="section"><div class="empty">Cart is empty.</div></section>`;
  const value = totals();
  const upiUrl = `upi://pay?pa=${encodeURIComponent(state.settings.upiId || "sova@upi")}&pn=SOVA&am=${value.total}&cu=INR`;
  return `
    <section class="section checkout-layout">
      <form class="panel form-grid" id="checkoutForm">
        <h1 class="wide">Checkout / চেকআউট</h1>
        <label>Customer Name / নাম<input name="customerName" required></label>
        <label>Mobile Number / মোবাইল<input name="mobile" required inputmode="tel"></label>
        <label class="wide">Full Address / সম্পূর্ণ ঠিকানা<textarea name="address" required rows="3"></textarea></label>
        <label>Payment Method<select name="paymentMethod"><option>COD</option><option>Online Payment</option><option>Razorpay</option></select></label>
        <label>Coupon Code<input id="couponInput" placeholder="SOVA10"></label>
        <div class="actions wide"><button class="secondary" type="button" id="applyCoupon">Apply Coupon</button><button class="primary" type="submit">Place Order</button></div>
      </form>
      <aside class="panel totals">${totalHtml()}<p class="muted">UPI ID: ${state.settings.upiId || "sova@upi"}</p><a class="secondary" href="${upiUrl}">Pay by UPI</a><div id="razorpayBox"></div></aside>
    </section>`;
}

function confirmation(order) {
  const message = encodeURIComponent(`SOVA order ${order.id}\nName: ${order.customerName}\nMobile: ${order.mobile}\nTotal: ${money(order.total)}\nStatus: ${order.status}`);
  const phone = (state.settings.whatsappNumber || "").replace(/\D/g, "");
  const link = phone ? `https://wa.me/${phone}?text=${message}` : `https://wa.me/?text=${message}`;
  return `<section class="section confirmation"><h1>Order Confirmed</h1><p>Your order ID is <b>${order.id}</b></p><p>Status: ${order.status}</p><div class="actions" style="justify-content:center"><a class="primary" href="${link}" target="_blank" rel="noreferrer">Send WhatsApp Notification</a><a class="secondary" href="#/track?id=${order.id}&mobile=${encodeURIComponent(order.mobile)}">Track Order</a></div></section>`;
}

function track() {
  return `<section class="section"><div class="panel form-grid"><h1 class="wide">Track Order / অর্ডার ট্র্যাক</h1><label>Order ID<input id="trackId"></label><label>Mobile<input id="trackMobile"></label><button class="primary wide" id="trackBtn">Track</button><div class="wide" id="trackResult"></div></div></section>`;
}

function about() {
  return `<section class="section"><h1 class="page-title">About SOVA</h1><p class="muted">SOVA is a women clothing store focused on stylish, comfortable and affordable fashion. আমরা আধুনিক নারী পোশাক, কাস্টম ড্রেস এবং দ্রুত অর্ডার সার্ভিস দিই।</p></section>`;
}

function contact() {
  return `<section class="section"><h1 class="page-title">Contact</h1><div class="panel"><p>Email: hello@sova.store</p><p>WhatsApp: ${state.settings.whatsappNumber || "Add number in server settings"}</p><p>Address: Your shop address here</p></div></section>`;
}

function admin() {
  if (!state.adminToken) {
    return `<section class="section"><form class="panel form-grid" id="loginForm"><h1 class="wide">${tx("admin")}</h1><p class="muted wide">Default password: admin123. Change ADMIN_PASSWORD on hosting.</p><label class="wide">Password<input type="password" name="password" required></label><button class="primary wide">Login</button></form></section>`;
  }
  const s = state.admin || { products: [], orders: [], customers: [], categories: [], coupons: [] };
  const revenue = s.orders.reduce((sum, order) => sum + Number(order.total || 0), 0);
  const lowStock = s.products.filter((product) => Number(product.stock) <= 5);
  return `
    <section class="admin-shell">
      <h1>${tx("admin")}</h1>
      <div class="grid stats-grid">
        <div class="card"><span class="muted">Sales</span><h2>${money(revenue)}</h2></div>
        <div class="card"><span class="muted">Orders</span><h2>${s.orders.length}</h2></div>
        <div class="card"><span class="muted">Products</span><h2>${s.products.length}</h2></div>
        <div class="card"><span class="muted">Low stock</span><h2>${lowStock.length}</h2></div>
      </div>
      <div class="admin-tabs"><button class="tab-btn active" data-admin-tab="products">Products</button><button class="tab-btn" data-admin-tab="orders">Orders</button><button class="tab-btn" data-admin-tab="customers">Customers</button><button class="tab-btn" data-admin-tab="settings">Categories & Coupons</button></div>
      <div id="products" class="admin-section active">${adminProducts(s)}</div>
      <div id="orders" class="admin-section">${adminOrders(s)}</div>
      <div id="customers" class="admin-section">${adminCustomers(s)}</div>
      <div id="settings" class="admin-section">${adminSettings(s)}</div>
    </section>`;
}

function adminProducts(s) {
  return `<form class="panel form-grid" id="productForm">${productFields({})}<button class="primary wide">Add Product</button></form><div class="table-list">${s.products.map((product) => `<form class="admin-row ${Number(product.stock) <= 5 ? "low-stock" : ""}" data-edit-product="${product.id}"><img src="${product.image}" alt=""><div class="form-grid">${productFields(product)}</div><div class="actions"><button class="primary">Save</button><button class="danger" type="button" data-delete-product="${product.id}">Delete</button></div></form>`).join("")}</div>`;
}

function productFields(product) {
  return `
    <label>Name<input name="name" value="${product.name || ""}" required></label>
    <label>Bengali Name<input name="nameBn" value="${product.nameBn || ""}"></label>
    <label>Category<input name="category" value="${product.category || "Dress"}"></label>
    <label>Price<input name="price" type="number" value="${product.price || 0}"></label>
    <label>Old Price<input name="oldPrice" type="number" value="${product.oldPrice || 0}"></label>
    <label>Stock<input name="stock" type="number" value="${product.stock || 0}"></label>
    <label class="wide">Image URL or uploaded image<input name="image" value="${product.image || "assets/sova-logo.jpeg"}"></label>
    <label class="wide">Upload Image<input name="imageFile" type="file" accept="image/*"></label>
    <label class="wide">Description<textarea name="description">${product.description || ""}</textarea></label>
    <label><input name="featured" type="checkbox" ${product.featured ? "checked" : ""}> Featured</label>
    <label><input name="bestSeller" type="checkbox" ${product.bestSeller ? "checked" : ""}> Best Seller</label>`;
}

function adminOrders(s) {
  return `<div class="table-list">${s.orders.map((order) => `<article class="order-card"><div class="order-row"><strong>${order.id}</strong><b>${money(order.total)}</b></div><p>${order.customerName} - ${order.mobile}<br>${order.address}</p><small>${order.items.map((item) => `${item.name} x ${item.qty}`).join(", ")}</small><div class="actions"><select data-status="${order.id}">${["Pending", "Confirmed", "Shipped", "Delivered"].map((status) => `<option ${status === order.status ? "selected" : ""}>${status}</option>`).join("")}</select></div></article>`).join("") || `<div class="empty">No orders yet.</div>`}</div>`;
}

function adminCustomers(s) {
  return `<div class="table-list">${s.customers.map((customer) => `<article class="order-card"><strong>${customer.name}</strong><p>${customer.mobile}<br>${customer.address}</p><small>Last order: ${new Date(customer.lastOrderAt).toLocaleString()}</small></article>`).join("") || `<div class="empty">No customers yet.</div>`}</div>`;
}

function adminSettings(s) {
  return `<form class="panel form-grid" id="categoryForm"><h3 class="wide">Manage Categories</h3><label class="wide">Categories comma separated<textarea name="categories">${s.categories.join(", ")}</textarea></label><button class="primary wide">Save Categories</button></form><form class="panel form-grid" id="couponForm"><h3 class="wide">Discount Coupons</h3><label class="wide">Coupons as CODE:type:value:active<textarea name="coupons">${s.coupons.map((c) => `${c.code}:${c.type}:${c.value}:${c.active}`).join("\n")}</textarea></label><button class="primary wide">Save Coupons</button></form>`;
}

async function adminLoad() {
  if (!state.adminToken) return;
  try {
    state.admin = await api("/api/admin/state");
  } catch {
    state.adminToken = "";
    localStorage.removeItem("sova.adminToken");
  }
}

function routeView() {
  const [path] = location.hash.replace("#", "").split("?");
  if (!path || path === "/") return home();
  if (path === "/shop") return shop();
  if (path.startsWith("/product/")) return productDetail(path.split("/").pop());
  if (path === "/cart") return cart();
  if (path === "/checkout") return checkout();
  if (path === "/track") return track();
  if (path === "/about") return about();
  if (path === "/contact") return contact();
  if (path === "/admin") return admin();
  return home();
}

async function render() {
  await adminLoad();
  saveCart();
  app.innerHTML = routeView();
  bind();
}

function bind() {
  document.querySelectorAll("[data-cart]").forEach((button) => button.addEventListener("click", () => addToCart(button.dataset.cart)));
  document.querySelectorAll("[data-buy]").forEach((button) => button.addEventListener("click", () => { addToCart(button.dataset.buy); location.hash = "#/checkout"; }));
  document.querySelectorAll("[data-qty]").forEach((button) => button.addEventListener("click", () => setQty(button.dataset.qty, Number(button.dataset.value))));
  const searchBox = $("#searchBox");
  const categoryBox = $("#categoryBox");
  if (searchBox) searchBox.addEventListener("change", () => location.hash = `#/shop?q=${encodeURIComponent(searchBox.value)}&category=${encodeURIComponent(categoryBox.value)}`);
  if (categoryBox) categoryBox.addEventListener("change", () => location.hash = `#/shop?q=${encodeURIComponent(searchBox.value)}&category=${encodeURIComponent(categoryBox.value)}`);
  bindCheckout();
  bindTracking();
  bindAdmin();
}

function bindCheckout() {
  const apply = $("#applyCoupon");
  if (apply) apply.addEventListener("click", () => {
    const code = $("#couponInput").value.trim().toUpperCase();
    state.coupon = state.coupons.find((coupon) => coupon.code === code);
    toast(state.coupon ? "Coupon applied" : "Coupon not found");
    render();
  });
  const form = $("#checkoutForm");
  if (form) form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const value = totals();
    const data = Object.fromEntries(new FormData(form).entries());
    const order = await api("/api/orders", {
      method: "POST",
      body: JSON.stringify({
        ...data,
        couponCode: state.coupon?.code || "",
        subtotal: value.subtotal,
        discount: value.discount,
        total: value.total,
        items: cartItems().map((item) => ({ productId: item.product.id, name: item.product.name, price: item.product.price, qty: item.qty })),
      }),
    });
    if (data.paymentMethod === "Razorpay" && state.settings.razorpayKeyId && window.Razorpay) {
      new window.Razorpay({ key: state.settings.razorpayKeyId, amount: value.total * 100, currency: "INR", name: "SOVA", description: order.id }).open();
    }
    state.cart = [];
    state.coupon = null;
    saveCart();
    app.innerHTML = confirmation(order);
  });
}

function bindTracking() {
  const button = $("#trackBtn");
  if (!button) return;
  button.addEventListener("click", async () => {
    const result = $("#trackResult");
    try {
      const order = await api(`/api/track?id=${encodeURIComponent($("#trackId").value)}&mobile=${encodeURIComponent($("#trackMobile").value)}`);
      result.innerHTML = `<div class="order-card"><h3>${order.id}</h3><p>Status: <b>${order.status}</b></p><p>Total: ${money(order.total)}</p></div>`;
    } catch (error) {
      result.innerHTML = `<div class="empty">${error.message}</div>`;
    }
  });
}

function formProduct(form) {
  const data = Object.fromEntries(new FormData(form).entries());
  data.featured = Boolean(form.elements.featured?.checked);
  data.bestSeller = Boolean(form.elements.bestSeller?.checked);
  data.price = Number(data.price || 0);
  data.oldPrice = Number(data.oldPrice || 0);
  data.stock = Number(data.stock || 0);
  return fileToDataUrl(form.elements.imageFile?.files?.[0]).then((image) => image ? { ...data, image } : data);
}

function fileToDataUrl(file) {
  return new Promise((resolve) => {
    if (!file) return resolve("");
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.readAsDataURL(file);
  });
}

function bindAdmin() {
  const login = $("#loginForm");
  if (login) login.addEventListener("submit", async (event) => {
    event.preventDefault();
    const response = await api("/api/admin/login", { method: "POST", body: JSON.stringify(Object.fromEntries(new FormData(login).entries())) });
    state.adminToken = response.token;
    localStorage.setItem("sova.adminToken", response.token);
    render();
  });
  document.querySelectorAll("[data-admin-tab]").forEach((button) => button.addEventListener("click", () => {
    document.querySelectorAll(".tab-btn").forEach((entry) => entry.classList.remove("active"));
    document.querySelectorAll(".admin-section").forEach((entry) => entry.classList.remove("active"));
    button.classList.add("active");
    $(`#${button.dataset.adminTab}`).classList.add("active");
  }));
  const productForm = $("#productForm");
  if (productForm) productForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    await api("/api/admin/products", { method: "POST", body: JSON.stringify(await formProduct(productForm)) });
    await loadData();
    render();
  });
  document.querySelectorAll("[data-edit-product]").forEach((form) => form.addEventListener("submit", async (event) => {
    event.preventDefault();
    await api(`/api/admin/products/${form.dataset.editProduct}`, { method: "PUT", body: JSON.stringify(await formProduct(form)) });
    await loadData();
    render();
  }));
  document.querySelectorAll("[data-delete-product]").forEach((button) => button.addEventListener("click", async () => {
    await api(`/api/admin/products/${button.dataset.deleteProduct}`, { method: "DELETE" });
    await loadData();
    render();
  }));
  document.querySelectorAll("[data-status]").forEach((select) => select.addEventListener("change", async () => {
    await api(`/api/admin/orders/${select.dataset.status}/status`, { method: "PUT", body: JSON.stringify({ status: select.value }) });
    render();
  }));
  const categoryForm = $("#categoryForm");
  if (categoryForm) categoryForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const categories = categoryForm.elements.categories.value.split(",").map((x) => x.trim()).filter(Boolean);
    await api("/api/admin/categories", { method: "PUT", body: JSON.stringify({ categories }) });
    await loadData();
    render();
  });
  const couponForm = $("#couponForm");
  if (couponForm) couponForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const coupons = couponForm.elements.coupons.value.split("\n").map((line) => {
      const [code, type, value, active] = line.split(":");
      return { code: code.trim().toUpperCase(), type: type || "percent", value: Number(value || 0), active: active !== "false" };
    }).filter((coupon) => coupon.code);
    await api("/api/admin/coupons", { method: "PUT", body: JSON.stringify({ coupons }) });
    await loadData();
    render();
  });
}

langBtn.addEventListener("click", () => {
  state.lang = state.lang === "en" ? "bn" : "en";
  localStorage.setItem("sova.lang", state.lang);
  langBtn.textContent = state.lang === "en" ? "BN" : "EN";
  render();
});

window.addEventListener("hashchange", render);

(async function init() {
  langBtn.textContent = state.lang === "en" ? "BN" : "EN";
  try {
    await loadData();
    await render();
  } catch (error) {
    app.innerHTML = `<section class="section"><div class="empty">Backend not reachable: ${error.message}</div></section>`;
  }
})();
