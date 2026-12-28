/**
 * SEMS — Suryadhi Education Management System
 * Brand Configuration File
 *
 * ⚡ IMPORTANT: This is the SINGLE SOURCE OF TRUTH for all branding.
 * Edit values here and the entire application updates automatically.
 * No other files should hard-code brand names.
 */

// ─── Logo asset imports ───────────────────────────────────────────────────────
// Main Brand Logo — Suryadhi Learning Private Limited
import suryadhiMainLogo from '@/assets/logos/suryadhi-main.png';
import suryadhiLearningLogo from '@/assets/logos/suryadhi-learning.png';
import suryadhiLearningDarkLogo from '@/assets/logos/suryadhi-learning-dark.png';
// Sub-Brand 1 — Sunoya Kids (SUNOIAKIDS PRE-SCHOOL logo)
import unixGlobalPreschoolLogo from '@/assets/logos/unix-global-preschool.jpg';
// Sub-Brand 2 — SUNOIA WORLD PRE-SCHOOL
import utopiaWorldPreschoolLogo from '@/assets/logos/utopia-world-preschool.png';
// Sub-Brand 3 — SUNOIA GLOBAL SCHOOL
import utopiaGlobalSchoolLogo from '@/assets/logos/sunoia-global-school.jpg';

// ─── Brand Config ─────────────────────────────────────────────────────────────
export const BRAND = {
  /** Short system name displayed on login, sidebar, header badge */
  systemAbbr: 'SEMS',

  /** Full system name */
  systemName: 'Suryadhi Education Management System',

  /** Login page sub-tagline */
  systemTagline: 'SEMS — Suryadhi Education Management System',

  /** Parent company legal name */
  companyName: 'Suryadhi Learning Pvt. Ltd.',

  /** Short company reference */
  companyShort: 'Suryadhi',

  /** Suryadhi Group umbrella name */
  groupName: 'Suryadhi Group',

  /** Default franchise details */
  franchiseCode: 'SNK-Dhule-Deopur',
  franchiseName: 'SNK - Dhule - Deopur',

  /** System version tag shown in sidebar */
  version: 'SEMS v2.0',

  /** Copyright footer line */
  copyright: '© 2026 Suryadhi Learning Pvt. Ltd.',

  /** White-label powered-by footer */
  poweredBy: 'Powered by SEMS — Suryadhi Learning Pvt. Ltd.',

  /** Tagline */
  tagline: 'Meditate · Innovate · Educate',

  // ─── Main Logo ──────────────────────────────────────────────────────────────
  /** Main circular/icon brand mark */
  iconSrc: suryadhiLearningLogo,

  /** Main full brand logo: SURYADHI LEARNING PRIVATE LIMITED */
  logoSrc: suryadhiLearningLogo,

  /** Publications / Meditate Innovate Educate mark */
  publicationsLogoSrc: suryadhiMainLogo,

  /** Tagline wordmark */
  taglineLogoSrc: suryadhiMainLogo,

  /** SEMS badge logo */
  semsBadgeSrc: suryadhiLearningLogo,

  // ─── 3 Sub-Brands + Mother Company ──────────────────────────────────────────
  subBrands: [
    {
      id: 'UNIX',
      name: 'SUNOIAKIDS PRE-SCHOOL',
      shortName: 'SUNOIAKIDS',
      fullName: 'SUNOIAKIDS PRE-SCHOOL',
      desc: 'Pre-School & Early Childhood Center',
      code: 'SNK',
      color: 'blue',
      logoSrc: unixGlobalPreschoolLogo,
    },
    {
      id: 'UTOPIA_WORLD',
      name: 'SUNOIA WORLD PRE-SCHOOL',
      shortName: 'SUNOIA WORLD',
      fullName: 'SUNOIA WORLD PRE-SCHOOL',
      desc: 'World Pre-School & Day Care Network',
      code: 'SWS',
      color: 'teal',
      logoSrc: utopiaWorldPreschoolLogo,
    },
    {
      id: 'UTOPIA_GLOBAL',
      name: 'SUNOIA GLOBAL SCHOOL',
      shortName: 'SUNOIA GLOBAL',
      fullName: 'SUNOIA GLOBAL SCHOOL',
      desc: 'K-12 & Global Foundation School',
      code: 'SGS',
      color: 'indigo',
      logoSrc: utopiaGlobalSchoolLogo,
    },
  ],

  // ─── Applications / Sub-Brand Portals ──────────────────────────────────────
  portals: [
    {
      name: 'SUNOIAKIDS PRE-SCHOOL',
      fullName: 'SUNOIAKIDS PRE-SCHOOL',
      desc: 'Pre-School Franchise & Fee Management',
      color: 'blue',
      logoSrc: unixGlobalPreschoolLogo,
    },
    {
      name: 'SUNOIA WORLD PRE-SCHOOL',
      fullName: 'SUNOIA WORLD PRE-SCHOOL',
      desc: 'World Pre-School Network & Admissions',
      color: 'teal',
      logoSrc: utopiaWorldPreschoolLogo,
    },
    {
      name: 'SUNOIA GLOBAL SCHOOL',
      fullName: 'SUNOIA GLOBAL SCHOOL',
      desc: 'K-12 Foundation & Master Operations',
      color: 'indigo',
      logoSrc: utopiaGlobalSchoolLogo,
    },
    {
      name: 'SURYADHI TRINITY ECOSYSTEM',
      fullName: 'SURYADHI TRINITY ECOSYSTEM',
      desc: 'Mother Company, Publications & Master Operations',
      color: 'amber',
      logoSrc: suryadhiLearningLogo,
    },
  ],

  // ─── Verticals (for reference in reports, documents) ────────────────────────
  verticals: [
    {
      id: 'UNIX',
      code: 'SNK',
      franchiseCenter: 'SNK-Dhule-Deopur',
      franchiseDisplay: 'SNK - Dhule - Deopur',
      name: 'SUNOIAKIDS PRE-SCHOOL',
      systemTitle: 'SUNOIAKIDS PRE-SCHOOL MANAGEMENT SYSTEM',
      short: 'SNK',
      type: 'Franchise Pre-School',
      logoSrc: unixGlobalPreschoolLogo,
    },
    {
      id: 'UTOPIA_WORLD',
      code: 'SWS',
      franchiseCenter: 'SWS-Dhule-Deopur',
      franchiseDisplay: 'SWS - Dhule - Deopur',
      name: 'SUNOIA WORLD PRE-SCHOOL',
      systemTitle: 'SUNOIA WORLD PRE-SCHOOL MANAGEMENT SYSTEM',
      short: 'SWS',
      type: 'Premium Pre-School Chain',
      logoSrc: utopiaWorldPreschoolLogo,
    },
    {
      id: 'UTOPIA_GLOBAL',
      code: 'SGS',
      franchiseCenter: 'SGS-Dhule-Deopur',
      franchiseDisplay: 'SGS - Dhule - Deopur',
      name: 'SUNOIA GLOBAL SCHOOL',
      systemTitle: 'SUNOIA GLOBAL SCHOOL MANAGEMENT SYSTEM',
      short: 'SGS',
      type: 'K-12 School Chain',
      logoSrc: utopiaGlobalSchoolLogo,
    },
    {
      id: 'SEMS',
      code: 'STE',
      franchiseCenter: 'STE-Dhule-Deopur',
      franchiseDisplay: 'STE - Dhule - Deopur',
      name: 'SURYADHI TRINITY ECOSYSTEM',
      systemTitle: 'SURYADHI TRINITY ECOSYSTEM MANAGEMENT SYSTEM',
      short: 'STE',
      type: 'Mother Company & Ecosystem',
      logoSrc: suryadhiLearningLogo,
      logoDarkSrc: suryadhiLearningDarkLogo,
    },
  ],

  // ─── App / Parent App references ────────────────────────────────────────────
  parentApp: 'SEMS Parent App',
  parentAppFull: 'SEMS Parent Mobile Application',

  // ─── HQ reference (used in purchase orders, invoices) ───────────────────────
  hqName: 'Suryadhi Learning Pvt. Ltd. — HQ',
} as const;

export type PortalName = (typeof BRAND.portals)[number]['name'];
export type VerticalId = (typeof BRAND.verticals)[number]['id'];
export type SubBrand = (typeof BRAND.subBrands)[number];
export type BrandVertical = (typeof BRAND.verticals)[number];

export function getActiveVertical(brandId?: string | null): BrandVertical {
  const id =
    brandId ||
    (typeof window !== 'undefined' ? localStorage.getItem('activeBrandId') : null) ||
    'UNIX';
  return BRAND.verticals.find((v) => v.id === id || v.code === id) || BRAND.verticals[0];
}
