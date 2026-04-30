# SOVA E-commerce Web App

Responsive Bengali + English online store with customer shopping pages, checkout, order tracking, admin dashboard, inventory management, coupons, reviews, and JSON database persistence.

## Run Locally

```bash
npm start
```

Open:

```text
http://127.0.0.1:8000
```

## Admin Login

Open:

```text
http://127.0.0.1:8000/#/admin
```

Default password:

```text
admin123
```

For live hosting, set a stronger password:

```text
ADMIN_PASSWORD=your-strong-password
```

## Hosting

Deploy as a Node web service on Render, Railway, Fly.io, or a VPS.

Use:

```text
Build command: npm install
Start command: npm start
```

Optional environment variables:

```text
ADMIN_PASSWORD=your-strong-password
UPI_ID=yourupi@bank
RAZORPAY_KEY_ID=rzp_live_xxxxx
WHATSAPP_NUMBER=919876543210
PORT=8000
```

Connect your domain from the hosting provider's dashboard by adding the DNS records they provide.

## Database

Data is stored in:

```text
data/store.json
```

Admin can update products, images, prices, stock, categories, coupons, and order status from the web dashboard.
