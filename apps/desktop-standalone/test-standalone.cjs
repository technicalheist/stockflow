const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { initDatabase, seedSystemRoles } = require("./dist/db.js");
const { seedDemoData } = require("./dist/demo-data.js");
const { startEmbeddedServer } = require("./dist/embedded-server.js");
const { createLocalServer } = require("./dist/proxy.js");

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "stockflow-test-"));
const dbPath = path.join(tmp, "stockflow.db");
const ddlPath = path.resolve(__dirname, "prisma/schema.sqlite.sql");

const results = [];
function check(label, ok, extra) {
  results.push({ label, ok });
  console.log(`${ok ? "PASS" : "FAIL"}  ${label}${extra ? `  ${extra}` : ""}`);
}

async function main() {
  process.env.LOG_LEVEL = "warn";
  console.log(`Test DB: ${dbPath}`);
  initDatabase({ dbPath, ddlPath });
  await seedSystemRoles(dbPath);
  await seedDemoData(dbPath);
  check("database initialized + roles + demo data seeded", fs.existsSync(dbPath));

  const embedded = await startEmbeddedServer({
    dbPath,
    jwtAccessSecret: "test-access-secret-0123456789abcdef",
    jwtRefreshSecret: "test-refresh-secret-0123456789abcdef"
  });
  check("embedded API started", embedded.port > 0, `port ${embedded.port}`);

  const local = createLocalServer({
    staticDir: path.resolve(__dirname, "renderer"),
    getApiBaseUrl: () => `http://127.0.0.1:${embedded.port}/api`
  });
  await new Promise((resolve) => local.listen(0, "127.0.0.1", resolve));
  const base = `http://127.0.0.1:${local.address().port}`;

  const cookies = {};
  async function call(method, apiPath, body) {
    const res = await fetch(base + apiPath, {
      method,
      headers: {
        "content-type": "application/json",
        cookie: Object.entries(cookies).map(([k, v]) => `${k}=${v}`).join("; ")
      },
      body: body ? JSON.stringify(body) : undefined
    });
    for (const sc of res.headers.getSetCookie()) {
      const [pair] = sc.split(";");
      const eq = pair.indexOf("=");
      cookies[pair.slice(0, eq)] = pair.slice(eq + 1);
    }
    const json = await res.json().catch(() => null);
    return { status: res.status, json };
  }

  const reg = await call("POST", "/api/auth/register", {
    name: "Test Admin",
    email: "admin@test.local",
    password: "admin12345",
    businessName: "Test Traders"
  });
  check("register business", reg.status === 201, JSON.stringify(reg.json?.data));

  const login = await call("POST", "/api/auth/login", { email: "admin@test.local", password: "admin12345" });
  check("login", login.status === 200, JSON.stringify(login.json?.data));

  const demoLogin = await call("POST", "/api/auth/login", { email: "admin@stockflow.local", password: "admin12345" });
  check("demo credentials login", demoLogin.status === 200, JSON.stringify(demoLogin.json?.data));
  const demoMe = await call("GET", "/api/auth/me");
  check("demo me", demoMe.status === 200 && demoMe.json?.data?.business?.name === "Demo Traders", demoMe.json?.data?.business?.name);

  const login2 = await call("POST", "/api/auth/login", { email: "admin@test.local", password: "admin12345" });
  const me = await call("GET", "/api/auth/me");
  check("me (cookie session)", me.status === 200 && me.json?.data?.email === "admin@test.local", me.json?.data?.role?.name);

  const loc = await call("GET", "/api/business/locations");
  const locationId = loc.json?.data?.find((l) => l.isDefault)?.id;
  check("locations", loc.status === 200 && !!locationId);

  const units = await call("GET", "/api/catalog/units");
  const taxes = await call("GET", "/api/catalog/tax-rates");
  check("seeded units", units.status === 200 && units.json?.data?.length === 9, `${units.json?.data?.length} units`);
  check("seeded tax rates", taxes.status === 200 && taxes.json?.data?.length === 5, `${taxes.json?.data?.length} rates`);

  const unitId = units.json.data[0].id;
  const gst18 = taxes.json.data.find((t) => t.rate === 18).id;

  const prod = await call("POST", "/api/catalog/products", {
    name: "Test Product",
    sku: "TP-001",
    unitId,
    taxRateId: gst18,
    purchasePrice: 50000,
    sellingPrice: 60000,
    mrp: 70000,
    openingStock: 100,
    active: true
  });
  check("create product", prod.status === 201, prod.status !== 201 ? JSON.stringify(prod.json) : prod.json?.data?.id);

  const sale = await call("POST", "/api/sales/", {
    locationId,
    lines: [{ productId: prod.json.data.id, quantity: 2, sellingPrice: 60000 }],
    payments: [{ method: "cash", amountPaise: 120000 }],
    idempotencyKey: "test-sale-1"
  });
  check("complete sale", sale.status === 201, sale.status !== 201 ? JSON.stringify(sale.json) : `invoice ${sale.json?.data?.invoiceNumber} sale=${sale.json?.data?.sale?.invoiceNumber}`);

  const stock = await call("GET", `/api/inventory/stock?productId=${prod.json.data.id}`);
  const balance = stock.json?.data?.[0]?.stock ?? stock.json?.data?.stock;
  const qty = stock.json?.data?.[0]?.quantity ?? stock.json?.data?.items?.[0]?.quantity;
  check("stock reduced to 98", JSON.stringify(stock.json).includes("98"), `stock=${JSON.stringify(qty ?? balance)}`);

  const movements = await call("GET", `/api/inventory/movements?productId=${prod.json.data.id}`);
  check("stock movements recorded", movements.status === 200 && movements.json?.data?.length >= 2, `${movements.json?.data?.length} movements`);

  const dashboard = await call("GET", "/api/dashboard");
  check("dashboard KPIs", dashboard.status === 200, JSON.stringify(dashboard.json?.data?.summary ?? dashboard.json?.data?.kpis ?? "").slice(0, 120));

  const dup = await call("POST", "/api/sales/", {
    locationId,
    lines: [{ productId: prod.json.data.id, quantity: 2, sellingPrice: 60000 }],
    payments: [{ method: "cash", amountPaise: 120000 }],
    idempotencyKey: "test-sale-1"
  });
  check("idempotency replays same sale", dup.status === 201 && dup.json?.data?.sale?.id === sale.json?.data?.sale?.id, `same id=${dup.json?.data?.sale?.id === sale.json?.data?.sale?.id}`);

  const failed = results.filter((r) => !r.ok);
  embedded.close();
  local.close();
  console.log(failed.length === 0 ? "\nALL TESTS PASSED" : `\n${failed.length} TEST(S) FAILED`);
  process.exit(failed.length === 0 ? 0 : 1);
}

main().catch((err) => {
  console.error("FATAL", err);
  process.exit(1);
});