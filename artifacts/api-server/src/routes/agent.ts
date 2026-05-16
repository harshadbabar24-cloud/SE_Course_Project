import { Router, type IRouter } from "express";
import { eq, desc, gte, sql } from "drizzle-orm";
import { db, salesTable, productsTable } from "@workspace/db";
import {
  GetRecommendationsResponse,
  GetDemandForecastResponse,
  GetRiskAlertsResponse,
} from "@workspace/api-zod";

const router: IRouter = Router();

type RiskLevel = "low" | "medium" | "high" | "critical";
type RiskType = "low_stock" | "overstock" | "expiry_risk" | "slow_moving" | "normal";
type Trend = "increasing" | "decreasing" | "stable" | "insufficient_data";
type AlertType = "low_stock" | "overstock" | "stockout_imminent" | "slow_moving" | "demand_spike";
type AlertSeverity = "info" | "warning" | "critical";

function linearRegression(y: number[]): { slope: number; intercept: number } {
  const n = y.length;
  if (n < 2) return { slope: 0, intercept: y[0] ?? 0 };
  const x = Array.from({ length: n }, (_, i) => i);
  const sumX = x.reduce((a, b) => a + b, 0);
  const sumY = y.reduce((a, b) => a + b, 0);
  const sumXY = x.reduce((acc, xi, i) => acc + xi * y[i], 0);
  const sumX2 = x.reduce((acc, xi) => acc + xi * xi, 0);
  const slope = (n * sumXY - sumX * sumY) / (n * sumX2 - sumX * sumX);
  const intercept = (sumY - slope * sumX) / n;
  return { slope, intercept };
}

async function getProductSalesHistory(productId: number, days = 30): Promise<{ date: string; qty: number }[]> {
  const startDate = new Date();
  startDate.setDate(startDate.getDate() - days);

  const history = await db
    .select({
      date: sql<string>`date(${salesTable.saleDate})::text`,
      qty: sql<number>`sum(${salesTable.quantitySold})::int`,
    })
    .from(salesTable)
    .where(sql`${salesTable.productId} = ${productId} and ${salesTable.saleDate} >= ${startDate}`)
    .groupBy(sql`date(${salesTable.saleDate})`)
    .orderBy(sql`date(${salesTable.saleDate})`);

  return history;
}

router.get("/agent/demand-forecast", async (req, res): Promise<void> => {
  const products = await db.select().from(productsTable);
  const forecasts = [];

  for (const product of products) {
    const history = await getProductSalesHistory(product.id, 30);
    const quantities = history.map(h => h.qty);

    const avgDaily = quantities.length > 0
      ? quantities.reduce((a, b) => a + b, 0) / quantities.length
      : 0;

    let predictedDemandNextDay = avgDaily;
    let predictedDemandNextWeek = avgDaily * 7;
    let trend: Trend = "insufficient_data";
    let confidenceScore = 0;

    if (quantities.length >= 3) {
      // Full Linear Regression — most accurate
      const { slope, intercept } = linearRegression(quantities);
      predictedDemandNextDay = Math.max(0, intercept + slope * quantities.length);
      predictedDemandNextWeek = Math.max(0, predictedDemandNextDay * 7);
      confidenceScore = Math.min(1, quantities.length / 14);

      if (slope > 0.5) trend = "increasing";
      else if (slope < -0.5) trend = "decreasing";
      else trend = "stable";

    } else if (quantities.length === 2) {
      // Simple comparison between 2 data points
      predictedDemandNextDay = avgDaily;
      predictedDemandNextWeek = avgDaily * 7;
      confidenceScore = 0.15;
      const diff = quantities[1] - quantities[0];
      if (diff > 0) trend = "increasing";
      else if (diff < 0) trend = "decreasing";
      else trend = "stable";

    } else if (quantities.length === 1) {
      // Only 1 day of data — assume stable
      predictedDemandNextDay = avgDaily;
      predictedDemandNextWeek = avgDaily * 7;
      confidenceScore = 0.07;
      trend = "stable";
    }
    // quantities.length === 0 → stays as "insufficient_data"

    const daysUntilStockout = predictedDemandNextDay > 0
      ? product.stock / predictedDemandNextDay
      : null;

    forecasts.push({
      productId: product.id,
      productName: product.name,
      currentStock: product.stock,
      predictedDemandNextDay: Math.round(predictedDemandNextDay * 10) / 10,
      predictedDemandNextWeek: Math.round(predictedDemandNextWeek * 10) / 10,
      daysUntilStockout: daysUntilStockout !== null ? Math.round(daysUntilStockout * 10) / 10 : null,
      trend,
      confidenceScore: Math.round(confidenceScore * 100) / 100,
      historicalAvgDaily: Math.round(avgDaily * 10) / 10,
    });
  }

  res.json(GetDemandForecastResponse.parse(forecasts));
});

// ─── Indian Festival Calendar ─────────────────────────────────────────────────
interface Festival {
  name: string;
  date: Date; // approximate date for current year
  categoryMultipliers: Record<string, number>;
}

function getUpcomingFestivals(): Festival[] {
  const year = new Date().getFullYear();
  return [
    {
      // ⚠️ TEST FESTIVAL — Remove after testing
      name: "Test Mela (Demo)",
      date: new Date(year, 4, 10), // May 10 — 6 days away for testing
      categoryMultipliers: { Grocery: 2.5, Dairy: 2.0, Stationery: 1.8, Sports: 1.5 },
    },
    {
      name: "Diwali",
      date: new Date(year, 9, 20), // ~Oct 20
      categoryMultipliers: { Grocery: 2.5, Dairy: 2.0, Stationery: 1.5, Sports: 1.2 },
    },
    {
      name: "Holi",
      date: new Date(year, 2, 14), // ~Mar 14
      categoryMultipliers: { Grocery: 2.0, Dairy: 1.8, Sports: 2.5, Stationery: 1.2 },
    },
    {
      name: "Navratri",
      date: new Date(year, 9, 3), // ~Oct 3
      categoryMultipliers: { Grocery: 2.0, Dairy: 2.2, Stationery: 1.3, Sports: 1.0 },
    },
    {
      name: "Eid",
      date: new Date(year, 2, 30), // ~Mar 30
      categoryMultipliers: { Grocery: 2.5, Dairy: 2.0, Stationery: 1.2, Sports: 1.0 },
    },
    {
      name: "Christmas",
      date: new Date(year, 11, 25), // Dec 25
      categoryMultipliers: { Grocery: 1.8, Dairy: 1.5, Stationery: 2.0, Sports: 2.5 },
    },
  ];
}

function getNearestFestival(category: string): { festival: Festival; daysAway: number } | null {
  const now = new Date();
  const festivals = getUpcomingFestivals();
  let nearest: { festival: Festival; daysAway: number } | null = null;

  for (const fest of festivals) {
    const daysAway = Math.ceil((fest.date.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
    // Only consider festivals within 30 days, and that have a multiplier for this category
    if (daysAway > 0 && daysAway <= 30 && (fest.categoryMultipliers[category] ?? 1) > 1) {
      if (!nearest || daysAway < nearest.daysAway) {
        nearest = { festival: fest, daysAway };
      }
    }
  }
  return nearest;
}

router.get("/agent/recommendations", async (req, res): Promise<void> => {
  const products = await db.select().from(productsTable);
  const recommendations = [];

  for (const product of products) {
    const history = await getProductSalesHistory(product.id, 14);
    const totalQty = history.reduce((a, h) => a + h.qty, 0);
    const avgDaily = history.length > 0 ? totalQty / history.length : 0;

    let riskLevel: RiskLevel = "low";
    let riskType: RiskType = "normal";
    let message = `${product.name} is well-stocked.`;
    let suggestedAction = "No action required.";
    let suggestedQuantity: number | null = null;
    let revenueLossPerDay: number | null = null;

    const stockDays = avgDaily > 0 ? product.stock / avgDaily : Infinity;

    // ── Revenue Loss Calculation ──────────────────────────────────────────────
    // If stock is critically low or 0, compute how much money is lost per day
    if (product.stock <= product.minThreshold && avgDaily > 0) {
      revenueLossPerDay = Math.round(avgDaily * Number(product.price) * 100) / 100;
    }

    if (product.stock <= 0) {
      riskLevel = "critical";
      riskType = "low_stock";
      message = `${product.name} is completely out of stock!`;
      suggestedAction = "Order stock immediately to avoid lost sales.";
      suggestedQuantity = Math.max(0, Math.min(product.maxThreshold, Math.ceil(avgDaily * 14 || product.minThreshold * 2)) - product.stock);
      revenueLossPerDay = Math.round(avgDaily * Number(product.price) * 100) / 100;
    } else if (product.stock <= product.minThreshold) {
      riskLevel = stockDays < 3 ? "critical" : "high";
      riskType = "low_stock";
      message = `${product.name} stock (${product.stock} ${product.unit}) is below minimum threshold (${product.minThreshold}).`;
      suggestedAction = `Reorder soon. Estimated ${Math.floor(stockDays)} days of stock remaining.`;
      suggestedQuantity = Math.max(0, Math.min(product.maxThreshold, Math.ceil(avgDaily * 14 || product.minThreshold * 2)) - product.stock);
    } else if (product.stock > product.maxThreshold) {
      riskLevel = "medium";
      riskType = "overstock";
      message = `${product.name} is overstocked (${product.stock} ${product.unit}, max: ${product.maxThreshold}).`;
      suggestedAction = "Reduce next purchase quantity to avoid excess inventory costs.";
    } else if (totalQty === 0 && history.length >= 7) {
      riskLevel = "medium";
      riskType = "slow_moving";
      message = `${product.name} has had no sales in the past 14 days.`;
      suggestedAction = "Consider promotion or review pricing.";
    } else {
      riskLevel = "low";
      riskType = "normal";
      message = `${product.name} is well-managed with ${product.stock} ${product.unit} in stock.`;
      suggestedAction = "Continue normal purchasing pattern.";
    }

    // ── Festival Demand Boost ─────────────────────────────────────────────────
    let festivalDemand: {
      festivalName: string;
      daysAway: number;
      demandMultiplier: number;
      boostedQuantity: number;
    } | null = null;

    const nearestFestival = getNearestFestival(product.category);
    if (nearestFestival) {
      const multiplier = nearestFestival.festival.categoryMultipliers[product.category] ?? 1;
      const boostedDemand = Math.ceil(avgDaily * multiplier * nearestFestival.daysAway);
      const boostedQty = Math.max(0, Math.min(product.maxThreshold * 2, boostedDemand) - product.stock);
      festivalDemand = {
        festivalName: nearestFestival.festival.name,
        daysAway: nearestFestival.daysAway,
        demandMultiplier: multiplier,
        boostedQuantity: boostedQty,
      };
      // Elevate risk level for low-stock items near a festival
      if (riskType === "low_stock" && riskLevel !== "critical") {
        riskLevel = "critical";
        suggestedAction += ` ⚠️ ${nearestFestival.festival.name} is in ${nearestFestival.daysAway} days — demand will be ${multiplier}× normal!`;
      }
    }

    recommendations.push({
      productId: product.id,
      productName: product.name,
      currentStock: product.stock,
      riskLevel,
      riskType,
      message,
      suggestedAction,
      suggestedQuantity,
      revenueLossPerDay,
      festivalDemand,
    });
  }

  recommendations.sort((a, b) => {
    const order: Record<RiskLevel, number> = { critical: 0, high: 1, medium: 2, low: 3 };
    return order[a.riskLevel] - order[b.riskLevel];
  });

  res.json(GetRecommendationsResponse.parse(recommendations));
});

router.get("/agent/risk-alerts", async (req, res): Promise<void> => {
  const products = await db.select().from(productsTable);
  const alerts = [];
  let alertId = 1;

  for (const product of products) {
    const history = await getProductSalesHistory(product.id, 7);
    const totalQty = history.reduce((a, h) => a + h.qty, 0);
    const avgDaily = history.length > 0 ? totalQty / history.length : 0;

    if (product.stock <= 0) {
      alerts.push({
        id: alertId++,
        productId: product.id,
        productName: product.name,
        alertType: "low_stock" as AlertType,
        severity: "critical" as AlertSeverity,
        message: `${product.name} is completely out of stock!`,
        currentStock: product.stock,
        threshold: product.minThreshold,
        createdAt: new Date(),
      });
    } else if (product.stock <= product.minThreshold) {
      const stockDays = avgDaily > 0 ? product.stock / avgDaily : Infinity;
      alerts.push({
        id: alertId++,
        productId: product.id,
        productName: product.name,
        alertType: stockDays < 2 ? "stockout_imminent" as AlertType : "low_stock" as AlertType,
        severity: stockDays < 2 ? "critical" as AlertSeverity : "warning" as AlertSeverity,
        message: stockDays < 2
          ? `${product.name} will run out within ${Math.ceil(stockDays)} day(s) at current sales rate.`
          : `${product.name} stock is low: ${product.stock} ${product.unit} (min: ${product.minThreshold}).`,
        currentStock: product.stock,
        threshold: product.minThreshold,
        createdAt: new Date(),
      });
    }

    if (product.stock > product.maxThreshold) {
      alerts.push({
        id: alertId++,
        productId: product.id,
        productName: product.name,
        alertType: "overstock" as AlertType,
        severity: "warning" as AlertSeverity,
        message: `${product.name} is overstocked: ${product.stock} ${product.unit} (max: ${product.maxThreshold}).`,
        currentStock: product.stock,
        threshold: product.maxThreshold,
        createdAt: new Date(),
      });
    }

    if (totalQty === 0 && history.length >= 7 && product.stock > 0) {
      alerts.push({
        id: alertId++,
        productId: product.id,
        productName: product.name,
        alertType: "slow_moving" as AlertType,
        severity: "info" as AlertSeverity,
        message: `${product.name} has had no sales in the past 7 days.`,
        currentStock: product.stock,
        threshold: product.minThreshold,
        createdAt: new Date(),
      });
    }
  }

  alerts.sort((a, b) => {
    const order: Record<AlertSeverity, number> = { critical: 0, warning: 1, info: 2 };
    return order[a.severity] - order[b.severity];
  });

  res.json(GetRiskAlertsResponse.parse(alerts));
});

// ─── Groq AI Chat ───────────────────────────────────────────────────────────
import Groq from "groq-sdk";

router.post("/agent/chat", async (req, res): Promise<void> => {
  const { message, history = [] } = req.body as {
    message: string;
    history: { role: "user" | "model"; parts: { text: string }[] }[];
  };

  if (!message) {
    res.status(400).json({ error: "message is required" });
    return;
  }

  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) {
    res.status(500).json({ error: "GROQ_API_KEY is not configured" });
    return;
  }

  // Fetch live inventory context
  const products = await db.select().from(productsTable);
  const recentSales = await db
    .select()
    .from(salesTable)
    .orderBy(desc(salesTable.saleDate))
    .limit(20);

  const lowStockProducts = products.filter(p => p.stock <= p.minThreshold);
  const overstockProducts = products.filter(p => p.stock >= p.maxThreshold);
  const totalStockValue = products.reduce((sum, p) => sum + p.stock * Number(p.price), 0);

  const systemInstruction = `You are StockBot, an intelligent AI assistant for a small retail inventory management system called StockGuard.
You help shopkeepers manage their inventory, understand risks, and make smart purchasing decisions.
Always respond in a helpful, concise and friendly manner. Use Indian Rupees (₹) for all monetary values.

CURRENT INVENTORY SNAPSHOT (as of ${new Date().toLocaleString('en-IN')}):
- Total Products: ${products.length}
- Total Stock Value: ₹${totalStockValue.toFixed(2)}
- Low Stock Items (${lowStockProducts.length}): ${lowStockProducts.map(p => `${p.name} (${p.stock} ${p.unit})`).join(', ') || 'None'}
- Overstocked Items (${overstockProducts.length}): ${overstockProducts.map(p => `${p.name} (${p.stock} ${p.unit})`).join(', ') || 'None'}

PRODUCT DETAILS:
${products.map(p => `- ${p.name}: Stock=${p.stock} ${p.unit}, Price=₹${p.price}, Min=${p.minThreshold}, Max=${p.maxThreshold}`).join('\n')}

RECENT SALES (last 20 transactions):
${recentSales.length > 0 ? recentSales.map(s => `- Product ID ${s.productId}: qty=${s.quantitySold} on ${new Date(s.saleDate).toLocaleDateString('en-IN')}`).join('\n') : 'No recent sales recorded.'}

Answer the shopkeeper's question based on this real data. Be specific and actionable.`;

  const groq = new Groq({ apiKey });

  const messages: any[] = [
    { role: "system", content: systemInstruction },
    ...history.map((h) => ({
      role: h.role === "model" ? "assistant" : "user",
      content: h.parts.map(p => p.text).join("\n"),
    })),
    { role: "user", content: message },
  ];

  const chatCompletion = await groq.chat.completions.create({
    messages,
    model: "llama-3.1-8b-instant",
  });

  const response = chatCompletion.choices[0]?.message?.content || "";
  res.json({ response, role: "model" });
});

export default router;
