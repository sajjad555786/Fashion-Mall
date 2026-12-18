# Fashion Mall — Online Clothing Store

A university project: an online clothing store for **Men, Women and Kids**, with a shopping cart,
checkout (Cash on Delivery, EasyPaisa, JazzCash — demo) and an admin dashboard with sales charts.

## 🌐 Live website

| Page | Link |
|------|------|
| **Store** | https://fashion-mall-orcin.vercel.app |
| Men | https://fashion-mall-orcin.vercel.app/#men |
| Women | https://fashion-mall-orcin.vercel.app/#women |
| Kids | https://fashion-mall-orcin.vercel.app/#kids |
| Sale | https://fashion-mall-orcin.vercel.app/#sale |
| **Admin login** | https://fashion-mall-orcin.vercel.app/login.html |

> Share the **fashion-mall-orcin.vercel.app** link. Links ending in `-sajo7.vercel.app` are
> private preview links and ask visitors to log in to Vercel.

The site updates automatically: every `git push` to the `main` branch on GitHub
(`sajjad555786/Fashion-Mall`) makes Vercel publish the new version in about a minute.

## 💻 Run it on your computer

```bash
npm install
npm start
```

Then open **http://localhost:5000** (store) and **http://localhost:5000/login.html** (admin).

You need a `.env` file — copy `.env.example` to `.env` and fill in `MONGO_URI`.

> If you use VS Code **Live Server** (port 5500), keep `npm start` running too —
> the pages automatically talk to the server on port 5000.

## 🔑 Admin account

Username: `admin`. The password is not stored here (this repository is public).
To set a new password:

```bash
npm run reset-admin -- admin YourNewPassword
```

## 🛠 Useful commands

| Command | What it does |
|---------|--------------|
| `npm start` | Start the website on http://localhost:5000 |
| `npm run dev` | Start and auto-restart when you change code |
| `npm run seed` | Add/update the 38 products (never deletes anything) |
| `npm run reset-admin -- admin NewPass` | Create or reset the admin login |

## ✨ Features

- 38 products (13 Men, 13 Women, 12 Kids) with sizes, ratings, sale prices and stock
- Category pages, New Arrivals, Sale, search, sorting and wishlist
- Quick View with size selection, animated cart drawer, order success screen
- Payment: Cash on Delivery, EasyPaisa, JazzCash (demo — no real money is charged)
- Prices and stock are checked on the server, so customers cannot change prices
- Admin: sales chart, sales by category/payment/status, top products, inventory,
  order status updates, CSV export, auto-refresh with new-order alerts
- Optional WhatsApp alert for every new order (see `utils/notify.js`)

## 📁 Project structure

```
server.js            Express server (API + website)
api/index.js         Vercel entry point
routes/              products, orders, admin API
models/              Product, Order, Admin (MongoDB)
middleware/auth.js   Admin login cookie
utils/notify.js      WhatsApp order alerts (optional)
public/              Website: index.html, login.html, admin.html, CSS, JS
createProducts.js    Product list (npm run seed)
resetAdmin.js        Admin password reset
```

## Tech

Node.js, Express 5, MongoDB Atlas (Mongoose), plain HTML/CSS/JavaScript, hosted on Vercel.
