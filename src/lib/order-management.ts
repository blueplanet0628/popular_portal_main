import { supabase } from "./supabase";
import { Product } from "./product-management";

export interface Order {
  id: string;
  order_code: string | null;
  customer_id: string;
  product_id: string;
  quantity: number;
  delivery_date: string | null;
  special_notes: string | null;
  missing_components: string[] | null;
  batch_number: string | null;
  status: "incoming" | "pending" | "in_production" | "qc" | "ready_for_packing" | "completed" | "shipped" | "cancelled";
  created_at: string;
  updated_at: string;
}

export interface OrderWithProduct extends Order {
  product: Product;
}

export interface OrderWithShipping extends Order {
  shipping_address: string | null;
  contact_name: string | null;
  phone: string | null;
  email: string | null;
  product_name: string | null;
  product_category: string | null;
  company_name: string | null;
}

export interface OrderInventoryRequirement {
  id: string;
  order_id: string;
  inventory_type: 'ingredient' | 'packaging';
  inventory_id: string;
  inventory_name: string;
  required_quantity: number;
  unit: string | null;
  created_at: string;
  updated_at: string;
}

export interface InventoryWithSupplier {
  inventory_name: string;
  inventory_type: 'ingredient' | 'packaging';
  required_quantity: number;
  unit: string | null;
  suppliers: string | null;
}

export interface CreateOrderData {
  product_id: string;
  quantity: number;
  delivery_date?: string;
  special_notes?: string;
  status?: "incoming";
}

export interface UpdateOrderData {
  product_id?: string;
  quantity?: number;
  delivery_date?: string;
  special_notes?: string;
  status?: "incoming" | "pending" | "in_production" | "qc" | "ready_for_packing" | "completed" | "shipped" | "cancelled";
  missing_components?: string[];
}



/**
 * Create a new order
 */
export async function createOrder(orderData: CreateOrderData): Promise<Order> {
  // Validate required fields
  if (!orderData.product_id || !orderData.quantity) {
    throw new Error("Product and quantity are required");
  }

  if (orderData.quantity <= 0) {
    throw new Error("Quantity must be greater than 0");
  }

  // Get current user
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    throw new Error("User not authenticated");
  }

  // Create order
  const { data, error } = await supabase
    .from("orders")
    .insert([
      {
        customer_id: user.id,
        product_id: orderData.product_id,
        quantity: orderData.quantity,
        delivery_date: orderData.delivery_date || null,
        special_notes: orderData.special_notes || null,
        status: orderData.status || "incoming",
      },
    ])
    .select()
    .single();

  if (error) {
    throw new Error(error.message);
  }

  return data;
}

/**
 * Get all orders for the current user
 */
export async function getMyOrders(): Promise<OrderWithProduct[]> {
  const { data, error } = await supabase
    .from("orders")
    .select(
      `
      *,
      product:products!product_id(*)
    `
    )
    .order("created_at", { ascending: false });

  if (error) {
    throw new Error(error.message);
  }

  return data || [];
}

/**
 * Get all orders (for PM and Admin)
 */
export async function getAllOrders(): Promise<OrderWithProduct[]> {
  const { data, error } = await supabase
    .from("orders")
    .select(
      `
      *,
      product:products!product_id(*)
    `
    )
    .order("created_at", { ascending: false });

  if (error) {
    throw new Error(error.message);
  }

  return data || [];
}

/**
 * Get a single order by ID
 */
export async function getOrderById(orderId: string): Promise<OrderWithProduct | null> {
  const { data, error } = await supabase
    .from("orders")
    .select(
      `
      *,
      product:products!product_id(*)
    `
    )
    .eq("id", orderId)
    .single();

  if (error) {
    throw new Error(error.message);
  }

  return data;
}

/**
 * Update an existing order
 */
export async function updateOrder(orderId: string, updates: UpdateOrderData): Promise<Order> {
  // Validate quantity if provided
  if (updates.quantity !== undefined && updates.quantity <= 0) {
    throw new Error("Quantity must be greater than 0");
  }

  const { data, error } = await supabase
    .from("orders")
    .update(updates)
    .eq("id", orderId)
    .select()
    .single();

  if (error) {
    throw new Error(error.message);
  }

  return data;
}

/**
 * Delete an order (only drafts can be deleted by customers)
 */
export async function deleteOrder(orderId: string): Promise<void> {
  const { error } = await supabase.from("orders").delete().eq("id", orderId);

  if (error) {
    throw new Error(error.message);
  }
}

/**
 * Update order status
 */
export async function updateOrderStatus(
  orderId: string,
  status: Order["status"]
): Promise<Order> {
  const { data, error } = await supabase
    .from("orders")
    .update({ status })
    .eq("id", orderId)
    .select()
    .single();

  if (error) {
    throw new Error(error.message);
  }

  return data;
}

/**
 * Get orders by status
 */
export async function getOrdersByStatus(status: Order["status"]): Promise<OrderWithProduct[]> {
  const { data, error } = await supabase
    .from("orders")
    .select(
      `
      *,
      product:products!product_id(*)
    `
    )
    .eq("status", status)
    .order("created_at", { ascending: false });

  if (error) {
    throw new Error(error.message);
  }

  return data || [];
}

/**
 * Get orders count
 */
export async function getOrdersCount(): Promise<number> {
  const { count, error } = await supabase
    .from("orders")
    .select("*", { count: "exact", head: true });

  if (error) {
    throw new Error(error.message);
  }

  return count || 0;
}

/**
 * Get orders count by status
 */
export async function getOrdersCountByStatus(status: Order["status"]): Promise<number> {
  const { count, error } = await supabase
    .from("orders")
    .select("*", { count: "exact", head: true })
    .eq("status", status);

  if (error) {
    throw new Error(error.message);
  }

  return count || 0;
}

/**
 * Get orders with shipping address (from profiles)
 * Useful for PM and Admin to see customer shipping information
 */
export async function getOrdersWithShipping(): Promise<OrderWithShipping[]> {
  const { data, error } = await supabase
    .from("orders_with_shipping")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    throw new Error(error.message);
  }

  return data || [];
}

/**
 * Get a single order with shipping address
 */
export async function getOrderWithShippingById(orderId: string): Promise<OrderWithShipping | null> {
  const { data, error } = await supabase
    .from("orders_with_shipping")
    .select("*")
    .eq("id", orderId)
    .single();

  if (error) {
    throw new Error(error.message);
  }

  return data;
}

/**
 * Update missing components for an order
 */
export async function updateMissingComponents(
  orderId: string,
  components: string[]
): Promise<Order> {
  const { data, error } = await supabase
    .from("orders")
    .update({ missing_components: components })
    .eq("id", orderId)
    .select()
    .single();

  if (error) {
    throw new Error(error.message);
  }

  return data;
}

/**
 * Add a missing component to an order
 */
export async function addMissingComponent(
  orderId: string,
  component: string
): Promise<Order> {
  // First get the current order
  const order = await getOrderById(orderId);
  if (!order) {
    throw new Error("Order not found");
  }

  // Get current missing components or empty array
  const currentComponents = order.missing_components || [];
  
  // Add new component if not already present
  if (!currentComponents.includes(component)) {
    currentComponents.push(component);
  }

  // Update the order
  return updateMissingComponents(orderId, currentComponents);
}

/**
 * Remove a missing component from an order
 */
export async function removeMissingComponent(
  orderId: string,
  component: string
): Promise<Order> {
  // First get the current order
  const order = await getOrderById(orderId);
  if (!order) {
    throw new Error("Order not found");
  }

  // Get current missing components or empty array
  const currentComponents = order.missing_components || [];
  
  // Remove the component
  const updatedComponents = currentComponents.filter(c => c !== component);

  // Update the order
  return updateMissingComponents(orderId, updatedComponents);
}

/**
 * Deduct inventory for an order when starting production
 */
export interface InventoryDeductionResult {
  success: boolean;
  deducted_items: Array<{
    item: string;
    type: string;
    quantity_deducted: number;
    new_remaining_stock?: number;
    new_quantity_available_oz?: number;
    new_stock_used?: number;
    new_stock?: number;
    new_boxes?: number;
  }>;
  errors: Array<{
    item: string;
    type: string;
    error: string;
    required?: number;
    available?: number;
  }>;
  total_deducted: number;
  total_errors: number;
}

export interface InventoryRestorationResult {
  success: boolean;
  restored_items: Array<{
    item: string;
    type: string;
    quantity_restored: number;
    new_remaining_stock?: number;
    new_quantity_available_oz?: number;
    new_stock_used?: number;
    new_stock?: number;
    new_boxes?: number;
  }>;
  errors: Array<{
    item: string;
    type: string;
    error: string;
  }>;
  total_restored: number;
  total_errors: number;
}

export async function deductInventoryForOrder(
  orderId: string
): Promise<InventoryDeductionResult> {
  const { data, error } = await supabase.rpc("deduct_inventory_for_order", {
    p_order_id: orderId,
  });

  if (error) {
    throw new Error(error.message);
  }

  return data as InventoryDeductionResult;
}

/**
 * Restore inventory for an order when it's cancelled
 */
export async function restoreInventoryForOrder(
  orderId: string
): Promise<InventoryRestorationResult> {
  const { data, error } = await supabase.rpc("restore_inventory_for_order", {
    p_order_id: orderId,
  });

  if (error) {
    throw new Error(error.message);
  }

  return data as InventoryRestorationResult;
}

/**
 * Start production for an order (updates status and deducts inventory)
 */
export async function startProduction(orderId: string): Promise<{
  order: Order;
  inventoryResult: InventoryDeductionResult;
}> {
  // First deduct inventory
  const inventoryResult = await deductInventoryForOrder(orderId);

  // If there were errors, throw an exception
  if (!inventoryResult.success || inventoryResult.total_errors > 0) {
    const errorMessages = inventoryResult.errors
      .map((err) => `${err.item}: ${err.error}`)
      .join(", ");
    throw new Error(`Failed to deduct inventory: ${errorMessages}`);
  }

  // Update order status to in_production
  const order = await updateOrderStatus(orderId, "in_production");

  return {
    order,
    inventoryResult,
  };
}

/**
 * Cancel an order and restore inventory if it was in production
 */
export async function cancelOrder(orderId: string, wasInProduction: boolean = false): Promise<{
  order: Order;
  inventoryResult?: InventoryRestorationResult;
}> {
  let inventoryResult: InventoryRestorationResult | undefined;

  // If the order was in production, restore the inventory
  if (wasInProduction) {
    inventoryResult = await restoreInventoryForOrder(orderId);

    // If there were errors, throw an exception
    if (!inventoryResult.success || inventoryResult.total_errors > 0) {
      const errorMessages = inventoryResult.errors
        .map((err) => `${err.item}: ${err.error}`)
        .join(", ");
      throw new Error(`Failed to restore inventory: ${errorMessages}`);
    }
  }

  // Update order status to cancelled
  const order = await updateOrderStatus(orderId, "cancelled");

  return {
    order,
    inventoryResult,
  };
}

/**
 * Get order inventory requirements with supplier information
 */
export async function getOrderInventoryWithSuppliers(orderId: string): Promise<InventoryWithSupplier[]> {
  // Get all inventory requirements for this order
  const { data: requirements, error: reqError } = await supabase
    .from("order_inventory_requirements")
    .select("*")
    .eq("order_id", orderId);

  if (reqError) {
    throw new Error(reqError.message);
  }

  if (!requirements || requirements.length === 0) {
    return [];
  }

  const inventoryWithSuppliers: InventoryWithSupplier[] = [];

  // Fetch supplier information for each inventory item
  for (const req of requirements) {
    let supplierNames: string | null = null;

    if (req.inventory_type === 'ingredient') {
      const { data: ingredient, error: ingError } = await supabase
        .from("ingredients")
        .select("suppliers")
        .eq("id", req.inventory_id)
        .single();

      if (!ingError && ingredient && ingredient.suppliers) {
        // Get supplier names from suppliers table using notion_id
        const supplierNotionIds = ingredient.suppliers.split(',').map((id: string) => id.trim()).filter((id: string) => id);
        if (supplierNotionIds.length > 0) {
          const { data: suppliers, error: suppError } = await supabase
            .from("suppliers")
            .select("supplier_name")
            .in("notion_id", supplierNotionIds);

          if (!suppError && suppliers && suppliers.length > 0) {
            supplierNames = suppliers.map(s => s.supplier_name).join(', ');
          }
        }
      }
    } else if (req.inventory_type === 'packaging') {
      const { data: packaging, error: pkgError } = await supabase
        .from("packaging")
        .select("suppliers")
        .eq("id", req.inventory_id)
        .single();

      if (!pkgError && packaging && packaging.suppliers) {
        // Get supplier names from suppliers table using notion_id
        const supplierNotionIds = packaging.suppliers.split(',').map((id: string) => id.trim()).filter((id: string) => id);
        if (supplierNotionIds.length > 0) {
          const { data: suppliers, error: suppError } = await supabase
            .from("suppliers")
            .select("supplier_name")
            .in("notion_id", supplierNotionIds);

          if (!suppError && suppliers && suppliers.length > 0) {
            supplierNames = suppliers.map(s => s.supplier_name).join(', ');
          }
        }
      }
    }

    inventoryWithSuppliers.push({
      inventory_name: req.inventory_name,
      inventory_type: req.inventory_type,
      required_quantity: req.required_quantity,
      unit: req.unit,
      suppliers: supplierNames,
    });
  }

  return inventoryWithSuppliers;
}

/**
 * Get unique suppliers for an order
 */
export async function getOrderSuppliers(orderId: string): Promise<string[]> {
  const inventoryItems = await getOrderInventoryWithSuppliers(orderId);
  
  // Extract all supplier names and remove duplicates
  const suppliersSet = new Set<string>();
  
  inventoryItems.forEach(item => {
    if (item.suppliers) {
      // Split by comma in case multiple suppliers are stored as comma-separated
      const supplierNames = item.suppliers.split(',').map(s => s.trim()).filter(s => s);
      supplierNames.forEach(name => suppliersSet.add(name));
    }
  });
  
  return Array.from(suppliersSet).sort();
}

/**
 * Upload COA file for an order
 */
export async function uploadCOA(orderId: string, coaFile: File): Promise<{ coaUrl: string }> {
  const { data: session } = await supabase.auth.getSession();

  if (!session.session) {
    throw new Error("User not authenticated");
  }

  const formData = new FormData();
  formData.append('orderId', orderId);
  formData.append('coaFile', coaFile);

  const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
  const response = await fetch(
    `${supabaseUrl}/functions/v1/upload-coa`,
    {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${session.session.access_token}`,
      },
      body: formData,
    }
  );

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error || `Failed to upload COA (status: ${response.status})`);
  }

  const result = await response.json();
  if (!result.success) {
    throw new Error(result.error || 'Failed to upload COA');
  }

  return {
    coaUrl: result.coaUrl,
  };
}