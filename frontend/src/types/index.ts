export type UserRole = 'CUSTOMER' | 'RESTAURANT' | 'ADMIN';

export type OrderStatus =
  | 'PLACED'
  | 'CONFIRMED'
  | 'PREPARING'
  | 'READY_FOR_PICKUP'
  | 'PICKED_UP'
  | 'OUT_FOR_DELIVERY'
  | 'DELIVERED'
  | 'CANCELLED';

export interface User {
  id: number;
  email: string;
  full_name: string;
  phone?: string | null;
  role: UserRole;
  is_active: boolean;
  customer_id?: number | null;
  default_address?: string | null;
  restaurant_id?: number | null;
  restaurant_name?: string | null;
  created_at: string;
}

export interface TokenResponse {
  access_token: string;
  token_type: string;
  user: User;
}

export interface RegisterPayload {
  email: string;
  password: string;
  full_name: string;
  phone?: string;
  role: 'CUSTOMER' | 'RESTAURANT';
  default_address?: string;
  restaurant_name?: string;
  restaurant_cuisine?: string;
  restaurant_address?: string;
}

export interface RestaurantSummary {
  id: number;
  name: string;
  description?: string | null;
  cuisine_type: string;
  address: string;
  phone?: string | null;
  image_url?: string | null;
  rating: string | number;
  estimated_prep_minutes: number;
  delivery_fee: string | number;
  is_open: boolean;
}

export interface MenuItem {
  id: number;
  restaurant_id: number;
  category_id?: number | null;
  category_name?: string | null;
  name: string;
  description?: string | null;
  price: string | number;
  image_url?: string | null;
  is_available: boolean;
  is_vegetarian: boolean;
}

export interface MenuCategory {
  id: number;
  name: string;
  display_order: number;
  items: MenuItem[];
}

export interface RestaurantMenuResponse {
  restaurant: RestaurantSummary;
  categories: MenuCategory[];
  items: MenuItem[];
}

export interface OrderItemRead {
  id: number;
  menu_item_id: number;
  item_name_snapshot: string;
  unit_price_snapshot: string | number;
  quantity: number;
  line_total: string | number;
}

export interface OrderStatusHistory {
  id: number;
  order_id: number;
  from_status?: OrderStatus | null;
  to_status: OrderStatus;
  changed_by_user_id?: number | null;
  changed_by_name?: string | null;
  changed_by_role: string;
  note?: string | null;
  created_at: string;
}

export interface OrderCustomerSummary {
  id: number;
  full_name: string;
  email: string;
  phone?: string | null;
}

export interface OrderRestaurantSummary {
  id: number;
  name: string;
  cuisine_type: string;
  address: string;
  phone?: string | null;
  image_url?: string | null;
}

export interface Order {
  id: number;
  order_number: string;
  customer_id: number;
  restaurant_id: number;
  status: OrderStatus;
  subtotal_amount: string | number;
  delivery_fee: string | number;
  tax_amount: string | number;
  total_amount: string | number;
  delivery_address: string;
  customer_notes?: string | null;
  cancellation_reason?: string | null;
  estimated_delivery_at?: string | null;
  version: number;
  created_at: string;
  updated_at: string;
  customer?: OrderCustomerSummary | null;
  restaurant?: OrderRestaurantSummary | null;
  items: OrderItemRead[];
  allowed_next_statuses: OrderStatus[];
  can_cancel: boolean;
  is_terminal: boolean;
}

export interface OrderDetail extends Order {
  status_history: OrderStatusHistory[];
}

export interface CreateOrderPayload {
  restaurant_id: number;
  delivery_address: string;
  customer_notes?: string;
  items: { menu_item_id: number; quantity: number }[];
}

export interface StatusCountItem {
  status: OrderStatus;
  label: string;
  count: number;
}

export interface RestaurantPerformanceItem {
  restaurant_id: number;
  restaurant_name: string;
  order_count: number;
  delivered_count: number;
  revenue: string | number;
}

export interface DailyOrderMetric {
  date: string;
  orders: number;
  delivered: number;
  cancelled: number;
  revenue: string | number;
}

export interface AdminDashboardResponse {
  total_orders: number;
  active_orders: number;
  delivered_orders: number;
  cancelled_orders: number;
  total_customers: number;
  total_restaurants: number;
  gross_revenue: string | number;
  average_order_value: string | number;
  completion_rate: number;
  status_distribution: StatusCountItem[];
  recent_orders: Order[];
}

export interface AdminStatisticsResponse {
  status_distribution: StatusCountItem[];
  restaurant_performance: RestaurantPerformanceItem[];
  daily_metrics: DailyOrderMetric[];
  cancellation_rate: number;
  active_rate: number;
  delivery_rate: number;
}

export interface CartItem {
  menuItem: MenuItem;
  quantity: number;
}

