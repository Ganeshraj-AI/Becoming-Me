import React, { useMemo, useState } from 'react';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from 'recharts';
import { Plus, Trash2, TrendingUp, TrendingDown, PiggyBank, Wallet } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { formatCurrency, getTodayISO } from '../utils/format';
import { Modal } from '../components/ui/Modal';
import type { TransactionType } from '../types';
import { cn } from '../utils/cn';
import { PageHeroBanner } from '../components/ui/PageHeroBanner';

const EXPENSE_CATEGORIES = ['Food & Dining', 'Bills & Home', 'Health', 'Learning', 'Transport', 'Lifestyle', 'Travel'];
const INCOME_CATEGORIES = ['Salary & Work', 'Freelance', 'Investments', 'Gifts', 'Other'];
const CHART_COLORS = ['#C94F32', '#668B9D', '#54745A', '#E8B84C', '#D94B37', '#8E735B', '#4A6E80'];

export const FinancePage: React.FC = () => {
  const { state, addTransaction, deleteTransaction, upsertBudget, addSavingsGoal, updateSavingsGoal } = useApp();
  const currency = state.profile.currency;

  const [txModal, setTxModal] = useState(false);
  const [txType, setTxType] = useState<TransactionType>('expense');
  const [txTitle, setTxTitle] = useState('');
  const [txAmount, setTxAmount] = useState('');
  const [txCategory, setTxCategory] = useState('Food & Dining');
  const [txDate, setTxDate] = useState(getTodayISO());
  const [txMethod, setTxMethod] = useState('UPI');
  const [txNotes, setTxNotes] = useState('');
  const [txRecurring, setTxRecurring] = useState(false);

  const [budgetModal, setBudgetModal] = useState(false);
  const [bdgCategory, setBdgCategory] = useState('Food & Dining');
  const [bdgLimit, setBdgLimit] = useState('');

  const [savingsModal, setSavingsModal] = useState(false);
  const [sgTitle, setSgTitle] = useState('');
  const [sgTarget, setSgTarget] = useState('');
  const [sgCurrent, setSgCurrent] = useState('');

  const [filterType, setFilterType] = useState<'all' | 'income' | 'expense'>('all');

  const summary = useMemo(() => {
    const income = state.transactions.filter((t) => t.type === 'income').reduce((s, t) => s + t.amount, 0);
    const expense = state.transactions.filter((t) => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
    const totalBudget = state.budgets.reduce((s, b) => s + b.limit, 0);
    return { income, expense, net: income - expense, totalBudget, remainingBudget: totalBudget - expense };
  }, [state.transactions, state.budgets]);

  const spendingByCategory = useMemo(() => {
    const map: Record<string, number> = {};
    state.transactions
      .filter((t) => t.type === 'expense')
      .forEach((t) => {
        map[t.category] = (map[t.category] || 0) + t.amount;
      });
    return Object.entries(map)
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value);
  }, [state.transactions]);

  const filteredTransactions = useMemo(
    () =>
      state.transactions
        .filter((t) => filterType === 'all' || t.type === filterType)
        .sort((a, b) => b.date.localeCompare(a.date)),
    [state.transactions, filterType]
  );

  const handleAddTx = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = parseFloat(txAmount);
    if (!txTitle.trim() || !Number.isFinite(amt) || amt <= 0) return;
    addTransaction({
      title: txTitle.trim(),
      type: txType,
      amount: amt,
      category: txCategory,
      date: txDate,
      paymentMethod: txMethod,
      notes: txNotes.trim() || undefined,
      recurring: txRecurring,
    });
    setTxTitle('');
    setTxAmount('');
    setTxNotes('');
    setTxModal(false);
  };

  return (
    <div className="min-h-screen paper-texture p-5 sm:p-8 lg:p-10 space-y-6">
      <PageHeroBanner
        eyebrow={`Mindful Stewardship · ${currency}`}
        title="Finance"
        scriptLine="Spend with clarity, save with grace."
        imageSrc="/images/events-poppy.jpg"
        accentColor="#C94F32"
        actions={
          <div className="flex flex-wrap gap-2.5">
            <button
              onClick={() => setBudgetModal(true)}
              className="px-4 py-2 rounded-full text-xs font-medium border border-[#292A24]/18 bg-[#FBF5EA]/95 hover:bg-[#EAD7BC]/40 shadow-sm"
            >
              Set Budget
            </button>
            <button
              onClick={() => setSavingsModal(true)}
              className="px-4 py-2 rounded-full text-xs font-medium border border-[#292A24]/18 bg-[#FBF5EA]/95 hover:bg-[#EAD7BC]/40 shadow-sm"
            >
              + Savings Goal
            </button>
            <button
              onClick={() => setTxModal(true)}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#C94F32] text-[#FBF5EA] text-sm font-medium hover:bg-[#AE4127] shadow-sm"
            >
              <Plus className="w-4 h-4" /> Log Transaction
            </button>
          </div>
        }
      />

      {/* Summary KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="editorial-panel p-5">
          <div className="flex items-center justify-between text-xs text-[#5E594D] mb-2">
            <span>Total Income</span>
            <TrendingUp className="w-4 h-4 text-[#54745A]" />
          </div>
          <p className="font-editorial text-3xl font-bold text-[#292A24]">{formatCurrency(summary.income, currency)}</p>
        </div>
        <div className="editorial-panel p-5">
          <div className="flex items-center justify-between text-xs text-[#5E594D] mb-2">
            <span>Total Expenses</span>
            <TrendingDown className="w-4 h-4 text-[#C94F32]" />
          </div>
          <p className="font-editorial text-3xl font-bold text-[#292A24]">{formatCurrency(summary.expense, currency)}</p>
        </div>
        <div className="editorial-panel p-5">
          <div className="flex items-center justify-between text-xs text-[#5E594D] mb-2">
            <span>Net Balance</span>
            <Wallet className="w-4 h-4 text-[#668B9D]" />
          </div>
          <p className={cn('font-editorial text-3xl font-bold', summary.net >= 0 ? 'text-[#3C5541]' : 'text-[#D94B37]')}>
            {formatCurrency(summary.net, currency)}
          </p>
        </div>
        <div className="editorial-panel-warm p-5">
          <div className="flex items-center justify-between text-xs text-[#5E594D] mb-2">
            <span>Remaining Budget</span>
            <PiggyBank className="w-4 h-4 text-[#C94F32]" />
          </div>
          <p className="font-editorial text-3xl font-bold text-[#292A24]">
            {formatCurrency(Math.max(0, summary.remainingBudget), currency)}
          </p>
        </div>
      </div>

      {/* Spending Breakdown Chart + Category Budgets */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-5 editorial-panel p-6">
          <h2 className="font-editorial text-2xl font-semibold mb-4">Spending Breakdown</h2>
          {spendingByCategory.length === 0 ? (
            <div className="h-56 flex items-center justify-center text-center text-xs text-[#7E786B]">
              Log your first expense to see your spending breakdown.
            </div>
          ) : (
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={spendingByCategory} dataKey="value" nameKey="name" innerRadius={56} outerRadius={86} paddingAngle={3}>
                    {spendingByCategory.map((_, i) => (
                      <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(v: number) => formatCurrency(v, currency)}
                    contentStyle={{ background: '#FBF5EA', border: '1px solid rgba(41,42,36,0.15)', borderRadius: 12, fontSize: 12 }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
          <div className="flex flex-wrap gap-x-4 gap-y-1.5 mt-3">
            {spendingByCategory.map((item, i) => (
              <span key={item.name} className="inline-flex items-center gap-1.5 text-xs text-[#5E594D]">
                <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: CHART_COLORS[i % CHART_COLORS.length] }} />
                {item.name}
              </span>
            ))}
          </div>
        </div>

        <div className="lg:col-span-7 editorial-panel p-6 space-y-4">
          <h2 className="font-editorial text-2xl font-semibold">Category Budgets</h2>
          <div className="space-y-3.5">
            {state.budgets.length === 0 && (
              <p className="text-xs text-[#7E786B] py-4">No category budgets set yet. Click "Set Budget" to start.</p>
            )}
            {state.budgets.map((b) => {
              const spent = state.transactions
                .filter((t) => t.type === 'expense' && t.category === b.category)
                .reduce((s, t) => s + t.amount, 0);
              const pct = Math.min(100, Math.round((spent / Math.max(1, b.limit)) * 100));
              const over = spent > b.limit;
              return (
                <div key={b.id}>
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="font-medium text-[#292A24]">{b.category}</span>
                    <span className={cn('tabular-nums', over ? 'text-[#D94B37] font-medium' : 'text-[#5E594D]')}>
                      {formatCurrency(spent, currency)} / {formatCurrency(b.limit, currency)} ({pct}%)
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-[#EAD7BC]/75 overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{ width: `${pct}%`, backgroundColor: over ? '#D94B37' : '#54745A' }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Savings Goals */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {state.savingsGoals.map((sg) => {
          const pct = Math.min(100, Math.round((sg.currentAmount / Math.max(1, sg.targetAmount)) * 100));
          return (
            <div key={sg.id} className="editorial-panel p-5 space-y-3">
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="font-editorial text-xl font-semibold">{sg.title}</h3>
                  <p className="text-xs text-[#7E786B] tabular-nums">
                    {formatCurrency(sg.currentAmount, currency)} of {formatCurrency(sg.targetAmount, currency)}
                  </p>
                </div>
                <span className="text-xs font-semibold text-[#292A24]">{pct}%</span>
              </div>
              <div className="h-2 rounded-full bg-[#EAD7BC] overflow-hidden">
                <div className="h-full rounded-full" style={{ width: `${pct}%`, backgroundColor: sg.color }} />
              </div>
              <button
                onClick={() => updateSavingsGoal(sg.id, { currentAmount: sg.currentAmount + 2500 })}
                className="text-[11px] font-medium text-[#C94F32] hover:underline"
              >
                + Contribute {formatCurrency(2500, currency)}
              </button>
            </div>
          );
        })}
      </div>

      {/* Transaction History */}
      <div className="editorial-panel p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <h2 className="font-editorial text-2xl font-semibold">Transactions</h2>
          <div className="inline-flex rounded-full bg-[#EFE0C9]/70 p-1">
            {(['all', 'income', 'expense'] as const).map((t) => (
              <button
                key={t}
                onClick={() => setFilterType(t)}
                className={cn(
                  'px-3 py-1 rounded-full text-xs font-medium capitalize',
                  filterType === t ? 'bg-[#292A24] text-[#F8F0E2]' : 'text-[#5E594D]'
                )}
              >
                {t}
              </button>
            ))}
          </div>
        </div>
        <div className="divide-y divide-[#292A24]/10">
          {filteredTransactions.length === 0 && (
            <p className="text-xs text-[#7E786B] py-8 text-center">
              No transactions recorded yet. Log your first income or expense above.
            </p>
          )}
          {filteredTransactions.map((tx) => (
            <div key={tx.id} className="py-3 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-sm font-medium text-[#292A24] truncate">{tx.title}</p>
                <p className="text-[11.5px] text-[#7E786B]">
                  {tx.category} · {tx.paymentMethod} · {tx.date}
                  {tx.recurring ? ' · Recurring' : ''}
                </p>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <span className={cn('text-sm font-semibold tabular-nums', tx.type === 'income' ? 'text-[#3C5541]' : 'text-[#292A24]')}>
                  {tx.type === 'income' ? '+' : '−'}{formatCurrency(tx.amount, currency)}
                </span>
                <button
                  onClick={() => deleteTransaction(tx.id)}
                  className="p-1 text-[#7E786B] hover:text-[#D94B37]"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Add Transaction Modal */}
      <Modal open={txModal} onClose={() => setTxModal(false)} title="Log Transaction">
        <form onSubmit={handleAddTx} className="space-y-4">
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
          <input type="text" value={txTitle} onChange={(e) => setTxTitle(e.target.value)} placeholder="Description" className="w-full px-3.5 py-2.5 text-sm editorial-input" required />
          <div className="grid grid-cols-2 gap-3">
            <input type="number" min="0" step="0.01" value={txAmount} onChange={(e) => setTxAmount(e.target.value)} placeholder={`Amount (${currency})`} className="w-full px-3.5 py-2 text-sm editorial-input" required />
            <input type="date" value={txDate} onChange={(e) => setTxDate(e.target.value)} className="w-full px-3.5 py-2 text-sm editorial-input" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <select value={txCategory} onChange={(e) => setTxCategory(e.target.value)} className="w-full px-3 py-2 text-sm editorial-input">
              {(txType === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES).map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
            <select value={txMethod} onChange={(e) => setTxMethod(e.target.value)} className="w-full px-3 py-2 text-sm editorial-input">
              <option>UPI</option>
              <option>Credit Card</option>
              <option>Debit Card</option>
              <option>Bank Transfer</option>
              <option>Cash</option>
            </select>
          </div>
          <input type="text" value={txNotes} onChange={(e) => setTxNotes(e.target.value)} placeholder="Optional notes" className="w-full px-3.5 py-2 text-sm editorial-input" />
          <label className="flex items-center gap-2 text-xs text-[#5E594D]">
            <input type="checkbox" checked={txRecurring} onChange={(e) => setTxRecurring(e.target.checked)} className="accent-[#C94F32]" />
            Recurring monthly transaction
          </label>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setTxModal(false)} className="px-4 py-2 text-sm rounded-full border border-[#292A24]/18">Cancel</button>
            <button type="submit" className="px-5 py-2 text-sm font-medium rounded-full bg-[#C94F32] text-white">Save</button>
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
          <select value={bdgCategory} onChange={(e) => setBdgCategory(e.target.value)} className="w-full px-3 py-2.5 text-sm editorial-input">
            {EXPENSE_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          <input type="number" min="1" value={bdgLimit} onChange={(e) => setBdgLimit(e.target.value)} placeholder={`Monthly limit (${currency})`} className="w-full px-3.5 py-2.5 text-sm editorial-input" required />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setBudgetModal(false)} className="px-4 py-2 text-sm rounded-full border border-[#292A24]/18">Cancel</button>
            <button type="submit" className="px-5 py-2 text-sm font-medium rounded-full bg-[#292A24] text-[#F8F0E2]">Update budget</button>
          </div>
        </form>
      </Modal>

      {/* Savings Modal */}
      <Modal open={savingsModal} onClose={() => setSavingsModal(false)} title="New Savings Goal">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const tgt = parseFloat(sgTarget);
            const cur = parseFloat(sgCurrent || '0');
            if (!sgTitle.trim() || !Number.isFinite(tgt)) return;
            addSavingsGoal({
              title: sgTitle.trim(),
              targetAmount: tgt,
              currentAmount: Number.isFinite(cur) ? cur : 0,
              targetDate: getTodayISO(),
              color: '#668B9D',
            });
            setSgTitle('');
            setSgTarget('');
            setSgCurrent('');
            setSavingsModal(false);
          }}
          className="space-y-4"
        >
          <input type="text" value={sgTitle} onChange={(e) => setSgTitle(e.target.value)} placeholder="e.g. Amalfi Summer Escape" className="w-full px-3.5 py-2.5 text-sm editorial-input" required />
          <div className="grid grid-cols-2 gap-3">
            <input type="number" value={sgTarget} onChange={(e) => setSgTarget(e.target.value)} placeholder="Target amount" className="w-full px-3.5 py-2 text-sm editorial-input" required />
            <input type="number" value={sgCurrent} onChange={(e) => setSgCurrent(e.target.value)} placeholder="Saved so far" className="w-full px-3.5 py-2 text-sm editorial-input" />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setSavingsModal(false)} className="px-4 py-2 text-sm rounded-full border border-[#292A24]/18">Cancel</button>
            <button type="submit" className="px-5 py-2 text-sm font-medium rounded-full bg-[#C94F32] text-white">Create goal</button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
