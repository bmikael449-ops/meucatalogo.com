export type Category = { id: string; name: string; slug: string; sort_order: number };
export type Product = {
  id: string; name: string; slug: string; description: string; price: number;
  compare_at_price?: number | null; image_url: string; images?: string[];
  category_id?: string | null; category?: Category | null; variants: string[];
  stock: number; featured: boolean; active: boolean;
};
export type Settings = {
  store_name: string; tagline: string; whatsapp: string; instagram: string;
  minimum_order: number; shipping_message: string; announcement: string;
};