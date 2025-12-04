import { supabase } from './supabase';

export interface ClientPortalOrder {
  id: string;
  notion_id?: string;
  order_id: string;
  batch_number?: string;
  cleaning_log?: string;
  clients?: string;
  consumption_log?: string;
  processing_in?: string;
  processing_out?: string;
  product_formulas?: string;
  qty_ordered?: number;
  scheduled_date?: string;
  status?: string;
  notion_last_edited?: string;
  created_at: string;
  updated_at: string;
}

export interface ClientPortalOrderInput {
  order_id: string;
  batch_number?: string;
  cleaning_log?: string;
  clients?: string;
  consumption_log?: string;
  processing_in?: string;
  processing_out?: string;
  product_formulas?: string;
  qty_ordered?: number;
  scheduled_date?: string;
  status?: string;
}

/**
 * Fetch all client portal orders
 */
export async function getClientPortalOrders(): Promise<ClientPortalOrder[]> {
  const { data, error } = await supabase
    .from('client_portal_orders')
    .select('*')
    .order('scheduled_date', { ascending: false });

  if (error) {
    console.error('Error fetching client portal orders:', error);
    throw error;
  }

  return data || [];
}

/**
 * Fetch a single client portal order by ID
 */
export async function getClientPortalOrderById(id: string): Promise<ClientPortalOrder | null> {
  const { data, error } = await supabase
    .from('client_portal_orders')
    .select('*')
    .eq('id', id)
    .single();

  if (error) {
    console.error('Error fetching client portal order:', error);
    throw error;
  }

  return data;
}

/**
 * Fetch client portal orders by client name
 */
export async function getClientPortalOrdersByClient(clientName: string): Promise<ClientPortalOrder[]> {
  const { data, error } = await supabase
    .from('client_portal_orders')
    .select('*')
    .ilike('clients', `%${clientName}%`)
    .order('scheduled_date', { ascending: false });

  if (error) {
    console.error('Error fetching client portal orders by client:', error);
    throw error;
  }

  return data || [];
}

/**
 * Fetch client portal orders by status
 */
export async function getClientPortalOrdersByStatus(status: string): Promise<ClientPortalOrder[]> {
  const { data, error } = await supabase
    .from('client_portal_orders')
    .select('*')
    .eq('status', status)
    .order('scheduled_date', { ascending: false });

  if (error) {
    console.error('Error fetching client portal orders by status:', error);
    throw error;
  }

  return data || [];
}

/**
 * Create a new client portal order
 */
export async function createClientPortalOrder(orderData: ClientPortalOrderInput): Promise<ClientPortalOrder> {
  const { data, error } = await supabase
    .from('client_portal_orders')
    .insert(orderData)
    .select()
    .single();

  if (error) {
    console.error('Error creating client portal order:', error);
    throw error;
  }

  return data;
}

/**
 * Update an existing client portal order
 */
export async function updateClientPortalOrder(
  id: string,
  updates: Partial<ClientPortalOrderInput>
): Promise<ClientPortalOrder> {
  const { data, error } = await supabase
    .from('client_portal_orders')
    .update(updates)
    .eq('id', id)
    .select()
    .single();

  if (error) {
    console.error('Error updating client portal order:', error);
    throw error;
  }

  return data;
}

/**
 * Delete a client portal order
 */
export async function deleteClientPortalOrder(id: string): Promise<void> {
  const { error } = await supabase
    .from('client_portal_orders')
    .delete()
    .eq('id', id);

  if (error) {
    console.error('Error deleting client portal order:', error);
    throw error;
  }
}

/**
 * Search client portal orders
 */
export async function searchClientPortalOrders(query: string): Promise<ClientPortalOrder[]> {
  const { data, error } = await supabase
    .from('client_portal_orders')
    .select('*')
    .or(`order_id.ilike.%${query}%,clients.ilike.%${query}%,product_formulas.ilike.%${query}%`)
    .order('scheduled_date', { ascending: false });

  if (error) {
    console.error('Error searching client portal orders:', error);
    throw error;
  }

  return data || [];
}

/**
 * Get client portal orders within a date range
 */
export async function getClientPortalOrdersByDateRange(
  startDate: string,
  endDate: string
): Promise<ClientPortalOrder[]> {
  const { data, error } = await supabase
    .from('client_portal_orders')
    .select('*')
    .gte('scheduled_date', startDate)
    .lte('scheduled_date', endDate)
    .order('scheduled_date', { ascending: true });

  if (error) {
    console.error('Error fetching client portal orders by date range:', error);
    throw error;
  }

  return data || [];
}

/**
 * Get statistics for client portal orders
 */
export async function getClientPortalOrderStats(): Promise<{
  total: number;
  byStatus: Record<string, number>;
  totalQuantity: number;
}> {
  const orders = await getClientPortalOrders();

  const stats = {
    total: orders.length,
    byStatus: {} as Record<string, number>,
    totalQuantity: 0,
  };

  orders.forEach((order) => {
    if (order.status) {
      stats.byStatus[order.status] = (stats.byStatus[order.status] || 0) + 1;
    }
    stats.totalQuantity += order.qty_ordered || 0;
  });

  return stats;
}