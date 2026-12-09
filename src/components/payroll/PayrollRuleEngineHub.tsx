"use client";

import React, { useState, useEffect, useCallback } from "react";
import { apiGet, apiPost } from "@/lib/api-client";
import { useRole } from "@/context/RoleContext";
import {
  SlidersHorizontal,
  ShieldCheck,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Plus,
  Trash2,
  Play,
  Send,
  RefreshCw,
  History,
  Lock,
  Sparkles,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface CTCBracketRule {
  id: string;
  name: string;
  metric: "monthly_gross" | "monthly_ctc";
  min_amount: number;
  max_amount: number | null;
  overrides: {
    esic_applicable?: boolean;
    pf_enforce_ceiling?: boolean;
    bonus_applicable?: boolean;
  };
}

interface GlobalRuleConfig {
  id?: number;
  version: number;
  name: string;
  status: string;
  effective_from: string;
  basic_pct: number;
  hra_metro_pct: number;
  hra_non_metro_pct: number;
  enforce_min_wage_floor: boolean;
  default_work_days: number;
  pf_enabled_default: boolean;
  pf_employee_rate: number;
  pf_employer_rate: number;
  pf_wage_ceiling: number;
  pf_enforce_ceiling_default: boolean;
  esic_enabled_default: boolean;
  esic_employee_rate: number;
  esic_employer_rate: number;
  esic_wage_ceiling: number;
  esic_calc_base_default: "Basic" | "Gross";
  gratuity_enabled_default: boolean;
  gratuity_rate: number;
  bonus_enabled_default: boolean;
  bonus_rate: number;
  bonus_wage_ceiling: number;
  pt_enabled_default: boolean;
  ctc_brackets: CTCBracketRule[];
  change_reason?: string;
  impact_summary?: any;
  created_at?: string;
  approved_at?: string;
  approval_remarks?: string;
  rejection_reason?: string;
  creator?: { id: number; name: string; emp_code: string; role?: string };
  approver?: { id: number; name: string; emp_code: string; role?: string };
}

export function PayrollRuleEngineHub({ onApplied }: { onApplied?: () => void }) {
  const { role, hasPermission, hasDirectPermission } = useRole();
  const isManagement =
    role === "SUPER_ADMIN" ||
    role === "ADMIN" ||
    hasDirectPermission("payroll:approve_salary_change") ||
    hasPermission("PAYROLL", "APPROVE");

  const [loading, setLoading] = useState(true);
  const [activeConfig, setActiveConfig] = useState<GlobalRuleConfig | null>(null);
  const [proposals, setProposals] = useState<GlobalRuleConfig[]>([]);

  // Editable draft form
  const [draft, setDraft] = useState<GlobalRuleConfig | null>(null);
  const [changeReason, setChangeReason] = useState("");
  const [effectiveFrom, setEffectiveFrom] = useState(new Date().toISOString().split("T")[0]);

  const [simulating, setSimulating] = useState(false);
  const [simulationResult, setSimulationResult] = useState<any>(null);
  const [submitting, setSubmitting] = useState(false);
  const [processingId, setProcessingId] = useState<number | null>(null);
  const [notice, setNotice] = useState<{ type: "success" | "pending" | "error"; text: string } | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [activeRes, propRes] = await Promise.all([
        apiGet<any>("/payroll/rules/active"),
        apiGet<any>("/payroll/rules/proposals", { status: "ALL" }).catch(() => ({ data: [] })),
      ]);
      const cfg = activeRes?.data || activeRes;
      if (cfg) {
        setActiveConfig(cfg);
        setDraft(JSON.parse(JSON.stringify(cfg)));
      }
      const list = Array.isArray(propRes) ? propRes : (propRes?.data || []);
      setProposals(list);
    } catch (err) {
      console.error("Failed to load Global Payroll Rule Hub:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const fmt = (n: unknown) =>
    `₹${Number(n || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

  const updateDraft = <K extends keyof GlobalRuleConfig>(key: K, value: GlobalRuleConfig[K]) => {
    if (!draft) return;
    setDraft({ ...draft, [key]: value });
    setSimulationResult(null);
  };

  const addBracket = () => {
    if (!draft) return;
    const next: CTCBracketRule = {
      id: `band_${Date.now()}`,
      name: "New Conditional CTC Rule",
      metric: "monthly_gross",
      min_amount: 0,
      max_amount: null,
      overrides: { esic_applicable: false, pf_enforce_ceiling: true, bonus_applicable: true },
    };
    updateDraft("ctc_brackets", [...(draft.ctc_brackets || []), next]);
  };

  const removeBracket = (idx: number) => {
    if (!draft) return;
    updateDraft(
      "ctc_brackets",
      (draft.ctc_brackets || []).filter((_, i) => i !== idx)
    );
  };

  const updateBracket = (idx: number, patch: Partial<CTCBracketRule>) => {
    if (!draft) return;
    updateDraft(
      "ctc_brackets",
      (draft.ctc_brackets || []).map((b, i) => (i === idx ? { ...b, ...patch } : b))
    );
  };

  const validateDraft = (cfg: GlobalRuleConfig): string | null => {
    const rateFields: Array<[string, number]> = [
      ["Basic %", Number(cfg.basic_pct)],
      ["HRA Metro %", Number(cfg.hra_metro_pct)],
      ["HRA Non-Metro %", Number(cfg.hra_non_metro_pct)],
      ["PF Employee Rate", Number(cfg.pf_employee_rate)],
      ["PF Employer Rate", Number(cfg.pf_employer_rate)],
      ["ESIC Employee Rate", Number(cfg.esic_employee_rate)],
      ["ESIC Employer Rate", Number(cfg.esic_employer_rate)],
      ["Gratuity Rate", Number(cfg.gratuity_rate)],
      ["Bonus Rate", Number(cfg.bonus_rate)],
    ];
    for (const [label, val] of rateFields) {
      if (!Number.isFinite(val) || val < 0 || val > 1) {
        return `${label} must be between 0% and 100% (0.00 - 1.00 decimal).`;
      }
    }
    if (Number(cfg.pf_wage_ceiling) < 0 || Number(cfg.esic_wage_ceiling) < 0 || Number(cfg.default_work_days) <= 0) {
      return "Ceilings must be non-negative and Default Work Days must be greater than 0.";
    }
    for (const b of cfg.ctc_brackets || []) {
      const minAmt = Number(b.min_amount ?? 0);
      const maxAmt = b.max_amount === null || b.max_amount === undefined || b.max_amount === ("" as any) ? null : Number(b.max_amount);
      if (minAmt < 0 || (maxAmt !== null && maxAmt < minAmt)) {
        return `Invalid CTC Bracket "${b.name || "Rule"}": Max CTC must be greater than or equal to Min CTC.`;
      }
    }
    return null;
  };

  const handleSimulate = async () => {
    if (!draft) return;
    const validationErr = validateDraft(draft);
    if (validationErr) {
      setNotice({ type: "error", text: validationErr });
      return;
    }
    setSimulating(true);
    setNotice(null);
    try {
      const res = await apiPost<any>("/payroll/rules/simulate", draft);
      setSimulationResult(res?.data || res);
    } catch (err: any) {
      setNotice({ type: "error", text: err?.message || "Failed to simulate rule impact" });
    } finally {
      setSimulating(false);
    }
  };

  const handleSubmitProposal = async (applyImmediately = false) => {
    if (!draft) return;
    const validationErr = validateDraft(draft);
    if (validationErr) {
      setNotice({ type: "error", text: validationErr });
      return;
    }
    if (!changeReason.trim()) {
      setNotice({
        type: "error",
        text: "Mandatory Policy Check: Please enter a Reason for Change before submitting.",
      });
      return;
    }
    setSubmitting(true);
    setNotice(null);
    try {
      const res = await apiPost<any>("/payroll/rules/proposals", {
        ...draft,
        effective_from: effectiveFrom,
        change_reason: changeReason.trim(),
        applyImmediately,
      });
      setNotice({
        type: res?.pending_approval ? "pending" : "success",
        text: res?.message || "Global rule proposal submitted successfully.",
      });
      setChangeReason("");
      setSimulationResult(null);
      await loadData();
      if (!res?.pending_approval && onApplied) onApplied();
    } catch (err: any) {
      setNotice({ type: "error", text: err?.message || "Failed to submit rule proposal" });
    } finally {
      setSubmitting(false);
    }
  };

  const handleApproveProposal = async (proposalId: number) => {
    const remarks = window.prompt("Enter optional Management approval remarks:", "Approved by Higher Authority");
    if (remarks === null) return;
    setProcessingId(proposalId);
    try {
      const res = await apiPost<any>(`/payroll/rules/proposals/${proposalId}/approve`, {
        approval_remarks: remarks,
      });
      setNotice({
        type: "success",
        text: res?.message || "Global rule approved and recalculated across synced employees.",
      });
      await loadData();
      if (onApplied) onApplied();
    } catch (err: any) {
      setNotice({ type: "error", text: err?.message || "Failed to approve proposal" });
    } finally {
      setProcessingId(null);
    }
  };

  const handleRejectProposal = async (proposalId: number) => {
    const reason = window.prompt("Mandatory: Enter rejection reason:");
    if (!reason || !reason.trim()) return;
    setProcessingId(proposalId);
    try {
      await apiPost<any>(`/payroll/rules/proposals/${proposalId}/reject`, {
        rejection_reason: reason.trim(),
      });
      setNotice({ type: "success", text: "Global rule proposal rejected." });
      await loadData();
    } catch (err: any) {
      setNotice({ type: "error", text: err?.message || "Failed to reject proposal" });
    } finally {
      setProcessingId(null);
    }
  };

  if (loading || !draft) {
    return (
      <Card className="p-8 text-center text-xs font-bold text-slate-500 rounded-2xl">
        Loading Master Payroll Rule Engine...
      </Card>
    );
  }

  const pendingProposals = proposals.filter((p) => p.status === "pending_approval");

  return (
    <div className="space-y-6">
      {/* Header & Single Source Banner */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-slate-900 text-white p-5 rounded-3xl shadow-lg">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <Sparkles className="h-5 w-5 text-[#D9F99D]" />
            <h3 className="text-base font-black uppercase tracking-tight">
              Master Payroll Rule Engine (Single Source of Truth)
            </h3>
            <Badge className="bg-[#D9F99D] text-slate-900 text-[10px] font-black uppercase">
              Active Policy v{activeConfig?.version || 1}
            </Badge>
          </div>
          <p className="text-xs text-slate-300 mt-1">
            All CTC structures, onboarding previews, offers, payslips, and exports follow this single versioned policy. Changes require Higher Authority approval and recalculate all rule-linked employees safely.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Button
            variant="outline"
            size="sm"
            onClick={loadData}
            className="h-9 px-3 rounded-xl bg-white/10 border-white/20 text-white hover:bg-white/20 text-xs font-bold cursor-pointer"
          >
            <RefreshCw className="h-3.5 w-3.5 mr-1.5" /> Refresh
          </Button>
        </div>
      </div>

      {notice && (
        <div
          className={`p-3.5 rounded-2xl border text-xs font-bold flex items-center justify-between ${
            notice.type === "pending"
              ? "bg-amber-50 border-amber-200 text-amber-900"
              : notice.type === "success"
                ? "bg-emerald-50 border-emerald-200 text-emerald-900"
                : "bg-rose-50 border-rose-200 text-rose-900"
          }`}
        >
          <span>{notice.text}</span>
          <button type="button" onClick={() => setNotice(null)} className="text-[10px] underline uppercase cursor-pointer">
            Dismiss
          </button>
        </div>
      )}

      {/* Pending Higher Authority Approvals Banner */}
      {pendingProposals.length > 0 && (
        <Card className="rounded-2xl border-amber-300 bg-amber-50/70 shadow-sm overflow-hidden">
          <CardHeader className="p-4 pb-2 border-b border-amber-200/80">
            <CardTitle className="text-sm font-black uppercase text-amber-950 flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-amber-600" />
              Pending Higher Authority Approvals ({pendingProposals.length})
            </CardTitle>
            <CardDescription className="text-xs text-amber-800">
              Submitted global policy updates waiting for Management sign-off before bulk employee recalculation.
            </CardDescription>
          </CardHeader>
          <CardContent className="p-4 space-y-3">
            {pendingProposals.map((p) => (
              <div key={p.id} className="p-4 rounded-xl bg-white border border-amber-200 space-y-3 text-xs">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-black text-slate-900 text-sm">Policy v{p.version}</span>
                      <Badge className="bg-amber-100 text-amber-900 text-[9px] font-black uppercase">Pending Approval</Badge>
                      <span className="text-[11px] text-slate-500">Effective: {p.effective_from}</span>
                    </div>
                    <p className="text-[11px] text-slate-600 mt-1">
                      <strong>Reason:</strong> {p.change_reason}
                    </p>
                  </div>
                  {isManagement ? (
                    <div className="flex items-center gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={processingId === p.id}
                        onClick={() => p.id && handleRejectProposal(p.id)}
                        className="h-8 px-3 rounded-xl border-rose-200 text-rose-700 hover:bg-rose-50 text-xs font-bold cursor-pointer"
                      >
                        <XCircle className="h-3.5 w-3.5 mr-1" /> Reject
                      </Button>
                      <Button
                        size="sm"
                        disabled={processingId === p.id}
                        onClick={() => p.id && handleApproveProposal(p.id)}
                        className="h-8 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black uppercase cursor-pointer"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5 mr-1" />
                        {processingId === p.id ? "Applying..." : "Approve & Bulk Apply"}
                      </Button>
                    </div>
                  ) : (
                    <Badge className="bg-slate-100 text-slate-600 text-[10px] font-bold">
                      <Lock className="h-3 w-3 mr-1" /> Management Approval Required
                    </Badge>
                  )}
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 p-2.5 rounded-lg bg-slate-50 border border-slate-100 text-[11px]">
                  <div>Basic / HRA (Metro/Non): <strong>{Math.round(Number(p.basic_pct) * 100)}%</strong> / <strong>{Math.round(Number(p.hra_metro_pct) * 100)}%</strong> / <strong>{Math.round(Number(p.hra_non_metro_pct) * 100)}%</strong></div>
                  <div>PF (EE/ER/Cap): <strong>{Number(p.pf_employee_rate) * 100}%</strong> / <strong>{Number(p.pf_employer_rate) * 100}%</strong> / <strong>{fmt(p.pf_wage_ceiling)}</strong></div>
                  <div>ESIC (EE/ER/Cap): <strong>{Number(p.esic_employee_rate) * 100}%</strong> / <strong>{Number(p.esic_employer_rate) * 100}%</strong> / <strong>{fmt(p.esic_wage_ceiling)}</strong></div>
                  <div>Synced Employees: <strong>{p.impact_summary?.synced_employees ?? 0}</strong> (Delta: <strong>{fmt(p.impact_summary?.monthly_ctc_delta ?? 0)}</strong>/mo)</div>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Core Statutory & Formula Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Card 1: Core Wage & City HRA Rules */}
        <Card className="rounded-2xl border-slate-200 shadow-xs bg-white">
          <CardHeader className="p-4 pb-2 border-b border-slate-100">
            <CardTitle className="text-xs font-black uppercase tracking-wider text-slate-900">
              1. Core Wage & City HRA Rules
            </CardTitle>
          </CardHeader>
          <CardContent className="p-4 space-y-3 text-xs">
            <div>
              <Label className="text-[10px] font-black uppercase text-slate-600">Basic % of Total CTC</Label>
              <Input
                type="number"
                step="0.01"
                value={Math.round(Number(draft.basic_pct) * 10000) / 100}
                onChange={(e) => updateDraft("basic_pct", (parseFloat(e.target.value) || 0) / 100)}
                className="h-9 mt-1 font-bold"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-[10px] font-black uppercase text-slate-600">Metro HRA % of Basic</Label>
                <Input
                  type="number"
                  step="0.01"
                  value={Math.round(Number(draft.hra_metro_pct) * 10000) / 100}
                  onChange={(e) => updateDraft("hra_metro_pct", (parseFloat(e.target.value) || 0) / 100)}
                  className="h-9 mt-1 font-bold"
                />
              </div>
              <div>
                <Label className="text-[10px] font-black uppercase text-slate-600">Non-Metro HRA %</Label>
                <Input
                  type="number"
                  step="0.01"
                  value={Math.round(Number(draft.hra_non_metro_pct) * 10000) / 100}
                  onChange={(e) => updateDraft("hra_non_metro_pct", (parseFloat(e.target.value) || 0) / 100)}
                  className="h-9 mt-1 font-bold"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-[10px] font-black uppercase text-slate-600">Min Wage Floor</Label>
                <select
                  value={draft.enforce_min_wage_floor ? "yes" : "no"}
                  onChange={(e) => updateDraft("enforce_min_wage_floor", e.target.value === "yes")}
                  className="h-9 w-full mt-1 rounded-xl border border-slate-200 px-2.5 text-xs font-bold bg-white"
                >
                  <option value="yes">Enforce Floor</option>
                  <option value="no">Advisory Only</option>
                </select>
              </div>
              <div>
                <Label className="text-[10px] font-black uppercase text-slate-600">Work Days / Mo</Label>
                <Input
                  type="number"
                  value={draft.default_work_days}
                  onChange={(e) => updateDraft("default_work_days", parseInt(e.target.value, 10) || 26)}
                  className="h-9 mt-1 font-bold"
                />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Card 2: Provident Fund (PF) */}
        <Card className="rounded-2xl border-slate-200 shadow-xs bg-white">
          <CardHeader className="p-4 pb-2 border-b border-slate-100">
            <CardTitle className="text-xs font-black uppercase tracking-wider text-slate-900">
              2. Provident Fund (PF) Master
            </CardTitle>
          </CardHeader>
          <CardContent className="p-4 space-y-3 text-xs">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-[10px] font-black uppercase text-slate-600">Employee PF %</Label>
                <Input
                  type="number"
                  step="0.01"
                  value={Math.round(Number(draft.pf_employee_rate) * 10000) / 100}
                  onChange={(e) => updateDraft("pf_employee_rate", (parseFloat(e.target.value) || 0) / 100)}
                  className="h-9 mt-1 font-bold"
                />
              </div>
              <div>
                <Label className="text-[10px] font-black uppercase text-slate-600">Employer PF %</Label>
                <Input
                  type="number"
                  step="0.01"
                  value={Math.round(Number(draft.pf_employer_rate) * 10000) / 100}
                  onChange={(e) => updateDraft("pf_employer_rate", (parseFloat(e.target.value) || 0) / 100)}
                  className="h-9 mt-1 font-bold"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-[10px] font-black uppercase text-slate-600">PF Wage Ceiling (₹)</Label>
                <Input
                  type="number"
                  value={draft.pf_wage_ceiling}
                  onChange={(e) => updateDraft("pf_wage_ceiling", parseFloat(e.target.value) || 0)}
                  className="h-9 mt-1 font-bold"
                />
              </div>
              <div>
                <Label className="text-[10px] font-black uppercase text-slate-600">Default Cap Mode</Label>
                <select
                  value={draft.pf_enforce_ceiling_default ? "yes" : "no"}
                  onChange={(e) => updateDraft("pf_enforce_ceiling_default", e.target.value === "yes")}
                  className="h-9 w-full mt-1 rounded-xl border border-slate-200 px-2.5 text-xs font-bold bg-white"
                >
                  <option value="yes">Yes (Cap at Ceiling)</option>
                  <option value="no">No (Full Basic)</option>
                </select>
              </div>
            </div>
            <div>
              <Label className="text-[10px] font-black uppercase text-slate-600">Default PF Enabled</Label>
              <select
                value={draft.pf_enabled_default ? "yes" : "no"}
                onChange={(e) => updateDraft("pf_enabled_default", e.target.value === "yes")}
                className="h-9 w-full mt-1 rounded-xl border border-slate-200 px-2.5 text-xs font-bold bg-white"
              >
                <option value="yes">Yes (Default Active)</option>
                <option value="no">No (Opt-Out Default)</option>
              </select>
            </div>
          </CardContent>
        </Card>

        {/* Card 3: ESIC, Gratuity & Bonus */}
        <Card className="rounded-2xl border-slate-200 shadow-xs bg-white">
          <CardHeader className="p-4 pb-2 border-b border-slate-100">
            <CardTitle className="text-xs font-black uppercase tracking-wider text-slate-900">
              3. ESIC, Gratuity, Bonus & PT
            </CardTitle>
          </CardHeader>
          <CardContent className="p-4 space-y-3 text-xs">
            <div className="grid grid-cols-3 gap-2">
              <div>
                <Label className="text-[10px] font-black uppercase text-slate-600">ESIC EE %</Label>
                <Input
                  type="number"
                  step="0.01"
                  value={Math.round(Number(draft.esic_employee_rate) * 10000) / 100}
                  onChange={(e) => updateDraft("esic_employee_rate", (parseFloat(e.target.value) || 0) / 100)}
                  className="h-9 mt-1 font-bold"
                />
              </div>
              <div>
                <Label className="text-[10px] font-black uppercase text-slate-600">ESIC ER %</Label>
                <Input
                  type="number"
                  step="0.01"
                  value={Math.round(Number(draft.esic_employer_rate) * 10000) / 100}
                  onChange={(e) => updateDraft("esic_employer_rate", (parseFloat(e.target.value) || 0) / 100)}
                  className="h-9 mt-1 font-bold"
                />
              </div>
              <div>
                <Label className="text-[10px] font-black uppercase text-slate-600">ESIC Cap ₹</Label>
                <Input
                  type="number"
                  value={draft.esic_wage_ceiling}
                  onChange={(e) => updateDraft("esic_wage_ceiling", parseFloat(e.target.value) || 0)}
                  className="h-9 mt-1 font-bold"
                />
              </div>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div>
                <Label className="text-[10px] font-black uppercase text-slate-600">Gratuity %</Label>
                <Input
                  type="number"
                  step="0.01"
                  value={Math.round(Number(draft.gratuity_rate) * 10000) / 100}
                  onChange={(e) => updateDraft("gratuity_rate", (parseFloat(e.target.value) || 0) / 100)}
                  className="h-9 mt-1 font-bold"
                />
              </div>
              <div>
                <Label className="text-[10px] font-black uppercase text-slate-600">Bonus %</Label>
                <Input
                  type="number"
                  step="0.01"
                  value={Math.round(Number(draft.bonus_rate) * 10000) / 100}
                  onChange={(e) => updateDraft("bonus_rate", (parseFloat(e.target.value) || 0) / 100)}
                  className="h-9 mt-1 font-bold"
                />
              </div>
              <div>
                <Label className="text-[10px] font-black uppercase text-slate-600">PT Default</Label>
                <select
                  value={draft.pt_enabled_default ? "yes" : "no"}
                  onChange={(e) => updateDraft("pt_enabled_default", e.target.value === "yes")}
                  className="h-9 w-full mt-1 rounded-xl border border-slate-200 px-2 text-xs font-bold bg-white"
                >
                  <option value="yes">State Rules</option>
                  <option value="no">Exempt</option>
                </select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <Label className="text-[10px] font-black uppercase text-slate-600">ESIC Calc Base</Label>
                <select
                  value={draft.esic_calc_base_default}
                  onChange={(e) => updateDraft("esic_calc_base_default", e.target.value as "Basic" | "Gross")}
                  className="h-9 w-full mt-1 rounded-xl border border-slate-200 px-2 text-xs font-bold bg-white"
                >
                  <option value="Gross">Monthly Gross</option>
                  <option value="Basic">Basic Salary</option>
                </select>
              </div>
              <div>
                <Label className="text-[10px] font-black uppercase text-slate-600">Bonus Wage Cap ₹</Label>
                <Input
                  type="number"
                  value={draft.bonus_wage_ceiling}
                  onChange={(e) => updateDraft("bonus_wage_ceiling", parseFloat(e.target.value) || 0)}
                  className="h-9 mt-1 font-bold"
                />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Card 4: Conditional CTC Bracket Engine */}
      <Card className="rounded-2xl border-slate-200 shadow-xs bg-white">
        <CardHeader className="p-4 pb-3 border-b border-slate-100 flex flex-row items-center justify-between">
          <div>
            <CardTitle className="text-sm font-black uppercase tracking-wider text-slate-900 flex items-center gap-2">
              <SlidersHorizontal className="h-4 w-4 text-indigo-600" />
              4. Conditional CTC & Salary Bracket Auto-Rules
            </CardTitle>
            <CardDescription className="text-xs text-slate-500">
              Automatic eligibility rules evaluated dynamically by CTC / Gross range (e.g. Gross ≤ ₹21,000 → ESIC Active, &gt; ₹21,000 → Ex-Gratia).
            </CardDescription>
          </div>
          <Button size="sm" variant="outline" onClick={addBracket} className="h-8 rounded-xl text-xs font-bold cursor-pointer">
            <Plus className="h-3.5 w-3.5 mr-1" /> Add Condition
          </Button>
        </CardHeader>
        <CardContent className="p-4 space-y-2.5 text-xs">
          {(draft.ctc_brackets || []).map((b, idx) => (
            <div key={b.id || idx} className="grid grid-cols-1 md:grid-cols-12 gap-2 items-center p-3 rounded-xl bg-slate-50 border border-slate-200">
              <div className="md:col-span-3">
                <Label className="text-[9px] font-black uppercase text-slate-500">Condition Name</Label>
                <Input
                  value={b.name}
                  onChange={(e) => updateBracket(idx, { name: e.target.value })}
                  className="h-8 mt-0.5 text-xs bg-white font-bold"
                />
              </div>
              <div className="md:col-span-2">
                <Label className="text-[9px] font-black uppercase text-slate-500">Metric</Label>
                <select
                  value={b.metric}
                  onChange={(e) => updateBracket(idx, { metric: e.target.value as any })}
                  className="h-8 w-full mt-0.5 rounded-lg border border-slate-200 bg-white px-2 text-xs font-bold"
                >
                  <option value="monthly_gross">Monthly Gross</option>
                  <option value="monthly_ctc">Monthly CTC</option>
                </select>
              </div>
              <div className="md:col-span-2">
                <Label className="text-[9px] font-black uppercase text-slate-500">Min (₹/mo)</Label>
                <Input
                  type="number"
                  value={b.min_amount}
                  onChange={(e) => updateBracket(idx, { min_amount: parseFloat(e.target.value) || 0 })}
                  className="h-8 mt-0.5 text-xs bg-white font-bold"
                />
              </div>
              <div className="md:col-span-2">
                <Label className="text-[9px] font-black uppercase text-slate-500">Max (Blank = ∞)</Label>
                <Input
                  type="number"
                  value={b.max_amount ?? ""}
                  onChange={(e) => updateBracket(idx, { max_amount: e.target.value === "" ? null : parseFloat(e.target.value) })}
                  placeholder="No limit"
                  className="h-8 mt-0.5 text-xs bg-white font-bold"
                />
              </div>
              <div className="md:col-span-2">
                <Label className="text-[9px] font-black uppercase text-slate-500">Auto ESIC</Label>
                <select
                  value={b.overrides?.esic_applicable ? "yes" : "no"}
                  onChange={(e) =>
                    updateBracket(idx, {
                      overrides: { ...b.overrides, esic_applicable: e.target.value === "yes" },
                    })
                  }
                  className="h-8 w-full mt-0.5 rounded-lg border border-slate-200 bg-white px-2 text-xs font-bold"
                >
                  <option value="yes">ESIC = Yes</option>
                  <option value="no">ESIC = No</option>
                </select>
              </div>
              <div className="md:col-span-1 text-right pt-4">
                <Button variant="ghost" size="sm" onClick={() => removeBracket(idx)} className="h-8 w-8 p-0 text-rose-500 cursor-pointer">
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      {/* Simulate & Submit Proposal Controls */}
      <Card className="rounded-2xl border-indigo-200 bg-indigo-50/40 shadow-xs">
        <CardContent className="p-5 space-y-4 text-xs">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="md:col-span-2">
              <Label className="text-[10px] font-black uppercase text-indigo-900">
                Mandatory Reason for Global Policy Change <span className="text-rose-600">*</span>
              </Label>
              <Input
                value={changeReason}
                onChange={(e) => setChangeReason(e.target.value)}
                placeholder="e.g. Updated Employer PF / Metro HRA per Finance Directive FY 2026-27"
                className="h-10 mt-1 bg-white border-indigo-200 text-xs font-medium"
              />
            </div>
            <div>
              <Label className="text-[10px] font-black uppercase text-indigo-900">Effective From Date</Label>
              <Input
                type="date"
                value={effectiveFrom}
                onChange={(e) => setEffectiveFrom(e.target.value)}
                className="h-10 mt-1 bg-white border-indigo-200 text-xs font-bold"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Button
              type="button"
              variant="outline"
              onClick={handleSimulate}
              disabled={simulating}
              className="h-10 px-4 rounded-xl border-indigo-300 bg-white text-indigo-900 font-black uppercase text-xs cursor-pointer"
            >
              <Play className="h-3.5 w-3.5 mr-1.5" />
              {simulating ? "Simulating Impact..." : "1. Simulate Company Impact"}
            </Button>

            <Button
              type="button"
              onClick={() => handleSubmitProposal(false)}
              disabled={submitting}
              className="h-10 px-5 rounded-xl bg-blue-900 hover:bg-blue-800 text-white font-black uppercase text-xs cursor-pointer"
            >
              <Send className="h-3.5 w-3.5 mr-1.5" />
              {submitting ? "Submitting..." : "2. Submit for Higher Authority Approval"}
            </Button>

            {isManagement && (
              <Button
                type="button"
                onClick={() => handleSubmitProposal(true)}
                disabled={submitting}
                className="h-10 px-5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-black uppercase text-xs cursor-pointer"
              >
                <ShieldCheck className="h-3.5 w-3.5 mr-1.5" />
                Direct Approve & Bulk Apply (Management)
              </Button>
            )}
          </div>

          {/* Impact Simulation Preview */}
          {simulationResult && (
            <div className="p-4 rounded-xl bg-white border border-indigo-200 space-y-3">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div className="p-2.5 rounded-lg bg-slate-50">
                  <span className="text-[10px] text-slate-500 block">Rule-Linked Employees</span>
                  <strong className="text-sm text-indigo-900">{simulationResult.synced_employees} will update</strong>
                </div>
                <div className="p-2.5 rounded-lg bg-slate-50">
                  <span className="text-[10px] text-slate-500 block">Custom Exceptions</span>
                  <strong className="text-sm text-slate-700">{simulationResult.custom_override_employees} preserved</strong>
                </div>
                <div className="p-2.5 rounded-lg bg-slate-50">
                  <span className="text-[10px] text-slate-500 block">Current Monthly Liability</span>
                  <strong className="text-sm text-slate-900">{fmt(simulationResult.total_monthly_ctc_before)}</strong>
                </div>
                <div className="p-2.5 rounded-lg bg-emerald-50">
                  <span className="text-[10px] text-emerald-700 block">Projected CTC Delta</span>
                  <strong className="text-sm text-emerald-900">
                    {simulationResult.monthly_ctc_delta >= 0 ? "+" : ""}
                    {fmt(simulationResult.monthly_ctc_delta)} / mo
                  </strong>
                </div>
              </div>

              {(simulationResult.sample_diffs || []).length > 0 && (
                <div className="overflow-x-auto max-h-56 border border-slate-100 rounded-lg">
                  <table className="w-full text-left text-[11px]">
                    <thead className="bg-slate-100 text-[10px] font-black uppercase text-slate-600">
                      <tr>
                        <th className="py-1.5 px-3">Employee</th>
                        <th className="py-1.5 px-3 text-right">Old Net</th>
                        <th className="py-1.5 px-3 text-right">New Net</th>
                        <th className="py-1.5 px-3 text-right">Delta</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {simulationResult.sample_diffs.map((d: any) => (
                        <tr key={d.employee_id}>
                          <td className="py-1.5 px-3 font-bold">{d.name} ({d.emp_code})</td>
                          <td className="py-1.5 px-3 text-right">{fmt(d.old_net)}</td>
                          <td className="py-1.5 px-3 text-right font-bold">{fmt(d.new_net)}</td>
                          <td className={`py-1.5 px-3 text-right font-black ${d.delta_net >= 0 ? "text-emerald-700" : "text-rose-700"}`}>
                            {d.delta_net >= 0 ? "+" : ""}{fmt(d.delta_net)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Version Audit History */}
      <Card className="rounded-2xl border-slate-200 shadow-xs bg-white">
        <CardHeader className="p-4 pb-2 border-b border-slate-100">
          <CardTitle className="text-xs font-black uppercase tracking-wider text-slate-900 flex items-center gap-2">
            <History className="h-4 w-4 text-slate-500" />
            Policy Version Audit Log ({proposals.length})
          </CardTitle>
        </CardHeader>
        <CardContent className="p-4 space-y-2 text-xs">
          {proposals.slice(0, 10).map((p) => (
            <div key={p.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3 rounded-xl bg-slate-50 border border-slate-100">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-black text-slate-900">v{p.version}</span>
                  <Badge
                    className={`text-[9px] font-black uppercase ${
                      p.status === "active"
                        ? "bg-emerald-100 text-emerald-800"
                        : p.status === "pending_approval"
                          ? "bg-amber-100 text-amber-800"
                          : p.status === "rejected"
                            ? "bg-rose-100 text-rose-800"
                            : "bg-slate-200 text-slate-700"
                    }`}
                  >
                    {p.status}
                  </Badge>
                  <span className="text-[11px] text-slate-500">Effective: {p.effective_from}</span>
                </div>
                <p className="text-[11px] text-slate-600 mt-0.5">{p.change_reason}</p>
              </div>
              <div className="text-[10px] text-slate-500 text-right">
                {p.approver ? `Approved by ${p.approver.name}` : p.creator ? `Proposed by ${p.creator.name}` : "System Default"}
              </div>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
