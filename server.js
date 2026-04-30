const http = require("http");
const fs = require("fs/promises");
const path = require("path");
const crypto = require("crypto");

const PORT = Number(process.env.PORT || 8000);
const HOST = process.env.HOST || "0.0.0.0";
const ROOT = __dirname;
const DATA_DIR = path.join(ROOT, "data");
const DATA_FILE = path.join(DATA_DIR, "store.json");
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || "admin123";
const RAZORPAY_KEY_ID = process.env.RAZORPAY_KEY_ID || "";
const UPI_ID = process.env.UPI_ID || "sova@upi";
const WHATSAPP_NUMBER = process.env.WHATSAPP_NUMBER || "";
const tokens = new Set();

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".webmanifest": "application/manifest+json; charset=utf-8",
  ".jpeg": "image/jpeg",
  ".jpg": "image/jpeg",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".webp": "image/webp",
};

const seededProducts = [
  {
    id: "p-kurti-rose",
    name: "Rose Embroidered Kurti",
    nameBn: "রোজ এমব্রয়ডারি কুর্তি",
    category: "Kurti",
    price: 1148,
    oldPrice: 1399,
    stock: 14,
    image: "assets/sova-logo.jpeg",
    description: "Soft cotton blend kurti for daily and festive wear.",
    featured: true,
    bestSeller: true,
    rating: 4.8,
    reviews: 18,
  },
  {
    id: "p-saree-teal",
    name: "Teal Silk Saree",
    nameBn: "টিল সিল্ক শাড়ি",
    category: "Saree",
    price: 2498,
    oldPrice: 2999,
    stock: 7,
    image: "assets/sova-logo.jpeg",
    description: "Soft silk finish saree with contrast border.",
    featured: true,
    bestSeller: true,
    rating: 4.9,
    reviews: 25,
  },
  {
    id: "p-coord-ivory",
    name: "Ivory Co-ord Set",
    nameBn: "আইভরি কো-অর্ড সেট",
    category: "Co-ord Set",
    price: 1711,
    oldPrice: 2099,
    stock: 10,
    image: "assets/sova-logo.jpeg",
    description: "Modern co-ord set with clean tailoring and pocket detail.",
    featured: true,
    bestSeller: false,
    rating: 4.6,
    reviews: 11,
  },
  {
    id: "p-dress-marigold",
    name: "Marigold Party Dress",
    nameBn: "ম্যারিগোল্ড পার্টি ড্রেস",
    category: "Dress",
    price: 2059,
    oldPrice: 2499,
    stock: 5,
    image: "assets/sova-logo.jpeg",
    description: "A-line party dress with lined finish.",
    featured: false,
    bestSeller: true,
    rating: 4.7,
    reviews: 14,
  },
];

const initialState = {
  settings: {
    storeName: "SOVA",
    upiId: UPI_ID,
    whatsappNumber: WHATSAPP_NUMBER,
    razorpayKeyId: RAZORPAY_KEY_ID,
  },
  categories: ["Saree", "Kurti", "Dress", "Lehenga", "Dupatta", "Co-ord Set", "Customized"],
  products: seededProducts,
  coupons: [
    { code: "SOVA10", type: "percent", value: 10, active: true },
    { code: "WELCOME100", type: "flat", value: 100, active: true },
  ],
  orders: [],
  customers: [],
  reviews: [
    { id: "r-1", productId: "p-saree-teal", name: "Mita", rating: 5, text: "Beautiful fabric and fast delivery." },
    { id: "r-2", productId: "p-kurti-rose", name: "Ananya", rating: 5, text: "Perfect fitting, very comfortable." },
  ],
};

async function ensureStore() {
  await fs.mkdir(DATA_DIR, { recursive: true });
  try {
    await fs.access(DATA_FILE);
  } catch {
    await writeStore(initialState);
  }
}

async function readStore() {
  await ensureStore();
  const state = JSON.parse(await fs.readFile(DATA_FILE, "utf8"));
  return normalizeState(state);
}

async function writeStore(state) {
  const clean = normalizeState(state);
  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.writeFile(DATA_FILE, `${JSON.stringify(clean, null, 2)}\n`, "utf8");
  return clean;
}

function normalizeState(state) {
  return {
    settings: { ...initialState.settings, ...(state.settings || {}) },
    categories: Array.isArray(state.categories) ? state.categories : initialState.categories,
    products: Array.isArray(state.products) ? state.products.map(normalizeProduct) : initialState.products,
    coupons: Array.isArray(state.coupons) ? state.coupons : initialState.coupons,
    orders: Array.isArray(state.orders) ? state.orders : [],
    customers: Array.isArray(state.customers) ? state.customers : [],
    reviews: Array.isArray(state.reviews) ? state.reviews : initialState.reviews,
  };
}

function normalizeProduct(product) {
  const seeded = seededProducts.find((entry) => entry.id === product.id || entry.name === product.name) || {};
  return {
    id: product.id || crypto.randomUUID(),
    name: product.name || seeded.name || "SOVA Product",
    nameBn: product.nameBn || seeded.nameBn || "",
    category: product.category || seeded.category || "Dress",
    price: Number(product.price || seeded.price || 0),
    oldPrice: Number(product.oldPrice || seeded.oldPrice || 0),
    stock: Number(product.stock || seeded.stock || 0),
    image: product.image || seeded.image || "assets/sova-logo.jpeg",
    description: product.description || product.notes || seeded.description || "",
    featured: Boolean(product.featured ?? seeded.featured ?? false),
    bestSeller: Boolean(product.bestSeller ?? seeded.bestSeller ?? false),
    rating: Number(product.rating || seeded.rating || 4.5),
    reviews: Number(product.reviews || seeded.reviews || 0),
  };
}

function sendJson(response, statusCode, payload) {
  response.writeHead(statusCode, {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
  });
  response.end(JSON.stringify(payload));
}

function readBody(request) {
  return new Promise((resolve, reject) => {
    let body = "";
    request.on("data", (chunk) => {
      body += chunk;
      if (body.length > 8_000_000) {
        reject(new Error("Request body too large"));
        request.destroy();
      }
    });
    request.on("end", () => resolve(body ? JSON.parse(body) : {}));
    request.on("error", reject);
  });
}

function requireAdmin(request) {
  const header = request.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  return tokens.has(token);
}

function orderPublic(order) {
  return {
    id: order.id,
    status: order.status,
    total: order.total,
    customerName: order.customerName,
    mobile: order.mobile,
    createdAt: order.createdAt,
    items: order.items,
  };
}

function upsertCustomer(state, order) {
  const existing = state.customers.find((customer) => customer.mobile === order.mobile);
  const customer = {
    name: order.customerName,
    mobile: order.mobile,
    address: order.address,
    lastOrderAt: order.createdAt,
  };
  if (existing) Object.assign(existing, customer);
  else state.customers.push({ id: crypto.randomUUID(), ...customer });
}

async function handleApi(request, response, url) {
  const state = await readStore();

  if (url.pathname === "/api/health") return sendJson(response, 200, { ok: true, app: "SOVA" });
  if (url.pathname === "/api/config") return sendJson(response, 200, state.settings);
  if (url.pathname === "/api/products" && request.method === "GET") return sendJson(response, 200, state.products);
  if (url.pathname === "/api/categories" && request.method === "GET") return sendJson(response, 200, state.categories);
  if (url.pathname === "/api/coupons" && request.method === "GET") return sendJson(response, 200, state.coupons.filter((coupon) => coupon.active));
  if (url.pathname === "/api/reviews" && request.method === "GET") return sendJson(response, 200, state.reviews);

  if (url.pathname === "/api/orders" && request.method === "POST") {
    const body = await readBody(request);
    const order = {
      id: `SOVA-${Date.now().toString().slice(-7)}`,
      customerName: String(body.customerName || "").trim(),
      mobile: String(body.mobile || "").trim(),
      address: String(body.address || "").trim(),
      paymentMethod: body.paymentMethod || "COD",
      couponCode: body.couponCode || "",
      subtotal: Number(body.subtotal || 0),
      discount: Number(body.discount || 0),
      total: Number(body.total || 0),
      items: Array.isArray(body.items) ? body.items : [],
      status: "Pending",
      createdAt: new Date().toISOString(),
    };
    if (!order.customerName || !order.mobile || !order.address || !order.items.length) {
      return sendJson(response, 400, { error: "Customer details and products are required" });
    }
    for (const item of order.items) {
      const product = state.products.find((entry) => entry.id === item.productId);
      if (product) product.stock = Math.max(0, Number(product.stock || 0) - Number(item.qty || 1));
    }
    state.orders.unshift(order);
    upsertCustomer(state, order);
    await writeStore(state);
    return sendJson(response, 201, orderPublic(order));
  }

  if (url.pathname === "/api/track" && request.method === "GET") {
    const id = url.searchParams.get("id");
    const mobile = url.searchParams.get("mobile");
    const order = state.orders.find((entry) => entry.id === id && (!mobile || entry.mobile === mobile));
    return order ? sendJson(response, 200, orderPublic(order)) : sendJson(response, 404, { error: "Order not found" });
  }

  if (url.pathname === "/api/admin/login" && request.method === "POST") {
    const body = await readBody(request);
    if (body.password !== ADMIN_PASSWORD) return sendJson(response, 401, { error: "Invalid password" });
    const token = crypto.randomUUID();
    tokens.add(token);
    return sendJson(response, 200, { token });
  }

  if (url.pathname.startsWith("/api/admin/")) {
    if (!requireAdmin(request)) return sendJson(response, 401, { error: "Admin login required" });

    if (url.pathname === "/api/admin/state" && request.method === "GET") return sendJson(response, 200, state);
    if (url.pathname === "/api/admin/products" && request.method === "POST") {
      const body = await readBody(request);
      const product = {
        id: body.id || crypto.randomUUID(),
        name: body.name || "New Product",
        nameBn: body.nameBn || "",
        category: body.category || "Dress",
        price: Number(body.price || 0),
        oldPrice: Number(body.oldPrice || 0),
        stock: Number(body.stock || 0),
        image: body.image || "assets/sova-logo.jpeg",
        description: body.description || "",
        featured: Boolean(body.featured),
        bestSeller: Boolean(body.bestSeller),
        rating: Number(body.rating || 0),
        reviews: Number(body.reviews || 0),
      };
      state.products.unshift(product);
      await writeStore(state);
      return sendJson(response, 201, product);
    }

    const productMatch = url.pathname.match(/^\/api\/admin\/products\/([^/]+)$/);
    if (productMatch && request.method === "PUT") {
      const product = state.products.find((entry) => entry.id === productMatch[1]);
      if (!product) return sendJson(response, 404, { error: "Product not found" });
      Object.assign(product, await readBody(request));
      product.price = Number(product.price || 0);
      product.oldPrice = Number(product.oldPrice || 0);
      product.stock = Number(product.stock || 0);
      await writeStore(state);
      return sendJson(response, 200, product);
    }
    if (productMatch && request.method === "DELETE") {
      state.products = state.products.filter((entry) => entry.id !== productMatch[1]);
      await writeStore(state);
      return sendJson(response, 200, { ok: true });
    }

    if (url.pathname === "/api/admin/categories" && request.method === "PUT") {
      const body = await readBody(request);
      state.categories = Array.isArray(body.categories) ? body.categories.filter(Boolean) : state.categories;
      await writeStore(state);
      return sendJson(response, 200, state.categories);
    }

    const orderStatusMatch = url.pathname.match(/^\/api\/admin\/orders\/([^/]+)\/status$/);
    if (orderStatusMatch && request.method === "PUT") {
      const order = state.orders.find((entry) => entry.id === orderStatusMatch[1]);
      if (!order) return sendJson(response, 404, { error: "Order not found" });
      const body = await readBody(request);
      order.status = body.status || order.status;
      await writeStore(state);
      return sendJson(response, 200, order);
    }

    if (url.pathname === "/api/admin/coupons" && request.method === "PUT") {
      const body = await readBody(request);
      state.coupons = Array.isArray(body.coupons) ? body.coupons : state.coupons;
      await writeStore(state);
      return sendJson(response, 200, state.coupons);
    }
  }

  return sendJson(response, 404, { error: "API endpoint not found" });
}

async function serveStatic(response, url) {
  let pathname = decodeURIComponent(url.pathname);
  if (pathname === "/") pathname = "/index.html";
  const filePath = path.normalize(path.join(ROOT, pathname));
  if (!filePath.startsWith(ROOT)) {
    response.writeHead(403);
    response.end("Forbidden");
    return;
  }
  try {
    const data = await fs.readFile(filePath);
    response.writeHead(200, { "content-type": MIME_TYPES[path.extname(filePath)] || "application/octet-stream" });
    response.end(data);
  } catch {
    response.writeHead(404, { "content-type": "text/plain; charset=utf-8" });
    response.end("Not found");
  }
}

const server = http.createServer(async (request, response) => {
  try {
    const url = new URL(request.url, `http://${request.headers.host || `${HOST}:${PORT}`}`);
    if (url.pathname.startsWith("/api/")) return await handleApi(request, response, url);
    await serveStatic(response, url);
  } catch (error) {
    sendJson(response, 500, { error: error.message || "Server error" });
  }
});

server.listen(PORT, HOST, () => {
  console.log(`SOVA store running at http://${HOST}:${PORT}/`);
});
