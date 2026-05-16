import { useState } from "react";
import { useGetProducts, useCreateProduct, useDeleteProduct, useUpdateProduct, useRestockProduct } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { formatCurrency, formatNumber } from "@/lib/format";
import { Search, Plus, MoreHorizontal, AlertCircle, Trash2, Edit2, PackagePlus } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { z } from "zod";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { useQueryClient } from "@tanstack/react-query";

const productSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters"),
  category: z.string().min(2, "Category must be at least 2 characters"),
  price: z.coerce.number().positive("Price must be positive"),
  stock: z.coerce.number().int().min(0, "Stock cannot be negative"),
  minThreshold: z.coerce.number().int().min(0, "Min threshold cannot be negative"),
  maxThreshold: z.coerce.number().int().positive("Max threshold must be positive"),
  unit: z.string().min(1, "Unit is required"),
});

type ProductFormValues = z.infer<typeof productSchema>;

export default function Products() {
  const { data: products, isLoading } = useGetProducts();
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [isRestockOpen, setIsRestockOpen] = useState(false);
  const [selectedProductId, setSelectedProductId] = useState<number | null>(null);

  const queryClient = useQueryClient();
  const { toast } = useToast();

  const createProduct = useCreateProduct({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: ["/api/products"] });
        setIsAddOpen(false);
        toast({ title: "Product added successfully" });
      },
      onError: () => toast({ title: "Failed to add product", variant: "destructive" })
    }
  });

  const deleteProduct = useDeleteProduct({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: ["/api/products"] });
        toast({ title: "Product deleted" });
      }
    }
  });

  const restockProduct = useRestockProduct({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: ["/api/products"] });
        setIsRestockOpen(false);
        setSelectedProductId(null);
        toast({ title: "Stock updated successfully" });
      }
    }
  });

  const form = useForm<ProductFormValues>({
    resolver: zodResolver(productSchema),
    defaultValues: {
      name: "", category: "", price: 0, stock: 0, minThreshold: 10, maxThreshold: 100, unit: "pcs"
    }
  });

  const restockForm = useForm({
    defaultValues: { quantity: 10, note: "" }
  });

  const categories = products ? Array.from(new Set(products.map(p => p.category))) : [];

  const filteredProducts = products?.filter(p => {
    const matchesSearch = p.name.toLowerCase().includes(search.toLowerCase());
    const matchesCat = categoryFilter === "all" || p.category === categoryFilter;
    return matchesSearch && matchesCat;
  });

  const onSubmit = (data: ProductFormValues) => {
    createProduct.mutate({ data });
  };

  const onRestockSubmit = (data: { quantity: number, note: string }) => {
    if (selectedProductId) {
      restockProduct.mutate({ 
        id: selectedProductId, 
        data: { quantity: Number(data.quantity), note: data.note || null } 
      });
    }
  };

  const getStockStatus = (stock: number, min: number, max: number) => {
    if (stock <= 0) return { label: "Out of Stock", color: "text-destructive", progressClass: "bg-destructive", value: 0 };
    if (stock <= min) return { label: "Low Stock", color: "text-destructive", progressClass: "bg-destructive", value: (stock/max)*100 };
    if (stock > max) return { label: "Overstock", color: "text-warning", progressClass: "bg-warning", value: 100 };
    return { label: "Healthy", color: "text-emerald-600 dark:text-emerald-400", progressClass: "bg-success", value: (stock/max)*100 };
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Products</h2>
          <p className="text-muted-foreground">Manage your inventory catalog</p>
        </div>
        
        <Dialog open={isAddOpen} onOpenChange={setIsAddOpen}>
          <DialogTrigger asChild>
            <Button><Plus className="mr-2 h-4 w-4" /> Add Product</Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-[500px]">
            <DialogHeader>
              <DialogTitle>Add New Product</DialogTitle>
            </DialogHeader>
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <FormField control={form.control} name="name" render={({ field }) => (
                    <FormItem className="col-span-2"><FormLabel>Name</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage/></FormItem>
                  )} />
                  <FormField control={form.control} name="category" render={({ field }) => (
                    <FormItem><FormLabel>Category</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage/></FormItem>
                  )} />
                  <FormField control={form.control} name="unit" render={({ field }) => (
                    <FormItem><FormLabel>Unit</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage/></FormItem>
                  )} />
                  <FormField control={form.control} name="price" render={({ field }) => (
                    <FormItem><FormLabel>Price</FormLabel><FormControl><Input type="number" step="0.01" {...field} /></FormControl><FormMessage/></FormItem>
                  )} />
                  <FormField control={form.control} name="stock" render={({ field }) => (
                    <FormItem><FormLabel>Initial Stock</FormLabel><FormControl><Input type="number" {...field} /></FormControl><FormMessage/></FormItem>
                  )} />
                  <FormField control={form.control} name="minThreshold" render={({ field }) => (
                    <FormItem><FormLabel>Min Alert Level</FormLabel><FormControl><Input type="number" {...field} /></FormControl><FormMessage/></FormItem>
                  )} />
                  <FormField control={form.control} name="maxThreshold" render={({ field }) => (
                    <FormItem><FormLabel>Max Target Level</FormLabel><FormControl><Input type="number" {...field} /></FormControl><FormMessage/></FormItem>
                  )} />
                </div>
                <DialogFooter>
                  <Button type="submit" disabled={createProduct.isPending}>
                    {createProduct.isPending ? "Saving..." : "Save Product"}
                  </Button>
                </DialogFooter>
              </form>
            </Form>
          </DialogContent>
        </Dialog>
      </div>

      <Card>
        <CardHeader className="p-4 border-b">
          <div className="flex flex-col sm:flex-row gap-4 items-center">
            <div className="relative flex-1 w-full">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search products..."
                className="pl-8"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <Select value={categoryFilter} onValueChange={setCategoryFilter}>
              <SelectTrigger className="w-full sm:w-[180px]">
                <SelectValue placeholder="Category" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Categories</SelectItem>
                {categories.map(c => (
                  <SelectItem key={c} value={c}>{c}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Product</TableHead>
                <TableHead>Category</TableHead>
                <TableHead className="text-right">Price</TableHead>
                <TableHead>Stock Level</TableHead>
                <TableHead className="text-right">Quantity</TableHead>
                <TableHead className="w-[50px]"></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow><TableCell colSpan={6} className="text-center py-8 text-muted-foreground">Loading products...</TableCell></TableRow>
              ) : filteredProducts?.length === 0 ? (
                <TableRow><TableCell colSpan={6} className="text-center py-8 text-muted-foreground">No products found.</TableCell></TableRow>
              ) : (
                filteredProducts?.map((product) => {
                  const status = getStockStatus(product.stock, product.minThreshold, product.maxThreshold);
                  return (
                    <TableRow key={product.id}>
                      <TableCell className="font-medium">{product.name}</TableCell>
                      <TableCell>
                        <Badge variant="secondary" className="font-normal">{product.category}</Badge>
                      </TableCell>
                      <TableCell className="text-right">{formatCurrency(product.price)}</TableCell>
                      <TableCell className="w-[200px]">
                        <div className="flex flex-col space-y-1.5">
                          <div className="flex items-center justify-between text-xs">
                            <span className={`font-medium ${status.color}`}>{status.label}</span>
                            <span className="text-muted-foreground">{product.stock} / {product.maxThreshold}</span>
                          </div>
                          <Progress value={Math.min(status.value, 100)} className={`h-1.5 [&>div]:${status.progressClass}`} />
                        </div>
                      </TableCell>
                      <TableCell className="text-right">
                        {formatNumber(product.stock)} <span className="text-muted-foreground text-xs">{product.unit}</span>
                      </TableCell>
                      <TableCell>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" className="h-8 w-8"><MoreHorizontal className="h-4 w-4"/></Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem onClick={() => {
                              setSelectedProductId(product.id);
                              setIsRestockOpen(true);
                            }}>
                              <PackagePlus className="mr-2 h-4 w-4" /> Restock
                            </DropdownMenuItem>
                            <DropdownMenuItem className="text-destructive" onClick={() => deleteProduct.mutate({ id: product.id })}>
                              <Trash2 className="mr-2 h-4 w-4" /> Delete
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Dialog open={isRestockOpen} onOpenChange={setIsRestockOpen}>
        <DialogContent className="sm:max-w-[400px]">
          <DialogHeader>
            <DialogTitle>Restock Product</DialogTitle>
          </DialogHeader>
          <form onSubmit={restockForm.handleSubmit(onRestockSubmit)} className="space-y-4">
            <div className="space-y-2">
              <Label>Quantity to Add</Label>
              <Input type="number" {...restockForm.register("quantity")} />
            </div>
            <div className="space-y-2">
              <Label>Note (Optional)</Label>
              <Input {...restockForm.register("note")} placeholder="Delivery received, adjustment, etc." />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setIsRestockOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={restockProduct.isPending}>
                {restockProduct.isPending ? "Updating..." : "Add Stock"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
