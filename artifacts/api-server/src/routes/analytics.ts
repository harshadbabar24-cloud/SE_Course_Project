import { Router, type IRouter } from "express";
import { eq, sql, desc, gte, and } from "drizzle-orm";
import { db, salesTable, productsTable } from "@workspace/db";
import {
  GetDashboardSummaryResponse,
  GetSalesTrendResponse,
  GetTopProductsResponse,
  GetCategoryBreakdownResponse,
  GetSalesTrendQueryParams,
  GetTopProductsQueryParams,
} from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/analytics/dashboard", async (req, res): Promise<void> => {
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startOfWeek = new Date(startOfToday);
  startOfWeek.setDate(startOfWeek.getDate() - startOfWeek.getDay());
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

  const [productsStats] = await db
    .select({
      totalProducts: sql<number>`count(*)::int`,
      lowStockCount: sql<number>`count(case when ${productsTable.stock} <= ${productsTable.minThreshold} then 1 end)::int`,
      overstockCount: sql<number>`count(case when ${productsTable.stock} >= ${productsTable.maxThreshold} then 1 end)::int`,
      totalStockValue: sql<number>`coalesce(sum(${productsTable.stock} * ${productsTable.price}::numeric), 0)`,
    })
    .from(productsTable);

  const [todaySales] = await db
    .select({ total: sql<number>`coalesce(sum(${salesTable.totalAmount}::numeric), 0)` })
    .from(salesTable)
    .where(gte(salesTable.saleDate, startOfToday));

  const [weekSales] = await db
    .select({ total: sql<number>`coalesce(sum(${salesTable.totalAmount}::numeric), 0)` })
    .from(salesTable)
    .where(gte(salesTable.saleDate, startOfWeek));

  const [monthSales] = await db
    .select({ total: sql<number>`coalesce(sum(${salesTable.totalAmount}::numeric), 0)` })
    .from(salesTable)
    .where(gte(salesTable.saleDate, startOfMonth));

  const recentSales = await db
    .select({
      id: salesTable.id,
      productId: salesTable.productId,
      productName: productsTable.name,
      quantitySold: salesTable.quantitySold,
      unitPrice: salesTable.unitPrice,
      totalAmount: salesTable.totalAmount,
      saleDate: salesTable.saleDate,
      note: salesTable.note,
    })
    .from(salesTable)
    .innerJoin(productsTable, eq(salesTable.productId, productsTable.id))
    .orderBy(desc(salesTable.saleDate))
    .limit(10);

  const activeAlerts = (productsStats.lowStockCount ?? 0) + (productsStats.overstockCount ?? 0);

  res.json(GetDashboardSummaryResponse.parse({
    totalProducts: productsStats.totalProducts ?? 0,
    totalStockValue: parseFloat(String(productsStats.totalStockValue ?? 0)),
    lowStockCount: productsStats.lowStockCount ?? 0,
    overstockCount: productsStats.overstockCount ?? 0,
    totalSalesToday: parseFloat(String(todaySales.total ?? 0)),
    totalSalesThisWeek: parseFloat(String(weekSales.total ?? 0)),
    totalSalesThisMonth: parseFloat(String(monthSales.total ?? 0)),
    activeAlerts,
    recentSales: recentSales.map(s => ({
      ...s,
      unitPrice: parseFloat(s.unitPrice),
      totalAmount: parseFloat(s.totalAmount),
    })),
  }));
});

router.get("/analytics/sales-trend", async (req, res): Promise<void> => {
  const query = GetSalesTrendQueryParams.safeParse(req.query);
  const days = query.success && query.data.days ? query.data.days : 30;

  const startDate = new Date();
  startDate.setDate(startDate.getDate() - days);

  const trend = await db
    .select({
      date: sql<string>`date(${salesTable.saleDate})::text`,
      totalQuantity: sql<number>`coalesce(sum(${salesTable.quantitySold}), 0)::int`,
      totalRevenue: sql<number>`coalesce(sum(${salesTable.totalAmount}::numeric), 0)`,
      transactionCount: sql<number>`count(*)::int`,
    })
    .from(salesTable)
    .where(gte(salesTable.saleDate, startDate))
    .groupBy(sql`date(${salesTable.saleDate})`)
    .orderBy(sql`date(${salesTable.saleDate})`);

  res.json(GetSalesTrendResponse.parse(trend.map(t => ({
    ...t,
    totalRevenue: parseFloat(String(t.totalRevenue)),
  }))));
});

router.get("/analytics/top-products", async (req, res): Promise<void> => {
  const query = GetTopProductsQueryParams.safeParse(req.query);
  const limit = query.success && query.data.limit ? query.data.limit : 10;

  const top = await db
    .select({
      productId: productsTable.id,
      productName: productsTable.name,
      category: productsTable.category,
      totalQuantitySold: sql<number>`coalesce(sum(${salesTable.quantitySold}), 0)::int`,
      totalRevenue: sql<number>`coalesce(sum(${salesTable.totalAmount}::numeric), 0)`,
      currentStock: productsTable.stock,
    })
    .from(productsTable)
    .leftJoin(salesTable, eq(salesTable.productId, productsTable.id))
    .groupBy(productsTable.id, productsTable.name, productsTable.category, productsTable.stock)
    .orderBy(desc(sql`coalesce(sum(${salesTable.totalAmount}::numeric), 0)`))
    .limit(limit);

  res.json(GetTopProductsResponse.parse(top.map(t => ({
    ...t,
    totalRevenue: parseFloat(String(t.totalRevenue)),
  }))));
});

router.get("/analytics/category-breakdown", async (req, res): Promise<void> => {
  const breakdown = await db
    .select({
      category: productsTable.category,
      productCount: sql<number>`count(distinct ${productsTable.id})::int`,
      totalStock: sql<number>`coalesce(sum(${productsTable.stock}), 0)::int`,
      totalValue: sql<number>`coalesce(sum(${productsTable.stock} * ${productsTable.price}::numeric), 0)`,
      totalSales: sql<number>`coalesce(sum(${salesTable.quantitySold}), 0)::int`,
    })
    .from(productsTable)
    .leftJoin(salesTable, eq(salesTable.productId, productsTable.id))
    .groupBy(productsTable.category)
    .orderBy(productsTable.category);

  res.json(GetCategoryBreakdownResponse.parse(breakdown.map(b => ({
    ...b,
    totalValue: parseFloat(String(b.totalValue)),
  }))));
});

export default router;
