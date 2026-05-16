import { useGetRiskAlerts, useGetRecommendations, useRestockProduct } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { AlertCircle, AlertTriangle, Lightbulb, PackageCheck, PackagePlus, TrendingDown, PartyPopper } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";

export default function Alerts() {
  const { data: alerts, isLoading: isLoadingAlerts } = useGetRiskAlerts();
  const { data: recommendations, isLoading: isLoadingRecs } = useGetRecommendations();
  
  const [restockItem, setRestockItem] = useState<{id: number, name: string, recQty?: number} | null>(null);

  const queryClient = useQueryClient();
  const { toast } = useToast();

  const restockProduct = useRestockProduct({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: ["/api/products"] });
        queryClient.invalidateQueries({ queryKey: ["/api/alerts"] });
        queryClient.invalidateQueries({ queryKey: ["/api/recommendations"] });
        setRestockItem(null);
        toast({ title: "Stock level updated successfully" });
      }
    }
  });

  const restockForm = useForm({
    defaultValues: { quantity: 0, note: "Restock from alert recommendation" }
  });

  const onRestockSubmit = (data: { quantity: number, note: string }) => {
    if (restockItem) {
      restockProduct.mutate({ 
        id: restockItem.id, 
        data: { quantity: Number(data.quantity), note: data.note || null } 
      });
    }
  };

  // Open dialog with prefilled quantity
  const handleRestockAction = (id: number, name: string, recQty?: number | null) => {
    setRestockItem({ id, name, recQty: recQty || 0 });
    restockForm.setValue('quantity', recQty || 10);
  };

  const getRiskColor = (level: string) => {
    switch(level) {
      case 'critical': return 'text-destructive bg-destructive/10 border-destructive/20';
      case 'high': return 'text-warning-foreground bg-warning/20 border-warning/30';
      case 'medium': return 'text-blue-700 bg-blue-100 border-blue-200 dark:text-blue-400 dark:bg-blue-900/30';
      default: return 'text-muted-foreground bg-muted border-border';
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">Active Risks & Recommendations</h2>
        <p className="text-muted-foreground">Actionable intelligence to prevent stockouts and reduce waste.</p>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <div className="space-y-6">
          <h3 className="text-lg font-semibold flex items-center gap-2">
            <AlertCircle className="h-5 w-5 text-destructive" /> 
            System Alerts
          </h3>
          
          {isLoadingAlerts ? (
            <div className="space-y-4">
              <Skeleton className="h-24 w-full" />
              <Skeleton className="h-24 w-full" />
            </div>
          ) : alerts?.length === 0 ? (
            <Card className="border-dashed bg-muted/30 shadow-none">
              <CardContent className="flex flex-col items-center justify-center p-8 text-center space-y-3">
                <PackageCheck className="h-8 w-8 text-success-foreground opacity-50" />
                <p className="text-sm text-muted-foreground font-medium">No active alerts. Your inventory is perfectly balanced.</p>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-4">
              {alerts?.map(alert => (
                <Card key={alert.id} className={
                  alert.severity === 'critical' ? 'border-destructive/40 shadow-sm' : 
                  alert.severity === 'warning' ? 'border-warning/40 shadow-sm' : ''
                }>
                  <CardHeader className="pb-2 pt-4 px-4">
                    <div className="flex items-start justify-between">
                      <div className="flex items-center gap-2">
                        {alert.severity === 'critical' ? (
                          <AlertTriangle className="h-4 w-4 text-destructive" />
                        ) : (
                          <AlertCircle className="h-4 w-4 text-warning" />
                        )}
                        <CardTitle className="text-base">{alert.productName}</CardTitle>
                      </div>
                      <Badge variant={alert.severity === 'critical' ? 'destructive' : alert.severity === 'warning' ? 'default' : 'secondary'} 
                             className={alert.severity === 'warning' ? 'bg-warning text-warning-foreground' : ''}>
                        {alert.alertType.replace('_', ' ')}
                      </Badge>
                    </div>
                  </CardHeader>
                  <CardContent className="pb-4 px-4">
                    <p className="text-sm">{alert.message}</p>
                    <div className="mt-3 flex items-center gap-4 text-xs font-mono text-muted-foreground bg-muted/50 p-2 rounded">
                      <div>Current: <span className={alert.currentStock <= alert.threshold ? 'text-destructive font-bold' : ''}>{alert.currentStock}</span></div>
                      <div>Threshold: {alert.threshold}</div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>

        <div className="space-y-6">
          <h3 className="text-lg font-semibold flex items-center gap-2">
            <Lightbulb className="h-5 w-5 text-amber-500" /> 
            AI Recommendations
          </h3>
          
          {isLoadingRecs ? (
            <div className="space-y-4">
              <Skeleton className="h-32 w-full" />
              <Skeleton className="h-32 w-full" />
            </div>
          ) : recommendations?.length === 0 ? (
            <Card className="border-dashed bg-muted/30 shadow-none">
              <CardContent className="flex flex-col items-center justify-center p-8 text-center space-y-3">
                <Lightbulb className="h-8 w-8 text-muted-foreground opacity-30" />
                <p className="text-sm text-muted-foreground font-medium">Not enough data to generate recommendations yet.</p>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-4">
              {recommendations?.filter(r => r.riskType !== 'normal').map(rec => (
                <Card key={rec.productId} className={`border-l-4 ${
                  rec.riskLevel === 'critical' ? 'border-l-destructive' : 
                  rec.riskLevel === 'high' ? 'border-l-warning' : 'border-l-blue-500'
                }`}>
                  <CardHeader className="pb-2 pt-4 px-4">
                    <div className="flex items-start justify-between">
                      <CardTitle className="text-base">{rec.productName}</CardTitle>
                      <div className="flex items-center gap-2 flex-wrap justify-end">
                        {/* Revenue Loss Badge */}
                        {rec.revenueLossPerDay != null && rec.revenueLossPerDay > 0 && (
                          <Badge variant="destructive" className="flex items-center gap-1 text-xs">
                            <TrendingDown className="h-3 w-3" />
                            ₹{rec.revenueLossPerDay.toFixed(0)}/day lost
                          </Badge>
                        )}
                        <Badge variant="outline" className={`capitalize ${getRiskColor(rec.riskLevel)} border`}>
                          {rec.riskLevel} Risk
                        </Badge>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent className="pb-2 px-4 space-y-2">
                    <p className="text-sm text-muted-foreground">{rec.message}</p>
                    <div className="bg-card border rounded-md p-3 text-sm">
                      <span className="font-semibold block mb-1">Suggested Action:</span>
                      {rec.suggestedAction}
                      {rec.suggestedQuantity != null && rec.suggestedQuantity > 0 && (
                        <span className="font-mono bg-muted px-1 py-0.5 rounded ml-2">Qty: {rec.suggestedQuantity}</span>
                      )}
                    </div>

                    {/* Festival Demand Warning */}
                    {rec.festivalDemand && (
                      <div className="flex items-start gap-2 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-700 rounded-md p-3">
                        <PartyPopper className="h-4 w-4 text-amber-600 dark:text-amber-400 mt-0.5 shrink-0" />
                        <div className="text-sm">
                          <span className="font-semibold text-amber-700 dark:text-amber-400">
                            🎉 {rec.festivalDemand.festivalName} in {rec.festivalDemand.daysAway} days!
                          </span>
                          <p className="text-amber-600 dark:text-amber-500 text-xs mt-0.5">
                            Expected demand is <strong>{rec.festivalDemand.demandMultiplier}×</strong> normal.
                            Consider stocking <strong>{rec.festivalDemand.boostedQuantity} extra units</strong> to meet festival demand.
                          </p>
                        </div>
                      </div>
                    )}
                  </CardContent>
                  <CardFooter className="px-4 pb-4 pt-2">
                    {rec.riskType === 'low_stock' && (
                      <Button 
                        size="sm" 
                        variant="secondary" 
                        className="w-full gap-2"
                        onClick={() => handleRestockAction(rec.productId, rec.productName, rec.suggestedQuantity)}
                      >
                        <PackagePlus className="h-4 w-4" /> Execute Restock
                      </Button>
                    )}
                  </CardFooter>
                </Card>
              ))}
            </div>
          )}
        </div>
      </div>

      <Dialog open={!!restockItem} onOpenChange={(open) => !open && setRestockItem(null)}>
        <DialogContent className="sm:max-w-[400px]">
          <DialogHeader>
            <DialogTitle>Quick Restock: {restockItem?.name}</DialogTitle>
          </DialogHeader>
          <form onSubmit={restockForm.handleSubmit(onRestockSubmit)} className="space-y-4">
            <div className="space-y-2">
              <Label>Quantity to Add</Label>
              <div className="flex gap-2">
                <Input type="number" {...restockForm.register("quantity")} />
                {restockItem?.recQty && (
                  <Button type="button" variant="outline" onClick={() => restockForm.setValue('quantity', restockItem.recQty!)}>
                    AI Rec: {restockItem.recQty}
                  </Button>
                )}
              </div>
            </div>
            <div className="space-y-2">
              <Label>Note</Label>
              <Input {...restockForm.register("note")} />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setRestockItem(null)}>Cancel</Button>
              <Button type="submit" disabled={restockProduct.isPending}>
                {restockProduct.isPending ? "Executing..." : "Execute Restock"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
