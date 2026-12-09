"use client";

import React, { useState, useEffect, useMemo, useRef } from "react";
import { apiGet, apiPut, apiPost, getToken } from "@/lib/api-client";
import { useRole } from "@/context/RoleContext";
import { calculateSalaryStructure, validateSalaryCompliance } from "@/lib/salaryCalculatorEngine";
import {
  Users,
  Search,
  Filter,
  FileSpreadsheet,
  Upload,
  Download,
  Building2,
  RefreshCw,
  Edit,
  CheckCircle2,
  AlertTriangle,
  ArrowUpDown,
  SlidersHorizontal,
  ChevronLeft,
  ChevronRight,
  TrendingDown,
  TrendingUp,
  Lock,
  ShieldAlert,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";

interface EmployeeRosterRow {
  employeeId: number;
  empCode: string;
  name: string;
  designation: string;
  companyName: string;
  companyId: number;
  officeName: string;
  officeId: number;
  state: string;
  wagesCategory: string;
  minimumWageMonthly: number;
  structureId?: number;
  calculationBasis: string;
  annualCTC: number;
  monthlyCTC: number;
  annualGross: number;
  monthlyGross: number;
  annualBasic: number;
  monthlyBasic: number;
  annualHra: number;
  monthlyHra: number;
  annualSpecialAllowance: number;
  monthlySpecialAllowance: number;
  employerPfAnnual: number;
  employerEsicAnnual: number;
  gratuityAnnual: number;
  statutoryBonusAnnual: number;
  exgratiaBonusAnnual: number;
  employeePfAnnual: number;
  employeeEsicAnnual: number;
  ptAnnual: number;
  totalDeductionsAnnual: number;
  netTakeHomeAnnual: number;
  netTakeHomeMonthly: number;
  currentTakeHomeMonthly: number;
  differenceInTakeHome: number;
  basicCalculatedOn: string;
  isSpecialAllowanceNegative: boolean;
  pfApplicable: boolean;
  esicApplicable: boolean;
  bonusApplicable: boolean;
  isMetro?: boolean;
  hraPct?: number;
  hraApplicable?: boolean;
  structureMode?: string;
  ptMonthly?: number;
  ptApplicable?: boolean;
  compliance?: { compliant: boolean; issues: string[]; warnings?: string[]; hraRule?: string };
}

export function SalaryStructureRoster() {
  const { role, hasPermission, hasDirectPermission } = useRole();
  const isManagement =
    role === "SUPER_ADMIN" ||
    role === "ADMIN" ||
    hasDirectPermission("payroll:approve_salary_change") ||
    hasPermission("PAYROLL", "APPROVE");
  const canRequestSalaryChange =
    isManagement ||
    hasDirectPermission("payroll:manage_salary_request") ||
    hasPermission("PAYROLL", "UPDATE");

  const [roster, setRoster] = useState<EmployeeRosterRow[]>([]);
  const [minWageCatalog, setMinWageCatalog] = useState<Record<string, Record<string, number>>>({});
  const [activeRule, setActiveRule] = useState<any>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [search, setSearch] = useState<string>("");
  const [companyFilter, setCompanyFilter] = useState<string>("ALL");
  const [stateFilter, setStateFilter] = useState<string>("ALL");
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [statusNotice, setStatusNotice] = useState<{ type: "success" | "pending" | "error"; text: string } | null>(null);
  const itemsPerPage = 15;

  // Edit Modal State
  const [editingRow, setEditingRow] = useState<EmployeeRosterRow | null>(null);
  const [editStructureMode, setEditStructureMode] = useState<"standard" | "manual">("standard");
  const [editSyncGlobalRules, setEditSyncGlobalRules] = useState<boolean>(true);
  const [editBasis, setEditBasis] = useState<string>("CTC");
  const [editAmount, setEditAmount] = useState<string>("");
  const [editState, setEditState] = useState<string>("MP");
  const [editCategory, setEditCategory] = useState<string>("Skilled");
  const [editIsMetro, setEditIsMetro] = useState<boolean>(false);
  const [editHraApplicable, setEditHraApplicable] = useState<boolean>(true);
  const [editPfApplicable, setEditPfApplicable] = useState<boolean>(false);
  const [editEsicApplicable, setEditEsicApplicable] = useState<boolean>(false);
  const [editPtApplicable, setEditPtApplicable] = useState<boolean>(true);
  const [editBonusApplicable, setEditBonusApplicable] = useState<boolean>(false);
  const [editManualBasic, setEditManualBasic] = useState<string>("");
  const [editManualHra, setEditManualHra] = useState<string>("");
  const [editManualSpecial, setEditManualSpecial] = useState<string>("");
  const [editChangeType, setEditChangeType] = useState<string>("RESTRUCTURE");
  const [editReason, setEditReason] = useState<string>("");
  const [editError, setEditError] = useState<string | null>(null);
  const [savingEdit, setSavingEdit] = useState<boolean>(false);

  // Import Modal State
  const [isImportModalOpen, setIsImportModalOpen] = useState<boolean>(false);
  const [uploadingFile, setUploadingFile] = useState<boolean>(false);
  const [importMessage, setImportMessage] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const loadRoster = async () => {
    setLoading(true);
    try {
      const [res, mwRes, ruleRes] = await Promise.all([
        apiGet<any>("/payroll/salary-structures"),
        apiGet<any>("/payroll/minimum-wages").catch(() => null),
        apiGet<any>("/payroll/rules/active").catch(() => null),
      ]);
      const list = Array.isArray(res) ? res : (res?.data || res?.rows || []);
      setRoster(list);
      const mwData = mwRes?.data || mwRes;
      if (mwData?.matrix) {
        setMinWageCatalog(mwData.matrix);
      }
      if (ruleRes?.data || ruleRes) {
        setActiveRule(ruleRes?.data || ruleRes);
      }
    } catch (err) {
      console.error("Failed to load salary structures roster:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadRoster();
  }, []);

  // Filter lists
  const companiesList = useMemo(() => {
    const set = new Set(roster.map((r) => r.companyName).filter(Boolean));
    return ["ALL", ...Array.from(set)];
  }, [roster]);

  const statesList = useMemo(() => {
    const set = new Set(roster.map((r) => r.state).filter(Boolean));
    return ["ALL", ...Array.from(set)];
  }, [roster]);

  // Filtered rows
  const filteredRows = useMemo(() => {
    let result = roster;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      result = result.filter(
        (r) =>
          r.name.toLowerCase().includes(q) ||
          r.empCode.toLowerCase().includes(q) ||
          r.designation.toLowerCase().includes(q) ||
          r.officeName.toLowerCase().includes(q)
      );
    }
    if (companyFilter !== "ALL") {
      result = result.filter((r) => r.companyName === companyFilter);
    }
    if (stateFilter !== "ALL") {
      result = result.filter((r) => r.state === stateFilter);
    }
    return result;
  }, [roster, search, companyFilter, stateFilter]);

  // Pagination
  const totalPages = Math.ceil(filteredRows.length / itemsPerPage) || 1;
  const paginatedRows = useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage;
    return filteredRows.slice(start, start + itemsPerPage);
  }, [filteredRows, currentPage]);

  const fmt = (n: number) => `₹${Number(n || 0).toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;

  const availableStates = useMemo(() => {
    const keys = Object.keys(minWageCatalog);
    return keys.length > 0 ? keys : ["MP", "Lucknow", "Rajsthan", "Nagpur"];
  }, [minWageCatalog]);

  const editMinWage = useMemo(() => {
    return minWageCatalog[editState]?.[editCategory] || editingRow?.minimumWageMonthly || 15294;
  }, [minWageCatalog, editState, editCategory, editingRow]);

  const editPreview = useMemo(() => {
    if (!editingRow) return null;
    if (editStructureMode === "manual") {
      const basicM = parseFloat(editManualBasic) || 0;
      const hraM = editHraApplicable ? (parseFloat(editManualHra) || 0) : 0;
      const specM = parseFloat(editManualSpecial) || 0;
      const grossM = Math.max(0, basicM + hraM + specM);
      const compliance = validateSalaryCompliance({
        grossMonthly: grossM,
        basicMonthly: basicM,
        hraMonthly: hraM,
        minimumWageMonthly: editMinWage,
        isMetro: editIsMetro,
        hraApplicable: editHraApplicable,
        esicApplicable: editEsicApplicable,
        esicWageLimit: Number(activeRule?.esic_wage_ceiling ?? 21000),
        state: editState,
        basicPct: Number(activeRule?.basic_pct ?? 0.50),
        hraMetroPct: Number(activeRule?.hra_metro_pct ?? 0.50),
        hraNonMetroPct: Number(activeRule?.hra_non_metro_pct ?? 0.40),
      });
      return {
        grossMonthly: grossM,
        basicMonthly: basicM,
        hraMonthly: hraM,
        compliance,
      };
    }
    const res = calculateSalaryStructure({
      basis: editBasis as "CTC" | "Gross" | "Net Take Home",
      amount: parseFloat(editAmount) || 0,
      isMonthly: false,
      state: editState,
      wagesCategory: editCategory,
      minimumWage: editMinWage,
      basicPct: Number(activeRule?.basic_pct ?? 0.5),
      isMetro: editIsMetro,
      hraApplicable: editHraApplicable,
      hraPct: editHraApplicable
        ? (editIsMetro ? Number(activeRule?.hra_metro_pct ?? 0.5) : Number(activeRule?.hra_non_metro_pct ?? 0.4))
        : 0,
      pfApplicable: editPfApplicable,
      pfWageLimit: Number(activeRule?.pf_wage_ceiling ?? 15000),
      employerPfPct: Number(activeRule?.pf_employer_rate ?? 0.13),
      employeePfPct: Number(activeRule?.pf_employee_rate ?? 0.12),
      esicApplicable: editEsicApplicable,
      esicCalcBase: activeRule?.esic_calc_base_default || "Gross",
      esicWageLimit: Number(activeRule?.esic_wage_ceiling ?? 21000),
      employerEsicPct: Number(activeRule?.esic_employer_rate ?? 0.0325),
      employeeEsicPct: Number(activeRule?.esic_employee_rate ?? 0.0075),
      gratuityPct: Number(activeRule?.gratuity_rate ?? 0.0481),
      bonusPct: Number(activeRule?.bonus_rate ?? 0.0833),
      bonusWageLimit: Number(activeRule?.bonus_wage_ceiling ?? 21000),
      hraMetroPct: Number(activeRule?.hra_metro_pct ?? 0.50),
      hraNonMetroPct: Number(activeRule?.hra_non_metro_pct ?? 0.40),
      bonusApplicable: editBonusApplicable,
      ptApplicable: editPtApplicable,
    } as any);
    return {
      grossMonthly: res.monthly.gross,
      basicMonthly: res.monthly.basic,
      hraMonthly: res.monthly.hra,
      compliance: res.meta.compliance,
    };
  }, [
    editingRow, editStructureMode, editBasis, editAmount, editState, editCategory,
    editMinWage, editIsMetro, editHraApplicable, editPfApplicable, editEsicApplicable,
    editBonusApplicable, editPtApplicable, editManualBasic, editManualHra, editManualSpecial,
    activeRule,
  ]);

  // Handle Edit Save
  const handleSaveEdit = async () => {
    if (!editingRow) return;
    setEditError(null);
    if (editingRow.structureId && !editReason.trim()) {
      setEditError("Prior Management Approval policy: Please provide a mandatory Reason for Change.");
      return;
    }
    if (editPreview?.compliance && !editPreview.compliance.compliant) {
      setEditError(editPreview.compliance.issues.join(" "));
      return;
    }
    setSavingEdit(true);
    try {
      const payload: Record<string, unknown> = {
        structure_mode: editStructureMode,
        sync_with_global_rules: editStructureMode === "standard" ? editSyncGlobalRules : false,
        calculation_basis: editBasis,
        amount: parseFloat(editAmount) || 0,
        isMonthly: false,
        state: editState,
        wages_category: editCategory,
        is_metro: editIsMetro,
        hra_applicable: editHraApplicable,
        hra_pct: editHraApplicable ? (editIsMetro ? Number(activeRule?.hra_metro_pct ?? 0.5) : Number(activeRule?.hra_non_metro_pct ?? 0.4)) : 0,
        pf_applicable: editPfApplicable,
        esic_applicable: editEsicApplicable,
        pt_applicable: editPtApplicable,
        bonus_applicable: editBonusApplicable,
        current_take_home: editingRow.currentTakeHomeMonthly,
        change_type: editChangeType,
        reason: editReason.trim(),
      };
      if (editStructureMode === "manual") {
        payload.basic_salary = parseFloat(editManualBasic) || 0;
        payload.hra = editHraApplicable ? (parseFloat(editManualHra) || 0) : 0;
        payload.special_allowance = parseFloat(editManualSpecial) || 0;
      }

      const res = await apiPut<any>(`/payroll/salary-structures/${editingRow.employeeId}`, payload);
      setEditingRow(null);
      if (res?.pending_approval) {
        setStatusNotice({
          type: "pending",
          text: res?.message || `Salary change request for ${editingRow.name} submitted for prior Management Approval.`,
        });
      } else {
        setStatusNotice({
          type: "success",
          text: `Salary structure updated for ${editingRow.name}.`,
        });
        await loadRoster();
      }
    } catch (err: any) {
      console.error("Error updating structure:", err);
      setEditError(err?.message || "Failed to update salary structure.");
    } finally {
      setSavingEdit(false);
    }
  };

  // Open Edit Modal
  const openEditModal = (row: EmployeeRosterRow) => {
    setEditError(null);
    setEditingRow(row);
    setEditStructureMode(row.structureMode === "manual" ? "manual" : "standard");
    setEditSyncGlobalRules((row as any).syncWithGlobalRules !== false && row.structureMode !== "manual");
    setEditBasis(row.calculationBasis || "CTC");
    setEditAmount(String(row.annualCTC || row.annualGross || 0));
    setEditState(row.state || "MP");
    setEditCategory(row.wagesCategory || "Skilled");
    setEditIsMetro(Boolean(row.isMetro));
    setEditHraApplicable(row.hraApplicable !== false);
    setEditPfApplicable(Boolean(row.pfApplicable));
    setEditEsicApplicable(Boolean(row.esicApplicable));
    setEditPtApplicable(row.ptApplicable !== false);
    setEditBonusApplicable(Boolean(row.bonusApplicable));
    setEditManualBasic(String(row.monthlyBasic || 0));
    setEditManualHra(String(row.monthlyHra || 0));
    setEditManualSpecial(String(row.monthlySpecialAllowance || 0));
    setEditChangeType("RESTRUCTURE");
    setEditReason("");
  };

  // Handle Excel Upload
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadingFile(true);
    setImportMessage(null);

    const formData = new FormData();
    formData.append("file", file);

    try {
      const token = getToken();
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000/api/v1";
      const res = await fetch(`${apiUrl}/payroll/salary-structures/import-client-excel`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
        },
        body: formData,
      });
      const data = await res.json();
      if (data.success) {
        setImportMessage(data.message);
        await loadRoster();
      } else {
        setImportMessage(data.message || "Failed to process excel file");
      }
    } catch (err: any) {
      setImportMessage(`Upload failed: ${err.message}`);
    } finally {
      setUploadingFile(false);
    }
  };

  // Handle Excel Export Download
  const handleExportRoster = () => {
    const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000/api/v1";
    const token = getToken();
    window.open(`${apiUrl}/payroll/salary-structures/export-excel?token=${token}`, "_blank");
  };

  return (
    <div className="space-y-5">
      {/* ── TOP ACTION BAR ── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
        <div>
          <h3 className="text-base font-black text-slate-900 uppercase tracking-tight flex items-center gap-2">
            <Users className="h-5 w-5 text-blue-600" />
            Company Salary Structure Roster (83-Column Engine)
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Active roster tracking {roster.length} employees across all branches with Wage Code minimum wage compliance and take-home benchmarks.
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <Button
            variant="outline"
            size="sm"
            onClick={loadRoster}
            disabled={loading}
            className="h-9 px-3 rounded-xl border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer shadow-xs"
          >
            <RefreshCw className={`h-3.5 w-3.5 mr-1.5 ${loading ? "animate-spin" : ""}`} /> Refresh
          </Button>
          {isManagement && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => setIsImportModalOpen(true)}
              className="h-9 px-3.5 rounded-xl border-blue-200 bg-blue-50/60 hover:bg-blue-100 text-blue-800 text-xs font-black uppercase tracking-wider cursor-pointer shadow-xs"
            >
              <Upload className="h-3.5 w-3.5 mr-1.5" /> Import Client Excel
            </Button>
          )}
          <Button
            size="sm"
            onClick={handleExportRoster}
            className="h-9 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black uppercase tracking-wider cursor-pointer shadow-sm flex items-center gap-1.5"
          >
            <Download className="h-3.5 w-3.5" /> Export Spreadsheet (.xlsx)
          </Button>
        </div>
      </div>

      {statusNotice && (
        <div
          className={`p-3.5 rounded-2xl border text-xs flex items-center justify-between gap-3 ${
            statusNotice.type === "pending"
              ? "bg-amber-50 border-amber-200 text-amber-900"
              : statusNotice.type === "success"
                ? "bg-emerald-50 border-emerald-200 text-emerald-900"
                : "bg-rose-50 border-rose-200 text-rose-900"
          }`}
        >
          <span className="font-bold">{statusNotice.text}</span>
          <button
            type="button"
            onClick={() => setStatusNotice(null)}
            className="text-[10px] font-black uppercase underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* ── SEARCH & FILTER CONTROLS ── */}
      <div className="flex flex-col md:flex-row items-center gap-3 bg-white p-3 rounded-2xl border border-slate-200 shadow-sm">
        <div className="relative flex-1 w-full">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <Input
            placeholder="Search employee by name, code, designation or branch..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setCurrentPage(1);
            }}
            className="h-10 pl-10 pr-4 text-xs font-bold bg-slate-50/60 border-slate-200 rounded-xl w-full"
          />
        </div>

        <div className="flex items-center gap-2 w-full md:w-auto">
          {/* Company Filter */}
          <select
            value={companyFilter}
            onChange={(e) => {
              setCompanyFilter(e.target.value);
              setCurrentPage(1);
            }}
            className="h-10 text-xs font-bold bg-white border border-slate-200 rounded-xl px-3 text-slate-800 shadow-2xs focus:outline-none"
          >
            {companiesList.map((c) => (
              <option key={c} value={c}>
                {c === "ALL" ? "All Companies" : c}
              </option>
            ))}
          </select>

          {/* State Filter */}
          <select
            value={stateFilter}
            onChange={(e) => {
              setStateFilter(e.target.value);
              setCurrentPage(1);
            }}
            className="h-10 text-xs font-bold bg-white border border-slate-200 rounded-xl px-3 text-slate-800 shadow-2xs focus:outline-none"
          >
            {statesList.map((s) => (
              <option key={s} value={s}>
                {s === "ALL" ? "All States" : s}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* ── ROSTER TABLE ── */}
      <Card className="rounded-2xl border-slate-200 shadow-sm bg-white overflow-hidden">
        <CardContent className="p-0">
          <div className="overflow-x-auto min-h-[420px]">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[10px] font-black uppercase text-slate-600 tracking-wider">
                  <th className="py-3 px-4">Employee</th>
                  <th className="py-3 px-3">State / Category</th>
                  <th className="py-3 px-3 text-right">Floor Min Wage</th>
                  <th className="py-3 px-3 text-right">Annual CTC</th>
                  <th className="py-3 px-3 text-right">Monthly Gross</th>
                  <th className="py-3 px-3 text-right">Basic Salary</th>
                  <th className="py-3 px-3 text-right">Net Take-Home</th>
                  <th className="py-3 px-3 text-right">Previous TH</th>
                  <th className="py-3 px-3 text-center">Variance (Diff)</th>
                  <th className="py-3 px-3 text-center">Statutory</th>
                  <th className="py-3 px-4 text-center">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr>
                    <td colSpan={11} className="py-16 text-center text-slate-400 font-bold">
                      Loading salary roster records...
                    </td>
                  </tr>
                ) : paginatedRows.length === 0 ? (
                  <tr>
                    <td colSpan={11} className="py-16 text-center text-slate-400 font-bold">
                      No matching employee records found.
                    </td>
                  </tr>
                ) : (
                  paginatedRows.map((row) => (
                    <tr key={row.employeeId} className="hover:bg-slate-50/80 transition-colors">
                      {/* Employee Info */}
                      <td className="py-3 px-4">
                        <div className="flex flex-col">
                          <span className="font-black text-slate-900 text-xs">{row.name}</span>
                          <span className="text-[10px] text-slate-500 font-bold">
                            {row.empCode} • {row.designation}
                          </span>
                          <span className="text-[9px] text-blue-700 font-semibold truncate max-w-[170px]">
                            {row.companyName} • {row.officeName.replace(/^[^-—]+[-—]\s*/, "")}
                          </span>
                        </div>
                      </td>

                      {/* State & Wages Category */}
                      <td className="py-3 px-3">
                        <div className="flex flex-col items-start gap-0.5">
                          <span className="text-[11px] font-black text-slate-800">{row.state}</span>
                          <span className="text-[9.5px] font-bold text-slate-500">{row.wagesCategory}</span>
                          {row.basicCalculatedOn === "Minimum Wage" && (
                            <span className="text-[8.5px] font-black text-amber-700 bg-amber-50 px-1 py-0.2 rounded border border-amber-200">
                              Floor Override
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Minimum Wage Floor */}
                      <td className="py-3 px-3 text-right font-black text-slate-700">
                        {fmt(row.minimumWageMonthly)}
                      </td>

                      {/* Annual CTC */}
                      <td className="py-3 px-3 text-right">
                        <span className="font-black text-blue-900 text-xs block">{fmt(row.annualCTC)}</span>
                        <span className="text-[9px] text-slate-400 font-medium">{fmt(row.monthlyCTC)}/mo</span>
                      </td>

                      {/* Monthly Gross */}
                      <td className="py-3 px-3 text-right font-black text-slate-900">
                        {fmt(row.monthlyGross)}
                      </td>

                      {/* Basic Salary */}
                      <td className="py-3 px-3 text-right">
                        <span className="font-black text-slate-800 text-xs block">{fmt(row.monthlyBasic)}</span>
                        <span className="text-[9px] text-slate-400 font-medium">HRA: {fmt(row.monthlyHra)}</span>
                      </td>

                      {/* Net Take-Home */}
                      <td className="py-3 px-3 text-right">
                        <span className="font-black text-emerald-700 text-xs block">
                          {fmt(row.netTakeHomeMonthly)}
                        </span>
                        <span className="text-[9px] text-slate-400 font-medium">{fmt(row.netTakeHomeAnnual)}/yr</span>
                      </td>

                      {/* Previous Take-Home */}
                      <td className="py-3 px-3 text-right font-bold text-slate-600">
                        {row.currentTakeHomeMonthly > 0 ? fmt(row.currentTakeHomeMonthly) : "--"}
                      </td>

                      {/* Difference (Variance) */}
                      <td className="py-3 px-3 text-center">
                        {row.currentTakeHomeMonthly > 0 ? (
                          <span
                            className={`inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full text-[10px] font-black ${
                              row.differenceInTakeHome >= 0
                                ? "bg-emerald-50 text-emerald-700"
                                : "bg-rose-50 text-rose-700"
                            }`}
                          >
                            {row.differenceInTakeHome >= 0 ? (
                              <TrendingUp className="h-3 w-3" />
                            ) : (
                              <TrendingDown className="h-3 w-3" />
                            )}
                            {fmt(Math.abs(row.differenceInTakeHome))}
                          </span>
                        ) : (
                          <span className="text-slate-400 text-[10px]">--</span>
                        )}
                      </td>

                      {/* Statutory Badges */}
                      <td className="py-3 px-3 text-center">
                        <div className="flex items-center justify-center gap-1">
                          <span
                            className={`px-1.5 py-0.5 rounded text-[8.5px] font-black uppercase ${
                              row.pfApplicable ? "bg-blue-100 text-blue-900" : "bg-slate-100 text-slate-400"
                            }`}
                            title="Provident Fund"
                          >
                            PF
                          </span>
                          <span
                            className={`px-1.5 py-0.5 rounded text-[8.5px] font-black uppercase ${
                              row.esicApplicable ? "bg-purple-100 text-purple-900" : "bg-slate-100 text-slate-400"
                            }`}
                            title="ESIC"
                          >
                            ESI
                          </span>
                          <span
                            className={`px-1.5 py-0.5 rounded text-[8.5px] font-black uppercase ${
                              row.bonusApplicable ? "bg-amber-100 text-amber-900" : "bg-slate-100 text-slate-400"
                            }`}
                            title="Annual Bonus"
                          >
                            BON
                          </span>
                        </div>
                      </td>

                      {/* Action */}
                      <td className="py-3 px-4 text-center">
                        {canRequestSalaryChange ? (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => openEditModal(row)}
                            className="h-7 w-7 p-0 rounded-lg text-slate-600 hover:text-blue-600 hover:bg-blue-50 cursor-pointer"
                            title={isManagement ? "Edit Salary Structure" : "Request Salary Structure Change"}
                          >
                            <Edit className="h-3.5 w-3.5" />
                          </Button>
                        ) : (
                          <span title="Salary components locked">
                            <Lock className="h-3.5 w-3.5 text-slate-300 mx-auto" />
                          </span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination Footer */}
          <div className="p-4 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
            <span>
              Showing {(currentPage - 1) * itemsPerPage + 1} to{" "}
              {Math.min(currentPage * itemsPerPage, filteredRows.length)} of {filteredRows.length} employees
            </span>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                disabled={currentPage === 1}
                className="h-8 px-2.5 rounded-lg border-slate-200 text-xs cursor-pointer"
              >
                <ChevronLeft className="h-3.5 w-3.5" /> Previous
              </Button>
              <span className="font-bold text-slate-800">
                {currentPage} / {totalPages}
              </span>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                disabled={currentPage === totalPages}
                className="h-8 px-2.5 rounded-lg border-slate-200 text-xs cursor-pointer"
              >
                Next <ChevronRight className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* ── EDIT SALARY STRUCTURE MODAL ── */}
      {editingRow && (
        <Dialog open={!!editingRow} onOpenChange={(open) => !open && setEditingRow(null)}>
          <DialogContent className="max-w-[600px] max-h-[90vh] overflow-y-auto p-6 rounded-3xl bg-white border border-slate-200 shadow-2xl">
            <DialogHeader>
              <DialogTitle className="text-base font-black uppercase text-slate-900 tracking-tight">
                {isManagement ? "Update Salary Structure" : "Request Salary Structure Change"}: {editingRow.name}
              </DialogTitle>
              <DialogDescription className="text-xs text-slate-500">
                Emp Code: {editingRow.empCode} • {editingRow.companyName} • {editingRow.designation}
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4 py-2 text-xs">
              {!isManagement && editingRow.structureId && (
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-[11px] flex items-start gap-2">
                  <ShieldAlert className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
                  <span>
                    <strong>Prior Management Approval Required:</strong> Live salary changes are restricted. Submitting this form queues a proposal for Management review with your mandatory Reason for Change.
                  </span>
                </div>
              )}

              {/* Mode Selector: Standard vs Manual */}
              <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 rounded-xl border border-slate-200">
                <button
                  type="button"
                  onClick={() => setEditStructureMode("standard")}
                  className={`py-2 text-[10px] font-black uppercase rounded-lg cursor-pointer ${
                    editStructureMode === "standard" ? "bg-blue-900 text-white shadow-xs" : "text-slate-600"
                  }`}
                >
                  Standard CTC Engine (50% Basic)
                </button>
                <button
                  type="button"
                  onClick={() => setEditStructureMode("manual")}
                  className={`py-2 text-[10px] font-black uppercase rounded-lg cursor-pointer ${
                    editStructureMode === "manual" ? "bg-blue-900 text-white shadow-xs" : "text-slate-600"
                  }`}
                >
                  Manual Structure (Compliant)
                </button>
              </div>

              {editStructureMode === "standard" ? (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label className="text-[10px] font-black uppercase text-slate-600">Calculation Basis</Label>
                    <select
                      value={editBasis}
                      onChange={(e) => setEditBasis(e.target.value)}
                      className="h-9 w-full mt-1 text-xs font-bold bg-white border border-slate-200 rounded-xl px-3 text-slate-900"
                    >
                      <option value="CTC">CTC (Cost to Company)</option>
                      <option value="Gross">Gross Salary</option>
                      <option value="Net Take Home">Net Take-Home</option>
                    </select>
                  </div>
                  <div>
                    <Label className="text-[10px] font-black uppercase text-slate-600">Annual Target Amount (₹)</Label>
                    <Input
                      type="number"
                      value={editAmount}
                      onChange={(e) => setEditAmount(e.target.value)}
                      className="h-9 mt-1 text-xs font-bold bg-white border-slate-200"
                    />
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-3 gap-3 p-3 rounded-xl bg-slate-50 border border-slate-200">
                  <div>
                    <Label className="text-[10px] font-black uppercase text-slate-600">Monthly Basic (₹)</Label>
                    <Input
                      type="number"
                      value={editManualBasic}
                      onChange={(e) => setEditManualBasic(e.target.value)}
                      className="h-9 mt-1 text-xs font-bold bg-white"
                    />
                  </div>
                  <div>
                    <Label className="text-[10px] font-black uppercase text-slate-600">Monthly HRA (₹)</Label>
                    <Input
                      type="number"
                      value={editHraApplicable ? editManualHra : "0"}
                      disabled={!editHraApplicable}
                      onChange={(e) => setEditManualHra(e.target.value)}
                      className="h-9 mt-1 text-xs font-bold bg-white"
                    />
                  </div>
                  <div>
                    <Label className="text-[10px] font-black uppercase text-slate-600">Special Allow. (₹)</Label>
                    <Input
                      type="number"
                      value={editManualSpecial}
                      onChange={(e) => setEditManualSpecial(e.target.value)}
                      className="h-9 mt-1 text-xs font-bold bg-white"
                    />
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label className="text-[10px] font-black uppercase text-slate-600">State / Location</Label>
                  <select
                    value={editState}
                    onChange={(e) => setEditState(e.target.value)}
                    className="h-9 w-full mt-1 text-xs font-bold bg-white border border-slate-200 rounded-xl px-3 text-slate-900"
                  >
                    {availableStates.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <Label className="text-[10px] font-black uppercase text-slate-600">Wages Category</Label>
                  <select
                    value={editCategory}
                    onChange={(e) => setEditCategory(e.target.value)}
                    className="h-9 w-full mt-1 text-xs font-bold bg-white border border-slate-200 rounded-xl px-3 text-slate-900"
                  >
                    <option value="Unskilled">Unskilled</option>
                    <option value="Semi-skilled">Semi-skilled</option>
                    <option value="Skilled">Skilled</option>
                    <option value="Highly Skilled">Highly Skilled</option>
                  </select>
                </div>
              </div>

              {/* Metro + Statutory Toggles */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 p-3 rounded-xl bg-slate-50 border border-slate-200">
                <div>
                  <span className="text-[9px] font-black uppercase text-slate-500 block mb-1">City (HRA)</span>
                  <select
                    value={editIsMetro ? "metro" : "non-metro"}
                    onChange={(e) => setEditIsMetro(e.target.value === "metro")}
                    className="h-8 w-full text-[11px] font-bold bg-white border border-slate-200 rounded-lg px-2"
                  >
                    <option value="non-metro">Non-Metro (40%)</option>
                    <option value="metro">Metro (50%)</option>
                  </select>
                </div>
                <div>
                  <span className="text-[9px] font-black uppercase text-slate-500 block mb-1">PF (12%/13%)</span>
                  <select
                    value={editPfApplicable ? "yes" : "no"}
                    onChange={(e) => setEditPfApplicable(e.target.value === "yes")}
                    className="h-8 w-full text-[11px] font-bold bg-white border border-slate-200 rounded-lg px-2"
                  >
                    <option value="yes">Yes</option>
                    <option value="no">No</option>
                  </select>
                </div>
                <div>
                  <span className="text-[9px] font-black uppercase text-slate-500 block mb-1">ESIC</span>
                  <select
                    value={editEsicApplicable ? "yes" : "no"}
                    onChange={(e) => setEditEsicApplicable(e.target.value === "yes")}
                    className="h-8 w-full text-[11px] font-bold bg-white border border-slate-200 rounded-lg px-2"
                  >
                    <option value="yes">Yes</option>
                    <option value="no">No</option>
                  </select>
                </div>
                <div>
                  <span className="text-[9px] font-black uppercase text-slate-500 block mb-1">PT (State)</span>
                  <select
                    value={editPtApplicable ? "yes" : "no"}
                    onChange={(e) => setEditPtApplicable(e.target.value === "yes")}
                    className="h-8 w-full text-[11px] font-bold bg-white border border-slate-200 rounded-lg px-2"
                  >
                    <option value="yes">Yes</option>
                    <option value="no">No</option>
                  </select>
                </div>
              </div>

              {editStructureMode === "standard" && (
                <div className="flex items-center justify-between p-2.5 rounded-xl bg-indigo-50/70 border border-indigo-200 text-[11px]">
                  <div>
                    <span className="font-black text-indigo-950 block">Auto-Sync with Master Global Policy (Single Source)</span>
                    <span className="text-[10px] text-indigo-700">When Management approves a global rule change, recalculate this employee automatically</span>
                  </div>
                  <select
                    value={editSyncGlobalRules ? "yes" : "no"}
                    onChange={(e) => setEditSyncGlobalRules(e.target.value === "yes")}
                    className="h-8 rounded-lg border border-indigo-200 bg-white px-2 text-[11px] font-bold text-indigo-900"
                  >
                    <option value="yes">Yes (Rule-Linked)</option>
                    <option value="no">No (Pinned Exception)</option>
                  </select>
                </div>
              )}

              {/* Mandatory Reason of Change */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <Label className="text-[10px] font-black uppercase text-slate-600">Change Type</Label>
                  <select
                    value={editChangeType}
                    onChange={(e) => setEditChangeType(e.target.value)}
                    className="h-9 w-full mt-1 text-xs font-bold bg-white border border-slate-200 rounded-xl px-2.5 text-slate-900"
                  >
                    <option value="RESTRUCTURE">Restructure</option>
                    <option value="APPRAISAL">Appraisal</option>
                    <option value="PROMOTION">Promotion</option>
                    <option value="CORRECTION">Correction</option>
                    <option value="ANNUAL_REVISION">Annual Revision</option>
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <Label className="text-[10px] font-black uppercase text-slate-600">
                    Reason for Change {editingRow.structureId ? <span className="text-rose-600">*</span> : "(Optional for initial setup)"}
                  </Label>
                  <Input
                    value={editReason}
                    onChange={(e) => setEditReason(e.target.value)}
                    placeholder="Mandatory reason for Management audit log..."
                    className="h-9 mt-1 text-xs font-medium bg-white border-slate-200"
                  />
                </div>
              </div>

              {/* Compliance Preview */}
              {editPreview && (
                <div
                  className={`p-3 rounded-xl border text-[11px] space-y-1.5 ${
                    editPreview.compliance?.compliant !== false
                      ? "bg-slate-50 border-slate-200"
                      : "bg-rose-50 border-rose-200 text-rose-900"
                  }`}
                >
                  <div className="flex items-center justify-between font-bold">
                    <span>Proposed Monthly Gross: {fmt(editPreview.grossMonthly)}</span>
                    <span>Basic: {fmt(editPreview.basicMonthly)} (Min Wage: {fmt(editMinWage)})</span>
                  </div>
                  {editPreview.compliance && !editPreview.compliance.compliant && (
                    <div className="text-rose-700 font-bold">
                      {editPreview.compliance.issues.join(" • ")}
                    </div>
                  )}
                </div>
              )}

              {editError && (
                <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-[11px] font-bold">
                  {editError}
                </div>
              )}
            </div>

            <DialogFooter>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setEditingRow(null)}
                className="h-9 px-4 rounded-xl border-slate-200 cursor-pointer"
              >
                Cancel
              </Button>
              <Button
                size="sm"
                onClick={handleSaveEdit}
                disabled={savingEdit || (editPreview?.compliance ? !editPreview.compliance.compliant : false)}
                className="h-9 px-5 rounded-xl bg-blue-900 hover:bg-blue-800 text-white font-black uppercase text-xs tracking-wider cursor-pointer shadow-md"
              >
                {savingEdit
                  ? "Submitting..."
                  : isManagement
                    ? "Approve & Apply Structure"
                    : editingRow.structureId
                      ? "Submit for Management Approval"
                      : "Save Initial Structure"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}

      {/* ── CLIENT EXCEL IMPORT MODAL ── */}
      <Dialog open={isImportModalOpen} onOpenChange={setIsImportModalOpen}>
        <DialogContent className="max-w-[480px] p-6 rounded-3xl bg-white border border-slate-200 shadow-2xl">
          <DialogHeader>
            <DialogTitle className="text-base font-black uppercase text-slate-900 tracking-tight flex items-center gap-2">
              <Upload className="h-5 w-5 text-blue-600" />
              Import Client Payroll Excel File
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-500">
              Upload client horizontal spreadsheet (`Final_CTC_Structure_Calculator_Exgretia_Horizontal-1=.xlsx`) to automatically ingest or update all 162+ employee salary structures.
            </DialogDescription>
          </DialogHeader>

          <div className="py-4 space-y-4">
            <input
              type="file"
              ref={fileInputRef}
              onChange={handleFileUpload}
              accept=".xlsx,.xls"
              className="hidden"
            />

            <div
              onClick={() => fileInputRef.current?.click()}
              className="border-2 border-dashed border-slate-300 hover:border-blue-500 hover:bg-blue-50/40 p-8 rounded-2xl text-center cursor-pointer transition-all flex flex-col items-center justify-center gap-2"
            >
              <FileSpreadsheet className="h-8 w-8 text-blue-600" />
              <span className="text-xs font-black text-slate-800 uppercase tracking-wide">
                {uploadingFile ? "Ingesting Excel Data..." : "Click to select Excel (.xlsx) file"}
              </span>
              <span className="text-[10px] text-slate-400">
                Supports official 83-column client format with automatic formula sync
              </span>
            </div>

            {importMessage && (
              <div
                className={`p-3.5 rounded-xl text-xs font-bold ${
                  importMessage.includes("Successfully")
                    ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                    : "bg-rose-50 text-rose-800 border border-rose-200"
                }`}
              >
                {importMessage}
              </div>
            )}
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setIsImportModalOpen(false)}
              className="h-9 px-4 rounded-xl border-slate-200 cursor-pointer"
            >
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
