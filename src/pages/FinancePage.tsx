import React, { useMemo, useState } from 'react';
import { addMonths, format, isSameDay, parseISO, subDays, subMonths } from 'date-fns';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from 'recharts';
import {
  Plus,
  Trash2,
  TrendingUp,
  TrendingDown,
  PiggyBank,
  Wallet,
  ChevronLeft,
  ChevronRight,
  Edit3,
  Search,
  Check,
  UtensilsCrossed,
  Bus,
  ShoppingBag,
  Receipt,
  GraduationCap,
  HeartPulse,
  Film,
  Home,
  Briefcase,
  Sparkles,
  RotateCcw,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { formatCurrency, getTodayISO } from '../utils/format';
import { Modal } from '../components/ui/Modal';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import type { Budget, SavingsGoal, Transaction, TransactionType } from '../types';
import { cn } from '../utils/cn';
import { PageHeroBanner } from '../components/ui/PageHeroBanner';

const EXPENSE_CATEGORIES = [
  'Food & Dining',
  'Transport / Commute',
  'Shopping',
  'Bills & Subscriptions',
  'College / Learning',
  'Health',
  'Entertainment',
  'Rent / Stay',
  'Other',
];

const INCOME_CATEGORIES = [
  'Salary / Stipend',
  'Pocket Money / Allowance',
  'Freelance',
  'Refund',
  'Other',
];

const PAYMENT_METHODS = ['UPI', 'Cash', 'Card', 'Bank Transfer'];

function getTxVisual(category: string, type: TransactionType): {
  Icon: React.ComponentType<{ className?: string }>;
  bg: string;
  fg: string;
} {
  const c = category.toLowerCase();
  if (type === 'income') {
    if (c.includes('refund')) return { Icon: RotateCcw, bg: '#E7EFE8', fg: '#3C5541' };
    if (c.includes('freelance')) return { Icon: Sparkles, bg: '#E7EFE8', fg: '#3C5541' };
    return { Icon: Briefcase, bg: '#E7EFE8', fg: '#3C5541' };
  }
  if (c.includes('food') || c.includes('dining')) return { Icon: UtensilsCrossed, bg: '#F8E8E2', fg: '#B84D32' };
  if (c.includes('transport') || c.includes('commute')) return { Icon: Bus, bg: '#E7EEF2', fg: '#4D6B7D' };
  if (c.includes('shop')) return { Icon: ShoppingBag, bg: '#F5ECE4', fg: '#9C623D' };
  if (c.includes('bill') || c.includes('sub')) return { Icon: Receipt, bg: '#F0EBF1', fg: '#6F5870' };
  if (c.includes('college') || c.includes('learn')) return { Icon: GraduationCap, bg: '#E8EEF0', fg: '#4B6677' };
  if (c.includes('health')) return { Icon: HeartPulse, bg: '#F6E7EA', fg: '#9C4A58' };
  if (c.includes('entertain') || c.includes('movie')) return { Icon: Film, bg: '#F7EEDB', fg: '#9C6E21' };
  if (c.includes('rent') || c.includes('stay') || c.includes('home')) return { Icon: Home, bg: '#ECEAE3', fg: '#5E594D' };
  return { Icon: Wallet, bg: '#EFE7DA', fg: '#5E594D' };
}

function formatTxDateHeader(dateISO: string): string {
  try {
    const parsed = parseISO(dateISO);
    const today = new Date();
    if (isSameDay(parsed, today)) return `Today · ${format(parsed, 'MMM d')}`;
    if (isSameDay(parsed, subDays(today, 1))) return `Yesterday · ${format(parsed, 'MMM d')}`;
    return format(parsed, 'EEE, MMM d');
  } catch {
    return dateISO;
  }
}

const CHART_COLORS = [
  '#C94F32',
  '#5C7B8E',
  '#54745A',
  '#C89332',
  '#7D687A',
  '#8E735B',
  '#4A6E80',
  '#B85D43',
  '#6E8A72',
];

export const FinancePage: React.FC = () => {
  const {
    state,
    addTransaction,
    updateTransaction,
    deleteTransaction,
    upsertBudget,
    deleteBudget,
    addSavingsGoal,
    updateSavingsGoal,
    deleteSavingsGoal,
    notify,
  } = useApp();
  const currency = state.profile.currency;

  // Month switcher state
  const [selectedMonth, setSelectedMonth] = useState<Date>(() => new Date());
  const selectedMonthKey = format(selectedMonth, 'yyyy-MM');
  const [confirmDelete, setConfirmDelete] = useState<{
    kind: 'budget' | 'goal' | 'tx';
    id: string;
    label: string;
    closeModal?: boolean;
  } | null>(null);

  // Transaction create / edit modal state
  const [txModal, setTxModal] = useState(false);
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [txType, setTxType] = useState<TransactionType>('expense');
  const [txTitle, setTxTitle] = useState('');
  const [txAmount, setTxAmount] = useState('');
  const [txCategory, setTxCategory] = useState(EXPENSE_CATEGORIES[0]);
  const [txDate, setTxDate] = useState(getTodayISO());
  const [txMethod, setTxMethod] = useState('UPI');
  const [txNotes, setTxNotes] = useState('');
  const [txRecurring, setTxRecurring] = useState(false);

  // Budget create / edit modal state
  const [budgetModal, setBudgetModal] = useState(false);
  const [bdgCategory, setBdgCategory] = useState(EXPENSE_CATEGORIES[0]);
  const [bdgLimit, setBdgLimit] = useState('');

  // Savings goal create / edit modal state
  const [savingsModal, setSavingsModal] = useState(false);
  const [editingGoal, setEditingGoal] = useState<SavingsGoal | null>(null);
  const [sgTitle, setSgTitle] = useState('');
  const [sgTarget, setSgTarget] = useState('');
  const [sgCurrent, setSgCurrent] = useState('');

  // Inline custom contribution popover state per savings goal
  const [fundingGoalId, setFundingGoalId] = useState<string | null>(null);
  const [fundAmount, setFundAmount] = useState('');
  const [fundMode, setFundMode] = useState<'add' | 'withdraw'>('add');

  // Transaction filters
  const [filterType, setFilterType] = useState<'all' | 'income' | 'expense'>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Filter transactions strictly to the selected month
  const monthTransactions = useMemo(
    () => state.transactions.filter((t) => t.date.startsWith(selectedMonthKey)),
    [state.transactions, selectedMonthKey]
  );

  const summary = useMemo(() => {
    const income = monthTransactions.filter((t) => t.type === 'income').reduce((s, t) => s + t.amount, 0);
    const expense = monthTransactions.filter((t) => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
    const totalBudget = state.budgets.reduce((s, b) => s + b.limit, 0);
    return {
      income,
      expense,
      net: income - expense,
      totalBudget,
      budgetLeft: totalBudget - expense,
    };
  }, [monthTransactions, state.budgets]);

  const spendingByCategory = useMemo(() => {
    const map: Record<string, number> = {};
    monthTransactions
      .filter((t) => t.type === 'expense')
      .forEach((t) => {
        map[t.category] = (map[t.category] || 0) + t.amount;
      });
    return Object.entries(map)
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value);
  }, [monthTransactions]);

  const filteredTransactions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return monthTransactions
      .filter((t) => {
        if (filterType !== 'all' && t.type !== filterType) return false;
        if (
          q &&
          !t.title.toLowerCase().includes(q) &&
          !t.category.toLowerCase().includes(q) &&
          !t.paymentMethod.toLowerCase().includes(q)
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [monthTransactions, filterType, searchQuery]);

  const groupedTransactions = useMemo(() => {
    const groups: { dateISO: string; label: string; net: number; items: Transaction[] }[] = [];
    filteredTransactions.forEach((tx) => {
      const signed = tx.type === 'income' ? tx.amount : -tx.amount;
      const last = groups[groups.length - 1];
      if (last && last.dateISO === tx.date) {
        last.items.push(tx);
        last.net += signed;
      } else {
        groups.push({
          dateISO: tx.date,
          label: formatTxDateHeader(tx.date),
          net: signed,
          items: [tx],
        });
      }
    });
    return groups;
  }, [filteredTransactions]);

  // Helpers to open modals
  const openCreateTx = () => {
    setEditingTx(null);
    setTxType('expense');
    setTxTitle('');
    setTxAmount('');
    setTxCategory(EXPENSE_CATEGORIES[0]);
    const today = getTodayISO();
    setTxDate(today.startsWith(selectedMonthKey) ? today : `${selectedMonthKey}-01`);
    setTxMethod('UPI');
    setTxNotes('');
    setTxRecurring(false);
    setTxModal(true);
  };

  const openEditTx = (tx: Transaction) => {
    setEditingTx(tx);
    setTxType(tx.type);
    setTxTitle(tx.title);
    setTxAmount(String(tx.amount));
    setTxCategory(tx.category);
    setTxDate(tx.date);
    setTxMethod(tx.paymentMethod);
    setTxNotes(tx.notes || '');
    setTxRecurring(Boolean(tx.recurring));
    setTxModal(true);
  };

  const handleSaveTx = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = parseFloat(txAmount);
    if (!txTitle.trim() || !Number.isFinite(amt) || amt <= 0) return;
    const payload = {
      title: txTitle.trim(),
      type: txType,
      amount: amt,
      category: txCategory,
      date: txDate,
      paymentMethod: txMethod,
      notes: txNotes.trim() || undefined,
      recurring: txRecurring,
    };
    if (editingTx) {
      updateTransaction(editingTx.id, payload);
      notify('Transaction updated');
    } else {
      addTransaction(payload);
    }
    setTxModal(false);
    setEditingTx(null);
  };

  const openEditBudget = (b: Budget) => {
    setBdgCategory(b.category);
    setBdgLimit(String(b.limit));
    setBudgetModal(true);
  };

  const openCreateGoal = () => {
    setEditingGoal(null);
    setSgTitle('');
    setSgTarget('');
    setSgCurrent('');
    setSavingsModal(true);
  };

  const openEditGoal = (sg: SavingsGoal) => {
    setEditingGoal(sg);
    setSgTitle(sg.title);
    setSgTarget(String(sg.targetAmount));
    setSgCurrent(String(sg.currentAmount));
    setSavingsModal(true);
  };

  const handleSaveGoal = (e: React.FormEvent) => {
    e.preventDefault();
    const tgt = parseFloat(sgTarget);
    const cur = parseFloat(sgCurrent || '0');
    if (!sgTitle.trim() || !Number.isFinite(tgt) || tgt <= 0) return;
    const safeCur = Number.isFinite(cur) && cur >= 0 ? cur : 0;
    if (editingGoal) {
      updateSavingsGoal(editingGoal.id, {
        title: sgTitle.trim(),
        targetAmount: tgt,
        currentAmount: safeCur,
      });
      notify('Savings goal updated');
    } else {
      addSavingsGoal({
        title: sgTitle.trim(),
        targetAmount: tgt,
        currentAmount: safeCur,
        targetDate: getTodayISO(),
        color: '#5C7B8E',
      });
    }
    setSavingsModal(false);
    setEditingGoal(null);
  };

  const handleApplyFunds = (sg: SavingsGoal, e: React.FormEvent) => {
    e.preventDefault();
    const amt = parseFloat(fundAmount);
    if (!Number.isFinite(amt) || amt <= 0) return;
    const nextAmount =
      fundMode === 'add' ? sg.currentAmount + amt : Math.max(0, sg.currentAmount - amt);
    updateSavingsGoal(sg.id, { currentAmount: nextAmount });
    notify(
      fundMode === 'add' ? 'Funds added' : 'Funds withdrawn',
      `${sg.title}: ${formatCurrency(nextAmount, currency)}`
    );
    setFundingGoalId(null);
    setFundAmount('');
  };

  const isCurrentMonth = format(new Date(), 'yyyy-MM') === selectedMonthKey;

  return (
    <div className="min-h-screen paper-texture p-5 sm:p-8 lg:p-10 space-y-6">
      <PageHeroBanner
        eyebrow={`Mindful Stewardship · ${currency}`}
        title="Finance"
        scriptLine="Spend with intention, sleep with peace."
        imageSrc="/images/events-poppy.jpg"
        accentColor="#C94F32"
        actions={
          <div className="flex flex-wrap gap-2.5">
            <button
              onClick={() => {
                setBdgCategory(EXPENSE_CATEGORIES[0]);
                setBdgLimit('');
                setBudgetModal(true);
              }}
              className="px-4 py-2 rounded-full text-xs font-medium border border-[#292A24]/18 bg-[#FBF5EA]/95 hover:bg-[#EAD7BC]/40 shadow-sm"
            >
              Set Budget
            </button>
            <button
              onClick={openCreateGoal}
              className="px-4 py-2 rounded-full text-xs font-medium border border-[#292A24]/18 bg-[#FBF5EA]/95 hover:bg-[#EAD7BC]/40 shadow-sm"
            >
              + Savings Goal
            </button>
            <button
              onClick={openCreateTx}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#C94F32] text-[#FBF5EA] text-sm font-medium hover:bg-[#AE4127] shadow-sm"
            >
              <Plus className="w-4 h-4" /> Log Transaction
            </button>
          </div>
        }
      />

      {/* Month Switcher Bar (matching Calendar header style) */}
      <div className="flex flex-wrap items-center justify-between gap-3 editorial-panel px-5 py-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setSelectedMonth((d) => subMonths(d, 1))}
            className="p-1.5 rounded-full hover:bg-[#292A24]/8"
            aria-label="Previous month"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <h2 className="font-editorial text-xl sm:text-2xl font-semibold min-w-[180px] text-center">
            {format(selectedMonth, 'MMMM yyyy')}
          </h2>
          <button
            type="button"
            onClick={() => setSelectedMonth((d) => addMonths(d, 1))}
            className="p-1.5 rounded-full hover:bg-[#292A24]/8"
            aria-label="Next month"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>
        {!isCurrentMonth && (
          <button
            type="button"
            onClick={() => setSelectedMonth(new Date())}
            className="px-3.5 py-1.5 rounded-full text-xs font-medium border border-[#292A24]/16 hover:bg-[#EAD7BC]/60"
          >
            This Month
          </button>
        )}
      </div>

      {/* Summary KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="editorial-panel p-5">
          <div className="flex items-center justify-between text-xs text-[#5E594D] mb-2">
            <span>Total Income</span>
            <TrendingUp className="w-4 h-4 text-[#54745A]" />
          </div>
          <p className="font-editorial text-3xl font-bold text-[#292A24] tabular-nums">
            {formatCurrency(summary.income, currency)}
          </p>
        </div>

        <div className="editorial-panel p-5">
          <div className="flex items-center justify-between text-xs text-[#5E594D] mb-2">
            <span>Total Expenses</span>
            <TrendingDown className="w-4 h-4 text-[#C94F32]" />
          </div>
          <p className="font-editorial text-3xl font-bold text-[#292A24] tabular-nums">
            {formatCurrency(summary.expense, currency)}
          </p>
        </div>

        <div className="editorial-panel p-5">
          <div className="flex items-center justify-between text-xs text-[#5E594D] mb-2">
            <span>Net Balance</span>
            <Wallet className="w-4 h-4 text-[#5C7B8E]" />
          </div>
          <p
            className={cn(
              'font-editorial text-3xl font-bold tabular-nums',
              summary.net >= 0 ? 'text-[#3C5541]' : 'text-[#C94F32]'
            )}
          >
            {formatCurrency(summary.net, currency)}
          </p>
        </div>

        <div className="editorial-panel-warm p-5">
          <div className="flex items-center justify-between text-xs text-[#5E594D] mb-2">
            <span>Budget Left</span>
            <PiggyBank className="w-4 h-4 text-[#C94F32]" />
          </div>
          <p
            className={cn(
              'font-editorial text-3xl font-bold tabular-nums',
              summary.totalBudget > 0 && summary.budgetLeft < 0 ? 'text-[#C94F32]' : 'text-[#292A24]'
            )}
          >
            {summary.totalBudget > 0
              ? formatCurrency(Math.max(0, summary.budgetLeft), currency)
              : formatCurrency(0, currency)}
          </p>
          <p className="text-[11px] text-[#7E786B] mt-1 tabular-nums">
            {summary.totalBudget > 0
              ? summary.budgetLeft < 0
                ? `${formatCurrency(Math.abs(summary.budgetLeft), currency)} over ${formatCurrency(summary.totalBudget, currency)}`
                : `of ${formatCurrency(summary.totalBudget, currency)} budgeted`
              : 'No monthly budget set yet'}
          </p>
        </div>
      </div>

      {/* Spending Breakdown Chart + Category Budgets */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-5 editorial-panel p-6">
          <h2 className="font-editorial text-2xl font-semibold mb-4">Spending Breakdown</h2>
          {spendingByCategory.length === 0 ? (
            <div className="h-56 flex items-center justify-center text-center">
              <p className="font-script text-[20px] text-[#7E786B]">
                No expenses recorded this month — enjoy the quiet.
              </p>
            </div>
          ) : (
            <>
              <div className="relative h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={spendingByCategory}
                      dataKey="value"
                      nameKey="name"
                      innerRadius={60}
                      outerRadius={88}
                      paddingAngle={3}
                    >
                      {spendingByCategory.map((_, i) => (
                        <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(v: number) => formatCurrency(v, currency)}
                      contentStyle={{
                        background: '#FBF5EA',
                        border: '1px solid rgba(41,42,36,0.15)',
                        borderRadius: 12,
                        fontSize: 12,
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
                {/* Center Total Spent */}
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                  <span className="text-[10px] uppercase tracking-wider text-[#7E786B]">
                    Total Spent
                  </span>
                  <span className="font-editorial text-xl font-bold text-[#292A24] tabular-nums leading-tight mt-0.5">
                    {formatCurrency(summary.expense, currency)}
                  </span>
                </div>
              </div>

              <div className="space-y-1.5 mt-4">
                {spendingByCategory.map((item, i) => {
                  const pct =
                    summary.expense > 0 ? Math.round((item.value / summary.expense) * 100) : 0;
                  return (
                    <div
                      key={item.name}
                      className="flex items-center justify-between text-xs text-[#5E594D]"
                    >
                      <span className="inline-flex items-center gap-2 truncate">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: CHART_COLORS[i % CHART_COLORS.length] }}
                        />
                        <span className="truncate">{item.name}</span>
                      </span>
                      <span className="tabular-nums shrink-0 ml-2 text-[#292A24]">
                        {formatCurrency(item.value, currency)}{' '}
                        <span className="text-[#7E786B]">({pct}%)</span>
                      </span>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>

        <div className="lg:col-span-7 editorial-panel p-6 space-y-4">
          <h2 className="font-editorial text-2xl font-semibold">Category Budgets</h2>
          <div className="space-y-4">
            {state.budgets.length === 0 && (
              <p className="font-script text-[19px] text-[#7E786B] py-4">
                No category budgets yet — set a gentle limit to start.
              </p>
            )}
            {state.budgets.map((b) => {
              const spent = monthTransactions
                .filter((t) => t.type === 'expense' && t.category === b.category)
                .reduce((s, t) => s + t.amount, 0);
              const rawPct = Math.round((spent / Math.max(1, b.limit)) * 100);
              const barWidth = Math.min(100, rawPct);
              const barColor =
                rawPct >= 100 ? '#C94F32' : rawPct >= 75 ? '#C89332' : '#54745A';
              const isOver = rawPct >= 100;

              return (
                <div key={b.id} className="group">
                  <div className="flex items-center justify-between gap-2 text-xs mb-1.5">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="font-medium text-[#292A24] truncate">{b.category}</span>
                      {isOver && (
                        <span className="rounded-full bg-[#C94F32]/12 px-2 py-0.5 text-[10px] font-medium text-[#C94F32]">
                          Over budget
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span
                        className={cn(
                          'tabular-nums',
                          isOver ? 'text-[#C94F32] font-medium' : 'text-[#5E594D]'
                        )}
                      >
                        {formatCurrency(spent, currency)} / {formatCurrency(b.limit, currency)} ({rawPct}%)
                      </span>
                      <div className="flex items-center gap-1 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
                        <button
                          type="button"
                          onClick={() => openEditBudget(b)}
                          className="p-1 rounded-full text-[#7E786B] hover:text-[#292A24] hover:bg-[#292A24]/6"
                          aria-label={`Edit ${b.category} budget`}
                        >
                          <Edit3 className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDelete({ kind: 'budget', id: b.id, label: `${b.category} budget` })}
                          className="p-1 rounded-full text-[#7E786B] hover:text-[#D94B37] hover:bg-[#D94B37]/8"
                          aria-label={`Delete ${b.category} budget`}
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  </div>
                  <div className="h-2 rounded-full bg-[#EAD7BC]/75 overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{ width: `${barWidth}%`, backgroundColor: barColor }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Savings Goals (visible across all months) */}
      {state.savingsGoals.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-baseline justify-between">
            <h2 className="font-editorial text-2xl font-semibold text-[#292A24]">Savings Goals</h2>
            <span className="text-[11px] text-[#7E786B]">Ongoing across all months</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {state.savingsGoals.map((sg) => {
              const reached = sg.currentAmount >= sg.targetAmount;
              const barPct = Math.min(
                100,
                Math.round((sg.currentAmount / Math.max(1, sg.targetAmount)) * 100)
              );
              const isFunding = fundingGoalId === sg.id;

              return (
                <div key={sg.id} className="group editorial-panel p-5 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="font-editorial text-xl font-semibold truncate">{sg.title}</h3>
                        {reached && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-[#E7EFE8] px-2 py-0.5 text-[10px] font-medium text-[#3C5541]">
                            <Check className="w-3 h-3" /> Goal Reached
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-[#7E786B] tabular-nums mt-0.5">
                        {formatCurrency(sg.currentAmount, currency)} of{' '}
                        {formatCurrency(sg.targetAmount, currency)}
                      </p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <span className="text-xs font-semibold text-[#292A24] tabular-nums mr-1">
                        {barPct}%
                      </span>
                      <div className="flex items-center gap-0.5 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
                        <button
                          type="button"
                          onClick={() => openEditGoal(sg)}
                          className="p-1 rounded-full text-[#7E786B] hover:text-[#292A24] hover:bg-[#292A24]/6"
                          aria-label={`Edit ${sg.title}`}
                        >
                          <Edit3 className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDelete({ kind: 'goal', id: sg.id, label: sg.title })}
                          className="p-1 rounded-full text-[#7E786B] hover:text-[#D94B37] hover:bg-[#D94B37]/8"
                          aria-label={`Delete ${sg.title}`}
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="h-2 rounded-full bg-[#EAD7BC] overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${barPct}%`,
                        backgroundColor: reached ? '#54745A' : sg.color || '#5C7B8E',
                      }}
                    />
                  </div>

                  {!isFunding ? (
                    <div className="flex items-center gap-3">
                      {!reached && (
                        <button
                          type="button"
                          onClick={() => {
                            setFundingGoalId(sg.id);
                            setFundMode('add');
                            setFundAmount('');
                          }}
                          className="text-[11.5px] font-medium text-[#C94F32] hover:underline"
                        >
                          + Add Funds
                        </button>
                      )}
                      {sg.currentAmount > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            setFundingGoalId(sg.id);
                            setFundMode('withdraw');
                            setFundAmount('');
                          }}
                          className="text-[11.5px] font-medium text-[#7E786B] hover:text-[#292A24] hover:underline"
                        >
                          Withdraw
                        </button>
                      )}
                    </div>
                  ) : (
                    <form
                      onSubmit={(e) => handleApplyFunds(sg, e)}
                      className="space-y-2 rounded-xl bg-[#FBF5EA] border border-[#292A24]/12 p-2.5"
                    >
                      <div className="flex items-center gap-1 rounded-full bg-[#EFE0C9]/70 p-0.5 text-[10.5px]">
                        <button
                          type="button"
                          onClick={() => setFundMode('add')}
                          className={cn(
                            'flex-1 py-1 rounded-full font-medium',
                            fundMode === 'add' ? 'bg-white text-[#292A24] shadow-sm' : 'text-[#5E594D]'
                          )}
                        >
                          Add
                        </button>
                        <button
                          type="button"
                          onClick={() => setFundMode('withdraw')}
                          className={cn(
                            'flex-1 py-1 rounded-full font-medium',
                            fundMode === 'withdraw' ? 'bg-white text-[#292A24] shadow-sm' : 'text-[#5E594D]'
                          )}
                        >
                          Withdraw
                        </button>
                      </div>
                      <div className="flex items-center gap-2">
                        <input
                          type="number"
                          min="1"
                          step="any"
                          value={fundAmount}
                          onChange={(e) => setFundAmount(e.target.value)}
                          placeholder={`Amount (${currency})`}
                          className="flex-1 min-w-0 px-2.5 py-1.5 text-xs editorial-input"
                          autoFocus
                          required
                        />
                        <button
                          type="submit"
                          className="px-3 py-1.5 rounded-full bg-[#C94F32] text-white text-xs font-medium hover:bg-[#AE4127]"
                        >
                          Apply
                        </button>
                        <button
                          type="button"
                          onClick={() => setFundingGoalId(null)}
                          className="px-2 py-1.5 text-xs text-[#7E786B] hover:text-[#292A24]"
                        >
                          Cancel
                        </button>
                      </div>
                    </form>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Transaction History — Editorial Date-Grouped Ledger */}
      <div className="editorial-panel p-6 sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
          <div className="flex items-center gap-3 flex-wrap">
            <h2 className="font-editorial text-2xl sm:text-[26px] font-semibold text-[#292A24]">
              Transactions<span className="text-[#C94F32]">.</span>
            </h2>
            <span className="inline-flex items-center rounded-full bg-[#EFE0C9]/75 px-2.5 py-0.5 text-[11px] font-medium text-[#5E594D] tabular-nums">
              {filteredTransactions.length} {filteredTransactions.length === 1 ? 'entry' : 'entries'}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#7E786B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search title or category..."
                className="pl-8 pr-3 py-1.5 text-xs rounded-full editorial-input w-48 sm:w-56"
              />
            </div>
            <div className="inline-flex rounded-full bg-[#EFE0C9]/70 p-1">
              {(['all', 'income', 'expense'] as const).map((t) => (
                <button
                  key={t}
                  onClick={() => setFilterType(t)}
                  className={cn(
                    'px-3 py-1 rounded-full text-xs font-medium capitalize transition-colors',
                    filterType === t ? 'bg-[#292A24] text-[#F8F0E2]' : 'text-[#5E594D] hover:text-[#292A24]'
                  )}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>
        </div>

        {groupedTransactions.length === 0 ? (
          <div className="py-10 text-center rounded-2xl border border-dashed border-[#292A24]/14 bg-[#FBF5EA]/45">
            <p className="font-script text-[22px] text-[#7E786B]">
              Nothing recorded here yet — enjoy the quiet.
            </p>
          </div>
        ) : (
          <div className="space-y-5">
            {groupedTransactions.map((group) => (
              <div key={group.dateISO} className="space-y-2">
                {/* Date Section Header + Daily Net */}
                <div className="flex items-center justify-between px-2">
                  <span className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-[#7E786B]">
                    {group.label}
                  </span>
                  <span
                    className={cn(
                      'text-[11px] font-medium tabular-nums',
                      group.net >= 0 ? 'text-[#54745A]' : 'text-[#8C6A5E]'
                    )}
                  >
                    {group.net >= 0 ? '+' : '−'}
                    {formatCurrency(Math.abs(group.net), currency)}
                  </span>
                </div>

                {/* Soft Rounded Ledger Rows */}
                <div className="space-y-1.5">
                  {group.items.map((tx) => {
                    const { Icon, bg, fg } = getTxVisual(tx.category, tx.type);
                    const isIncome = tx.type === 'income';
                    return (
                      <div
                        key={tx.id}
                        onClick={() => openEditTx(tx)}
                        className="group rounded-2xl border border-[#292A24]/8 bg-[#FFFCF6]/80 hover:bg-[#FBF3E4] hover:border-[#292A24]/16 px-4 py-3 flex items-center justify-between gap-3 cursor-pointer transition-all"
                      >
                        <div className="flex items-center gap-3.5 min-w-0">
                          <span
                            className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border border-[#292A24]/6"
                            style={{ backgroundColor: bg, color: fg }}
                          >
                            <Icon className="w-4 h-4" />
                          </span>

                          <div className="min-w-0 space-y-1">
                            <p className="text-[14.5px] font-medium text-[#292A24] truncate leading-tight">
                              {tx.title}
                            </p>
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="inline-flex items-center rounded-full bg-[#EFE6D7]/80 px-2 py-0.5 text-[10.5px] text-[#5E594D]">
                                {tx.category}
                              </span>
                              <span className="inline-flex items-center rounded-full border border-[#292A24]/10 bg-white/60 px-2 py-0.5 text-[10.5px] text-[#6F695C]">
                                {tx.paymentMethod}
                              </span>
                              {tx.recurring && (
                                <span className="inline-flex items-center rounded-full bg-[#E7EFE8] px-2 py-0.5 text-[10.5px] text-[#3C5541]">
                                  Recurring
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-2.5 shrink-0">
                          <span
                            className={cn(
                              'text-[14.5px] font-semibold tabular-nums px-2.5 py-1 rounded-full',
                              isIncome
                                ? 'bg-[#E7EFE8]/85 text-[#3C5541]'
                                : 'text-[#C94F32]'
                            )}
                          >
                            {isIncome ? '+' : '−'}
                            {formatCurrency(tx.amount, currency)}
                          </span>

                          <div className="flex items-center gap-0.5 opacity-60 sm:opacity-0 sm:group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                openEditTx(tx);
                              }}
                              className="p-1.5 rounded-full text-[#7E786B] hover:text-[#292A24] hover:bg-[#292A24]/8 transition-colors"
                              aria-label={`Edit ${tx.title}`}
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setConfirmDelete({ kind: 'tx', id: tx.id, label: tx.title });
                              }}
                              className="p-1.5 rounded-full text-[#7E786B] hover:text-[#D94B37] hover:bg-[#D94B37]/10 transition-colors"
                              aria-label={`Delete ${tx.title}`}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Add / Edit Transaction Modal */}
      <Modal
        open={txModal}
        onClose={() => {
          setTxModal(false);
          setEditingTx(null);
        }}
        title={editingTx ? 'Edit Transaction' : 'Log Transaction'}
      >
        <form onSubmit={handleSaveTx} className="space-y-4">
          <div className="flex gap-2">
            {(['expense', 'income'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => {
                  setTxType(t);
                  setTxCategory(t === 'income' ? INCOME_CATEGORIES[0] : EXPENSE_CATEGORIES[0]);
                }}
                className={cn(
                  'flex-1 py-2 rounded-full text-xs font-medium capitalize border',
                  txType === t ? 'bg-[#292A24] text-[#F8F0E2] border-[#292A24]' : 'border-[#292A24]/18'
                )}
              >
                {t}
              </button>
            ))}
          </div>
          <input
            type="text"
            value={txTitle}
            onChange={(e) => setTxTitle(e.target.value)}
            placeholder="Description"
            className="w-full px-3.5 py-2.5 text-sm editorial-input"
            required
          />
          <div className="grid grid-cols-2 gap-3">
            <input
              type="number"
              min="0"
              step="0.01"
              value={txAmount}
              onChange={(e) => setTxAmount(e.target.value)}
              placeholder={`Amount (${currency})`}
              className="w-full px-3.5 py-2 text-sm editorial-input"
              required
            />
            <input
              type="date"
              value={txDate}
              onChange={(e) => setTxDate(e.target.value)}
              className="w-full px-3.5 py-2 text-sm editorial-input"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <select
              value={txCategory}
              onChange={(e) => setTxCategory(e.target.value)}
              className="w-full px-3 py-2 text-sm editorial-input"
            >
              {(txType === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES).map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <select
              value={txMethod}
              onChange={(e) => setTxMethod(e.target.value)}
              className="w-full px-3 py-2 text-sm editorial-input"
            >
              {PAYMENT_METHODS.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>
          <input
            type="text"
            value={txNotes}
            onChange={(e) => setTxNotes(e.target.value)}
            placeholder="Optional notes"
            className="w-full px-3.5 py-2 text-sm editorial-input"
          />
          <label className="flex items-center gap-2 text-xs text-[#5E594D]">
            <input
              type="checkbox"
              checked={txRecurring}
              onChange={(e) => setTxRecurring(e.target.checked)}
              className="accent-[#C94F32]"
            />
            Recurring monthly transaction
          </label>
          <div className="flex items-center justify-between pt-1">
            {editingTx ? (
              <button
                type="button"
                onClick={() => setConfirmDelete({ kind: 'tx', id: editingTx.id, label: editingTx.title, closeModal: true })}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#D94B37] hover:underline"
              >
                <Trash2 className="w-3.5 h-3.5" /> Delete
              </button>
            ) : (
              <span />
            )}
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  setTxModal(false);
                  setEditingTx(null);
                }}
                className="px-4 py-2 text-sm rounded-full border border-[#292A24]/18"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 text-sm font-medium rounded-full bg-[#C94F32] text-white hover:bg-[#AE4127]"
              >
                {editingTx ? 'Save changes' : 'Save'}
              </button>
            </div>
          </div>
        </form>
      </Modal>

      {/* Budget Modal */}
      <Modal open={budgetModal} onClose={() => setBudgetModal(false)} title="Set Category Budget">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const val = parseFloat(bdgLimit);
            if (!Number.isFinite(val) || val <= 0) return;
            upsertBudget(bdgCategory, val);
            setBdgLimit('');
            setBudgetModal(false);
          }}
          className="space-y-4"
        >
          <select
            value={bdgCategory}
            onChange={(e) => setBdgCategory(e.target.value)}
            className="w-full px-3 py-2.5 text-sm editorial-input"
          >
            {EXPENSE_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <input
            type="number"
            min="1"
            value={bdgLimit}
            onChange={(e) => setBdgLimit(e.target.value)}
            placeholder={`Monthly limit (${currency})`}
            className="w-full px-3.5 py-2.5 text-sm editorial-input"
            required
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setBudgetModal(false)}
              className="px-4 py-2 text-sm rounded-full border border-[#292A24]/18"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 text-sm font-medium rounded-full bg-[#292A24] text-[#F8F0E2]"
            >
              Update budget
            </button>
          </div>
        </form>
      </Modal>

      {/* Savings Goal Create / Edit Modal */}
      <Modal
        open={savingsModal}
        onClose={() => {
          setSavingsModal(false);
          setEditingGoal(null);
        }}
        title={editingGoal ? 'Edit Savings Goal' : 'New Savings Goal'}
      >
        <form onSubmit={handleSaveGoal} className="space-y-4">
          <input
            type="text"
            value={sgTitle}
            onChange={(e) => setSgTitle(e.target.value)}
            placeholder="e.g. Emergency Fund, New Laptop..."
            className="w-full px-3.5 py-2.5 text-sm editorial-input"
            required
          />
          <div className="grid grid-cols-2 gap-3">
            <input
              type="number"
              min="1"
              value={sgTarget}
              onChange={(e) => setSgTarget(e.target.value)}
              placeholder="Target amount"
              className="w-full px-3.5 py-2 text-sm editorial-input"
              required
            />
            <input
              type="number"
              min="0"
              value={sgCurrent}
              onChange={(e) => setSgCurrent(e.target.value)}
              placeholder="Saved so far"
              className="w-full px-3.5 py-2 text-sm editorial-input"
            />
          </div>
          <div className="flex items-center justify-between pt-1">
            {editingGoal ? (
              <button
                type="button"
                onClick={() => setConfirmDelete({ kind: 'goal', id: editingGoal.id, label: editingGoal.title, closeModal: true })}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#D94B37] hover:underline"
              >
                <Trash2 className="w-3.5 h-3.5" /> Delete
              </button>
            ) : (
              <span />
            )}
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  setSavingsModal(false);
                  setEditingGoal(null);
                }}
                className="px-4 py-2 text-sm rounded-full border border-[#292A24]/18"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 text-sm font-medium rounded-full bg-[#C94F32] text-white hover:bg-[#AE4127]"
              >
                {editingGoal ? 'Save changes' : 'Create goal'}
              </button>
            </div>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(confirmDelete)}
        title={`Delete ${confirmDelete?.kind === 'tx' ? 'transaction' : confirmDelete?.kind === 'goal' ? 'savings goal' : 'budget'}?`}
        message={confirmDelete ? `Permanently delete "${confirmDelete.label}"?` : ''}
        onConfirm={() => {
          if (!confirmDelete) return;
          if (confirmDelete.kind === 'budget') deleteBudget(confirmDelete.id);
          else if (confirmDelete.kind === 'goal') {
            deleteSavingsGoal(confirmDelete.id);
            if (confirmDelete.closeModal) {
              setSavingsModal(false);
              setEditingGoal(null);
            }
          } else {
            deleteTransaction(confirmDelete.id);
            if (confirmDelete.closeModal) {
              setTxModal(false);
              setEditingTx(null);
            }
          }
        }}
        onCancel={() => setConfirmDelete(null)}
      />
    </div>
  );
};
