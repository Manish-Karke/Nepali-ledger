export type Account = {
  id: string;
  ledgerId: string;
  name: string;
  normalizedName: string;
  phoneNumber: string | null;
  createdAt: number;
};