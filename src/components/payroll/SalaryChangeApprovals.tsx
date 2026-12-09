"use client";

import React, { useState, useEffect, useCallback } from "react";
import { apiGet, apiPost } from "@/lib/api-client";
import { useRole } from "@/context/RoleContext";
import {
  ShieldCheck,
  CheckCircle2,
  XCircle,
  Clock,
  RefreshCw,
  AlertTriangle,
  ArrowRight,
  Lock,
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

interface SalaryChangeRequestItem {
  id: number;
  employee_id: number;
  change_type: string;
  reason: string;
  current_snapshot: Record<string, any> | null;
  proposed_payload: Record<string, any>;
  compliance_status: {
    compliant?: boolean;
    issues?: string[];
    warnings?: string[];
    hraRule?: string;
  } | null;
  status: "pending_approval" | "approved" | "rejected";
  management_remarks?: string | null;
  rejection_reason?: string | null;
  requested_at?: string;
  approved_at?: string | null;
  employee?: {
    id: number;
    emp_code: string;
    name: string;
    designation?: string;
    department?: string;
  };
  requester?: {
    id: number;
    emp_code: string;
    name: string;
    role?: string;
  };
  approver?: {
    id: number;
    emp_code: string;
    name: string;
    role?: string;
  } | null;
}

export function SalaryChangeApprovals({
  onApproved,
}: {
  onApproved?: () => void;
}) {
  const { role, hasPermission, hasDirectPermission } = useRole();
  const isManagement =
    role === "SUPER_ADMIN" ||
    role === "ADMIN" ||
    hasDirectPermission("payroll:approve_salary_change") ||
    hasPermission("PAYROLL", "APPROVE");

  const [requests, setRequests] = useState<SalaryChangeRequestItem[]>([]);
  const [statusFilter, setStatusFilter] = useState<string>("pending_approval");
  const [loading, setLoading] = useState<boolean>(true);
  const [actionTarget, setActionTarget] = useState<{
    item: SalaryChangeRequestItem;
    mode: "approve" | "reject";
  } | null>(null);
  const [remarks, setRemarks] = useState<string>("");
  const [submitting, setSubmitting] = useState<boolean>(false);

  const loadRequests = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiGet<any>("/payroll/salary-change-requests", {
        status: statusFilter,
      });
      const list = Array.isArray(res) ? res : (res?.data || []);
      setRequests(list);
    } catch (err) {
      console.error("Failed to load salary change requests:", err);
      setRequests([]);
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    loadRequests();
  }, [loadRequests]);

  const fmt = (n: unknown) =>
    `₹${Number(n || 0).toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;

  const handleConfirmAction = async () => {
    if (!actionTarget) return;
    if (actionTarget.mode === "reject" && !remarks.trim()) {
      alert("Please provide a rejection reason.");
      return;
    }
    setSubmitting(true);
    try {
      if (actionTarget.mode === "approve") {
        await apiPost(`/payroll/salary-change-requests/${actionTarget.item.id}/approve`, {
          management_remarks: remarks.trim() || "Approved by Management",
        });
      } else {
        await apiPost(`/payroll/salary-change-requests/${actionTarget.item.id}/reject`, {
          rejection_reason: remarks.trim(),
        });
      }
      setActionTarget(null);
      setRemarks("");
      await loadRequests();
      if (actionTarget.mode === "approve" && onApproved) onApproved();
    } catch (err: any) {
      alert(err?.message || "Failed to process salary change request");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-4 rounded-2xl border border-slate-200 shadow-xs">
        <div>
          <h3 className="text-base font-black uppercase tracking-tight text-slate-900 flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-indigo-600" />
            Management Salary Approval Queue
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Every modification to salary components or CTC structure requires prior Management review with a logged Reason for Change.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-slate-800"
          >
            <option value="pending_approval">Pending Approval</option>
            <option value="approved">Approved</option>
            <option value="rejected">Rejected</option>
            <option value="ALL">All Requests</option>
          </select>
          <Button
            variant="outline"
            size="sm"
            onClick={loadRequests}
            disabled={loading}
            className="h-9 px-3 rounded-xl text-xs font-bold cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 mr-1 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </Button>
        </div>
      </div>

      {loading ? (
        <Card className="p-8 text-center text-xs font-bold text-slate-500 rounded-2xl">
          Loading salary change proposals...
        </Card>
      ) : requests.length === 0 ? (
        <Card className="p-10 text-center rounded-2xl border-dashed border-slate-200">
          <CheckCircle2 className="h-8 w-8 text-emerald-500 mx-auto mb-2" />
          <p className="text-sm font-black text-slate-800">No requests in this queue</p>
          <p className="text-xs text-slate-500 mt-0.5">
            Salary structure modification proposals submitted by HR will appear here for prior Management approval.
          </p>
        </Card>
      ) : (
        <div className="space-y-3">
          {requests.map((item) => {
            const cur = item.current_snapshot || {};
            const prop = item.proposed_payload || {};
            const compliant = item.compliance_status?.compliant !== false;
            return (
              <Card key={item.id} className="rounded-2xl border-slate-200 shadow-xs bg-white overflow-hidden">
                <CardHeader className="p-4 pb-3 border-b border-slate-100 bg-slate-50/70 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <CardTitle className="text-sm font-black text-slate-900">
                        {item.employee?.name || `Employee #${item.employee_id}`}
                      </CardTitle>
                      <Badge variant="outline" className="text-[10px] font-bold">
                        {item.employee?.emp_code || `#${item.employee_id}`}
                      </Badge>
                      <Badge className="text-[9px] font-black uppercase bg-indigo-100 text-indigo-800 border-indigo-200">
                        {item.change_type}
                      </Badge>
                      <Badge
                        className={`text-[9px] font-black uppercase ${
                          item.status === "pending_approval"
                            ? "bg-amber-100 text-amber-900 border-amber-200"
                            : item.status === "approved"
                              ? "bg-emerald-100 text-emerald-800 border-emerald-200"
                              : "bg-rose-100 text-rose-800 border-rose-200"
                        }`}
                      >
                        {item.status === "pending_approval" ? "Pending Management Approval" : item.status}
                      </Badge>
                    </div>
                    <CardDescription className="text-[11px] text-slate-500 mt-1">
                      Requested by <strong>{item.requester?.name || "HR"}</strong> ({item.requester?.role || "Staff"})
                      {item.requested_at ? ` • ${new Date(item.requested_at).toLocaleString("en-IN")}` : ""}
                    </CardDescription>
                  </div>

                  {item.status === "pending_approval" && (
                    isManagement ? (
                      <div className="flex items-center gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setRemarks("");
                            setActionTarget({ item, mode: "reject" });
                          }}
                          className="h-8 px-3 rounded-xl border-rose-200 text-rose-700 hover:bg-rose-50 text-xs font-bold cursor-pointer"
                        >
                          <XCircle className="h-3.5 w-3.5 mr-1" /> Reject
                        </Button>
                        <Button
                          size="sm"
                          onClick={() => {
                            setRemarks("");
                            setActionTarget({ item, mode: "approve" });
                          }}
                          disabled={!compliant}
                          className="h-8 px-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black uppercase cursor-pointer"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5 mr-1" /> Approve & Activate
                        </Button>
                      </div>
                    ) : (
                      <Badge className="bg-slate-100 text-slate-600 border-slate-200 text-[10px] font-bold">
                        <Lock className="h-3 w-3 mr-1" /> Management Approval Only
                      </Badge>
                    )
                  )}
                </CardHeader>

                <CardContent className="p-4 space-y-3 text-xs">
                  <div className="p-3 rounded-xl bg-amber-50/70 border border-amber-200/80">
                    <span className="text-[10px] font-black uppercase text-amber-800 block">
                      Reason for Change
                    </span>
                    <p className="text-xs font-semibold text-slate-900 mt-0.5">{item.reason}</p>
                  </div>

                  {/* Side-by-side Snapshot Comparison */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
                      <span className="text-[10px] font-black uppercase text-slate-500 block">
                        Current Active Structure
                      </span>
                      {Object.keys(cur).length === 0 ? (
                        <p className="text-slate-400 italic">Initial setup (no prior structure)</p>
                      ) : (
                        <div className="grid grid-cols-2 gap-y-1 text-[11px]">
                          <span className="text-slate-500">Monthly Gross:</span>
                          <span className="font-black text-slate-900 text-right">{fmt(cur.fixed_gross)}</span>
                          <span className="text-slate-500">Basic / HRA:</span>
                          <span className="font-bold text-slate-800 text-right">
                            {fmt(cur.basic_salary)} / {fmt(cur.hra)}
                          </span>
                          <span className="text-slate-500">Statutory:</span>
                          <span className="font-bold text-slate-700 text-right">
                            PF: {cur.pf_applicable ? "Yes" : "No"} • ESI: {cur.esic_applicable ? "Yes" : "No"} • PT: {cur.pt_applicable !== false ? "Yes" : "No"}
                          </span>
                        </div>
                      )}
                    </div>

                    <div className="p-3 rounded-xl bg-indigo-50/50 border border-indigo-200 space-y-1">
                      <span className="text-[10px] font-black uppercase text-indigo-700 flex items-center gap-1">
                        <ArrowRight className="h-3 w-3" /> Proposed Structure ({prop.structure_mode || "standard"})
                      </span>
                      <div className="grid grid-cols-2 gap-y-1 text-[11px]">
                        <span className="text-slate-600">Monthly Gross / CTC:</span>
                        <span className="font-black text-indigo-950 text-right">
                          {fmt(prop.fixed_gross)} / {fmt(prop.annual_ctc)} yr
                        </span>
                        <span className="text-slate-600">Basic / HRA ({prop.is_metro ? "Metro 50%" : "Non-Metro 40%"}):</span>
                        <span className="font-bold text-slate-900 text-right">
                          {fmt(prop.basic_salary)} / {fmt(prop.hra)}
                        </span>
                        <span className="text-slate-600">Statutory:</span>
                        <span className="font-bold text-slate-800 text-right">
                          PF: {prop.pf_applicable ? "Yes" : "No"} • ESI: {prop.esic_applicable ? "Yes" : "No"} • PT: {prop.pt_applicable !== false ? "Yes" : "No"}
                        </span>
                      </div>
                    </div>
                  </div>

                  {!compliant && (item.compliance_status?.issues?.length || 0) > 0 && (
                    <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-[11px] flex items-center gap-2 font-bold">
                      <AlertTriangle className="h-4 w-4 shrink-0 text-rose-600" />
                      <span>{item.compliance_status?.issues?.join(" • ")}</span>
                    </div>
                  )}

                  {item.status !== "pending_approval" && (item.management_remarks || item.rejection_reason) && (
                    <div className="text-[11px] text-slate-600 pt-1 border-t border-slate-100">
                      <strong>Management Decision Note:</strong> {item.management_remarks || item.rejection_reason}
                      {item.approver ? ` (by ${item.approver.name})` : ""}
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {actionTarget && (
        <Dialog open={!!actionTarget} onOpenChange={(o) => !o && setActionTarget(null)}>
          <DialogContent className="max-w-[440px] p-6 rounded-3xl bg-white">
            <DialogHeader>
              <DialogTitle className="text-base font-black uppercase text-slate-900">
                {actionTarget.mode === "approve" ? "Approve Salary Structure Change" : "Reject Salary Change Request"}
              </DialogTitle>
              <DialogDescription className="text-xs text-slate-500">
                {actionTarget.item.employee?.name} ({actionTarget.item.employee?.emp_code}) • {actionTarget.item.change_type}
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-3 py-2 text-xs">
              <div>
                <Label className="text-[10px] font-black uppercase text-slate-600">
                  {actionTarget.mode === "approve" ? "Management Remarks (Optional)" : "Rejection Reason *"}
                </Label>
                <Input
                  value={remarks}
                  onChange={(e) => setRemarks(e.target.value)}
                  placeholder={actionTarget.mode === "approve" ? "e.g. Approved per Q3 review" : "Mandatory reason for rejection..."}
                  className="h-9 mt-1 text-xs font-medium"
                />
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" size="sm" onClick={() => setActionTarget(null)} className="h-9 rounded-xl cursor-pointer">
                Cancel
              </Button>
              <Button
                size="sm"
                onClick={handleConfirmAction}
                disabled={submitting}
                className={`h-9 rounded-xl text-white font-black uppercase text-xs cursor-pointer ${
                  actionTarget.mode === "approve" ? "bg-emerald-600 hover:bg-emerald-500" : "bg-rose-600 hover:bg-rose-500"
                }`}
              >
                {submitting ? "Processing..." : actionTarget.mode === "approve" ? "Confirm Approval" : "Confirm Rejection"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
