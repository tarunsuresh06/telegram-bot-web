import "server-only";

import { backendShop } from "@/lib/backend-client";
import type { UpiAccount, UpiUsage } from "./types";

export const listUpiAccounts = () => backendShop<UpiAccount[]>("upi");
export const listUpiUsage = () => backendShop<UpiUsage[]>("upi/usage");
export const getUpiAccount = (id: number) => backendShop<UpiAccount | null>(`upi/${id}`);

type UpiInput = {
  upiId: string;
  dailyPaymentLimit: number | null;
  isActive: boolean;
  qrPath?: string | null;
};

export function saveUpiAccount(data: UpiInput, actor: number, id?: number) {
  return id === undefined
    ? backendShop<UpiAccount>("upi", "POST", actor, data)
    : backendShop<UpiAccount>(`upi/${id}`, "PUT", actor, data);
}

export const clearUpiQr = (id: number, actor: number) => backendShop<void>(`upi/${id}/qr`, "DELETE", actor);
export const deleteUpiAccount = (id: number, actor: number) => backendShop<UpiAccount>(`upi/${id}`, "DELETE", actor);
