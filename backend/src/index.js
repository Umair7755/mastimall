import "dotenv/config";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import mongoose from "mongoose";
import { createApp } from "./app.js";
import { assertEnv, env } from "./config/env.js";
import bcrypt from "bcryptjs";
import { Department } from "./mall/models/Department.js";
import { MallCustomer } from "./mall/models/MallCustomer.js";
import { MallSetting } from "./mall/models/Setting.js";
import { DEFAULT_SALE_BANNER } from "./mall/lib/saleBanner.js";
import { seedCatalog } from "./mall/seed.js";
import { Category } from "./mall/models/Category.js";
import { Product } from "./mall/models/Product.js";
import { startPostexSync } from "./mall/lib/postex.js";

assertEnv();

/** Backfill categoryParent + keep products valid after subcategory schema. */
async function ensureCategoryParents() {
  const missing = await Product.find({
    $or: [{ categoryParent: { $exists: false } }, { categoryParent: null }],
  }).select('_id category');
  for (const product of missing) {
    if (!product.category) continue;
    const leaf = await Category.findById(product.category).select('parent');
    const parentId = leaf?.parent || product.category;
    await Product.updateOne({ _id: product._id }, { $set: { categoryParent: parentId } });
  }
  if (missing.length) console.log(`Backfilled categoryParent on ${missing.length} product(s).`);
}

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DEV_DB_PATH = path.join(__dirname, "..", ".data", "dev-mongo");

async function connectMongo() {
  try {
    await mongoose.connect(env.mongoUri, {
      serverSelectionTimeoutMS: process.env.NODE_ENV === "production" ? 20000 : 4000,
    });
    console.log("MongoDB connected");
    return { mode: "mongodb", uri: env.mongoUri };
  } catch (error) {
    if (process.env.NODE_ENV === "production") throw error;
    console.warn("MongoDB is not reachable. Using a persistent local database under backend/.data/dev-mongo.");
    console.warn(String(error?.message || error));
  }

  fs.mkdirSync(DEV_DB_PATH, { recursive: true });
  const { MongoMemoryServer } = await import("mongodb-memory-server");
  const memory = await MongoMemoryServer.create({
    instance: {
      dbName: "mastimall",
      dbPath: DEV_DB_PATH,
      storageEngine: "wiredTiger",
    },
  });
  const uri = memory.getUri("mastimall");
  await mongoose.connect(uri);
  console.log(`Persistent development database ready at ${DEV_DB_PATH}`);
  return { mode: "memory-persistent", uri };
}

async function ensureAdminAndBanner() {
  const adminEmail = (process.env.MALL_ADMIN_EMAIL || "admin@mastimall.pk").toLowerCase();
  const adminPassword = process.env.MALL_ADMIN_PASSWORD || "";
  const existing = await MallCustomer.findOne({ email: adminEmail });
  if (!existing && !adminPassword) {
    console.warn("No admin account yet: set MALL_ADMIN_PASSWORD in .env to create it.");
  } else if (!existing) {
    await MallCustomer.create({
      name: "Masti Admin",
      email: adminEmail,
      phone: "03001234567",
      passwordHash: await bcrypt.hash(adminPassword, 10),
      role: "admin",
    });
    console.log(`Admin ready: ${adminEmail}`);
  } else if (existing.role !== "admin") {
    existing.role = "admin";
    await existing.save();
  }

  const banner = await MallSetting.findOne({ key: "saleBanner" });
  if (!banner) {
    await MallSetting.create({
      key: "saleBanner",
      value: {
        ...DEFAULT_SALE_BANNER,
        endsAt: new Date(new Date().getFullYear(), 10, 18, 23, 59, 59, 999).toISOString(),
      },
    });
  }
}

const db = await connectMongo();

// Seed only a brand-new, empty database. Never re-create catalog data on a normal start:
// categories or departments the admin deleted or hid must stay that way.
// (Decor structure for a fresh setup comes from `npm run seed`.)
if ((await Department.countDocuments()) === 0) {
  await seedCatalog();
}
await ensureCategoryParents();
await ensureAdminAndBanner();

const app = createApp();
app.listen(env.port, async () => {
  const customers = await MallCustomer.countDocuments({});
  console.log(`Masti Mall API on http://127.0.0.1:${env.port} · db=${db.mode} · users=${customers}`);
  startPostexSync();
});
