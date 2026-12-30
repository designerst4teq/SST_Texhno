# SST Techno-Creatives — Billing & Shop Management System

A complete, responsive, local GST Billing & Shop Management System built with **Next.js (App Router)**, **TypeScript**, **Tailwind CSS**, **MongoDB**, and **Mongoose**.

**Business Details**
- **Name:** SST Techno-Creatives
- **Proprietor:** Syed Shahid. A
- **Phone:** 9751516191 / 7448312466
- **Email:** connecttosst@gmail.com
- **Address:** 5/318 - C, Thanthai Periyar Salai, Dheeran Nagar, Trichy - 620009.
- **Tagline:** SAFE - SECURE - TRUSTWORTHY

---

## Features

1. **Dashboard:** Today's Sales, Total Bills, Pending Payments, Total Customers, 6-Month Sales/Collection/Expense Recharts Bar Chart, Recent Invoices, Recent Transactions, and Low Stock Alerts — all aggregated live from MongoDB.
2. **Customer Management:** Full CRUD, auto-generated `CUST-XXXX` IDs, search by name/mobile/ID/address, and customer detail modal with complete billing history.
3. **Product & Service Management:** Separate tabs for **Products** (`CCTV Camera`, `Biometric Device`, `Sensors`, `Drones`) and **Services** (`CCTV Installation`, `Maintenance`, `Home Automation`, `Interior Works`, `Home Theatre & Sound Systems`, `Wallpaper & Panels`, `Epoxy Resin & Flooring`, `Wood Works`), SKU/HSN/SAC support, per-item GST rates, search, category filtering, stock adjustments, and low-stock alerts.
4. **GST Billing System:** Create bills with inline customer creation, auto unique invoice number (`SST-INV-YYYY-XXXX`), multi-item products & services, editable selling rates, item-wise & bill-level discounts, both **CGST + SGST (Intra-State)** and **IGST (Inter-State)** support, automatic round-off, paid/balance calculation, and strict stock validation.
5. **Invoice & Payment Management:** View A4 GST invoices, print-friendly layout (`@media print` hides sidebar/header/controls), one-click **Download PDF** (`jspdf` + `jspdf-autotable`), record partial/full payments (`Cash`, `UPI`, `Bank Transfer`, `Card`), filter by date/status, and cancel invoices with automatic stock restoration.
6. **Quotations:** Create GST estimates, download quotation PDFs, approve quotes, and convert approved quotations directly into live invoices with atomic stock deduction.
7. **Inventory Management:** Live stock levels, low-stock filter, stock valuation, adjustments (`IN`, `OUT`, `RETURN`, `ADJUSTMENT`), and complete `StockMovement` audit history.
8. **Service History:** Track installations, technicians, descriptions, charges, statuses, and upcoming maintenance dates.
9. **Expense Management:** Categorized expense tracking with date range filters and total calculation.
10. **Reports & Exports:** 8 live MongoDB aggregation reports — Daily Sales, Monthly Sales, Yearly Sales, Product-wise, Service-wise, Customer-wise, Pending Payments, and GST Report — with date range filters and **PDF / Excel (`.xlsx`)** exports.
11. **Database Backup & Restore:** Pure Node/Mongoose EJSON backup & restore saved locally to the protected `backups/` directory, with download & restore controls in Settings.
12. **Secure Admin Auth:** `bcryptjs` password hashing, `HttpOnly` JWT session cookies (`jose`), Next.js `middleware.ts` route protection, and server-side `requireAuth()` on every API route.

---

## Local Setup (Windows)

### 1. Ensure MongoDB is running locally
Verify the MongoDB Windows service is running on `127.0.0.1:27017`:
```powershell
Get-Service MongoDB
```

### 2. Optional: Enable MongoDB Replica Set (`rs0`) for Full ACID Transactions
The app works out-of-the-box on both **Standalone MongoDB** (using atomic conditional updates + compensating rollback) and **Replica Set MongoDB** (using true multi-document `session.withTransaction`).

To enable Replica Set `rs0` on Windows, run PowerShell **as Administrator**:
```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\setup-replica-set.ps1
```
Then update `.env.local`:
```env
MONGODB_URI=mongodb://127.0.0.1:27017/sst_billing?replicaSet=rs0
```

### 3. Install Dependencies
```bash
npm install
```
*(If PowerShell blocks `npm.ps1`, use `npm.cmd install`.)*

### 4. Configure Environment Variables
Copy `.env.example` to `.env.local` and adjust `JWT_SECRET` / credentials as needed.

### 5. Seed Database
```bash
npm run seed
```
This creates:
- Business settings for **SST Techno-Creatives**
- Default admin login: `connecttosst@gmail.com` / `Admin@12345`
- Sample products (all 4 categories), services (all 8 categories), customers, invoices, payments, quotation, stock movements, expenses, and service history.

### 6. Start the Application
```bash
npm run dev
```
Open **http://localhost:3000** in your browser.

---

## Production Build
```bash
npm run build
npm run start
```
