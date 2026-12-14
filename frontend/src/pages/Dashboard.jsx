import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  DollarSign,
  FileImage,
  Receipt,
  AlertCircle,
  Upload,
  ArrowRight,
  TrendingUp,
  Tag,
  Calendar,
  CheckCircle2,
  Clock,
  RefreshCw,
  Coins
} from 'lucide-react';
import { getDashboardSummary } from '../services/api';

export default function Dashboard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selectedMonth, setSelectedMonth] = useState('');

  const fetchSummary = async (monthKey = selectedMonth) => {
    if (!data) setLoading(true);
    setError(null);
    try {
      const params = monthKey ? { month: monthKey } : {};
      const res = await getDashboardSummary(params);
      setData(res.data);
    } catch (err) {
      console.error(err);
      setError('Failed to load dashboard metrics. Please ensure the backend is running.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSummary('');
  }, []);

  const handleSelectMonth = (monthKey) => {
    const nextMonth = selectedMonth === monthKey ? '' : monthKey;
    setSelectedMonth(nextMonth);
    fetchSummary(nextMonth);
  };

  const formatCurrency = (val) => {
    const num = Number(val) || 0;
    return `₱${num.toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px]">
        <div className="bg-white/10 backdrop-blur-xl border border-white/20 rounded-2xl p-8 flex flex-col items-center shadow-2xl">
          <RefreshCw className="w-8 h-8 animate-spin text-yellow-400 mb-3" />
          <p className="text-sm font-medium text-white/80">Calculating your financial metrics...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-red-500/10 backdrop-blur-xl border border-red-400/30 rounded-2xl p-6 shadow-2xl flex flex-col items-center justify-center text-center">
        <AlertCircle className="w-8 h-8 mb-2 text-red-400" />
        <p className="font-semibold text-red-200">{error}</p>
        <button
          onClick={() => fetchSummary(selectedMonth)}
          className="mt-4 px-5 py-2.5 bg-gradient-to-r from-blue-600 to-yellow-500 text-white rounded-xl text-sm font-semibold hover:shadow-xl hover:shadow-yellow-500/20 transition-all"
        >
          Try Again
        </button>
      </div>
    );
  }

  const {
    total_expenses = 0,
    total_monthly_expenses = 0,
    selected_month = null,
    selected_month_label = null,
    selected_month_expenses = null,
    selected_month_transactions = null,
    total_receipts = 0,
    total_transactions = 0,
    pending_review = 0,
    monthly_expenses = [],
    recent_transactions = [],
    category_breakdown = []
  } = data || {};

  const isMonthFiltered = Boolean(selectedMonth && selected_month_expenses !== null);
  const displayedTotalExpenses = isMonthFiltered ? selected_month_expenses : total_expenses;
  const displayedTransactions = isMonthFiltered && selected_month_transactions !== null
    ? selected_month_transactions
    : total_transactions;

  const maxMonthVal = Math.max(...monthly_expenses.map((m) => m.total || 0), 1);
  const maxCategoryVal = Math.max(...category_breakdown.map((c) => c.total || 0), 1);

  return (
    <div className="space-y-6 font-poppins">
      {/* Top Banner with Quick Action */}
      <div className="bg-white/10 backdrop-blur-xl border border-white/20 rounded-2xl p-6 shadow-2xl flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-white tracking-tight flex items-center gap-2">
            <span>📊</span> Financial Overview &amp; Analytics
          </h2>
          <p className="text-sm text-white/70 mt-0.5">
            Real-time receipt processing, line item extraction, and expense breakdown
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Link
            to="/receipts"
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-yellow-400 to-amber-500 text-slate-950 font-bold rounded-xl text-sm hover:shadow-xl hover:shadow-yellow-500/25 transition-all shadow-lg"
          >
            <Upload className="w-4 h-4" />
            Scan / Upload Receipt
          </Link>
          <button
            onClick={() => fetchSummary(selectedMonth)}
            title="Refresh Data"
            className="p-2.5 bg-white/20 backdrop-blur border border-white/30 text-white/80 hover:text-white hover:bg-white/30 rounded-xl transition-all"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* 4 Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {/* Total Expenses (Selected Month or All-Time) */}
        <div className="bg-white/10 backdrop-blur-xl border border-white/20 rounded-2xl p-5 shadow-2xl flex items-start justify-between group hover:bg-white/15 transition-all hover:shadow-blue-500/10">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <p className="text-xs font-semibold uppercase tracking-wider text-white/60">
                Total Expenses
              </p>
              {isMonthFiltered && (
                <button
                  type="button"
                  onClick={() => handleSelectMonth('')}
                  className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-yellow-400/20 text-yellow-300 border border-yellow-400/30 hover:bg-yellow-400/30 transition-colors"
                >
                  {selected_month_label} ✕
                </button>
              )}
            </div>
            <p className="mt-2 text-2xl font-black text-white">
              {formatCurrency(displayedTotalExpenses)}
            </p>
            <p className="mt-1 text-xs text-white/50 flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5 text-blue-400 shrink-0" />
              {isMonthFiltered
                ? `All-time: ${formatCurrency(total_expenses)}`
                : `This month: ${formatCurrency(total_monthly_expenses)}`}
            </p>
          </div>
          <div className="p-3 bg-blue-500/20 backdrop-blur text-blue-300 rounded-xl border border-blue-400/20">
            <Coins className="w-6 h-6" />
          </div>
        </div>

        {/* Total Receipts Uploaded */}
        <div className="bg-white/10 backdrop-blur-xl border border-white/20 rounded-2xl p-5 shadow-2xl flex items-start justify-between group hover:bg-white/15 transition-all hover:shadow-emerald-500/10">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-white/60">
              Receipt Documents
            </p>
            <p className="mt-2 text-2xl font-black text-white">{total_receipts}</p>
            <p className="mt-1 text-xs text-white/50 flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
              Stored in database
            </p>
          </div>
          <div className="p-3 bg-emerald-500/20 backdrop-blur text-emerald-300 rounded-xl border border-emerald-400/20">
            <FileImage className="w-6 h-6" />
          </div>
        </div>

        {/* Total Transactions */}
        <div className="bg-white/10 backdrop-blur-xl border border-white/20 rounded-2xl p-5 shadow-2xl flex items-start justify-between group hover:bg-white/15 transition-all hover:shadow-purple-500/10">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-white/60">
              Transactions
            </p>
            <p className="mt-2 text-2xl font-black text-white">{displayedTransactions}</p>
            <p className="mt-1 text-xs text-white/50 flex items-center gap-1">
              <Receipt className="w-3.5 h-3.5 text-purple-400" />
              {isMonthFiltered ? `In ${selected_month_label}` : 'Recorded expenses'}
            </p>
          </div>
          <div className="p-3 bg-purple-500/20 backdrop-blur text-purple-300 rounded-xl border border-purple-400/20">
            <Receipt className="w-6 h-6" />
          </div>
        </div>

        {/* Receipts Pending Review */}
        <div className="bg-white/10 backdrop-blur-xl border border-white/20 rounded-2xl p-5 shadow-2xl flex items-start justify-between group hover:bg-white/15 transition-all hover:shadow-amber-500/10">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-white/60">
              Needs Review
            </p>
            <p className="mt-2 text-2xl font-black text-amber-300">{pending_review}</p>
            <p className="mt-1 text-xs text-white/50 flex items-center gap-1">
              <Clock className="w-3.5 h-3.5 text-amber-400" />
              Requires verification
            </p>
          </div>
          <div className="p-3 bg-amber-500/20 backdrop-blur text-amber-300 rounded-xl border border-amber-400/20">
            <AlertCircle className="w-6 h-6" />
          </div>
        </div>
      </div>

      {/* Middle Grid: Monthly Summary Bar Chart & Category Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Monthly Expense Summary Chart */}
        <div className="lg:col-span-2 bg-white/10 backdrop-blur-xl border border-white/20 rounded-2xl p-6 shadow-2xl">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
            <div className="flex items-center gap-2">
              <TrendingUp className="w-5 h-5 text-yellow-400" />
              <div>
                <h3 className="font-bold text-white text-base">Monthly Expense Trend</h3>
                <p className="text-[11px] text-white/50">Click a month below to view its total expenses</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="month"
                value={selectedMonth}
                onChange={(e) => {
                  const val = e.target.value;
                  setSelectedMonth(val);
                  fetchSummary(val);
                }}
                title="Select any month"
                className="bg-white/15 backdrop-blur border border-white/25 rounded-full px-3 py-1 text-xs font-medium text-white focus:outline-none focus:ring-2 focus:ring-yellow-400/50"
              />
              {selectedMonth && (
                <button
                  type="button"
                  onClick={() => handleSelectMonth('')}
                  className="bg-yellow-400/20 hover:bg-yellow-400/30 border border-yellow-400/40 rounded-full px-3 py-1 text-xs font-bold text-yellow-300 transition-colors"
                >
                  All Months
                </button>
              )}
            </div>
          </div>

          {monthly_expenses.length === 0 ? (
            <div className="h-56 flex items-center justify-center text-white/40 text-sm">
              No expense data recorded yet.
            </div>
          ) : (
            <div className="h-60 flex items-end justify-between gap-2 pt-6 pb-2 px-2 border-b border-white/10">
              {monthly_expenses.map((m, idx) => {
                const heightPercent = Math.max(Math.round(((m.total || 0) / maxMonthVal) * 100), 8);
                const isSelected = selectedMonth === m.month_key;
                return (
                  <button
                    key={m.month_key || idx}
                    type="button"
                    onClick={() => handleSelectMonth(m.month_key)}
                    title={`Click to view ${m.label || m.month} expenses`}
                    className={`flex-1 flex flex-col items-center h-full justify-end group cursor-pointer rounded-xl px-1 py-1 transition-all focus:outline-none ${
                      isSelected ? 'bg-white/10 ring-1 ring-yellow-400/60' : 'hover:bg-white/5'
                    }`}
                  >
                    <span
                      className={`text-[11px] font-semibold text-yellow-300 mb-1 transition-opacity whitespace-nowrap ${
                        isSelected ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
                      }`}
                    >
                      ₱{Number(m.total || 0).toLocaleString()}
                    </span>
                    <div className="w-full max-w-[48px] bg-white/5 rounded-t-md h-full flex items-end overflow-hidden">
                      <div
                        style={{ height: `${heightPercent}%` }}
                        className={`w-full rounded-t-md transition-all duration-500 shadow-lg ${
                          isSelected
                            ? 'bg-gradient-to-t from-amber-500 to-yellow-300 shadow-yellow-400/40'
                            : 'bg-gradient-to-t from-blue-600 to-yellow-500 group-hover:from-blue-500 group-hover:to-yellow-400 shadow-blue-500/20'
                        }`}
                      />
                    </div>
                    <span
                      className={`text-xs mt-2 font-medium truncate w-full text-center transition-colors ${
                        isSelected ? 'text-yellow-300 font-bold' : 'text-white/60 group-hover:text-white'
                      }`}
                    >
                      {m.month}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Expense Category / Liquidation Breakdown */}
        <div className="bg-white/10 backdrop-blur-xl border border-white/20 rounded-2xl p-6 shadow-2xl flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Tag className="w-5 h-5 text-yellow-400" />
              <div>
                <h3 className="font-bold text-white text-base">Expense Categories</h3>
                <p className="text-[11px] text-white/50">Travel, House Expense &amp; Liquidations</p>
              </div>
            </div>
            <Link
              to="/reports"
              className="text-xs font-semibold text-yellow-400 hover:text-yellow-300 flex items-center gap-1 transition-colors"
            >
              Liquidation
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {category_breakdown.length === 0 ? (
            <div className="flex-1 flex items-center justify-center text-white/40 text-sm">
              No categorized expenses yet.
            </div>
          ) : (
            <div className="space-y-3.5 flex-1 overflow-y-auto pr-1">
              {category_breakdown.map((cat, idx) => {
                const percent = Math.round(((cat.total || 0) / maxCategoryVal) * 100);
                return (
                  <Link
                    key={idx}
                    to={`/reports?category=${encodeURIComponent(cat.category)}`}
                    className="block space-y-1.5 p-2 -mx-2 rounded-xl hover:bg-white/10 transition-colors"
                  >
                    <div className="flex justify-between items-center text-xs font-medium gap-2">
                      <span className="text-white/90 font-semibold truncate max-w-[140px]">
                        {cat.category}
                      </span>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-white/10 text-white/70">
                          {cat.count || 0} {cat.count === 1 ? 'receipt' : 'receipts'}
                        </span>
                        <span className="text-yellow-300 font-semibold">{formatCurrency(cat.total)}</span>
                      </div>
                    </div>
                    <div className="w-full bg-white/10 h-2 rounded-full overflow-hidden">
                      <div
                        className="bg-gradient-to-r from-blue-500 to-yellow-400 h-2 rounded-full transition-all duration-500"
                        style={{ width: `${percent}%` }}
                      />
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Recent Transactions Table */}
      <div className="bg-white/10 backdrop-blur-xl border border-white/20 rounded-2xl shadow-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-white/10 flex items-center justify-between">
          <h3 className="font-bold text-white text-base">Recent Transactions</h3>
          <Link
            to="/expenses"
            className="text-xs font-semibold text-yellow-400 hover:text-yellow-300 flex items-center gap-1 transition-colors"
          >
            View All Expenses
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {recent_transactions.length === 0 ? (
          <div className="p-8 text-center text-white/40 text-sm">
            No recent transactions. Upload or scan a receipt to get started!
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm text-white/70">
              <thead className="bg-white/5 text-xs uppercase tracking-wider text-white/50 border-b border-white/10">
                <tr>
                  <th className="px-6 py-3 font-semibold">Date</th>
                  <th className="px-6 py-3 font-semibold">Merchant</th>
                  <th className="px-6 py-3 font-semibold">Category</th>
                  <th className="px-6 py-3 font-semibold text-right">Amount (₱)</th>
                  <th className="px-6 py-3 font-semibold text-center">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {recent_transactions.map((tx) => (
                  <tr key={tx.id} className="hover:bg-white/5 transition-colors">
                    <td className="px-6 py-3.5 whitespace-nowrap text-white/70">
                      {tx.receipt_date || '—'}
                    </td>
                    <td className="px-6 py-3.5 font-medium text-white whitespace-nowrap">
                      {tx.merchant_name || 'Unnamed Merchant'}
                    </td>
                    <td className="px-6 py-3.5 whitespace-nowrap">
                      <span className="inline-flex items-center bg-white/20 backdrop-blur rounded-full px-3 py-1 text-xs font-medium text-white/80">
                        {tx.category || 'Other'}
                      </span>
                    </td>
                    <td className="px-6 py-3.5 text-right font-semibold text-yellow-300 whitespace-nowrap">
                      {formatCurrency(tx.total_amount)}
                    </td>
                    <td className="px-6 py-3.5 text-center whitespace-nowrap">
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium backdrop-blur ${
                          tx.verification_status === 'verified'
                            ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/30'
                            : tx.verification_status === 'needs_review'
                            ? 'bg-amber-500/20 text-amber-300 border border-amber-400/30'
                            : 'bg-white/10 text-white/60 border border-white/20'
                        }`}
                      >
                        {tx.verification_status === 'verified'
                          ? 'Verified'
                          : tx.verification_status === 'needs_review'
                          ? 'Needs Review'
                          : 'Unverified'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
