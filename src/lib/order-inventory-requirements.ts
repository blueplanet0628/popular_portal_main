import { supabase } from "./supabase";
import { getAllIngredients, getAllPackaging, type Ingredient, type Packaging } from "./inventory-management";

export interface OrderInventoryRequirement {
  id: string;
  order_id: string;
  inventory_type: "ingredient" | "packaging";
  inventory_id: string;
  inventory_name: string;
  required_quantity: number;
  unit: string | null;
  created_at: string;
  updated_at: string;
}

export interface CreateOrderInventoryRequirementData {
  order_id: string;
  inventory_type: "ingredient" | "packaging";
  inventory_id: string;
  inventory_name: string;
  required_quantity: number;
  unit?: string;
}

export interface UpdateOrderInventoryRequirementData {
  required_quantity?: number;
  unit?: string;
}

export interface InventoryItem {
  id: string;
  name: string;
  type: "ingredient" | "packaging";
  currentStock: number;
  unit: string;
  description?: string | null;
  customer?: string | null;
}

export interface MissingInventoryItem {
  name: string;
  required: number;
  available: number;
  missing: number;
  unit: string;
}

/**
 * Get all inventory requirements for an order
 */
export async function getOrderInventoryRequirements(
  orderId: string
): Promise<OrderInventoryRequirement[]> {
  const { data, error } = await supabase
    .from("order_inventory_requirements")
    .select("*")
    .eq("order_id", orderId)
    .order("inventory_name", { ascending: true });

  if (error) {
    throw new Error(error.message);
  }

  return data || [];
}

/**
 * Add an inventory requirement to an order
 */
export async function addOrderInventoryRequirement(
  requirementData: CreateOrderInventoryRequirementData
): Promise<OrderInventoryRequirement> {
  const { data, error } = await supabase
    .from("order_inventory_requirements")
    .insert([requirementData])
    .select()
    .single();

  if (error) {
    throw new Error(error.message);
  }

  return data;
}

/**
 * Update an inventory requirement
 */
export async function updateOrderInventoryRequirement(
  requirementId: string,
  updates: UpdateOrderInventoryRequirementData
): Promise<OrderInventoryRequirement> {
  const { data, error } = await supabase
    .from("order_inventory_requirements")
    .update(updates)
    .eq("id", requirementId)
    .select()
    .single();

  if (error) {
    throw new Error(error.message);
  }

  return data;
}

/**
 * Delete an inventory requirement
 */
export async function deleteOrderInventoryRequirement(
  requirementId: string
): Promise<void> {
  const { error } = await supabase
    .from("order_inventory_requirements")
    .delete()
    .eq("id", requirementId);

  if (error) {
    throw new Error(error.message);
  }
}

/**
 * Get all available inventory items (ingredients and packaging)
 */
export async function getAllInventoryItems(): Promise<InventoryItem[]> {
  const [ingredients, packaging] = await Promise.all([
    getAllIngredients(),
    getAllPackaging(),
  ]);

  const inventoryItems: InventoryItem[] = [
    ...ingredients.map((ing: Ingredient) => ({
      id: ing.id,
      name: ing.ingredient,
      type: "ingredient" as const,
      currentStock: ing.remaining_stock || 0,
      unit: "oz",
      description: null,
      customer: ing.customer,
    })),
    ...packaging.map((pkg: Packaging) => ({
      id: pkg.id,
      name: pkg.packaging,
      type: "packaging" as const,
      currentStock: pkg.stock || 0,
      unit: "units",
      description: pkg.description,
      customer: pkg.customer,
    })),
  ];

  return inventoryItems.sort((a, b) => a.name.localeCompare(b.name));
}

/**
 * Verify order inventory and calculate missing components
 * Returns array of missing component descriptions
 */
export async function verifyOrderInventory(
  orderId: string
): Promise<MissingInventoryItem[]> {
  // Get order requirements
  const requirements = await getOrderInventoryRequirements(orderId);

  if (requirements.length === 0) {
    return [];
  }

  // Get current inventory levels
  const [ingredients, packaging] = await Promise.all([
    getAllIngredients(),
    getAllPackaging(),
  ]);

  const missingItems: MissingInventoryItem[] = [];

  for (const req of requirements) {
    let currentStock = 0;
    let unit = req.unit || "units";

    if (req.inventory_type === "ingredient") {
      const ingredient = ingredients.find((ing) => ing.id === req.inventory_id);
      currentStock = ingredient?.remaining_stock || 0;
      unit = "oz";
    } else if (req.inventory_type === "packaging") {
      const pkg = packaging.find((p) => p.id === req.inventory_id);
      currentStock = pkg?.stock || 0;
      unit = "units";
    }

    // Check if there's insufficient stock
    if (currentStock < req.required_quantity) {
      missingItems.push({
        name: req.inventory_name,
        required: req.required_quantity,
        available: currentStock,
        missing: req.required_quantity - currentStock,
        unit: unit,
      });
    }
  }

  return missingItems;
}

/**
 * Format missing inventory items as string array for order.missing_components
 */
export function formatMissingComponents(
  missingItems: MissingInventoryItem[]
): string[] {
  return missingItems.map(
    (item) =>
      `${item.name}: Need ${item.missing} ${item.unit} more (${item.available}/${item.required} ${item.unit} available)`
  );
}