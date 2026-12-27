"use client";

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

export interface CartItem {
  product_id: string;
  nama_obat: string;
  kemasan: string;
  harga: number;
  stok: number;
  perlu_resep: boolean;
  qty: number;
}

interface CartContextValue {
  items: CartItem[];
  isLoaded: boolean;
  totalItems: number;
  subtotal: number;
  requiresPrescription: boolean;
  addItem: (item: Omit<CartItem, "qty">) => void;
  updateQty: (productId: string, qty: number) => void;
  removeItem: (productId: string) => void;
  clearCart: () => void;
}

const STORAGE_KEY = "apoteksehat_cart_v1";
const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [isLoaded, setIsLoaded] = useState(false);

  // Muat keranjang dari localStorage setelah render di browser
  useEffect(() => {
    queueMicrotask(() => {
      try {
        const raw = window.localStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) {
            setItems(parsed);
          }
        }
      } catch {
        // Abaikan jika data localStorage rusak
      } finally {
        setIsLoaded(true);
      }
    });
  }, []);

  // Simpan setiap perubahan keranjang ke localStorage
  useEffect(() => {
    if (!isLoaded) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch {
      // Abaikan jika storage browser penuh / diblokir
    }
  }, [items, isLoaded]);

  const addItem = (product: Omit<CartItem, "qty">) => {
    if (product.stok <= 0) return;
    setItems((prev) => {
      const existing = prev.find((i) => i.product_id === product.product_id);
      if (existing) {
        const nextQty = Math.min(existing.qty + 1, product.stok);
        return prev.map((i) =>
          i.product_id === product.product_id
            ? { ...i, ...product, qty: nextQty }
            : i
        );
      }
      return [...prev, { ...product, qty: 1 }];
    });
  };

  const updateQty = (productId: string, qty: number) => {
    setItems((prev) => {
      if (qty <= 0) {
        return prev.filter((i) => i.product_id !== productId);
      }
      return prev.map((i) =>
        i.product_id === productId
          ? { ...i, qty: Math.min(qty, i.stok) }
          : i
      );
    });
  };

  const removeItem = (productId: string) => {
    setItems((prev) => prev.filter((i) => i.product_id !== productId));
  };

  const clearCart = () => {
    setItems([]);
  };

  const value = useMemo<CartContextValue>(() => {
    const totalItems = items.reduce((sum, i) => sum + i.qty, 0);
    const subtotal = items.reduce((sum, i) => sum + i.harga * i.qty, 0);
    const requiresPrescription = items.some((i) => i.perlu_resep);
    return {
      items,
      isLoaded,
      totalItems,
      subtotal,
      requiresPrescription,
      addItem,
      updateQty,
      removeItem,
      clearCart,
    };
  }, [items, isLoaded]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) {
    throw new Error("useCart harus dipakai di dalam CartProvider");
  }
  return ctx;
}