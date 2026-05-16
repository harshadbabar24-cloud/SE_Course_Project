import { Router, type IRouter } from "express";
import { eq, desc, gte, lte, and } from "drizzle-orm";
import { db, salesTable, productsTable } from "@workspace/db";
import {
  RecordSaleBody,
  GetSalesQueryParams,
  GetSalesResponse,
} from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/sales", async (req, res): Promise<void> => {
  const query = GetSalesQueryParams.safeParse(req.query);

  const productId = query.success ? query.data.productId : undefined;
  const startDate = query.success ? query.data.startDate : undefined;
  const endDate = query.success ? query.data.endDate : undefined;
  const limit = query.success && query.data.limit ? query.data.limit : 100;

  const conditions = [];
  if (productId) conditions.push(eq(salesTable.productId, productId));
  if (startDate) conditions.push(gte(salesTable.saleDate, new Date(startDate)));
  if (endDate) conditions.push(lte(salesTable.saleDate, new Date(endDate)));

  const sales = await db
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
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(desc(salesTable.saleDate))
    .limit(limit);

  res.json(GetSalesResponse.parse(sales.map(s => ({
    ...s,
    unitPrice: parseFloat(s.unitPrice),
    totalAmount: parseFloat(s.totalAmount),
  }))));
});

router.post("/sales", async (req, res): Promise<void> => {
  const parsed = RecordSaleBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [product] = await db.select().from(productsTable).where(eq(productsTable.id, parsed.data.productId));
  if (!product) {
    res.status(400).json({ error: "Product not found" });
    return;
  }

  if (product.stock < parsed.data.quantitySold) {
    res.status(400).json({ error: `Insufficient stock. Available: ${product.stock}, requested: ${parsed.data.quantitySold}` });
    return;
  }

  const unitPrice = parseFloat(product.price);
  const totalAmount = unitPrice * parsed.data.quantitySold;

  const [sale] = await db.insert(salesTable).values({
    productId: parsed.data.productId,
    quantitySold: parsed.data.quantitySold,
    unitPrice: String(unitPrice),
    totalAmount: String(totalAmount),
    saleDate: parsed.data.saleDate ? new Date(parsed.data.saleDate) : new Date(),
    note: parsed.data.note ?? null,
  }).returning();

  await db
    .update(productsTable)
    .set({ stock: product.stock - parsed.data.quantitySold })
    .where(eq(productsTable.id, product.id));

  res.status(201).json({
    id: sale.id,
    productId: sale.productId,
    productName: product.name,
    quantitySold: sale.quantitySold,
    unitPrice: parseFloat(sale.unitPrice),
    totalAmount: parseFloat(sale.totalAmount),
    saleDate: sale.saleDate,
    note: sale.note,
  });
});

export default router;
