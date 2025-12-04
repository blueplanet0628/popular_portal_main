import { createContext, useContext, useState, ReactNode, useCallback } from "react";

interface PlaceOrderContextType {
  isOpen: boolean;
  openPlaceOrder: () => void;
  closePlaceOrder: () => void;
  setOnOrderPlaced: (callback: (() => void) | null) => void;
  onOrderPlaced: (() => void) | null;
}

const PlaceOrderContext = createContext<PlaceOrderContextType | undefined>(undefined);

export function PlaceOrderProvider({ children }: { children: ReactNode }) {
  const [isOpen, setIsOpen] = useState(false);
  const [onOrderPlaced, setOnOrderPlaced] = useState<(() => void) | null>(null);

  const openPlaceOrder = useCallback(() => setIsOpen(true), []);
  const closePlaceOrder = useCallback(() => setIsOpen(false), []);

  return (
    <PlaceOrderContext.Provider value={{ isOpen, openPlaceOrder, closePlaceOrder, setOnOrderPlaced, onOrderPlaced }}>
      {children}
    </PlaceOrderContext.Provider>
  );
}

export function usePlaceOrder() {
  const context = useContext(PlaceOrderContext);
  if (context === undefined) {
    throw new Error("usePlaceOrder must be used within a PlaceOrderProvider");
  }
  return context;
}