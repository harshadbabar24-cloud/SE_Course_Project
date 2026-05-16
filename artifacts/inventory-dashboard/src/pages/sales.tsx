import { useState } from "react";
import { useGetSales, useGetProducts, useRecordSale } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatCurrency, formatNumber, formatDateTime } from "@/lib/format";
import { Plus, Receipt, ShoppingCart } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { z } from "zod";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { useQueryClient } from "@tanstack/react-query";

const saleSchema = z.object({
  productId: z.string().min(1, "Please select a product"),
  quantitySold: z.coerce.number().int().positive("Quantity must be positive"),
  note: z.string().optional(),
});

type SaleFormValues = z.infer<typeof saleSchema>;

export default function Sales() {
  const { data: sales, isLoading: isLoadingSales } = useGetSales();
  const { data: products } = useGetProducts();
  const [isAddOpen, setIsAddOpen] = useState(false);

  const queryClient = useQueryClient();
  const { toast } = useToast();

  const recordSale = useRecordSale({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: ["/api/sales"] });
        queryClient.invalidateQueries({ queryKey: ["/api/products"] });
        queryClient.invalidateQueries({ queryKey: ["/api/dashboard/summary"] });
        setIsAddOpen(false);
        form.reset();
        toast({ title: "Sale recorded successfully" });
      },
      onError: (err: any) => {
        toast({ title: "Failed to record sale", description: err?.response?.data?.error || err.error || "Stock might be insufficient", variant: "destructive" });
      }
    }
  });

  const form = useForm<SaleFormValues>({
    resolver: zodResolver(saleSchema),
    defaultValues: {
      productId: "",
      quantitySold: 1,
      note: ""
    }
  });

  const onSubmit = (data: SaleFormValues) => {
    recordSale.mutate({ 
      data: {
        productId: Number(data.productId),
        quantitySold: data.quantitySold,
        note: data.note || null
      }
    });
  };

  const selectedProductId = form.watch("productId");
  const selectedProduct = products?.find(p => p.id === Number(selectedProductId));

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Sales Ledger</h2>
          <p className="text-muted-foreground">Track outgoing inventory and revenue</p>
        </div>
        
        <Dialog open={isAddOpen} onOpenChange={setIsAddOpen}>
          <DialogTrigger asChild>
            <Button className="gap-2"><Receipt className="h-4 w-4" /> Record New Sale</Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-[450px]">
            <DialogHeader>
              <DialogTitle>Record Transaction</DialogTitle>
            </DialogHeader>
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                <FormField control={form.control} name="productId" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Product</FormLabel>
                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Select product" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {products?.map(p => (
                          <SelectItem key={p.id} value={p.id.toString()}>
                            {p.name} — {formatCurrency(p.price)} (Stock: {p.stock})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )} />
                <div className="grid grid-cols-2 gap-4">
                  <FormField control={form.control} name="quantitySold" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Quantity</FormLabel>
                      <FormControl><Input type="number" min="1" {...field} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
                  <div className="space-y-2">
                    <Label>Estimated Total</Label>
                    <div className="h-10 px-3 py-2 bg-muted rounded-md text-sm font-medium flex items-center border">
                      {selectedProduct 
                        ? formatCurrency(selectedProduct.price * (Number(form.watch("quantitySold")) || 0))
                        : "$0.00"
                      }
                    </div>
                  </div>
                </div>
                <FormField control={form.control} name="note" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Note (Optional)</FormLabel>
                    <FormControl><Input placeholder="Customer info, etc." {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                <DialogFooter className="pt-2">
                  <Button type="button" variant="outline" onClick={() => setIsAddOpen(false)}>Cancel</Button>
                  <Button type="submit" disabled={recordSale.isPending}>
                    {recordSale.isPending ? "Processing..." : "Complete Sale"}
                  </Button>
                </DialogFooter>
              </form>
            </Form>
          </DialogContent>
        </Dialog>
      </div>

      <Card>
        <CardHeader className="p-0" />
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Date</TableHead>
                <TableHead>Product</TableHead>
                <TableHead className="text-right">Qty</TableHead>
                <TableHead className="text-right">Unit Price</TableHead>
                <TableHead className="text-right">Total</TableHead>
                <TableHead>Note</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoadingSales ? (
                <TableRow><TableCell colSpan={6} className="text-center py-8 text-muted-foreground">Loading sales history...</TableCell></TableRow>
              ) : sales?.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center py-12">
                    <div className="flex flex-col items-center justify-center">
                      <ShoppingCart className="h-8 w-8 text-muted-foreground mb-4 opacity-20" />
                      <p className="text-muted-foreground font-medium">No sales recorded yet.</p>
                      <p className="text-sm text-muted-foreground mb-4">Click 'Record New Sale' to add your first transaction.</p>
                    </div>
                  </TableCell>
                </TableRow>
              ) : (
                sales?.map((sale) => (
                  <TableRow key={sale.id}>
                    <TableCell className="text-muted-foreground text-sm">{formatDateTime(sale.saleDate)}</TableCell>
                    <TableCell className="font-medium">{sale.productName}</TableCell>
                    <TableCell className="text-right">{formatNumber(sale.quantitySold)}</TableCell>
                    <TableCell className="text-right text-muted-foreground">{formatCurrency(sale.unitPrice)}</TableCell>
                    <TableCell className="text-right font-medium">{formatCurrency(sale.totalAmount)}</TableCell>
                    <TableCell className="text-muted-foreground text-sm max-w-[200px] truncate">
                      {sale.note || "—"}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
