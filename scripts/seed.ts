import fs from "node:fs";
import path from "node:path";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import { User } from "../models/User";
import { BusinessSettings } from "../models/BusinessSettings";
import { Customer } from "../models/Customer";
import { Product } from "../models/Product";
import { Service } from "../models/Service";
import { Counter } from "../models/Counter";
import { Invoice } from "../models/Invoice";
import { Payment } from "../models/Payment";
import { Quotation } from "../models/Quotation";
import { StockMovement } from "../models/StockMovement";
import { Expense } from "../models/Expense";
import { ServiceHistory } from "../models/ServiceHistory";
import { BUSINESS_DEFAULTS } from "../lib/constants";
import { calculateDocumentTotals, derivePaymentStatus } from "../lib/calculations";

// Load .env.local manually so tsx doesn't require dotenv package
function loadEnvLocal() {
  const envPath = path.join(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) return;
  const content = fs.readFileSync(envPath, "utf8");
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eqIdx = line.indexOf("=");
    if (eqIdx === -1) continue;
    const key = line.slice(0, eqIdx).trim();
    const val = line.slice(eqIdx + 1).trim();
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

loadEnvLocal();

const MONGODB_URI = process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/sst_billing";
const ADMIN_NAME = process.env.ADMIN_NAME || "Syed Shahid. A";
const ADMIN_EMAIL = (process.env.ADMIN_EMAIL || "connecttosst@gmail.com").toLowerCase();
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || "Admin@12345";

async function seed() {
  console.log("Connecting to MongoDB:", MONGODB_URI);
  await mongoose.connect(MONGODB_URI);

  // 1. Business Settings
  await BusinessSettings.findOneAndUpdate(
    { key: "default" },
    { $setOnInsert: { key: "default", ...BUSINESS_DEFAULTS } },
    { upsert: true, new: true }
  );
  console.log("✓ BusinessSettings verified");

  // 2. Admin User
  const existingAdmin = await User.findOne({ email: ADMIN_EMAIL });
  let adminUser = existingAdmin;
  if (!adminUser) {
    const passwordHash = await bcrypt.hash(ADMIN_PASSWORD, 10);
    adminUser = await User.create({
      name: ADMIN_NAME,
      email: ADMIN_EMAIL,
      passwordHash,
      role: "admin",
      isActive: true,
    });
    console.log(`✓ Created admin user: ${ADMIN_EMAIL}`);
  } else {
    console.log(`✓ Admin user already exists: ${ADMIN_EMAIL}`);
  }

  // 3. Seed Products across all 4 categories
  const productSeeds = [
    {
      name: "Hikvision 2MP HD Dome CCTV Camera",
      category: "CCTV Camera",
      sku: "CCTV-HIK-2MP-D",
      hsnCode: "8525",
      purchasePrice: 950,
      sellingPrice: 1450,
      stockQuantity: 28,
      lowStockThreshold: 6,
      unit: "Nos",
      gstPercentage: 18,
      description: "Full HD 1080p IR dome camera with 20m night vision",
    },
    {
      name: "CP Plus 4MP IP Bullet Camera",
      category: "CCTV Camera",
      sku: "CCTV-CPP-4MP-B",
      hsnCode: "8525",
      purchasePrice: 2150,
      sellingPrice: 3200,
      stockQuantity: 15,
      lowStockThreshold: 5,
      unit: "Nos",
      gstPercentage: 18,
      description: "Outdoor PoE IP bullet camera, IP67 weatherproof",
    },
    {
      name: "Hikvision 8-Channel DVR Recorder",
      category: "CCTV Camera",
      sku: "CCTV-HIK-DVR8",
      hsnCode: "8521",
      purchasePrice: 4400,
      sellingPrice: 6200,
      stockQuantity: 4,
      lowStockThreshold: 5,
      unit: "Nos",
      gstPercentage: 18,
      description: "H.265 Pro+ 8-channel HD digital video recorder",
    },
    {
      name: "eSSL X990 Biometric Attendance Device",
      category: "Biometric Device",
      sku: "BIO-ESSL-X990",
      hsnCode: "8471",
      purchasePrice: 6800,
      sellingPrice: 9500,
      stockQuantity: 7,
      lowStockThreshold: 3,
      unit: "Nos",
      gstPercentage: 18,
      description: "Fingerprint + RFID card time attendance terminal",
    },
    {
      name: "ZKTeco Face & Finger Access Controller",
      category: "Biometric Device",
      sku: "BIO-ZKT-FF10",
      hsnCode: "8471",
      purchasePrice: 9200,
      sellingPrice: 12900,
      stockQuantity: 2,
      lowStockThreshold: 3,
      unit: "Nos",
      gstPercentage: 18,
      description: "Dual-mode facial & fingerprint door access control unit",
    },
    {
      name: "Wireless PIR Motion Sensor",
      category: "Sensors",
      sku: "SEN-PIR-W01",
      hsnCode: "8531",
      purchasePrice: 480,
      sellingPrice: 850,
      stockQuantity: 32,
      lowStockThreshold: 8,
      unit: "Nos",
      gstPercentage: 18,
      description: "Battery-powered smart motion sensor for security alarms",
    },
    {
      name: "Smart Magnetic Door/Window Sensor",
      category: "Sensors",
      sku: "SEN-DOOR-M02",
      hsnCode: "8531",
      purchasePrice: 290,
      sellingPrice: 550,
      stockQuantity: 3,
      lowStockThreshold: 6,
      unit: "Nos",
      gstPercentage: 18,
      description: "Zigbee/WiFi contact sensor with mobile alert",
    },
    {
      name: "Gas Leak & Smoke Detector Sensor",
      category: "Sensors",
      sku: "SEN-SMOKE-03",
      hsnCode: "8531",
      purchasePrice: 720,
      sellingPrice: 1250,
      stockQuantity: 18,
      lowStockThreshold: 5,
      unit: "Nos",
      gstPercentage: 12,
      description: "Dual smoke & LPG alarm with loud 85dB siren",
    },
    {
      name: "DJI Mini 4K Survey Drone Kit",
      category: "Drones",
      sku: "DRN-DJI-M4K",
      hsnCode: "8806",
      purchasePrice: 28000,
      sellingPrice: 36500,
      stockQuantity: 3,
      lowStockThreshold: 2,
      unit: "Set",
      gstPercentage: 18,
      description: "4K aerial inspection drone with controller & spare battery",
    },
  ];

  const createdProducts = [];
  for (const p of productSeeds) {
    const prod = await Product.findOneAndUpdate(
      { sku: p.sku },
      { $setOnInsert: p },
      { upsert: true, new: true }
    );
    createdProducts.push(prod);
  }
  console.log(`✓ Verified ${createdProducts.length} products`);

  // 4. Seed Services across all 8 categories
  const serviceSeeds = [
    {
      name: "4-Channel CCTV Installation & Configuration",
      category: "CCTV Installation",
      sacCode: "9987",
      rate: 3500,
      gstPercentage: 18,
      description: "Mounting, cabling, DVR setup & mobile viewing configuration",
    },
    {
      name: "Annual Maintenance Contract (AMC) Visit",
      category: "Maintenance",
      sacCode: "9987",
      rate: 1800,
      gstPercentage: 18,
      description: "Preventive checkup, lens cleaning & connector inspection",
    },
    {
      name: "Smart Home Automation Setup (Per Room)",
      category: "Home Automation",
      sacCode: "9987",
      rate: 8500,
      gstPercentage: 18,
      description: "Smart lighting, voice control switches & scene automation",
    },
    {
      name: "Modular False Ceiling & Interior Works",
      category: "Interior Works",
      sacCode: "9954",
      rate: 14500,
      gstPercentage: 18,
      description: "Custom interior design, lighting layout & finishing",
    },
    {
      name: "5.1 Home Theatre & Acoustic Setup",
      category: "Home Theatre & Sound Systems",
      sacCode: "9987",
      rate: 18000,
      gstPercentage: 18,
      description: "Projector calibration, surround speaker mounting & tuning",
    },
    {
      name: "3D Wallpaper & Fluted Wall Paneling",
      category: "Wallpaper & Panels",
      sacCode: "9954",
      rate: 9500,
      gstPercentage: 12,
      description: "Premium PVC/WPC wall panel & designer wallpaper installation",
    },
    {
      name: "3D Metallic Epoxy Resin Flooring",
      category: "Epoxy Resin & Flooring",
      sacCode: "9954",
      rate: 22000,
      gstPercentage: 18,
      description: "Surface prep, primer & glossy epoxy resin coating",
    },
    {
      name: "Custom TV Unit & Wood Works",
      category: "Wood Works",
      sacCode: "9954",
      rate: 16500,
      gstPercentage: 12,
      description: "Plywood & laminate carpentry for TV walls and cabinets",
    },
  ];

  const createdServices = [];
  for (const s of serviceSeeds) {
    const svc = await Service.findOneAndUpdate(
      { name: s.name },
      { $setOnInsert: s },
      { upsert: true, new: true }
    );
    createdServices.push(svc);
  }
  console.log(`✓ Verified ${createdServices.length} services`);

  // 5. Seed initial sample customers & transactional data only if empty
  const existingCustomerCount = await Customer.countDocuments({});
  if (existingCustomerCount === 0) {
    const customers = await Customer.insertMany([
      {
        customerId: "CUST-0001",
        name: "Aravind Textiles",
        mobile: "9842100112",
        email: "aravind@textiles.in",
        address: "14, Thillai Nagar Main Road, Trichy - 620018",
        gstNumber: "33AABCA1234F1Z5",
        state: "Tamil Nadu",
      },
      {
        customerId: "CUST-0002",
        name: "Lakshmi Residency",
        mobile: "9443122334",
        address: "22, K.K. Nagar East, Trichy - 620021",
        state: "Tamil Nadu",
      },
      {
        customerId: "CUST-0003",
        name: "Suresh Interiors Pvt Ltd",
        mobile: "9962011223",
        email: "projects@sureshinteriors.in",
        address: "48, Anna Nagar West, Chennai - 600040",
        state: "Tamil Nadu",
      },
      {
        customerId: "CUST-0004",
        name: "Vignesh Builders",
        mobile: "9789055441",
        address: "88, Indiranagar 2nd Stage, Bengaluru - 560038",
        state: "Karnataka",
      },
    ]);
    await Counter.findOneAndUpdate({ key: "customer" }, { $set: { seq: 4 } }, { upsert: true });

    const year = new Date().getFullYear();
    const now = new Date();
    const daysAgo = (d: number) => new Date(now.getTime() - d * 86400000);

    // Invoice 1: Paid (CCTV + Installation)
    const inv1Calc = calculateDocumentTotals(
      [
        {
          itemType: "product",
          refId: createdProducts[0]._id.toString(),
          name: createdProducts[0].name,
          category: createdProducts[0].category,
          hsnSac: createdProducts[0].hsnCode,
          quantity: 4,
          rate: createdProducts[0].sellingPrice,
          gstPercentage: createdProducts[0].gstPercentage,
        },
        {
          itemType: "service",
          refId: createdServices[0]._id.toString(),
          name: createdServices[0].name,
          category: createdServices[0].category,
          hsnSac: createdServices[0].sacCode,
          quantity: 1,
          rate: createdServices[0].rate,
          gstPercentage: createdServices[0].gstPercentage,
        },
      ],
      { taxType: "INTRA_STATE", billDiscountType: "AMOUNT", billDiscountValue: 300 }
    );
    const inv1Pay = derivePaymentStatus(inv1Calc.grandTotal, inv1Calc.grandTotal);
    const inv1 = await Invoice.create({
      invoiceNumber: `SST-INV-${year}-0001`,
      invoiceDate: daysAgo(12),
      customer: customers[0]._id,
      customerSnapshot: {
        customerId: customers[0].customerId,
        name: customers[0].name,
        mobile: customers[0].mobile,
        address: customers[0].address,
        gstNumber: customers[0].gstNumber,
        state: customers[0].state,
      },
      taxType: "INTRA_STATE",
      ...inv1Calc,
      paidAmount: inv1Pay.normalizedPaid,
      balanceAmount: inv1Pay.balanceAmount,
      paymentStatus: inv1Pay.paymentStatus,
      terms: BUSINESS_DEFAULTS.termsAndConditions,
      status: "Active",
      createdBy: adminUser._id,
    });
    await Payment.create({
      invoice: inv1._id,
      invoiceNumber: inv1.invoiceNumber,
      customer: customers[0]._id,
      amount: inv1Pay.normalizedPaid,
      method: "UPI",
      paymentDate: daysAgo(12),
      referenceNo: "UPI421098765",
      recordedBy: adminUser._id,
    });

    // Invoice 2: Partially Paid (Biometric + Sensors + Wood Works)
    const inv2Calc = calculateDocumentTotals(
      [
        {
          itemType: "product",
          refId: createdProducts[3]._id.toString(),
          name: createdProducts[3].name,
          category: createdProducts[3].category,
          hsnSac: createdProducts[3].hsnCode,
          quantity: 1,
          rate: createdProducts[3].sellingPrice,
          gstPercentage: createdProducts[3].gstPercentage,
        },
        {
          itemType: "service",
          refId: createdServices[7]._id.toString(),
          name: createdServices[7].name,
          category: createdServices[7].category,
          hsnSac: createdServices[7].sacCode,
          quantity: 1,
          rate: createdServices[7].rate,
          gstPercentage: createdServices[7].gstPercentage,
        },
      ],
      { taxType: "INTRA_STATE" }
    );
    const inv2Pay = derivePaymentStatus(inv2Calc.grandTotal, 15000);
    const inv2 = await Invoice.create({
      invoiceNumber: `SST-INV-${year}-0002`,
      invoiceDate: daysAgo(3),
      customer: customers[1]._id,
      customerSnapshot: {
        customerId: customers[1].customerId,
        name: customers[1].name,
        mobile: customers[1].mobile,
        address: customers[1].address,
        state: customers[1].state,
      },
      taxType: "INTRA_STATE",
      ...inv2Calc,
      paidAmount: inv2Pay.normalizedPaid,
      balanceAmount: inv2Pay.balanceAmount,
      paymentStatus: inv2Pay.paymentStatus,
      terms: BUSINESS_DEFAULTS.termsAndConditions,
      status: "Active",
      createdBy: adminUser._id,
    });
    await Payment.create({
      invoice: inv2._id,
      invoiceNumber: inv2.invoiceNumber,
      customer: customers[1]._id,
      amount: 15000,
      method: "Bank Transfer",
      paymentDate: daysAgo(3),
      referenceNo: "NEFT889012",
      recordedBy: adminUser._id,
    });

    // Invoice 3: Pending (Today, Inter-state IGST)
    const inv3Calc = calculateDocumentTotals(
      [
        {
          itemType: "product",
          refId: createdProducts[1]._id.toString(),
          name: createdProducts[1].name,
          category: createdProducts[1].category,
          hsnSac: createdProducts[1].hsnCode,
          quantity: 3,
          rate: createdProducts[1].sellingPrice,
          gstPercentage: createdProducts[1].gstPercentage,
        },
        {
          itemType: "product",
          refId: createdProducts[5]._id.toString(),
          name: createdProducts[5].name,
          category: createdProducts[5].category,
          hsnSac: createdProducts[5].hsnCode,
          quantity: 4,
          rate: createdProducts[5].sellingPrice,
          gstPercentage: createdProducts[5].gstPercentage,
        },
      ],
      { taxType: "INTER_STATE" }
    );
    await Invoice.create({
      invoiceNumber: `SST-INV-${year}-0003`,
      invoiceDate: now,
      customer: customers[3]._id,
      customerSnapshot: {
        customerId: customers[3].customerId,
        name: customers[3].name,
        mobile: customers[3].mobile,
        address: customers[3].address,
        state: customers[3].state,
      },
      taxType: "INTER_STATE",
      ...inv3Calc,
      paidAmount: 0,
      balanceAmount: inv3Calc.grandTotal,
      paymentStatus: "Pending",
      terms: BUSINESS_DEFAULTS.termsAndConditions,
      status: "Active",
      createdBy: adminUser._id,
    });

    await Counter.findOneAndUpdate(
      { key: `invoice_${year}` },
      { $set: { seq: 3 } },
      { upsert: true }
    );

    // Sample Quotation
    const qtCalc = calculateDocumentTotals(
      [
        {
          itemType: "service",
          refId: createdServices[4]._id.toString(),
          name: createdServices[4].name,
          category: createdServices[4].category,
          hsnSac: createdServices[4].sacCode,
          quantity: 1,
          rate: createdServices[4].rate,
          gstPercentage: createdServices[4].gstPercentage,
        },
        {
          itemType: "service",
          refId: createdServices[2]._id.toString(),
          name: createdServices[2].name,
          category: createdServices[2].category,
          hsnSac: createdServices[2].sacCode,
          quantity: 2,
          rate: createdServices[2].rate,
          gstPercentage: createdServices[2].gstPercentage,
        },
      ],
      { taxType: "INTRA_STATE", billDiscountType: "PERCENT", billDiscountValue: 5 }
    );
    await Quotation.create({
      quotationNumber: `SST-QT-${year}-0001`,
      quotationDate: daysAgo(2),
      validUntil: new Date(now.getTime() + 14 * 86400000),
      customer: customers[2]._id,
      customerSnapshot: {
        customerId: customers[2].customerId,
        name: customers[2].name,
        mobile: customers[2].mobile,
        address: customers[2].address,
        state: customers[2].state,
      },
      taxType: "INTRA_STATE",
      ...qtCalc,
      status: "Approved",
      notes: "Site wiring included. Advance 40% upon confirmation.",
      terms: BUSINESS_DEFAULTS.termsAndConditions,
      createdBy: adminUser._id,
    });
    await Counter.findOneAndUpdate(
      { key: `quotation_${year}` },
      { $set: { seq: 1 } },
      { upsert: true }
    );

    // Stock Movement history
    await StockMovement.insertMany([
      {
        product: createdProducts[0]._id,
        productName: createdProducts[0].name,
        sku: createdProducts[0].sku,
        type: "IN",
        quantity: 32,
        previousStock: 0,
        newStock: 32,
        referenceType: "Opening Stock",
        reason: "Initial inventory load",
        performedBy: adminUser._id,
      },
      {
        product: createdProducts[0]._id,
        productName: createdProducts[0].name,
        sku: createdProducts[0].sku,
        type: "INVOICE",
        quantity: 4,
        previousStock: 32,
        newStock: 28,
        referenceType: "Invoice",
        referenceId: inv1._id,
        referenceNumber: inv1.invoiceNumber,
        reason: `Sold via Invoice ${inv1.invoiceNumber}`,
        performedBy: adminUser._id,
      },
    ]);

    // Expenses
    await Expense.insertMany([
      {
        category: "Rent & Utilities",
        description: "Shop Electricity & Internet Bill",
        amount: 3450,
        expenseDate: daysAgo(5),
        paymentMethod: "UPI",
        createdBy: adminUser._id,
      },
      {
        category: "Travel & Fuel",
        description: "Site installation travel — Thillai Nagar & K.K. Nagar",
        amount: 1200,
        expenseDate: daysAgo(2),
        paymentMethod: "Cash",
        createdBy: adminUser._id,
      },
    ]);

    // Service History
    await ServiceHistory.insertMany([
      {
        customer: customers[0]._id,
        customerName: customers[0].name,
        service: createdServices[0]._id,
        serviceType: "CCTV Installation",
        installationDate: daysAgo(12),
        description: "4 Hikvision 2MP dome cameras installed across showroom & billing desk.",
        nextMaintenanceDate: new Date(now.getTime() + 180 * 86400000),
        status: "Completed",
        technician: "Syed Shahid. A",
        charge: 3500,
        createdBy: adminUser._id,
      },
      {
        customer: customers[1]._id,
        customerName: customers[1].name,
        service: createdServices[1]._id,
        serviceType: "Maintenance",
        installationDate: daysAgo(20),
        description: "Scheduled DVR firmware check and camera lens cleaning.",
        nextMaintenanceDate: new Date(now.getTime() + 10 * 86400000),
        status: "Maintenance Due",
        technician: "Field Team",
        charge: 1800,
        createdBy: adminUser._id,
      },
    ]);

    console.log("✓ Seeded sample customers, invoices, payments, quotation, stock movements, expenses & service history");
  } else {
    console.log("✓ Existing customer data found — skipping sample transactions");
  }

  console.log("\nSeed completed successfully!");
  console.log(`Admin Login Email:    ${ADMIN_EMAIL}`);
  console.log(`Admin Login Password: ${ADMIN_PASSWORD}`);
  await mongoose.disconnect();
}

seed().catch((err) => {
  console.error("Seed error:", err);
  process.exit(1);
});
