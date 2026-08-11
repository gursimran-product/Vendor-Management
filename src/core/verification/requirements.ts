// Framework-free (src/core rule): plain string unions and a plain
// shape, not Drizzle-inferred types — callers in src/server pass in
// data shaped to match, but this file never imports the ORM.
export type VendorCategory =
  | "full_package"
  | "cmt_jobwork"
  | "fabric_mill"
  | "printing_dyeing"
  | "trims_packaging"
  | "design_odm"
  | "exporter"
  | "ladies_apparel"
  | "menswear"
  | "kidswear"
  | "ethnicwear"
  | "sportswear"
  | "winterwear"
  | "leather_goods"
  | "home_textiles"
  | "industrial_safety";

export type DocumentType =
  | "gst_certificate"
  | "pan_card"
  | "coi_mca"
  | "udyam_msme"
  | "factory_license"
  | "iec_code"
  | "cancelled_cheque"
  | "address_proof"
  | "epfo_esic"
  | "itr_ack"
  | "sedex_smeta"
  | "iso_9001"
  | "other";

export interface CategoryDocumentRule {
  category: VendorCategory;
  documentType: DocumentType;
}

// ERD-VERIFICATION.md FR-VER-001, demo-light: baseline five checks
// mapped onto the document each one collects, unioned with the
// admin-configured category rules. The "declared inapplicable"
// subtraction term is out of scope for this MVP session.
const BASELINE_DOCUMENTS: DocumentType[] = ["gst_certificate", "pan_card", "cancelled_cheque", "address_proof", "epfo_esic"];

export function requiredDocuments(categories: VendorCategory[], rules: CategoryDocumentRule[]): DocumentType[] {
  const categorySet = new Set(categories);
  const result = new Set<DocumentType>(BASELINE_DOCUMENTS);
  for (const rule of rules) {
    if (categorySet.has(rule.category)) result.add(rule.documentType);
  }
  return [...result];
}

export const DOCUMENT_LABELS: Record<DocumentType, string> = {
  gst_certificate: "GST certificate",
  pan_card: "PAN card",
  coi_mca: "Certificate of Incorporation (MCA)",
  udyam_msme: "Udyam / MSME registration",
  factory_license: "Factory licence",
  iec_code: "Import Export Code (IEC)",
  cancelled_cheque: "Cancelled cheque (bank verification)",
  address_proof: "Address proof",
  epfo_esic: "EPFO / ESIC registration",
  itr_ack: "ITR acknowledgement",
  sedex_smeta: "SEDEX / SMETA certification",
  iso_9001: "ISO 9001 certification",
  other: "Other document",
};
