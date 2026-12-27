import { getErrorText } from "@/lib/error-text";
import React, { useState, useEffect, useCallback, useMemo } from "react";
import SubscriptionDetail from "./subscription-detail";
import {
  loadBudgetChoices,
  loadSettings,
  saveBudgetChoices,
  saveSettings as saveSettingsToStorage,
} from "./settings-service";
import { Subscription } from "@/lib/subscriptions";
import { Income } from "@/lib/incomes";
import { countPaymentsUntil, toIsoDate } from "@/lib/frequency-utils";
import { mockSubscriptions, mockIncomes, mockCreditCards, mockCardPurchases, mockSpendingLimits, mockAccounts } from "../data/mock-subscriptions";
import { formatISODate } from "./date-utils";
import MonthlySummaryTable from "./monthly-summary-table";
import SubscriptionTrends from "./subscription-trends";
import YearlyProjection from "./YearlyProjection";
import DaySubscriptionsOverlay from "./day-subscriptions-overlay";
import AppVersion from "./AppVersion";
import CalendarGrid from "./CalendarGrid";
import CalendarHeader from "./CalendarHeader";
import { getIncomesForDay, getSubscriptionsForDay } from "./calendar-helpers";
import { lazy } from "./lazy";
import EntryList from "./EntryList";
import PurchaseSpending from "./PurchaseSpending";
import ShopRefunds from "./ShopRefunds";
import HealthRefunds from "./HealthRefunds";
import DataSection from "./DataSection";
import DayUpdateDialog from "./DayUpdateDialog";
import ExchangeRateNote from "./ExchangeRateNote";
import ResetDialog from "./ResetDialog";
import IncomeDetail from "./income-detail";
import SpendingChart from "./spending-chart";
import IncomeChart from "./income-chart";
import { getBudgetItems, getYearOverview, type BudgetGroup } from "@/lib/budget";
import { useSubscriptions } from "@/hooks/useSubscriptions";
import { useIncomes } from "@/hooks/useIncomes";
import { useCreditCards } from "@/hooks/useCreditCards";
import UpcomingDays from "./UpcomingDays";
import Accounts from "./Accounts";
import CashFlowProjection from "./CashFlowProjection";
import { createClient } from "@/lib/supabase/client";
import { useI18n } from "@/lib/i18n";
import { useEscapeKey } from "@/hooks/useEscapeKey";
import { useBrandIcons } from "@/hooks/useBrandIcons";
import { useCalendarPopups } from "@/hooks/useCalendarPopups";
import { useExchangeRates } from "@/hooks/useExchangeRates";
import { convertToEuro, getForeignCurrencies, normalizeCurrency, sumInEuro } from "@/lib/exchange-rates";
import { useAccounts } from "@/hooks/useAccounts";
import { useShares } from "@/hooks/useShares";
import { useCardPurchases } from "@/hooks/useCardPurchases";
import { useSpendingLimits } from "@/hooks/useSpendingLimits";
import SpendingLimits from "./SpendingLimits";
import type { StatementSource } from "./CardStatementImport";
import { downloadBackup } from "@/lib/backup";
import { getBalancesToday } from "@/lib/accounts";
import { getNetBetween } from "@/lib/cash-flow";
import { getCardBills } from "@/lib/card-bills";
import EmptyState from "@/components/EmptyState";
import LoadingScreen from "@/components/LoadingScreen";
import { saveEntry } from "@/lib/price-change";
import { getUpcomingDays } from "@/lib/upcoming";
import { getCategoryQuestions } from "@/lib/category-questions";
import { getDayTotals, getExpenseEntries, getExpenseTotal, getIncomeEntries, getIncomeTotal, getPurchasesOfMonth } from "@/lib/month-totals";

const SubscriptionForm = lazy(() => import("./SubscriptionForm"));
const IncomeForm = lazy(() => import("./IncomeForm"));
const ImportModal = lazy(() => import("./ImportModal"));
const CardStatementImport = lazy(() => import("./CardStatementImport"));
const RestoreDialog = lazy(() => import("./RestoreDialog"));
const BudgetChart = lazy(() => import("./BudgetChart"));
const CreditCardManager = lazy(() => import("./CreditCardManager"));
const SharingManager = lazy(() => import("./SharingManager"));

type Tab = "overview" | "entries" | "insights" | "manage";

const SubscriptionCalendar: React.FC = () => {
  useBrandIcons();
  const { t, tpl, userLocale } = useI18n();
  const [currentDate, setCurrentDate] = useState<Date>(new Date());
  const [isDarkMode, setIsDarkMode] = useState<boolean>(() => loadSettings().isDarkMode);
  const [inDemoMode, setInDemoMode] = useState<boolean>(() => loadSettings().demoMode);
  const popups = useCalendarPopups();
  const {
    hoverPosition,
    hoveredSubscription,
    selectedSubscription,
    setSelectedSubscription,
    hoveredIncome,
    selectedIncome,
    setSelectedIncome,
    incomeHoverPosition,
    handleSubscriptionHover,
    handleSubscriptionLeave,
    handleSubscriptionClick,
  } = popups;
  // The income in the form, or "new"
  const [incomeInForm, setIncomeInForm] = useState<Income | "new" | null>(null);
  const [pendingDayUpdate, setPendingDayUpdate] = useState<{ subscription: Subscription; targetDay: number } | null>(null);
  const [dayUpdateError, setDayUpdateError] = useState<string | null>(null);
  const [showResetConfirm, setShowResetConfirm] = useState<boolean>(false);
  const [resettingData, setResettingData] = useState<boolean>(false);
  const [resetError, setResetError] = useState<string | null>(null);
  const [selectedDay, setSelectedDay] = useState<{
    day: number; month: number; year: number;
    subscriptions: Subscription[]; incomes: Income[];
  } | null>(null);
  const [showSpendingChart, setShowSpendingChart] = useState<boolean>(false);
  const [showIncomeChart, setShowIncomeChart] = useState<boolean>(false);
  const [showBudgetChart, setShowBudgetChart] = useState<boolean>(false);
  const [budgetChoices, setBudgetChoices] = useState(loadBudgetChoices);
  const [showAddForm, setShowAddForm] = useState<boolean>(false);
  const [editingSubscription, setEditingSubscription] = useState<Subscription | null>(null);
  const [showImport, setShowImport] = useState<boolean>(false);
  const [showRestore, setShowRestore] = useState<boolean>(false);
  const [statementCard, setStatementCard] = useState<StatementSource | null>(null);
  const [activeTab, setActiveTab] = useState<Tab>("overview");
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);

  const { subscriptions, loading, error, loadedAt, refresh: refreshSubscriptions, add, create, addMany, update, remove } = useSubscriptions(inDemoMode, mockSubscriptions, currentUserId);
  const { incomes, loading: incomesLoading, error: incomesError, refresh: refreshIncomes, add: addIncome, update: updateIncome, remove: removeIncome } = useIncomes(inDemoMode, mockIncomes);
  const { creditCards, loading: creditCardsLoading, error: creditCardsError, refresh: refreshCreditCards, add: addCreditCard, update: updateCreditCard, remove: removeCreditCard } = useCreditCards(inDemoMode, mockCreditCards);
  const {
    purchases,
    loading: purchasesLoading,
    error: purchasesError,
    refresh: refreshPurchases,
    addMany: addPurchases,
    remove: removePurchase,
    setCategory: setPurchaseCategory,
    removeAllOfCard: removePurchasesOfCard,
  } = useCardPurchases(inDemoMode, mockCardPurchases);
  const {
    limits,
    loading: limitsLoading,
    error: limitsError,
    refresh: refreshLimits,
    add: addLimit,
    update: updateLimit,
    remove: removeLimit,
  } = useSpendingLimits(inDemoMode, mockSpendingLimits);
  const {
    accounts,
    skipped: accountsSkipped,
    loading: accountsLoading,
    add: addAccounts,
    update: updateAccount,
    remove: removeAccount,
    replaceAll: replaceAccounts,
    setSkipped: setAccountsSkipped,
  } = useAccounts(inDemoMode, currentUserId, mockAccounts);
  const { shares, add: addShare, remove: removeShare } = useShares(inDemoMode);

  const isOwnedByCurrentUser = useCallback(
    (userId: string) => inDemoMode || !currentUserId || userId === currentUserId,
    [inDemoMode, currentUserId]
  );

  const ownedSubscriptions = subscriptions.filter((sub) => isOwnedByCurrentUser(sub.userId));
  const sharedSubscriptions = subscriptions.filter((sub) => !isOwnedByCurrentUser(sub.userId));
  const ownedIncomes = incomes.filter((income) => isOwnedByCurrentUser(income.userId));
  const ownedCreditCards = creditCards.filter((card) => isOwnedByCurrentUser(card.userId));

  useEffect(() => {
    const loadCurrentUser = async () => {
      if (inDemoMode) {
        setCurrentUserId("demo");
        return;
      }

      const supabase = createClient();
      const { data, error: userError } = await supabase.auth.getUser();
      if (userError || !data.user) {
        setCurrentUserId(null);
        return;
      }

      setCurrentUserId(data.user.id);
    };

    void loadCurrentUser();
  }, [inDemoMode]);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle("dark", isDarkMode);
    root.classList.toggle("light", !isDarkMode);
    // The login page is always dark
    return () => root.classList.remove("dark", "light");
  }, [isDarkMode]);

  const toggleDarkMode = (): void => {
    const newMode = !isDarkMode;
    setIsDarkMode(newMode);
    saveSettingsToStorage({ isDarkMode: newMode });
  };

  const toggleDemoMode = (): void => {
    const newDemoMode = !inDemoMode;
    setInDemoMode(newDemoMode);
    saveSettingsToStorage({ demoMode: newDemoMode });

    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      if (!newDemoMode) { url.searchParams.delete("demo"); }
      else { url.searchParams.set("demo", "true"); }
      window.history.replaceState({}, "", url.toString());
    }
  };

  const handleSignOut = async () => {
    const supabase = createClient();
    await supabase.auth.signOut();
    // Full page load on purpose: it also drops all loaded data from memory.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.href = "/login";
  };

  const navigateMonth = (direction: number): void => {
    // Always the 1st: from January 31, setMonth() would skip February.
    setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() + direction, 1));
  };

  const month = currentDate.getMonth();
  const year = currentDate.getFullYear();
  const isCurrentMonth = month === new Date().getMonth() && year === new Date().getFullYear();

  const foreignCurrencies = getForeignCurrencies([...subscriptions, ...incomes, ...purchases]);
  const { rates, failed: ratesFailed } = useExchangeRates(foreignCurrencies.length > 0, inDemoMode);
  // For totals only. Whatever can be opened or edited must get the entries with their original amount.
  const euroSubscriptions = useMemo(() => convertToEuro(subscriptions, rates), [subscriptions, rates]);
  const euroIncomes = useMemo(() => convertToEuro(incomes, rates), [incomes, rates]);
  const euroPurchases = useMemo(() => convertToEuro(purchases, rates), [purchases, rates]);
  const todayIso = formatISODate(new Date());
  const accountBalances = useMemo(
    () =>
      getBalancesToday(accounts, euroSubscriptions, todayIso, (afterIso) =>
        getNetBetween({
          subscriptions: euroSubscriptions, incomes: euroIncomes, creditCards, purchases: euroPurchases, afterIso, untilIso: todayIso,
        })
      ),
    [accounts, euroSubscriptions, euroIncomes, creditCards, euroPurchases, todayIso]
  );
  const categoryQuestions = useMemo(() => getCategoryQuestions(euroPurchases), [euroPurchases]);

  const monthPurchases = useMemo(() => getPurchasesOfMonth(purchases, month, year), [purchases, month, year]);
  const euroMonthPurchases = useMemo(
    () => getPurchasesOfMonth(euroPurchases, month, year),
    [euroPurchases, month, year]
  );
  const getPurchasesForDay = (day: number, month: number, year: number) =>
    monthPurchases.filter((purchase) => purchase.purchaseDate === toIsoDate(year, month, day));

  const formatEuro = useCallback(
    (amount: number): string => amount.toLocaleString(userLocale, { style: "currency", currency: "EUR" }),
    [userLocale]
  );

  const expenseTotal = getExpenseTotal(euroSubscriptions, euroMonthPurchases, month, year);
  const incomeTotal = getIncomeTotal(euroIncomes, month, year);
  const dayTotals = useMemo(
    () => getDayTotals(euroSubscriptions, euroIncomes, euroMonthPurchases, month, year),
    [euroSubscriptions, euroIncomes, euroMonthPurchases, month, year]
  );

  const changeBudgetGroup = (key: string, group: BudgetGroup): void => {
    const choices = { ...budgetChoices, [key]: group };
    setBudgetChoices(choices);
    saveBudgetChoices(choices);
  };

  const isSubscriptionEditable = useCallback(
    (subscription: Subscription) => isOwnedByCurrentUser(subscription.userId),
    [isOwnedByCurrentUser]
  );

  const cardBills = useMemo(
    () => getCardBills(euroSubscriptions, euroPurchases, creditCards, month, year),
    [euroSubscriptions, euroPurchases, creditCards, month, year]
  );
  const getBillsForDay = (day: number, month: number, year: number) =>
    cardBills.filter((bill) => bill.debitDate === toIsoDate(year, month, day));

  const calculateTotalSpent = (subscription: Subscription): string => {
    const totalSpent = countPaymentsUntil(subscription, formatISODate(new Date())) * subscription.amount;

    return totalSpent.toLocaleString(userLocale, {
      style: "currency",
      currency: normalizeCurrency(subscription.currency),
    });
  };

  const askForDayUpdate = (subscription: Subscription, targetDay: number): void => {
    setDayUpdateError(null);
    setPendingDayUpdate({ subscription, targetDay });
  };

  const cancelDayUpdate = (): void => {
    setPendingDayUpdate(null);
    setDayUpdateError(null);
  };

  const confirmDayUpdate = async (): Promise<void> => {
    if (!pendingDayUpdate) {
      return;
    }
    if (!isSubscriptionEditable(pendingDayUpdate.subscription)) {
      cancelDayUpdate();
      return;
    }

    try {
      await update(pendingDayUpdate.subscription.id, {
        dayOfMonth: pendingDayUpdate.targetDay,
      });
      cancelDayUpdate();
    } catch (err) {
      setDayUpdateError(getErrorText(err, t.calendar.dayUpdateFailed));
    }
  };

  useEscapeKey(cancelDayUpdate, !!pendingDayUpdate);
  useEscapeKey(() => setShowResetConfirm(false), showResetConfirm);

  // The database deletes the purchases together with their card. Card first: it may be refused.
  const removeCardWithPurchases = async (cardId: string): Promise<void> => {
    await removeCreditCard(cardId);
    await removePurchasesOfCard(cardId);
  };

  const confirmResetData = async (): Promise<void> => {
    try {
      setResettingData(true);
      setResetError(null);

      if (inDemoMode) {
        window.location.reload();
        return;
      }

      await Promise.all(ownedSubscriptions.map((subscription) => remove(subscription.id)));
      await Promise.all(ownedIncomes.map((income) => removeIncome(income.id)));
      await Promise.all(ownedCreditCards.map((card) => removeCardWithPurchases(card.id)));
      await removePurchasesOfCard(null);
      await Promise.all(limits.map((limit) => removeLimit(limit.id)));
      replaceAccounts([]);

      setShowResetConfirm(false);
      popups.closeSubscriptions();
      setPendingDayUpdate(null);
      setDayUpdateError(null);
      setSelectedDay(null);
      setShowSpendingChart(false);
      setShowAddForm(false);
      setEditingSubscription(null);
      setShowImport(false);
      setCurrentDate(new Date());
    } catch (err) {
      setResetError(getErrorText(err, t.calendar.resetFailed));
    } finally {
      setResettingData(false);
    }
  };

  // A list that failed to load would be missing from the backup without notice.
  const listFailed = !!incomesError || !!creditCardsError || !!purchasesError || !!limitsError;
  const backupUnavailable = incomesLoading || creditCardsLoading || purchasesLoading || limitsLoading || accountsLoading || listFailed;
  const isEmptyAccount =
    !backupUnavailable &&
    [subscriptions, incomes, creditCards, purchases, limits].every((list) => list.length === 0);
  const handleBackup = (): void =>
    downloadBackup({
      subscriptions: ownedSubscriptions,
      incomes: ownedIncomes,
      creditCards: ownedCreditCards,
      cardPurchases: purchases,
      spendingLimits: limits,
      accounts,
    });

  const handleRestored = (): void => {
    void Promise.all([refreshSubscriptions(), refreshIncomes(), refreshCreditCards(), refreshPurchases(), refreshLimits()]);
  };

  // Function to handle day click (for mobile view)
  const handleDayClick = (
    day: number,
    month: number,
    year: number,
    subscriptions: Subscription[],
    dayIncomes: Income[]
  ) => {
    // Show overlay whenever there's any financial activity on this day
    if (
      subscriptions.length > 0 ||
      dayIncomes.length > 0 ||
      getBillsForDay(day, month, year).length > 0 ||
      getPurchasesForDay(day, month, year).length > 0
    ) {
      setSelectedDay({ day, month, year, subscriptions, incomes: dayIncomes });
    }
  };

  // From the list of upcoming days, which may be in the next month
  const openDay = (date: string): void => {
    const [dayYear, dayMonth, day] = date.split("-").map(Number);
    setCurrentDate(new Date(dayYear, dayMonth - 1, 1));
    setSelectedDay({
      day,
      month: dayMonth - 1,
      year: dayYear,
      subscriptions: getSubscriptionsForDay(day, subscriptions, dayMonth - 1, dayYear),
      incomes: getIncomesForDay(day, incomes, dayMonth - 1, dayYear),
    });
  };

  // Function to close the day overlay
  const closeDayOverlay = () => {
    setSelectedDay(null);
  };

  if (loading) {
    return <LoadingScreen content="calendar" />;
  }

  if (error) {
    return (
      <div className={`p-4 max-w-[1700px] mx-auto ${isDarkMode ? "bg-gray-900 text-white" : "bg-white text-gray-800"}`}>
        <div className="bg-red-500 text-white p-4 rounded mb-4">{t.calendar.loadFailed}</div>
        <button onClick={toggleDemoMode} className="text-xs underline">{t.calendar.errorWithDemoFallback}</button>
      </div>
    );
  }

  return (
    <div className="flex justify-center items-start min-h-screen py-2 sm:py-4">
      <div className={`max-w-[1700px] w-full mx-auto ${isDarkMode ? "bg-gray-900 text-white" : "bg-white text-gray-800"} rounded-lg shadow-lg`}>
        {pendingDayUpdate && (
          <DayUpdateDialog
            subscription={pendingDayUpdate.subscription}
            targetDay={pendingDayUpdate.targetDay}
            error={dayUpdateError}
            isDarkMode={isDarkMode}
            onConfirm={confirmDayUpdate}
            onCancel={cancelDayUpdate}
          />
        )}

        {showResetConfirm && (
          <ResetDialog
            counts={{
              subscriptions: ownedSubscriptions.length,
              incomes: ownedIncomes.length,
              creditCards: ownedCreditCards.length,
              purchases: purchasesError ? null : purchases.length,
              limits: limits.length,
              accounts: accounts.length,
            }}
            inDemoMode={inDemoMode}
            isDarkMode={isDarkMode}
            backupUnavailable={backupUnavailable}
            resetting={resettingData}
            error={resetError}
            onBackup={handleBackup}
            onConfirm={confirmResetData}
            onCancel={() => setShowResetConfirm(false)}
          />
        )}

        {selectedSubscription && (
          <SubscriptionDetail
            subscription={selectedSubscription}
            position={hoverPosition}
            isDarkMode={isDarkMode}
            userLocale={userLocale}
            calculateTotalSpent={calculateTotalSpent}
            positionType="click"
            readOnlyLabel={!isSubscriptionEditable(selectedSubscription) ? t.calendar.sharedReadOnlyLabel : undefined}
            onClose={() => {
              setSelectedSubscription(null);
            }}
            onEdit={
              isSubscriptionEditable(selectedSubscription)
                ? (sub) => {
                    setEditingSubscription(sub);
                    setSelectedSubscription(null);
                  }
                : undefined
            }
            onDelete={
              isSubscriptionEditable(selectedSubscription)
                ? async (id) => {
                    await remove(id);
                    setSelectedSubscription(null);
                  }
                : undefined
            }
          />
        )}

        {hoveredSubscription && !selectedSubscription && (
          <SubscriptionDetail
            subscription={hoveredSubscription}
            position={hoverPosition}
            isDarkMode={isDarkMode}
            userLocale={userLocale}
            calculateTotalSpent={calculateTotalSpent}
            positionType="hover"
          />
        )}

        {selectedIncome && (
          <IncomeDetail
            income={selectedIncome}
            position={incomeHoverPosition}
            isDarkMode={isDarkMode}
            userLocale={userLocale}
            positionType="click"
            onClose={() => setSelectedIncome(null)}
            readOnlyLabel={!isOwnedByCurrentUser(selectedIncome.userId) ? t.calendar.sharedReadOnlyLabel : undefined}
            onEdit={
              isOwnedByCurrentUser(selectedIncome.userId)
                ? (income) => {
                    setSelectedIncome(null);
                    setIncomeInForm(income);
                  }
                : undefined
            }
            onDelete={
              isOwnedByCurrentUser(selectedIncome.userId)
                ? async (id) => {
                    await removeIncome(id);
                    setSelectedIncome(null);
                  }
                : undefined
            }
          />
        )}

        {hoveredIncome && !selectedIncome && (
          <IncomeDetail
            income={hoveredIncome}
            position={incomeHoverPosition}
            isDarkMode={isDarkMode}
            userLocale={userLocale}
            positionType="hover"
          />
        )}

        {/* Add / Edit subscription form */}
        {(showAddForm || editingSubscription) && (
          <SubscriptionForm
            isDarkMode={isDarkMode}
            subscription={editingSubscription ?? undefined}
            creditCards={creditCards}
            onSave={async (input, changeFrom) => {
              if (editingSubscription) {
                await saveEntry(editingSubscription, input, changeFrom, {
                  update: (changes) => update(editingSubscription.id, changes),
                  create,
                });
                setEditingSubscription(null);
              } else {
                await add(input);
                setShowAddForm(false);
              }
            }}
            onCancel={() => { setShowAddForm(false); setEditingSubscription(null); }}
          />
        )}

        {incomeInForm && (
          <IncomeForm
            key={incomeInForm === "new" ? "new" : incomeInForm.id}
            income={incomeInForm === "new" ? undefined : incomeInForm}
            isDarkMode={isDarkMode}
            onAdd={addIncome}
            onUpdate={updateIncome}
            onSaved={() => setIncomeInForm(null)}
            onCancel={() => setIncomeInForm(null)}
          />
        )}

        {/* CSV Import modal */}
        {showImport && (
          <ImportModal
            isDarkMode={isDarkMode}
            existingSubscriptions={ownedSubscriptions}
            existingIncomes={ownedIncomes}
            creditCards={ownedCreditCards}
            onImport={async (inputs) => {
              await addMany(inputs);
              setShowImport(false);
            }}
            onImportIncomes={async (inputs) => {
              for (const input of inputs) {
                await addIncome(input);
              }
              setShowImport(false);
            }}
            onCancel={() => setShowImport(false)}
          />
        )}

        {showRestore && (
          <RestoreDialog
            hasEntries={
              ownedSubscriptions.length + ownedIncomes.length + ownedCreditCards.length + purchases.length + limits.length > 0
            }
            isDarkMode={isDarkMode}
            userLocale={userLocale}
            accountCount={accounts.length}
            onLoadAccounts={replaceAccounts}
            onRestored={handleRestored}
            onClose={() => setShowRestore(false)}
          />
        )}

        {statementCard && (
          <CardStatementImport
            card={statementCard}
            existingPurchases={purchases}
            subscriptions={ownedSubscriptions}
            isDarkMode={isDarkMode}
            userLocale={userLocale}
            onImport={addPurchases}
            onClose={() => setStatementCard(null)}
          />
        )}

        {/* Day detail overlay — mobile bottom sheet, desktop centered modal */}
        {selectedDay && (
          <DaySubscriptionsOverlay
            day={selectedDay.day}
            month={selectedDay.month}
            year={selectedDay.year}
            subscriptions={selectedDay.subscriptions}
            incomes={selectedDay.incomes}
            expenseTotal={sumInEuro(
              [
                ...selectedDay.subscriptions,
                ...getPurchasesForDay(selectedDay.day, selectedDay.month, selectedDay.year),
              ],
              rates
            )}
            incomeTotal={sumInEuro(selectedDay.incomes, rates)}
            bills={getBillsForDay(selectedDay.day, selectedDay.month, selectedDay.year)}
            purchases={getPurchasesForDay(selectedDay.day, selectedDay.month, selectedDay.year)}
            allPurchases={purchases}
            onRemovePurchase={removePurchase}
            onPurchaseCategoryChange={setPurchaseCategory}
            creditCards={creditCards}
            userLocale={userLocale}
            isDarkMode={isDarkMode}
            onClose={closeDayOverlay}
            onSubscriptionClick={handleSubscriptionClick}
            onIncomeClick={popups.handleIncomeClick}
          />
        )}

        {/* Spending Chart */}
        <SpendingChart
          subscriptions={getExpenseEntries(euroSubscriptions, euroMonthPurchases, month, year, t.purchaseCategories.names)}
          totalSpend={expenseTotal}
          userLocale={userLocale}
          isDarkMode={isDarkMode}
          isVisible={showSpendingChart}
          onClose={() => setShowSpendingChart(false)}
        />

        {/* Income Chart */}
        <IncomeChart
          incomes={getIncomeEntries(euroIncomes, month, year)}
          totalIncome={incomeTotal}
          userLocale={userLocale}
          isDarkMode={isDarkMode}
          isVisible={showIncomeChart}
          onClose={() => setShowIncomeChart(false)}
        />

        {showBudgetChart && (
          <BudgetChart
            items={getBudgetItems(euroSubscriptions, euroMonthPurchases, month, year, t.purchaseCategories.names, budgetChoices)}
            income={incomeTotal}
            expenses={expenseTotal}
            userLocale={userLocale}
            isDarkMode={isDarkMode}
            month={month}
            year={year}
            getYear={(shown) => getYearOverview(euroSubscriptions, euroIncomes, euroPurchases, shown, t.purchaseCategories.names, budgetChoices)}
            onGroupChange={changeBudgetGroup}
            onClose={() => setShowBudgetChart(false)}
          />
        )}

        <div className="p-3 sm:p-4 md:p-6">
          <CalendarHeader
            currentDate={currentDate}
            expenseTotal={formatEuro(expenseTotal)}
            incomeTotal={formatEuro(incomeTotal)}
            left={formatEuro(incomeTotal - expenseTotal)}
            isLeftNegative={incomeTotal < expenseTotal}
            isCurrentMonth={isCurrentMonth}
            isFutureMonth={currentDate > new Date()}
            inDemoMode={inDemoMode}
            isDarkMode={isDarkMode}
            userLocale={userLocale}
            onNavigate={navigateMonth}
            onToday={() => setCurrentDate(new Date())}
            onToggleDarkMode={toggleDarkMode}
            onSignOut={handleSignOut}
            onShowExpenses={() => setShowSpendingChart(true)}
            onShowIncomes={() => setShowIncomeChart(true)}
            onShowBudget={() => setShowBudgetChart(true)}
            onAdd={() => setShowAddForm(true)}
            onImport={() => setShowImport(true)}
          />

          {inDemoMode && (
            <div className="mb-4 p-2 bg-purple-100 dark:bg-purple-900/40 border border-purple-300 dark:border-purple-700 rounded-md text-purple-900 dark:text-purple-200 flex flex-wrap items-center">
              <span className="mr-2">🔍</span>
              <span className="text-sm">{t.nav.demoModeActive}</span>
              <button onClick={toggleDemoMode} className="text-xs underline ml-auto">{t.nav.exitDemoLink}</button>
            </div>
          )}

          {!inDemoMode && sharedSubscriptions.length > 0 && (
            <div className="mb-4 p-2 bg-amber-100 dark:bg-amber-900/40 border border-amber-300 dark:border-amber-700 rounded-md text-amber-900 dark:text-amber-200 text-sm">
              {tpl(t.calendar.sharedReadOnlyInfo, { count: sharedSubscriptions.length })}
            </div>
          )}

          <ExchangeRateNote
            currencies={foreignCurrencies}
            rates={rates}
            failed={ratesFailed}
            isDarkMode={isDarkMode}
            userLocale={userLocale}
          />

          {isEmptyAccount && (
            <div className="mb-4">
              <EmptyState
                title={t.emptyState.startTitle}
                text={t.emptyState.startText}
                actions={[
                  { label: t.emptyState.addIncome, onClick: () => setIncomeInForm("new") },
                  { label: t.nav.restoreBackup, onClick: () => setShowRestore(true) },
                ]}
              />
            </div>
          )}

          <CalendarGrid
            currentDate={currentDate}
            subscriptions={subscriptions}
            incomes={incomes}
            dayTotals={dayTotals}
            creditCards={creditCards}
            getBillsForDay={getBillsForDay}
            getPurchasesForDay={getPurchasesForDay}
            popups={popups}
            isSubscriptionEditable={isSubscriptionEditable}
            formatAmount={formatEuro}
            isDarkMode={isDarkMode}
            userLocale={userLocale}
            onDayClick={handleDayClick}
            onMoveSubscription={askForDayUpdate}
          />

          {isCurrentMonth && (
            <UpcomingDays
              days={getUpcomingDays(
                { subscriptions: euroSubscriptions, incomes: euroIncomes, creditCards, purchases: euroPurchases },
                formatISODate(new Date()),
                5
              )}
              formatAmount={formatEuro}
              isDarkMode={isDarkMode}
              userLocale={userLocale}
              onDayClick={openDay}
            />
          )}

          <div className="mt-4 mb-2 flex gap-1 sm:gap-2">
            {([
              ["overview", t.calendar.tabOverview],
              ["entries", t.calendar.tabEntries],
              ["insights", t.calendar.tabInsights],
              ["manage", t.calendar.tabManage],
            ] as const).map(([tab, label]) => (
              <button
                key={tab}
                type="button"
                aria-pressed={activeTab === tab}
                onClick={() => setActiveTab(tab)}
                className={`flex-1 sm:flex-none px-1 sm:px-3 py-2 sm:py-1.5 rounded-md text-sm font-medium border transition-colors ${
                  activeTab === tab
                    ? "bg-blue-600 text-white border-blue-500"
                    : isDarkMode
                    ? "border-gray-600 text-gray-300 hover:bg-gray-800"
                    : "border-gray-300 text-gray-700 hover:bg-gray-100"
                }`}
              >
                {label}
                {tab === "insights" && categoryQuestions.length > 0 && (
                  <span
                    className="ml-1.5 inline-block min-w-5 rounded-full bg-amber-300 px-1.5 text-xs leading-5 text-gray-900"
                    title={tpl(t.categoryQuestions.title, { count: categoryQuestions.length })}
                  >
                    {categoryQuestions.length}
                  </span>
                )}
              </button>
            ))}
          </div>

          <div className="space-y-1.5 sm:space-y-2">
            {activeTab === "overview" && (
              <>
                <SpendingLimits
                  limits={limits}
                  loading={limitsLoading || purchasesLoading}
                  loadError={limitsError ?? purchasesError}
                  purchases={euroPurchases}
                  creditCards={creditCards}
                  month={month}
                  year={year}
                  isDarkMode={isDarkMode}
                  userLocale={userLocale}
                  onAdd={addLimit}
                  onUpdate={updateLimit}
                  onRemove={removeLimit}
                />

                {!accountsLoading && (
                  <Accounts
                    accounts={accounts}
                    balances={accountBalances}
                    skipped={accountsSkipped}
                    subscriptions={euroSubscriptions}
                    todayIso={todayIso}
                    isDarkMode={isDarkMode}
                    userLocale={userLocale}
                    onAdd={addAccounts}
                    onUpdate={updateAccount}
                    onRemove={removeAccount}
                    onSkip={setAccountsSkipped}
                    onLoadBackup={inDemoMode ? undefined : () => setShowRestore(true)}
                  />
                )}

                {isEmptyAccount && (
                  <EmptyState title={t.emptyState.forecastTitle} text={t.emptyState.forecastText} />
                )}

                {!isEmptyAccount && <CashFlowProjection
                  accounts={accounts}
                  balances={accountBalances}
                  subscriptions={euroSubscriptions}
                  creditCards={creditCards}
                  purchases={euroPurchases}
                  incomes={euroIncomes}
                  isDarkMode={isDarkMode}
                  userLocale={userLocale}
                />}

                {!isEmptyAccount && <MonthlySummaryTable
                  subscriptions={subscriptions}
                  purchases={monthPurchases}
                  dayTotals={dayTotals}
                  month={month}
                  year={year}
                  userLocale={userLocale}
                  isDarkMode={isDarkMode}
                  onSubscriptionClick={handleSubscriptionClick}
                  onSubscriptionHover={handleSubscriptionHover}
                  onSubscriptionLeave={handleSubscriptionLeave}
                  onDayClick={(day) => openDay(toIsoDate(year, month, day))}
                />}
              </>
            )}

            {activeTab === "entries" && (
              <EntryList
                subscriptions={subscriptions}
                incomes={incomes}
                creditCards={creditCards}
                incomesLoading={incomesLoading}
                incomesFailed={!!incomesError}
                isDarkMode={isDarkMode}
                userLocale={userLocale}
                onSubscriptionClick={handleSubscriptionClick}
                onIncomeClick={popups.handleIncomeClick}
                onAddSubscription={() => setShowAddForm(true)}
                onAddIncome={() => setIncomeInForm("new")}
              />
            )}

            {activeTab === "manage" && (
              <>
                <CreditCardManager
                  creditCards={ownedCreditCards}
                  allCreditCards={creditCards}
                  cardsUnavailable={creditCardsLoading || !!creditCardsError}
                  subscriptions={ownedSubscriptions}
                  isDarkMode={isDarkMode}
                  onAdd={addCreditCard}
                  onUpdate={updateCreditCard}
                  onRemove={removeCardWithPurchases}
                  purchases={purchases}
                  purchasesUnavailable={purchasesLoading || !!purchasesError}
                  purchasesError={purchasesError}
                  onImportStatement={setStatementCard}
                  onRemovePurchases={removePurchasesOfCard}
                />

                <SharingManager
                  shares={shares}
                  isDarkMode={isDarkMode}
                  onAdd={async (viewerEmail) => addShare({ viewerEmail })}
                  onRemove={removeShare}
                />

                <DataSection
                  isDemo={inDemoMode}
                  isDarkMode={isDarkMode}
                  backupUnavailable={backupUnavailable}
                  loadFailed={listFailed}
                  onBackup={handleBackup}
                  onRestore={() => setShowRestore(true)}
                  onReset={() => setShowResetConfirm(true)}
                />
              </>
            )}

            {activeTab === "insights" && (
              <>
                {!purchasesLoading && !purchasesError && !purchases.some(({ purchaseDate }) => purchaseDate.startsWith(`${year}-`)) && (
                  purchases.length === 0 ? (
                    <EmptyState
                      title={t.emptyState.purchasesTitle}
                      text={t.emptyState.purchasesText}
                      actions={[{ label: t.emptyState.openManage, onClick: () => setActiveTab("manage") }]}
                    />
                  ) : (
                    <EmptyState
                      title={tpl(t.emptyState.noPurchasesInYear, { year })}
                      text={t.emptyState.noPurchasesInYearText}
                    />
                  )
                )}

                <PurchaseSpending
                  purchases={euroPurchases}
                  questions={categoryQuestions}
                  year={year}
                  isDarkMode={isDarkMode}
                  userLocale={userLocale}
                  onCategoryChange={setPurchaseCategory}
                />

                <ShopRefunds
                  purchases={euroPurchases}
                  creditCards={creditCards}
                  year={year}
                  isDarkMode={isDarkMode}
                  userLocale={userLocale}
                />

                <HealthRefunds
                  purchases={euroPurchases}
                  subscriptions={euroSubscriptions}
                  year={year}
                  isDarkMode={isDarkMode}
                  userLocale={userLocale}
                />

                {subscriptions.length === 0 && (
                  <EmptyState
                    title={t.emptyState.trendsTitle}
                    text={t.emptyState.trendsText}
                    actions={[{ label: t.nav.addSubscriptionButton, onClick: () => setShowAddForm(true) }]}
                  />
                )}

                {subscriptions.length > 0 && <SubscriptionTrends
                  subscriptions={euroSubscriptions}
                  userLocale={userLocale}
                  isDarkMode={isDarkMode}
                  lastFetchTime={loadedAt}
                  currentMonth={month}
                  currentYear={year}
                />}

                <YearlyProjection
                  subscriptions={euroSubscriptions}
                  userLocale={userLocale}
                  isDarkMode={isDarkMode}
                />
              </>
            )}
          </div>

          <div className="mt-6 pt-4 border-t border-gray-500/40 flex flex-wrap items-center justify-between gap-3">
            <button
              onClick={toggleDemoMode}
              className={`px-3 py-2 rounded-md border text-xs sm:text-sm font-medium transition-colors ${
                isDarkMode ? "border-gray-600 text-gray-300 hover:bg-gray-700" : "border-gray-300 text-gray-700 hover:bg-gray-100"
              }`}
            >
              {inDemoMode ? `🔴 ${t.nav.exitDemoMode}` : `🔍 ${t.nav.enterDemoMode}`}
            </button>
            <AppVersion isDarkMode={isDarkMode} />
          </div>
        </div>
      </div>
    </div>
  );
};

export default SubscriptionCalendar;
