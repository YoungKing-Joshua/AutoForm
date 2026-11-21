/**
 * Official pages linked from the guides. Read on 2026-11-21 (see docs/PROGRESS.md for what each page says):
 * - the ORC home page and its navigation (which lists the service pages below),
 * - the forms page, the sole proprietorship page and the (public) company limited by shares page were opened and read;
 *   the other service pages are linked as the ORC home page lists them but were not opened.
 * Only plain links: no script, image or font is loaded from these sites.
 */
export const OFFICIAL = {
  orcHome: { url: 'https://orc.gov.gh/', label: 'Office of the Registrar of Companies (ORC)' },
  orcForms: { url: 'https://www.orc.gov.gh/forms.php', label: 'ORC Forms & Fees: download the official forms' },
  orcSole: { url: 'https://orc.gov.gh/service-business-registration.php', label: 'ORC: Business Names / Sole Proprietorship' },
  orcCompanyShares: { url: 'https://orc.gov.gh/service-incorporation-of-company-limited-by-shares.php', label: 'ORC: Incorporation of Company Limited by Shares' },
  orcGuarantee: { url: 'https://orc.gov.gh/service-incorporation-of-company-limited-by-guarantee.php', label: 'Company limited by guarantee' },
  orcPartnership: { url: 'https://orc.gov.gh/service-incorporated-private-partnerships.php', label: 'Incorporated private partnership' },
  orcUnlimited: { url: 'https://orc.gov.gh/service-incorporation-of-company-unlimited-by-shares.php', label: 'Company unlimited by shares' },
  orcSubsidiary: { url: 'https://orc.gov.gh/service-subsidiary-business-names.php', label: 'Subsidiary business name' },
  orcExternal: { url: 'https://orc.gov.gh/service-external-company.php', label: 'External company' },
  orcProfessional: { url: 'https://orc.gov.gh/service-registration-of-professional-bodies.php', label: 'Professional body' },
  rgd: { url: 'https://rgd.gov.gh/', label: "Registrar-General's Department" },
} as const;

export type OfficialKey = keyof typeof OFFICIAL;
