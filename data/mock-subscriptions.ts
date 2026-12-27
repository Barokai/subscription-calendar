import { Subscription } from '@/lib/subscriptions';
import { Income } from '@/lib/incomes';
import { CreditCard } from '@/lib/credit-cards';
import { CardPurchase } from '@/lib/card-purchases';
import type { SpendingLimit } from '@/lib/spending-limits';
import { toIsoDate } from '@/lib/frequency-utils';

const NOW = new Date().toISOString();

export const mockSubscriptions: Subscription[] = [
  {
    id: 'mock-1',
    userId: 'demo',
    name: 'Netflix',
    amount: 4.33,
    currency: '€',
    frequency: 'monthly',
    paymentMethod: 'credit_card',
    creditCardId: 'card-1',
    dayOfMonth: 7,
    color: null,
    category: 'Entertainment',
    startDate: '2021-01-01',
    endDate: null,
    createdAt: NOW,
    updatedAt: NOW,
  },
  {
    id: 'mock-2',
    userId: 'demo',
    name: 'Spotify',
    amount: 9.99,
    currency: '€',
    frequency: 'monthly',
    paymentMethod: 'credit_card',
    creditCardId: 'card-2',
    dayOfMonth: 12,
    color: null,
    category: 'Entertainment',
    startDate: '2022-03-15',
    endDate: null,
    createdAt: NOW,
    updatedAt: NOW,
  },
  {
    id: 'mock-3',
    userId: 'demo',
    name: 'Amazon Prime',
    amount: 95.88,
    currency: '€',
    frequency: 'yearly',
    paymentMethod: 'bank',
    creditCardId: null,
    dayOfMonth: 30,
    color: null,
    category: 'Shopping',
    startDate: '2021-11-20',
    endDate: null,
    createdAt: NOW,
    updatedAt: NOW,
  },
  {
    id: 'mock-4',
    userId: 'demo',
    name: 'LinkedIn',
    amount: 29.99,
    currency: '€',
    frequency: 'monthly',
    paymentMethod: 'bank',
    creditCardId: null,
    dayOfMonth: 24,
    color: null,
    category: 'Productivity',
    startDate: '2023-05-01',
    endDate: '2023-11-01',
    createdAt: NOW,
    updatedAt: NOW,
  },
  {
    id: 'mock-5',
    userId: 'demo',
    name: 'Disney+',
    amount: 89.90,
    currency: '€',
    frequency: 'yearly',
    paymentMethod: 'bank',
    creditCardId: null,
    dayOfMonth: 7,
    color: null,
    category: 'Entertainment',
    startDate: '2022-07-12',
    endDate: null,
    createdAt: NOW,
    updatedAt: NOW,
  },
  {
    id: 'mock-6',
    userId: 'demo',
    name: 'Fitti',
    amount: 60.66,
    currency: '€',
    frequency: 'quarterly',
    paymentMethod: 'bank',
    creditCardId: null,
    dayOfMonth: 12,
    color: '#BADA55',
    category: 'Health & Fitness',
    startDate: '2024-12-12',
    endDate: null,
    createdAt: NOW,
    updatedAt: NOW,
  },
  {
    id: 'mock-insurance',
    userId: 'demo',
    name: 'Health insurance Careplus',
    amount: 48,
    currency: '€',
    frequency: 'monthly',
    paymentMethod: 'bank',
    creditCardId: null,
    dayOfMonth: 1,
    color: null,
    category: 'Insurance',
    startDate: '2024-01-01',
    endDate: null,
    createdAt: NOW,
    updatedAt: NOW,
  },
];

export const mockIncomes: Income[] = [
  {
    id: 'income-1',
    userId: 'demo',
    name: 'Salary',
    amount: 3200,
    currency: 'EUR',
    frequency: 'monthly',
    dayOfMonth: 25,
    startDate: '2023-01-01',
    endDate: null,
    createdAt: NOW,
    updatedAt: NOW,
  },
  {
    id: 'income-2',
    userId: 'demo',
    name: 'Freelance',
    amount: 500,
    currency: 'EUR',
    frequency: 'monthly',
    dayOfMonth: 1,
    startDate: '2024-01-01',
    endDate: null,
    createdAt: NOW,
    updatedAt: NOW,
  },
  {
    id: 'income-3',
    userId: 'demo',
    name: 'Bonus',
    amount: 1500,
    currency: 'EUR',
    frequency: 'biannually',
    dayOfMonth: 15,
    startDate: '2024-06-01',
    endDate: null,
    createdAt: NOW,
    updatedAt: NOW,
  },
];

export const mockCreditCards: CreditCard[] = [
  {
    id: 'card-1',
    userId: 'demo',
    name: 'Visa Classic',
    statementDay: 25,
    dueDay: 5,
    createdAt: NOW,
    updatedAt: NOW,
  },
  {
    id: 'card-2',
    userId: 'demo',
    name: 'Mastercard Gold',
    statementDay: 15,
    dueDay: 28,
    createdAt: NOW,
    updatedAt: NOW,
  },
];

/** Day in the current month (0) or one of the previous months (-1, …), so that the demo always shows purchases. */
function demoDate(monthOffset: number, day: number): string {
  const month = new Date(new Date().getFullYear(), new Date().getMonth() + monthOffset, 1);
  return toIsoDate(month.getFullYear(), month.getMonth(), day);
}

const demoPurchases: [creditCardId: string | null, purchaseDate: string, description: string, amount: number][] = [
  ['card-1', demoDate(-1, 27), 'Supermarket', 54.2],
  ['card-1', demoDate(0, 3), 'Bookshop', 23.9],
  ['card-1', demoDate(0, 9), 'Restaurant', 41.5],
  ['card-1', demoDate(0, 9), 'Pharmacy', 12.35],
  ['card-1', demoDate(0, 14), 'Bookshop refund', -8.95],
  ['card-2', demoDate(0, 9), 'Fuel station', 61.1],
  ['card-2', demoDate(0, 18), 'Train ticket', 29.9],
  ['card-2', demoDate(0, 5), 'Amazon', 84.9],
  ['card-2', demoDate(0, 12), 'Amazon refund', -25],
  [null, demoDate(0, 6), 'Amazon', 32.5],
  [null, demoDate(0, 4), 'Dr. Miller', 120],
  [null, demoDate(0, 8), 'Alex Example · Concert tickets', 45],
  [null, demoDate(0, 15), 'Primary school · Class trip', 28],
  ['card-1', demoDate(0, 16), 'Example Corner 12', 24.5],
  [null, demoDate(0, 11), 'Statutory health insurance', -45],
  [null, demoDate(0, 19), 'Careplus health insurance', -75],
];

export const mockCardPurchases: CardPurchase[] = demoPurchases.map(
  ([creditCardId, purchaseDate, description, amount], i) => ({
    id: `purchase-${i + 1}`,
    userId: 'demo',
    creditCardId,
    purchaseDate,
    description,
    amount,
    currency: 'EUR',
    category: null,
    createdAt: NOW,
    updatedAt: NOW,
  })
);

const demoLimits: Pick<SpendingLimit, 'kind' | 'target' | 'amount'>[] = [
  { kind: 'shop', target: 'Amazon', amount: 80 },
  { kind: 'category', target: 'transport', amount: 100 },
  { kind: 'category', target: 'restaurants', amount: 150 },
];

export const mockSpendingLimits: SpendingLimit[] = demoLimits.map((limit, i) => ({
  ...limit,
  id: `limit-${i + 1}`,
  userId: 'demo',
  createdAt: NOW,
  updatedAt: NOW,
}));
