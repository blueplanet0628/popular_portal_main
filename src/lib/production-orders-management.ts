import { supabase } from './supabase';

export interface ProductionOrder {
  id: string;
  notion_id?: string;
  order_number: string;
  audit_inspection_database?: string;
  capa_deviations_database?: string;
  cleaning_log_notion?: string;
  consumption_log?: string;
  processing_out?: string;
  notion_last_edited?: string;
  created_at?: string;
  updated_at?: string;
}

export interface ProductionOrderFilters {
  orderNumber?: string;
  dateFrom?: string;
  dateTo?: string;
}

export async function getProductionOrders(filters?: ProductionOrderFilters) {
  try {
    let query = supabase
      .from('production_orders')
      .select('*')
      .order('created_at', { ascending: false });

    if (filters?.orderNumber) {
      query = query.ilike('order_number', `%${filters.orderNumber}%`);
    }

    if (filters?.dateFrom) {
      query = query.gte('created_at', filters.dateFrom);
    }

    if (filters?.dateTo) {
      query = query.lte('created_at', filters.dateTo);
    }

    const { data, error } = await query;

    if (error) throw error;
    return { data, error: null };
  } catch (error) {
    console.error('Error fetching production orders:', error);
    return { data: null, error };
  }
}

export async function getProductionOrderById(id: string) {
  try {
    const { data, error } = await supabase
      .from('production_orders')
      .select('*')
      .eq('id', id)
      .single();

    if (error) throw error;
    return { data, error: null };
  } catch (error) {
    console.error('Error fetching production order:', error);
    return { data: null, error };
  }
}

export async function getProductionOrderByOrderNumber(orderNumber: string) {
  try {
    const { data, error } = await supabase
      .from('production_orders')
      .select('*')
      .eq('order_number', orderNumber)
      .single();

    if (error) throw error;
    return { data, error: null };
  } catch (error) {
    console.error('Error fetching production order by order number:', error);
    return { data: null, error };
  }
}

export async function createProductionOrder(order: Omit<ProductionOrder, 'id' | 'created_at' | 'updated_at'>) {
  try {
    const { data, error } = await supabase
      .from('production_orders')
      .insert([order])
      .select()
      .single();

    if (error) throw error;
    return { data, error: null };
  } catch (error) {
    console.error('Error creating production order:', error);
    return { data: null, error };
  }
}

export async function updateProductionOrder(id: string, updates: Partial<ProductionOrder>) {
  try {
    const { data, error } = await supabase
      .from('production_orders')
      .update(updates)
      .eq('id', id)
      .select()
      .single();

    if (error) throw error;
    return { data, error: null };
  } catch (error) {
    console.error('Error updating production order:', error);
    return { data: null, error };
  }
}

export async function deleteProductionOrder(id: string) {
  try {
    const { error } = await supabase
      .from('production_orders')
      .delete()
      .eq('id', id);

    if (error) throw error;
    return { error: null };
  } catch (error) {
    console.error('Error deleting production order:', error);
    return { error };
  }
}

export async function getProductionOrderStats() {
  try {
    const { data, error } = await supabase
      .from('production_orders')
      .select('created_at');

    if (error) throw error;

    const today = new Date();
    const thisMonth = new Date(today.getFullYear(), today.getMonth(), 1);
    const thisYear = new Date(today.getFullYear(), 0, 1);

    const stats = {
      totalOrders: data?.length || 0,
      thisMonth: data?.filter(record => new Date(record.created_at) >= thisMonth).length || 0,
      thisYear: data?.filter(record => new Date(record.created_at) >= thisYear).length || 0,
    };

    return { data: stats, error: null };
  } catch (error) {
    console.error('Error fetching production order stats:', error);
    return { data: null, error };
  }
}