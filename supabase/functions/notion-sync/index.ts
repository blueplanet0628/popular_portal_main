import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";

const NOTION_API_KEY = Deno.env.get("NOTION_API_KEY")!;
const NOTION_INGREDIENTS_DB_ID = Deno.env.get("NOTION_INGREDIENTS_DB_ID")!;
const NOTION_INGREDIENT_COSTS_DB_ID = Deno.env.get("NOTION_INGREDIENT_COSTS_DB_ID")!;
const NOTION_PACKAGING_DB_ID = Deno.env.get("NOTION_PACKAGING_DB_ID")!;
const NOTION_SOPS_DB_ID = Deno.env.get("NOTION_SOPS_DB_ID")!;
const NOTION_PRODUCTS_DB_ID = Deno.env.get("NOTION_PRODUCTS_DB_ID")!;
const NOTION_SUPPLIERS_DB_ID = Deno.env.get("NOTION_SUPPLIERS_DB_ID")!;
const NOTION_CLIENTS_DB_ID = Deno.env.get("NOTION_CLIENTS_DB_ID")!;
const NOTION_CLIENT_PORTAL_DB_ID = Deno.env.get("NOTION_CLIENT_PORTAL_DB_ID")!;
const NOTION_PROCESSING_IN_DB_ID = Deno.env.get("NOTION_PROCESSING_IN_DB_ID")!;
const NOTION_PROCESSING_OUT_DB_ID = Deno.env.get("NOTION_PROCESSING_OUT_DB_ID")!;
const NOTION_PRODUCTION_ORDERS_DB_ID = Deno.env.get("NOTION_PRODUCTION_ORDERS_DB_ID")!;
const NOTION_LABEL_GRAPHICS_DB_ID = Deno.env.get("NOTION_LABEL_GRAPHICS_DB_ID")!;
const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface NotionProperty {
  id: string;
  type: string;
  [key: string]: any;
}

interface NotionPage {
  id: string;
  created_time: string;
  last_edited_time: string;
  properties: Record<string, NotionProperty>;
}

interface SyncResult {
  ingredients: {
    synced: number;
    errors: number;
  };
  ingredient_costs: {
    synced: number;
    errors: number;
  };
  packaging: {
    synced: number;
    errors: number;
  };
  sops: {
    synced: number;
    errors: number;
  };
  products: {
    synced: number;
    errors: number;
  };
  suppliers: {
    synced: number;
    errors: number;
  };
  clients: {
    synced: number;
    errors: number;
  };
  client_portal_orders: {
    synced: number;
    errors: number;
  };
  processing_in: {
    synced: number;
    errors: number;
  };
  processing_out: {
    synced: number;
    errors: number;
  };
  production_orders: {
    synced: number;
    errors: number;
  };
  label_graphics: {
    synced: number;
    errors: number;
  };
  direction: string;
}

// Helper function to extract property value from Notion
function extractNotionProperty(property: NotionProperty): any {
  if (!property) return null;
  
  switch (property.type) {
    case "title":
      return property.title?.[0]?.plain_text || "";
    case "rich_text":
      return property.rich_text?.[0]?.plain_text || "";
    case "number":
      return property.number;
    case "select":
      return property.select?.name || null;
    case "multi_select":
      return property.multi_select?.map((s: any) => s.name).join(", ") || null;
    case "status":
      return property.status?.name || null;
    case "date":
      return property.date?.start || null;
    case "checkbox":
      return property.checkbox;
    case "url":
      return property.url;
    case "email":
      return property.email;
    case "phone_number":
      return property.phone_number;
    case "people":
      return property.people?.map((p: any) => p.name || p.id).join(", ") || null;
    case "files":
      return property.files?.map((f: any) => f.file?.url || f.external?.url).join(", ") || null;
    case "relation":
      return property.relation?.map((r: any) => r.id).join(", ") || null;
    case "formula":
      // Extract the result based on formula type
      if (property.formula?.type === "number") {
        return property.formula.number;
      } else if (property.formula?.type === "string") {
        return property.formula.string;
      }
      return null;
    case "rollup":
      // Extract the result based on rollup type
      if (property.rollup?.type === "number") {
        return property.rollup.number;
      } else if (property.rollup?.type === "array") {
        return property.rollup.array?.length || 0;
      }
      return null;
    default:
      return null;
  }
}

// Helper function to create Notion property
function createNotionProperty(type: string, value: any): any {
  if (value === null || value === undefined) {
    return null;
  }

  switch (type) {
    case "title":
      return {
        title: [{ text: { content: String(value || "") } }],
      };
    case "rich_text":
      return {
        rich_text: [{ text: { content: String(value || "") } }],
      };
    case "number":
      return {
        number: value ? Number(value) : null,
      };
    case "select":
      return {
        select: value ? { name: String(value) } : null,
      };
    case "status":
      return {
        status: value ? { name: String(value) } : null,
      };
    case "date":
      return {
        date: value ? { start: value } : null,
      };
    case "checkbox":
      return {
        checkbox: Boolean(value),
      };
    case "people":
      // People properties are read-only in most cases, skip
      return null;
    case "files":
      // Files are complex, skip for now
      return null;
    case "relation":
      // Relations need IDs, skip for now
      return null;
    default:
      return null;
  }
}

// Fetch all pages from a Notion database
async function fetchNotionDatabase(databaseId: string): Promise<NotionPage[]> {
  const pages: NotionPage[] = [];
  let hasMore = true;
  let startCursor: string | undefined;

  while (hasMore) {
    const response = await fetch(
      `https://api.notion.com/v1/databases/${databaseId}/query`,
      {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${NOTION_API_KEY}`,
          "Notion-Version": "2022-06-28",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          start_cursor: startCursor,
          page_size: 100,
        }),
      }
    );

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`Notion API error: ${error}`);
    }

    const data = await response.json();
    pages.push(...data.results);
    hasMore = data.has_more;
    startCursor = data.next_cursor;
  }

  return pages;
}

// Update a Notion page
async function updateNotionPage(pageId: string, properties: Record<string, any>): Promise<void> {
  // Filter out null properties
  const filteredProperties: Record<string, any> = {};
  for (const [key, value] of Object.entries(properties)) {
    if (value !== null) {
      filteredProperties[key] = value;
    }
  }

  const response = await fetch(`https://api.notion.com/v1/pages/${pageId}`, {
    method: "PATCH",
    headers: {
      "Authorization": `Bearer ${NOTION_API_KEY}`,
      "Notion-Version": "2022-06-28",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ properties: filteredProperties }),
  });

  if (!response.ok) {
    const error = await response.text();
    throw new Error(`Failed to update Notion page: ${error}`);
  }
}

// Create a Notion page
async function createNotionPage(databaseId: string, properties: Record<string, any>): Promise<string> {
  // Filter out null properties
  const filteredProperties: Record<string, any> = {};
  for (const [key, value] of Object.entries(properties)) {
    if (value !== null) {
      filteredProperties[key] = value;
    }
  }

  const response = await fetch("https://api.notion.com/v1/pages", {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${NOTION_API_KEY}`,
      "Notion-Version": "2022-06-28",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      parent: { database_id: databaseId },
      properties: filteredProperties,
    }),
  });

  if (!response.ok) {
    const error = await response.text();
    throw new Error(`Failed to create Notion page: ${error}`);
  }

  const data = await response.json();
  return data.id;
}

// Sync Ingredients from Notion to Supabase
async function syncIngredientsFromNotion(supabase: any): Promise<{ synced: number; errors: number }> {
  let synced = 0;
  let errors = 0;

  try {
    const notionPages = await fetchNotionDatabase(NOTION_INGREDIENTS_DB_ID);

    for (const page of notionPages) {
      try {
        const ingredient = {
          notion_id: page.id,
          ingredient: extractNotionProperty(page.properties["INGREDIENT"]),
          customer: extractNotionProperty(page.properties["CUSTOMER"]),
          inci: extractNotionProperty(page.properties["INCI"]),
          lot_number: extractNotionProperty(page.properties["LOT#"]),
          quantity_available_oz: extractNotionProperty(page.properties["Quantity Available oz"]),
          remaining_stock: extractNotionProperty(page.properties["Remaining Stock"]),
          status: extractNotionProperty(page.properties["STATUS"]),
          stock_used: extractNotionProperty(page.properties["Stock Used"]),
          exp_certificate: extractNotionProperty(page.properties["EXP CERTIFICATE"]),
          suppliers: extractNotionProperty(page.properties["Suppliers"]),
          notion_last_edited: page.last_edited_time,
          updated_at: new Date().toISOString(),
        };

        // Check if ingredient exists
        const { data: existing } = await supabase
          .from("ingredients")
          .select("id, updated_at, notion_last_edited")
          .eq("notion_id", page.id)
          .single();

        if (existing) {
          // Compare timestamps to determine if we should update
          const notionTime = new Date(page.last_edited_time).getTime();
          const supabaseTime = new Date(existing.updated_at).getTime();
          const lastNotionSync = existing.notion_last_edited 
            ? new Date(existing.notion_last_edited).getTime() 
            : 0;

          // Only update if Notion was edited after our last sync and after Supabase update
          if (notionTime > lastNotionSync && notionTime > supabaseTime) {
            const { error } = await supabase
              .from("ingredients")
              .update(ingredient)
              .eq("id", existing.id);

            if (error) throw error;
            synced++;
          }
        } else {
          // Create new ingredient
          const { error } = await supabase
            .from("ingredients")
            .insert(ingredient);

          if (error) throw error;
          synced++;
        }
      } catch (error) {
        console.error(`Error syncing ingredient ${page.id}:`, error);
        errors++;
      }
    }
  } catch (error) {
    console.error("Error fetching Notion ingredients:", error);
    throw error;
  }

  return { synced, errors };
}

// Sync Ingredients from Supabase to Notion
async function syncIngredientsToNotion(supabase: any): Promise<{ synced: number; errors: number }> {
  let synced = 0;
  let errors = 0;

  try {
    // Get all ingredients that were updated after their last Notion sync
    const { data: ingredients, error: fetchError } = await supabase
      .from("ingredients")
      .select("*")
      .or("notion_last_edited.is.null,updated_at.gt.notion_last_edited");

    if (fetchError) throw fetchError;

    for (const ingredient of ingredients || []) {
      try {
        const properties: Record<string, any> = {
          "INGREDIENT": createNotionProperty("title", ingredient.ingredient),
          "INCI": createNotionProperty("rich_text", ingredient.inci),
          "LOT#": createNotionProperty("rich_text", ingredient.lot_number),
          "Quantity Available oz": createNotionProperty("number", ingredient.quantity_available_oz),
          "STATUS": createNotionProperty("select", ingredient.status),
        };

        if (ingredient.notion_id) {
          // Update existing Notion page
          await updateNotionPage(ingredient.notion_id, properties);
        } else {
          // Create new Notion page
          const notionId = await createNotionPage(NOTION_INGREDIENTS_DB_ID, properties);
          
          // Update Supabase with Notion ID
          await supabase
            .from("ingredients")
            .update({ notion_id: notionId })
            .eq("id", ingredient.id);
        }

        // Update notion_last_edited timestamp
        await supabase
          .from("ingredients")
          .update({ notion_last_edited: new Date().toISOString() })
          .eq("id", ingredient.id);

        synced++;
      } catch (error) {
        console.error(`Error syncing ingredient ${ingredient.id} to Notion:`, error);
        errors++;
      }
    }
  } catch (error) {
    console.error("Error syncing ingredients to Notion:", error);
    throw error;
  }

  return { synced, errors };
}

// Sync Ingredient Costs from Notion to Supabase
async function syncIngredientCostsFromNotion(supabase: any): Promise<{ synced: number; errors: number }> {
  let synced = 0;
  let errors = 0;

  try {
    const notionPages = await fetchNotionDatabase(NOTION_INGREDIENT_COSTS_DB_ID);

    for (const page of notionPages) {
      try {
        const ingredientCost = {
          notion_id: page.id,
          ingredient: extractNotionProperty(page.properties["Ingredient"]),
          price_per_oz: extractNotionProperty(page.properties["price_per_oz"]),
          notion_last_edited: page.last_edited_time,
          updated_at: new Date().toISOString(),
        };

        // Check if ingredient cost exists
        const { data: existing } = await supabase
          .from("ingredient_costs")
          .select("id, updated_at, notion_last_edited")
          .eq("notion_id", page.id)
          .single();

        if (existing) {
          // Compare timestamps to determine if we should update
          const notionTime = new Date(page.last_edited_time).getTime();
          const supabaseTime = new Date(existing.updated_at).getTime();
          const lastNotionSync = existing.notion_last_edited 
            ? new Date(existing.notion_last_edited).getTime() 
            : 0;

          // Only update if Notion was edited after our last sync and after Supabase update
          if (notionTime > lastNotionSync && notionTime > supabaseTime) {
            const { error } = await supabase
              .from("ingredient_costs")
              .update(ingredientCost)
              .eq("id", existing.id);

            if (error) throw error;
            synced++;
          }
        } else {
          // Create new ingredient cost
          const { error } = await supabase
            .from("ingredient_costs")
            .insert(ingredientCost);

          if (error) throw error;
          synced++;
        }
      } catch (error) {
        console.error(`Error syncing ingredient cost ${page.id}:`, error);
        errors++;
      }
    }
  } catch (error) {
    console.error("Error fetching Notion ingredient costs:", error);
    throw error;
  }

  return { synced, errors };
}

// Sync Ingredient Costs from Supabase to Notion
async function syncIngredientCostsToNotion(supabase: any): Promise<{ synced: number; errors: number }> {
  let synced = 0;
  let errors = 0;

  try {
    // Get all ingredient costs that were updated after their last Notion sync
    const { data: ingredientCosts, error: fetchError } = await supabase
      .from("ingredient_costs")
      .select("*")
      .or("notion_last_edited.is.null,updated_at.gt.notion_last_edited");

    if (fetchError) throw fetchError;

    for (const ingredientCost of ingredientCosts || []) {
      try {
        const properties: Record<string, any> = {
          "Ingredient": createNotionProperty("title", ingredientCost.ingredient),
          "price_per_oz": createNotionProperty("number", ingredientCost.price_per_oz),
        };

        if (ingredientCost.notion_id) {
          // Update existing Notion page
          await updateNotionPage(ingredientCost.notion_id, properties);
        } else {
          // Create new Notion page
          const notionId = await createNotionPage(NOTION_INGREDIENT_COSTS_DB_ID, properties);
          
          // Update Supabase with Notion ID
          await supabase
            .from("ingredient_costs")
            .update({ notion_id: notionId })
            .eq("id", ingredientCost.id);
        }

        // Update notion_last_edited timestamp
        await supabase
          .from("ingredient_costs")
          .update({ notion_last_edited: new Date().toISOString() })
          .eq("id", ingredientCost.id);

        synced++;
      } catch (error) {
        console.error(`Error syncing ingredient cost ${ingredientCost.id} to Notion:`, error);
        errors++;
      }
    }
  } catch (error) {
    console.error("Error syncing ingredient costs to Notion:", error);
    throw error;
  }

  return { synced, errors };
}

// Sync Packaging from Notion to Supabase
async function syncPackagingFromNotion(supabase: any): Promise<{ synced: number; errors: number }> {
  let synced = 0;
  let errors = 0;

  try {
    const notionPages = await fetchNotionDatabase(NOTION_PACKAGING_DB_ID);

    for (const page of notionPages) {
      try {
        const packaging = {
          notion_id: page.id,
          packaging: extractNotionProperty(page.properties["PACKAGING"]),
          boxes: extractNotionProperty(page.properties["BOXES"]),
          customer: extractNotionProperty(page.properties["CUSTOMER"]),
          description: extractNotionProperty(page.properties["DESCRIPTION"]),
          lot_number: extractNotionProperty(page.properties["LOT#"]),
          qty_per_box: extractNotionProperty(page.properties["QTY/BOX"]),
          received: extractNotionProperty(page.properties["Received"]),
          stock: extractNotionProperty(page.properties["STOCK"]),
          suppliers: extractNotionProperty(page.properties["Suppliers"]),
          total: extractNotionProperty(page.properties["TOTAL"]),
          notion_last_edited: page.last_edited_time,
          updated_at: new Date().toISOString(),
        };

        // Check if packaging exists
        const { data: existing } = await supabase
          .from("packaging")
          .select("id, updated_at, notion_last_edited")
          .eq("notion_id", page.id)
          .single();

        if (existing) {
          // Compare timestamps to determine if we should update
          const notionTime = new Date(page.last_edited_time).getTime();
          const supabaseTime = new Date(existing.updated_at).getTime();
          const lastNotionSync = existing.notion_last_edited 
            ? new Date(existing.notion_last_edited).getTime() 
            : 0;

          // Only update if Notion was edited after our last sync and after Supabase update
          if (notionTime > lastNotionSync && notionTime > supabaseTime) {
            const { error } = await supabase
              .from("packaging")
              .update(packaging)
              .eq("id", existing.id);

            if (error) throw error;
            synced++;
          }
        } else {
          // Create new packaging
          const { error } = await supabase
            .from("packaging")
            .insert(packaging);

          if (error) throw error;
          synced++;
        }
      } catch (error) {
        console.error(`Error syncing packaging ${page.id}:`, error);
        errors++;
      }
    }
  } catch (error) {
    console.error("Error fetching Notion packaging:", error);
    throw error;
  }

  return { synced, errors };
}

// Sync Packaging from Supabase to Notion
async function syncPackagingToNotion(supabase: any): Promise<{ synced: number; errors: number }> {
  let synced = 0;
  let errors = 0;

  try {
    // Get all packaging that were updated after their last Notion sync
    const { data: packagingItems, error: fetchError } = await supabase
      .from("packaging")
      .select("*")
      .or("notion_last_edited.is.null,updated_at.gt.notion_last_edited");

    if (fetchError) throw fetchError;

    for (const packaging of packagingItems || []) {
      try {
        const properties: Record<string, any> = {
          "PACKAGING": createNotionProperty("title", packaging.packaging),
          "BOXES": createNotionProperty("number", packaging.boxes),
          "DESCRIPTION": createNotionProperty("rich_text", packaging.description),
          "LOT#": createNotionProperty("rich_text", packaging.lot_number),
          "QTY/BOX": createNotionProperty("number", packaging.qty_per_box),
          "Received": createNotionProperty("date", packaging.received),
          "STOCK": createNotionProperty("number", packaging.stock),
        };

        if (packaging.notion_id) {
          // Update existing Notion page
          await updateNotionPage(packaging.notion_id, properties);
        } else {
          // Create new Notion page
          const notionId = await createNotionPage(NOTION_PACKAGING_DB_ID, properties);
          
          // Update Supabase with Notion ID
          await supabase
            .from("packaging")
            .update({ notion_id: notionId })
            .eq("id", packaging.id);
        }

        // Update notion_last_edited timestamp
        await supabase
          .from("packaging")
          .update({ notion_last_edited: new Date().toISOString() })
          .eq("id", packaging.id);

        synced++;
      } catch (error) {
        console.error(`Error syncing packaging ${packaging.id} to Notion:`, error);
        errors++;
      }
    }
  } catch (error) {
    console.error("Error syncing packaging to Notion:", error);
    throw error;
  }

  return { synced, errors };
}

// Sync SOPs from Notion to Supabase
async function syncSOPsFromNotion(supabase: any): Promise<{ synced: number; errors: number }> {
  let synced = 0;
  let errors = 0;

  try {
    const notionPages = await fetchNotionDatabase(NOTION_SOPS_DB_ID);

    for (const page of notionPages) {
      try {
        const sop = {
          notion_id: page.id,
          sop: extractNotionProperty(page.properties["SOP"]),
          approved_by_maria: extractNotionProperty(page.properties["Approved by Maria"]) || false,
          brand: extractNotionProperty(page.properties["BRAND"]),
          batch_id: extractNotionProperty(page.properties["Batch ID (MBR/EBR)"]),
          change_id: extractNotionProperty(page.properties["Change ID"]),
          event_id: extractNotionProperty(page.properties["Event ID (CAPA/Deviations)"]),
          mmr_sop_url: extractNotionProperty(page.properties["MMR + SOP"]),
          product: extractNotionProperty(page.properties["PRODUCT"]),
          training_id: extractNotionProperty(page.properties["Training ID"]),
          warehouse_log: extractNotionProperty(page.properties["Warehouse Log"]),
          notion_last_edited: page.last_edited_time,
          updated_at: new Date().toISOString(),
        };

        // Check if SOP exists
        const { data: existing } = await supabase
          .from("sops")
          .select("id, updated_at, notion_last_edited")
          .eq("notion_id", page.id)
          .single();

        if (existing) {
          // Compare timestamps to determine if we should update
          const notionTime = new Date(page.last_edited_time).getTime();
          const supabaseTime = new Date(existing.updated_at).getTime();
          const lastNotionSync = existing.notion_last_edited 
            ? new Date(existing.notion_last_edited).getTime() 
            : 0;

          // Only update if Notion was edited after our last sync and after Supabase update
          if (notionTime > lastNotionSync && notionTime > supabaseTime) {
            const { error } = await supabase
              .from("sops")
              .update(sop)
              .eq("id", existing.id);

            if (error) throw error;
            synced++;
          }
        } else {
          // Create new SOP
          const { error } = await supabase
            .from("sops")
            .insert(sop);

          if (error) throw error;
          synced++;
        }
      } catch (error) {
        console.error(`Error syncing SOP ${page.id}:`, error);
        errors++;
      }
    }
  } catch (error) {
    console.error("Error fetching Notion SOPs:", error);
    throw error;
  }

  return { synced, errors };
}

// Sync SOPs from Supabase to Notion
async function syncSOPsToNotion(supabase: any): Promise<{ synced: number; errors: number }> {
  let synced = 0;
  let errors = 0;

  try {
    // Get all SOPs that were updated after their last Notion sync
    const { data: sops, error: fetchError } = await supabase
      .from("sops")
      .select("*")
      .or("notion_last_edited.is.null,updated_at.gt.notion_last_edited");

    if (fetchError) throw fetchError;

    for (const sop of sops || []) {
      try {
        const properties: Record<string, any> = {
          "SOP": createNotionProperty("title", sop.sop),
          "Approved by Maria": createNotionProperty("checkbox", sop.approved_by_maria),
          "BRAND": createNotionProperty("rich_text", sop.brand),
          "Batch ID (MBR/EBR)": createNotionProperty("rich_text", sop.batch_id),
          "Change ID": createNotionProperty("rich_text", sop.change_id),
          "Event ID (CAPA/Deviations)": createNotionProperty("rich_text", sop.event_id),
          "PRODUCT": createNotionProperty("rich_text", sop.product),
          "Training ID": createNotionProperty("rich_text", sop.training_id),
        };

        // Add URL property if it exists
        if (sop.mmr_sop_url) {
          properties["MMR + SOP"] = { url: sop.mmr_sop_url };
        }

        if (sop.notion_id) {
          // Update existing Notion page
          await updateNotionPage(sop.notion_id, properties);
        } else {
          // Create new Notion page
          const notionId = await createNotionPage(NOTION_SOPS_DB_ID, properties);
          
          // Update Supabase with Notion ID
          await supabase
            .from("sops")
            .update({ notion_id: notionId })
            .eq("id", sop.id);
        }

        // Update notion_last_edited timestamp
        await supabase
          .from("sops")
          .update({ notion_last_edited: new Date().toISOString() })
          .eq("id", sop.id);

        synced++;
      } catch (error) {
        console.error(`Error syncing SOP ${sop.id} to Notion:`, error);
        errors++;
      }
    }
  } catch (error) {
    console.error("Error syncing SOPs to Notion:", error);
    throw error;
  }

  return { synced, errors };
}

// Sync Suppliers from Notion to Supabase
async function syncSuppliersFromNotion(supabase: any): Promise<{ synced: number; errors: number }> {
  let synced = 0;
  let errors = 0;

  try {
    const notionPages = await fetchNotionDatabase(NOTION_SUPPLIERS_DB_ID);

    for (const page of notionPages) {
      try {
        const supplier = {
          notion_id: page.id,
          supplier_name: extractNotionProperty(page.properties["Supplier Name"]),
          change_id: extractNotionProperty(page.properties["Change ID"]),
          contact_person: extractNotionProperty(page.properties["Contact Person"]),
          email: extractNotionProperty(page.properties["Email"]),
          phone: extractNotionProperty(page.properties["Phone"]),
          pwd: extractNotionProperty(page.properties["Pwd"]),
          url: extractNotionProperty(page.properties["URL"]),
          notion_last_edited: page.last_edited_time,
          updated_at: new Date().toISOString(),
        };

        // Check if supplier exists
        const { data: existing } = await supabase
          .from("suppliers")
          .select("id, updated_at, notion_last_edited")
          .eq("notion_id", page.id)
          .single();

        if (existing) {
          // Compare timestamps to determine if we should update
          const notionTime = new Date(page.last_edited_time).getTime();
          const supabaseTime = new Date(existing.updated_at).getTime();
          const lastNotionSync = existing.notion_last_edited 
            ? new Date(existing.notion_last_edited).getTime() 
            : 0;

          // Only update if Notion was edited after our last sync and after Supabase update
          if (notionTime > lastNotionSync && notionTime > supabaseTime) {
            const { error } = await supabase
              .from("suppliers")
              .update(supplier)
              .eq("id", existing.id);

            if (error) throw error;
            synced++;
          }
        } else {
          // Create new supplier
          const { error } = await supabase
            .from("suppliers")
            .insert(supplier);

          if (error) throw error;
          synced++;
        }
      } catch (error) {
        console.error(`Error syncing supplier ${page.id}:`, error);
        errors++;
      }
    }
  } catch (error) {
    console.error("Error fetching Notion suppliers:", error);
    throw error;
  }

  return { synced, errors };
}

// Sync Suppliers from Supabase to Notion
async function syncSuppliersToNotion(supabase: any): Promise<{ synced: number; errors: number }> {
  let synced = 0;
  let errors = 0;

  try {
    // Get all suppliers that were updated after their last Notion sync
    const { data: suppliers, error: fetchError } = await supabase
      .from("suppliers")
      .select("*")
      .or("notion_last_edited.is.null,updated_at.gt.notion_last_edited");

    if (fetchError) throw fetchError;

    for (const supplier of suppliers || []) {
      try {
        const properties: Record<string, any> = {
          "Supplier Name": createNotionProperty("title", supplier.supplier_name),
          "Change ID": createNotionProperty("rich_text", supplier.change_id),
          "Contact Person": createNotionProperty("rich_text", supplier.contact_person),
          "Email": createNotionProperty("rich_text", supplier.email),
          "Phone": createNotionProperty("rich_text", supplier.phone),
          "Pwd": createNotionProperty("rich_text", supplier.pwd),
        };

        // Add URL property if it exists
        if (supplier.url) {
          properties["URL"] = { url: supplier.url };
        }

        if (supplier.notion_id) {
          // Update existing Notion page
          await updateNotionPage(supplier.notion_id, properties);
        } else {
          // Create new Notion page
          const notionId = await createNotionPage(NOTION_SUPPLIERS_DB_ID, properties);
          
          // Update Supabase with Notion ID
          await supabase
            .from("suppliers")
            .update({ notion_id: notionId })
            .eq("id", supplier.id);
        }

        // Update notion_last_edited timestamp
        await supabase
          .from("suppliers")
          .update({ notion_last_edited: new Date().toISOString() })
          .eq("id", supplier.id);

        synced++;
      } catch (error) {
        console.error(`Error syncing supplier ${supplier.id} to Notion:`, error);
        errors++;
      }
    }
  } catch (error) {
    console.error("Error syncing suppliers to Notion:", error);
    throw error;
  }

  return { synced, errors };
}

// Sync Clients from Notion to Supabase
async function syncClientsFromNotion(supabase: any): Promise<{ synced: number; errors: number }> {
  let synced = 0;
  let errors = 0;

  try {
    const notionPages = await fetchNotionDatabase(NOTION_CLIENTS_DB_ID);

    for (const page of notionPages) {
      try {
        const client = {
          notion_id: page.id,
          brand_name: extractNotionProperty(page.properties["BRAND NAME"]),
          contact_name: extractNotionProperty(page.properties["CONTACT NAME"]),
          contract: extractNotionProperty(page.properties["Contract"]),
          email: extractNotionProperty(page.properties["Email"]),
          nda: extractNotionProperty(page.properties["NDA"]),
          phone: extractNotionProperty(page.properties["PHONE"]),
          status: extractNotionProperty(page.properties["Status"]),
          notion_last_edited: page.last_edited_time,
          updated_at: new Date().toISOString(),
        };

        // Check if client exists
        const { data: existing } = await supabase
          .from("clients")
          .select("id, updated_at, notion_last_edited")
          .eq("notion_id", page.id)
          .single();

        if (existing) {
          // Compare timestamps to determine if we should update
          const notionTime = new Date(page.last_edited_time).getTime();
          const supabaseTime = new Date(existing.updated_at).getTime();
          const lastNotionSync = existing.notion_last_edited 
            ? new Date(existing.notion_last_edited).getTime() 
            : 0;

          // Only update if Notion was edited after our last sync and after Supabase update
          if (notionTime > lastNotionSync && notionTime > supabaseTime) {
            const { error } = await supabase
              .from("clients")
              .update(client)
              .eq("id", existing.id);

            if (error) throw error;
            synced++;
          }
        } else {
          // Create new client
          const { error } = await supabase
            .from("clients")
            .insert(client);

          if (error) throw error;
          synced++;
        }
      } catch (error) {
        console.error(`Error syncing client ${page.id}:`, error);
        errors++;
      }
    }
  } catch (error) {
    console.error("Error fetching Notion clients:", error);
    throw error;
  }

  return { synced, errors };
}

// Sync Clients from Supabase to Notion
async function syncClientsToNotion(supabase: any): Promise<{ synced: number; errors: number }> {
  let synced = 0;
  let errors = 0;

  try {
    // Get all clients that were updated after their last Notion sync
    const { data: clients, error: fetchError } = await supabase
      .from("clients")
      .select("*")
      .or("notion_last_edited.is.null,updated_at.gt.notion_last_edited");

    if (fetchError) throw fetchError;

    for (const client of clients || []) {
      try {
        const properties: Record<string, any> = {
          "BRAND NAME": createNotionProperty("title", client.brand_name),
          "CONTACT NAME": createNotionProperty("rich_text", client.contact_name),
          "Contract": createNotionProperty("rich_text", client.contract),
          "NDA": createNotionProperty("rich_text", client.nda),
          "PHONE": createNotionProperty("rich_text", client.phone),
          "Status": createNotionProperty("select", client.status),
        };

        // Add email property if it exists
        if (client.email) {
          properties["Email"] = { email: client.email };
        }

        if (client.notion_id) {
          // Update existing Notion page
          await updateNotionPage(client.notion_id, properties);
        } else {
          // Create new Notion page
          const notionId = await createNotionPage(NOTION_CLIENTS_DB_ID, properties);
          
          // Update Supabase with Notion ID
          await supabase
            .from("clients")
            .update({ notion_id: notionId })
            .eq("id", client.id);
        }

        // Update notion_last_edited timestamp
        await supabase
          .from("clients")
          .update({ notion_last_edited: new Date().toISOString() })
          .eq("id", client.id);

        synced++;
      } catch (error) {
        console.error(`Error syncing client ${client.id} to Notion:`, error);
        errors++;
      }
    }
  } catch (error) {
    console.error("Error syncing clients to Notion:", error);
    throw error;
  }

  return { synced, errors };
}

// Sync Products from Notion to Supabase
async function syncProductsFromNotion(supabase: any): Promise<{ synced: number; errors: number }> {
  let synced = 0;
  let errors = 0;

  try {
    const notionPages = await fetchNotionDatabase(NOTION_PRODUCTS_DB_ID);

    for (const page of notionPages) {
      try {
        const product = {
          notion_id: page.id,
          product_name: extractNotionProperty(page.properties["Product Name"]),
          category: extractNotionProperty(page.properties["Category"]),
          clients: extractNotionProperty(page.properties["Clients"]),
          fda_ndc: extractNotionProperty(page.properties["FDA--NDC"]),
          formula_url: extractNotionProperty(page.properties["Formula"]),
          mmr_url: extractNotionProperty(page.properties["MMR"]),
          organic: extractNotionProperty(page.properties["ORGANIC"]) || false,
          status: extractNotionProperty(page.properties["Status"]),
          notion_last_edited: page.last_edited_time,
          updated_at: new Date().toISOString(),
        };

        // Check if product exists
        const { data: existing } = await supabase
          .from("products")
          .select("id, updated_at, notion_last_edited")
          .eq("notion_id", page.id)
          .single();

        if (existing) {
          // Compare timestamps to determine if we should update
          const notionTime = new Date(page.last_edited_time).getTime();
          const supabaseTime = new Date(existing.updated_at).getTime();
          const lastNotionSync = existing.notion_last_edited 
            ? new Date(existing.notion_last_edited).getTime() 
            : 0;

          // Only update if Notion was edited after our last sync and after Supabase update
          if (notionTime > lastNotionSync && notionTime > supabaseTime) {
            const { error } = await supabase
              .from("products")
              .update(product)
              .eq("id", existing.id);

            if (error) throw error;
            synced++;
          }
        } else {
          // Create new product
          const { error } = await supabase
            .from("products")
            .insert(product);

          if (error) throw error;
          synced++;
        }
      } catch (error) {
        console.error(`Error syncing product ${page.id}:`, error);
        errors++;
      }
    }
  } catch (error) {
    console.error("Error fetching Notion products:", error);
    throw error;
  }

  return { synced, errors };
}

// Sync Products from Supabase to Notion
async function syncProductsToNotion(supabase: any): Promise<{ synced: number; errors: number }> {
  let synced = 0;
  let errors = 0;

  try {
    // Get all products that were updated after their last Notion sync
    const { data: products, error: fetchError } = await supabase
      .from("products")
      .select("*")
      .or("notion_last_edited.is.null,updated_at.gt.notion_last_edited");

    if (fetchError) throw fetchError;

    for (const product of products || []) {
      try {
        const properties: Record<string, any> = {
          "Product Name": createNotionProperty("title", product.product_name),
          "Category": createNotionProperty("select", product.category),
          "FDA--NDC": createNotionProperty("rich_text", product.fda_ndc),
          "ORGANIC": createNotionProperty("checkbox", product.organic),
          "Status": createNotionProperty("status", product.status),
        };

        if (product.notion_id) {
          // Update existing Notion page
          await updateNotionPage(product.notion_id, properties);
        } else {
          // Create new Notion page
          const notionId = await createNotionPage(NOTION_PRODUCTS_DB_ID, properties);
          
          // Update Supabase with Notion ID
          await supabase
            .from("products")
            .update({ notion_id: notionId })
            .eq("id", product.id);
        }

        // Update notion_last_edited timestamp
        await supabase
          .from("products")
          .update({ notion_last_edited: new Date().toISOString() })
          .eq("id", product.id);

        synced++;
      } catch (error) {
        console.error(`Error syncing product ${product.id} to Notion:`, error);
        errors++;
      }
    }
  } catch (error) {
    console.error("Error syncing products to Notion:", error);
    throw error;
  }

  return { synced, errors };
}

// Sync Client Portal Orders from Notion to Supabase
async function syncClientPortalOrdersFromNotion(supabase: any): Promise<{ synced: number; errors: number }> {
  let synced = 0;
  let errors = 0;

  try {
    const notionPages = await fetchNotionDatabase(NOTION_CLIENT_PORTAL_DB_ID);

    for (const page of notionPages) {
      try {
        const order = {
          notion_id: page.id,
          order_id: extractNotionProperty(page.properties["ORDER ID"]),
          batch_number: extractNotionProperty(page.properties["Batch #"]),
          cleaning_log: extractNotionProperty(page.properties["Cleaning Log"]),
          clients: extractNotionProperty(page.properties["Clients"]),
          consumption_log: extractNotionProperty(page.properties["Consumption Log"]),
          processing_in: extractNotionProperty(page.properties["Processing In"]),
          processing_out: extractNotionProperty(page.properties["Processing out"]),
          product_formulas: extractNotionProperty(page.properties["Product & Formulas"]),
          qty_ordered: extractNotionProperty(page.properties["Qty Ordered"]),
          scheduled_date: extractNotionProperty(page.properties["Scheduled Date"]),
          status: extractNotionProperty(page.properties["Status"]),
          notion_last_edited: page.last_edited_time,
          updated_at: new Date().toISOString(),
        };

        // Check if order exists
        const { data: existing } = await supabase
          .from("client_portal_orders")
          .select("id, updated_at, notion_last_edited")
          .eq("notion_id", page.id)
          .single();

        if (existing) {
          // Compare timestamps to determine if we should update
          const notionTime = new Date(page.last_edited_time).getTime();
          const supabaseTime = new Date(existing.updated_at).getTime();
          const lastNotionSync = existing.notion_last_edited 
            ? new Date(existing.notion_last_edited).getTime() 
            : 0;

          // Only update if Notion was edited after our last sync and after Supabase update
          if (notionTime > lastNotionSync && notionTime > supabaseTime) {
            const { error } = await supabase
              .from("client_portal_orders")
              .update(order)
              .eq("id", existing.id);

            if (error) throw error;
            synced++;
          }
        } else {
          // Create new order
          const { error } = await supabase
            .from("client_portal_orders")
            .insert(order);

          if (error) throw error;
          synced++;
        }
      } catch (error) {
        console.error(`Error syncing client portal order ${page.id}:`, error);
        errors++;
      }
    }
  } catch (error) {
    console.error("Error fetching Notion client portal orders:", error);
    throw error;
  }

  return { synced, errors };
}

// Sync Client Portal Orders from Supabase to Notion
async function syncClientPortalOrdersToNotion(supabase: any): Promise<{ synced: number; errors: number }> {
  let synced = 0;
  let errors = 0;

  try {
    // Get all orders that were updated after their last Notion sync
    const { data: orders, error: fetchError } = await supabase
      .from("client_portal_orders")
      .select("*")
      .or("notion_last_edited.is.null,updated_at.gt.notion_last_edited");

    if (fetchError) throw fetchError;

    for (const order of orders || []) {
      try {
        const properties: Record<string, any> = {
          "ORDER ID": createNotionProperty("title", order.order_id),
          "Batch #": createNotionProperty("rich_text", order.batch_number),
          "Qty Ordered": createNotionProperty("number", order.qty_ordered),
          "Scheduled Date": createNotionProperty("date", order.scheduled_date),
          "Status": createNotionProperty("status", order.status),
        };

        if (order.notion_id) {
          // Update existing Notion page
          await updateNotionPage(order.notion_id, properties);
        } else {
          // Create new Notion page
          const notionId = await createNotionPage(NOTION_CLIENT_PORTAL_DB_ID, properties);
          
          // Update Supabase with Notion ID
          await supabase
            .from("client_portal_orders")
            .update({ notion_id: notionId })
            .eq("id", order.id);
        }

        // Update notion_last_edited timestamp
        await supabase
          .from("client_portal_orders")
          .update({ notion_last_edited: new Date().toISOString() })
          .eq("id", order.id);

        synced++;
      } catch (error) {
        console.error(`Error syncing client portal order ${order.id} to Notion:`, error);
        errors++;
      }
    }
  } catch (error) {
    console.error("Error syncing client portal orders to Notion:", error);
    throw error;
  }

  return { synced, errors };
}

// Sync Processing In from Notion to Supabase
async function syncProcessingInFromNotion(supabase: any): Promise<{ synced: number; errors: number }> {
  let synced = 0;
  let errors = 0;

  try {
    const notionPages = await fetchNotionDatabase(NOTION_PROCESSING_IN_DB_ID);

    for (const page of notionPages) {
      try {
        const processingIn = {
          notion_id: page.id,
          date: extractNotionProperty(page.properties["DATE"]),
          boxes: extractNotionProperty(page.properties["BOXES"]),
          client: extractNotionProperty(page.properties["CLIENT"]),
          exp_certificate: extractNotionProperty(page.properties["EXP CERTIFICATE"]),
          ingredients: extractNotionProperty(page.properties["INGREDIENTS"]),
          lot_number: extractNotionProperty(page.properties["LOT#"]),
          packaging: extractNotionProperty(page.properties["PACKAGING"]),
          qty_per_box: extractNotionProperty(page.properties["QTY/BOX"]),
          supplier: extractNotionProperty(page.properties["SUPPLIER"]),
          total: extractNotionProperty(page.properties["TOTAL"]),
          weight: extractNotionProperty(page.properties["WEIGHT"]),
          notion_last_edited: page.last_edited_time,
          updated_at: new Date().toISOString(),
        };

        // Check if record exists
        const { data: existing } = await supabase
          .from("processing_in")
          .select("id, updated_at, notion_last_edited")
          .eq("notion_id", page.id)
          .single();

        if (existing) {
          // Compare timestamps to determine if we should update
          const notionTime = new Date(page.last_edited_time).getTime();
          const supabaseTime = new Date(existing.updated_at).getTime();
          const lastNotionSync = existing.notion_last_edited 
            ? new Date(existing.notion_last_edited).getTime() 
            : 0;

          // Only update if Notion was edited after our last sync and after Supabase update
          if (notionTime > lastNotionSync && notionTime > supabaseTime) {
            const { error } = await supabase
              .from("processing_in")
              .update(processingIn)
              .eq("id", existing.id);

            if (error) throw error;
            synced++;
          }
        } else {
          // Create new record
          const { error } = await supabase
            .from("processing_in")
            .insert(processingIn);

          if (error) throw error;
          synced++;
        }
      } catch (error) {
        console.error(`Error syncing processing in record ${page.id}:`, error);
        errors++;
      }
    }
  } catch (error) {
    console.error("Error fetching Notion processing in records:", error);
    throw error;
  }

  return { synced, errors };
}

// Sync Processing In from Supabase to Notion
async function syncProcessingInToNotion(supabase: any): Promise<{ synced: number; errors: number }> {
  let synced = 0;
  let errors = 0;

  try {
    // Get all records that were updated after their last Notion sync
    const { data: records, error: fetchError } = await supabase
      .from("processing_in")
      .select("*")
      .or("notion_last_edited.is.null,updated_at.gt.notion_last_edited");

    if (fetchError) throw fetchError;

    for (const record of records || []) {
      try {
        const properties: Record<string, any> = {
          "DATE": createNotionProperty("date", record.date),
          "BOXES": createNotionProperty("number", record.boxes),
          "QTY/BOX": createNotionProperty("number", record.qty_per_box),
          "WEIGHT": createNotionProperty("rich_text", record.weight),
          "LOT#": createNotionProperty("rich_text", record.lot_number),
          "EXP CERTIFICATE": createNotionProperty("rich_text", record.exp_certificate),
        };

        if (record.notion_id) {
          // Update existing Notion page
          await updateNotionPage(record.notion_id, properties);
        } else {
          // Create new Notion page
          const notionId = await createNotionPage(NOTION_PROCESSING_IN_DB_ID, properties);
          
          // Update Supabase with Notion ID
          await supabase
            .from("processing_in")
            .update({ notion_id: notionId })
            .eq("id", record.id);
        }

        // Update notion_last_edited timestamp
        await supabase
          .from("processing_in")
          .update({ notion_last_edited: new Date().toISOString() })
          .eq("id", record.id);

        synced++;
      } catch (error) {
        console.error(`Error syncing processing in record ${record.id} to Notion:`, error);
        errors++;
      }
    }
  } catch (error) {
    console.error("Error syncing processing in records to Notion:", error);
    throw error;
  }

  return { synced, errors };
}

// Sync Processing Out from Notion to Supabase
async function syncProcessingOutFromNotion(supabase: any): Promise<{ synced: number; errors: number }> {
  let synced = 0;
  let errors = 0;

  try {
    const notionPages = await fetchNotionDatabase(NOTION_PROCESSING_OUT_DB_ID);

    for (const page of notionPages) {
      try {
        const processingOut = {
          notion_id: page.id,
          date: extractNotionProperty(page.properties["Date"]),
          cases: extractNotionProperty(page.properties["CASES"]),
          exp: extractNotionProperty(page.properties["EXP."]),
          invoice_number: extractNotionProperty(page.properties["INVOICE#"]),
          order_id: extractNotionProperty(page.properties["ORDER ID"]),
          product: extractNotionProperty(page.properties["PRODUCT"]),
          qty: extractNotionProperty(page.properties["QTY"]),
          untitled_database: extractNotionProperty(page.properties["Untitled Database"]),
          notion_last_edited: page.last_edited_time,
          updated_at: new Date().toISOString(),
        };

        // Check if record exists
        const { data: existing } = await supabase
          .from("processing_out")
          .select("id, updated_at, notion_last_edited")
          .eq("notion_id", page.id)
          .single();

        if (existing) {
          // Compare timestamps to determine if we should update
          const notionTime = new Date(page.last_edited_time).getTime();
          const supabaseTime = new Date(existing.updated_at).getTime();
          const lastNotionSync = existing.notion_last_edited 
            ? new Date(existing.notion_last_edited).getTime() 
            : 0;

          // Only update if Notion was edited after our last sync and after Supabase update
          if (notionTime > lastNotionSync && notionTime > supabaseTime) {
            const { error } = await supabase
              .from("processing_out")
              .update(processingOut)
              .eq("id", existing.id);

            if (error) throw error;
            synced++;
          }
        } else {
          // Create new record
          const { error } = await supabase
            .from("processing_out")
            .insert(processingOut);

          if (error) throw error;
          synced++;
        }
      } catch (error) {
        console.error(`Error syncing processing out record ${page.id}:`, error);
        errors++;
      }
    }
  } catch (error) {
    console.error("Error fetching Notion processing out records:", error);
    throw error;
  }

  return { synced, errors };
}

// Sync Processing Out from Supabase to Notion
async function syncProcessingOutToNotion(supabase: any): Promise<{ synced: number; errors: number }> {
  let synced = 0;
  let errors = 0;

  try {
    // Get all records that were updated after their last Notion sync
    const { data: records, error: fetchError } = await supabase
      .from("processing_out")
      .select("*")
      .or("notion_last_edited.is.null,updated_at.gt.notion_last_edited");

    if (fetchError) throw fetchError;

    for (const record of records || []) {
      try {
        const properties: Record<string, any> = {
          "Date": createNotionProperty("date", record.date),
          "CASES": createNotionProperty("number", record.cases),
          "QTY": createNotionProperty("number", record.qty),
          "INVOICE#": createNotionProperty("rich_text", record.invoice_number),
          "EXP.": createNotionProperty("rich_text", record.exp),
        };

        if (record.notion_id) {
          // Update existing Notion page
          await updateNotionPage(record.notion_id, properties);
        } else {
          // Create new Notion page
          const notionId = await createNotionPage(NOTION_PROCESSING_OUT_DB_ID, properties);
          
          // Update Supabase with Notion ID
          await supabase
            .from("processing_out")
            .update({ notion_id: notionId })
            .eq("id", record.id);
        }

        // Update notion_last_edited timestamp
        await supabase
          .from("processing_out")
          .update({ notion_last_edited: new Date().toISOString() })
          .eq("id", record.id);

        synced++;
      } catch (error) {
        console.error(`Error syncing processing out record ${record.id} to Notion:`, error);
        errors++;
      }
    }
  } catch (error) {
    console.error("Error syncing processing out records to Notion:", error);
    throw error;
  }

  return { synced, errors };
}

// Sync Production Orders from Notion to Supabase
async function syncProductionOrdersFromNotion(supabase: any): Promise<{ synced: number; errors: number }> {
  let synced = 0;
  let errors = 0;

  try {
    const notionPages = await fetchNotionDatabase(NOTION_PRODUCTION_ORDERS_DB_ID);

    for (const page of notionPages) {
      try {
        const order = {
          notion_id: page.id,
          order_number: extractNotionProperty(page.properties["ORDER #"]),
          audit_inspection_database: extractNotionProperty(page.properties["Audit/Inspection Database"]),
          capa_deviations_database: extractNotionProperty(page.properties["CAPA / Deviations Database"]),
          cleaning_log_notion: extractNotionProperty(page.properties["Cleaning_Log_Notion"]),
          consumption_log: extractNotionProperty(page.properties["Consumption Log"]),
          processing_out: extractNotionProperty(page.properties["Processing Out"]),
          notion_last_edited: page.last_edited_time,
          updated_at: new Date().toISOString(),
        };

        // Check if order exists
        const { data: existing } = await supabase
          .from("production_orders")
          .select("id, updated_at, notion_last_edited")
          .eq("notion_id", page.id)
          .single();

        if (existing) {
          // Compare timestamps to determine if we should update
          const notionTime = new Date(page.last_edited_time).getTime();
          const supabaseTime = new Date(existing.updated_at).getTime();
          const lastNotionSync = existing.notion_last_edited 
            ? new Date(existing.notion_last_edited).getTime() 
            : 0;

          // Only update if Notion was edited after our last sync and after Supabase update
          if (notionTime > lastNotionSync && notionTime > supabaseTime) {
            const { error } = await supabase
              .from("production_orders")
              .update(order)
              .eq("id", existing.id);

            if (error) throw error;
            synced++;
          }
        } else {
          // Create new order
          const { error } = await supabase
            .from("production_orders")
            .insert(order);

          if (error) throw error;
          synced++;
        }
      } catch (error) {
        console.error(`Error syncing production order ${page.id}:`, error);
        errors++;
      }
    }
  } catch (error) {
    console.error("Error fetching Notion production orders:", error);
    throw error;
  }

  return { synced, errors };
}

// Sync Production Orders from Supabase to Notion
async function syncProductionOrdersToNotion(supabase: any): Promise<{ synced: number; errors: number }> {
  let synced = 0;
  let errors = 0;

  try {
    // Get all orders that were updated after their last Notion sync
    const { data: orders, error: fetchError } = await supabase
      .from("production_orders")
      .select("*")
      .or("notion_last_edited.is.null,updated_at.gt.notion_last_edited");

    if (fetchError) throw fetchError;

    for (const order of orders || []) {
      try {
        const properties: Record<string, any> = {
          "ORDER #": createNotionProperty("title", order.order_number),
        };

        if (order.notion_id) {
          // Update existing Notion page
          await updateNotionPage(order.notion_id, properties);
        } else {
          // Create new Notion page
          const notionId = await createNotionPage(NOTION_PRODUCTION_ORDERS_DB_ID, properties);
          
          // Update Supabase with Notion ID
          await supabase
            .from("production_orders")
            .update({ notion_id: notionId })
            .eq("id", order.id);
        }

        // Update notion_last_edited timestamp
        await supabase
          .from("production_orders")
          .update({ notion_last_edited: new Date().toISOString() })
          .eq("id", order.id);

        synced++;
      } catch (error) {
        console.error(`Error syncing production order ${order.id} to Notion:`, error);
        errors++;
      }
    }
  } catch (error) {
    console.error("Error syncing production orders to Notion:", error);
    throw error;
  }

  return { synced, errors };
}

// Sync Label Graphics from Notion to Supabase
async function syncLabelGraphicsFromNotion(supabase: any): Promise<{ synced: number; errors: number }> {
  let synced = 0;
  let errors = 0;

  try {
    const notionPages = await fetchNotionDatabase(NOTION_LABEL_GRAPHICS_DB_ID);

    for (const page of notionPages) {
      try {
        const name = extractNotionProperty(page.properties["Name"]);
        
        // Skip if no name
        if (!name) {
          console.log(`Skipping label graphic without name: ${page.id}`);
          continue;
        }

        const labelGraphic = {
          notion_id: page.id,
          name: name,
          client: extractNotionProperty(page.properties["Client"]),
          graphics: extractNotionProperty(page.properties["Graphics"]),
          product_formulas: extractNotionProperty(page.properties["Product & Formulas"]),
          notion_last_edited: page.last_edited_time,
          updated_at: new Date().toISOString(),
        };

        // Check if label graphic exists
        const { data: existing } = await supabase
          .from("label_graphics")
          .select("id, updated_at, notion_last_edited")
          .eq("notion_id", page.id)
          .single();

        if (existing) {
          // Compare timestamps to determine if we should update
          const notionTime = new Date(page.last_edited_time).getTime();
          const supabaseTime = new Date(existing.updated_at).getTime();
          const lastNotionSync = existing.notion_last_edited 
            ? new Date(existing.notion_last_edited).getTime() 
            : 0;

          // Only update if Notion was edited after our last sync and after Supabase update
          if (notionTime > lastNotionSync && notionTime > supabaseTime) {
            const { error } = await supabase
              .from("label_graphics")
              .update(labelGraphic)
              .eq("id", existing.id);

            if (error) throw error;
            synced++;
          }
        } else {
          // Create new label graphic
          const { error } = await supabase
            .from("label_graphics")
            .insert({
              ...labelGraphic,
              is_active: true,
            });

          if (error) throw error;
          synced++;
        }
      } catch (error) {
        console.error(`Error syncing label graphic ${page.id}:`, error);
        errors++;
      }
    }
  } catch (error) {
    console.error("Error fetching Notion label graphics:", error);
    throw error;
  }

  return { synced, errors };
}

// Sync Label Graphics from Supabase to Notion
async function syncLabelGraphicsToNotion(supabase: any): Promise<{ synced: number; errors: number }> {
  let synced = 0;
  let errors = 0;

  try {
    // Get all label graphics that were updated after their last Notion sync
    const { data: labelGraphics, error: fetchError } = await supabase
      .from("label_graphics")
      .select("*")
      .or("notion_last_edited.is.null,updated_at.gt.notion_last_edited");

    if (fetchError) throw fetchError;

    for (const graphic of labelGraphics || []) {
      try {
        const properties: Record<string, any> = {
          "Name": createNotionProperty("title", graphic.name),
        };

        // Add optional fields if they exist
        if (graphic.client) {
          properties["Client"] = createNotionProperty("rich_text", graphic.client);
        }
        if (graphic.graphics) {
          properties["Graphics"] = createNotionProperty("url", graphic.graphics);
        }
        if (graphic.product_formulas) {
          properties["Product & Formulas"] = createNotionProperty("rich_text", graphic.product_formulas);
        }

        if (graphic.notion_id) {
          // Update existing Notion page
          await updateNotionPage(graphic.notion_id, properties);
        } else {
          // Create new Notion page
          const notionId = await createNotionPage(NOTION_LABEL_GRAPHICS_DB_ID, properties);
          
          // Update Supabase with Notion ID
          await supabase
            .from("label_graphics")
            .update({ notion_id: notionId })
            .eq("id", graphic.id);
        }

        // Update notion_last_edited timestamp
        await supabase
          .from("label_graphics")
          .update({ notion_last_edited: new Date().toISOString() })
          .eq("id", graphic.id);

        synced++;
      } catch (error) {
        console.error(`Error syncing label graphic ${graphic.id} to Notion:`, error);
        errors++;
      }
    }
  } catch (error) {
    console.error("Error syncing label graphics to Notion:", error);
    throw error;
  }

  return { synced, errors };
}

// Main handler
serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    // Validate environment variables
    if (!NOTION_API_KEY || !NOTION_INGREDIENTS_DB_ID || !NOTION_INGREDIENT_COSTS_DB_ID || 
        !NOTION_PACKAGING_DB_ID || !NOTION_SOPS_DB_ID || !NOTION_PRODUCTS_DB_ID || 
        !NOTION_SUPPLIERS_DB_ID || !NOTION_CLIENTS_DB_ID || !NOTION_CLIENT_PORTAL_DB_ID || 
        !NOTION_PROCESSING_IN_DB_ID || !NOTION_PROCESSING_OUT_DB_ID || !NOTION_PRODUCTION_ORDERS_DB_ID || 
        !NOTION_LABEL_GRAPHICS_DB_ID || !SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
      throw new Error("Missing required environment variables");
    }

    // Create Supabase client with service role key
    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

    console.log("Starting bidirectional sync...");

    // Sync from Notion to Supabase
    const ingredientsFromNotion = await syncIngredientsFromNotion(supabase);
    const ingredientCostsFromNotion = await syncIngredientCostsFromNotion(supabase);
    const packagingFromNotion = await syncPackagingFromNotion(supabase);
    const sopsFromNotion = await syncSOPsFromNotion(supabase);
    const productsFromNotion = await syncProductsFromNotion(supabase);
    const suppliersFromNotion = await syncSuppliersFromNotion(supabase);
    const clientsFromNotion = await syncClientsFromNotion(supabase);
    const clientPortalOrdersFromNotion = await syncClientPortalOrdersFromNotion(supabase);
    const processingInFromNotion = await syncProcessingInFromNotion(supabase);
    const processingOutFromNotion = await syncProcessingOutFromNotion(supabase);
    const productionOrdersFromNotion = await syncProductionOrdersFromNotion(supabase);
    const labelGraphicsFromNotion = await syncLabelGraphicsFromNotion(supabase);

    // Sync from Supabase to Notion
    const ingredientsToNotion = await syncIngredientsToNotion(supabase);
    const ingredientCostsToNotion = await syncIngredientCostsToNotion(supabase);
    const packagingToNotion = await syncPackagingToNotion(supabase);
    const sopsToNotion = await syncSOPsToNotion(supabase);
    const productsToNotion = await syncProductsToNotion(supabase);
    const suppliersToNotion = await syncSuppliersToNotion(supabase);
    const clientsToNotion = await syncClientsToNotion(supabase);
    const clientPortalOrdersToNotion = await syncClientPortalOrdersToNotion(supabase);
    const processingInToNotion = await syncProcessingInToNotion(supabase);
    const processingOutToNotion = await syncProcessingOutToNotion(supabase);
    const productionOrdersToNotion = await syncProductionOrdersToNotion(supabase);
    const labelGraphicsToNotion = await syncLabelGraphicsToNotion(supabase);

    const result: SyncResult = {
      ingredients: {
        synced: ingredientsFromNotion.synced + ingredientsToNotion.synced,
        errors: ingredientsFromNotion.errors + ingredientsToNotion.errors,
      },
      ingredient_costs: {
        synced: ingredientCostsFromNotion.synced + ingredientCostsToNotion.synced,
        errors: ingredientCostsFromNotion.errors + ingredientCostsToNotion.errors,
      },
      packaging: {
        synced: packagingFromNotion.synced + packagingToNotion.synced,
        errors: packagingFromNotion.errors + packagingToNotion.errors,
      },
      sops: {
        synced: sopsFromNotion.synced + sopsToNotion.synced,
        errors: sopsFromNotion.errors + sopsToNotion.errors,
      },
      products: {
        synced: productsFromNotion.synced + productsToNotion.synced,
        errors: productsFromNotion.errors + productsToNotion.errors,
      },
      suppliers: {
        synced: suppliersFromNotion.synced + suppliersToNotion.synced,
        errors: suppliersFromNotion.errors + suppliersToNotion.errors,
      },
      clients: {
        synced: clientsFromNotion.synced + clientsToNotion.synced,
        errors: clientsFromNotion.errors + clientsToNotion.errors,
      },
      client_portal_orders: {
        synced: clientPortalOrdersFromNotion.synced + clientPortalOrdersToNotion.synced,
        errors: clientPortalOrdersFromNotion.errors + clientPortalOrdersToNotion.errors,
      },
      processing_in: {
        synced: processingInFromNotion.synced + processingInToNotion.synced,
        errors: processingInFromNotion.errors + processingInToNotion.errors,
      },
      processing_out: {
        synced: processingOutFromNotion.synced + processingOutToNotion.synced,
        errors: processingOutFromNotion.errors + processingOutToNotion.errors,
      },
      production_orders: {
        synced: productionOrdersFromNotion.synced + productionOrdersToNotion.synced,
        errors: productionOrdersFromNotion.errors + productionOrdersToNotion.errors,
      },
      label_graphics: {
        synced: labelGraphicsFromNotion.synced + labelGraphicsToNotion.synced,
        errors: labelGraphicsFromNotion.errors + labelGraphicsToNotion.errors,
      },
      direction: "bidirectional",
    };

    console.log("Sync completed:", result);

    return new Response(JSON.stringify(result), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 200,
    });
  } catch (error) {
    console.error("Sync error:", error);
    return new Response(
      JSON.stringify({ error: error.message }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 500,
      }
    );
  }
});