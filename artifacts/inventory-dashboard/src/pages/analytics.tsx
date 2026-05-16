import { 
  useGetSalesTrend, 
  useGetTopProducts, 
  useGetCategoryBreakdown,
  useGetDemandForecast
} from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { formatCurrency, formatNumber } from "@/lib/format";
import { 
  LineChart, Line, BarChart, Bar, PieChart, Pie, Cell, 
  XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, ResponsiveContainer, Legend
} from "recharts";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { TrendingUp, TrendingDown, Minus } from "lucide-react";

const COLORS = ['#1e40af', '#3b82f6', '#93c5fd', '#bfdbfe', '#60a5fa', '#2563eb'];

export default function Analytics() {
  const { data: trends, isLoading: isLoadingTrends } = useGetSalesTrend({ days: 30 });
  const { data: topProducts, isLoading: isLoadingTop } = useGetTopProducts({ limit: 5 });
  const { data: categories, isLoading: isLoadingCats } = useGetCategoryBreakdown();
  const { data: forecasts, isLoading: isLoadingForecasts } = useGetDemandForecast();

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">Analytics & Forecasting</h2>
        <p className="text-muted-foreground">Data-driven insights to optimize your inventory</p>
      </div>

      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-7">
        <Card className="col-span-4">
          <CardHeader>
            <CardTitle>Sales Revenue Trend (30 Days)</CardTitle>
            <CardDescription>Daily revenue performance</CardDescription>
          </CardHeader>
          <CardContent>
            {isLoadingTrends ? (
              <Skeleton className="h-[300px] w-full" />
            ) : trends && trends.length > 0 ? (
              <div className="h-[300px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={trends} margin={{ top: 5, right: 10, left: 10, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                    <XAxis 
                      dataKey="date" 
                      tickFormatter={(val) => new Date(val).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
                      tick={{fontSize: 12, fill: '#64748b'}}
                      tickLine={false}
                      axisLine={false}
                    />
                    <YAxis 
                      tickFormatter={(val) => `₹${val}`}
                      tick={{fontSize: 12, fill: '#64748b'}}
                      tickLine={false}
                      axisLine={false}
                    />
                    <RechartsTooltip 
                      formatter={(value: number) => [formatCurrency(value), "Revenue"]}
                      labelFormatter={(label) => new Date(label).toLocaleDateString()}
                    />
                    <Line 
                      type="monotone" 
                      dataKey="totalRevenue" 
                      stroke="#1e40af" 
                      strokeWidth={3}
                      dot={false}
                      activeDot={{ r: 6, fill: "#1e40af" }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="flex h-[300px] items-center justify-center text-muted-foreground">No trend data available</div>
            )}
          </CardContent>
        </Card>

        <Card className="col-span-3">
          <CardHeader>
            <CardTitle>Category Distribution</CardTitle>
            <CardDescription>Stock value by product category</CardDescription>
          </CardHeader>
          <CardContent>
            {isLoadingCats ? (
              <Skeleton className="h-[300px] w-full" />
            ) : categories && categories.length > 0 ? (
              <div className="h-[300px] w-full flex items-center justify-center">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={categories}
                      cx="50%"
                      cy="50%"
                      innerRadius={60}
                      outerRadius={90}
                      paddingAngle={2}
                      dataKey="totalValue"
                      nameKey="category"
                    >
                      {categories.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                      ))}
                    </Pie>
                    <RechartsTooltip 
                      formatter={(value: number) => formatCurrency(value)}
                    />
                    <Legend verticalAlign="bottom" height={36} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="flex h-[300px] items-center justify-center text-muted-foreground">No category data</div>
            )}
          </CardContent>
        </Card>

        <Card className="col-span-3">
          <CardHeader>
            <CardTitle>Top Moving Products</CardTitle>
            <CardDescription>Highest revenue generators</CardDescription>
          </CardHeader>
          <CardContent>
            {isLoadingTop ? (
              <Skeleton className="h-[300px] w-full" />
            ) : topProducts && topProducts.length > 0 ? (
              <div className="h-[300px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={topProducts} layout="vertical" margin={{ top: 5, right: 30, left: 20, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" horizontal={true} vertical={false} stroke="#e2e8f0" />
                    <XAxis type="number" tickFormatter={(val) => `₹${val}`} tick={{fontSize: 12}} />
                    <YAxis dataKey="productName" type="category" width={100} tick={{fontSize: 12}} />
                    <RechartsTooltip formatter={(value: number) => formatCurrency(value)} />
                    <Bar dataKey="totalRevenue" fill="#1e40af" radius={[0, 4, 4, 0]} barSize={20} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="flex h-[300px] items-center justify-center text-muted-foreground">No top product data</div>
            )}
          </CardContent>
        </Card>

        <Card className="col-span-4">
          <CardHeader>
            <CardTitle>AI Demand Forecast</CardTitle>
            <CardDescription>Predicted demand for the next 7 days based on recent sales velocity</CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Product</TableHead>
                  <TableHead>Current</TableHead>
                  <TableHead>Trend</TableHead>
                  <TableHead className="text-right">7-Day Forecast</TableHead>
                  <TableHead>Stockout Risk</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoadingForecasts ? (
                  <TableRow><TableCell colSpan={5} className="text-center py-8">Loading forecast data...</TableCell></TableRow>
                ) : forecasts?.length === 0 ? (
                  <TableRow><TableCell colSpan={5} className="text-center py-8 text-muted-foreground">Insufficient data for forecasting.</TableCell></TableRow>
                ) : (
                  forecasts?.slice(0, 6).map((item) => (
                    <TableRow key={item.productId}>
                      <TableCell className="font-medium">{item.productName}</TableCell>
                      <TableCell>{item.currentStock}</TableCell>
                      <TableCell>
                        {item.trend === 'increasing' ? (
                          <div className="flex items-center text-emerald-600 dark:text-emerald-400"><TrendingUp className="mr-1 h-3 w-3" /> Up</div>
                        ) : item.trend === 'decreasing' ? (
                          <div className="flex items-center text-warning"><TrendingDown className="mr-1 h-3 w-3" /> Down</div>
                        ) : item.trend === 'stable' ? (
                          <div className="flex items-center text-muted-foreground"><Minus className="mr-1 h-3 w-3" /> Stable</div>
                        ) : (
                          <span className="text-muted-foreground text-xs">Need data</span>
                        )}
                      </TableCell>
                      <TableCell className="text-right font-medium">{Math.ceil(item.predictedDemandNextWeek)}</TableCell>
                      <TableCell>
                        {typeof item.daysUntilStockout === 'number' && item.daysUntilStockout <= 7 ? (
                          <Badge variant="destructive">in {item.daysUntilStockout} days</Badge>
                        ) : typeof item.daysUntilStockout === 'number' && item.daysUntilStockout <= 14 ? (
                          <Badge className="bg-warning text-warning-foreground hover:bg-warning/80">in {item.daysUntilStockout} days</Badge>
                        ) : (
                          <Badge variant="outline" className="text-emerald-600 dark:text-emerald-400 border-emerald-600/30 dark:border-emerald-400/30">Safe</Badge>
                        )}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
