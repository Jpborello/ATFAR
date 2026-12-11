export type UserRole = 'admin' | 'pharmacy_owner' | 'employee';

export interface UserProfile {
  id: string;
  email: string;
  role: UserRole | null;
  full_name: string | null;
  phone?: string | null;
  seen_tutorial?: boolean;
  created_at?: string;
}

export interface Pharmacy {
  id: string;
  name?: string;
  nombre_fantasia?: string;
  razon_social?: string;
  cuit?: string;
  address?: string;
  declared_addresses?: string;
  latitude?: number | null;
  longitude?: number | null;
  whatsapp?: string | null;
  phone_alt?: string | null;
  registered?: boolean;
  owner_id?: string | null;
  has_debt?: boolean;
  debt_override_until?: string | null;
  resp_name?: string | null;
  resp_email?: string | null;
  resp_phone?: string | null;
  resp_alt_email?: string | null;
  hr_name?: string | null;
  hr_role?: string | null;
  hr_email?: string | null;
  hr_phone?: string | null;
  hr_alt_email?: string | null;
  created_at?: string;
}

export interface Employee {
  id: string;
  pharmacy_id?: string;
  full_name?: string;
  fullName?: string;
  cuil: string;
  category: string;
  entry_date?: string;
  entryDate?: string;
  weekly_hours?: number;
  weeklyHours?: number;
  active?: boolean;
  is_affiliate?: boolean;
  isAffiliate?: boolean;
  receipt_url?: string;
  receiptUrl?: string;
  receipt_date?: string;
  receiptDate?: string;
  custom_salary?: number | null;
  customSalary?: number | null;
  custom_no_rem?: number | null;
  customNoRem?: number | null;
  pharmacist_license?: string | null;
  pharmacistLicense?: string | null;
  job_reserve_since?: string | null;
  jobReserveSince?: string | null;
  created_at?: string;
}

export interface Payment {
  id: string;
  pharmacy_id: string;
  invoice_number?: string;
  period: string;
  amount: number;
  status: 'pagado' | 'impago' | 'en_revision';
  due_date?: string;
  pay_date?: string;
  transaction_code?: string;
  receipt_url?: string | null;
  payment_provider?: 'transfer' | 'plus_pagos' | null;
  external_reference?: string | null;
  checkout_url?: string | null;
  ddjj_url?: string | null;
  ddjj_detail?: DdjjDetail | null;
  ddjj_observations?: string | null;
  /** Quién y cuándo dio el pago por bueno (lo completa un trigger). */
  approved_at?: string | null;
  approved_by?: string | null;
  approved_by_name?: string | null;
  created_at?: string;
}

/** Foto de la liquidación de una DDJJ al momento de presentarla. */
export interface DdjjDetail {
  scaleIsOfficial: boolean;
  totals: { remunerative: number; nonRemunerative: number; aporte: number };
  employees: {
    fullName: string;
    cuil: string;
    category: string;
    pharmacistLicense?: string | null;
    promoted: boolean;
    isAffiliate?: boolean;
    hours?: number;
    isPartTime?: boolean;
    seniorityYears: number;
    seniorityPct: number;
    isCustomSalary: boolean;
    onJobReserve: boolean;
    jobReserveSince: string | null;
    remunerative: number;
    nonRemunerative: number;
    aporte: number;
  }[];
}

export interface BenefitRequestChild {
  fullName: string;
  dni?: string;
  age: string;
  schoolLevel: string;
  dniUrl?: string;
  certificateUrl?: string;
}

export interface BenefitRequestMetadata {
  affiliate_name?: string;
  affiliate_dni?: string;
  affiliate_cuil?: string;
  affiliate_email?: string;
  affiliate_phone?: string;
  pharmacy_name?: string;
  pharmacy_locality?: string;
  pharmacy_address?: string;
  pharmacy_cuit?: string;
  children?: BenefitRequestChild[];
}

export interface BenefitRequest {
  id: string;
  employee_id?: string;
  benefit_type: string;
  status: 'pending' | 'approved' | 'rejected' | 'delivered';
  attachment_url?: string;
  metadata?: BenefitRequestMetadata;
  created_at?: string;
}

export interface JobApplication {
  id: string;
  full_name: string;
  email: string;
  phone: string;
  position: string;
  message?: string;
  cv_url: string;
  created_at?: string;
}

export interface SalaryScale {
  id: string;
  category: string;
  base_salary?: number;
  basic?: number;
  non_remunerative?: number;
  no_rem?: number;
  is_additional?: boolean;
  period?: string;
  effective_date?: string;
  created_at?: string;
}

export interface Announcement {
  id: string;
  title: string;
  summary: string;
  content: string;
  category: 'Gremiales' | 'Beneficios' | 'Capacitación' | 'Institucional';
  visibility: 'public' | 'pharmacy';
  image_url?: string;
  created_at?: string;
}
