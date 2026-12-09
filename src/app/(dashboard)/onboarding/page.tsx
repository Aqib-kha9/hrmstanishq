"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import {
    UserPlus,
    Clock,
    ChevronRight,
    ArrowLeft,
    Upload,
    CheckCircle,
    Calculator,
    FileText,
    ShieldCheck,
    Loader2,
    Sparkles,
    AlertCircle,
    X,
    FileCheck,
    Eye,
    Send,
    Download,
    Copy,
    UserCheck,
    MailCheck,
    RefreshCw,
    ExternalLink,
    Briefcase,
    Banknote,
    CreditCard,
    Camera,
    Building2,
    GraduationCap,
    FileSpreadsheet,
    CheckSquare,
    Pencil,
    Mail,
    CheckCircle2,
    XCircle,
    Trash2,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogDescription,
    DialogFooter,
} from "@/components/ui/dialog";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { useRole } from "@/context/RoleContext";
import { useRouter } from "next/navigation";
import { cn, resolveBackendUploadUrl, resolveBackendDownloadUrl, openOrDownloadProtectedFile } from "@/lib/utils";
import { apiGet, apiPost, apiPatch, apiPut, apiDelete, getApiErrorMessage, getToken } from "@/lib/api-client";
import { calculateProfessionalTax, isMetroLocation } from "@/lib/salaryCalculatorEngine";

const steps = ["Personal Info", "Employment Information", "Salary & Bank", "Documentation", "Review"];

// ── Verification Documents & Resume per SOW Req 2.3 D ──
const SOW_ONBOARDING_DOCUMENTS = [
    {
        key: "aadhaar",
        title: "Aadhaar Card Front & Back (Combined)",
        shortName: "Aadhaar Card",
        mandatory: true,
        description: "Front & back copy showing 12-digit UID & residential address",
        accept: ".pdf,.png,.jpg,.jpeg",
        icon: FileText,
    },
    {
        key: "pan",
        title: "PAN Card",
        shortName: "PAN Card",
        mandatory: false,
        description: "10-digit PAN card copy with photograph and signature (Optional)",
        accept: ".pdf,.png,.jpg,.jpeg",
        icon: CreditCard,
    },
    {
        key: "photo",
        title: "Passport Size Photograph",
        shortName: "Passport Photo",
        mandatory: true,
        description: "Recent formal passport photograph with plain background",
        accept: ".png,.jpg,.jpeg",
        icon: Camera,
    },
    {
        key: "passbook_cheque",
        title: "Cancelled Cheque / Passbook Copy",
        shortName: "Passbook / Cheque",
        mandatory: false,
        description: "Bank proof showing account holder name, A/C number & IFSC (Optional)",
        accept: ".pdf,.png,.jpg,.jpeg",
        icon: Building2,
    },
    {
        key: "education_certificate",
        title: "Highest Educational Qualification Certificate",
        shortName: "Education Certificate",
        mandatory: false,
        description: "Degree / Diploma / Highest educational certificate or marksheet (Optional)",
        accept: ".pdf,.png,.jpg,.jpeg",
        icon: GraduationCap,
    },
    {
        key: "relieving_letter",
        title: "Previous Employer Relieving Letter / Experience Letter",
        shortName: "Relieving / Exp Letter",
        mandatory: false,
        description: "Relieving letter or service certificate (Optional for freshers)",
        accept: ".pdf,.png,.jpg,.jpeg",
        icon: Briefcase,
    },
    {
        key: "salary_slips",
        title: "Last 6 Months' Salary Slips",
        shortName: "Salary Slips (6 Mos)",
        mandatory: false,
        description: "Payslips for previous 6 consecutive months (Optional for freshers)",
        accept: ".pdf,.png,.jpg,.jpeg",
        icon: FileSpreadsheet,
    },
    {
        key: "bank_statement",
        title: "Last 6 Months' Bank Statement",
        shortName: "Bank Statement (6 Mos)",
        mandatory: false,
        description: "Bank statement showing salary credits for last 6 months (Optional for freshers)",
        accept: ".pdf,.png,.jpg,.jpeg",
        icon: Banknote,
    },
    {
        key: "signed_offer_letter",
        title: "Signed Offer Letter / Appointment Letter Acceptance",
        shortName: "Signed Offer / Acceptance",
        mandatory: false,
        description: "Signed & accepted copy of offer letter or appointment letter (Optional)",
        accept: ".pdf,.png,.jpg,.jpeg",
        icon: CheckSquare,
    },
    {
        key: "resume",
        title: "Updated Resume / Curriculum Vitae (CV)",
        shortName: "Resume / CV",
        mandatory: false,
        description: "Candidate's updated resume or CV document (Optional)",
        accept: ".pdf,.doc,.docx,.png,.jpg,.jpeg",
        icon: FileCheck,
    },
];

// ── Types for dynamically fetched data ──
interface OfficeItem {
    id: number;
    name: string;
    address?: string;
    city?: string;
    state?: string;
    is_metro?: boolean;
    latitude?: number;
    longitude?: number;
    radius_meters?: number;
    is_active: boolean;
}

interface CompanyItem {
    id: number;
    name: string;
    code?: string;
    address?: string;
    is_active: boolean;
}

// ═══════════════════════════════════════════════════════════════
// DUMMY DATA — one-click fill for development
// ═══════════════════════════════════════════════════════════════
const DUMMY_DATA = {
    name: "Rahul Sharma",
    email: "rahul.sharma@apaarlogistics.com",
    phone: "9876543210",
    dob: "1995-03-15",
    gender: "male",
    maritalStatus: "unmarried",
    fatherOrHusbandName: "Omprakash Sharma",
    emergencyName: "Priya Sharma",
    emergencyRelation: "Spouse",
    emergencyPhone: "9876543211",
    address: "12/3, MG Road, Vijay Nagar, Indore, MP 452010",
    aadhaar: "123456789012",
    pan: "ABCDE1234F",
    doj: "2026-06-15",
    role: "EMPLOYEE",
    jobTitle: "Operations Manager",
    dept: "Operations",
    hrManager: "Rahul Sharma (HR Manager)",
    shiftStartTime: "09:30",
    shiftEndTime: "18:30",
    isRotationalShift: "No",
    halfDayLateMinutes: "60",
    fixedGross: "45000",
    hraApplicable: "Yes",
    isMetro: "No",
    wagesCategory: "Skilled",
    salaryChangeReason: "",
    conveyance: "0",
    medicalAllowance: "0",
    specialAllowance: "0",
    performanceAllowance: "0",
    bankName: "HDFC Bank",
    accountNo: "50100123456789",
    ifsc: "HDFC0001234",
    paymentMode: "Bank Transfer",
    pfApplicable: "Yes",
    pfCeiling: "Yes",
    esicApplicable: "Yes",
    ptApplicable: "Yes",
    pfContributionMode: "shared",
    pfEmployeeRate: "0.12",
    pfEmployerRate: "0.13",
    esicContributionMode: "shared",
    esicEmployeeRate: "0.0075",
    esicEmployerRate: "0.0325",
    pfNo: "PF/MP/IND/001234",
    uan: "101234567890",
    pfEmploymentDate: "2026-06-15",
    licDetails: "ESIC/1012345678",
};

// ═══════════════════════════════════════════════════════════════
// VALIDATION
// ═══════════════════════════════════════════════════════════════
type FieldErrors = Record<string, string>;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PAN_RE = /^[A-Z]{5}[0-9]{4}[A-Z]{1}$/;
const AADHAAR_RE = /^\d{12}$/;
const UAN_RE = /^\d{12}$/;
const PHONE_RE = /^(\+91[-\s]?)?[6-9]\d{9}$/;
const ACCOUNT_NO_RE = /^\d{9,18}$/;

const validateField = (id: string, value: string): string | null => {
    const v = value.trim();
    switch (id) {
        // ── Step 0: Personal Info (Req 2.3 A) ──
        case "name":
            if (!v) return "Full name (as per Aadhaar) is required";
            if (v.length < 2) return "Name must be at least 2 characters";
            if (v.length > 100) return "Name must be under 100 characters";
            return null;
        case "email":
            if (!v) return "Email address is required";
            if (!EMAIL_RE.test(v)) return "Please enter a valid email address";
            if (v.length > 150) return "Email must be under 150 characters";
            return null;
        case "phone":
            if (!v) return "Mobile number is required";
            if (!PHONE_RE.test(v.replace(/\s/g, ""))) return "Enter a valid 10-digit mobile number";
            return null;
        case "dob":
            if (!v) return "Date of birth is required";
            const d = new Date(v);
            if (isNaN(d.getTime())) return "Invalid date";
            const today = new Date();
            const age18 = new Date(today.getFullYear() - 18, today.getMonth(), today.getDate());
            if (d > age18) return "Employee must be at least 18 years old";
            return null;
        case "doj":
            if (!v) return "Date of joining is required";
            return null;
        case "gender":
            if (!v) return "Gender is required";
            return null;
        case "maritalStatus":
            if (!v) return "Marital status is required";
            return null;
        case "fatherOrHusbandName":
            if (!v) return "Father's or Husband's name is required";
            if (v.length < 2) return "Must be at least 2 characters";
            if (v.length > 100) return "Must be under 100 characters";
            return null;
        case "emergencyName":
            if (!v) return "Emergency contact name is required";
            if (v.length < 2) return "Must be at least 2 characters";
            if (v.length > 100) return "Must be under 100 characters";
            return null;
        case "emergencyPhone":
            if (!v) return "Emergency contact phone is required";
            if (!PHONE_RE.test(v.replace(/\s/g, ""))) return "Enter a valid 10-digit emergency number";
            return null;
        case "emergencyRelation":
            if (!v) return "Emergency relationship is required";
            if (v.length > 50) return "Must be under 50 characters";
            return null;
        case "aadhaar":
            if (!v) return "Aadhaar number is required";
            if (!AADHAAR_RE.test(v.replace(/\s/g, ""))) return "Aadhaar must be exactly 12 digits";
            return null;
        case "pan":
            // Optional per Req 2.3 A! Format checked only if entered
            if (v && !PAN_RE.test(v.toUpperCase())) return "PAN must be in format ABCDE1234F";
            return null;
        case "address":
            if (!v) return "Address as per Aadhaar is required";
            if (v.length < 5) return "Please enter complete address";
            if (v.length > 500) return "Address must be under 500 characters";
            return null;

        // ── Step 1: Employment Information (Req 2.3 B) ──
        case "company":
            if (!v) return "Company Entity is required";
            return null;
        case "location":
            if (!v) return "Working Location is required";
            return null;
        case "dept":
            if (!v) return "Department is required";
            if (v.length > 80) return "Department must be under 80 characters";
            return null;
        case "role":
            if (!v) return "System Role is required";
            return null;
        case "jobTitle":
            if (!v) return "Designation is required";
            if (v.length > 80) return "Designation must be under 80 characters";
            return null;
        case "shiftStartTime":
            if (!v) return "Shift start time is required";
            if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(v)) return "Must be HH:MM format (e.g., 09:30)";
            return null;
        case "shiftEndTime":
            if (!v) return "Shift end time is required";
            if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(v)) return "Must be HH:MM format (e.g., 18:30)";
            return null;
        case "halfDayLateMinutes":
            if (!v || isNaN(Number(v)) || Number(v) < 1 || Number(v) > 480) return "Must be 1–480 minutes";
            return null;

        // ── Step 2: Salary & Bank (Req 2.4) ──
        case "fixedGross":
            if (!v || isNaN(Number(v)) || Number(v) <= 0) return "Monthly CTC is required";
            if (Number(v) < 5000) return "CTC must be at least ₹5,000";
            if (Number(v) > 10000000) return "CTC seems too high";
            return null;
        case "bankName":
            if (!v) return "Bank name is required";
            if (v.length > 100) return "Bank name must be under 100 characters";
            return null;
        case "accountNo":
            if (!v) return "Account number is required";
            if (!ACCOUNT_NO_RE.test(v.replace(/\s/g, ""))) return "Account number must be 9–18 digits";
            return null;
        case "ifsc":
            if (!v) return "IFSC code is required";
            if (v.replace(/\s/g, "").length > 50) return "IFSC code must be 50 characters or less";
            return null;
        case "pfEmployeeRate":
        case "pfEmployerRate":
        case "esicEmployeeRate":
        case "esicEmployerRate":
            if (v && (isNaN(Number(v)) || Number(v) < 0 || Number(v) > 1)) return "Rate must be between 0 and 1";
            return null;
        case "pfNo":
            if (v && v.length > 30) return "PF number must be under 30 characters";
            return null;
        case "uan":
            if (v && !UAN_RE.test(v.replace(/\s/g, ""))) return "UAN must be exactly 12 digits (e.g. 101234567890)";
            return null;
        case "esicNumber":
            if (v && v.length > 50) return "ESIC IP number must be under 50 characters";
            return null;
        case "effectiveWorkDays":
            if (v && (isNaN(Number(v)) || Number(v) < 1 || Number(v) > 31)) return "Work days must be between 1 and 31";
            return null;
        case "licDetails":
            if (v && v.length > 100) return "LIC details must be under 100 characters";
            return null;
        default:
            return null;
    }
};

/** Validate all fields on a given step. Returns an object of { fieldId: errorMessage }. */
const validateStep = (step: number, formData: Record<string, string>, isEditing = false): FieldErrors => {
    const errors: FieldErrors = {};
    const check = (id: string) => {
        const err = validateField(id, formData[id] || "");
        if (err) errors[id] = err;
    };
    const checkOptionalInEdit = (id: string) => {
        const val = (formData[id] || "").trim();
        if (isEditing && !val) return;
        check(id);
    };
    switch (step) {
        case 0:
            check("name");
            check("email");
            checkOptionalInEdit("phone");
            checkOptionalInEdit("dob");
            checkOptionalInEdit("doj");
            checkOptionalInEdit("gender");
            checkOptionalInEdit("maritalStatus");
            checkOptionalInEdit("fatherOrHusbandName");
            checkOptionalInEdit("emergencyName");
            checkOptionalInEdit("emergencyPhone");
            checkOptionalInEdit("emergencyRelation");
            checkOptionalInEdit("aadhaar");
            check("pan");
            checkOptionalInEdit("address");
            break;
        case 1:
            checkOptionalInEdit("company");
            checkOptionalInEdit("location");
            checkOptionalInEdit("dept");
            check("role");
            checkOptionalInEdit("jobTitle");
            checkOptionalInEdit("shiftStartTime");
            checkOptionalInEdit("shiftEndTime");
            checkOptionalInEdit("halfDayLateMinutes");
            break;
        case 2:
            if (!isEditing || (formData.fixedGross || "").trim() !== "") {
                check("fixedGross");
            }
            checkOptionalInEdit("bankName");
            checkOptionalInEdit("accountNo");
            checkOptionalInEdit("ifsc");
            check("pfEmployeeRate");
            check("pfEmployerRate");
            check("esicEmployeeRate");
            check("esicEmployerRate");
            check("pfNo");
            check("uan");
            check("esicNumber");
            check("effectiveWorkDays");
            check("licDetails");
            break;
    }
    return errors;
};

// ═══════════════════════════════════════════════════════════════
// COMPONENT
// ═══════════════════════════════════════════════════════════════
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";

function OnboardingForm() {
    const searchParams = useSearchParams();
    const editId = searchParams.get("editId");
    const isEditing = !!editId;

    const { availableRoles } = useRole();
    const router = useRouter();
    const [currentStep, setCurrentStep] = useState(0);
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
    const fileInputRef = useRef<HTMLInputElement>(null);
    const singleFileInputRef = useRef<HTMLInputElement>(null);
    const [targetSingleDoc, setTargetSingleDoc] = useState<string | null>(null);
    const [uploadedFiles, setUploadedFiles] = useState<{ file: File; docType: string }[]>([]);
    const [existingDocuments, setExistingDocuments] = useState<any[]>([]);

    // ── Post-creation offer letter state ──
    const [createdEmployee, setCreatedEmployee] = useState<{ id: number; emp_code: string; name: string; email: string } | null>(null);
    const [offerLetterPreviewing, setOfferLetterPreviewing] = useState(false);
    const [offerLetterSending, setOfferLetterSending] = useState(false);
    const [offerLetterSent, setOfferLetterSent] = useState(false);
    const [offerLetterSendingError, setOfferLetterSendingError] = useState<string | null>(null);

    // ── Dynamic companies & offices (fetched from DB) ──
    const [companies, setCompanies] = useState<CompanyItem[]>([]);
    const [offices, setOffices] = useState<OfficeItem[]>([]);
    const [departmentList, setDepartmentList] = useState<string[]>([
        "Operations",
        "Logistics & Supply Chain",
        "Human Resources",
        "Finance & Accounts",
        "Sales & Business Development",
        "Marketing",
        "IT & Tech Support",
        "Warehouse & Depot",
        "Administration",
        "Management",
    ]);
    const [loadingLookups, setLoadingLookups] = useState(true);
    const [activeRuleConfig, setActiveRuleConfig] = useState<any>(null);

    useEffect(() => {
        let cancelled = false;
        async function fetchLookups() {
            try {
                const [co, of, depts, activeRuleRes] = await Promise.all([
                    apiGet<CompanyItem[]>("/companies"),
                    apiGet<OfficeItem[]>("/offices", { limit: 100 }),
                    apiGet<string[]>("/leave/departments").catch(() => []),
                    apiGet<any>("/payroll/rules/active").catch(() => null),
                ]);
                const activeRule = activeRuleRes?.data || activeRuleRes;
                if (!cancelled) {
                    setActiveRuleConfig(activeRule || null);
                    setCompanies(co);
                    setOffices(of);
                    if (Array.isArray(depts) && depts.length > 0) {
                        setDepartmentList((prev) => Array.from(new Set([...prev, ...depts])).sort());
                    }
                    if (activeRule) {
                        setApprovalOverrides((prev) => ({
                            ...prev,
                            pf_applicable: activeRule.pf_enabled_default !== false ? "Yes" : "No",
                            pf_ceiling: activeRule.pf_enforce_ceiling_default !== false ? "Yes" : "No",
                            pf_employee_rate: String(activeRule.pf_employee_rate ?? "0.12"),
                            pf_employer_rate: String(activeRule.pf_employer_rate ?? "0.13"),
                            esic_employee_rate: String(activeRule.esic_employee_rate ?? "0.0075"),
                            esic_employer_rate: String(activeRule.esic_employer_rate ?? "0.0325"),
                            pt_applicable: activeRule.pt_enabled_default !== false ? "Yes" : "No",
                            effective_work_days: String(activeRule.default_work_days ?? "26"),
                        }));
                    }
                    if (!editId) {
                        const firstOffice = of[0];
                        setFormData((prev) => ({
                            ...prev,
                            ...(co.length > 0 ? { company: co[0].id.toString() } : {}),
                            ...(firstOffice ? {
                                location: firstOffice.id.toString(),
                                isMetro: (firstOffice.is_metro ?? isMetroLocation(firstOffice.state || firstOffice.city || firstOffice.name || "")) ? "Yes" : "No",
                            } : {}),
                            ...(activeRule ? {
                                pfApplicable: activeRule.pf_enabled_default !== false ? "Yes" : "No",
                                pfCeiling: activeRule.pf_enforce_ceiling_default !== false ? "Yes" : "No",
                                pfEmployeeRate: String(activeRule.pf_employee_rate ?? "0.12"),
                                pfEmployerRate: String(activeRule.pf_employer_rate ?? "0.13"),
                                esicEmployeeRate: String(activeRule.esic_employee_rate ?? "0.0075"),
                                esicEmployerRate: String(activeRule.esic_employer_rate ?? "0.0325"),
                                ptApplicable: activeRule.pt_enabled_default !== false ? "Yes" : "No",
                                effectiveWorkDays: String(activeRule.default_work_days ?? "26"),
                            } : {}),
                        }));
                    } else {
                        try {
                            const [emp, salaryResponse, docsResponse]: any = await Promise.all([
                                apiGet(`/employees/${editId}`),
                                apiGet(`/employees/${editId}/salary`).catch(() => ({ current: null })),
                                apiGet(`/documents/employee/${editId}`, { limit: 100 }).catch(() => []),
                            ]);
                            const currentSalary = salaryResponse?.current || {};
                            const docsList = Array.isArray(docsResponse)
                                ? docsResponse
                                : Array.isArray(docsResponse?.data)
                                ? docsResponse.data
                                : [];
                            setExistingDocuments(docsList);

                            const empCodeVal = emp.emp_code || "";
                            setSuggestedEmpCode(empCodeVal);
                            setCustomEmpCode(empCodeVal);

                            const resolvedCompanyId = emp.company_id
                                ? emp.company_id.toString()
                                : emp.company?.id
                                ? emp.company.id.toString()
                                : (emp.company_name
                                    ? co.find((c) => c.name.toLowerCase() === emp.company_name.toLowerCase())?.id?.toString()
                                    : "") || "";

                            const resolvedOfficeId = emp.office_id
                                ? emp.office_id.toString()
                                : emp.office?.id
                                ? emp.office.id.toString()
                                : (emp.location
                                    ? of.find((o) => o.name.toLowerCase() === emp.location.toLowerCase())?.id?.toString()
                                    : "") || "";

                            const rawRole = emp.roleDetails?.name || emp.role || "EMPLOYEE";
                            const normalizedRole = rawRole.trim().toUpperCase().replace(/\s+/g, "_");
                            const rawPayMode = (emp.payment_mode || "Bank Transfer").trim().toLowerCase();
                            const normalizedPayMode = rawPayMode === "cash"
                                ? "Cash"
                                : rawPayMode === "cheque"
                                ? "Cheque"
                                : "Bank Transfer";

                            setFormData((prev) => ({
                                ...prev,
                                name: emp.name || "",
                                email: emp.email || "",
                                phone: emp.phone || "",
                                dob: emp.date_of_birth ? String(emp.date_of_birth).split("T")[0] : "",
                                gender: (emp.gender || "male").toLowerCase(),
                                maritalStatus: (emp.marital_status || "unmarried").toLowerCase(),
                                fatherOrHusbandName: emp.father_or_husband_name || "",
                                address: emp.address || "",
                                aadhaar: emp.aadhaar_number || "",
                                role: normalizedRole,
                                jobTitle: emp.designation || "",
                                dept: emp.department || "Operations",
                                hrManager: emp.hr_manager || "",
                                doj: emp.date_of_joining ? String(emp.date_of_joining).split("T")[0] : "",
                                company: resolvedCompanyId,
                                location: resolvedOfficeId,
                                fixedGross: currentSalary.fixed_gross != null
                                    ? currentSalary.fixed_gross.toString()
                                    : (emp.fixed_gross != null ? emp.fixed_gross.toString() : ""),
                                hraApplicable: (currentSalary.hra_applicable ?? emp.hra_applicable ?? true) ? "Yes" : "No",
                                isMetro: (currentSalary.is_metro ?? emp.office?.is_metro ?? isMetroLocation(emp.office?.state || emp.office?.city || "")) ? "Yes" : "No",
                                wagesCategory: currentSalary.wages_category || "Skilled",
                                salaryChangeReason: "",
                                conveyance: (currentSalary.conveyance ?? 0).toString(),
                                medicalAllowance: (currentSalary.medical_allowance ?? 0).toString(),
                                specialAllowance: (currentSalary.special_allowance ?? 0).toString(),
                                performanceAllowance: (currentSalary.performance_allowance ?? emp.performance_allowance ?? 0).toString(),
                                bankName: emp.bank_name || "",
                                accountNo: emp.bank_account_number || "",
                                ifsc: emp.ifsc_code || "",
                                paymentMode: normalizedPayMode,
                                pfApplicable: (currentSalary.pf_applicable ?? emp.pf_applicable ?? true) ? "Yes" : "No",
                                pfCeiling: (currentSalary.pf_ceiling ?? emp.pf_ceiling) ? "Yes" : "No",
                                pfEmploymentDate: emp.pf_employment_date ? String(emp.pf_employment_date).split("T")[0] : "",
                                esicApplicable: (currentSalary.esic_applicable ?? emp.esic_applicable) ? "Yes" : "No",
                                pfContributionMode: (currentSalary.pf_contribution_mode ?? emp.pf_contribution_mode) || "shared",
                                pfEmployeeRate: currentSalary.pf_employee_rate != null ? currentSalary.pf_employee_rate.toString() : String(activeRule?.pf_employee_rate ?? "0.12"),
                                pfEmployerRate: currentSalary.pf_employer_rate != null ? currentSalary.pf_employer_rate.toString() : String(activeRule?.pf_employer_rate ?? "0.13"),
                                esicContributionMode: (currentSalary.esic_contribution_mode ?? emp.esic_contribution_mode) || "shared",
                                esicEmployeeRate: currentSalary.esic_employee_rate != null ? currentSalary.esic_employee_rate.toString() : String(activeRule?.esic_employee_rate ?? "0.0075"),
                                esicEmployerRate: currentSalary.esic_employer_rate != null ? currentSalary.esic_employer_rate.toString() : String(activeRule?.esic_employer_rate ?? "0.0325"),
                                pfNo: emp.pf_number || "",
                                uan: emp.uan || "",
                                pan: emp.pan_number || "",
                                licDetails: emp.lic_details || "",
                                esicNumber: emp.esic_number || "",
                                emergencyName: emp.emergency_contact_name || "",
                                emergencyPhone: emp.emergency_contact_phone || "",
                                emergencyRelation: emp.emergency_contact_relation || "",
                                shiftStartTime: emp.shift_start_time ? emp.shift_start_time.substring(0, 5) : "09:30",
                                shiftEndTime: emp.shift_end_time ? emp.shift_end_time.substring(0, 5) : "18:30",
                                isRotationalShift: emp.is_rotational_shift ? "Yes" : "No",
                                halfDayLateMinutes: emp.half_day_late_minutes != null ? emp.half_day_late_minutes.toString() : "60",
                                ptApplicable: (currentSalary.pt_applicable ?? emp.pt_applicable ?? true) ? "Yes" : "No",
                                effectiveWorkDays: currentSalary.effective_work_days != null ? currentSalary.effective_work_days.toString() : "26",
                            }));
                        } catch (err) {
                            console.error("Failed to fetch employee for editing", err);
                        }
                    }
                }
            } catch {
                // silently keep defaults
            } finally {
                if (!cancelled) setLoadingLookups(false);
            }
        }
        fetchLookups();
        return () => { cancelled = true; };
    }, [editId]);

    // ── Sequential Employee ID State (Req 1.2) ──
    const [suggestedEmpCode, setSuggestedEmpCode] = useState<string>("");
    const [customEmpCode, setCustomEmpCode] = useState<string>("");

    // ── Self-Onboarding Tabs & Invitations State (Req 2) ──
    const [activeTab, setActiveTab] = useState<"direct" | "submissions">("direct");
    const [invitations, setInvitations] = useState<any[]>([]);
    const safeInvitations = Array.isArray(invitations) ? invitations : [];
    const [invitationsLoading, setInvitationsLoading] = useState(false);
    const [inviteDialogOpen, setInviteDialogOpen] = useState(false);
    const [inviteLoading, setInviteLoading] = useState(false);
    const [inviteSuccessLink, setInviteSuccessLink] = useState<string | null>(null);
    const [inviteError, setInviteError] = useState<string | null>(null);
    const [inviteForm, setInviteForm] = useState({
        candidate_name: "",
        email: "",
        phone: "",
        company_id: "",
        office_id: "",
        department: "Operations",
        designation: "",
        notes: "",
    });

    // ── Review & 1-Click Approve Candidate State (Req 2.2) ──
    const [reviewCandidate, setReviewCandidate] = useState<any | null>(null);
    const [approveLoading, setApproveLoading] = useState(false);
    const [sendingAppointmentId, setSendingAppointmentId] = useState<number | null>(null);
    const [deletingInviteId, setDeletingInviteId] = useState<number | null>(null);
    const [approvalOverrides, setApprovalOverrides] = useState({
        name: "",
        email: "",
        phone: "",
        dob: "",
        gender: "male",
        marital_status: "unmarried",
        father_or_husband_name: "",
        address: "",
        pan: "",
        aadhaar: "",
        emergencyName: "",
        emergencyRelation: "",
        emergencyPhone: "",

        company_id: "",
        office_id: "",
        working_location: "",
        designation: "Executive",
        department: "Operations",
        hr_manager: "",
        role: "EMPLOYEE",
        date_of_joining: new Date().toISOString().split("T")[0],

        fixed_gross: "45000",
        hra_applicable: "Yes",
        is_metro: "No",
        wages_category: "Skilled",
        conveyance: "0",
        medical_allowance: "0",
        special_allowance: "0",
        performance_allowance: "0",
        effective_work_days: "26",
        bankName: "",
        accountNo: "",
        ifsc: "",
        paymentMode: "Bank Transfer",

        pf_applicable: "Yes",
        pf_ceiling: "Yes",
        pf_employment_date: "",
        pf_contribution_mode: "shared",
        pf_employee_rate: "0.12",
        pf_employer_rate: "0.13",
        esic_applicable: "Yes",
        esic_contribution_mode: "shared",
        esic_employee_rate: "0.0075",
        esic_employer_rate: "0.0325",
        pt_applicable: "Yes",
        pf_number: "",
        uan: "",
        esic_number: "",
        lic_details: "",

        shift_start_time: "09:30",
        shift_end_time: "18:30",
        is_rotational_shift: false,
        half_day_late_minutes: "60",
    });

    // ── Candidate Document Preview Modal State ──
    const [previewDoc, setPreviewDoc] = useState<{
        type: string;
        filename: string;
        size?: number;
        mime_type?: string;
        file_url?: string;
        file_path?: string;
        data_url?: string;
        candidate_name?: string;
        aadhaar_number?: string;
        pan_number?: string;
        bank_account_number?: string;
        bank_name?: string;
        ifsc_code?: string;
    } | null>(null);
    const [imgPreviewError, setImgPreviewError] = useState(false);

    const getDocPreviewUrl = (url?: string) => resolveBackendUploadUrl(url);

    // ── Resigned Conflict Warning State (Req 23) ──
    const [isResignedError, setIsResignedError] = useState(false);

    // Fetch next sequential code according to company-specific format (Req 2.2)
    const loadNextCode = useCallback(async (companyId?: string) => {
        if (!editId) {
            try {
                const params: Record<string, string> = {};
                if (companyId) params.company_id = companyId;
                const res = await apiGet<{ nextCode?: string; next_emp_code?: string }>("/employees/next-code", params);
                const code = res?.nextCode || res?.next_emp_code;
                if (code) {
                    setSuggestedEmpCode(code);
                    setCustomEmpCode(code);
                }
            } catch (err) {
                console.error("Failed to load next sequential code:", err);
            }
        }
    }, [editId]);

    // Fetch candidate invitations
    const fetchInvitations = async () => {
        setInvitationsLoading(true);
        try {
            const res: any = await apiGet("/onboarding/invitations?limit=100");
            let list: any[] = [];
            if (Array.isArray(res)) {
                list = res;
            } else if (Array.isArray(res?.data)) {
                list = res.data;
            } else if (Array.isArray(res?.rows)) {
                list = res.rows;
            } else if (Array.isArray(res?.invitations)) {
                list = res.invitations;
            }
            setInvitations(list);
        } catch (err) {
            console.error("Failed to load invitations:", err);
        } finally {
            setInvitationsLoading(false);
        }
    };

    useEffect(() => {
        fetchInvitations();
    }, []);

    useEffect(() => {
        if (activeTab === "submissions") {
            fetchInvitations();
        }
    }, [activeTab]);

    const sendCandidateInvite = async () => {
        if (!inviteForm.candidate_name || !inviteForm.email) {
            setInviteError("Candidate name and email are required.");
            return;
        }
        setInviteLoading(true);
        setInviteSuccessLink(null);
        setInviteError(null);
        try {
            const data = await apiPost<any>("/onboarding/invite", {
                candidate_name: inviteForm.candidate_name,
                email: inviteForm.email,
                phone: inviteForm.phone || undefined,
                company_id: inviteForm.company_id ? Number(inviteForm.company_id) : undefined,
                office_id: inviteForm.office_id ? Number(inviteForm.office_id) : undefined,
                department: inviteForm.department || "Operations",
                designation: inviteForm.designation || undefined,
                notes: inviteForm.notes || undefined,
            });
            alert(`Self-onboarding invitation link sent successfully to ${inviteForm.email}!`);
            setInviteDialogOpen(false);
            setInviteError(null);
            setInviteForm({
                candidate_name: "",
                email: "",
                phone: "",
                company_id: "",
                office_id: "",
                department: "Operations",
                designation: "",
                notes: "",
            });
            setActiveTab("submissions");
            fetchInvitations();
        } catch (err: any) {
            const errMsg = getApiErrorMessage(err, "Failed to send self-onboarding invitation.");
            console.error("Failed to send invite:", errMsg, err);
            setInviteError(errMsg);
        } finally {
            setInviteLoading(false);
        }
    };

    const approveCandidateSubmission = async (invitationId: number) => {
        if (approveLoading) return;
        if (!approvalOverrides.date_of_joining) {
            alert("Please select the Date of Joining for the employee before approving.");
            return;
        }
        if (approvalOverrides.uan && approvalOverrides.uan.trim() && !/^\d{12}$/.test(approvalOverrides.uan.trim())) {
            alert("Universal Account Number (UAN) must be exactly 12 digits (e.g. 101234567890) if provided.");
            return;
        }
        setApproveLoading(true);
        try {
            const result = await apiPost<any>(`/onboarding/approve/${invitationId}`, {
                name: approvalOverrides.name || undefined,
                email: approvalOverrides.email || undefined,
                phone: approvalOverrides.phone || undefined,
                date_of_birth: approvalOverrides.dob || undefined,
                gender: approvalOverrides.gender || undefined,
                marital_status: approvalOverrides.marital_status || undefined,
                father_or_husband_name: approvalOverrides.father_or_husband_name || undefined,
                address: approvalOverrides.address || undefined,
                pan_number: approvalOverrides.pan || undefined,
                aadhaar_number: approvalOverrides.aadhaar || undefined,
                emergency_contact_name: approvalOverrides.emergencyName || undefined,
                emergency_contact_phone: approvalOverrides.emergencyPhone || undefined,
                emergency_contact_relation: approvalOverrides.emergencyRelation || undefined,
                designation: approvalOverrides.designation || undefined,
                department: approvalOverrides.department || undefined,
                hr_manager: approvalOverrides.hr_manager || undefined,
                role: approvalOverrides.role || undefined,
                company_id: approvalOverrides.company_id ? Number(approvalOverrides.company_id) : undefined,
                office_id: approvalOverrides.office_id ? Number(approvalOverrides.office_id) : undefined,
                date_of_joining: approvalOverrides.date_of_joining || undefined,
                fixed_gross: approvalOverrides.fixed_gross ? Number(approvalOverrides.fixed_gross) : undefined,
                hra_applicable: approvalOverrides.hra_applicable !== "No",
                is_metro: approvalOverrides.is_metro === "Yes",
                wages_category: approvalOverrides.wages_category || "Skilled",
                conveyance: Number(approvalOverrides.conveyance) || 0,
                medical_allowance: Number(approvalOverrides.medical_allowance) || 0,
                special_allowance: Number(approvalOverrides.special_allowance) || 0,
                performance_allowance: Number(approvalOverrides.performance_allowance) || 0,
                effective_work_days: Number(approvalOverrides.effective_work_days) || 26,
                payment_mode: approvalOverrides.paymentMode || undefined,
                bank_name: approvalOverrides.bankName || undefined,
                bank_account_number: approvalOverrides.accountNo || undefined,
                ifsc_code: approvalOverrides.ifsc || undefined,
                pf_applicable: approvalOverrides.pf_applicable === "Yes",
                pf_ceiling: approvalOverrides.pf_ceiling === "Yes",
                pf_employment_date: approvalOverrides.pf_employment_date || undefined,
                pf_contribution_mode: approvalOverrides.pf_contribution_mode,
                pf_employee_rate: parseFloat(approvalOverrides.pf_employee_rate) || Number(activeRuleConfig?.pf_employee_rate ?? 0.12),
                pf_employer_rate: parseFloat(approvalOverrides.pf_employer_rate) || Number(activeRuleConfig?.pf_employer_rate ?? 0.13),
                pf_number: approvalOverrides.pf_number || undefined,
                uan: approvalOverrides.uan || undefined,
                esic_applicable: approvalOverrides.esic_applicable === "Yes",
                esic_contribution_mode: approvalOverrides.esic_contribution_mode,
                esic_employee_rate: parseFloat(approvalOverrides.esic_employee_rate) || Number(activeRuleConfig?.esic_employee_rate ?? 0.0075),
                esic_employer_rate: parseFloat(approvalOverrides.esic_employer_rate) || Number(activeRuleConfig?.esic_employer_rate ?? 0.0325),
                esic_number: approvalOverrides.esic_number || undefined,
                lic_details: approvalOverrides.lic_details || undefined,
                pt_applicable: approvalOverrides.pt_applicable === "Yes",
                shift_start_time: approvalOverrides.shift_start_time || undefined,
                shift_end_time: approvalOverrides.shift_end_time || undefined,
                is_rotational_shift: Boolean(approvalOverrides.is_rotational_shift),
                half_day_late_minutes: Number(approvalOverrides.half_day_late_minutes) || 60,
            });
            alert(`Candidate approved successfully! Created Employee ${result.employee.name} with ID ${result.employee.emp_code}`);
            setReviewCandidate(null);
            fetchInvitations();

            // Prompt to immediately issue and email the Appointment Letter
            const sendNow = window.confirm(
                `Candidate approved and Employee ${result.employee.name} created!\n\nWould you like to issue and email their official Appointment Letter with digital signing link right now?`
            );
            if (sendNow) {
                try {
                    await apiPost(`/onboarding/invitations/${invitationId}/send-appointment-letter`, {});
                    alert(`Official Appointment Letter issued and emailed to ${result.employee.name} (${result.employee.email}) with digital signing link!`);
                    fetchInvitations();
                } catch (sendErr: any) {
                    console.error("Failed to auto-send appointment letter:", sendErr);
                    alert("Employee approved, but could not automatically send appointment letter. You can send it anytime using the button on their card.");
                }
            }
        } catch (err: any) {
            const errMsg = getApiErrorMessage(err, "Failed to approve candidate submission.");
            console.error("Failed to approve candidate:", errMsg, err);
            alert(errMsg);
        } finally {
            setApproveLoading(false);
        }
    };

    const handleSendAppointmentLetter = async (inv: any) => {
        if (!inv || !inv.id) return;
        setSendingAppointmentId(inv.id);
        try {
            const res: any = await apiPost(`/onboarding/invitations/${inv.id}/send-appointment-letter`, {});
            alert(`Official Appointment Letter issued and emailed to ${inv.candidate_name || inv.email} with digital signing link!`);
            await fetchInvitations();
        } catch (err: any) {
            const errMsg = getApiErrorMessage(err, "Failed to send appointment letter.");
            console.error("Failed to send appointment letter:", errMsg, err);
            alert(errMsg);
        } finally {
            setSendingAppointmentId(null);
        }
    };

    const handleDeleteInvitation = async (inv: any) => {
        if (!inv?.id) return;
        const label = inv.candidate_name || inv.submitted_data?.name || inv.email;
        if (!confirm(`Are you sure you want to permanently remove onboarding record for "${label}"?`)) {
            return;
        }
        setDeletingInviteId(inv.id);
        try {
            await apiDelete(`/onboarding/invitations/${inv.id}`);
            await fetchInvitations();
        } catch (err: any) {
            alert(getApiErrorMessage(err, "Failed to delete onboarding invitation."));
        } finally {
            setDeletingInviteId(null);
        }
    };

    const [isExportingOnboarding, setIsExportingOnboarding] = useState(false);

    const handleExportOnboardingExcel = async () => {
        setIsExportingOnboarding(true);
        try {
            const token = getToken();
            const apiBase = process.env.NEXT_PUBLIC_API_URL || "https://hrmsbackend-z7do.onrender.com/api/v1";
            const res = await fetch(`${apiBase}/employees/export-onboarding-excel`, {
                headers: {
                    Authorization: `Bearer ${token}`
                }
            });

            if (!res.ok) {
                throw new Error("Failed to export onboarding excel");
            }

            const blob = await res.blob();
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement("a");
            a.href = url;
            a.download = `Employee_Onboarding_Master_${new Date().toISOString().split("T")[0]}.xlsx`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            window.URL.revokeObjectURL(url);
        } catch (err) {
            console.error("Export onboarding error:", err);
            alert("Failed to export onboarding records.");
        } finally {
            setIsExportingOnboarding(false);
        }
    };

    const [formData, setFormData] = useState({
        // Step 0: Personal Info (Req 2.3 A)
        name: "",
        email: "",
        phone: "",
        dob: "",
        doj: "",
        gender: "male",
        maritalStatus: "unmarried",
        fatherOrHusbandName: "",
        emergencyName: "",
        emergencyPhone: "",
        emergencyRelation: "",
        aadhaar: "",
        pan: "",
        address: "",

        // Step 1: Employment Information (Req 2.3 B)
        company: "",
        location: "",
        role: "EMPLOYEE",
        jobTitle: "",
        dept: "Operations",
        hrManager: "",
        shiftStartTime: "09:30",
        shiftEndTime: "18:30",
        isRotationalShift: "No",
        halfDayLateMinutes: "60",

        // Step 2: Salary & Bank (Req 2.4)
        fixedGross: "",
        hraApplicable: "Yes",
        isMetro: "No",
        wagesCategory: "Skilled",
        salaryChangeReason: "",
        conveyance: "0",
        medicalAllowance: "0",
        specialAllowance: "0",
        performanceAllowance: "0",
        bankName: "",
        accountNo: "",
        ifsc: "",
        paymentMode: "Bank Transfer",
        pfApplicable: "Yes",
        pfCeiling: "Yes",
        pfEmploymentDate: "",
        esicApplicable: "Yes",
        ptApplicable: "Yes",
        pfContributionMode: "shared",
        pfEmployeeRate: "0.12",
        pfEmployerRate: "0.13",
        esicContributionMode: "shared",
        esicEmployeeRate: "0.0075",
        esicEmployerRate: "0.0325",
        pfNo: "",
        uan: "",
        licDetails: "",
        esicNumber: "",
        effectiveWorkDays: "26",
    });

    // Auto-update sequential employee ID when company changes (Req 2.2)
    useEffect(() => {
        loadNextCode(formData.company);
    }, [formData.company, loadNextCode]);

    // ── Field helpers ──
    const updateField = (id: string, value: string) => {
        setFormData((prev) => ({ ...prev, [id]: value }));
        setError(null);
        // Clear the field-level error on change
        setFieldErrors((prev) => {
            if (!prev[id]) return prev;
            const next = { ...prev };
            delete next[id];
            return next;
        });
    };

    /** Validate on blur — shows error immediately but doesn't block navigation */
    const handleBlur = (id: string) => {
        const err = validateField(id, (formData as Record<string, string>)[id] || "");
        setFieldErrors((prev) => {
            if (err) return { ...prev, [id]: err };
            if (!prev[id]) return prev;
            const next = { ...prev };
            delete next[id];
            return next;
        });
    };

    /** Fill all fields with realistic dummy data for development */
    const fillDummyData = () => {
        const rand = Math.floor(1000 + Math.random() * 9000);
        const randLetter = String.fromCharCode(65 + Math.floor(Math.random() * 26));
        setFormData((prev) => ({
            ...prev,
            ...DUMMY_DATA,
            email: `rahul.test${rand}@apaarlogistics.com`,
            pan: `ABCDE${rand}${randLetter}`,
            aadhaar: `12345678${rand}`,
        }));
        setFieldErrors({});
        setError(null);

        // Pre-populate mock dummy files for all 8 SOW documents so HR can test end-to-end
        const dummyMockFiles = SOW_ONBOARDING_DOCUMENTS.map((doc, idx) => {
            const ext = doc.key === "photo" ? "png" : "pdf";
            const mime = doc.key === "photo" ? "image/png" : "application/pdf";
            const mockBlob = new Blob([`Mock verification document content for ${doc.title}`], { type: mime });
            const mockFile = new File([mockBlob], `${doc.key}_verification_doc_${idx + 1}.${ext}`, { type: mime });
            return {
                file: mockFile,
                docType: doc.title,
            };
        });
        setUploadedFiles(dummyMockFiles);
    };

    /** Trigger the hidden bulk file input */
    const handleSelectFiles = () => {
        fileInputRef.current?.click();
    };

    /** Trigger single file upload for a specific SOW document */
    const handleTriggerSingleUpload = (docTitle: string) => {
        setTargetSingleDoc(docTitle);
        singleFileInputRef.current?.click();
    };

    /** Handle single file selected for a specific document card */
    const handleSingleFileSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file && targetSingleDoc) {
            setUploadedFiles((prev) => [
                ...prev.filter((f) => f.docType !== targetSingleDoc),
                { file, docType: targetSingleDoc },
            ]);
        }
        e.target.value = "";
        setTargetSingleDoc(null);
    };

    /** Handle files selected via the hidden input */
    const handleFilesSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
        const files = Array.from(e.target.files || []);
        // Auto-detect doc type from filename among all verification categories
        const detectType = (name: string): string => {
            const n = name.toLowerCase();
            if (n.includes("aadhar") || n.includes("adhaar") || n.includes("uid")) return "Aadhaar Card Front & Back (Combined)";
            if (n.includes("pan")) return "PAN Card";
            if (n.includes("photo") || n.includes("image") || n.includes("pic") || n.includes("passport")) return "Passport Size Photograph";
            if (n.includes("passbook") || n.includes("cheque") || (n.includes("bank") && !n.includes("statement"))) return "Cancelled Cheque / Passbook Copy";
            if (n.includes("education") || n.includes("degree") || n.includes("qualification") || n.includes("marksheet") || n.includes("diploma")) return "Highest Educational Qualification Certificate";
            if (n.includes("relieving") || n.includes("experience") || n.includes("service")) return "Previous Employer Relieving Letter / Experience Letter";
            if (n.includes("statement") || n.includes("bank statement") || n.includes("bank_statement") || n.includes("bankstmt")) return "Last 6 Months' Bank Statement";
            if (n.includes("salary") || n.includes("payslip") || n.includes("slip")) return "Last 6 Months' Salary Slips";
            if (n.includes("resume") || n.includes("cv") || n.includes("curriculum") || n.includes("biodata")) return "Updated Resume / Curriculum Vitae (CV)";
            if (n.includes("offer") || n.includes("appointment") || n.includes("contract") || n.includes("acceptance")) return "Signed Offer Letter / Appointment Letter Acceptance";
            return "other";
        };
        setUploadedFiles((prev) => [...prev, ...files.map((f) => ({ file: f, docType: detectType(f.name) }))]);
        e.target.value = "";
    };

    /** Update document type for a specific uploaded file */
    const updateFileDocType = (index: number, docType: string) => {
        setUploadedFiles((prev) => prev.map((f, i) => (i === index ? { ...f, docType } : f)));
    };

    /** Remove a specific file from the uploaded list */
    const removeFile = (index: number) => {
        setUploadedFiles((prev) => prev.filter((_, i) => i !== index));
    };

    /** Shared input className builder — adds red ring on error */
    const inputClass = (id: string, base: string) =>
        cn(base, fieldErrors[id] && "ring-2 ring-red-200 bg-red-50/30");

    /** Shared select className builder — adds red ring on error */
    const selectClass = (id: string, base: string) =>
        cn(base, fieldErrors[id] && "ring-2 ring-red-200 bg-red-50/30");

    /** Inline field error message */
    const fieldErrorEl = (id: string) => {
        const msg = fieldErrors[id];
        if (!msg) return null;
        return (
            <p className="text-[9px] font-black text-red-500 uppercase tracking-widest flex items-center gap-1 animate-in slide-in-from-top-2">
                <AlertCircle className="h-3 w-3 flex-shrink-0" /> {msg}
            </p>
        );
    };

    // ── Submission helpers ──
    const selectedCompany = companies.find((c) => c.id.toString() === formData.company);
    const currentPrefix = selectedCompany?.code || (suggestedEmpCode ? suggestedEmpCode.replace(/\d+$/, "") : "EMP");

    const generateEmpCode = (): string => {
        return customEmpCode || suggestedEmpCode || `${currentPrefix}001`;
    };

    const buildPayload = () => {
        const empCode = generateEmpCode();
        const matchedCompanyName = companies.find((c) => c.id.toString() === formData.company)?.name;
        const matchedOfficeName = offices.find((o) => o.id.toString() === formData.location)?.name;

        const basePayload: Record<string, any> = {
            emp_code: empCode,
            name: formData.name,
            email: formData.email,
            phone: formData.phone || null,
            date_of_birth: formData.dob || null,
            gender: formData.gender,
            marital_status: formData.maritalStatus || "unmarried",
            father_or_husband_name: formData.fatherOrHusbandName || null,
            address: formData.address || null,
            aadhaar_number: formData.aadhaar ? formData.aadhaar.replace(/\s/g, "") : null,
            pan_number: formData.pan ? formData.pan.toUpperCase() : null,
            designation: formData.jobTitle || null,
            department: formData.dept || "General",
            hr_manager: formData.hrManager || null,
            role: formData.role.toLowerCase().replace(/ /g, "_"),
            date_of_joining: formData.doj || null,
            office_id: formData.location ? parseInt(formData.location) : null,
            company_id: formData.company ? parseInt(formData.company) : null,
            ...(matchedCompanyName ? { company_name: matchedCompanyName } : !isEditing ? { company_name: null } : {}),
            ...(matchedOfficeName ? { location: matchedOfficeName } : !isEditing ? { location: null } : {}),
            fixed_gross: formData.fixedGross ? Number(formData.fixedGross) : 0,
            hra_applicable: formData.hraApplicable !== "No",
            is_metro: formData.isMetro === "Yes",
            wages_category: formData.wagesCategory || "Skilled",
            conveyance: Number(formData.conveyance) || 0,
            medical_allowance: Number(formData.medicalAllowance) || 0,
            special_allowance: Number(formData.specialAllowance) || 0,
            performance_allowance: Number(formData.performanceAllowance) || 0,
            effective_work_days: Number((formData as Record<string, string>).effectiveWorkDays) || 26,
            pf_applicable: formData.pfApplicable === "Yes",
            pf_ceiling: formData.pfCeiling === "Yes",
            pf_employment_date: formData.pfEmploymentDate || null,
            pf_number: formData.pfNo || null,
            uan: formData.uan || null,
            pf_contribution_mode: formData.pfContributionMode,
            pf_employee_rate: parseFloat(formData.pfEmployeeRate) || Number(activeRuleConfig?.pf_employee_rate ?? 0.12),
            pf_employer_rate: parseFloat(formData.pfEmployerRate) || Number(activeRuleConfig?.pf_employer_rate ?? 0.13),
            esic_applicable: formData.esicApplicable === "Yes",
            esic_contribution_mode: formData.esicContributionMode,
            esic_number: formData.esicNumber || null,
            lic_details: formData.licDetails || null,
            esic_employee_rate: parseFloat(formData.esicEmployeeRate) || Number(activeRuleConfig?.esic_employee_rate ?? 0.0075),
            esic_employer_rate: parseFloat(formData.esicEmployerRate) || Number(activeRuleConfig?.esic_employer_rate ?? 0.0325),
            pt_applicable: formData.ptApplicable === "Yes",
            payment_mode: formData.paymentMode || "Bank Transfer",
            bank_name: formData.bankName || null,
            bank_account_number: formData.accountNo || null,
            ifsc_code: formData.ifsc ? formData.ifsc.trim().replace(/\s/g, "").toUpperCase() : null,
            emergency_contact_name: formData.emergencyName || null,
            emergency_contact_phone: formData.emergencyPhone || null,
            emergency_contact_relation: formData.emergencyRelation || null,
            shift_start_time: formData.shiftStartTime || null,
            shift_end_time: formData.shiftEndTime || null,
            is_rotational_shift: formData.isRotationalShift === "Yes",
            half_day_late_minutes: formData.halfDayLateMinutes ? Number(formData.halfDayLateMinutes) : 60,
        };

        if (!isEditing) {
            basePayload.password = "Password@123";
            basePayload.send_offer_letter = false;
        }

        return basePayload;
    };

    /** Validate current step before advancing */
    const handleNextStep = () => {
        const errors = validateStep(currentStep, formData as Record<string, string>, isEditing);
        if (Object.keys(errors).length > 0) {
            setFieldErrors(errors);
            return;
        }
        setFieldErrors({});
        setCurrentStep((s) => s + 1);
    };

    const handleFinish = async () => {
        // Validate all data-entry steps (0, 1, 2) before submitting
        const allErrors: FieldErrors = {};
        for (let i = 0; i <= 2; i++) {
            const stepErrors = validateStep(i, formData as Record<string, string>, isEditing);
            Object.assign(allErrors, stepErrors);
        }
        if (Object.keys(allErrors).length > 0) {
            setFieldErrors(allErrors);
            setError("Please fix the validation errors before submitting.");
            // Jump to the first step that has errors
            for (let i = 0; i <= 2; i++) {
                if (Object.keys(validateStep(i, formData as Record<string, string>, isEditing)).length > 0) {
                    setCurrentStep(i);
                    break;
                }
            }
            return;
        }

        setSubmitting(true);
        setError(null);
        setFieldErrors({});

        try {
            const payload = buildPayload();
            let result: any;
            
            if (isEditing) {
                result = await apiPatch<any>(`/employees/${editId}`, payload);
                const salaryPayload = {
                    ...payload,
                    reason: (formData as Record<string, string>).salaryChangeReason?.trim() || "Updated via HR Employee Edit Wizard",
                };
                try {
                    const salRes = await apiPut<any>(`/employees/${editId}/salary`, salaryPayload);
                    if (salRes?.pending_approval) {
                        alert(salRes.message || "Profile saved! Note: Salary structure changes have been queued for Prior Management Approval.");
                    }
                } catch (salErr: any) {
                    console.warn("Salary update notice:", salErr?.message);
                }
                try { await apiPatch(`/employees/${editId}/role`, { role: payload.role }); } catch (e) { console.warn("Role update error:", e); }
            } else {
                result = await apiPost<{ emp_code: string; name: string; email: string; id: number }>("/auth/register", payload);
            }

            // Upload selected documents to backend → Cloudinary
            if (uploadedFiles.length > 0 && result.id) {
                const token = localStorage.getItem("hrms_auth_token");
                const formDataUpload = new FormData();

                const typeByFilename = (name: string): string => {
                    const n = name.toLowerCase();
                    if (n.includes("aadhar") || n.includes("adhaar") || n.includes("uid")) return "id_proof";
                    if (n.includes("pan")) return "id_proof";
                    if (n.includes("photo") || n.includes("image") || n.includes("passport")) return "other";
                    if (n.includes("bank") || n.includes("passbook") || n.includes("cheque")) return "address_proof";
                    if (n.includes("education") || n.includes("degree") || n.includes("qualification") || n.includes("marksheet")) return "certificate";
                    if (n.includes("relieving") || n.includes("experience")) return "certificate";
                    if (n.includes("salary") || n.includes("slip") || n.includes("statement")) return "other";
                    if (n.includes("offer") || n.includes("appointment") || n.includes("signed")) return "offer_letter";
                    return "other";
                };

                // Build per-file type and display name arrays (JSON) so backend assigns accurate category & label
                const types: string[] = [];
                const names: string[] = [];
                for (let i = 0; i < uploadedFiles.length; i++) {
                    const entry = uploadedFiles[i];
                    formDataUpload.append("files", entry.file);
                    const docType = entry.docType !== "other"
                        ? entry.docType.toLowerCase()
                        : typeByFilename(entry.file.name);
                    types.push(docType);
                    const matchedDef = SOW_ONBOARDING_DOCUMENTS.find(
                        (d) => d.title === entry.docType || d.shortName === entry.docType
                    );
                    const label = matchedDef
                        ? matchedDef.shortName
                        : (entry.docType && entry.docType !== "other" ? entry.docType : "");
                    const displayName = label && !entry.file.name.toLowerCase().includes(label.toLowerCase())
                        ? `${label} — ${entry.file.name}`
                        : entry.file.name;
                    names.push(displayName.slice(0, 200));
                }
                formDataUpload.append("types", JSON.stringify(types));
                formDataUpload.append("names", JSON.stringify(names));

                try {
                    const baseUrl = process.env.NEXT_PUBLIC_API_URL || "https://hrmsbackend-z7do.onrender.com/api/v1";
                    const uploadRes = await fetch(`${baseUrl}/documents/upload/multiple/${result.id}`, {
                        method: "POST",
                        headers: { Authorization: `Bearer ${token}` },
                        body: formDataUpload,
                    });
                    if (!uploadRes.ok) {
                        const errBody = await uploadRes.json().catch(() => ({}));
                        const uploadMsg = errBody.message || uploadRes.statusText || "Upload failed";
                        console.warn("Document upload failed:", uploadRes.status, uploadMsg);
                        alert(`Employee details saved, but document upload failed: ${uploadMsg}`);
                    }
                } catch (uploadErr) {
                    console.warn("Document upload failed (non-fatal):", uploadErr);
                    alert("Employee details saved, but some documents could not be uploaded. You can re-upload them from Edit Profile.");
                }
            }

            if (isEditing) {
                router.push(`/employees/${editId}`);
                return;
            }

            setCreatedEmployee({
                id: result.id,
                emp_code: result.emp_code,
                name: result.name,
                email: result.email,
            });
        } catch (err: unknown) {
            const msg = err instanceof Error ? err.message : `Failed to ${isEditing ? 'update' : 'create'} employee. Please try again.`;
            const axiosErr = err as { response?: { status?: number; data?: { message?: string; errors?: Record<string, string[]> } } };
            const errMsg = axiosErr?.response?.data?.message || msg;
            if (errMsg.toLowerCase().includes("resigned") || axiosErr?.response?.status === 409) {
                setIsResignedError(true);
            }
            if (axiosErr?.response?.data?.message) {
                setError(axiosErr.response.data.message);
            } else if (axiosErr?.response?.data?.errors) {
                const fieldErrors = Object.values(axiosErr.response.data.errors).flat().join("; ");
                setError(fieldErrors || msg);
            } else {
                setError(msg);
            }
        } finally {
            setSubmitting(false);
        }
    };

    // ── Offer Letter Actions ──
    const handlePreviewOfferLetter = async () => {
        if (!createdEmployee) return;
        setOfferLetterPreviewing(true);
        try {
            const token = localStorage.getItem("hrms_auth_token");
            const baseUrl = process.env.NEXT_PUBLIC_API_URL || "https://hrmsbackend-z7do.onrender.com/api/v1";
            const res = await fetch(`${baseUrl}/letters/offer-letter/${createdEmployee.id}/preview`, {
                headers: { Authorization: `Bearer ${token}` },
            });
            if (!res.ok) {
                const err = await res.json().catch(() => ({ message: "Failed to generate preview" }));
                throw new Error(err.message || "Failed to generate preview");
            }
            const blob = await res.blob();
            const url = URL.createObjectURL(blob);
            window.open(url, "_blank");
        } catch (err: unknown) {
            const msg = err instanceof Error ? err.message : "Failed to preview offer letter";
            setOfferLetterSendingError(msg);
        } finally {
            setOfferLetterPreviewing(false);
        }
    };

    const handleSendOfferLetter = async () => {
        if (!createdEmployee) return;
        setOfferLetterSending(true);
        setOfferLetterSendingError(null);
        try {
            const token = localStorage.getItem("hrms_auth_token");
            const baseUrl = process.env.NEXT_PUBLIC_API_URL || "https://hrmsbackend-z7do.onrender.com/api/v1";
            const res = await fetch(`${baseUrl}/letters/offer-letter/${createdEmployee.id}/send`, {
                method: "POST",
                headers: {
                    Authorization: `Bearer ${token}`,
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({ password: "Password@123" }),
            });
            if (!res.ok) {
                const err = await res.json().catch(() => ({ message: "Failed to send offer letter" }));
                throw new Error(err.message || "Failed to send offer letter");
            }
            setOfferLetterSent(true);
        } catch (err: unknown) {
            const msg = err instanceof Error ? err.message : "Failed to send offer letter";
            setOfferLetterSendingError(msg);
        } finally {
            setOfferLetterSending(false);
        }
    };

    const handleGoToEmployees = () => {
        router.push("/employees");
    };

    const computeOnboardingSalaryPreview = (params: {
        fixedGross: number;
        hraApplicable: boolean;
        isMetro: boolean;
        pfApplicable: boolean;
        pfCeiling: boolean;
        pfContributionMode: string;
        pfEmployeeRate: string;
        pfEmployerRate: string;
        esicApplicable: boolean;
        esicContributionMode: string;
        esicEmployeeRate: string;
        esicEmployerRate: string;
        conveyance: number;
        medicalAllowance: number;
        specialAllowance: number;
        performanceAllowance: number;
    }) => {
        const matchedBracket = Array.isArray(activeRuleConfig?.ctc_brackets)
            ? activeRuleConfig.ctc_brackets.find((b: any) => {
                const metricVal = b.metric === "monthly_ctc" ? Math.round(params.fixedGross * 1.15) : params.fixedGross;
                const minA = Number(b.min_amount ?? 0);
                const maxA = b.max_amount !== null && b.max_amount !== undefined && b.max_amount !== "" ? Number(b.max_amount) : Infinity;
                return metricVal >= minA && metricVal <= maxA;
            })
            : null;
        const rBasicPct = Number(activeRuleConfig?.basic_pct ?? 0.50);
        const rHraPct = Number(
            params.isMetro
                ? (activeRuleConfig?.hra_metro_pct ?? 0.50)
                : (activeRuleConfig?.hra_non_metro_pct ?? 0.40)
        );
        const rPfCap = Number(activeRuleConfig?.pf_wage_ceiling ?? 15000);
        const rEsicCalcBase = activeRuleConfig?.esic_calc_base_default || activeRuleConfig?.esic_calc_base || "Gross";

        const basic = Math.round(params.fixedGross * rBasicPct);
        const hra = params.hraApplicable ? Math.round(basic * rHraPct) : 0;
        const other = Math.max(0, params.fixedGross - (basic + hra + params.conveyance + params.medicalAllowance + params.specialAllowance + params.performanceAllowance));
        const grossSalary = basic + hra + params.conveyance + params.medicalAllowance + params.specialAllowance + params.performanceAllowance + other;

        const effectivePfCeiling = matchedBracket?.overrides?.pf_enforce_ceiling ?? params.pfCeiling;
        const pfBase = params.pfApplicable && effectivePfCeiling ? Math.min(basic, rPfCap) : basic;
        let pfEmployee = 0;
        let pfEmployer = 0;
        if (params.pfApplicable) {
            const pEmpRate = parseFloat(params.pfEmployeeRate) || Number(activeRuleConfig?.pf_employee_rate ?? 0.12);
            const pEmprRate = parseFloat(params.pfEmployerRate) || Number(activeRuleConfig?.pf_employer_rate ?? 0.13);
            if (params.pfContributionMode === "shared") {
                pfEmployee = Math.round(pfBase * pEmpRate);
                pfEmployer = Math.round(pfBase * pEmprRate);
            } else if (params.pfContributionMode === "employee_only") {
                pfEmployee = Math.round(pfBase * pEmpRate);
            } else if (params.pfContributionMode === "employer_only") {
                pfEmployer = Math.round(pfBase * pEmprRate);
            }
        }

        const esicBaseAmount = rEsicCalcBase === "Basic" ? basic : params.fixedGross;
        let esiEmployee = 0;
        let esiEmployer = 0;
        if (params.esicApplicable) {
            const eEmpRate = parseFloat(params.esicEmployeeRate) || Number(activeRuleConfig?.esic_employee_rate ?? 0.0075);
            const eEmprRate = parseFloat(params.esicEmployerRate) || Number(activeRuleConfig?.esic_employer_rate ?? 0.0325);
            if (params.esicContributionMode === "shared") {
                esiEmployee = Math.ceil(esicBaseAmount * eEmpRate);
                esiEmployer = Math.ceil(esicBaseAmount * eEmprRate);
            } else if (params.esicContributionMode === "employee_only") {
                esiEmployee = Math.ceil(esicBaseAmount * eEmpRate);
            } else if (params.esicContributionMode === "employer_only") {
                esiEmployer = Math.ceil(esicBaseAmount * eEmprRate);
            }
        }

        return { basic, hra, other, grossSalary, pfEmployee, pfEmployer, esiEmployee, esiEmployer };
    };

    const renderApprovalSalaryPreview = () => {
        const fixedGross = Number(approvalOverrides.fixed_gross) || 0;
        if (fixedGross <= 0) return null;

        const hraApplicable = approvalOverrides.hra_applicable !== "No";
        const isMetro = approvalOverrides.is_metro === "Yes";
        const conveyance = Number(approvalOverrides.conveyance) || 0;
        const medicalAllowance = Number(approvalOverrides.medical_allowance) || 0;
        const specialAllowance = Number(approvalOverrides.special_allowance) || 0;
        const performanceAllowance = Number(approvalOverrides.performance_allowance) || 0;

        const {
            basic, hra, other, grossSalary,
            pfEmployee, pfEmployer, esiEmployee, esiEmployer,
        } = computeOnboardingSalaryPreview({
            fixedGross,
            hraApplicable,
            isMetro,
            pfApplicable: approvalOverrides.pf_applicable === "Yes",
            pfCeiling: approvalOverrides.pf_ceiling === "Yes",
            pfContributionMode: approvalOverrides.pf_contribution_mode,
            pfEmployeeRate: approvalOverrides.pf_employee_rate,
            pfEmployerRate: approvalOverrides.pf_employer_rate,
            esicApplicable: approvalOverrides.esic_applicable === "Yes",
            esicContributionMode: approvalOverrides.esic_contribution_mode,
            esicEmployeeRate: approvalOverrides.esic_employee_rate,
            esicEmployerRate: approvalOverrides.esic_employer_rate,
            conveyance,
            medicalAllowance,
            specialAllowance,
            performanceAllowance,
        });

        const selectedOfficeObj = offices.find((o) => String(o.id) === String(approvalOverrides.office_id));
        const officeState = selectedOfficeObj?.state || selectedOfficeObj?.city || selectedOfficeObj?.name || "MP";
        let professionalTax = 0;
        if (approvalOverrides.pt_applicable === "Yes") {
            professionalTax = calculateProfessionalTax(fixedGross, officeState, "Male");
        }

        const totalDeductions = pfEmployee + esiEmployee + professionalTax;
        const netSalary = grossSalary - totalDeductions;
        const monthlyCTC = grossSalary + pfEmployer + esiEmployer;
        const annualCTC = monthlyCTC * 12;

        return (
            <div className="p-5 bg-slate-900 rounded-2xl text-white shadow-xl space-y-5">
                <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                    <div className="flex items-center gap-2">
                        <Calculator className="h-4 w-4 text-[#D9F99D]" />
                        <h4 className="text-xs font-black italic uppercase tracking-widest text-[#D9F99D]">
                            Salary Preview & Structure Summary (Req 2.4)
                        </h4>
                    </div>
                    <Badge className="bg-slate-800 text-slate-300 text-[9px] font-bold">
                        Basic @ 50% of CTC
                    </Badge>
                </div>

                {/* ── Summary Metrics Grid (Req 2.4 Mandatory 6) ── */}
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
                    <div className="bg-slate-800/80 p-3 rounded-xl border border-slate-700/60">
                        <p className="text-[8px] font-black text-amber-400 uppercase tracking-widest mb-0.5">Monthly CTC</p>
                        <p className="text-sm font-black text-white">₹{monthlyCTC.toLocaleString('en-IN')}</p>
                    </div>
                    <div className="bg-slate-800/80 p-3 rounded-xl border border-slate-700/60">
                        <p className="text-[8px] font-black text-amber-400 uppercase tracking-widest mb-0.5">Annual CTC</p>
                        <p className="text-sm font-black text-white">₹{annualCTC.toLocaleString('en-IN')}</p>
                    </div>
                    <div className="bg-slate-800/80 p-3 rounded-xl border border-slate-700/60">
                        <p className="text-[8px] font-black text-slate-400 uppercase tracking-widest mb-0.5">Basic (50%)</p>
                        <p className="text-sm font-black text-white">₹{basic.toLocaleString('en-IN')}</p>
                    </div>
                    <div className="bg-slate-800/80 p-3 rounded-xl border border-slate-700/60">
                        <p className="text-[8px] font-black text-slate-400 uppercase tracking-widest mb-0.5">Gross Salary</p>
                        <p className="text-sm font-black text-white">₹{grossSalary.toLocaleString('en-IN')}</p>
                    </div>
                    <div className="bg-slate-800/80 p-3 rounded-xl border border-slate-700/60">
                        <p className="text-[8px] font-black text-rose-400 uppercase tracking-widest mb-0.5">Total Deductions</p>
                        <p className="text-sm font-black text-rose-300">-₹{totalDeductions.toLocaleString('en-IN')}</p>
                    </div>
                    <div className="bg-[#D9F99D]/15 p-3 rounded-xl border border-[#D9F99D]/30">
                        <p className="text-[8px] font-black text-[#D9F99D] uppercase tracking-widest mb-0.5">Net Take Home</p>
                        <p className="text-sm font-black text-[#D9F99D]">₹{netSalary.toLocaleString('en-IN')}</p>
                    </div>
                </div>

                {/* ── Component Breakdown Columns ── */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-3 border-t border-slate-800 text-xs">
                    {/* Left: Earnings Components */}
                    <div className="bg-slate-800/40 p-3.5 rounded-xl border border-slate-700/50 space-y-2">
                        <p className="text-[9px] font-black text-emerald-400 uppercase tracking-widest mb-2 flex items-center justify-between">
                            <span>Earnings Breakdown</span>
                            <span className="text-white/60 font-mono">Gross: ₹{grossSalary.toLocaleString('en-IN')}</span>
                        </p>
                        <div className="space-y-1.5 font-bold text-white/90 text-[11px]">
                            <div className="flex justify-between items-center bg-slate-800/60 px-2.5 py-1.5 rounded-lg">
                                <span className="text-white/70">Basic Salary (50% of CTC)</span>
                                <span className="font-mono text-white">₹{basic.toLocaleString('en-IN')}</span>
                            </div>
                            <div className="flex justify-between items-center bg-slate-800/60 px-2.5 py-1.5 rounded-lg">
                                <span className="text-white/70 flex items-center gap-1.5">
                                    <span>HRA</span>
                                    {!hraApplicable && <span className="text-[8px] text-amber-400 px-1 py-0.2 bg-amber-400/10 rounded">Opted Out</span>}
                                </span>
                                <span className="font-mono text-white">₹{hra.toLocaleString('en-IN')}</span>
                            </div>
                            {conveyance > 0 && (
                                <div className="flex justify-between items-center bg-slate-800/60 px-2.5 py-1.5 rounded-lg">
                                    <span className="text-white/70">Conveyance Allowance</span>
                                    <span className="font-mono text-white">₹{conveyance.toLocaleString('en-IN')}</span>
                                </div>
                            )}
                            {medicalAllowance > 0 && (
                                <div className="flex justify-between items-center bg-slate-800/60 px-2.5 py-1.5 rounded-lg">
                                    <span className="text-white/70">Medical Allowance</span>
                                    <span className="font-mono text-white">₹{medicalAllowance.toLocaleString('en-IN')}</span>
                                </div>
                            )}
                            {specialAllowance > 0 && (
                                <div className="flex justify-between items-center bg-slate-800/60 px-2.5 py-1.5 rounded-lg">
                                    <span className="text-white/70">Special Allowance</span>
                                    <span className="font-mono text-white">₹{specialAllowance.toLocaleString('en-IN')}</span>
                                </div>
                            )}
                            {performanceAllowance > 0 && (
                                <div className="flex justify-between items-center bg-slate-800/60 px-2.5 py-1.5 rounded-lg">
                                    <span className="text-white/70">Performance Allowance</span>
                                    <span className="font-mono text-white">₹{performanceAllowance.toLocaleString('en-IN')}</span>
                                </div>
                            )}
                            <div className="flex justify-between items-center bg-slate-800/60 px-2.5 py-1.5 rounded-lg">
                                <span className="text-white/70">Other Allowance (Balancing)</span>
                                <span className="font-mono text-white">₹{other.toLocaleString('en-IN')}</span>
                            </div>
                        </div>
                    </div>

                    {/* Right: Deductions & Employer Contributions */}
                    <div className="space-y-4">
                        <div className="bg-slate-800/40 p-3.5 rounded-xl border border-slate-700/50 space-y-2">
                            <p className="text-[9px] font-black text-rose-400 uppercase tracking-widest mb-2 flex items-center justify-between">
                                <span>Employee Deductions</span>
                                <span className="text-rose-400 font-mono">Total: -₹{totalDeductions.toLocaleString('en-IN')}</span>
                            </p>
                            <div className="space-y-1.5 font-bold text-[11px]">
                                {pfEmployee > 0 ? (
                                    <div className="flex justify-between items-center bg-slate-800/60 px-2.5 py-1.5 rounded-lg">
                                        <span className="text-white/70">PF Contribution</span>
                                        <span className="text-rose-400 font-mono">-₹{pfEmployee.toLocaleString('en-IN')}</span>
                                    </div>
                                ) : (
                                    <div className="flex justify-between items-center bg-slate-800/30 px-2.5 py-1.5 rounded-lg text-slate-500">
                                        <span>PF Contribution</span>
                                        <span>Exempt / None</span>
                                    </div>
                                )}
                                {esiEmployee > 0 ? (
                                    <div className="flex justify-between items-center bg-slate-800/60 px-2.5 py-1.5 rounded-lg">
                                        <span className="text-white/70">ESIC Contribution</span>
                                        <span className="text-rose-400 font-mono">-₹{esiEmployee.toLocaleString('en-IN')}</span>
                                    </div>
                                ) : (
                                    <div className="flex justify-between items-center bg-slate-800/30 px-2.5 py-1.5 rounded-lg text-slate-500">
                                        <span>ESIC Contribution</span>
                                        <span>Exempt / None</span>
                                    </div>
                                )}
                                {professionalTax > 0 && (
                                    <div className="flex justify-between items-center bg-slate-800/60 px-2.5 py-1.5 rounded-lg">
                                        <span className="text-white/70">Professional Tax (PT)</span>
                                        <span className="text-rose-400 font-mono">-₹{professionalTax.toLocaleString('en-IN')}</span>
                                    </div>
                                )}
                            </div>
                        </div>

                        <div className="bg-slate-800/40 p-3.5 rounded-xl border border-slate-700/50 space-y-2">
                            <p className="text-[9px] font-black text-amber-400 uppercase tracking-widest mb-2">
                                Employer Contributions (CTC Cost)
                            </p>
                            <div className="space-y-1.5 font-bold text-[11px]">
                                {pfEmployer > 0 && (
                                    <div className="flex justify-between items-center bg-slate-800/60 px-2.5 py-1.5 rounded-lg">
                                        <span className="text-white/70">Employer PF Contribution</span>
                                        <span className="text-emerald-400 font-mono">+₹{pfEmployer.toLocaleString('en-IN')}</span>
                                    </div>
                                )}
                                {esiEmployer > 0 && (
                                    <div className="flex justify-between items-center bg-slate-800/60 px-2.5 py-1.5 rounded-lg">
                                        <span className="text-white/70">Employer ESIC Contribution</span>
                                        <span className="text-emerald-400 font-mono">+₹{esiEmployer.toLocaleString('en-IN')}</span>
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        );
    };

    const renderSalaryPreview = () => {
        const fixedGross = Number(formData.fixedGross) || 0;
        if (fixedGross <= 0) return null;

        const hraApplicable = formData.hraApplicable !== "No";
        const isMetro = (formData as Record<string, string>).isMetro === "Yes";
        const conveyance = Number(formData.conveyance) || 0;
        const medicalAllowance = Number(formData.medicalAllowance) || 0;
        const specialAllowance = Number(formData.specialAllowance) || 0;
        const performanceAllowance = Number(formData.performanceAllowance) || 0;

        const {
            basic, hra, other, grossSalary,
            pfEmployee, pfEmployer, esiEmployee, esiEmployer,
        } = computeOnboardingSalaryPreview({
            fixedGross,
            hraApplicable,
            isMetro,
            pfApplicable: formData.pfApplicable === "Yes",
            pfCeiling: formData.pfCeiling === "Yes",
            pfContributionMode: formData.pfContributionMode,
            pfEmployeeRate: formData.pfEmployeeRate,
            pfEmployerRate: formData.pfEmployerRate,
            esicApplicable: formData.esicApplicable === "Yes",
            esicContributionMode: formData.esicContributionMode,
            esicEmployeeRate: formData.esicEmployeeRate,
            esicEmployerRate: formData.esicEmployerRate,
            conveyance,
            medicalAllowance,
            specialAllowance,
            performanceAllowance,
        });

        const selectedOfficeObj = offices.find((o) => String(o.id) === String(formData.location));
        const officeState = selectedOfficeObj?.state || selectedOfficeObj?.city || selectedOfficeObj?.name || "MP";
        let professionalTax = 0;
        if (formData.ptApplicable === "Yes") {
            professionalTax = calculateProfessionalTax(fixedGross, officeState, formData.gender || "Male");
        }

        const totalDeductions = pfEmployee + esiEmployee + professionalTax;
        const netSalary = grossSalary - totalDeductions;
        const monthlyCTC = grossSalary + pfEmployer + esiEmployer;
        const annualCTC = monthlyCTC * 12;

        return (
            <div className="mt-8 p-6 bg-slate-900 rounded-[2rem] text-white shadow-xl animate-in slide-in-from-bottom-4 space-y-6">
                <div className="flex items-center justify-between border-b border-slate-800 pb-4">
                    <div className="flex items-center gap-2">
                        <Calculator className="h-5 w-5 text-[#D9F99D]" />
                        <h3 className="text-sm font-black italic uppercase tracking-widest text-[#D9F99D]">
                            Live Salary Preview & Structure Summary (Req 2.4)
                        </h3>
                    </div>
                    <Badge className="bg-slate-800 text-slate-300 text-[10px] font-bold">
                        Basic @ 50% of CTC
                    </Badge>
                </div>

                {/* ── Summary Metrics Grid (Req 2.4 Mandatory 6) ── */}
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
                    <div className="bg-slate-800/80 p-4 rounded-2xl border border-slate-700/60">
                        <p className="text-[9px] font-black text-amber-400 uppercase tracking-widest mb-1">Monthly CTC</p>
                        <p className="text-base font-black text-white">₹{monthlyCTC.toLocaleString('en-IN')}</p>
                    </div>
                    <div className="bg-slate-800/80 p-4 rounded-2xl border border-slate-700/60">
                        <p className="text-[9px] font-black text-amber-400 uppercase tracking-widest mb-1">Annual CTC</p>
                        <p className="text-base font-black text-white">₹{annualCTC.toLocaleString('en-IN')}</p>
                    </div>
                    <div className="bg-slate-800/80 p-4 rounded-2xl border border-slate-700/60">
                        <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1">Basic (50%)</p>
                        <p className="text-base font-black text-white">₹{basic.toLocaleString('en-IN')}</p>
                    </div>
                    <div className="bg-slate-800/80 p-4 rounded-2xl border border-slate-700/60">
                        <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1">Gross Salary</p>
                        <p className="text-base font-black text-white">₹{grossSalary.toLocaleString('en-IN')}</p>
                    </div>
                    <div className="bg-slate-800/80 p-4 rounded-2xl border border-slate-700/60">
                        <p className="text-[9px] font-black text-rose-400 uppercase tracking-widest mb-1">Total Deductions</p>
                        <p className="text-base font-black text-rose-300">-₹{totalDeductions.toLocaleString('en-IN')}</p>
                    </div>
                    <div className="bg-[#D9F99D]/15 p-4 rounded-2xl border border-[#D9F99D]/30">
                        <p className="text-[9px] font-black text-[#D9F99D] uppercase tracking-widest mb-1">Net Take Home</p>
                        <p className="text-base font-black text-[#D9F99D]">₹{netSalary.toLocaleString('en-IN')}</p>
                    </div>
                </div>

                {/* ── Component Breakdown Columns ── */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-4 border-t border-slate-800">
                    {/* Left: Earnings Components */}
                    <div className="bg-slate-800/40 p-4 rounded-2xl border border-slate-700/50 space-y-3">
                        <p className="text-[10px] font-black text-emerald-400 uppercase tracking-widest mb-2 flex items-center justify-between">
                            <span>Earnings Breakdown</span>
                            <span className="text-white/60 font-mono text-xs">Gross: ₹{grossSalary.toLocaleString('en-IN')}</span>
                        </p>
                        <div className="space-y-2 font-bold text-white/90 text-xs">
                            <div className="flex justify-between items-center bg-slate-800/60 p-2.5 rounded-xl">
                                <span className="text-white/80">Basic Salary (50% of CTC)</span>
                                <span className="font-mono text-white">₹{basic.toLocaleString('en-IN')}</span>
                            </div>
                            <div className="flex justify-between items-center bg-slate-800/60 p-2.5 rounded-xl">
                                <span className="text-white/80 flex items-center gap-2">
                                    <span>House Rent Allowance (HRA)</span>
                                    {!hraApplicable && <span className="text-[9px] text-amber-400 px-1.5 py-0.5 bg-amber-400/10 rounded">Disabled</span>}
                                </span>
                                <span className="font-mono text-white">₹{hra.toLocaleString('en-IN')}</span>
                            </div>
                            {conveyance > 0 && (
                                <div className="flex justify-between items-center bg-slate-800/60 p-2.5 rounded-xl">
                                    <span className="text-white/80">Conveyance Allowance</span>
                                    <span className="font-mono text-white">₹{conveyance.toLocaleString('en-IN')}</span>
                                </div>
                            )}
                            {medicalAllowance > 0 && (
                                <div className="flex justify-between items-center bg-slate-800/60 p-2.5 rounded-xl">
                                    <span className="text-white/80">Medical Allowance</span>
                                    <span className="font-mono text-white">₹{medicalAllowance.toLocaleString('en-IN')}</span>
                                </div>
                            )}
                            {specialAllowance > 0 && (
                                <div className="flex justify-between items-center bg-slate-800/60 p-2.5 rounded-xl">
                                    <span className="text-white/80">Special Allowance</span>
                                    <span className="font-mono text-white">₹{specialAllowance.toLocaleString('en-IN')}</span>
                                </div>
                            )}
                            {performanceAllowance > 0 && (
                                <div className="flex justify-between items-center bg-slate-800/60 p-2.5 rounded-xl">
                                    <span className="text-white/80">Performance Allowance</span>
                                    <span className="font-mono text-white">₹{performanceAllowance.toLocaleString('en-IN')}</span>
                                </div>
                            )}
                            <div className="flex justify-between items-center bg-slate-800/60 p-2.5 rounded-xl">
                                <span className="text-white/80">Other Allowance (Balancing)</span>
                                <span className="font-mono text-white">₹{other.toLocaleString('en-IN')}</span>
                            </div>
                        </div>
                    </div>

                    {/* Right: Deductions & Employer Contributions */}
                    <div className="space-y-4">
                        <div className="bg-slate-800/40 p-4 rounded-2xl border border-slate-700/50 space-y-3">
                            <p className="text-[10px] font-black text-rose-400 uppercase tracking-widest mb-2 flex items-center justify-between">
                                <span>Employee Deductions</span>
                                <span className="text-rose-400 font-mono text-xs">Total: -₹{totalDeductions.toLocaleString('en-IN')}</span>
                            </p>
                            <div className="space-y-2 font-bold text-xs">
                                {pfEmployee > 0 ? (
                                    <div className="flex justify-between items-center bg-slate-800/60 p-2.5 rounded-xl">
                                        <span className="text-white/80">PF Contribution</span>
                                        <span className="text-rose-400 font-mono">-₹{pfEmployee.toLocaleString('en-IN')}</span>
                                    </div>
                                ) : (
                                    <div className="flex justify-between items-center bg-slate-800/30 p-2.5 rounded-xl text-slate-500">
                                        <span>PF Contribution</span>
                                        <span>Exempt / None</span>
                                    </div>
                                )}
                                {esiEmployee > 0 ? (
                                    <div className="flex justify-between items-center bg-slate-800/60 p-2.5 rounded-xl">
                                        <span className="text-white/80">ESIC Contribution</span>
                                        <span className="text-rose-400 font-mono">-₹{esiEmployee.toLocaleString('en-IN')}</span>
                                    </div>
                                ) : (
                                    <div className="flex justify-between items-center bg-slate-800/30 p-2.5 rounded-xl text-slate-500">
                                        <span>ESIC Contribution</span>
                                        <span>Exempt / None</span>
                                    </div>
                                )}
                                {professionalTax > 0 && (
                                    <div className="flex justify-between items-center bg-slate-800/60 p-2.5 rounded-xl">
                                        <span className="text-white/80">Professional Tax (PT)</span>
                                        <span className="text-rose-400 font-mono">-₹{professionalTax.toLocaleString('en-IN')}</span>
                                    </div>
                                )}
                            </div>
                        </div>

                        <div className="bg-slate-800/40 p-4 rounded-2xl border border-slate-700/50 space-y-3">
                            <p className="text-[10px] font-black text-amber-400 uppercase tracking-widest mb-2">
                                Employer Contributions (CTC Cost)
                            </p>
                            <div className="space-y-2 font-bold text-xs">
                                {pfEmployer > 0 && (
                                    <div className="flex justify-between items-center bg-slate-800/60 p-2.5 rounded-xl">
                                        <span className="text-white/80">Employer PF Contribution</span>
                                        <span className="text-emerald-400 font-mono">+₹{pfEmployer.toLocaleString('en-IN')}</span>
                                    </div>
                                )}
                                {esiEmployer > 0 && (
                                    <div className="flex justify-between items-center bg-slate-800/60 p-2.5 rounded-xl">
                                        <span className="text-white/80">Employer ESIC Contribution</span>
                                        <span className="text-emerald-400 font-mono">+₹{esiEmployer.toLocaleString('en-IN')}</span>
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        );
    };

    return (
        <ProtectedRoute module="EMPLOYEES" action="CREATE">
            <div className="max-w-4xl mx-auto space-y-12 pb-20 px-4 md:px-0">
                {createdEmployee ? (
                    /* ── SUCCESS SCREEN ── */
                    <div className="flex flex-col items-center justify-center space-y-10 pt-10 animate-in fade-in zoom-in-95">
                        <div className="h-20 w-20 bg-emerald-100 rounded-[2rem] flex items-center justify-center shadow-xl shadow-emerald-100/30">
                            <CheckCircle className="h-10 w-10 text-emerald-600" />
                        </div>
                        <div className="text-center space-y-2">
                            <h3 className="text-3xl font-black text-slate-900 italic uppercase tracking-tighter">
                                Employee Added!
                            </h3>
                            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
                                {createdEmployee.name} ({createdEmployee.emp_code}) has been created successfully.
                            </p>
                        </div>

                        {/* Offer Letter Actions Card */}
                        <Card className="w-full max-w-lg border-none shadow-sm rounded-[2.5rem] bg-white p-8">
                            <CardHeader className="px-0 pt-0 pb-6 border-b border-slate-50">
                                <CardTitle className="text-lg font-black text-slate-900 italic tracking-tighter uppercase flex items-center gap-2">
                                    <FileText className="h-5 w-5 text-amber-500" />
                                    Generate Offer Letter
                                </CardTitle>
                                <CardDescription className="text-[9px] font-black text-slate-400 uppercase tracking-widest">
                                    Head over to the Letters module to generate and send a perfectly formatted Offer Letter for {createdEmployee.email}.
                                </CardDescription>
                            </CardHeader>
                            <CardContent className="px-0 py-6 space-y-4">
                                <div className="grid grid-cols-1 gap-3">
                                    <Button
                                        onClick={() => router.push(`/letters?employeeId=${createdEmployee.id}&templateType=offer_letter`)}
                                        className="h-12 rounded-xl bg-amber-50 text-amber-700 hover:bg-amber-100 hover:text-amber-800 font-black text-[10px] uppercase tracking-widest border border-amber-200 transition-all flex items-center justify-center gap-2"
                                    >
                                        <Eye className="h-4 w-4" /> Go to Letters Module
                                    </Button>
                                    <Button
                                        onClick={() => router.push('/employees')}
                                        className="h-12 rounded-xl bg-slate-900 text-white hover:bg-black font-black text-[10px] uppercase tracking-[0.3em] shadow-2xl shadow-slate-200 transition-all flex items-center justify-center gap-2"
                                    >
                                        Go to Employees List
                                    </Button>
                                </div>
                            </CardContent>
                        </Card>
                    </div>
                ) : (
                    <>
                        {/* Header section with Tabs & Actions */}
                        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 pt-6">
                            <div>
                                <h1 className="text-2xl font-black text-slate-900 italic uppercase tracking-tighter underline underline-offset-8 decoration-[#D9F99D] decoration-2">
                                    {isEditing ? "Edit Employee Profile" : "Employee Onboarding"}
                                </h1>
                                <p className="text-[9px] font-black text-slate-400 mt-4 uppercase tracking-[0.3em]">
                                    {isEditing
                                        ? `Updating existing record${customEmpCode ? ` • ${customEmpCode}` : ""}`
                                        : "Direct internal entry & candidate self-onboarding review"}
                                </p>
                            </div>

                            <div className="flex items-center gap-2">
                                <div className="flex p-1 bg-slate-100 rounded-2xl border border-slate-200">
                                    <button
                                        type="button"
                                        onClick={() => setActiveTab("direct")}
                                        className={cn(
                                            "px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all",
                                            activeTab === "direct"
                                                ? "bg-white text-slate-900 shadow-sm"
                                                : "text-slate-500 hover:text-slate-900"
                                        )}
                                    >
                                        Direct HR Form
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setActiveTab("submissions")}
                                        className={cn(
                                            "px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all flex items-center gap-1.5",
                                            activeTab === "submissions"
                                                ? "bg-white text-slate-900 shadow-sm"
                                                : "text-slate-500 hover:text-slate-900"
                                        )}
                                    >
                                        Candidate Submissions
                                        {safeInvitations.filter((i) => i.status === "submitted").length > 0 && (
                                            <span className="h-4 px-1.5 rounded-full bg-emerald-500 text-white font-mono text-[9px] font-bold flex items-center justify-center">
                                                {safeInvitations.filter((i) => i.status === "submitted").length}
                                            </span>
                                        )}
                                    </button>
                                </div>

                                <Button
                                    type="button"
                                    onClick={() => {
                                        setInviteSuccessLink(null);
                                        setInviteError(null);
                                        setInviteDialogOpen(true);
                                    }}
                                    className="bg-indigo-600 text-white hover:bg-indigo-700 font-black uppercase text-[10px] tracking-widest px-4 h-11 rounded-xl shadow-lg transition-all flex items-center gap-2"
                                >
                                    <Send className="h-3.5 w-3.5" /> Send Invite Link
                                </Button>
                            </div>
                        </div>

                        {/* Req 23: Resigned Conflict Alert Banner */}
                        {isResignedError && (
                            <div className="p-4 rounded-2xl bg-amber-50 border-2 border-amber-300 text-amber-900 text-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-md animate-in fade-in">
                                <div className="flex items-center gap-3">
                                    <AlertCircle className="h-6 w-6 text-amber-600 shrink-0" />
                                    <div>
                                        <p className="font-black text-amber-950 uppercase tracking-wider text-[11px]">
                                            Resigned Employee Detected (Req 23)
                                        </p>
                                        <p className="text-xs text-amber-800 mt-0.5">
                                            This person is an existing employee marked as <strong>Resigned</strong>. Creating a new profile is blocked to prevent accidental duplicate records. Please use the Re-Hiring workflow instead.
                                        </p>
                                    </div>
                                </div>
                                <Button
                                    type="button"
                                    onClick={() => router.push("/employees")}
                                    className="bg-amber-600 text-white hover:bg-amber-700 font-black uppercase text-[10px] tracking-wider px-5 h-10 rounded-xl shrink-0"
                                >
                                    Go to Re-Hire
                                </Button>
                            </div>
                        )}

                        {activeTab === "submissions" ? (
                            <div className="space-y-6 pt-4">
                                <div className="flex items-center justify-between px-2">
                                    <div>
                                        <h3 className="text-lg font-black uppercase tracking-tight text-slate-900">
                                            Candidate Applications ({safeInvitations.length})
                                        </h3>
                                        <p className="text-xs text-slate-500">
                                            Review details submitted by candidates and approve with 1 click to create active employees.
                                        </p>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <Button
                                            variant="outline"
                                            size="sm"
                                            onClick={handleExportOnboardingExcel}
                                            disabled={isExportingOnboarding}
                                            className="h-9 text-xs font-bold rounded-xl border-emerald-200 text-emerald-800 bg-emerald-50 hover:bg-emerald-100 cursor-pointer shadow-xs"
                                        >
                                            {isExportingOnboarding ? (
                                                <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin text-emerald-600" />
                                            ) : (
                                                <Download className="h-3.5 w-3.5 mr-1.5 text-emerald-600" />
                                            )}
                                            Export Onboarding Master
                                        </Button>
                                        <Button
                                            variant="outline"
                                            size="sm"
                                            onClick={fetchInvitations}
                                            className="h-9 text-xs font-bold rounded-xl cursor-pointer"
                                        >
                                            <RefreshCw className="h-3.5 w-3.5 mr-1.5" /> Refresh
                                        </Button>
                                    </div>
                                </div>

                                {invitationsLoading ? (
                                    <div className="flex justify-center p-12">
                                        <Loader2 className="h-8 w-8 animate-spin text-slate-400" />
                                    </div>
                                ) : safeInvitations.length === 0 ? (
                                    <Card className="p-12 text-center rounded-3xl border-dashed border-2 border-slate-200 bg-white">
                                        <UserCheck className="h-12 w-12 text-slate-300 mx-auto mb-3" />
                                        <h4 className="font-bold text-slate-700 text-sm">No Candidate Invites Yet</h4>
                                        <p className="text-xs text-slate-400 mt-1 max-w-sm mx-auto">
                                            Click &quot;Send Invite Link&quot; above to email a secure self-onboarding link to prospective candidates.
                                        </p>
                                    </Card>
                                ) : (
                                    <div className="grid grid-cols-1 gap-3">
                                        {safeInvitations.map((inv) => {
                                            const isSubmitted = inv.status === "submitted";
                                            const isApproved = inv.status === "approved";
                                            const isPending = inv.status === "pending" || inv.status === "invited";
                                            const hasDraft = isPending && Boolean(inv.submitted_data?.is_draft || inv.submitted_data?.draft_saved_at);
                                            const draftDocsCount = Array.isArray(inv.submitted_data?.uploaded_docs) ? inv.submitted_data.uploaded_docs.length : 0;
                                            return (
                                                <div
                                                    key={inv.id}
                                                    className="p-5 bg-white rounded-2xl border border-slate-200 flex flex-col md:flex-row md:items-center md:justify-between gap-4 shadow-sm hover:shadow transition-shadow"
                                                >
                                                    <div className="flex items-center gap-3">
                                                        <div className="h-11 w-11 rounded-2xl bg-slate-900 text-[#D9F99D] flex items-center justify-center font-black text-sm shadow">
                                                            {inv.candidate_name?.slice(0, 2).toUpperCase() || inv.email?.slice(0, 2).toUpperCase()}
                                                        </div>
                                                        <div>
                                                            <div className="flex items-center flex-wrap gap-2">
                                                                <h4 className="font-black text-sm text-slate-900">{inv.candidate_name || inv.submitted_data?.name || inv.email}</h4>
                                                                <Badge
                                                                    className={cn(
                                                                        "text-[9px] font-bold uppercase",
                                                                        isSubmitted && "bg-emerald-100 text-emerald-800",
                                                                        isApproved && "bg-slate-100 text-slate-700",
                                                                        isPending && "bg-amber-100 text-amber-800",
                                                                        inv.status === "expired" && "bg-red-100 text-red-800",
                                                                        inv.status === "rejected" && "bg-rose-100 text-rose-800"
                                                                    )}
                                                                >
                                                                    {inv.status}
                                                                </Badge>
                                                                {hasDraft && (
                                                                    <Badge className="bg-indigo-50 text-indigo-700 border border-indigo-200 text-[9px] font-bold uppercase">
                                                                        Draft Saved{draftDocsCount > 0 ? ` • ${draftDocsCount} Docs` : ""}
                                                                    </Badge>
                                                                )}
                                                            </div>
                                                            <p className="text-xs text-slate-500 font-medium mt-0.5">{inv.email} {(inv.phone || inv.submitted_data?.phone) && `• ${inv.phone || inv.submitted_data?.phone}`} {inv.department && `• Dept: ${inv.department}`}</p>
                                                            <p className="text-[10px] text-slate-400 mt-0.5">
                                                                Expires: {new Date(inv.expires_at).toLocaleDateString()}
                                                                {hasDraft && inv.submitted_data?.draft_saved_at && (
                                                                    <span className="ml-2 text-indigo-600 font-semibold">
                                                                        • Last Draft: {new Date(inv.submitted_data.draft_saved_at).toLocaleString("en-IN")}
                                                                    </span>
                                                                )}
                                                            </p>
                                                        </div>
                                                    </div>

                                                    <div className="flex items-center gap-2">
                                                        {isSubmitted && (
                                                            <Button
                                                                onClick={() => {
                                                                    setReviewCandidate(inv);
                                                                    const sub = inv.submitted_data || {};
                                                                    const gross = Number(inv.fixed_gross) > 0 
                                                                        ? inv.fixed_gross 
                                                                        : (Number(sub.fixed_gross) > 0 ? sub.fixed_gross : "45000");

                                                                    setApprovalOverrides({
                                                                        name: sub.name || inv.candidate_name || "",
                                                                        email: inv.email || "",
                                                                        phone: sub.phone || inv.phone || "",
                                                                        dob: sub.date_of_birth || "",
                                                                        gender: sub.gender || "male",
                                                                        marital_status: sub.marital_status || "unmarried",
                                                                        father_or_husband_name: sub.father_or_husband_name || sub.father_husband_name || "",
                                                                        address: sub.address || "",
                                                                        pan: sub.pan_number || sub.pan || "",
                                                                        aadhaar: sub.aadhaar_number || sub.aadhaar || "",
                                                                        bankName: sub.bank_name || "",
                                                                        accountNo: sub.bank_account_number || "",
                                                                        ifsc: sub.ifsc_code || "",
                                                                        paymentMode: sub.payment_mode || "Bank Transfer",
                                                                        emergencyName: sub.emergency_contact_name || "",
                                                                        emergencyRelation: sub.emergency_contact_relation || "",
                                                                        emergencyPhone: sub.emergency_contact_phone || sub.emergency_phone || "",

                                                                        working_location: sub.working_location || inv.office?.name || "",
                                                                        designation: sub.designation || inv.designation || "Executive",
                                                                        department: sub.department || inv.department || "Operations",
                                                                        hr_manager: sub.hr_manager || "",
                                                                        role: "EMPLOYEE",
                                                                        company_id: (inv.company_id || sub.company_id || (companies[0]?.id?.toString()) || "").toString(),
                                                                        office_id: (inv.office_id || sub.office_id || (offices[0]?.id?.toString()) || "").toString(),
                                                                        date_of_joining: sub.date_of_joining || new Date().toISOString().split("T")[0],

                                                                        fixed_gross: gross.toString(),
                                                                        hra_applicable: sub.hra_applicable !== false ? "Yes" : "No",
                                                                        is_metro: sub.is_metro ? "Yes" : "No",
                                                                        wages_category: sub.wages_category || "Skilled",
                                                                        conveyance: sub.conveyance?.toString() || "0",
                                                                        medical_allowance: sub.medical_allowance?.toString() || "0",
                                                                        special_allowance: sub.special_allowance?.toString() || "0",
                                                                        performance_allowance: sub.performance_allowance?.toString() || "0",
                                                                        effective_work_days: sub.effective_work_days?.toString() || "26",

                                                                        pf_applicable: sub.pf_applicable !== false ? "Yes" : "No",
                                                                        pf_ceiling: sub.pf_ceiling !== undefined ? (sub.pf_ceiling ? "Yes" : "No") : (activeRuleConfig?.pf_enforce_ceiling_default !== false ? "Yes" : "No"),
                                                                        pf_employment_date: sub.pf_employment_date || "",
                                                                        pf_contribution_mode: "shared",
                                                                        pf_employee_rate: String(activeRuleConfig?.pf_employee_rate ?? "0.12"),
                                                                        pf_employer_rate: String(activeRuleConfig?.pf_employer_rate ?? "0.13"),
                                                                        esic_applicable: sub.esic_applicable ? "Yes" : "No",
                                                                        esic_contribution_mode: "shared",
                                                                        esic_employee_rate: String(activeRuleConfig?.esic_employee_rate ?? "0.0075"),
                                                                        esic_employer_rate: String(activeRuleConfig?.esic_employer_rate ?? "0.0325"),
                                                                        pt_applicable: activeRuleConfig?.pt_enabled_default !== false ? "Yes" : "No",
                                                                        pf_number: sub.pf_number || "",
                                                                        uan: sub.uan || "",
                                                                        esic_number: sub.esic_number || "",
                                                                        lic_details: "",

                                                                        shift_start_time: sub.shift_start_time || "09:30",
                                                                        shift_end_time: sub.shift_end_time || "18:30",
                                                                        is_rotational_shift: Boolean(sub.is_rotational_shift),
                                                                        half_day_late_minutes: "60",
                                                                    });
                                                                }}
                                                                className="bg-emerald-600 text-white hover:bg-emerald-700 font-black uppercase text-[10px] tracking-wider h-10 px-5 rounded-xl shadow"
                                                            >
                                                                <FileCheck className="h-4 w-4 mr-1.5" /> Review & Approve
                                                            </Button>
                                                        )}
                                                        {isPending && (
                                                            <div className="flex items-center gap-2 flex-wrap">
                                                                <Button
                                                                    variant="outline"
                                                                    size="sm"
                                                                    onClick={() => {
                                                                        window.open(`${window.location.origin}/self-onboarding?token=${inv.token}&preview=1`, "_blank");
                                                                    }}
                                                                    className="text-xs h-9 font-bold rounded-xl border-indigo-200 bg-indigo-50/70 text-indigo-700 hover:bg-indigo-100"
                                                                    title="Open candidate onboarding form to inspect, fill missing details, or save draft"
                                                                >
                                                                    <Eye className="h-3.5 w-3.5 mr-1.5" />
                                                                    {hasDraft ? "View / Edit Draft" : "Open / Fill Form"}
                                                                </Button>
                                                                <Button
                                                                    variant="outline"
                                                                    size="sm"
                                                                    onClick={() => {
                                                                        const url = `${window.location.origin}/self-onboarding?token=${inv.token}`;
                                                                        navigator.clipboard.writeText(url);
                                                                        alert("Invitation link copied to clipboard!");
                                                                    }}
                                                                    className="text-xs h-9 font-bold rounded-xl"
                                                                >
                                                                    <Copy className="h-3 w-3 mr-1" /> Copy Link
                                                                </Button>
                                                            </div>
                                                        )}
                                                        {isApproved && (() => {
                                                            const sub = inv.submitted_data || {};
                                                            const apptStatus = sub.appointment_status;
                                                            const apptToken = sub.appointment_token;
                                                            const apptLetterId = sub.appointment_letter_id;
                                                            const apiBase = process.env.NEXT_PUBLIC_API_URL || "https://hrmsbackend-z7do.onrender.com/api/v1";

                                                            if (apptStatus === "accepted") {
                                                                return (
                                                                    <div className="flex items-center gap-2">
                                                                        <Badge className="bg-emerald-50 text-emerald-800 border border-emerald-300 text-[10px] font-bold uppercase tracking-wider flex items-center gap-1.5 py-1 px-3 rounded-xl">
                                                                            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                                                                            Appointment Signed &amp; Verified
                                                                        </Badge>
                                                                        {apptLetterId && (
                                                                            <Button
                                                                                variant="outline"
                                                                                size="sm"
                                                                                onClick={() => window.open(`${apiBase}/letters/${apptLetterId}/pdf`, "_blank")}
                                                                                className="text-xs h-9 font-bold rounded-xl border-slate-200 hover:bg-slate-50 text-slate-800 shadow-2xs"
                                                                                title="Download digitally signed appointment letter PDF"
                                                                            >
                                                                                <Download className="h-3.5 w-3.5 mr-1 text-[#124479]" /> Download Signed PDF
                                                                            </Button>
                                                                        )}
                                                                    </div>
                                                                );
                                                            }

                                                            if (apptStatus === "sent") {
                                                                return (
                                                                    <div className="flex items-center gap-2">
                                                                        <Badge className="bg-amber-50 text-amber-900 border border-amber-300 text-[10px] font-bold uppercase tracking-wider flex items-center gap-1.5 py-1 px-3 rounded-xl">
                                                                            <Clock className="h-3.5 w-3.5 text-amber-600 animate-pulse" />
                                                                            Appointment Sent (Pending Sign)
                                                                        </Badge>
                                                                        {apptToken && (
                                                                            <Button
                                                                                variant="outline"
                                                                                size="sm"
                                                                                onClick={() => {
                                                                                    const url = `${window.location.origin}/appointment-acceptance?token=${apptToken}`;
                                                                                    navigator.clipboard.writeText(url);
                                                                                    alert("Appointment letter digital signing link copied to clipboard!");
                                                                                }}
                                                                                className="text-xs h-9 font-bold rounded-xl border-slate-200 hover:bg-slate-50 text-slate-800 shadow-2xs"
                                                                                title="Copy employee digital signing link"
                                                                            >
                                                                                <Copy className="h-3.5 w-3.5 mr-1" /> Copy Signing Link
                                                                            </Button>
                                                                        )}
                                                                        <Button
                                                                            variant="ghost"
                                                                            size="sm"
                                                                            onClick={() => handleSendAppointmentLetter(inv)}
                                                                            disabled={sendingAppointmentId === inv.id}
                                                                            className="text-xs h-9 px-2.5 font-bold rounded-xl text-slate-600 hover:text-slate-900 hover:bg-slate-100"
                                                                            title="Re-send appointment letter email"
                                                                        >
                                                                            {sendingAppointmentId === inv.id ? (
                                                                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                                                            ) : (
                                                                                <RefreshCw className="h-3.5 w-3.5" />
                                                                            )}
                                                                        </Button>
                                                                    </div>
                                                                );
                                                            }

                                                            if (apptStatus === "rejected") {
                                                                return (
                                                                    <div className="flex items-center gap-2">
                                                                        <Badge className="bg-rose-50 text-rose-800 border border-rose-300 text-[10px] font-bold uppercase tracking-wider flex items-center gap-1.5 py-1 px-3 rounded-xl">
                                                                            <XCircle className="h-3.5 w-3.5 text-rose-600" />
                                                                            Appointment Declined
                                                                        </Badge>
                                                                        <Button
                                                                            size="sm"
                                                                            onClick={() => handleSendAppointmentLetter(inv)}
                                                                            disabled={sendingAppointmentId === inv.id}
                                                                            className="bg-[#124479] hover:bg-[#0E335C] text-white font-black uppercase text-[10px] tracking-wider h-9 px-3.5 rounded-xl shadow-xs flex items-center gap-1.5"
                                                                        >
                                                                            {sendingAppointmentId === inv.id ? (
                                                                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                                                            ) : (
                                                                                <Mail className="h-3.5 w-3.5" />
                                                                            )}
                                                                            Re-issue Appointment Letter
                                                                        </Button>
                                                                    </div>
                                                                );
                                                            }

                                                            return (
                                                                <Button
                                                                    size="sm"
                                                                    onClick={() => handleSendAppointmentLetter(inv)}
                                                                    disabled={sendingAppointmentId === inv.id}
                                                                    className="bg-[#124479] hover:bg-[#0E335C] text-white font-black uppercase text-[10px] tracking-wider h-9 px-4 rounded-xl shadow-sm flex items-center gap-1.5 cursor-pointer"
                                                                >
                                                                    {sendingAppointmentId === inv.id ? (
                                                                        <>
                                                                            <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />
                                                                            Issuing Letter...
                                                                        </>
                                                                    ) : (
                                                                        <>
                                                                            <Mail className="h-3.5 w-3.5 mr-1.5" />
                                                                            Issue &amp; Send Appointment Letter
                                                                        </>
                                                                    )}
                                                                </Button>
                                                            );
                                                        })()}
                                                        <Button
                                                            variant="ghost"
                                                            size="sm"
                                                            onClick={() => handleDeleteInvitation(inv)}
                                                            disabled={deletingInviteId === inv.id}
                                                            className="h-9 w-9 p-0 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 shrink-0"
                                                            title="Remove this onboarding invitation record"
                                                        >
                                                            {deletingInviteId === inv.id ? (
                                                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                                            ) : (
                                                                <Trash2 className="h-3.5 w-3.5" />
                                                            )}
                                                        </Button>
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                )}
                            </div>
                        ) : (
                            <>
                                {/* Stepper */}
                                <div className="relative flex justify-between items-center px-6 md:px-12">
                            <div className="absolute top-1/2 left-0 w-full h-[1px] bg-slate-100 -translate-y-1/2 z-0" />
                            {steps.map((step, i) => (
                                <button
                                    key={i}
                                    type="button"
                                    onClick={() => setCurrentStep(i)}
                                    className="relative z-10 flex flex-col items-center gap-3 cursor-pointer group focus:outline-hidden"
                                >
                                    <div
                                        className={cn(
                                            "h-10 w-10 md:h-11 md:w-11 rounded-2xl flex items-center justify-center font-black text-xs transition-all duration-300 border-4 group-hover:scale-105",
                                            currentStep === i
                                                ? "bg-slate-900 border-white text-[#D9F99D] shadow-lg ring-2 ring-slate-900"
                                                : currentStep > i
                                                ? "bg-slate-900 border-white text-[#D9F99D] shadow-md"
                                                : "bg-white border-slate-50 text-slate-300 hover:border-slate-300",
                                        )}
                                    >
                                        {currentStep > i ? <CheckCircle className="h-5 w-5" /> : i + 1}
                                    </div>
                                    <span
                                        className={cn(
                                            "text-[7px] md:text-[8px] font-black uppercase tracking-widest hidden md:block transition-colors",
                                            currentStep === i ? "text-slate-900 font-extrabold" : currentStep > i ? "text-slate-700" : "text-slate-300 group-hover:text-slate-600",
                                        )}
                                    >
                                        {step}
                                    </span>
                                </button>
                            ))}
                        </div>

                        {/* Main Form Card */}
                        <Card className="border-none shadow-sm rounded-[2.5rem] bg-white p-6 md:p-12">
                            <CardHeader className="px-0 pt-0 pb-10 border-b border-slate-50">
                                <div className="flex items-center justify-between">
                                    <div className="space-y-1">
                                        <CardTitle className="text-2xl font-black text-slate-900 italic tracking-tighter uppercase">
                                            {steps[currentStep]}
                                        </CardTitle>
                                        <CardDescription className="text-[9px] font-black text-slate-400 uppercase tracking-widest">
                                            Step {currentStep + 1} of {steps.length}
                                        </CardDescription>
                                    </div>
                                    <div className="flex items-center gap-3">
                                        {/* ── Fill Dummy Data Button (dev only) ── */}
                                        <Button
                                            type="button"
                                            variant="outline"
                                            onClick={fillDummyData}
                                            disabled={submitting}
                                            className="h-9 px-4 rounded-xl border-amber-200 bg-amber-50 text-amber-700 hover:bg-amber-100 hover:text-amber-800 font-black text-[9px] uppercase tracking-widest transition-all"
                                        >
                                            <Sparkles className="h-3.5 w-3.5 mr-1.5" /> Fill Dummy
                                        </Button>
                                        <div className="h-12 w-12 rounded-2xl bg-slate-50 flex items-center justify-center">
                                            <ShieldCheck className="h-6 w-6 text-slate-200" />
                                        </div>
                                    </div>
                                </div>
                            </CardHeader>

                            <CardContent className="px-0 py-10 min-h-[400px]">
                                {isEditing && loadingLookups && (
                                    <div className="mb-8 p-6 bg-indigo-50/70 border border-indigo-100 rounded-2xl flex items-center justify-center gap-3 text-indigo-800">
                                        <Loader2 className="h-5 w-5 animate-spin text-indigo-600" />
                                        <span className="text-xs font-black uppercase tracking-widest">Loading existing employee details...</span>
                                    </div>
                                )}
                                {/* Global error banner */}
                                {error && (
                                    <div
                                        ref={(el) => { if (el) { el.scrollIntoView({ behavior: "smooth", block: "center" }); } }}
                                        className="mb-8 p-5 bg-red-50 border-2 border-red-200 rounded-2xl animate-pulse"
                                    >
                                        <div className="flex items-start gap-3">
                                            <AlertCircle className="h-5 w-5 text-red-500 mt-0.5 shrink-0" />
                                            <div>
                                                <p className="text-[9px] font-black text-red-500 uppercase tracking-[0.3em] mb-1">Registration Error</p>
                                                <p className="text-xs font-bold text-red-700">{error}</p>
                                                <p className="text-[9px] font-semibold text-red-400 mt-2">If the email is already registered, go to the employee list to delete the duplicate first.</p>
                                            </div>
                                        </div>
                                    </div>
                                )}

                                {/* ── STEP 0: Personal Info (Req 2.3 A) ── */}
                                {currentStep === 0 && (
                                    <div className="space-y-6 animate-in fade-in slide-in-from-right-4">
                                        {/* Req 1.2: Automatic Sequential Employee ID */}
                                        <div className="p-4 rounded-2xl bg-indigo-50/70 border border-indigo-100 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-sm">
                                            <div className="flex items-center gap-3">
                                                <div className="h-10 w-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center font-mono font-bold text-xs shadow">
                                                    ID
                                                </div>
                                                <div>
                                                    <div className="flex items-center gap-2">
                                                        <h4 className="text-xs font-black uppercase tracking-wider text-indigo-950">
                                                            Company-Specific Employee ID (Req 2.2)
                                                        </h4>
                                                        <Badge className="bg-indigo-600 text-white text-[9px] font-bold">
                                                            {selectedCompany ? `${selectedCompany.name} (${currentPrefix})` : `Prefix: ${currentPrefix}`}
                                                        </Badge>
                                                    </div>
                                                    <p className="text-[10px] text-indigo-700 font-medium mt-0.5">
                                                        Company prefix format: {currentPrefix}001, {currentPrefix}002... (auto-synced with Company Entity)
                                                    </p>
                                                </div>
                                            </div>
                                            <div className="w-full sm:w-44">
                                                <Input
                                                    value={customEmpCode}
                                                    onChange={(e) => setCustomEmpCode(e.target.value.toUpperCase())}
                                                    placeholder={suggestedEmpCode || `${currentPrefix}001`}
                                                    className="h-10 bg-white border border-indigo-200 rounded-xl font-mono font-black text-xs text-indigo-950 uppercase"
                                                />
                                            </div>
                                        </div>

                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-10 gap-y-7">
                                            {/* 1. Full Name, as per Aadhaar */}
                                            <div className="space-y-2">
                                                <Label className="text-[10px] font-black text-slate-500 uppercase tracking-widest flex items-center">
                                                    Full Name, as per Aadhaar <span className="text-red-500 font-bold ml-1">*</span>
                                                </Label>
                                                <Input
                                                    placeholder="e.g. Rahul Sharma"
                                                    className={inputClass("name", "h-12 bg-slate-50 border-none rounded-xl px-5 font-black text-xs uppercase tracking-widest")}
                                                    value={formData.name}
                                                    onChange={(e) => updateField("name", e.target.value)}
                                                    onBlur={() => handleBlur("name")}
                                                />
                                                {fieldErrorEl("name")}
                                            </div>

                                            {/* 2. Email Address */}
                                            <div className="space-y-2">
                                                <Label className="text-[10px] font-black text-slate-500 uppercase tracking-widest flex items-center">
                                                    Email Address <span className="text-red-500 font-bold ml-1">*</span>
                                                </Label>
                                                <Input
                                                    placeholder="rahul.sharma@apaarlogistics.com"
                                                    className={inputClass("email", "h-12 bg-slate-50 border-none rounded-xl px-5 font-black text-xs lowercase")}
                                                    value={formData.email}
                                                    onChange={(e) => updateField("email", e.target.value)}
                                                    onBlur={() => handleBlur("email")}
                                                />
                                                {fieldErrorEl("email")}
                                            </div>

                                            {/* 3. Mobile Number */}
                                            <div className="space-y-2">
                                                <Label className="text-[10px] font-black text-slate-500 uppercase tracking-widest flex items-center">
                                                    Mobile Number <span className="text-red-500 font-bold ml-1">*</span>
                                                </Label>
                                                <Input
                                                    placeholder="9876543210"
                                                    className={inputClass("phone", "h-12 bg-slate-50 border-none rounded-xl px-5 font-black text-xs")}
                                                    value={formData.phone}
                                                    onChange={(e) => updateField("phone", e.target.value)}
                                                    onBlur={() => handleBlur("phone")}
                                                />
                                                {fieldErrorEl("phone")}
                                            </div>

                                            {/* 4. Gender */}
                                            <div className="space-y-2">
                                                <Label className="text-[10px] font-black text-slate-500 uppercase tracking-widest flex items-center">
                                                    Gender <span className="text-red-500 font-bold ml-1">*</span>
                                                </Label>
                                                <select
                                                    className="w-full h-12 bg-slate-50 border-none rounded-xl px-5 font-black text-[10px] uppercase tracking-widest outline-none"
                                                    value={formData.gender}
                                                    onChange={(e) => updateField("gender", e.target.value)}
                                                >
                                                    <option value="male">Male</option>
                                                    <option value="female">Female</option>
                                                    <option value="other">Other</option>
                                                </select>
                                                {fieldErrorEl("gender")}
                                            </div>

                                            {/* 5. Date of Birth */}
                                            <div className="space-y-2">
                                                <Label className="text-[10px] font-black text-slate-500 uppercase tracking-widest flex items-center">
                                                    Date of Birth <span className="text-red-500 font-bold ml-1">*</span>
                                                </Label>
                                                <Input
                                                    type="date"
                                                    className={inputClass("dob", "h-12 bg-slate-50 border-none rounded-xl px-5 font-black text-xs")}
                                                    value={formData.dob}
                                                    onChange={(e) => updateField("dob", e.target.value)}
                                                    onBlur={() => handleBlur("dob")}
                                                />
                                                {fieldErrorEl("dob")}
                                            </div>

                                            {/* 6. Date of Joining */}
                                            <div className="space-y-2">
                                                <Label className="text-[10px] font-black text-slate-500 uppercase tracking-widest flex items-center">
                                                    Date of Joining <span className="text-red-500 font-bold ml-1">*</span>
                                                </Label>
                                                <Input
                                                    type="date"
                                                    className={inputClass("doj", "h-12 bg-slate-50 border-none rounded-xl px-5 font-black text-xs")}
                                                    value={formData.doj}
                                                    onChange={(e) => updateField("doj", e.target.value)}
                                                    onBlur={() => handleBlur("doj")}
                                                />
                                                {fieldErrorEl("doj")}
                                            </div>

                                            {/* 7. Marital Status */}
                                            <div className="space-y-2">
                                                <Label className="text-[10px] font-black text-slate-500 uppercase tracking-widest flex items-center">
                                                    Marital Status <span className="text-red-500 font-bold ml-1">*</span>
                                                </Label>
                                                <select
                                                    className="w-full h-12 bg-slate-50 border-none rounded-xl px-5 font-black text-[10px] uppercase tracking-widest outline-none"
                                                    value={formData.maritalStatus}
                                                    onChange={(e) => updateField("maritalStatus", e.target.value)}
                                                    onBlur={() => handleBlur("maritalStatus")}
                                                >
                                                    <option value="unmarried">Unmarried</option>
                                                    <option value="married">Married</option>
                                                    <option value="other">Other</option>
                                                </select>
                                                {fieldErrorEl("maritalStatus")}
                                            </div>

                                            {/* 8. Father's Name / Husband's Name */}
                                            <div className="space-y-2">
                                                <Label className="text-[10px] font-black text-slate-500 uppercase tracking-widest flex items-center">
                                                    Father&apos;s Name / Husband&apos;s Name <span className="text-red-500 font-bold ml-1">*</span>
                                                </Label>
                                                <Input
                                                    placeholder="e.g. Omprakash Sharma"
                                                    className={inputClass("fatherOrHusbandName", "h-12 bg-slate-50 border-none rounded-xl px-5 font-black text-xs uppercase tracking-widest")}
                                                    value={formData.fatherOrHusbandName}
                                                    onChange={(e) => updateField("fatherOrHusbandName", e.target.value)}
                                                    onBlur={() => handleBlur("fatherOrHusbandName")}
                                                />
                                                {fieldErrorEl("fatherOrHusbandName")}
                                            </div>

                                            {/* 9. Emergency Contact Name */}
                                            <div className="space-y-2">
                                                <Label className="text-[10px] font-black text-slate-500 uppercase tracking-widest flex items-center">
                                                    Emergency Contact Name <span className="text-red-500 font-bold ml-1">*</span>
                                                </Label>
                                                <Input
                                                    placeholder="e.g. Priya Sharma"
                                                    className={inputClass("emergencyName", "h-12 bg-slate-50 border-none rounded-xl px-5 font-black text-xs uppercase tracking-widest")}
                                                    value={formData.emergencyName}
                                                    onChange={(e) => updateField("emergencyName", e.target.value)}
                                                    onBlur={() => handleBlur("emergencyName")}
                                                />
                                                {fieldErrorEl("emergencyName")}
                                            </div>

                                            {/* 10. Emergency Contact Number */}
                                            <div className="space-y-2">
                                                <Label className="text-[10px] font-black text-slate-500 uppercase tracking-widest flex items-center">
                                                    Emergency Contact Number <span className="text-red-500 font-bold ml-1">*</span>
                                                </Label>
                                                <Input
                                                    placeholder="9876543211"
                                                    className={inputClass("emergencyPhone", "h-12 bg-slate-50 border-none rounded-xl px-5 font-black text-xs")}
                                                    value={formData.emergencyPhone}
                                                    onChange={(e) => updateField("emergencyPhone", e.target.value)}
                                                    onBlur={() => handleBlur("emergencyPhone")}
                                                />
                                                {fieldErrorEl("emergencyPhone")}
                                            </div>

                                            {/* 11. Emergency Contact Relationship */}
                                            <div className="space-y-2">
                                                <Label className="text-[10px] font-black text-slate-500 uppercase tracking-widest flex items-center">
                                                    Emergency Contact Relationship <span className="text-red-500 font-bold ml-1">*</span>
                                                </Label>
                                                <Input
                                                    placeholder="e.g. Spouse / Father / Mother"
                                                    className={inputClass("emergencyRelation", "h-12 bg-slate-50 border-none rounded-xl px-5 font-black text-xs uppercase tracking-widest")}
                                                    value={formData.emergencyRelation}
                                                    onChange={(e) => updateField("emergencyRelation", e.target.value)}
                                                    onBlur={() => handleBlur("emergencyRelation")}
                                                />
                                                {fieldErrorEl("emergencyRelation")}
                                            </div>

                                            {/* 12. Aadhaar Number */}
                                            <div className="space-y-2">
                                                <Label className="text-[10px] font-black text-slate-500 uppercase tracking-widest flex items-center">
                                                    Aadhaar Number <span className="text-red-500 font-bold ml-1">*</span>
                                                </Label>
                                                <Input
                                                    placeholder="123456789012"
                                                    className={inputClass("aadhaar", "h-12 bg-slate-50 border-none rounded-xl px-5 font-black text-xs tracking-widest")}
                                                    value={formData.aadhaar}
                                                    onChange={(e) => updateField("aadhaar", e.target.value)}
                                                    onBlur={() => handleBlur("aadhaar")}
                                                />
                                                {fieldErrorEl("aadhaar")}
                                            </div>

                                            {/* 13. PAN Number (NOT mandatory under Req 2.3 A) */}
                                            <div className="space-y-2">
                                                <Label className="text-[10px] font-black text-slate-500 uppercase tracking-widest flex items-center gap-1.5">
                                                    PAN Number <span className="text-slate-400 font-bold normal-case text-[9px]">(Optional)</span>
                                                </Label>
                                                <Input
                                                    placeholder="ABCDE1234F"
                                                    className={inputClass("pan", "h-12 bg-slate-50 border-none rounded-xl px-5 font-black text-xs uppercase tracking-widest")}
                                                    value={formData.pan}
                                                    onChange={(e) => updateField("pan", e.target.value.toUpperCase())}
                                                    onBlur={() => handleBlur("pan")}
                                                />
                                                {fieldErrorEl("pan")}
                                            </div>

                                            {/* 14. Address as per Aadhaar */}
                                            <div className="space-y-2 md:col-span-2">
                                                <Label className="text-[10px] font-black text-slate-500 uppercase tracking-widest flex items-center">
                                                    Address as per Aadhaar <span className="text-red-500 font-bold ml-1">*</span>
                                                </Label>
                                                <Input
                                                    placeholder="Full residential address as stated on Aadhaar card..."
                                                    className={inputClass("address", "h-12 bg-slate-50 border-none rounded-xl px-5 font-black text-xs")}
                                                    value={formData.address}
                                                    onChange={(e) => updateField("address", e.target.value)}
                                                    onBlur={() => handleBlur("address")}
                                                />
                                                {fieldErrorEl("address")}
                                            </div>
                                        </div>
                                    </div>
                                )}

                                {/* ── STEP 1: Employment Information (Req 2.3 B) ── */}
                                {currentStep === 1 && (
                                    <div className="space-y-8 animate-in fade-in slide-in-from-right-4">
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-10 gap-y-7">
                                            {/* 1. Company Entity */}
                                            <div className="space-y-2">
                                                <div className="flex items-center justify-between">
                                                    <Label className="text-[10px] font-black text-slate-500 uppercase tracking-widest flex items-center">
                                                        Company Entity <span className="text-red-500 font-bold ml-1">*</span>
                                                    </Label>
                                                    {selectedCompany && (
                                                        <span className="text-[9px] font-mono font-bold text-indigo-700 bg-indigo-50 border border-indigo-100 px-2 py-0.5 rounded-md">
                                                            ID Prefix: {selectedCompany.code || currentPrefix}
                                                        </span>
                                                    )}
                                                </div>
                                                <select
                                                    className="w-full h-12 bg-slate-50 border-none rounded-xl px-5 font-black text-[10px] uppercase tracking-widest outline-none"
                                                    value={formData.company}
                                                    onChange={(e) => {
                                                        updateField("company", e.target.value);
                                                        loadNextCode(e.target.value);
                                                    }}
                                                    disabled={loadingLookups}
                                                >
                                                    {loadingLookups ? (
                                                        <option>Loading...</option>
                                                    ) : (
                                                        companies.map((c) => (
                                                            <option key={c.id} value={c.id.toString()}>
                                                                {c.name} {c.code ? `(${c.code})` : ""}
                                                            </option>
                                                        ))
                                                    )}
                                                </select>
                                                {fieldErrorEl("company")}
                                            </div>

                                            {/* 2. Working Location (renamed from Office Location per Req 2.3 B) */}
                                            <div className="space-y-2">
                                                <Label className="text-[10px] font-black text-slate-500 uppercase tracking-widest flex items-center">
                                                    Working Location <span className="text-red-500 font-bold ml-1">*</span>
                                                </Label>
                                                <select
                                                    className="w-full h-12 bg-slate-50 border-none rounded-xl px-5 font-black text-[10px] uppercase tracking-widest outline-none"
                                                    value={formData.location}
                                                    onChange={(e) => {
                                                        const officeIdVal = e.target.value;
                                                        updateField("location", officeIdVal);
                                                        const matchedOffice = offices.find((o) => String(o.id) === String(officeIdVal));
                                                        if (matchedOffice) {
                                                            const metro = matchedOffice.is_metro ?? isMetroLocation(matchedOffice.state || matchedOffice.city || matchedOffice.name || "");
                                                            updateField("isMetro", metro ? "Yes" : "No");
                                                        }
                                                    }}
                                                    disabled={loadingLookups}
                                                >
                                                    {loadingLookups ? (
                                                        <option>Loading...</option>
                                                    ) : (
                                                        offices.map((o) => (
                                                            <option key={o.id} value={o.id.toString()}>
                                                                {o.name}
                                                            </option>
                                                        ))
                                                    )}
                                                </select>
                                                {fieldErrorEl("location")}
                                            </div>

                                            {/* 3. Department */}
                                            <div className="space-y-2">
                                                <div className="flex items-center justify-between">
                                                    <Label className="text-[10px] font-black text-slate-500 uppercase tracking-widest flex items-center">
                                                        Department <span className="text-red-500 font-bold ml-1">*</span>
                                                    </Label>
                                                    <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">Select or Type</span>
                                                </div>
                                                <div className="relative">
                                                    <Input
                                                        list="department-options"
                                                        placeholder="e.g. Operations, Logistics, Sales"
                                                        className={inputClass("dept", "h-12 bg-slate-50 border-none rounded-xl px-5 font-black text-xs uppercase tracking-widest")}
                                                        value={formData.dept}
                                                        onChange={(e) => updateField("dept", e.target.value)}
                                                        onBlur={() => handleBlur("dept")}
                                                    />
                                                    <datalist id="department-options">
                                                        {departmentList.map((d) => (
                                                            <option key={d} value={d} />
                                                        ))}
                                                    </datalist>
                                                </div>
                                                {fieldErrorEl("dept")}
                                            </div>

                                            {/* 4. Designation */}
                                            <div className="space-y-2">
                                                <Label className="text-[10px] font-black text-slate-500 uppercase tracking-widest flex items-center">
                                                    Designation <span className="text-red-500 font-bold ml-1">*</span>
                                                </Label>
                                                <Input
                                                    placeholder="e.g. Operations Manager"
                                                    className={inputClass("jobTitle", "h-12 bg-slate-50 border-none rounded-xl px-5 font-black text-xs uppercase tracking-widest")}
                                                    value={formData.jobTitle}
                                                    onChange={(e) => updateField("jobTitle", e.target.value)}
                                                    onBlur={() => handleBlur("jobTitle")}
                                                />
                                                {fieldErrorEl("jobTitle")}
                                            </div>

                                            {/* 5. System Role */}
                                            <div className="space-y-2">
                                                <Label className="text-[10px] font-black text-slate-500 uppercase tracking-widest flex items-center">
                                                    Role <span className="text-red-500 font-bold ml-1">*</span>
                                                </Label>
                                                <select
                                                    className="w-full h-12 bg-slate-50 border-none rounded-xl px-5 font-black text-[10px] uppercase tracking-widest outline-none"
                                                    value={formData.role}
                                                    onChange={(e) => updateField("role", e.target.value)}
                                                >
                                                    {!availableRoles.some((r) => r.name === formData.role) && formData.role && (
                                                        <option value={formData.role}>
                                                            {formData.role.replace(/_/g, " ")}
                                                        </option>
                                                    )}
                                                    {availableRoles.map((r) => (
                                                        <option key={r.name} value={r.name}>
                                                            {r.name.replace(/_/g, " ")}
                                                        </option>
                                                    ))}
                                                </select>
                                                {fieldErrorEl("role")}
                                            </div>

                                            {/* 6. HR Manager / Reporting Manager */}
                                            <div className="space-y-2">
                                                <Label className="text-[10px] font-black text-slate-500 uppercase tracking-widest flex items-center gap-1.5">
                                                    HR Manager / Reporting Manager <span className="text-slate-400 font-bold normal-case text-[9px]">(Optional)</span>
                                                </Label>
                                                <Input
                                                    placeholder="e.g. Rahul Sharma (HR Manager)"
                                                    className={inputClass("hrManager", "h-12 bg-slate-50 border-none rounded-xl px-5 font-black text-xs uppercase tracking-widest")}
                                                    value={formData.hrManager || ""}
                                                    onChange={(e) => updateField("hrManager", e.target.value)}
                                                />
                                            </div>
                                        </div>

                                        {/* ── Shift Configuration & Rotational Shift (Req 2.3 B) ── */}
                                        <div className="p-6 bg-slate-50 rounded-[2rem] border border-slate-200/80 space-y-5">
                                            <div className="flex items-center justify-between">
                                                <div className="flex items-center gap-2">
                                                    <Clock className="h-4 w-4 text-indigo-600" />
                                                    <p className="text-[10px] font-black text-indigo-700 uppercase tracking-widest">
                                                        Shift & Attendance Configuration (Req 2.3 B)
                                                    </p>
                                                </div>
                                                <Badge className="bg-indigo-100 text-indigo-800 text-[9px] font-bold">
                                                    Shift Timings & Roster
                                                </Badge>
                                            </div>

                                            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                                                <div className="space-y-2">
                                                    <Label className="text-[10px] font-black text-slate-500 uppercase tracking-widest flex items-center">
                                                        Shift Start Time <span className="text-red-500 font-bold ml-1">*</span>
                                                    </Label>
                                                    <Input
                                                        type="time"
                                                        className={inputClass("shiftStartTime", "h-12 bg-white border border-slate-200 rounded-xl px-5 font-black text-xs tracking-widest")}
                                                        value={formData.shiftStartTime}
                                                        onChange={(e) => updateField("shiftStartTime", e.target.value)}
                                                        onBlur={() => handleBlur("shiftStartTime")}
                                                    />
                                                    {fieldErrorEl("shiftStartTime")}
                                                </div>
                                                <div className="space-y-2">
                                                    <Label className="text-[10px] font-black text-slate-500 uppercase tracking-widest flex items-center">
                                                        Shift End Time <span className="text-red-500 font-bold ml-1">*</span>
                                                    </Label>
                                                    <Input
                                                        type="time"
                                                        className={inputClass("shiftEndTime", "h-12 bg-white border border-slate-200 rounded-xl px-5 font-black text-xs tracking-widest")}
                                                        value={formData.shiftEndTime}
                                                        onChange={(e) => updateField("shiftEndTime", e.target.value)}
                                                        onBlur={() => handleBlur("shiftEndTime")}
                                                    />
                                                    {fieldErrorEl("shiftEndTime")}
                                                </div>
                                                <div className="space-y-2">
                                                    <Label className="text-[10px] font-black text-slate-500 uppercase tracking-widest flex items-center">
                                                        Rotational Shift <span className="text-red-500 font-bold ml-1">*</span>
                                                    </Label>
                                                    <select
                                                        className="w-full h-12 bg-white border border-slate-200 rounded-xl px-4 font-black text-[10px] uppercase tracking-widest outline-none"
                                                        value={formData.isRotationalShift}
                                                        onChange={(e) => updateField("isRotationalShift", e.target.value)}
                                                    >
                                                        <option value="No">No (Fixed Regular Shift)</option>
                                                        <option value="Yes">Yes (Rotational Shift Roster)</option>
                                                    </select>
                                                </div>
                                            </div>

                                            <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-3 border-t border-slate-200/60">
                                                <div className="space-y-2">
                                                    <Label className="text-[10px] font-black text-slate-500 uppercase tracking-widest flex items-center gap-1.5">
                                                        Half-Day Late Threshold (Minutes) <span className="text-slate-400 font-bold normal-case text-[9px]">(Default: 60)</span>
                                                    </Label>
                                                    <Input
                                                        type="number"
                                                        placeholder="60"
                                                        min="1"
                                                        max="480"
                                                        className={inputClass("halfDayLateMinutes", "h-12 bg-white border border-slate-200 rounded-xl px-5 font-black text-xs tracking-widest")}
                                                        value={formData.halfDayLateMinutes}
                                                        onChange={(e) => updateField("halfDayLateMinutes", e.target.value)}
                                                        onBlur={() => handleBlur("halfDayLateMinutes")}
                                                    />
                                                    {fieldErrorEl("halfDayLateMinutes")}
                                                </div>
                                                <div className="flex items-center">
                                                    <p className="text-[10px] text-slate-500 italic leading-relaxed pt-4">
                                                        * Rotational shift employees follow rotational rosters configured in Attendance Management (Req 2.5 C).
                                                    </p>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                )}

                                {/* ── STEP 2: Salary & Bank ── */}
                                {currentStep === 2 && (
                                    <>
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-10 gap-y-8 animate-in fade-in slide-in-from-right-4">
                                            <div className="space-y-3">
                                                <Label className="text-[10px] font-black text-emerald-600 uppercase tracking-widest flex items-center">
                                                    Monthly Fixed Gross (CTC) <span className="text-red-500 font-bold ml-1">*</span>
                                                </Label>
                                                <Input
                                                    type="number"
                                                    placeholder="e.g. 85000"
                                                    className={inputClass("fixedGross", "h-12 bg-emerald-50 border-none rounded-xl px-5 font-black text-xs uppercase tracking-widest text-emerald-900")}
                                                    value={formData.fixedGross}
                                                    onChange={(e) => updateField("fixedGross", e.target.value)}
                                                    onBlur={() => handleBlur("fixedGross")}
                                                />
                                                {fieldErrorEl("fixedGross")}
                                            </div>
                                            <div className="space-y-3">
                                                <div className="flex items-center justify-between">
                                                    <Label className="text-[10px] font-black text-emerald-600 uppercase tracking-widest">
                                                        HRA Applicable (Optional)
                                                    </Label>
                                                    <span className="text-[9px] text-slate-400 font-bold uppercase tracking-wider">Req 2.4</span>
                                                </div>
                                                <select
                                                    className="w-full h-12 bg-emerald-50 border-none rounded-xl px-5 font-black text-[10px] uppercase tracking-widest outline-none text-emerald-900"
                                                    value={formData.hraApplicable}
                                                    onChange={(e) => updateField("hraApplicable", e.target.value)}
                                                >
                                                    <option value="Yes">Yes (Enabled)</option>
                                                    <option value="No">No (Disabled / Exempt)</option>
                                                </select>
                                            </div>
                                            <div className="space-y-3">
                                                <Label className="text-[10px] font-black text-indigo-600 uppercase tracking-widest">
                                                    City Type (HRA %)
                                                </Label>
                                                <select
                                                    className="w-full h-12 bg-indigo-50 border-none rounded-xl px-5 font-black text-[10px] uppercase tracking-widest outline-none text-indigo-900"
                                                    value={(formData as Record<string, string>).isMetro || "No"}
                                                    onChange={(e) => updateField("isMetro", e.target.value)}
                                                >
                                                    <option value="No">Non-Metro (40% of Basic)</option>
                                                    <option value="Yes">Metro (50% of Basic)</option>
                                                </select>
                                            </div>
                                            <div className="space-y-3">
                                                <Label className="text-[10px] font-black text-indigo-600 uppercase tracking-widest">
                                                    Wages Skill Category
                                                </Label>
                                                <select
                                                    className="w-full h-12 bg-indigo-50 border-none rounded-xl px-5 font-black text-[10px] uppercase tracking-widest outline-none text-indigo-900"
                                                    value={(formData as Record<string, string>).wagesCategory || "Skilled"}
                                                    onChange={(e) => updateField("wagesCategory", e.target.value)}
                                                >
                                                    <option value="Unskilled">Unskilled</option>
                                                    <option value="Semi-skilled">Semi-skilled</option>
                                                    <option value="Skilled">Skilled</option>
                                                    <option value="Highly Skilled">Highly Skilled</option>
                                                </select>
                                            </div>
                                            {isEditing && (
                                                <div className="space-y-3 md:col-span-2">
                                                    <Label className="text-[10px] font-black text-amber-700 uppercase tracking-widest">
                                                        Reason for Salary / Component Change (Required for Prior Management Approval)
                                                    </Label>
                                                    <Input
                                                        placeholder="Enter reason if updating existing salary structure..."
                                                        className="h-12 bg-amber-50 border border-amber-200 rounded-xl px-5 font-bold text-xs text-slate-900"
                                                        value={(formData as Record<string, string>).salaryChangeReason || ""}
                                                        onChange={(e) => updateField("salaryChangeReason", e.target.value)}
                                                    />
                                                </div>
                                            )}
                                            <div className="space-y-3">
                                                <Label className="text-[10px] font-black text-slate-500 uppercase tracking-widest">
                                                    Conveyance Allowance (₹)
                                                </Label>
                                                <Input
                                                    type="number"
                                                    placeholder="0"
                                                    className="h-12 bg-slate-50 border-none rounded-xl px-5 font-black text-xs uppercase tracking-widest text-slate-900"
                                                    value={formData.conveyance}
                                                    onChange={(e) => updateField("conveyance", e.target.value)}
                                                />
                                            </div>
                                            <div className="space-y-3">
                                                <Label className="text-[10px] font-black text-slate-500 uppercase tracking-widest">
                                                    Medical Allowance (₹)
                                                </Label>
                                                <Input
                                                    type="number"
                                                    placeholder="0"
                                                    className="h-12 bg-slate-50 border-none rounded-xl px-5 font-black text-xs uppercase tracking-widest text-slate-900"
                                                    value={formData.medicalAllowance}
                                                    onChange={(e) => updateField("medicalAllowance", e.target.value)}
                                                />
                                            </div>
                                            <div className="space-y-3">
                                                <Label className="text-[10px] font-black text-slate-500 uppercase tracking-widest">
                                                    Special Allowance (₹)
                                                </Label>
                                                <Input
                                                    type="number"
                                                    placeholder="0"
                                                    className="h-12 bg-slate-50 border-none rounded-xl px-5 font-black text-xs uppercase tracking-widest text-slate-900"
                                                    value={formData.specialAllowance}
                                                    onChange={(e) => updateField("specialAllowance", e.target.value)}
                                                />
                                            </div>
                                            <div className="space-y-3">
                                                <div className="flex items-center justify-between">
                                                    <Label className="text-[10px] font-black text-indigo-600 uppercase tracking-widest">
                                                        Performance Allowance (₹)
                                                    </Label>
                                                    <span className="text-[9px] text-indigo-400 font-bold uppercase tracking-wider">Req 2.4</span>
                                                </div>
                                                <Input
                                                    type="number"
                                                    placeholder="0"
                                                    className="h-12 bg-indigo-50 border-none rounded-xl px-5 font-black text-xs uppercase tracking-widest text-indigo-900"
                                                    value={formData.performanceAllowance}
                                                    onChange={(e) => updateField("performanceAllowance", e.target.value)}
                                                />
                                            </div>
                                            <div className="space-y-3">
                                                <Label className="text-[10px] font-black text-slate-500 uppercase tracking-widest flex items-center">
                                                    Bank Name <span className="text-red-500 font-bold ml-1">*</span>
                                                </Label>
                                                <Input
                                                    placeholder="e.g. HDFC Bank"
                                                    className={inputClass("bankName", "h-12 bg-slate-50 border-none rounded-xl px-5 font-black text-xs uppercase tracking-widest")}
                                                    value={formData.bankName}
                                                    onChange={(e) => updateField("bankName", e.target.value)}
                                                    onBlur={() => handleBlur("bankName")}
                                                />
                                                {fieldErrorEl("bankName")}
                                            </div>
                                            <div className="space-y-3">
                                                <Label className="text-[10px] font-black text-slate-500 uppercase tracking-widest flex items-center">
                                                    Account Number <span className="text-red-500 font-bold ml-1">*</span>
                                                </Label>
                                                <Input
                                                    placeholder="0000 0000 0000"
                                                    className={inputClass("accountNo", "h-12 bg-slate-50 border-none rounded-xl px-5 font-black text-xs tracking-widest")}
                                                    value={formData.accountNo}
                                                    onChange={(e) => updateField("accountNo", e.target.value)}
                                                    onBlur={() => handleBlur("accountNo")}
                                                />
                                                {fieldErrorEl("accountNo")}
                                            </div>
                                            <div className="space-y-3">
                                                <Label className="text-[10px] font-black text-slate-500 uppercase tracking-widest flex items-center">
                                                    IFSC Code <span className="text-red-500 font-bold ml-1">*</span>
                                                </Label>
                                                <Input
                                                    placeholder="HDFC0001234"
                                                    className={inputClass("ifsc", "h-12 bg-slate-50 border-none rounded-xl px-5 font-black text-xs uppercase tracking-widest")}
                                                    value={formData.ifsc}
                                                    onChange={(e) => updateField("ifsc", e.target.value.toUpperCase())}
                                                    onBlur={() => handleBlur("ifsc")}
                                                />
                                                {fieldErrorEl("ifsc")}
                                            </div>
                                            <div className="space-y-3">
                                                <Label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
                                                    Payment Mode
                                                </Label>
                                                <select
                                                    className="w-full h-12 bg-slate-50 border-none rounded-xl px-5 font-black text-[10px] uppercase tracking-widest outline-none"
                                                    value={formData.paymentMode}
                                                    onChange={(e) => updateField("paymentMode", e.target.value)}
                                                >
                                                    <option value="Bank Transfer">Bank Transfer</option>
                                                    <option value="Cheque">Cheque</option>
                                                    <option value="Cash">Cash</option>
                                                </select>
                                            </div>
                                            <div className="space-y-3">
                                                <Label className="text-[10px] font-black text-indigo-500 uppercase tracking-widest">
                                                    PF Applicable
                                                </Label>
                                                <select
                                                    className="w-full h-12 bg-indigo-50 border-none rounded-xl px-5 font-black text-[10px] uppercase tracking-widest outline-none text-indigo-900"
                                                    value={formData.pfApplicable}
                                                    onChange={(e) => updateField("pfApplicable", e.target.value)}
                                                >
                                                    <option value="Yes">Yes</option>
                                                    <option value="No">No</option>
                                                </select>
                                            </div>
                                            <div className="space-y-3">
                                                <Label className="text-[10px] font-black text-indigo-500 uppercase tracking-widest">
                                                    PF Ceiling Limit
                                                </Label>
                                                <select
                                                    className="w-full h-12 bg-indigo-50 border-none rounded-xl px-5 font-black text-[10px] uppercase tracking-widest outline-none text-indigo-900"
                                                    value={formData.pfCeiling}
                                                    onChange={(e) => updateField("pfCeiling", e.target.value)}
                                                >
                                                    <option value="Yes">Yes (₹15,000 cap)</option>
                                                    <option value="No">No (Actual Basic)</option>
                                                </select>
                                            </div>
                                            <div className="space-y-3">
                                                <Label className="text-[10px] font-black text-blue-500 uppercase tracking-widest">
                                                    ESIC Applicable
                                                </Label>
                                                <select
                                                    className="w-full h-12 bg-blue-50 border-none rounded-xl px-5 font-black text-[10px] uppercase tracking-widest outline-none text-blue-900"
                                                    value={formData.esicApplicable}
                                                    onChange={(e) => updateField("esicApplicable", e.target.value)}
                                                >
                                                    <option value="Yes">Yes</option>
                                                    <option value="No">No</option>
                                                </select>
                                            </div>
                                            <div className="space-y-3">
                                                <Label className="text-[10px] font-black text-indigo-500 uppercase tracking-widest">
                                                    PT Applicable
                                                </Label>
                                                <select
                                                    className="w-full h-12 bg-indigo-50 border-none rounded-xl px-5 font-black text-[10px] uppercase tracking-widest outline-none text-indigo-900"
                                                    value={formData.ptApplicable}
                                                    onChange={(e) => updateField("ptApplicable", e.target.value)}
                                                >
                                                    <option value="Yes">Yes</option>
                                                    <option value="No">No</option>
                                                </select>
                                            </div>
                                            <div className="space-y-3">
                                                <Label className="text-[10px] font-black text-emerald-600 uppercase tracking-widest">
                                                    PF Contribution Mode
                                                </Label>
                                                <select
                                                    className="w-full h-12 bg-emerald-50 border-none rounded-xl px-5 font-black text-[10px] uppercase tracking-widest outline-none text-emerald-900"
                                                    value={formData.pfContributionMode}
                                                    onChange={(e) => updateField("pfContributionMode", e.target.value)}
                                                >
                                                    <option value="none">None (Not Applicable)</option>
                                                    <option value="employee_only">Employee Only</option>
                                                    <option value="employer_only">Employer Only</option>
                                                    <option value="shared">Shared (Both)</option>
                                                </select>
                                            </div>
                                            {(formData.pfContributionMode === "shared" || formData.pfContributionMode === "employee_only") && (
                                                <div className="space-y-3">
                                                    <Label className="text-[10px] font-black text-emerald-600 uppercase tracking-widest">
                                                        PF Employee Rate (Decimal)
                                                    </Label>
                                                    <Input
                                                        type="number"
                                                        step="0.0001"
                                                        min="0"
                                                        max="1"
                                                        placeholder="e.g. 0.12 for 12%"
                                                        className={inputClass("pfEmployeeRate", "h-12 bg-emerald-50 border-none rounded-xl px-5 font-black text-xs uppercase tracking-widest text-emerald-900")}
                                                        value={formData.pfEmployeeRate}
                                                        onChange={(e) => updateField("pfEmployeeRate", e.target.value)}
                                                        onBlur={() => handleBlur("pfEmployeeRate")}
                                                    />
                                                    {fieldErrorEl("pfEmployeeRate")}
                                                </div>
                                            )}
                                            {(formData.pfContributionMode === "shared" || formData.pfContributionMode === "employer_only") && (
                                                <div className="space-y-3">
                                                    <Label className="text-[10px] font-black text-emerald-600 uppercase tracking-widest">
                                                        PF Employer Rate (Decimal)
                                                    </Label>
                                                    <Input
                                                        type="number"
                                                        step="0.0001"
                                                        min="0"
                                                        max="1"
                                                        placeholder="e.g. 0.12 for 12%"
                                                        className={inputClass("pfEmployerRate", "h-12 bg-emerald-50 border-none rounded-xl px-5 font-black text-xs uppercase tracking-widest text-emerald-900")}
                                                        value={formData.pfEmployerRate}
                                                        onChange={(e) => updateField("pfEmployerRate", e.target.value)}
                                                        onBlur={() => handleBlur("pfEmployerRate")}
                                                    />
                                                    {fieldErrorEl("pfEmployerRate")}
                                                </div>
                                            )}
                                            <div className="space-y-3">
                                                <Label className="text-[10px] font-black text-blue-500 uppercase tracking-widest">
                                                    ESIC Contribution Mode
                                                </Label>
                                                <select
                                                    className="w-full h-12 bg-blue-50 border-none rounded-xl px-5 font-black text-[10px] uppercase tracking-widest outline-none text-blue-900"
                                                    value={formData.esicContributionMode}
                                                    onChange={(e) => updateField("esicContributionMode", e.target.value)}
                                                >
                                                    <option value="none">None (Not Applicable)</option>
                                                    <option value="employee_only">Employee Only</option>
                                                    <option value="employer_only">Employer Only</option>
                                                    <option value="shared">Shared (Both)</option>
                                                </select>
                                            </div>
                                            {(formData.esicContributionMode === "shared" || formData.esicContributionMode === "employee_only") && (
                                                <div className="space-y-3">
                                                    <Label className="text-[10px] font-black text-blue-500 uppercase tracking-widest">
                                                        ESIC Employee Rate (Decimal)
                                                    </Label>
                                                    <Input
                                                        type="number"
                                                        step="0.0001"
                                                        min="0"
                                                        max="1"
                                                        placeholder="e.g. 0.0075 for 0.75%"
                                                        className={inputClass("esicEmployeeRate", "h-12 bg-blue-50 border-none rounded-xl px-5 font-black text-xs uppercase tracking-widest text-blue-900")}
                                                        value={formData.esicEmployeeRate}
                                                        onChange={(e) => updateField("esicEmployeeRate", e.target.value)}
                                                        onBlur={() => handleBlur("esicEmployeeRate")}
                                                    />
                                                    {fieldErrorEl("esicEmployeeRate")}
                                                </div>
                                            )}
                                            {(formData.esicContributionMode === "shared" || formData.esicContributionMode === "employer_only") && (
                                                <div className="space-y-3">
                                                    <Label className="text-[10px] font-black text-blue-500 uppercase tracking-widest">
                                                        ESIC Employer Rate (Decimal)
                                                    </Label>
                                                    <Input
                                                        type="number"
                                                        step="0.0001"
                                                        min="0"
                                                        max="1"
                                                        placeholder="e.g. 0.0325 for 3.25%"
                                                        className={inputClass("esicEmployerRate", "h-12 bg-blue-50 border-none rounded-xl px-5 font-black text-xs uppercase tracking-widest text-blue-900")}
                                                        value={formData.esicEmployerRate}
                                                        onChange={(e) => updateField("esicEmployerRate", e.target.value)}
                                                        onBlur={() => handleBlur("esicEmployerRate")}
                                                    />
                                                    {fieldErrorEl("esicEmployerRate")}
                                                </div>
                                            )}
                                            <div className="space-y-3">
                                                <Label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
                                                    PF Number
                                                </Label>
                                                <Input
                                                    placeholder="PF/IND/001"
                                                    className={inputClass("pfNo", "h-12 bg-slate-50 border-none rounded-xl px-5 font-black text-xs uppercase tracking-widest")}
                                                    value={formData.pfNo}
                                                    onChange={(e) => updateField("pfNo", e.target.value)}
                                                    onBlur={() => handleBlur("pfNo")}
                                                />
                                                {fieldErrorEl("pfNo")}
                                            </div>
                                            <div className="space-y-3">
                                                <Label className="text-[10px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-1">
                                                    <span>Universal Account Number (UAN)</span>
                                                    <span className="text-slate-400 font-bold normal-case text-[9px]">(Optional)</span>
                                                </Label>
                                                <Input
                                                    placeholder="12-digit UAN (Optional)"
                                                    maxLength={12}
                                                    className={inputClass("uan", "h-12 bg-slate-50 border-none rounded-xl px-5 font-black text-xs tracking-widest font-mono")}
                                                    value={formData.uan}
                                                    onChange={(e) => updateField("uan", e.target.value.replace(/\D/g, ""))}
                                                    onBlur={() => handleBlur("uan")}
                                                />
                                                {fieldErrorEl("uan")}
                                            </div>
                                            <div className="space-y-3">
                                                <Label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
                                                    PF Employment Date
                                                </Label>
                                                <Input
                                                    type="date"
                                                    className={inputClass("pfEmploymentDate", "h-12 bg-slate-50 border-none rounded-xl px-5 font-black text-xs uppercase tracking-widest")}
                                                    value={formData.pfEmploymentDate}
                                                    onChange={(e) => updateField("pfEmploymentDate", e.target.value)}
                                                />
                                            </div>
                                            <div className="space-y-3">
                                                <Label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
                                                    Effective Work Days / Month
                                                </Label>
                                                <Input
                                                    type="number"
                                                    min="1"
                                                    max="31"
                                                    placeholder="26"
                                                    className={inputClass("effectiveWorkDays", "h-12 bg-slate-50 border-none rounded-xl px-5 font-black text-xs uppercase tracking-widest")}
                                                    value={(formData as Record<string, string>).effectiveWorkDays || "26"}
                                                    onChange={(e) => updateField("effectiveWorkDays", e.target.value)}
                                                    onBlur={() => handleBlur("effectiveWorkDays")}
                                                />
                                                {fieldErrorEl("effectiveWorkDays")}
                                            </div>
                                            <div className="space-y-3">
                                                <Label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
                                                    ESIC IP / Registration Number (Optional)
                                                </Label>
                                                <Input
                                                    placeholder="e.g. ESIC IP: 1234567890 (Optional)"
                                                    className={inputClass("esicNumber", "h-12 bg-slate-50 border-none rounded-xl px-5 font-black text-xs uppercase tracking-widest")}
                                                    value={formData.esicNumber}
                                                    onChange={(e) => updateField("esicNumber", e.target.value)}
                                                    onBlur={() => handleBlur("esicNumber")}
                                                />
                                                {fieldErrorEl("esicNumber")}
                                            </div>
                                            <div className="space-y-3">
                                                <Label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
                                                    LIC / Insurance Policy Details (Optional)
                                                </Label>
                                                <Input
                                                    placeholder="e.g. LIC Policy No / Notes (Optional)"
                                                    className={inputClass("licDetails", "h-12 bg-slate-50 border-none rounded-xl px-5 font-black text-xs uppercase tracking-widest")}
                                                    value={formData.licDetails}
                                                    onChange={(e) => updateField("licDetails", e.target.value)}
                                                    onBlur={() => handleBlur("licDetails")}
                                                />
                                                {fieldErrorEl("licDetails")}
                                            </div>
                                        </div>

                                        {renderSalaryPreview()}
                                    </>
                                )}

                                {/* ── STEP 3: Documentation (Req 2.3 D: 8 Documents) ── */}
                                {currentStep === 3 && (
                                    <div className="space-y-8 animate-in fade-in slide-in-from-right-4">
                                        {/* Hidden bulk file input */}
                                        <input
                                            ref={fileInputRef}
                                            type="file"
                                            multiple
                                            accept="image/*,.pdf"
                                            className="hidden"
                                            onChange={handleFilesSelected}
                                        />

                                        {/* Hidden single file input for individual card upload */}
                                        <input
                                            ref={singleFileInputRef}
                                            type="file"
                                            accept="image/*,.pdf"
                                            className="hidden"
                                            onChange={handleSingleFileSelected}
                                        />

                                        {/* Top Header & Overview */}
                                        <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-slate-100 gap-3">
                                            <div>
                                                <h3 className="text-xl font-black text-slate-900 italic uppercase">
                                                    Employee Verification Documents (Req 2.3 D)
                                                </h3>
                                                <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest">
                                                    8 Document Categories per Client SOW • Mandatory & Statutory Verification
                                                </p>
                                            </div>
                                            <div className="flex items-center gap-2">
                                                <Badge className="bg-emerald-50 text-emerald-700 border-emerald-200 font-black text-[10px] px-3.5 py-1 uppercase tracking-wider">
                                                    {uploadedFiles.length} of {SOW_ONBOARDING_DOCUMENTS.length} Attached
                                                </Badge>
                                            </div>
                                        </div>

                                        {/* Bulk Drop zone */}
                                        <div
                                            onClick={handleSelectFiles}
                                            className="border-4 border-dashed border-slate-200 rounded-[2rem] p-8 text-center space-y-4 bg-slate-50/20 hover:bg-slate-50 hover:border-slate-400 transition-all group flex flex-col items-center cursor-pointer"
                                        >
                                            <div className="h-14 w-14 bg-white rounded-2xl shadow-sm flex items-center justify-center group-hover:scale-110 transition-transform">
                                                <Upload className="h-7 w-7 text-slate-300 group-hover:text-slate-500 transition-colors" />
                                            </div>
                                            <div className="space-y-1">
                                                <h4 className="text-sm font-black text-slate-900 uppercase tracking-wider">
                                                    Bulk Upload / Drag & Drop
                                                </h4>
                                                <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest max-w-xl mx-auto">
                                                    Select one or multiple files. The system automatically categorizes files based on name across all 8 SOW categories.
                                                </p>
                                            </div>
                                            <Button
                                                type="button"
                                                className="bg-slate-900 text-white font-black hover:bg-black px-8 h-10 rounded-xl shadow-lg uppercase text-[9px] tracking-widest pointer-events-none"
                                            >
                                                Select Files from Device
                                            </Button>
                                        </div>

                                        {/* Uploaded files list with assignment selector */}
                                        {uploadedFiles.length > 0 && (
                                            <div className="space-y-3 p-5 bg-slate-50/60 rounded-2xl border border-slate-100">
                                                <div className="flex items-center justify-between">
                                                    <p className="text-[9px] font-black text-slate-500 uppercase tracking-widest">
                                                        Attached Upload Queue ({uploadedFiles.length} Files)
                                                    </p>
                                                    <button
                                                        type="button"
                                                        onClick={() => setUploadedFiles([])}
                                                        className="text-red-500 hover:text-red-700 text-[10px] font-bold hover:underline"
                                                    >
                                                        Clear All Files
                                                    </button>
                                                </div>
                                                <div className="space-y-2">
                                                    {uploadedFiles.map((entry, i) => (
                                                        <div
                                                            key={`${entry.file.name}-${i}`}
                                                            className="flex items-center justify-between p-3.5 bg-white border border-slate-100 rounded-xl hover:border-emerald-200 transition-all shadow-xs gap-3"
                                                        >
                                                            <div className="flex items-center gap-3 flex-1 min-w-0">
                                                                <div className="h-8 w-8 rounded-lg bg-emerald-50 flex items-center justify-center flex-shrink-0">
                                                                    <FileCheck className="h-4 w-4 text-emerald-600" />
                                                                </div>
                                                                <div className="text-left min-w-0 flex-1">
                                                                    <p className="text-[10px] font-black text-slate-900 uppercase tracking-widest truncate max-w-[200px] md:max-w-[360px]">
                                                                        {entry.file.name}
                                                                    </p>
                                                                    <p className="text-[8px] font-bold text-slate-400">
                                                                        {(entry.file.size / 1024).toFixed(1)} KB • Assigned: <span className="text-emerald-700 font-bold">{entry.docType}</span>
                                                                    </p>
                                                                </div>
                                                            </div>
                                                            <select
                                                                value={entry.docType}
                                                                onChange={(e) => updateFileDocType(i, e.target.value)}
                                                                className="h-8 rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-[9px] font-bold text-slate-700 focus:outline-none focus:border-emerald-400 flex-shrink-0 max-w-[260px]"
                                                            >
                                                                <option value="other">Assign Document Type</option>
                                                                {SOW_ONBOARDING_DOCUMENTS.map((d) => (
                                                                    <option key={d.key} value={d.title}>
                                                                        {d.shortName} {d.mandatory ? "*" : "(Optional)"}
                                                                    </option>
                                                                ))}
                                                            </select>
                                                            <button
                                                                type="button"
                                                                onClick={() => removeFile(i)}
                                                                className="h-8 w-8 rounded-lg bg-red-50 flex items-center justify-center hover:bg-red-100 text-red-500 transition-colors flex-shrink-0"
                                                                title="Remove file"
                                                            >
                                                                <X className="h-4 w-4" />
                                                            </button>
                                                        </div>
                                                    ))}
                                                </div>
                                            </div>
                                        )}

                                        {/* Existing uploaded documents on file when editing */}
                                        {isEditing && existingDocuments.length > 0 && (
                                            <div className="space-y-3 p-5 bg-emerald-50/60 rounded-2xl border border-emerald-200/80">
                                                <div className="flex items-center justify-between">
                                                    <p className="text-[10px] font-black text-emerald-800 uppercase tracking-widest flex items-center gap-1.5">
                                                        <FileCheck className="h-4 w-4 text-emerald-600" />
                                                        Documents Already On File ({existingDocuments.length})
                                                    </p>
                                                    <span className="text-[9px] font-bold text-emerald-700">Saved on employee profile</span>
                                                </div>
                                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                                    {existingDocuments.map((doc: any) => (
                                                        <div
                                                            key={doc.id}
                                                            className="flex items-center justify-between p-3 bg-white border border-emerald-200/70 rounded-xl gap-2"
                                                        >
                                                            <div className="min-w-0">
                                                                <p className="text-[11px] font-bold text-slate-900 truncate">{doc.name}</p>
                                                                <p className="text-[9px] text-slate-400 uppercase font-bold">
                                                                    {(doc.type || "document").replace(/_/g, " ")} • {doc.status || "verified"}
                                                                </p>
                                                            </div>
                                                            {doc.file_path && (
                                                                <Button
                                                                    type="button"
                                                                    variant="outline"
                                                                    size="sm"
                                                                    onClick={() => {
                                                                        const url = getDocPreviewUrl(doc.file_path);
                                                                        if (doc.id && url.includes("/uploads/")) {
                                                                            openOrDownloadProtectedFile(`/documents/${doc.id}/file`, getToken(), doc.name || "document", false, url);
                                                                        } else {
                                                                            window.open(url, "_blank", "noopener,noreferrer");
                                                                        }
                                                                    }}
                                                                    className="h-7 px-2.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 text-[10px] font-bold flex items-center gap-1 shrink-0"
                                                                >
                                                                    <Eye className="h-3 w-3" /> View
                                                                </Button>
                                                            )}
                                                        </div>
                                                    ))}
                                                </div>
                                            </div>
                                        )}

                                        {/* Verification Document Slots & Resume (Req 2.3 D) */}
                                        <div className="space-y-4">
                                            <div className="flex items-center justify-between">
                                                <h4 className="text-xs font-black text-slate-800 uppercase tracking-wider">
                                                    Employee Verification Documents & Resume (Req 2.3 D)
                                                </h4>
                                                <span className="text-[9px] text-slate-400 font-bold">
                                                    * Marked items are mandatory
                                                </span>
                                            </div>

                                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                                {SOW_ONBOARDING_DOCUMENTS.map((doc, idx) => {
                                                    const uploadedEntry = uploadedFiles.find((f) => {
                                                        const dt = (f.docType || "").toLowerCase();
                                                        const t = doc.title.toLowerCase();
                                                        const s = doc.shortName.toLowerCase();
                                                        return dt === t || dt === s ||
                                                            (doc.key === "aadhaar" && (dt.includes("aadhaar") || dt.includes("aadhar") || dt.includes("uid"))) ||
                                                            (doc.key === "pan" && dt.includes("pan")) ||
                                                            (doc.key === "photo" && (dt.includes("photo") || dt.includes("photograph") || dt.includes("image"))) ||
                                                            (doc.key === "passbook_cheque" && (dt.includes("passbook") || dt.includes("cheque") || (dt.includes("bank") && !dt.includes("statement")))) ||
                                                            (doc.key === "education_certificate" && (dt.includes("education") || dt.includes("degree") || dt.includes("qualification") || dt.includes("marksheet"))) ||
                                                            (doc.key === "relieving_letter" && (dt.includes("relieving") || dt.includes("experience"))) ||
                                                            (doc.key === "salary_slips" && (dt.includes("salary") || dt.includes("slip") || dt.includes("payslip")) && !dt.includes("statement")) ||
                                                            (doc.key === "bank_statement" && (dt.includes("statement") || dt.includes("bank statement"))) ||
                                                            (doc.key === "signed_offer_letter" && (dt.includes("offer") || dt.includes("appointment") || dt.includes("signed") || dt.includes("acceptance"))) ||
                                                            (doc.key === "resume" && (dt.includes("resume") || dt.includes("cv") || dt.includes("curriculum") || dt.includes("biodata")));
                                                    });
                                                    const hasFile = !!uploadedEntry;
                                                    const IconComponent = doc.icon;

                                                    return (
                                                        <div
                                                            key={doc.key}
                                                            className={cn(
                                                                "flex flex-col justify-between p-5 bg-white border-2 rounded-2xl transition-all shadow-xs gap-3.5",
                                                                hasFile
                                                                    ? "border-emerald-300 bg-emerald-50/20"
                                                                    : doc.mandatory
                                                                    ? "border-slate-100 hover:border-slate-300"
                                                                    : "border-slate-100/70 bg-slate-50/30"
                                                            )}
                                                        >
                                                            <div className="flex items-start justify-between gap-3">
                                                                <div className="flex items-start gap-3">
                                                                    <div
                                                                        className={cn(
                                                                            "h-10 w-10 rounded-xl flex items-center justify-center flex-shrink-0 transition-colors mt-0.5",
                                                                            hasFile
                                                                                ? "bg-emerald-600 text-white shadow-sm"
                                                                                : "bg-slate-100 text-slate-500"
                                                                        )}
                                                                    >
                                                                        <IconComponent className="h-5 w-5" />
                                                                    </div>
                                                                    <div className="space-y-0.5">
                                                                        <div className="flex items-center gap-1.5 flex-wrap">
                                                                            <span className="text-[11px] font-black text-slate-900 tracking-tight">
                                                                                {idx + 1}. {doc.title}
                                                                            </span>
                                                                            {doc.mandatory ? (
                                                                                <span className="text-red-500 font-black text-xs">*</span>
                                                                            ) : (
                                                                                <span className="text-[8px] font-black text-slate-400 uppercase tracking-widest">(Optional)</span>
                                                                            )}
                                                                        </div>
                                                                        <p className="text-[9px] font-medium text-slate-500 leading-tight">
                                                                            {doc.description}
                                                                        </p>
                                                                    </div>
                                                                </div>
                                                                <Badge
                                                                    className={cn(
                                                                        "border-none font-black text-[8px] h-5 tracking-widest px-2.5 flex-shrink-0",
                                                                        hasFile
                                                                            ? "bg-emerald-100 text-emerald-800"
                                                                            : doc.mandatory
                                                                            ? "bg-amber-100 text-amber-800"
                                                                            : "bg-slate-100 text-slate-500"
                                                                    )}
                                                                >
                                                                    {hasFile ? "UPLOADED" : doc.mandatory ? "PENDING" : "OPTIONAL"}
                                                                </Badge>
                                                            </div>

                                                            {/* Bottom actions & uploaded file info */}
                                                            <div className="pt-2.5 border-t border-slate-100 flex items-center justify-between gap-2">
                                                                {hasFile ? (
                                                                    <div className="flex items-center gap-2 min-w-0 flex-1">
                                                                        <FileCheck className="h-3.5 w-3.5 text-emerald-600 flex-shrink-0" />
                                                                        <span className="text-[9px] font-bold text-slate-700 truncate">
                                                                            {uploadedEntry.file.name} ({(uploadedEntry.file.size / 1024).toFixed(1)} KB)
                                                                        </span>
                                                                    </div>
                                                                ) : (
                                                                    <span className="text-[8px] font-bold text-slate-400 uppercase tracking-wider">
                                                                        Formats: PDF, PNG, JPG (Max 10MB)
                                                                    </span>
                                                                )}

                                                                <div className="flex items-center gap-1.5 flex-shrink-0">
                                                                    <Button
                                                                        type="button"
                                                                        size="sm"
                                                                        variant={hasFile ? "outline" : "default"}
                                                                        onClick={() => handleTriggerSingleUpload(doc.title)}
                                                                        className={cn(
                                                                            "h-7 px-3 rounded-lg text-[9px] font-black uppercase tracking-wider",
                                                                            hasFile
                                                                                ? "border-emerald-200 text-emerald-700 hover:bg-emerald-50"
                                                                                : "bg-slate-900 text-white hover:bg-black"
                                                                        )}
                                                                    >
                                                                        {hasFile ? "Replace" : "Upload"}
                                                                    </Button>
                                                                </div>
                                                            </div>
                                                        </div>
                                                    );
                                                })}
                                            </div>
                                        </div>
                                    </div>
                                )}

                                {/* ── STEP 4: Review ── */}
                                {currentStep === 4 && (
                                    <div className="flex flex-col items-center justify-center space-y-10 text-center py-10 animate-in fade-in zoom-in-95">
                                        <div className="h-20 w-20 bg-[#D9F99D] rounded-[2rem] flex items-center justify-center shadow-xl shadow-[#D9F99D]/20 animate-bounce">
                                            <CheckCircle className="h-10 w-10 text-slate-900" />
                                        </div>
                                        <div className="space-y-2">
                                            <h3 className="text-3xl font-black text-slate-900 italic uppercase tracking-tighter">
                                                Review & Finish
                                            </h3>
                                            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
                                                Check everything before adding the employee.
                                            </p>
                                        </div>
                                        <div className="w-full max-w-4xl space-y-6 text-left">
                                            {/* ── CARD 1: Personal Details (Req 2.3 A) ── */}
                                            <div className="p-6 md:p-8 bg-slate-50/90 rounded-[2rem] border border-slate-200/80 shadow-xs space-y-5">
                                                <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                                                    <span className="text-[11px] font-black uppercase tracking-[0.2em] text-slate-700 flex items-center gap-2">
                                                        <UserPlus className="h-4 w-4 text-indigo-600" /> 1. Personal Details (Req 2.3 A)
                                                    </span>
                                                    <Button
                                                        type="button"
                                                        variant="outline"
                                                        size="sm"
                                                        onClick={() => setCurrentStep(0)}
                                                        className="h-7 px-3 rounded-xl border-indigo-200 bg-white text-indigo-700 hover:bg-indigo-50 font-bold text-[10px] uppercase tracking-wider flex items-center gap-1.5 shadow-none transition-all cursor-pointer"
                                                    >
                                                        <Pencil className="h-3 w-3 text-indigo-600" /> Edit Personal Info
                                                    </Button>
                                                </div>
                                                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                                                    <div className="col-span-2">
                                                        <p className="text-[8px] font-black text-slate-400 uppercase tracking-wider">Full Name (as per Aadhaar)</p>
                                                        <p className="text-sm font-black italic uppercase text-slate-900 mt-0.5">
                                                            {formData.name || "N/A"}
                                                        </p>
                                                    </div>
                                                    <div>
                                                        <p className="text-[8px] font-black text-slate-400 uppercase tracking-wider">Email Address</p>
                                                        <p className="text-xs font-bold text-slate-900 lowercase truncate mt-0.5">
                                                            {formData.email || "N/A"}
                                                        </p>
                                                    </div>
                                                    <div>
                                                        <p className="text-[8px] font-black text-slate-400 uppercase tracking-wider">Mobile Phone</p>
                                                        <p className="text-xs font-bold text-slate-900 mt-0.5 font-mono">
                                                            {formData.phone || "N/A"}
                                                        </p>
                                                    </div>
                                                    <div>
                                                        <p className="text-[8px] font-black text-slate-400 uppercase tracking-wider">Gender & Marital Status</p>
                                                        <p className="text-xs font-bold text-slate-900 uppercase mt-0.5">
                                                            {formData.gender} • {formData.maritalStatus}
                                                        </p>
                                                    </div>
                                                    <div>
                                                        <p className="text-[8px] font-black text-slate-400 uppercase tracking-wider">Father&apos;s / Husband&apos;s Name</p>
                                                        <p className="text-xs font-bold text-slate-900 uppercase mt-0.5">
                                                            {formData.fatherOrHusbandName || "N/A"}
                                                        </p>
                                                    </div>
                                                    <div>
                                                        <p className="text-[8px] font-black text-slate-400 uppercase tracking-wider">Date of Birth</p>
                                                        <p className="text-xs font-bold text-slate-900 mt-0.5 font-mono">
                                                            {formData.dob || "N/A"}
                                                        </p>
                                                    </div>
                                                    <div>
                                                        <p className="text-[8px] font-black text-slate-400 uppercase tracking-wider">Date of Joining</p>
                                                        <p className="text-xs font-bold text-slate-900 mt-0.5 font-mono">
                                                            {formData.doj || "N/A"}
                                                        </p>
                                                    </div>
                                                    <div className="col-span-2">
                                                        <p className="text-[8px] font-black text-slate-400 uppercase tracking-wider">Aadhaar Card (12 Digits)</p>
                                                        <p className="text-xs font-bold text-slate-900 font-mono mt-0.5">
                                                            {formData.aadhaar ? `${formData.aadhaar.slice(0, 4)} ${formData.aadhaar.slice(4, 8)} ${formData.aadhaar.slice(8, 12)}` : "N/A"}
                                                        </p>
                                                    </div>
                                                    <div className="col-span-2">
                                                        <p className="text-[8px] font-black text-slate-400 uppercase tracking-wider">PAN Card Number</p>
                                                        <p className="text-xs font-bold text-slate-900 font-mono mt-0.5 uppercase">
                                                            {formData.pan ? formData.pan.toUpperCase() : "N/A (Optional)"}
                                                        </p>
                                                    </div>
                                                    <div className="col-span-2 md:col-span-4 pt-2 border-t border-slate-200/60">
                                                        <p className="text-[8px] font-black text-slate-400 uppercase tracking-wider">Emergency Contact Particulars</p>
                                                        <p className="text-xs font-bold text-slate-900 mt-0.5">
                                                            {formData.emergencyName || "N/A"} {formData.emergencyRelation && `(${formData.emergencyRelation})`} {formData.emergencyPhone && `• Phone: ${formData.emergencyPhone}`}
                                                        </p>
                                                    </div>
                                                    <div className="col-span-2 md:col-span-4">
                                                        <p className="text-[8px] font-black text-slate-400 uppercase tracking-wider">Address (as per Aadhaar)</p>
                                                        <p className="text-xs font-medium text-slate-800 leading-snug mt-0.5">
                                                            {formData.address || "N/A"}
                                                        </p>
                                                    </div>
                                                </div>
                                            </div>

                                            {/* ── CARD 2: Employment Information (Req 2.3 B) ── */}
                                            <div className="p-6 md:p-8 bg-slate-50/90 rounded-[2rem] border border-slate-200/80 shadow-xs space-y-5">
                                                <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                                                    <span className="text-[11px] font-black uppercase tracking-[0.2em] text-indigo-700 flex items-center gap-2">
                                                        <Briefcase className="h-4 w-4 text-indigo-600" /> 2. Employment Information (Req 2.3 B)
                                                    </span>
                                                    <Button
                                                        type="button"
                                                        variant="outline"
                                                        size="sm"
                                                        onClick={() => setCurrentStep(1)}
                                                        className="h-7 px-3 rounded-xl border-indigo-200 bg-white text-indigo-700 hover:bg-indigo-50 font-bold text-[10px] uppercase tracking-wider flex items-center gap-1.5 shadow-none transition-all cursor-pointer"
                                                    >
                                                        <Pencil className="h-3 w-3 text-indigo-600" /> Edit Employment Info
                                                    </Button>
                                                </div>
                                                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                                                    <div className="col-span-2">
                                                        <p className="text-[8px] font-black text-slate-400 uppercase tracking-wider">Company Entity</p>
                                                        <p className="text-sm font-black italic uppercase text-slate-900 mt-0.5">
                                                            {companies.find((c) => c.id.toString() === formData.company)?.name || formData.company || "N/A"}
                                                        </p>
                                                    </div>
                                                    <div className="col-span-2">
                                                        <p className="text-[8px] font-black text-slate-400 uppercase tracking-wider">Working Location / Depot</p>
                                                        <p className="text-sm font-black italic uppercase text-slate-900 mt-0.5">
                                                            {offices.find((o) => o.id.toString() === formData.location)?.name || formData.location || "N/A"}
                                                        </p>
                                                    </div>
                                                    <div>
                                                        <p className="text-[8px] font-black text-slate-400 uppercase tracking-wider">Department</p>
                                                        <p className="text-xs font-bold text-slate-900 uppercase mt-0.5">
                                                            {formData.dept || "Operations"}
                                                        </p>
                                                    </div>
                                                    <div>
                                                        <p className="text-[8px] font-black text-slate-400 uppercase tracking-wider">Designation / Job Title</p>
                                                        <p className="text-xs font-bold text-slate-900 uppercase mt-0.5">
                                                            {formData.jobTitle || "N/A"}
                                                        </p>
                                                    </div>
                                                    <div>
                                                        <p className="text-[8px] font-black text-slate-400 uppercase tracking-wider">System Role</p>
                                                        <p className="text-xs font-bold text-slate-900 uppercase mt-0.5 tracking-wider">
                                                            {formData.role || "EMPLOYEE"}
                                                        </p>
                                                    </div>
                                                    <div>
                                                        <p className="text-[8px] font-black text-slate-400 uppercase tracking-wider">HR / Reporting Manager</p>
                                                        <p className="text-xs font-bold text-slate-900 mt-0.5">
                                                            {formData.hrManager || "N/A"}
                                                        </p>
                                                    </div>
                                                    <div className="col-span-2 pt-2 border-t border-slate-200/60">
                                                        <p className="text-[8px] font-black text-indigo-600 uppercase tracking-wider">Shift Working Timings</p>
                                                        <p className="text-xs font-bold text-slate-900 font-mono mt-0.5">
                                                            {formData.shiftStartTime} - {formData.shiftEndTime} (Threshold: {formData.halfDayLateMinutes || 60}m)
                                                        </p>
                                                    </div>
                                                    <div className="col-span-2 pt-2 border-t border-slate-200/60">
                                                        <p className="text-[8px] font-black text-indigo-600 uppercase tracking-wider">Rotational Shift Classification</p>
                                                        <p className="text-xs font-bold text-slate-900 mt-0.5">
                                                            {formData.isRotationalShift === "Yes" ? "Yes (Rotational Shift Roster Employee)" : "No (Fixed Regular Shift)"}
                                                        </p>
                                                    </div>
                                                </div>
                                            </div>

                                            {/* ── CARD 3: Compensation & Banking Details (Req 2.4) ── */}
                                            <div className="p-6 md:p-8 bg-slate-50/90 rounded-[2rem] border border-slate-200/80 shadow-xs space-y-5">
                                                <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                                                    <span className="text-[11px] font-black uppercase tracking-[0.2em] text-emerald-700 flex items-center gap-2">
                                                        <Banknote className="h-4 w-4 text-emerald-600" /> 3. Compensation & Banking (Req 2.4)
                                                    </span>
                                                    <Button
                                                        type="button"
                                                        variant="outline"
                                                        size="sm"
                                                        onClick={() => setCurrentStep(2)}
                                                        className="h-7 px-3 rounded-xl border-emerald-300 bg-white text-emerald-700 hover:bg-emerald-50 font-bold text-[10px] uppercase tracking-wider flex items-center gap-1.5 shadow-none transition-all cursor-pointer"
                                                    >
                                                        <Pencil className="h-3 w-3 text-emerald-600" /> Edit Compensation
                                                    </Button>
                                                </div>
                                                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                                                    <div>
                                                        <p className="text-[8px] font-black text-emerald-600 uppercase tracking-wider">Monthly Fixed CTC</p>
                                                        <p className="text-base font-black text-emerald-700 uppercase mt-0.5">
                                                            ₹{formData.fixedGross ? Number(formData.fixedGross).toLocaleString("en-IN") : "0"}
                                                        </p>
                                                    </div>
                                                    <div>
                                                        <p className="text-[8px] font-black text-slate-400 uppercase tracking-wider">Payment Mode</p>
                                                        <p className="text-xs font-bold text-slate-900 uppercase mt-0.5">
                                                            {formData.paymentMode || "Bank Transfer"}
                                                        </p>
                                                    </div>
                                                    <div>
                                                        <p className="text-[8px] font-black text-slate-400 uppercase tracking-wider">HRA Applicable</p>
                                                        <p className="text-xs font-bold text-slate-900 uppercase mt-0.5">
                                                            {formData.hraApplicable || "Yes"}
                                                        </p>
                                                    </div>
                                                    <div>
                                                        <p className="text-[8px] font-black text-slate-400 uppercase tracking-wider">Bank Name</p>
                                                        <p className="text-xs font-bold text-slate-900 uppercase mt-0.5">
                                                            {formData.bankName || "N/A"}
                                                        </p>
                                                    </div>
                                                    <div className="col-span-2">
                                                        <p className="text-[8px] font-black text-slate-400 uppercase tracking-wider">Bank Account Number</p>
                                                        <p className="text-xs font-bold text-slate-900 font-mono mt-0.5">
                                                            {formData.accountNo || "N/A"}
                                                        </p>
                                                    </div>
                                                    <div className="col-span-2">
                                                        <p className="text-[8px] font-black text-slate-400 uppercase tracking-wider">Bank IFSC Code</p>
                                                        <p className="text-xs font-bold text-slate-900 font-mono uppercase mt-0.5">
                                                            {formData.ifsc || "N/A"}
                                                        </p>
                                                    </div>

                                                    {/* Monthly Salary Breakdown Elements */}
                                                    <div className="col-span-2 md:col-span-4 p-4 bg-emerald-50/60 rounded-2xl border border-emerald-100 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                                                        <div>
                                                            <span className="text-[9px] font-bold text-emerald-700 block uppercase">Basic Salary (50%)</span>
                                                            <span className="font-mono font-bold text-emerald-900">
                                                                ₹{Math.round(Number(formData.fixedGross || 0) * 0.5).toLocaleString("en-IN")}
                                                            </span>
                                                        </div>
                                                        <div>
                                                            <span className="text-[9px] font-bold text-emerald-700 block uppercase">HRA (40% of Basic)</span>
                                                            <span className="font-mono font-bold text-emerald-900">
                                                                ₹{formData.hraApplicable === "Yes" ? Math.round(Number(formData.fixedGross || 0) * 0.5 * 0.4).toLocaleString("en-IN") : "0"}
                                                            </span>
                                                        </div>
                                                        <div>
                                                            <span className="text-[9px] font-bold text-emerald-700 block uppercase">Conveyance Allowance</span>
                                                            <span className="font-mono font-bold text-emerald-900">
                                                                ₹{Number(formData.conveyance || 0).toLocaleString("en-IN")}
                                                            </span>
                                                        </div>
                                                        <div>
                                                            <span className="text-[9px] font-bold text-emerald-700 block uppercase">Medical Allowance</span>
                                                            <span className="font-mono font-bold text-emerald-900">
                                                                ₹{Number(formData.medicalAllowance || 0).toLocaleString("en-IN")}
                                                            </span>
                                                        </div>
                                                        <div>
                                                            <span className="text-[9px] font-bold text-emerald-700 block uppercase">Special Allowance</span>
                                                            <span className="font-mono font-bold text-emerald-900">
                                                                ₹{Number(formData.specialAllowance || 0).toLocaleString("en-IN")}
                                                            </span>
                                                        </div>
                                                        <div>
                                                            <span className="text-[9px] font-bold text-emerald-700 block uppercase">Performance Allowance</span>
                                                            <span className="font-mono font-bold text-emerald-900">
                                                                ₹{Number(formData.performanceAllowance || 0).toLocaleString("en-IN")}
                                                            </span>
                                                        </div>
                                                        <div className="col-span-2">
                                                            <span className="text-[9px] font-bold text-emerald-700 block uppercase">Annual Fixed Gross</span>
                                                            <span className="font-mono font-black text-emerald-900">
                                                                ₹{(Number(formData.fixedGross || 0) * 12).toLocaleString("en-IN")} / year
                                                            </span>
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>

                                            {/* ── CARD 4: Statutory & Compliance Setup ── */}
                                            <div className="p-6 md:p-8 bg-slate-50/90 rounded-[2rem] border border-slate-200/80 shadow-xs space-y-5">
                                                <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                                                    <span className="text-[11px] font-black uppercase tracking-[0.2em] text-blue-700 flex items-center gap-2">
                                                        <ShieldCheck className="h-4 w-4 text-blue-600" /> 4. Statutory & Compliance Setup
                                                    </span>
                                                    <Button
                                                        type="button"
                                                        variant="outline"
                                                        size="sm"
                                                        onClick={() => setCurrentStep(2)}
                                                        className="h-7 px-3 rounded-xl border-blue-200 bg-white text-blue-700 hover:bg-blue-50 font-bold text-[10px] uppercase tracking-wider flex items-center gap-1.5 shadow-none transition-all cursor-pointer"
                                                    >
                                                        <Pencil className="h-3 w-3 text-blue-600" /> Edit Compliance
                                                    </Button>
                                                </div>
                                                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                                                    <div>
                                                        <p className="text-[8px] font-black text-indigo-600 uppercase tracking-wider">PF Applicable & Mode</p>
                                                        <p className="text-xs font-bold text-slate-900 uppercase mt-0.5">
                                                            {formData.pfApplicable} ({formData.pfContributionMode})
                                                        </p>
                                                    </div>
                                                    <div>
                                                        <p className="text-[8px] font-black text-indigo-600 uppercase tracking-wider">PF Ceiling Limit</p>
                                                        <p className="text-xs font-bold text-slate-900 uppercase mt-0.5">
                                                            {formData.pfCeiling === "Yes" ? "₹15,000 Cap" : "Actual Basic"}
                                                        </p>
                                                    </div>
                                                    <div>
                                                        <p className="text-[8px] font-black text-indigo-600 uppercase tracking-wider">PF Member Number</p>
                                                        <p className="text-xs font-bold text-slate-900 font-mono mt-0.5 uppercase">
                                                            {formData.pfNo || "Not Allocated / New"}
                                                        </p>
                                                    </div>
                                                    <div>
                                                        <p className="text-[8px] font-black text-indigo-600 uppercase tracking-wider">PF Employment Date</p>
                                                        <p className="text-xs font-bold text-slate-900 font-mono mt-0.5">
                                                            {formData.pfEmploymentDate || "N/A"}
                                                        </p>
                                                    </div>
                                                    <div className="col-span-2">
                                                        <p className="text-[8px] font-black text-indigo-600 uppercase tracking-wider">Universal Account Number (UAN)</p>
                                                        <p className="text-xs font-bold text-slate-900 font-mono mt-0.5">
                                                            {formData.uan || "Not Allocated / First Employment"}
                                                        </p>
                                                    </div>
                                                    <div>
                                                        <p className="text-[8px] font-black text-indigo-600 uppercase tracking-wider">PF Rates (EE / ER)</p>
                                                        <p className="text-xs font-bold text-slate-900 font-mono mt-0.5">
                                                            {(Number(formData.pfEmployeeRate || activeRuleConfig?.pf_employee_rate || 0.12) * 100).toFixed(0)}% / {(Number(formData.pfEmployerRate || activeRuleConfig?.pf_employer_rate || 0.13) * 100).toFixed(0)}%
                                                        </p>
                                                    </div>
                                                    <div>
                                                        <p className="text-[8px] font-black text-blue-600 uppercase tracking-wider">ESIC Applicable & Mode</p>
                                                        <p className="text-xs font-bold text-slate-900 uppercase mt-0.5">
                                                            {formData.esicApplicable} ({formData.esicContributionMode})
                                                        </p>
                                                    </div>
                                                    <div className="col-span-2">
                                                        <p className="text-[8px] font-black text-blue-600 uppercase tracking-wider">ESIC IP / Registration Number (Optional)</p>
                                                        <p className="text-xs font-bold text-slate-900 font-mono mt-0.5">
                                                            {formData.esicNumber || "Not Allocated / Optional"}
                                                        </p>
                                                    </div>
                                                    <div>
                                                        <p className="text-[8px] font-black text-blue-600 uppercase tracking-wider">ESIC Rates (EE / ER)</p>
                                                        <p className="text-xs font-bold text-slate-900 font-mono mt-0.5">
                                                            {(Number(formData.esicEmployeeRate || 0.0075) * 100).toFixed(2)}% / {(Number(formData.esicEmployerRate || 0.0325) * 100).toFixed(2)}%
                                                        </p>
                                                    </div>
                                                    <div>
                                                        <p className="text-[8px] font-black text-indigo-600 uppercase tracking-wider">Professional Tax (PT)</p>
                                                        <p className="text-xs font-bold text-slate-900 uppercase mt-0.5">
                                                            {formData.ptApplicable === "Yes" ? "Applicable" : "Exempt"}
                                                        </p>
                                                    </div>
                                                    <div className="col-span-2 md:col-span-4">
                                                        <p className="text-[8px] font-black text-slate-400 uppercase tracking-wider">LIC / Statutory Policy Details</p>
                                                        <p className="text-xs font-bold text-slate-900 mt-0.5">
                                                            {formData.licDetails || "None"}
                                                        </p>
                                                    </div>
                                                </div>
                                            </div>

                                            {/* ── CARD 5: Attached Verification Documents (Req 2.3 D) ── */}
                                            <div className="p-6 md:p-8 bg-slate-50/90 rounded-[2rem] border border-slate-200/80 shadow-xs space-y-5">
                                                <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                                                    <div className="flex items-center gap-2">
                                                        <span className="text-[11px] font-black uppercase tracking-[0.2em] text-slate-700 flex items-center gap-2">
                                                            <FileText className="h-4 w-4 text-slate-600" /> 5. Attached Verification Documents (Req 2.3 D)
                                                        </span>
                                                        <Badge className="bg-emerald-100 text-emerald-800 font-black text-[8px] px-2.5 py-0.5 uppercase tracking-wider">
                                                            {isEditing && existingDocuments.length > 0
                                                                ? `${existingDocuments.length} On File • ${uploadedFiles.length} New`
                                                                : `${uploadedFiles.length} of ${SOW_ONBOARDING_DOCUMENTS.length} Attached`}
                                                        </Badge>
                                                    </div>
                                                    <Button
                                                        type="button"
                                                        variant="outline"
                                                        size="sm"
                                                        onClick={() => setCurrentStep(3)}
                                                        className="h-7 px-3 rounded-xl border-slate-300 bg-white text-slate-700 hover:bg-slate-200/60 font-bold text-[10px] uppercase tracking-wider flex items-center gap-1.5 shadow-none transition-all cursor-pointer"
                                                    >
                                                        <Pencil className="h-3 w-3 text-slate-600" /> Edit Documents
                                                    </Button>
                                                </div>
                                                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                                    {SOW_ONBOARDING_DOCUMENTS.map((doc, idx) => {
                                                        const up = uploadedFiles.find((f) => {
                                                            const dt = (f.docType || "").toLowerCase();
                                                            const t = doc.title.toLowerCase();
                                                            const s = doc.shortName.toLowerCase();
                                                            return dt === t || dt === s ||
                                                                (doc.key === "aadhaar" && (dt.includes("aadhaar") || dt.includes("aadhar") || dt.includes("uid"))) ||
                                                                (doc.key === "pan" && dt.includes("pan")) ||
                                                                (doc.key === "photo" && (dt.includes("photo") || dt.includes("photograph") || dt.includes("image"))) ||
                                                                (doc.key === "passbook_cheque" && (dt.includes("passbook") || dt.includes("cheque") || (dt.includes("bank") && !dt.includes("statement")))) ||
                                                                (doc.key === "education_certificate" && (dt.includes("education") || dt.includes("degree") || dt.includes("qualification") || dt.includes("marksheet"))) ||
                                                                (doc.key === "relieving_letter" && (dt.includes("relieving") || dt.includes("experience"))) ||
                                                                (doc.key === "salary_slips" && (dt.includes("salary") || dt.includes("slip") || dt.includes("payslip")) && !dt.includes("statement")) ||
                                                                (doc.key === "bank_statement" && (dt.includes("statement") || dt.includes("bank statement"))) ||
                                                                (doc.key === "signed_offer_letter" && (dt.includes("offer") || dt.includes("appointment") || dt.includes("signed") || dt.includes("acceptance"))) ||
                                                                (doc.key === "resume" && (dt.includes("resume") || dt.includes("cv") || dt.includes("curriculum") || dt.includes("biodata")));
                                                        });
                                                        const existingMatch = isEditing ? existingDocuments.find((ed: any) => {
                                                            const n = `${ed.name || ""} ${ed.type || ""}`.toLowerCase();
                                                            return (
                                                                (doc.key === "aadhaar" && (n.includes("aadhaar") || n.includes("aadhar") || n.includes("uid"))) ||
                                                                (doc.key === "pan" && n.includes("pan")) ||
                                                                (doc.key === "photo" && (n.includes("photo") || n.includes("image") || n.includes("passport"))) ||
                                                                (doc.key === "passbook_cheque" && (n.includes("passbook") || n.includes("cheque") || (n.includes("bank") && !n.includes("statement")))) ||
                                                                (doc.key === "education_certificate" && (n.includes("education") || n.includes("degree") || n.includes("qualification") || n.includes("marksheet"))) ||
                                                                (doc.key === "relieving_letter" && (n.includes("relieving") || n.includes("experience"))) ||
                                                                (doc.key === "salary_slips" && (n.includes("salary") || n.includes("slip") || n.includes("payslip")) && !n.includes("statement")) ||
                                                                (doc.key === "bank_statement" && n.includes("statement")) ||
                                                                (doc.key === "signed_offer_letter" && (n.includes("offer") || n.includes("appointment") || n.includes("signed"))) ||
                                                                (doc.key === "resume" && (n.includes("resume") || n.includes("cv")))
                                                            );
                                                        }) : null;
                                                        const hasAny = !!up || !!existingMatch;
                                                        return (
                                                            <div key={doc.key} className="flex items-center justify-between p-3.5 bg-white rounded-xl border border-slate-200 text-xs shadow-xs">
                                                                <div className="min-w-0 pr-2">
                                                                    <span className="font-bold text-slate-800 truncate block">
                                                                        {idx + 1}. {doc.shortName} {doc.mandatory ? "*" : "(Optional)"}
                                                                    </span>
                                                                    {(up?.file?.name || existingMatch?.name) && (
                                                                        <span className="text-[10px] text-slate-400 font-mono truncate block">
                                                                            {up?.file?.name || existingMatch?.name}
                                                                        </span>
                                                                    )}
                                                                </div>
                                                                <span className={cn(
                                                                    "text-[9px] font-black uppercase tracking-wider px-2.5 py-1 rounded-lg shrink-0",
                                                                    hasAny ? "bg-emerald-100 text-emerald-800" : doc.mandatory ? "bg-amber-100 text-amber-800" : "bg-slate-100 text-slate-500"
                                                                )}>
                                                                    {up ? "Attached" : existingMatch ? "On File" : doc.mandatory ? "Pending" : "Not Provided"}
                                                                </span>
                                                            </div>
                                                        );
                                                    })}
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                )}
                            </CardContent>

                            <CardFooter className="px-0 pb-0 pt-10 border-t border-slate-50 flex justify-between items-center bg-transparent">
                                <Button
                                    variant="ghost"
                                    onClick={() => setCurrentStep(Math.max(0, currentStep - 1))}
                                    disabled={currentStep === 0 || submitting}
                                    className="h-12 px-8 rounded-xl gap-3 text-slate-400 hover:text-slate-900 font-black uppercase tracking-widest text-[9px] transition-all cursor-pointer"
                                >
                                    <ArrowLeft className="h-4 w-4" /> Go Back
                                </Button>
                                <div className="flex items-center gap-3">
                                    {currentStep < steps.length - 1 && formData.name && (
                                        <Button
                                            type="button"
                                            variant="outline"
                                            onClick={() => setCurrentStep(steps.length - 1)}
                                            className="h-12 px-5 rounded-xl border-indigo-200 bg-indigo-50/70 text-indigo-700 hover:bg-indigo-100 font-black uppercase tracking-widest text-[9px] transition-all flex items-center gap-2 cursor-pointer shadow-xs"
                                        >
                                            <span>Review & Finish</span>
                                            <ChevronRight className="h-3.5 w-3.5 text-indigo-500" />
                                        </Button>
                                    )}
                                    <Button
                                        onClick={() => {
                                            if (currentStep === steps.length - 1) {
                                                handleFinish();
                                            } else {
                                                handleNextStep();
                                            }
                                        }}
                                        disabled={submitting}
                                        className="h-12 px-12 rounded-xl bg-slate-900 text-white font-black uppercase tracking-[0.3em] text-[10px] shadow-2xl shadow-slate-200 hover:bg-black transition-all flex items-center gap-3 disabled:opacity-50 cursor-pointer"
                                    >
                                    {submitting ? (
                                        <>
                                            <Loader2 className="h-4 w-4 animate-spin" /> {isEditing ? "Updating..." : "Creating..."}
                                        </>
                                    ) : currentStep === steps.length - 1 ? (
                                        <>
                                            {isEditing ? "Save Changes" : "Add Employee"} <ChevronRight className="h-4 w-4" />
                                        </>
                                    ) : (
                                        <>
                                            Next Step <ChevronRight className="h-4 w-4" />
                                        </>
                                    )}
                                </Button>
                                </div>
                            </CardFooter>
                        </Card>
                            </>
                        )}
                    </>
                )}
            </div>

            {/* Req 2.1: Send Candidate Self-Onboarding Link Dialog */}
            <Dialog open={inviteDialogOpen} onOpenChange={(open) => { setInviteDialogOpen(open); if (!open) setInviteError(null); }}>
                <DialogContent className="sm:max-w-[480px] p-6 rounded-3xl bg-white border-none shadow-2xl">
                    <DialogHeader className="space-y-2 text-left">
                        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-100 text-indigo-600 mb-2">
                            <Send className="h-6 w-6 stroke-[2.5]" />
                        </div>
                        <DialogTitle className="text-xl font-black text-slate-900 tracking-tight">
                            Send Self-Onboarding Link (Req 2.1)
                        </DialogTitle>
                        <DialogDescription className="text-xs text-slate-500">
                            The candidate will receive an expiring link to fill their personal, statutory, bank details, and upload documents.
                        </DialogDescription>
                    </DialogHeader>

                    {inviteSuccessLink ? (
                        <div className="space-y-4 py-4 text-center">
                            <div className="h-12 w-12 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
                                <MailCheck className="h-6 w-6" />
                            </div>
                            <h4 className="font-black text-sm text-slate-900">Invitation Link Generated!</h4>
                            <p className="text-xs text-slate-500">
                                Link has been dispatched to <strong>{inviteForm.email}</strong>. You can also copy it directly below:
                            </p>
                            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-xs font-mono break-all text-slate-700">
                                {inviteSuccessLink}
                            </div>
                            <div className="flex gap-2">
                                <Button
                                    onClick={() => {
                                        navigator.clipboard.writeText(inviteSuccessLink);
                                        alert("Link copied to clipboard!");
                                    }}
                                    className="flex-1 bg-slate-900 text-white hover:bg-black font-black uppercase text-[10px] tracking-wider h-11 rounded-xl"
                                >
                                    <Copy className="h-4 w-4 mr-1.5" /> Copy Link
                                </Button>
                                <Button
                                    variant="outline"
                                    onClick={() => {
                                        setInviteDialogOpen(false);
                                        setInviteSuccessLink(null);
                                    }}
                                    className="h-11 px-5 rounded-xl text-xs font-bold"
                                >
                                    Close
                                </Button>
                            </div>
                        </div>
                    ) : (
                        <div className="space-y-3 py-3">
                            {inviteError && (
                                <div className="p-3.5 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-start gap-2.5">
                                    <AlertCircle className="h-4 w-4 text-red-600 shrink-0 mt-0.5" />
                                    <div className="flex-1 font-semibold leading-relaxed">
                                        {inviteError}
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => setInviteError(null)}
                                        className="text-red-400 hover:text-red-700 font-bold ml-1 text-base leading-none"
                                        aria-label="Dismiss error"
                                    >
                                        ×
                                    </button>
                                </div>
                            )}

                            <div>
                                <Label className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1 block">Candidate Full Name *</Label>
                                <Input
                                    value={inviteForm.candidate_name}
                                    onChange={(e) => setInviteForm(f => ({ ...f, candidate_name: e.target.value }))}
                                    placeholder="e.g. Anjali Verma"
                                    className="h-10 rounded-xl bg-slate-50 font-bold text-xs"
                                />
                            </div>
                            <div>
                                <Label className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1 block">Candidate Email Address *</Label>
                                <Input
                                    type="email"
                                    value={inviteForm.email}
                                    onChange={(e) => setInviteForm(f => ({ ...f, email: e.target.value }))}
                                    placeholder="anjali@example.com"
                                    className="h-10 rounded-xl bg-slate-50 text-xs"
                                />
                            </div>
                            <div>
                                <Label className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1 block">Mobile Phone Number</Label>
                                <Input
                                    value={inviteForm.phone}
                                    onChange={(e) => setInviteForm(f => ({ ...f, phone: e.target.value }))}
                                    placeholder="10-digit mobile number"
                                    className="h-10 rounded-xl bg-slate-50 text-xs"
                                />
                            </div>
                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <Label className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1 block">Company</Label>
                                    <select
                                        value={inviteForm.company_id}
                                        onChange={(e) => setInviteForm(f => ({ ...f, company_id: e.target.value }))}
                                        className="w-full h-10 rounded-xl bg-slate-50 border border-slate-200 px-3 text-xs font-bold text-slate-800 outline-none"
                                    >
                                        <option value="">Select Company</option>
                                        {companies.map(c => <option key={c.id} value={c.id}>{c.name} {c.code ? `(${c.code})` : ""}</option>)}
                                    </select>
                                </div>
                                <div>
                                    <Label className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1 block">Office Hub</Label>
                                    <select
                                        value={inviteForm.office_id}
                                        onChange={(e) => setInviteForm(f => ({ ...f, office_id: e.target.value }))}
                                        className="w-full h-10 rounded-xl bg-slate-50 border border-slate-200 px-3 text-xs font-bold text-slate-800 outline-none"
                                    >
                                        <option value="">Select Office</option>
                                        {offices.map(o => <option key={o.id} value={o.id}>{o.name}</option>)}
                                    </select>
                                </div>
                            </div>
                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <Label className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1 block">Department</Label>
                                    <Input
                                        list="invite-department-options"
                                        value={inviteForm.department}
                                        onChange={(e) => setInviteForm(f => ({ ...f, department: e.target.value }))}
                                        placeholder="e.g. Operations"
                                        className="h-10 rounded-xl bg-slate-50 text-xs font-bold"
                                    />
                                    <datalist id="invite-department-options">
                                        {departmentList.map(d => <option key={d} value={d} />)}
                                    </datalist>
                                </div>
                                <div>
                                    <Label className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1 block">Designation / Role</Label>
                                    <Input
                                        value={inviteForm.designation}
                                        onChange={(e) => setInviteForm(f => ({ ...f, designation: e.target.value }))}
                                        placeholder="e.g. Executive"
                                        className="h-10 rounded-xl bg-slate-50 text-xs font-bold"
                                    />
                                </div>
                            </div>
                        </div>
                    )}

                    {!inviteSuccessLink && (
                        <DialogFooter className="mt-4 gap-2">
                            <Button
                                variant="outline"
                                onClick={() => {
                                    setInviteDialogOpen(false);
                                    setInviteError(null);
                                }}
                                className="h-11 rounded-xl text-xs font-bold"
                            >
                                Cancel
                            </Button>
                            <Button
                                onClick={sendCandidateInvite}
                                disabled={inviteLoading || !inviteForm.candidate_name || !inviteForm.email}
                                className="bg-indigo-600 text-white hover:bg-indigo-700 font-black uppercase text-[10px] tracking-widest px-6 h-11 rounded-xl shadow-lg"
                            >
                                {inviteLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Send Link Now"}
                            </Button>
                        </DialogFooter>
                    )}
                </DialogContent>
            </Dialog>

            {/* Req 2.2: Review Candidate Submission & 1-Click Approve Dialog */}
            <Dialog open={!!reviewCandidate} onOpenChange={(open) => !open && setReviewCandidate(null)}>
                <DialogContent className="sm:max-w-[850px] max-h-[90vh] overflow-y-auto p-6 md:p-8 rounded-3xl bg-white border-none shadow-2xl">
                    <DialogHeader className="space-y-2 text-left pb-3 border-b border-slate-100">
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-3">
                                <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-600 shadow-sm">
                                    <FileCheck className="h-6 w-6 stroke-[2.5]" />
                                </div>
                                <div>
                                    <DialogTitle className="text-xl font-black text-slate-900 tracking-tight">
                                        Review & 1-Click Approve Candidate
                                    </DialogTitle>
                                    <DialogDescription className="text-xs text-slate-500">
                                        Verify candidate data, configure full compensation structure, statutory compliance (PF, ESIC, PT) & shift timings.
                                    </DialogDescription>
                                </div>
                            </div>
                        </div>
                    </DialogHeader>

                    {reviewCandidate && (
                        <div className="space-y-6 py-3">
                            {/* ── CARD 1: Candidate Verification & Documents ── */}
                            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/70 space-y-3">
                                <div className="flex items-center justify-between pb-2 border-b border-slate-200/60">
                                    <span className="text-[11px] font-black uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                                        <UserCheck className="h-4 w-4 text-emerald-600" /> Candidate Submitted Profile
                                    </span>
                                    <Badge className="bg-emerald-100 text-emerald-800 text-[9px] font-bold uppercase">
                                        Self-Submitted
                                    </Badge>
                                </div>

                                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                                    <div>
                                        <span className="text-slate-400 font-bold uppercase text-[9px] block">Full Name & Gender</span>
                                        <span className="font-black text-slate-900">{approvalOverrides.name} ({approvalOverrides.gender})</span>
                                    </div>
                                    <div>
                                        <span className="text-slate-400 font-bold uppercase text-[9px] block">Marital Status & Guardian</span>
                                        <span className="font-bold text-slate-800">
                                            {approvalOverrides.marital_status?.toUpperCase() || "UNMARRIED"} {approvalOverrides.father_or_husband_name && `• ${approvalOverrides.father_or_husband_name}`}
                                        </span>
                                    </div>
                                    <div>
                                        <span className="text-slate-400 font-bold uppercase text-[9px] block">Email & Phone</span>
                                        <span className="font-bold text-slate-800">{approvalOverrides.email} • {approvalOverrides.phone || "N/A"}</span>
                                    </div>
                                    <div>
                                        <span className="text-slate-400 font-bold uppercase text-[9px] block">Date of Birth</span>
                                        <span className="font-bold text-slate-800">DOB: {approvalOverrides.dob || "N/A"}</span>
                                    </div>
                                    <div>
                                        <span className="text-slate-400 font-bold uppercase text-[9px] block">PAN & Aadhaar</span>
                                        <span className="font-bold text-slate-800">{approvalOverrides.pan || "N/A (Optional)"} • Aadhaar: {approvalOverrides.aadhaar || "N/A"}</span>
                                    </div>
                                    <div>
                                        <span className="text-slate-400 font-bold uppercase text-[9px] block">Candidate Working Location</span>
                                        <span className="font-bold text-slate-800">{approvalOverrides.working_location || "N/A"}</span>
                                    </div>
                                    <div className="md:col-span-2">
                                        <span className="text-slate-400 font-bold uppercase text-[9px] block">Address (as per Aadhaar)</span>
                                        <span className="font-medium text-slate-700">{approvalOverrides.address || "N/A"}</span>
                                    </div>
                                    <div className="md:col-span-2">
                                        <span className="text-slate-400 font-bold uppercase text-[9px] block">Emergency Contact</span>
                                        <span className="font-bold text-slate-800">
                                            {approvalOverrides.emergencyName || "N/A"} ({approvalOverrides.emergencyRelation || "N/A"})
                                            {approvalOverrides.emergencyPhone && ` • Phone: ${approvalOverrides.emergencyPhone}`}
                                        </span>
                                    </div>
                                    {reviewCandidate.submitted_data?.account_holder_name && (
                                        <div className="md:col-span-2">
                                            <span className="text-slate-400 font-bold uppercase text-[9px] block">Bank Account Holder Name (Submitted)</span>
                                            <span className="font-bold text-slate-800">{reviewCandidate.submitted_data.account_holder_name}</span>
                                        </div>
                                    )}
                                </div>

                                {/* Uploaded Documents (Req 2.3 D - 8 Documents Support) */}
                                <div className="pt-2 border-t border-slate-200/60">
                                    <span className="text-[10px] font-black text-slate-500 uppercase tracking-wider block mb-1.5">Attached Verification Documents</span>
                                    {reviewCandidate.submitted_data?.uploaded_docs?.length > 0 ? (
                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                            {reviewCandidate.submitted_data.uploaded_docs.map((doc: any, i: number) => (
                                                <div
                                                    key={i}
                                                    className="p-2.5 bg-white rounded-xl border border-slate-200 flex items-center justify-between gap-2 shadow-xs hover:border-indigo-300 transition-all"
                                                >
                                                    <div className="flex items-center gap-2 min-w-0">
                                                        <div className="h-7 w-7 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0 font-bold">
                                                            {doc.type === "photo" ? (
                                                                <UserCheck className="h-3.5 w-3.5" />
                                                            ) : doc.type?.includes("pan") ? (
                                                                <ShieldCheck className="h-3.5 w-3.5" />
                                                            ) : doc.type?.includes("bank") ? (
                                                                <Banknote className="h-3.5 w-3.5" />
                                                            ) : doc.type?.includes("resume") ? (
                                                                <FileCheck className="h-3.5 w-3.5" />
                                                            ) : doc.type?.includes("salary") ? (
                                                                <FileSpreadsheet className="h-3.5 w-3.5" />
                                                            ) : (
                                                                <FileText className="h-3.5 w-3.5" />
                                                            )}
                                                        </div>
                                                        <div className="min-w-0">
                                                            <span className="font-bold text-slate-800 text-xs capitalize truncate block">
                                                                {doc.type.replace(/_/g, " ")}
                                                            </span>
                                                            <span className="text-[10px] text-slate-400 font-mono truncate block max-w-[140px]">
                                                                {doc.filename}
                                                            </span>
                                                        </div>
                                                    </div>
                                                    <div className="flex items-center gap-1.5 shrink-0">
                                                        <Badge className="bg-emerald-50 text-emerald-700 border border-emerald-200 text-[9px] font-bold px-1.5 py-0.5">
                                                            Attached
                                                        </Badge>
                                                        <Button
                                                            type="button"
                                                            size="sm"
                                                            variant="outline"
                                                            onClick={() => {
                                                                setImgPreviewError(false);
                                                                setPreviewDoc({
                                                                    ...doc,
                                                                    candidate_name: reviewCandidate.candidate_name || reviewCandidate.email,
                                                                    aadhaar_number: reviewCandidate.submitted_data?.aadhaar_number,
                                                                    pan_number: reviewCandidate.submitted_data?.pan_number,
                                                                    bank_account_number: reviewCandidate.submitted_data?.bank_account_number,
                                                                    bank_name: reviewCandidate.submitted_data?.bank_name,
                                                                    ifsc_code: reviewCandidate.submitted_data?.ifsc_code,
                                                                    file_url: doc.file_url || doc.file_path,
                                                                    data_url: doc.data_url?.startsWith("data:") ? doc.data_url : undefined,
                                                                });
                                                            }}
                                                            className="h-7 px-2.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border-indigo-200 font-bold text-xs flex items-center gap-1 shadow-none transition-all cursor-pointer"
                                                        >
                                                            <Eye className="h-3.5 w-3.5" />
                                                            <span>View</span>
                                                        </Button>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    ) : (
                                        <p className="text-xs text-slate-400 italic">No files attached.</p>
                                    )}
                                </div>
                            </div>

                            {/* ── CARD 2: Employment Information (Req 2.3 B) ── */}
                            <div className="space-y-3 p-4 rounded-2xl bg-white border border-slate-200 shadow-sm">
                                <span className="text-[11px] font-black uppercase tracking-wider text-indigo-700 flex items-center gap-1.5">
                                    <Briefcase className="h-4 w-4 text-indigo-600" /> 1. Employment Information
                                </span>

                                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                    <div>
                                        <Label className="text-[10px] font-bold text-slate-600 mb-1 block">Company Entity *</Label>
                                        <select
                                            value={approvalOverrides.company_id}
                                            onChange={(e) => setApprovalOverrides(a => ({ ...a, company_id: e.target.value }))}
                                            className="w-full h-10 rounded-xl bg-slate-50 border border-slate-200 px-3 text-xs font-bold text-slate-800 outline-none"
                                        >
                                            <option value="">Select Company</option>
                                            {companies.map(c => <option key={c.id} value={c.id}>{c.name} {c.code ? `(${c.code})` : ""}</option>)}
                                        </select>
                                    </div>
                                    <div>
                                        <Label className="text-[10px] font-bold text-slate-600 mb-1 block">Working Location *</Label>
                                        <select
                                            value={approvalOverrides.office_id}
                                            onChange={(e) => setApprovalOverrides(a => ({ ...a, office_id: e.target.value }))}
                                            className="w-full h-10 rounded-xl bg-slate-50 border border-slate-200 px-3 text-xs font-bold text-slate-800 outline-none"
                                        >
                                            <option value="">Select Office</option>
                                            {offices.map(o => <option key={o.id} value={o.id}>{o.name}</option>)}
                                        </select>
                                    </div>
                                </div>

                                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                    <div>
                                        <Label className="text-[10px] font-bold text-slate-600 mb-1 block">Designation *</Label>
                                        <Input
                                            value={approvalOverrides.designation}
                                            onChange={(e) => setApprovalOverrides(a => ({ ...a, designation: e.target.value }))}
                                            className="h-10 rounded-xl bg-slate-50 font-bold text-xs"
                                        />
                                    </div>
                                    <div>
                                        <Label className="text-[10px] font-bold text-slate-600 mb-1 block">Department *</Label>
                                        <Input
                                            list="approval-department-options"
                                            value={approvalOverrides.department}
                                            onChange={(e) => setApprovalOverrides(a => ({ ...a, department: e.target.value }))}
                                            className="h-10 rounded-xl bg-slate-50 font-bold text-xs"
                                        />
                                        <datalist id="approval-department-options">
                                            {departmentList.map(d => <option key={d} value={d} />)}
                                        </datalist>
                                    </div>
                                </div>

                                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                                    <div>
                                        <Label className="text-[10px] font-bold text-slate-600 mb-1 block">System Role *</Label>
                                        <select
                                            value={approvalOverrides.role}
                                            onChange={(e) => setApprovalOverrides(a => ({ ...a, role: e.target.value }))}
                                            className="w-full h-10 rounded-xl bg-slate-50 border border-slate-200 px-3 text-xs font-bold text-slate-800 outline-none"
                                        >
                                            {availableRoles.map((r) => (
                                                <option key={r.name} value={r.name}>
                                                    {r.name.replace(/_/g, " ")}
                                                </option>
                                            ))}
                                        </select>
                                    </div>
                                    <div>
                                        <Label className="text-[10px] font-bold text-slate-600 mb-1 block">HR / Reporting Manager</Label>
                                        <Input
                                            value={approvalOverrides.hr_manager}
                                            onChange={(e) => setApprovalOverrides(a => ({ ...a, hr_manager: e.target.value }))}
                                            placeholder="e.g. Rahul Sharma"
                                            className="h-10 rounded-xl bg-slate-50 font-bold text-xs"
                                        />
                                    </div>
                                    <div>
                                        <Label className="text-[10px] font-bold text-indigo-700 mb-1 flex items-center justify-between">
                                            <span>Date of Joining (HR Input) *</span>
                                            <span className="text-[9px] font-normal text-slate-400">Set by HR</span>
                                        </Label>
                                        <Input
                                            type="date"
                                            value={approvalOverrides.date_of_joining}
                                            onChange={(e) => setApprovalOverrides(a => ({ ...a, date_of_joining: e.target.value }))}
                                            className="h-10 rounded-xl bg-slate-50 font-bold text-xs border-indigo-200 focus:border-indigo-500"
                                        />
                                    </div>
                                </div>
                            </div>

                            {/* ── CARD 3: Salary & Banking Details (Editable) ── */}
                            <div className="space-y-3 p-4 rounded-2xl bg-white border border-slate-200 shadow-sm">
                                <span className="text-[11px] font-black uppercase tracking-wider text-emerald-700 flex items-center gap-1.5">
                                    <Banknote className="h-4 w-4 text-emerald-600" /> 2. Compensation & Banking
                                </span>

                                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                    <div>
                                        <Label className="text-[10px] font-bold text-emerald-700 mb-1 block">Monthly Fixed Gross CTC (₹) *</Label>
                                        <Input
                                            type="number"
                                            value={approvalOverrides.fixed_gross}
                                            onChange={(e) => setApprovalOverrides(a => ({ ...a, fixed_gross: e.target.value }))}
                                            placeholder="e.g. 45000"
                                            className="h-10 rounded-xl bg-emerald-50/60 border border-emerald-200 font-black text-xs text-emerald-900"
                                        />
                                    </div>
                                    <div>
                                        <Label className="text-[10px] font-bold text-slate-600 mb-1 block">Payment Mode</Label>
                                        <select
                                            value={approvalOverrides.paymentMode}
                                            onChange={(e) => setApprovalOverrides(a => ({ ...a, paymentMode: e.target.value }))}
                                            className="w-full h-10 rounded-xl bg-slate-50 border border-slate-200 px-3 text-xs font-bold text-slate-800 outline-none"
                                        >
                                            <option value="Bank Transfer">Bank Transfer</option>
                                            <option value="Cash">Cash</option>
                                        </select>
                                    </div>
                                </div>

                                <div className="grid grid-cols-2 md:grid-cols-5 gap-3 pt-1">
                                    <div>
                                        <Label className="text-[10px] font-bold text-emerald-700 mb-1 block">HRA (Optional)</Label>
                                        <select
                                            value={approvalOverrides.hra_applicable}
                                            onChange={(e) => setApprovalOverrides(a => ({ ...a, hra_applicable: e.target.value }))}
                                            className="w-full h-10 rounded-xl bg-emerald-50/60 border border-emerald-200 px-3 text-xs font-bold text-emerald-900 outline-none"
                                        >
                                            <option value="Yes">Enabled</option>
                                            <option value="No">Disabled</option>
                                        </select>
                                    </div>
                                    <div>
                                        <Label className="text-[10px] font-bold text-indigo-700 mb-1 block">City Type (HRA)</Label>
                                        <select
                                            value={approvalOverrides.is_metro}
                                            onChange={(e) => setApprovalOverrides(a => ({ ...a, is_metro: e.target.value }))}
                                            className="w-full h-10 rounded-xl bg-indigo-50/60 border border-indigo-200 px-3 text-xs font-bold text-indigo-900 outline-none"
                                        >
                                            <option value="No">Non-Metro (40%)</option>
                                            <option value="Yes">Metro (50%)</option>
                                        </select>
                                    </div>
                                    <div>
                                        <Label className="text-[10px] font-bold text-indigo-700 mb-1 block">Wages Category</Label>
                                        <select
                                            value={approvalOverrides.wages_category}
                                            onChange={(e) => setApprovalOverrides(a => ({ ...a, wages_category: e.target.value }))}
                                            className="w-full h-10 rounded-xl bg-indigo-50/60 border border-indigo-200 px-3 text-xs font-bold text-indigo-900 outline-none"
                                        >
                                            <option value="Unskilled">Unskilled</option>
                                            <option value="Semi-skilled">Semi-skilled</option>
                                            <option value="Skilled">Skilled</option>
                                            <option value="Highly Skilled">Highly Skilled</option>
                                        </select>
                                    </div>
                                    <div>
                                        <Label className="text-[10px] font-bold text-slate-600 mb-1 block">Performance (₹)</Label>
                                        <Input
                                            type="number"
                                            value={approvalOverrides.performance_allowance}
                                            onChange={(e) => setApprovalOverrides(a => ({ ...a, performance_allowance: e.target.value }))}
                                            placeholder="0"
                                            className="h-10 rounded-xl bg-slate-50 font-bold text-xs"
                                        />
                                    </div>
                                    <div>
                                        <Label className="text-[10px] font-bold text-slate-600 mb-1 block">Conveyance (₹)</Label>
                                        <Input
                                            type="number"
                                            value={approvalOverrides.conveyance}
                                            onChange={(e) => setApprovalOverrides(a => ({ ...a, conveyance: e.target.value }))}
                                            placeholder="0"
                                            className="h-10 rounded-xl bg-slate-50 font-bold text-xs"
                                        />
                                    </div>
                                    <div>
                                        <Label className="text-[10px] font-bold text-slate-600 mb-1 block">Medical (₹)</Label>
                                        <Input
                                            type="number"
                                            value={approvalOverrides.medical_allowance}
                                            onChange={(e) => setApprovalOverrides(a => ({ ...a, medical_allowance: e.target.value }))}
                                            placeholder="0"
                                            className="h-10 rounded-xl bg-slate-50 font-bold text-xs"
                                        />
                                    </div>
                                    <div>
                                        <Label className="text-[10px] font-bold text-slate-600 mb-1 block">Special (₹)</Label>
                                        <Input
                                            type="number"
                                            value={approvalOverrides.special_allowance}
                                            onChange={(e) => setApprovalOverrides(a => ({ ...a, special_allowance: e.target.value }))}
                                            placeholder="0"
                                            className="h-10 rounded-xl bg-slate-50 font-bold text-xs"
                                        />
                                    </div>
                                </div>

                                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                                    <div>
                                        <Label className="text-[10px] font-bold text-slate-600 mb-1 block">Bank Name</Label>
                                        <Input
                                            value={approvalOverrides.bankName}
                                            onChange={(e) => setApprovalOverrides(a => ({ ...a, bankName: e.target.value }))}
                                            placeholder="e.g. HDFC Bank"
                                            className="h-10 rounded-xl bg-slate-50 font-bold text-xs"
                                        />
                                    </div>
                                    <div>
                                        <Label className="text-[10px] font-bold text-slate-600 mb-1 block">Account Number</Label>
                                        <Input
                                            value={approvalOverrides.accountNo}
                                            onChange={(e) => setApprovalOverrides(a => ({ ...a, accountNo: e.target.value }))}
                                            placeholder="Bank account number"
                                            className="h-10 rounded-xl bg-slate-50 font-bold text-xs font-mono"
                                        />
                                    </div>
                                    <div>
                                        <Label className="text-[10px] font-bold text-slate-600 mb-1 block">IFSC Code</Label>
                                        <Input
                                            value={approvalOverrides.ifsc}
                                            onChange={(e) => setApprovalOverrides(a => ({ ...a, ifsc: e.target.value.toUpperCase() }))}
                                            placeholder="HDFC0001234"
                                            className="h-10 rounded-xl bg-slate-50 font-bold text-xs uppercase font-mono"
                                        />
                                    </div>
                                </div>
                            </div>

                            {/* ── CARD 4: Statutory & Compliance Controls (matching Direct HR Step 2) ── */}
                            <div className="space-y-3 p-4 rounded-2xl bg-white border border-slate-200 shadow-sm">
                                <span className="text-[11px] font-black uppercase tracking-wider text-blue-700 flex items-center gap-1.5">
                                    <ShieldCheck className="h-4 w-4 text-blue-600" /> 3. Statutory & Compliance Setup
                                </span>

                                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
                                    <div>
                                        <Label className="text-[10px] font-bold text-indigo-700 mb-1 block">PF Applicable</Label>
                                        <select
                                            value={approvalOverrides.pf_applicable}
                                            onChange={(e) => setApprovalOverrides(a => ({ ...a, pf_applicable: e.target.value }))}
                                            className="w-full h-10 rounded-xl bg-indigo-50/60 border border-indigo-200 px-3 text-xs font-bold text-indigo-900 outline-none"
                                        >
                                            <option value="Yes">Yes</option>
                                            <option value="No">No</option>
                                        </select>
                                    </div>
                                    <div>
                                        <Label className="text-[10px] font-bold text-indigo-700 mb-1 block">PF Ceiling Limit</Label>
                                        <select
                                            value={approvalOverrides.pf_ceiling}
                                            onChange={(e) => setApprovalOverrides(a => ({ ...a, pf_ceiling: e.target.value }))}
                                            className="w-full h-10 rounded-xl bg-indigo-50/60 border border-indigo-200 px-3 text-xs font-bold text-indigo-900 outline-none"
                                        >
                                            <option value="Yes">Yes (₹15,000 cap)</option>
                                            <option value="No">No (Actual Basic)</option>
                                        </select>
                                    </div>
                                    <div>
                                        <Label className="text-[10px] font-bold text-blue-700 mb-1 block">ESIC Applicable</Label>
                                        <select
                                            value={approvalOverrides.esic_applicable}
                                            onChange={(e) => setApprovalOverrides(a => ({ ...a, esic_applicable: e.target.value }))}
                                            className="w-full h-10 rounded-xl bg-blue-50/60 border border-blue-200 px-3 text-xs font-bold text-blue-900 outline-none"
                                        >
                                            <option value="Yes">Yes</option>
                                            <option value="No">No</option>
                                        </select>
                                    </div>
                                    <div>
                                        <Label className="text-[10px] font-bold text-indigo-700 mb-1 block">PT Applicable</Label>
                                        <select
                                            value={approvalOverrides.pt_applicable}
                                            onChange={(e) => setApprovalOverrides(a => ({ ...a, pt_applicable: e.target.value }))}
                                            className="w-full h-10 rounded-xl bg-indigo-50/60 border border-indigo-200 px-3 text-xs font-bold text-indigo-900 outline-none"
                                        >
                                            <option value="Yes">Yes</option>
                                            <option value="No">No</option>
                                        </select>
                                    </div>
                                </div>

                                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                    <div>
                                        <Label className="text-[10px] font-bold text-emerald-700 mb-1 block">PF Contribution Mode</Label>
                                        <select
                                            value={approvalOverrides.pf_contribution_mode}
                                            onChange={(e) => setApprovalOverrides(a => ({ ...a, pf_contribution_mode: e.target.value }))}
                                            className="w-full h-10 rounded-xl bg-emerald-50/50 border border-emerald-200 px-3 text-xs font-bold text-emerald-900 outline-none"
                                        >
                                            <option value="shared">Shared (Both)</option>
                                            <option value="employee_only">Employee Only</option>
                                            <option value="employer_only">Employer Only</option>
                                            <option value="none">None</option>
                                        </select>
                                    </div>
                                    <div>
                                        <Label className="text-[10px] font-bold text-blue-700 mb-1 block">ESIC Contribution Mode</Label>
                                        <select
                                            value={approvalOverrides.esic_contribution_mode}
                                            onChange={(e) => setApprovalOverrides(a => ({ ...a, esic_contribution_mode: e.target.value }))}
                                            className="w-full h-10 rounded-xl bg-blue-50/50 border border-blue-200 px-3 text-xs font-bold text-blue-900 outline-none"
                                        >
                                            <option value="shared">Shared (Both)</option>
                                            <option value="employee_only">Employee Only</option>
                                            <option value="employer_only">Employer Only</option>
                                            <option value="none">None</option>
                                        </select>
                                    </div>
                                </div>

                                <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                                    <div>
                                        <Label className="text-[10px] font-bold text-slate-600 mb-1 block">PF Number</Label>
                                        <Input
                                            value={approvalOverrides.pf_number}
                                            onChange={(e) => setApprovalOverrides(a => ({ ...a, pf_number: e.target.value.toUpperCase() }))}
                                            placeholder="PF/MP/IND/001234"
                                            className="h-10 rounded-xl bg-slate-50 font-bold text-xs uppercase"
                                        />
                                    </div>
                                    <div>
                                        <Label className="text-[10px] font-bold text-slate-600 mb-1 block">PF Employment Date</Label>
                                        <Input
                                            type="date"
                                            value={approvalOverrides.pf_employment_date}
                                            onChange={(e) => setApprovalOverrides(a => ({ ...a, pf_employment_date: e.target.value }))}
                                            className="h-10 rounded-xl bg-slate-50 font-bold text-xs"
                                        />
                                    </div>
                                    <div>
                                        <Label className="text-[10px] font-bold text-slate-600 mb-1 flex items-center gap-1">
                                            <span>UAN ID</span>
                                            <span className="text-slate-400 font-normal text-[9px]">(Optional)</span>
                                        </Label>
                                        <Input
                                            value={approvalOverrides.uan}
                                            maxLength={12}
                                            onChange={(e) => setApprovalOverrides(a => ({ ...a, uan: e.target.value.replace(/\D/g, "") }))}
                                            placeholder="12-digit UAN (Optional)"
                                            className="h-10 rounded-xl bg-slate-50 font-bold text-xs font-mono"
                                        />
                                    </div>
                                    <div>
                                        <Label className="text-[10px] font-bold text-slate-600 mb-1 block">ESIC IP / Registration Number (Optional)</Label>
                                        <Input
                                            value={approvalOverrides.esic_number}
                                            onChange={(e) => setApprovalOverrides(a => ({ ...a, esic_number: e.target.value.toUpperCase() }))}
                                            placeholder="ESIC IP Number (Optional)"
                                            className="h-10 rounded-xl bg-slate-50 font-bold text-xs"
                                        />
                                    </div>
                                </div>

                                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2 border-t border-slate-100">
                                    <div>
                                        <Label className="text-[10px] font-bold text-slate-700 mb-1 block">PAN Card Number <span className="text-slate-400 font-normal text-[9px]">(Optional)</span></Label>
                                        <Input
                                            value={approvalOverrides.pan}
                                            onChange={(e) => setApprovalOverrides(a => ({ ...a, pan: e.target.value.toUpperCase() }))}
                                            placeholder="e.g. ABCDE1234F"
                                            maxLength={10}
                                            className="h-10 rounded-xl bg-slate-50 font-bold text-xs uppercase font-mono"
                                        />
                                    </div>
                                    <div>
                                        <Label className="text-[10px] font-bold text-slate-700 mb-1 block">Aadhaar Card Number (12 Digits)</Label>
                                        <Input
                                            value={approvalOverrides.aadhaar}
                                            onChange={(e) => setApprovalOverrides(a => ({ ...a, aadhaar: e.target.value.replace(/\D/g, '').slice(0, 12) }))}
                                            placeholder="12-digit UIDAI number"
                                            maxLength={12}
                                            className="h-10 rounded-xl bg-slate-50 font-bold text-xs font-mono"
                                        />
                                    </div>
                                </div>
                            </div>

                            {/* ── CARD 5: Live Salary Preview ── */}
                            {renderApprovalSalaryPreview()}

                            {/* ── CARD 6: Shift Configuration ── */}
                            <div className="p-4 bg-amber-50/50 rounded-2xl border border-amber-200 space-y-3">
                                <span className="text-[11px] font-black uppercase tracking-wider text-amber-700 flex items-center gap-1.5">
                                    <Clock className="h-4 w-4 text-amber-600" /> 4. Shift Configuration
                                </span>
                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                    <div>
                                        <Label className="text-[10px] font-bold text-slate-600 mb-1 block">Shift Start</Label>
                                        <Input
                                            type="time"
                                            value={approvalOverrides.shift_start_time}
                                            onChange={(e) => setApprovalOverrides(a => ({ ...a, shift_start_time: e.target.value }))}
                                            className="h-10 rounded-xl bg-white font-mono text-xs font-bold"
                                        />
                                    </div>
                                    <div>
                                        <Label className="text-[10px] font-bold text-slate-600 mb-1 block">Shift End</Label>
                                        <Input
                                            type="time"
                                            value={approvalOverrides.shift_end_time}
                                            onChange={(e) => setApprovalOverrides(a => ({ ...a, shift_end_time: e.target.value }))}
                                            className="h-10 rounded-xl bg-white font-mono text-xs font-bold"
                                        />
                                    </div>
                                    <div>
                                        <Label className="text-[10px] font-bold text-slate-600 mb-1 block">Half-Day Threshold (Mins)</Label>
                                        <Input
                                            type="number"
                                            value={approvalOverrides.half_day_late_minutes}
                                            onChange={(e) => setApprovalOverrides(a => ({ ...a, half_day_late_minutes: e.target.value }))}
                                            className="h-10 rounded-xl bg-white font-mono text-xs font-bold"
                                        />
                                    </div>
                                </div>
                                <div className="pt-2 border-t border-amber-200/60">
                                    <label className="flex items-center gap-2 cursor-pointer text-xs font-bold text-slate-700 bg-white p-2.5 rounded-xl border border-amber-200">
                                        <input
                                            type="checkbox"
                                            checked={approvalOverrides.is_rotational_shift}
                                            onChange={(e) => setApprovalOverrides(a => ({ ...a, is_rotational_shift: e.target.checked }))}
                                            className="h-4 w-4 rounded text-amber-600 focus:ring-amber-500"
                                        />
                                        <span>Rotational Shift Employee (Identifies employee on rotational shift roster)</span>
                                    </label>
                                </div>
                            </div>
                        </div>
                    )}

                    <DialogFooter className="mt-4 gap-2">
                        <Button
                            variant="outline"
                            onClick={() => setReviewCandidate(null)}
                            className="h-11 rounded-xl text-xs font-bold"
                        >
                            Cancel
                        </Button>
                        <Button
                            onClick={() => reviewCandidate && approveCandidateSubmission(reviewCandidate.id)}
                            disabled={approveLoading}
                            className="bg-emerald-600 text-white hover:bg-emerald-700 font-black uppercase text-[10px] tracking-widest px-6 h-11 rounded-xl shadow-lg"
                        >
                            {approveLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : "1-Click Approve Candidate"}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* ── Document Preview Dialog (Req 2.2 Document Verification) ── */}
            <Dialog open={!!previewDoc} onOpenChange={(open) => !open && setPreviewDoc(null)}>
                <DialogContent className="sm:max-w-[760px] max-h-[90vh] overflow-y-auto p-6 rounded-3xl bg-white border-none shadow-2xl">
                    <DialogHeader className="space-y-1.5 text-left pb-3 border-b border-slate-100">
                        <div className="flex items-center justify-between gap-3">
                            <div className="flex items-center gap-2.5">
                                <div className="h-9 w-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center font-bold">
                                    {previewDoc?.type === "photo" ? (
                                        <UserCheck className="h-5 w-5" />
                                    ) : previewDoc?.type?.includes("pan") ? (
                                        <ShieldCheck className="h-5 w-5" />
                                    ) : previewDoc?.type?.includes("bank") ? (
                                        <Banknote className="h-5 w-5" />
                                    ) : (
                                        <FileText className="h-5 w-5" />
                                    )}
                                </div>
                                <div>
                                    <DialogTitle className="text-base font-black text-slate-800 tracking-tight capitalize">
                                        {previewDoc?.type?.replace(/_/g, " ")} Document Preview
                                    </DialogTitle>
                                    <DialogDescription className="text-xs text-slate-500 font-mono truncate max-w-[360px]">
                                        {previewDoc?.filename}
                                    </DialogDescription>
                                </div>
                            </div>
                            {(previewDoc?.file_url || previewDoc?.file_path || previewDoc?.data_url) && (() => {
                                const isDataUrl = Boolean(previewDoc.data_url?.startsWith("data:"));
                                const targetUrl = isDataUrl
                                    ? previewDoc.data_url!
                                    : getDocPreviewUrl(previewDoc.file_url || previewDoc.file_path || previewDoc.data_url);
                                const isBackendUpload = !isDataUrl && targetUrl.includes("/uploads/");
                                return (
                                    <div className="flex items-center gap-2">
                                        <Button
                                            type="button"
                                            size="sm"
                                            variant="outline"
                                            onClick={() => {
                                                if (isBackendUpload) {
                                                    openOrDownloadProtectedFile(`/documents/serve-upload?url=${encodeURIComponent(targetUrl)}&filename=${encodeURIComponent(previewDoc.filename)}`, getToken(), previewDoc.filename, false, targetUrl);
                                                } else {
                                                    window.open(targetUrl, "_blank");
                                                }
                                            }}
                                            className="h-8 px-3 text-xs font-bold border-slate-200 text-slate-700 hover:bg-slate-50 flex items-center gap-1.5"
                                        >
                                            <ExternalLink className="h-3.5 w-3.5" />
                                            <span>Open in Tab</span>
                                        </Button>
                                        {isBackendUpload ? (
                                            <Button
                                                type="button"
                                                size="sm"
                                                variant="outline"
                                                onClick={() => openOrDownloadProtectedFile(`/documents/serve-upload?download=1&url=${encodeURIComponent(targetUrl)}&filename=${encodeURIComponent(previewDoc.filename)}`, getToken(), previewDoc.filename, true, targetUrl)}
                                                className="inline-flex items-center gap-1.5 h-8 px-3 text-xs font-bold bg-indigo-50 text-indigo-700 hover:bg-indigo-100 rounded-lg transition-colors border border-indigo-200"
                                            >
                                                <Download className="h-3.5 w-3.5" />
                                                <span>Download</span>
                                            </Button>
                                        ) : (
                                            <a
                                                href={isDataUrl ? targetUrl : resolveBackendDownloadUrl(previewDoc.file_url || previewDoc.file_path || previewDoc.data_url, previewDoc.filename)}
                                                download={previewDoc.filename}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="inline-flex items-center gap-1.5 h-8 px-3 text-xs font-bold bg-indigo-50 text-indigo-700 hover:bg-indigo-100 rounded-lg transition-colors border border-indigo-200"
                                            >
                                                <Download className="h-3.5 w-3.5" />
                                                <span>Download</span>
                                            </a>
                                        )}
                                    </div>
                                );
                            })()}
                        </div>
                    </DialogHeader>

                    {previewDoc && (() => {
                        const resolvedDocUrl = previewDoc.data_url?.startsWith("data:")
                            ? previewDoc.data_url
                            : getDocPreviewUrl(previewDoc.file_url || previewDoc.file_path || previewDoc.data_url);
                        const isPdfDoc = Boolean(
                            previewDoc.data_url?.startsWith("data:application/pdf") ||
                            previewDoc.mime_type?.toLowerCase().includes("pdf") ||
                            resolvedDocUrl.toLowerCase().split("?")[0].endsWith(".pdf")
                        );
                        return (
                        <div className="py-4 space-y-4">
                            {/* Document Display Canvas */}
                            {resolvedDocUrl ? (
                                <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3 overflow-hidden flex items-center justify-center min-h-[360px]">
                                    {isPdfDoc ? (
                                        <iframe
                                            src={resolvedDocUrl}
                                            title={previewDoc.filename}
                                            className="w-full h-[520px] rounded-xl border border-slate-200 bg-white"
                                        />
                                    ) : imgPreviewError ? (
                                        <div className="flex flex-col items-center justify-center p-8 text-center space-y-3 bg-white rounded-xl border border-dashed border-slate-300 w-full min-h-[300px]">
                                            <div className="h-14 w-14 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center shadow-inner">
                                                <FileText className="h-7 w-7" />
                                            </div>
                                            <div className="space-y-1 max-w-[380px]">
                                                <p className="text-sm font-bold text-slate-800 break-words">{previewDoc.filename}</p>
                                                <p className="text-xs text-slate-500">
                                                    Image preview is not directly embeddable. Use the buttons below to open or download the document:
                                                </p>
                                            </div>
                                            <div className="flex items-center gap-2 pt-2">
                                                <Button
                                                    type="button"
                                                    size="sm"
                                                    onClick={() => {
                                                        if (!previewDoc.data_url?.startsWith("data:") && resolvedDocUrl.includes("/uploads/")) {
                                                            openOrDownloadProtectedFile(`/documents/serve-upload?url=${encodeURIComponent(resolvedDocUrl)}&filename=${encodeURIComponent(previewDoc.filename)}`, getToken(), previewDoc.filename, false, resolvedDocUrl);
                                                        } else {
                                                            window.open(resolvedDocUrl, "_blank");
                                                        }
                                                    }}
                                                    className="h-8 px-4 text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white flex items-center gap-1.5"
                                                >
                                                    <ExternalLink className="h-3.5 w-3.5" />
                                                    <span>Open Full File</span>
                                                </Button>
                                                {!previewDoc.data_url?.startsWith("data:") && resolvedDocUrl.includes("/uploads/") ? (
                                                    <Button
                                                        type="button"
                                                        size="sm"
                                                        variant="outline"
                                                        onClick={() => openOrDownloadProtectedFile(`/documents/serve-upload?download=1&url=${encodeURIComponent(resolvedDocUrl)}&filename=${encodeURIComponent(previewDoc.filename)}`, getToken(), previewDoc.filename, true, resolvedDocUrl)}
                                                        className="inline-flex items-center gap-1.5 h-8 px-4 text-xs font-bold bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg transition-colors border border-slate-200"
                                                    >
                                                        <Download className="h-3.5 w-3.5" />
                                                        <span>Download</span>
                                                    </Button>
                                                ) : (
                                                    <a
                                                        href={previewDoc.data_url?.startsWith("data:") ? previewDoc.data_url : resolveBackendDownloadUrl(previewDoc.file_url || previewDoc.file_path || previewDoc.data_url, previewDoc.filename)}
                                                        download={previewDoc.filename}
                                                        target="_blank"
                                                        rel="noopener noreferrer"
                                                        className="inline-flex items-center gap-1.5 h-8 px-4 text-xs font-bold bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg transition-colors border border-slate-200"
                                                    >
                                                        <Download className="h-3.5 w-3.5" />
                                                        <span>Download</span>
                                                    </a>
                                                )}
                                            </div>
                                        </div>
                                    ) : (
                                        <img
                                            src={resolvedDocUrl}
                                            alt={previewDoc.filename}
                                            onError={() => setImgPreviewError(true)}
                                            className="max-h-[500px] w-auto max-w-full object-contain rounded-xl shadow-md border border-slate-200/80 bg-white"
                                        />
                                    )}
                                </div>
                            ) : (
                                /* Fallback Document Card */
                                <div className="p-6 rounded-2xl bg-gradient-to-br from-slate-50 to-indigo-50/40 border border-slate-200 space-y-4">
                                    <div className="flex items-center justify-between">
                                        <span className="text-xs font-black uppercase tracking-wider text-indigo-700">
                                            Candidate Submission Record
                                        </span>
                                        <Badge className="bg-emerald-100 text-emerald-800 font-bold text-[10px]">
                                            Submitted & Verified
                                        </Badge>
                                    </div>
                                    <div className="grid grid-cols-2 gap-3 text-xs bg-white p-4 rounded-xl border border-slate-200">
                                        <div>
                                            <span className="text-[10px] uppercase font-bold text-slate-400 block">Candidate</span>
                                            <span className="font-bold text-slate-800">{previewDoc.candidate_name || "—"}</span>
                                        </div>
                                        <div>
                                            <span className="text-[10px] uppercase font-bold text-slate-400 block">Document Type</span>
                                            <span className="font-bold text-slate-800 capitalize">{previewDoc.type.replace(/_/g, " ")}</span>
                                        </div>
                                        <div>
                                            <span className="text-[10px] uppercase font-bold text-slate-400 block">File Name</span>
                                            <span className="font-mono text-slate-700 truncate block">{previewDoc.filename}</span>
                                        </div>
                                        <div>
                                            <span className="text-[10px] uppercase font-bold text-slate-400 block">File Size</span>
                                            <span className="font-bold text-slate-700">
                                                {previewDoc.size ? `${Math.round(previewDoc.size / 1024)} KB` : "N/A"}
                                            </span>
                                        </div>
                                        {previewDoc.aadhaar_number && previewDoc.type.includes("aadhaar") && (
                                            <div className="col-span-2 pt-2 border-t border-slate-100">
                                                <span className="text-[10px] uppercase font-bold text-slate-400 block">Declared Aadhaar Number</span>
                                                <span className="font-mono font-bold text-slate-900 tracking-wider">{previewDoc.aadhaar_number}</span>
                                            </div>
                                        )}
                                        {previewDoc.pan_number && previewDoc.type.includes("pan") && (
                                            <div className="col-span-2 pt-2 border-t border-slate-100">
                                                <span className="text-[10px] uppercase font-bold text-slate-400 block">Declared PAN Number</span>
                                                <span className="font-mono font-bold text-slate-900 tracking-wider">{previewDoc.pan_number}</span>
                                            </div>
                                        )}
                                        {previewDoc.bank_account_number && previewDoc.type.includes("bank") && (
                                            <div className="col-span-2 pt-2 border-t border-slate-100">
                                                <span className="text-[10px] uppercase font-bold text-slate-400 block">Declared Bank Account</span>
                                                <span className="font-mono font-bold text-slate-900">
                                                    {previewDoc.bank_name?.toUpperCase()} — A/C: {previewDoc.bank_account_number} (IFSC: {previewDoc.ifsc_code})
                                                </span>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            )}

                            {/* Candidate & Verification Meta */}
                            <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600">
                                <div className="flex items-center gap-2">
                                    <CheckCircle className="h-4 w-4 text-emerald-600 shrink-0" />
                                    <span>Uploaded by candidate <strong className="text-slate-800">{previewDoc.candidate_name}</strong> during self-onboarding verification.</span>
                                </div>
                                {previewDoc.size && (
                                    <span className="font-mono text-slate-500 font-bold shrink-0">
                                        {Math.round(previewDoc.size / 1024)} KB
                                    </span>
                                )}
                            </div>
                        </div>
                        );
                    })()}

                    <DialogFooter className="pt-2 border-t border-slate-100">
                        <Button
                            type="button"
                            onClick={() => setPreviewDoc(null)}
                            className="h-10 px-5 rounded-xl text-xs font-bold bg-slate-800 hover:bg-slate-900 text-white"
                        >
                            Close Preview
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </ProtectedRoute >
    );
}

export default function OnboardingPage() {
    return (
        <Suspense fallback={<div className="flex h-screen items-center justify-center bg-slate-50"><Loader2 className="h-8 w-8 animate-spin text-indigo-500" /></div>}>
            <OnboardingForm />
        </Suspense>
    );
}
