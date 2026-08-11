// Docs/CLAUDE.md §6.3: one canonical trust score model, summing to 100 —
// document verification /40, buyer recommendations /25, on-time
// delivery /20, platform tenure /10, dispute-free /5.
//
// Demo-light scope: only two of the five components have real signal in
// this build. "Buyer recommendations" has no screen (OI-4) and
// "on-time delivery" has no order system (OI-1's own decision text: "60%
// neutral baseline below 3 confirmations") — both render at that
// documented neutral baseline rather than inventing data. Tenure and
// dispute-free are computed from real rows (companies.createdAt,
// disputes against this vendor).

export interface TrustScoreInputs {
  requiredCheckCount: number;
  verifiedCheckCount: number;
  companyCreatedAt: Date;
  now: Date;
  disputesAgainstVendor: number;
  disputesResolvedAgainstVendor: number;
}

export interface TrustScoreComponent {
  label: string;
  score: number;
  max: number;
}

export interface TrustScoreResult {
  total: number;
  components: TrustScoreComponent[];
}

const NEUTRAL_RECOMMENDATIONS_RATIO = 0.6; // OI-4: no recommend feature built yet.
const NEUTRAL_DELIVERY_RATIO = 0.6; // OI-1: below-3-confirmations baseline.
const TENURE_MONTHS_FOR_MAX = 24; // Full 10/10 at two years on-platform.

export function computeTrustScore(input: TrustScoreInputs): TrustScoreResult {
  const docRatio = input.requiredCheckCount > 0 ? input.verifiedCheckCount / input.requiredCheckCount : 0;
  const documentVerification = Math.round(docRatio * 40);

  const buyerRecommendations = Math.round(NEUTRAL_RECOMMENDATIONS_RATIO * 25);
  const onTimeDelivery = Math.round(NEUTRAL_DELIVERY_RATIO * 20);

  const tenureMonths = Math.max(
    0,
    (input.now.getTime() - input.companyCreatedAt.getTime()) / (1000 * 60 * 60 * 24 * 30),
  );
  const platformTenure = Math.round(Math.min(1, tenureMonths / TENURE_MONTHS_FOR_MAX) * 10);

  const disputeFree =
    input.disputesAgainstVendor === 0
      ? 5
      : Math.max(0, Math.round(5 * (1 - input.disputesResolvedAgainstVendor / input.disputesAgainstVendor / 2)));

  const components: TrustScoreComponent[] = [
    { label: "Document verification", score: documentVerification, max: 40 },
    { label: "Buyer recommendations", score: buyerRecommendations, max: 25 },
    { label: "On-time delivery", score: onTimeDelivery, max: 20 },
    { label: "Platform tenure", score: platformTenure, max: 10 },
    { label: "Dispute-free record", score: disputeFree, max: 5 },
  ];

  return { total: components.reduce((sum, c) => sum + c.score, 0), components };
}
