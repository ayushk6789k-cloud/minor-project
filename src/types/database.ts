export type UserRole = 'customer' | 'seller' | 'admin';

export type OrderStatus =
  | 'Pending'
  | 'Confirmed'
  | 'Processing'
  | 'Shipped'
  | 'Delivered'
  | 'Cancelled';

export type PaymentStatus = 'Pending' | 'Paid';

export type ApplicationStatus = 'Pending' | 'Approved' | 'Rejected';

export type ProductStatus = 'draft' | 'active' | 'inactive' | 'rejected' | 'out_of_stock';

export interface Profile {
  id: string;
  email: string;
  full_name: string;
  phone: string | null;
  avatar_url: string | null;
  role: UserRole;
  is_suspended: boolean;
  created_at: string;
  updated_at?: string;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  image_url: string | null;
  sort_order: number;
  is_active: boolean;
}

export interface SellerStore {
  id: string;
  owner_id: string;
  store_name: string;
  slug: string;
  craft_specialty: string;
  description: string;
  logo_url: string | null;
  city: string;
  state: string;
  phone?: string;
  is_verified: boolean;
  is_suspended: boolean;
  created_at?: string;
}

export interface SellerApplication {
  id: string;
  user_id: string;
  applicant_name: string;
  store_name: string;
  email: string;
  phone: string;
  craft_specialty: string;
  store_description: string;
  city: string;
  state: string;
  address: string;
  logo_url: string | null;
  portfolio_note: string | null;
  status: ApplicationStatus;
  admin_notes: string | null;
  created_at: string;
}

export interface ProductImage {
  id: string;
  product_id: string;
  image_url: string;
  alt_text: string | null;
  is_primary: boolean;
  sort_order: number;
}

export interface Product {
  id: string;
  store_id: string;
  seller_id: string;
  category_id: string;
  name: string;
  slug: string;
  description: string;
  materials: string | null;
  origin_city: string | null;
  price: number;
  stock_quantity: number;
  low_stock_threshold: number;
  status: ProductStatus;
  is_featured: boolean;
  average_rating: number;
  review_count: number;
  created_at: string;
  category?: { id: string; name: string; slug: string };
  store?: Pick<SellerStore, 'id' | 'store_name' | 'slug' | 'city' | 'state' | 'craft_specialty' | 'is_verified' | 'is_suspended'>;
  images?: ProductImage[];
}

export interface CartItem {
  id: string;
  product_id: string;
  quantity: number;
  product: Product;
}

export interface Address {
  id: string;
  user_id: string;
  label: string;
  recipient_name: string;
  phone: string;
  address_line1: string;
  address_line2: string | null;
  landmark: string | null;
  city: string;
  state: string;
  pincode: string;
  is_default: boolean;
}

export interface OrderItem {
  id: string;
  order_id: string;
  product_id: string | null;
  seller_id: string;
  store_id: string;
  store_name_snapshot: string;
  product_name_snapshot: string;
  product_image_snapshot: string | null;
  unit_price: number;
  quantity: number;
  line_total: number;
  fulfillment_status: OrderStatus;
  seller_notes: string | null;
  created_at: string;
}

export interface Order {
  id: string;
  order_number: string;
  customer_id: string;
  delivery_address_snapshot: {
    label: string;
    recipient_name: string;
    phone: string;
    address_line1: string;
    address_line2?: string | null;
    landmark?: string | null;
    city: string;
    state: string;
    pincode: string;
  };
  subtotal: number;
  delivery_charge: number;
  total_amount: number;
  payment_method: 'COD';
  payment_status: PaymentStatus;
  order_status: OrderStatus;
  customer_notes: string | null;
  created_at: string;
  order_items?: OrderItem[];
}

export interface Review {
  id: string;
  product_id: string;
  customer_id: string;
  order_id: string;
  rating: number;
  title: string | null;
  comment: string;
  is_visible: boolean;
  created_at: string;
  customer?: { full_name: string };
  product?: { name: string };
}

export interface AppNotification {
  id: string;
  user_id: string;
  type:
    | 'order_placed'
    | 'order_status'
    | 'seller_application'
    | 'seller_decision'
    | 'new_seller_order'
    | 'low_stock'
    | 'system';
  title: string;
  message: string;
  reference_id: string | null;
  is_read: boolean;
  created_at: string;
}

export type AppView =
  | 'home'
  | 'shop'
  | 'product'
  | 'artisans'
  | 'sell'
  | 'checkout'
  | 'account'
  | 'seller'
  | 'admin'
  | 'auth';
