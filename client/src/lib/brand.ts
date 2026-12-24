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
// Sub-Brand 1 — Sunoya Kids (SUNOIAKIDS PRE-SCHOOL logo)
import unixGlobalPreschoolLogo from '@/assets/logos/unix-global-preschool.jpg';
// Sub-Brand 2 — Sunoya Preschool / Sunoya World School
import utopiaWorldPreschoolLogo from '@/assets/logos/utopia-world-preschool.png';
// Sub-Brand 3 — Sunoya School
import utopiaGlobalSchoolLogo from '@/assets/logos/utopia-global-school.png';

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
      name: 'Sunoya Kids',
      shortName: 'Sunoya Kids',
      fullName: 'Sunoya Kids Pre-School',
      desc: 'Pre-School & Early Childhood Center',
      code: 'SNK',
      color: 'blue',
      logoSrc: unixGlobalPreschoolLogo,
    },
    {
      id: 'UTOPIA_WORLD',
      name: 'Sunoya Preschool / Sunoya World School',
      shortName: 'Sunoya World',
      fullName: 'Sunoya Preschool / Sunoya World School',
      desc: 'World Pre-School & Day Care Network',
      code: 'SWS',
      color: 'teal',
      logoSrc: utopiaWorldPreschoolLogo,
    },
    {
      id: 'UTOPIA_GLOBAL',
      name: 'Sunoya School',
      shortName: 'Sunoya School',
      fullName: 'Sunoya School',
      desc: 'K-12 & Global Foundation School',
      code: 'SNS',
      color: 'indigo',
      logoSrc: utopiaGlobalSchoolLogo,
    },
  ],

  // ─── Applications / Sub-Brand Portals ──────────────────────────────────────
  portals: [
    {
      name: 'Sunoya Kids',
      fullName: 'Sunoya Kids Pre-School',
      desc: 'Pre-School Franchise & Fee Management',
      color: 'blue',
      logoSrc: unixGlobalPreschoolLogo,
    },
    {
      name: 'Sunoya Preschool / Sunoya World School',
      fullName: 'Sunoya Preschool / Sunoya World School',
      desc: 'World Pre-School Network & Admissions',
      color: 'teal',
      logoSrc: utopiaWorldPreschoolLogo,
    },
    {
      name: 'Sunoya School',
      fullName: 'Sunoya School',
      desc: 'K-12 Foundation & Master Operations',
      color: 'indigo',
      logoSrc: utopiaGlobalSchoolLogo,
    },
    {
      name: 'Suryadhi Learning Pvt. Ltd.',
      fullName: 'Suryadhi Learning Pvt. Ltd. (Mother Company & Publications)',
      desc: 'Mother Company, Publications & Master Operations',
      color: 'amber',
      logoSrc: suryadhiLearningLogo,
    },
  ],

  // ─── Verticals (for reference in reports, documents) ────────────────────────
  verticals: [
    {
      id: 'UNIX',
      name: 'Sunoya Kids',
      short: 'Sunoya Kids',
      type: 'Franchise Pre-School',
      logoSrc: unixGlobalPreschoolLogo,
    },
    {
      id: 'UTOPIA_WORLD',
      name: 'Sunoya Preschool / Sunoya World School',
      short: 'Sunoya World',
      type: 'Premium Pre-School Chain',
      logoSrc: utopiaWorldPreschoolLogo,
    },
    {
      id: 'UTOPIA_GLOBAL',
      name: 'Sunoya School',
      short: 'Sunoya School',
      type: 'K-12 School Chain',
      logoSrc: utopiaGlobalSchoolLogo,
    },
    {
      id: 'SEMS',
      name: 'Suryadhi Learning Pvt. Ltd.',
      short: 'Suryadhi Learning',
      type: 'Mother Company & Publications',
      logoSrc: suryadhiLearningLogo,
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
