// The shapes the old Python repository returned, with 0/1 flags as booleans.

export type User = {
  telegramId: number;
  username: string | null;
  firstName: string | null;
  lastName: string | null;
};

export type Settings = {
  welcomeMessage: string;
  shortInfo: string;
  upiId: string;
  upiQrPath: string | null;
};

export type Plan = {
  id: number;
  name: string;
  description: string;
  priceInr: number;
  groupChatId: number | null;
  isActive: boolean;
  sortOrder: number;
};

export type Group = {
  id: number;
  chatId: number;
  title: string;
  lastInviteLink: string | null;
  lastInviteExpiresAt: string | null;
  botStatus: string | null;
};

export type ProofImage = { id: number; filePath: string; sortOrder: number };

export type StaffAccount = { id: number; username: string; createdAt: string };

export type UpiAccount = {
  id: number;
  upiId: string;
  qrPath: string | null;
  dailyPaymentLimit: number | null;
  isActive: boolean;
  sortOrder: number;
};

export type UpiUsage = { account: UpiAccount; usedIn24h: number };

export type SupportCategory = {
  id: number;
  name: string;
  sortOrder: number;
  isActive: boolean;
  ticketCount: number;
};

export type Ticket = {
  id: number;
  userId: number;
  categoryId: number;
  categoryName: string;
  status: string;
  createdAt: string;
  closedAt: string | null;
  lastUserMessageAt: string;
  updatedAt: string;
  pendingNotice: string | null;
};

export type TicketMessage = {
  id: number;
  ticketId: number;
  sender: string;
  message: string;
  createdAt: string;
  staffLabel: string | null;
  deliveredAt: string | null;
};
