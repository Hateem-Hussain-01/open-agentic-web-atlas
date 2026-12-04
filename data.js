/* Atlas data — study-abroad facts, versioned.
 * Figures marked "verified" were checked against official sources on 4 Dec 2026.
 * All other figures are indicative 2026 ranges and the UI labels them as such, with
 * an official-source link on every country so the visitor can verify before applying.
 * dataVersion is shown in the UI and in tool results.
 */
window.ATLAS_DATA = {
  dataVersion: "2026-12",
  verifiedOn: "2026-12-04",
  disclaimer: "Indicative figures for planning only. Immigration amounts, tuition and living costs change every year and vary by university and city. Always verify on the official page linked for each country before you apply or pay anything.",
  countries: [
    {
      slug: "uk",
      name: "United Kingdom",
      region: "Europe",
      language: "English",
      currency: "GBP",
      tuitionUG: { min: 11000, max: 38000, note: "International fees vary widely by university and subject; medicine and London are higher." },
      tuitionPG: { min: 12000, max: 40000, note: "Taught Master's, 1 year, international fees." },
      livingMonthly: { min: 1203, max: 1570, note: "UKVI maintenance: £1,203/month outside London, £1,570/month in London (verified GOV.UK)." },
      visaProof: { amount: 14130, unit: "9 months in London", note: "Maintenance for 9 months: £14,130 in London / £10,827 outside London, plus first-year tuition (verified GOV.UK)." },
      englishTests: ["IELTS UKVI", "PTE Academic UKVI", "TOEFL iBT"],
      englishNote: "Most universities ask IELTS 6.0-6.5 overall for undergraduate, 6.5-7.0 for postgraduate.",
      intakes: ["September (main)", "January (selected courses)"],
      workDuringStudy: "20 hours/week in term time on a Student visa (degree level).",
      postStudyWork: "Graduate visa: 2 years after a UK degree (3 years for PhD).",
      popularFields: ["Business", "Computer Science", "Engineering", "Law", "Medicine", "Data Science"],
      visaChecklist: [
        "Valid passport",
        "CAS (Confirmation of Acceptance for Studies) from your university",
        "Proof of funds: maintenance + first-year tuition (see amount above)",
        "English language test result (IELTS UKVI or equivalent)",
        "TB test certificate (required for applicants resident in Pakistan)",
        "ATAS certificate (for some science/engineering/research courses)",
        "Financial documents held for 28 consecutive days",
        "Visa application (online) + Immigration Health Surcharge + biometrics at a VAC"
      ],
      officialLinks: [
        { label: "GOV.UK Student visa", url: "https://www.gov.uk/student-visa" },
        { label: "UCAS (undergraduate applications)", url: "https://www.ucas.com" },
        { label: "British Council — Study UK", url: "https://study-uk.britishcouncil.org" }
      ],
      verified: true
    },
    {
      slug: "canada",
      name: "Canada",
      region: "North America",
      language: "English / French",
      currency: "CAD",
      tuitionUG: { min: 20000, max: 45000, note: "International undergraduate tuition varies by province and program." },
      tuitionPG: { min: 15000, max: 35000, note: "International graduate tuition; MBA and professional programs are higher." },
      livingMonthly: { min: 1954, max: 2600, note: "IRCC minimum is CAD $23,448/year for one person (from 1 Sep 2026) — about $1,954/month, before tuition and travel." },
      visaProof: { amount: 23448, unit: "per year, single applicant", note: "IRCC living-cost minimum for applications from 1 Sep 2026: CAD $23,448 (was $22,895 Jan 2025-Aug 2026). A GIC is one accepted proof, not a requirement; Student Direct Stream ended 8 Nov 2024. Tuition and travel are shown separately (verified IRCC)." },
      englishTests: ["IELTS General / Academic", "PTE Core", "TOEFL iBT", "Duolingo (some universities)"],
      englishNote: "Most universities ask IELTS 6.5 overall with no band below 6.0.",
      intakes: ["September (main)", "January", "May (selected programs)"],
      workDuringStudy: "Up to 24 hours/week off campus in term time; full time during scheduled breaks.",
      postStudyWork: "Post-Graduation Work Permit (PGWP): up to 3 years, depending on program length.",
      popularFields: ["Computer Science", "Engineering", "Business", "Health Sciences", "Data Science"],
      visaChecklist: [
        "Valid passport",
        "Letter of acceptance from a Designated Learning Institution (DLI)",
        "Proof of funds: IRCC living-cost minimum + first-year tuition + travel (see amount above)",
        "Provincial Attestation Letter (PAL), if required for your program",
        "English/French language test result",
        "Medical exam (if required) and biometrics",
        "Statement of purpose explaining your study plan and ties to home country",
        "Study permit application (online via IRCC) — checklist IMM 5829 is the document list used at the Islamabad visa office"
      ],
      officialLinks: [
        { label: "IRCC — Study in Canada", url: "https://www.canada.ca/en/immigration-refugees-citizenship/services/study-canada.html" },
        { label: "IRCC — Proof of financial support", url: "https://www.canada.ca/en/immigration-refugees-citizenship/services/study-canada/study-permit/get-documents/financial-support.html" },
        { label: "EduCanada", url: "https://www.educanada.ca" }
      ],
      verified: true
    },
    {
      slug: "germany",
      name: "Germany",
      region: "Europe",
      language: "German / English (many English-taught Master's)",
      currency: "EUR",
      tuitionUG: { min: 0, max: 3000, note: "Most public universities charge no tuition, only a semester fee (~€150-350). Baden-Württemberg charges €1,500/semester for non-EU students; private universities charge more." },
      tuitionPG: { min: 0, max: 3000, note: "Most public Master's are tuition-free; consecutive Master's at public universities usually free." },
      livingMonthly: { min: 992, max: 1200, note: "Blocked-account rate is €992/month (verified Federal Foreign Office); real costs in Munich/Hamburg run higher." },
      visaProof: { amount: 11904, unit: "per year", note: "Blocked account (Sperrkonto): €11,904 for 12 months = €992/month (verified Federal Foreign Office, 2026; unchanged into 2027)." },
      englishTests: ["IELTS Academic", "TOEFL iBT", "TestDaF / DSH (for German-taught programs)"],
      englishNote: "English-taught programs usually ask IELTS 6.0-6.5; German-taught programs need TestDaF level 4 or DSH-2.",
      intakes: ["October / Winter semester (main)", "April / Summer semester (selected programs)"],
      workDuringStudy: "140 full days or 280 half days per year on a student residence permit.",
      postStudyWork: "18-month job-seeker residence permit after graduation to find qualified work.",
      popularFields: ["Engineering", "Computer Science", "Natural Sciences", "Business", "Medicine"],
      visaChecklist: [
        "Valid passport",
        "University admission letter (or conditional admission)",
        "Blocked account with €11,904 (or scholarship / formal obligation letter)",
        "Health insurance (travel insurance for the visa, public insurance after enrolment)",
        "Language certificate (IELTS/TOEFL or TestDaF, as your program requires)",
        "APS certificate (not required for Pakistani applicants, but check your embassy's current list)",
        "Motivation letter and CV",
        "Visa application + biometrics at the German embassy/consulate"
      ],
      officialLinks: [
        { label: "Federal Foreign Office — student visa", url: "https://www.auswaertiges-amt.de/en/visa-service" },
        { label: "DAAD — Study in Germany", url: "https://www.daad.de/en/study-and-research-in-germany/" },
        { label: "MyGuide (DAAD course search)", url: "https://www.myguide.de/en/" }
      ],
      verified: true
    },
    {
      slug: "australia",
      name: "Australia",
      region: "Oceania",
      language: "English",
      currency: "AUD",
      tuitionUG: { min: 20000, max: 45000, note: "International undergraduate fees; indicative 2026 range." },
      tuitionPG: { min: 22000, max: 50000, note: "International postgraduate fees; indicative 2026 range." },
      livingMonthly: { min: 1800, max: 2600, note: "Indicative range; the Department of Home Affairs publishes a yearly living-cost requirement for the student visa — verify the current figure before applying." },
      visaProof: { amount: null, unit: "see note", note: "Indicative only: the student-visa living-cost requirement is set yearly by the Department of Home Affairs (it was AUD $29,710/year from May 2024). Check the current figure on the official page before you apply." },
      englishTests: ["IELTS Academic", "PTE Academic", "TOEFL iBT"],
      englishNote: "Most universities ask IELTS 6.5 overall with no band below 6.0; some courses ask 7.0.",
      intakes: ["February (main)", "July", "November (selected courses)"],
      workDuringStudy: "48 hours per fortnight in term time on a student visa.",
      postStudyWork: "Temporary Graduate visa (subclass 485): 2-4 years depending on qualification and location.",
      popularFields: ["Business", "Engineering", "IT", "Health", "Education"],
      visaChecklist: [
        "Valid passport",
        "Confirmation of Enrolment (CoE) from your institution",
        "Genuine Student (GS) statement",
        "Proof of funds meeting the current Home Affairs living-cost requirement + tuition + travel",
        "English language test result",
        "Overseas Student Health Cover (OSHC) for your whole stay",
        "Health examination (if required) and biometrics",
        "Student visa application (subclass 500) online via ImmiAccount"
      ],
      officialLinks: [
        { label: "Study Australia (official)", url: "https://www.studyaustralia.gov.au" },
        { label: "Home Affairs — Student visa (500)", url: "https://immi.homeaffairs.gov.au/visas/getting-a-visa/visa-listing/student-500" }
      ],
      verified: false
    },
    {
      slug: "ireland",
      name: "Ireland",
      region: "Europe",
      language: "English",
      currency: "EUR",
      tuitionUG: { min: 10000, max: 25000, note: "Non-EU undergraduate fees; indicative 2026 range. Medicine is much higher." },
      tuitionPG: { min: 10000, max: 30000, note: "Non-EU postgraduate fees; indicative 2026 range." },
      livingMonthly: { min: 1000, max: 1400, note: "Indicative range; Dublin is the most expensive city." },
      visaProof: { amount: null, unit: "see note", note: "Indicative only: Ireland's student-visa finances requirement is published by Immigration Service Delivery and has been €10,000 per year of study in recent guidance. Verify the current figure on the official page before you apply." },
      englishTests: ["IELTS Academic", "TOEFL iBT", "PTE Academic", "Duolingo (some institutions)"],
      englishNote: "Most institutions ask IELTS 6.0-6.5 overall.",
      intakes: ["September (main)", "January (selected programs)"],
      workDuringStudy: "20 hours/week in term time, 40 hours/week in holidays (Stamp 2).",
      postStudyWork: "Third Level Graduate Programme: 12 months (24 months for Master's/PhD graduates since 2024 changes — verify current rules).",
      popularFields: ["Computer Science", "Business", "Engineering", "Pharmaceutical Sciences", "Data Science"],
      visaChecklist: [
        "Valid passport",
        "Letter of acceptance from a recognised Irish institution + proof of fee payment",
        "Proof of funds meeting the current Immigration Service Delivery requirement",
        "English language test result",
        "Private medical insurance",
        "Evidence of academic ability and study history",
        "Statement explaining your study plan and intent to return home",
        "Study visa application (online) + biometrics at a VFS centre"
      ],
      officialLinks: [
        { label: "Education in Ireland (official)", url: "https://www.educationinireland.com" },
        { label: "Irish Immigration — Study visa", url: "https://www.irishimmigration.ie/coming-to-study-in-ireland/" }
      ],
      verified: false
    },
    {
      slug: "netherlands",
      name: "Netherlands",
      region: "Europe",
      language: "Dutch / English (many English-taught programs)",
      currency: "EUR",
      tuitionUG: { min: 6000, max: 15000, note: "Non-EU undergraduate fees at research universities; indicative 2026 range." },
      tuitionPG: { min: 8000, max: 20000, note: "Non-EU postgraduate fees; indicative 2026 range." },
      livingMonthly: { min: 900, max: 1300, note: "Indicative range; Amsterdam and Utrecht are the most expensive." },
      visaProof: { amount: null, unit: "see note", note: "Indicative only: the IND publishes a yearly minimum monthly amount for the study residence permit (around €1,000+/month in recent years). Your university confirms the exact figure when it applies for your permit — verify with them." },
      englishTests: ["IELTS Academic", "TOEFL iBT", "Cambridge English"],
      englishNote: "Most programs ask IELTS 6.0-6.5 overall.",
      intakes: ["September (main)", "February (selected programs)"],
      workDuringStudy: "16 hours/week with a work permit (TWV), or full time in June-August.",
      postStudyWork: "Orientation year (zoekjaar) residence permit: 12 months to find work after graduation.",
      popularFields: ["Engineering", "Business", "Computer Science", "Agriculture", "Design"],
      visaChecklist: [
        "Valid passport",
        "Admission letter from a recognised Dutch institution (they apply for your permit)",
        "Proof of funds meeting the current IND monthly requirement",
        "English language test result",
        "Health insurance (arrange before arrival)",
        "TB test (required for some nationalities, including Pakistan — check the IND list)",
        "MVV (entry visa) if required, then collect your residence permit after arrival"
      ],
      officialLinks: [
        { label: "Study in NL (official)", url: "https://www.studyinnl.org" },
        { label: "IND — Study residence permit", url: "https://ind.nl/en/study" }
      ],
      verified: false
    }
  ],
  scholarships: [
    {
      id: "chevening",
      name: "Chevening Scholarship",
      countries: ["uk"],
      levels: ["masters"],
      fields: ["any"],
      coverage: "Fully funded: tuition, monthly stipend, travel, visa costs — 1-year Master's in the UK.",
      deadline: "Usually November each year (check the site for the current cycle).",
      link: "https://www.chevening.org",
      note: "For future leaders; needs 2 years' work experience and a return to Pakistan for 2 years after study."
    },
    {
      id: "commonwealth-masters",
      name: "Commonwealth Master's Scholarships",
      countries: ["uk"],
      levels: ["masters"],
      fields: ["any"],
      coverage: "Fully funded Master's in the UK for citizens of Commonwealth countries including Pakistan.",
      deadline: "Usually October each year.",
      link: "https://cscuk.fcdo.gov.uk",
      note: "Apply through the CSC portal; development impact of your study matters."
    },
    {
      id: "daad-epos",
      name: "DAAD EPOS Scholarships",
      countries: ["germany"],
      levels: ["masters", "phd"],
      fields: ["development-related"],
      coverage: "Fully funded development-related postgraduate courses in Germany (tuition, stipend, travel, insurance).",
      deadline: "Course-dependent; usually August-October for the following year.",
      link: "https://www.daad.de/en/",
      note: "Needs at least 2 years' relevant work experience after your first degree."
    },
    {
      id: "erasmus-mundus",
      name: "Erasmus Mundus Joint Masters",
      countries: ["uk", "germany", "ireland", "netherlands"],
      levels: ["masters"],
      fields: ["any"],
      coverage: "Fully funded joint Master's across 2-4 European universities (tuition, travel, living allowance).",
      deadline: "Usually October-January for the following autumn.",
      link: "https://erasmus-plus.ec.europa.eu",
      note: "One application per program; you study in at least two countries."
    },
    {
      id: "australia-awards",
      name: "Australia Awards Scholarships",
      countries: ["australia"],
      levels: ["bachelors", "masters", "phd"],
      fields: ["any"],
      coverage: "Fully funded study in Australia for partner-country citizens including Pakistan (tuition, living, travel, health cover).",
      deadline: "Usually April each year.",
      link: "https://australiaawards.gov.au",
      note: "Apply through the Australia Awards Pakistan channel; return-home requirement applies."
    },
    {
      id: "fulbright",
      name: "Fulbright Foreign Student Program (USEFP)",
      countries: ["usa"],
      levels: ["masters", "phd"],
      fields: ["any"],
      coverage: "Fully funded Master's/PhD in the USA (tuition, living, travel, health insurance).",
      deadline: "Usually February each year (USEFP Pakistan).",
      link: "https://fulbright.org",
      note: "Pakistan applications run through USEFP (usefp.org). The USA is not in the country dataset yet — ask the planner about it and it will say so plainly."
    },
    {
      id: "mext",
      name: "MEXT Scholarship (Japan)",
      countries: ["japan"],
      levels: ["bachelors", "masters", "phd"],
      fields: ["any"],
      coverage: "Fully funded study in Japan (tuition, stipend, travel).",
      deadline: "Usually May-June each year (embassy recommendation route).",
      link: "https://www.studyinjapan.go.jp/en/",
      note: "Japan is not in the country dataset yet — the planner says so plainly and still shows this scholarship."
    },
    {
      id: "turkiye-burslari",
      name: "Türkiye Burslari Scholarships",
      countries: ["turkiye"],
      levels: ["bachelors", "masters", "phd"],
      fields: ["any"],
      coverage: "Fully funded study in Türkiye (tuition, stipend, housing, health insurance, travel).",
      deadline: "Usually January-February each year.",
      link: "https://www.turkiyeburslari.gov.tr",
      note: "Türkiye is not in the country dataset yet — the planner says so plainly and still shows this scholarship."
    },
    {
      id: "hec-pakistan",
      name: "HEC Pakistan Overseas Scholarships",
      countries: ["uk", "canada", "germany", "australia"],
      levels: ["masters", "phd"],
      fields: ["any"],
      coverage: "HEC-funded overseas scholarships for Pakistani students (varies by scheme; check the current call).",
      deadline: "Scheme-dependent — check hec.gov.pk for open calls.",
      link: "https://www.hec.gov.pk",
      note: "Includes faculty-development and need/merit schemes; always check the current advertisement."
    },
    {
      id: "saltire",
      name: "Scotland's Saltire Scholarships",
      countries: ["uk"],
      levels: ["masters"],
      fields: ["science", "technology", "creative industries", "healthcare", "renewable energy"],
      coverage: "£8,000 towards tuition for a 1-year Master's in Scotland.",
      deadline: "Usually May each year.",
      link: "https://www.studyinscotland.org",
      note: "For students from Pakistan, India, China, Japan, Canada, USA and others; partial funding, not full."
    },
    {
      id: "goi-ies",
      name: "Government of Ireland International Education Scholarship",
      countries: ["ireland"],
      levels: ["masters", "phd"],
      fields: ["any"],
      coverage: "€10,000 stipend + full tuition waiver for 1 year of Master's/PhD in Ireland.",
      deadline: "Usually March each year.",
      link: "https://www.educationinireland.com",
      note: "Highly competitive; apply through the Higher Education Authority portal."
    }
  ],
  fx: {
    provider: "exchangerate-api.com free endpoint (api.exchangerate-api.com/v4/latest) — no key, CORS-open, includes PKR",
    fallbackNote: "If the live rate cannot be fetched, budgets are shown in the original currency only."
  }
};
