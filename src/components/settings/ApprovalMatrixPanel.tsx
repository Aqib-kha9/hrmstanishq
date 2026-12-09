"use client";

import React, { useState, useEffect, useCallback } from "react";
import { apiGet, apiPost, apiDelete } from "@/lib/api-client";
import {
  GitBranch,
  Plus,
  Edit,
  Trash2,
  RefreshCw,
  CheckCircle2,
  ShieldCheck,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface ApprovalStep {
  level: number;
  label: string;
  approver_type: "reporting_manager" | "role" | "specific_employee";
  role_name: string;
  employee_id?: number | null;
}

interface ApprovalMatrixRule {
  id: number;
  module: "leave" | "expense";
  name: string;
  department?: string | null;
  min_days?: number | null;
  max_days?: number | null;
  min_amount?: number | null;
  max_amount?: number | null;
  steps: ApprovalStep[];
  priority: number;
  is_active: boolean;
}

export function ApprovalMatrixPanel() {
  const [rules, setRules] = useState<ApprovalMatrixRule[]>([]);
  const [moduleFilter, setModuleFilter] = useState<string>("ALL");
  const [loading, setLoading] = useState<boolean>(true);
  const [dialogOpen, setDialogOpen] = useState<boolean>(false);
  const [editingRule, setEditingRule] = useState<ApprovalMatrixRule | null>(null);

  const [formModule, setFormModule] = useState<"leave" | "expense">("leave");
  const [formName, setFormName] = useState<string>("");
  const [formDepartment, setFormDepartment] = useState<string>("");
  const [formMinDays, setFormMinDays] = useState<string>("");
  const [formMaxDays, setFormMaxDays] = useState<string>("");
  const [formMinAmount, setFormMinAmount] = useState<string>("");
  const [formMaxAmount, setFormMaxAmount] = useState<string>("");
  const [formPriority, setFormPriority] = useState<string>("10");
  const [formSteps, setFormSteps] = useState<ApprovalStep[]>([
    { level: 1, label: "Level 1: Reporting Manager", approver_type: "reporting_manager", role_name: "MANAGER", employee_id: null },
    { level: 2, label: "Level 2: HR / Admin", approver_type: "role", role_name: "HR", employee_id: null },
  ]);
  const [saving, setSaving] = useState<boolean>(false);

  const loadRules = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiGet<any>("/config/approval-matrix");
      const list = Array.isArray(res) ? res : (res?.data || []);
      setRules(list);
    } catch (err) {
      console.error("Failed to load approval matrix rules:", err);
      setRules([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadRules();
  }, [loadRules]);

  const openCreate = () => {
    setEditingRule(null);
    setFormModule("leave");
    setFormName("");
    setFormDepartment("");
    setFormMinDays("");
    setFormMaxDays("");
    setFormMinAmount("");
    setFormMaxAmount("");
    setFormPriority("10");
    setFormSteps([
      { level: 1, label: "Level 1: Reporting Manager", approver_type: "reporting_manager", role_name: "MANAGER", employee_id: null },
      { level: 2, label: "Level 2: HR / Admin", approver_type: "role", role_name: "HR", employee_id: null },
    ]);
    setDialogOpen(true);
  };

  const openEdit = (rule: ApprovalMatrixRule) => {
    setEditingRule(rule);
    setFormModule(rule.module);
    setFormName(rule.name);
    setFormDepartment(rule.department || "");
    setFormMinDays(rule.min_days != null ? String(rule.min_days) : "");
    setFormMaxDays(rule.max_days != null ? String(rule.max_days) : "");
    setFormMinAmount(rule.min_amount != null ? String(rule.min_amount) : "");
    setFormMaxAmount(rule.max_amount != null ? String(rule.max_amount) : "");
    setFormPriority(String(rule.priority ?? 10));
    setFormSteps(
      Array.isArray(rule.steps) && rule.steps.length > 0
        ? rule.steps
        : [{ level: 1, label: "Level 1: Reporting Manager", approver_type: "reporting_manager", role_name: "MANAGER", employee_id: null }]
    );
    setDialogOpen(true);
  };

  const addStep = () => {
    const nextLvl = formSteps.length + 1;
    setFormSteps([
      ...formSteps,
      { level: nextLvl, label: `Level ${nextLvl}: Admin Approval`, approver_type: "role", role_name: "ADMIN", employee_id: null },
    ]);
  };

  const removeStep = (idx: number) => {
    if (formSteps.length <= 1) return;
    const next = formSteps
      .filter((_, i) => i !== idx)
      .map((s, i) => ({ ...s, level: i + 1 }));
    setFormSteps(next);
  };

  const updateStep = (idx: number, patch: Partial<ApprovalStep>) => {
    setFormSteps(
      formSteps.map((s, i) => (i === idx ? { ...s, ...patch } : s))
    );
  };

  const handleSave = async () => {
    if (!formName.trim()) {
      alert("Rule name is required.");
      return;
    }
    setSaving(true);
    try {
      await apiPost("/config/approval-matrix", {
        id: editingRule?.id,
        module: formModule,
        name: formName.trim(),
        department: formDepartment.trim() || null,
        min_days: formModule === "leave" && formMinDays ? Number(formMinDays) : null,
        max_days: formModule === "leave" && formMaxDays ? Number(formMaxDays) : null,
        min_amount: formModule === "expense" && formMinAmount ? Number(formMinAmount) : null,
        max_amount: formModule === "expense" && formMaxAmount ? Number(formMaxAmount) : null,
        steps: formSteps,
        priority: Number(formPriority) || 10,
        is_active: true,
      });
      setDialogOpen(false);
      await loadRules();
    } catch (err: any) {
      alert(err?.message || "Failed to save approval matrix rule");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm("Delete this approval matrix rule?")) return;
    try {
      await apiDelete(`/config/approval-matrix/${id}`);
      await loadRules();
    } catch (err: any) {
      alert(err?.message || "Failed to delete rule");
    }
  };

  const displayed = rules.filter((r) => moduleFilter === "ALL" || r.module === moduleFilter);

  return (
    <div className="space-y-4">
      <Card className="border-none shadow-sm rounded-3xl bg-white overflow-hidden">
        <CardHeader className="p-6 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <CardTitle className="text-base font-black uppercase tracking-tight text-slate-900 flex items-center gap-2">
              <GitBranch className="h-5 w-5 text-indigo-600" />
              Approval Matrix Rules (Leaves & Tour Expenses)
            </CardTitle>
            <CardDescription className="text-xs text-slate-500 mt-1">
              Configure multi-level approval workflows by module, department, and duration/amount thresholds.
            </CardDescription>
          </div>
          <div className="flex items-center gap-2">
            <select
              value={moduleFilter}
              onChange={(e) => setModuleFilter(e.target.value)}
              className="h-9 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-bold text-slate-800"
            >
              <option value="ALL">All Modules</option>
              <option value="leave">Leave Approvals</option>
              <option value="expense">Expense Approvals</option>
            </select>
            <Button variant="outline" size="sm" onClick={loadRules} disabled={loading} className="h-9 rounded-xl text-xs font-bold cursor-pointer">
              <RefreshCw className={`h-3.5 w-3.5 mr-1 ${loading ? "animate-spin" : ""}`} /> Refresh
            </Button>
            <Button size="sm" onClick={openCreate} className="h-9 rounded-xl bg-slate-900 hover:bg-black text-[#D9F99D] text-xs font-black uppercase cursor-pointer">
              <Plus className="h-3.5 w-3.5 mr-1" /> Add Matrix Rule
            </Button>
          </div>
        </CardHeader>

        <CardContent className="p-6 space-y-4">
          {loading ? (
            <p className="text-xs text-slate-500 font-bold">Loading approval workflows...</p>
          ) : displayed.length === 0 ? (
            <p className="text-xs text-slate-500">No approval matrix rules found.</p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {displayed.map((rule) => (
                <div key={rule.id} className="p-4 rounded-2xl border border-slate-200 bg-slate-50/60 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <Badge className={`text-[9px] font-black uppercase ${rule.module === "leave" ? "bg-indigo-100 text-indigo-800" : "bg-amber-100 text-amber-800"}`}>
                          {rule.module}
                        </Badge>
                        <span className="text-xs font-black text-slate-900">{rule.name}</span>
                      </div>
                      <p className="text-[11px] text-slate-500 mt-1">
                        Dept: {rule.department || "All Departments"} • Priority: {rule.priority}
                        {rule.module === "leave" && (rule.min_days != null || rule.max_days != null)
                          ? ` • Days: ${rule.min_days ?? 0}–${rule.max_days ?? "∞"}`
                          : ""}
                        {rule.module === "expense" && (rule.min_amount != null || rule.max_amount != null)
                          ? ` • ₹${rule.min_amount ?? 0}–${rule.max_amount ?? "∞"}`
                          : ""}
                      </p>
                    </div>
                    <div className="flex items-center gap-1">
                      <Button variant="ghost" size="sm" onClick={() => openEdit(rule)} className="h-7 w-7 p-0 rounded-lg hover:bg-blue-50 text-slate-600 cursor-pointer">
                        <Edit className="h-3.5 w-3.5" />
                      </Button>
                      <Button variant="ghost" size="sm" onClick={() => handleDelete(rule.id)} className="h-7 w-7 p-0 rounded-lg hover:bg-rose-50 text-slate-500 hover:text-rose-600 cursor-pointer">
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>

                  <div className="space-y-1.5 pt-2 border-t border-slate-200/80">
                    {(rule.steps || []).map((st, idx) => (
                      <div key={idx} className="flex items-center justify-between text-[11px] bg-white px-3 py-1.5 rounded-lg border border-slate-100">
                        <span className="font-bold text-slate-800">{st.label || `Level ${st.level}`}</span>
                        <Badge variant="outline" className="text-[9px] font-black uppercase">
                          {st.approver_type === "reporting_manager" ? "Reporting Manager" : st.role_name}
                        </Badge>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-[540px] max-h-[90vh] overflow-y-auto p-6 rounded-3xl bg-white">
          <DialogHeader>
            <DialogTitle className="text-base font-black uppercase text-slate-900">
              {editingRule ? "Edit Approval Matrix Rule" : "Create Approval Matrix Rule"}
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-500">
              Define multi-step escalation levels for Leaves or Tour Expense claims.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2 text-xs">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-[10px] font-black uppercase text-slate-600">Module</Label>
                <select
                  value={formModule}
                  onChange={(e) => setFormModule(e.target.value as "leave" | "expense")}
                  className="h-9 w-full mt-1 rounded-xl border border-slate-200 px-3 text-xs font-bold bg-white"
                >
                  <option value="leave">Leave Requests</option>
                  <option value="expense">Tour Expenses</option>
                </select>
              </div>
              <div>
                <Label className="text-[10px] font-black uppercase text-slate-600">Rule Name *</Label>
                <Input value={formName} onChange={(e) => setFormName(e.target.value)} placeholder="e.g. Standard 2-Level Leave Matrix" className="h-9 mt-1 text-xs" />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <Label className="text-[10px] font-black uppercase text-slate-600">Department (Optional)</Label>
                <Input value={formDepartment} onChange={(e) => setFormDepartment(e.target.value)} placeholder="Blank = All" className="h-9 mt-1 text-xs" />
              </div>
              {formModule === "leave" ? (
                <>
                  <div>
                    <Label className="text-[10px] font-black uppercase text-slate-600">Min Days</Label>
                    <Input type="number" value={formMinDays} onChange={(e) => setFormMinDays(e.target.value)} placeholder="0" className="h-9 mt-1 text-xs" />
                  </div>
                  <div>
                    <Label className="text-[10px] font-black uppercase text-slate-600">Max Days</Label>
                    <Input type="number" value={formMaxDays} onChange={(e) => setFormMaxDays(e.target.value)} placeholder="Any" className="h-9 mt-1 text-xs" />
                  </div>
                </>
              ) : (
                <>
                  <div>
                    <Label className="text-[10px] font-black uppercase text-slate-600">Min Amount (₹)</Label>
                    <Input type="number" value={formMinAmount} onChange={(e) => setFormMinAmount(e.target.value)} placeholder="0" className="h-9 mt-1 text-xs" />
                  </div>
                  <div>
                    <Label className="text-[10px] font-black uppercase text-slate-600">Max Amount (₹)</Label>
                    <Input type="number" value={formMaxAmount} onChange={(e) => setFormMaxAmount(e.target.value)} placeholder="Any" className="h-9 mt-1 text-xs" />
                  </div>
                </>
              )}
            </div>

            <div className="space-y-2 pt-2 border-t border-slate-100">
              <div className="flex items-center justify-between">
                <Label className="text-[10px] font-black uppercase text-slate-700">Approval Levels ({formSteps.length})</Label>
                <Button type="button" variant="outline" size="sm" onClick={addStep} className="h-7 px-2.5 text-[10px] font-bold rounded-lg cursor-pointer">
                  <Plus className="h-3 w-3 mr-1" /> Add Level
                </Button>
              </div>
              {formSteps.map((step, idx) => (
                <div key={idx} className="grid grid-cols-12 gap-2 items-center p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="col-span-5">
                    <Input
                      value={step.label}
                      onChange={(e) => updateStep(idx, { label: e.target.value })}
                      placeholder={`Level ${step.level} label`}
                      className="h-8 text-[11px] bg-white"
                    />
                  </div>
                  <div className="col-span-3">
                    <select
                      value={step.approver_type}
                      onChange={(e) => updateStep(idx, { approver_type: e.target.value as any })}
                      className="h-8 w-full rounded-lg border border-slate-200 bg-white px-2 text-[11px] font-bold"
                    >
                      <option value="reporting_manager">Reporting Mgr</option>
                      <option value="role">Role Based</option>
                    </select>
                  </div>
                  <div className="col-span-3">
                    <select
                      value={step.role_name}
                      onChange={(e) => updateStep(idx, { role_name: e.target.value })}
                      className="h-8 w-full rounded-lg border border-slate-200 bg-white px-2 text-[11px] font-bold"
                    >
                      <option value="MANAGER">MANAGER</option>
                      <option value="HR">HR</option>
                      <option value="ADMIN">ADMIN</option>
                      <option value="SUPER_ADMIN">SUPER_ADMIN</option>
                    </select>
                  </div>
                  <div className="col-span-1 text-right">
                    {formSteps.length > 1 && (
                      <Button type="button" variant="ghost" size="sm" onClick={() => removeStep(idx)} className="h-7 w-7 p-0 text-rose-500 cursor-pointer">
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setDialogOpen(false)} className="h-9 rounded-xl cursor-pointer">
              Cancel
            </Button>
            <Button size="sm" onClick={handleSave} disabled={saving} className="h-9 rounded-xl bg-slate-900 hover:bg-black text-[#D9F99D] font-black uppercase text-xs cursor-pointer">
              {saving ? "Saving..." : "Save Matrix Rule"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
