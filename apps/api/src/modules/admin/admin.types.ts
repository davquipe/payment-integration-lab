import type { OrderStatus } from '../../generated/prisma/client.js';

export interface AdminRecentOrder {
  id: string;
  status: OrderStatus;
  totalAmount: number;
  currency: string;
  createdAt: Date;
}

export interface AdminDashboard {
  currency: string;
  generatedAt: Date;

  orders: {
    total: number;
    byStatus: Record<OrderStatus, number>;
  };

  products: {
    total: number;
    active: number;
    inactive: number;
  };

  payments: {
    grossAmount: number;
    refundedAmount: number;
    netAmount: number;
    succeededCount: number;
    pendingCount: number;
  };

  recentOrders: AdminRecentOrder[];
}
