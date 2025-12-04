-- =====================================================
-- INVENTORY MANAGEMENT FOR PRODUCTION
-- =====================================================
-- This file contains functions to manage inventory when:
-- 1. Production starts: deducts inventory
-- 2. Order is cancelled: restores inventory
-- 
-- For Ingredients: deducts from remaining_stock and quantity_available_oz, adds to stock_used
-- For Packaging: deducts from stock, recalculates boxes
-- =====================================================

-- Function to deduct inventory for an order
CREATE OR REPLACE FUNCTION public.deduct_inventory_for_order(p_order_id UUID)
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_requirement RECORD;
  v_ingredient RECORD;
  v_packaging RECORD;
  v_new_stock_used DECIMAL(10, 2);
  v_new_remaining_stock DECIMAL(10, 2);
  v_new_quantity_available_oz DECIMAL(10, 2);
  v_new_stock INTEGER;
  v_new_boxes INTEGER;
  v_results JSON;
  v_deducted_items JSONB := '[]'::JSONB;
  v_errors JSONB := '[]'::JSONB;
BEGIN
  -- Loop through all inventory requirements for this order
  FOR v_requirement IN 
    SELECT * FROM public.order_inventory_requirements 
    WHERE order_id = p_order_id
  LOOP
    BEGIN
      IF v_requirement.inventory_type = 'ingredient' THEN
        -- Get current ingredient data
        SELECT * INTO v_ingredient 
        FROM public.ingredients 
        WHERE id = v_requirement.inventory_id;
        
        IF NOT FOUND THEN
          v_errors := v_errors || jsonb_build_object(
            'item', v_requirement.inventory_name,
            'type', 'ingredient',
            'error', 'Ingredient not found'
          );
          CONTINUE;
        END IF;
        
        -- Check if sufficient stock
        IF COALESCE(v_ingredient.remaining_stock, 0) < v_requirement.required_quantity THEN
          v_errors := v_errors || jsonb_build_object(
            'item', v_requirement.inventory_name,
            'type', 'ingredient',
            'error', 'Insufficient stock',
            'required', v_requirement.required_quantity,
            'available', COALESCE(v_ingredient.remaining_stock, 0)
          );
          CONTINUE;
        END IF;
        
        -- Calculate new values
        v_new_remaining_stock := COALESCE(v_ingredient.remaining_stock, 0) - v_requirement.required_quantity;
        v_new_quantity_available_oz := COALESCE(v_ingredient.quantity_available_oz, 0) - v_requirement.required_quantity;
        v_new_stock_used := COALESCE(v_ingredient.stock_used, 0) + v_requirement.required_quantity;
        
        -- Update ingredient (deduct from both remaining_stock and quantity_available_oz)
        UPDATE public.ingredients
        SET 
          remaining_stock = v_new_remaining_stock,
          quantity_available_oz = v_new_quantity_available_oz,
          stock_used = v_new_stock_used,
          updated_at = NOW()
        WHERE id = v_requirement.inventory_id;
        
        -- Add to deducted items
        v_deducted_items := v_deducted_items || jsonb_build_object(
          'item', v_requirement.inventory_name,
          'type', 'ingredient',
          'quantity_deducted', v_requirement.required_quantity,
          'new_remaining_stock', v_new_remaining_stock,
          'new_quantity_available_oz', v_new_quantity_available_oz,
          'new_stock_used', v_new_stock_used
        );
        
      ELSIF v_requirement.inventory_type = 'packaging' THEN
        -- Get current packaging data
        SELECT * INTO v_packaging 
        FROM public.packaging 
        WHERE id = v_requirement.inventory_id;
        
        IF NOT FOUND THEN
          v_errors := v_errors || jsonb_build_object(
            'item', v_requirement.inventory_name,
            'type', 'packaging',
            'error', 'Packaging not found'
          );
          CONTINUE;
        END IF;
        
        -- Check if sufficient stock
        IF COALESCE(v_packaging.stock, 0) < v_requirement.required_quantity THEN
          v_errors := v_errors || jsonb_build_object(
            'item', v_requirement.inventory_name,
            'type', 'packaging',
            'error', 'Insufficient stock',
            'required', v_requirement.required_quantity,
            'available', COALESCE(v_packaging.stock, 0)
          );
          CONTINUE;
        END IF;
        
        -- Calculate new values
        v_new_stock := COALESCE(v_packaging.stock, 0) - v_requirement.required_quantity::INTEGER;
        
        -- Calculate new boxes (stock / qty_per_box)
        IF v_packaging.qty_per_box IS NOT NULL AND v_packaging.qty_per_box > 0 THEN
          v_new_boxes := FLOOR(v_new_stock::DECIMAL / v_packaging.qty_per_box);
        ELSE
          v_new_boxes := v_packaging.boxes; -- Keep existing boxes if qty_per_box is not set
        END IF;
        
        -- Update packaging
        UPDATE public.packaging
        SET 
          stock = v_new_stock,
          boxes = v_new_boxes,
          updated_at = NOW()
        WHERE id = v_requirement.inventory_id;
        
        -- Add to deducted items
        v_deducted_items := v_deducted_items || jsonb_build_object(
          'item', v_requirement.inventory_name,
          'type', 'packaging',
          'quantity_deducted', v_requirement.required_quantity,
          'new_stock', v_new_stock,
          'new_boxes', v_new_boxes
        );
      END IF;
      
    EXCEPTION WHEN OTHERS THEN
      v_errors := v_errors || jsonb_build_object(
        'item', v_requirement.inventory_name,
        'type', v_requirement.inventory_type,
        'error', SQLERRM
      );
    END;
  END LOOP;
  
  -- Build result JSON
  v_results := json_build_object(
    'success', jsonb_array_length(v_errors) = 0,
    'deducted_items', v_deducted_items,
    'errors', v_errors,
    'total_deducted', jsonb_array_length(v_deducted_items),
    'total_errors', jsonb_array_length(v_errors)
  );
  
  RETURN v_results;
END;
$$;

-- Grant execute permission to authenticated users
GRANT EXECUTE ON FUNCTION public.deduct_inventory_for_order(UUID) TO authenticated;

-- Add comment
COMMENT ON FUNCTION public.deduct_inventory_for_order(UUID) IS 
'Deducts inventory for an order when production starts. Returns JSON with deducted items and any errors.';

-- =====================================================
-- RESTORE INVENTORY ON ORDER CANCELLATION
-- =====================================================

-- Function to restore inventory when an order is cancelled
CREATE OR REPLACE FUNCTION public.restore_inventory_for_order(p_order_id UUID)
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_requirement RECORD;
  v_ingredient RECORD;
  v_packaging RECORD;
  v_new_stock_used DECIMAL(10, 2);
  v_new_remaining_stock DECIMAL(10, 2);
  v_new_quantity_available_oz DECIMAL(10, 2);
  v_new_stock INTEGER;
  v_new_boxes INTEGER;
  v_results JSON;
  v_restored_items JSONB := '[]'::JSONB;
  v_errors JSONB := '[]'::JSONB;
BEGIN
  -- Loop through all inventory requirements for this order
  FOR v_requirement IN 
    SELECT * FROM public.order_inventory_requirements 
    WHERE order_id = p_order_id
  LOOP
    BEGIN
      IF v_requirement.inventory_type = 'ingredient' THEN
        -- Get current ingredient data
        SELECT * INTO v_ingredient 
        FROM public.ingredients 
        WHERE id = v_requirement.inventory_id;
        
        IF NOT FOUND THEN
          v_errors := v_errors || jsonb_build_object(
            'item', v_requirement.inventory_name,
            'type', 'ingredient',
            'error', 'Ingredient not found'
          );
          CONTINUE;
        END IF;
        
        -- Calculate new values (restore the quantities)
        v_new_remaining_stock := COALESCE(v_ingredient.remaining_stock, 0) + v_requirement.required_quantity;
        v_new_quantity_available_oz := COALESCE(v_ingredient.quantity_available_oz, 0) + v_requirement.required_quantity;
        v_new_stock_used := COALESCE(v_ingredient.stock_used, 0) - v_requirement.required_quantity;
        
        -- Ensure stock_used doesn't go negative
        IF v_new_stock_used < 0 THEN
          v_new_stock_used := 0;
        END IF;
        
        -- Update ingredient (restore both remaining_stock and quantity_available_oz)
        UPDATE public.ingredients
        SET 
          remaining_stock = v_new_remaining_stock,
          quantity_available_oz = v_new_quantity_available_oz,
          stock_used = v_new_stock_used,
          updated_at = NOW()
        WHERE id = v_requirement.inventory_id;
        
        -- Add to restored items
        v_restored_items := v_restored_items || jsonb_build_object(
          'item', v_requirement.inventory_name,
          'type', 'ingredient',
          'quantity_restored', v_requirement.required_quantity,
          'new_remaining_stock', v_new_remaining_stock,
          'new_quantity_available_oz', v_new_quantity_available_oz,
          'new_stock_used', v_new_stock_used
        );
        
      ELSIF v_requirement.inventory_type = 'packaging' THEN
        -- Get current packaging data
        SELECT * INTO v_packaging 
        FROM public.packaging 
        WHERE id = v_requirement.inventory_id;
        
        IF NOT FOUND THEN
          v_errors := v_errors || jsonb_build_object(
            'item', v_requirement.inventory_name,
            'type', 'packaging',
            'error', 'Packaging not found'
          );
          CONTINUE;
        END IF;
        
        -- Calculate new values (restore the quantities)
        v_new_stock := COALESCE(v_packaging.stock, 0) + v_requirement.required_quantity::INTEGER;
        
        -- Calculate new boxes (stock / qty_per_box)
        IF v_packaging.qty_per_box IS NOT NULL AND v_packaging.qty_per_box > 0 THEN
          v_new_boxes := FLOOR(v_new_stock::DECIMAL / v_packaging.qty_per_box);
        ELSE
          v_new_boxes := v_packaging.boxes; -- Keep existing boxes if qty_per_box is not set
        END IF;
        
        -- Update packaging
        UPDATE public.packaging
        SET 
          stock = v_new_stock,
          boxes = v_new_boxes,
          updated_at = NOW()
        WHERE id = v_requirement.inventory_id;
        
        -- Add to restored items
        v_restored_items := v_restored_items || jsonb_build_object(
          'item', v_requirement.inventory_name,
          'type', 'packaging',
          'quantity_restored', v_requirement.required_quantity,
          'new_stock', v_new_stock,
          'new_boxes', v_new_boxes
        );
      END IF;
      
    EXCEPTION WHEN OTHERS THEN
      v_errors := v_errors || jsonb_build_object(
        'item', v_requirement.inventory_name,
        'type', v_requirement.inventory_type,
        'error', SQLERRM
      );
    END;
  END LOOP;
  
  -- Build result JSON
  v_results := json_build_object(
    'success', jsonb_array_length(v_errors) = 0,
    'restored_items', v_restored_items,
    'errors', v_errors,
    'total_restored', jsonb_array_length(v_restored_items),
    'total_errors', jsonb_array_length(v_errors)
  );
  
  RETURN v_results;
END;
$$;

-- Grant execute permission to authenticated users
GRANT EXECUTE ON FUNCTION public.restore_inventory_for_order(UUID) TO authenticated;

-- Add comment
COMMENT ON FUNCTION public.restore_inventory_for_order(UUID) IS 
'Restores inventory for an order when it is cancelled. Returns JSON with restored items and any errors.';