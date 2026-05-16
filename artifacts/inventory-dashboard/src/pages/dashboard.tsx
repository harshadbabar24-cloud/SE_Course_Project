import { 
  useGetDashboardSummary, 
  useGetRiskAlerts 
} from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { formatCurrency, formatNumber, formatDateTime } from "@/lib/format";
import { Package, TrendingUp, AlertTriangle, DollarSign, PackageMinus } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { Link } from "wouter";

export default function Dashboard() {
  const { data: summary, isLoading: isLoadingSummary } = useGetDashboardSummary();
  const { data: alerts, isLoading: isLoadingAlerts } = useGetRiskAlerts();

  if (isLoadingSummary) {
    return <DashboardSkeleton />;
  }

  if (!summary) return null;

  const criticalAlerts = alerts?.filter(a => a.severity === "critical") || [];
  const warningAlerts = alerts?.filter(a => a.severity === "warning") || [];

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">Overview</h2>
        <p className="text-muted-foreground">Here's what's happening with your stock today.</p>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Revenue (Today)</CardTitle>
            <DollarSign className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-emerald-600 dark:text-emerald-400">{formatCurrency(summary.totalSalesToday)}</div>
            <p className="text-xs text-muted-foreground">
              {formatCurrency(summary.totalSalesThisWeek)} this week
            </p>
          </CardContent>
        </Card>
        
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Stock Value</CardTitle>
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatCurrency(summary.totalStockValue)}</div>
            <p className="text-xs text-muted-foreground">
              Across {formatNumber(summary.totalProducts)} products
            </p>
          </CardContent>
        </Card>

        <Card className={summary.lowStockCount > 0 ? "border-warning/50 bg-warning/5" : ""}>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Low Stock Items</CardTitle>
            <PackageMinus className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{summary.lowStockCount}</div>
            <p className="text-xs text-muted-foreground">
              Items near or below minimum threshold
            </p>
          </CardContent>
        </Card>

        <Card className={summary.activeAlerts > 0 ? "border-destructive/50 bg-destructive/5" : ""}>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Active Alerts</CardTitle>
            <AlertTriangle className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-destructive">{summary.activeAlerts}</div>
            <p className="text-xs text-muted-foreground">
              {criticalAlerts.length} critical, {warningAlerts.length} warning
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-7">
        <Card className="col-span-4">
          <CardHeader>
            <CardTitle>Recent Sales</CardTitle>
            <CardDescription>
              Latest transactions recorded today
            </CardDescription>
          </CardHeader>
          <CardContent>
            {summary.recentSales.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                No sales recorded yet.
              </div>
            ) : (
              <div className="space-y-4">
                {summary.recentSales.map(sale => (
                  <div key={sale.id} className="flex items-center justify-between">
                    <div className="space-y-1">
                      <p className="text-sm font-medium leading-none">{sale.productName}</p>
                      <p className="text-sm text-muted-foreground">
                        {formatDateTime(sale.saleDate)}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-medium">+{formatCurrency(sale.totalAmount)}</p>
                      <p className="text-sm text-muted-foreground">
                        {sale.quantitySold} units
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
            <div className="mt-4 pt-4 border-t border-border">
              <Link href="/sales" className="text-sm text-primary hover:underline font-medium">
                View all sales →
              </Link>
            </div>
          </CardContent>
        </Card>

        <Card className="col-span-3">
          <CardHeader>
            <CardTitle>Risk Alerts</CardTitle>
            <CardDescription>
              Items needing attention
            </CardDescription>
          </CardHeader>
          <CardContent>
            {isLoadingAlerts ? (
              <div className="space-y-4">
                <Skeleton className="h-12 w-full" />
                <Skeleton className="h-12 w-full" />
                <Skeleton className="h-12 w-full" />
              </div>
            ) : alerts?.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                No active alerts. Inventory is healthy!
              </div>
            ) : (
              <div className="space-y-4">
                {alerts?.slice(0, 5).map(alert => (
                  <div key={alert.id} className="flex flex-col space-y-2 p-3 border rounded-md bg-card">
                    <div className="flex items-start justify-between">
                      <span className="text-sm font-semibold">{alert.productName}</span>
                      <Badge variant={alert.severity === 'critical' ? 'destructive' : alert.severity === 'warning' ? 'default' : 'secondary'} className={alert.severity === 'warning' ? 'bg-warning text-warning-foreground' : ''}>
                        {alert.severity}
                      </Badge>
                    </div>
                    <p className="text-xs text-muted-foreground">{alert.message}</p>
                    <div className="text-xs font-mono text-muted-foreground">
                      Stock: {alert.currentStock} / Threshold: {alert.threshold}
                    </div>
                  </div>
                ))}
              </div>
            )}
            <div className="mt-4 pt-4 border-t border-border">
              <Link href="/alerts" className="text-sm text-primary hover:underline font-medium">
                Review all alerts →
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-4 w-64" />
      </div>
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Card key={i}>
            <CardHeader className="pb-2">
              <Skeleton className="h-4 w-24" />
            </CardHeader>
            <CardContent className="space-y-2">
              <Skeleton className="h-8 w-32" />
              <Skeleton className="h-3 w-40" />
            </CardContent>
          </Card>
        ))}
      </div>
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-7">
        <Card className="col-span-4 h-96">
          <CardHeader><Skeleton className="h-6 w-32" /></CardHeader>
        </Card>
        <Card className="col-span-3 h-96">
          <CardHeader><Skeleton className="h-6 w-32" /></CardHeader>
        </Card>
      </div>
    </div>
  );
}
