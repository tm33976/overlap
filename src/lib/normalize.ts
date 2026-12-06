// Canonical ids for schools, employers, skills, sectors and places, so a CV
// that says "IIT-B" and a founder record that says "Indian Institute of
// Technology Bombay" meet on the same key.

export type SchoolInfo = { id: string; name: string; group: string | null; city: string | null };

type SchoolDef = [id: string, name: string, group: string | null, city: string | null, aliases: RegExp];

const SCHOOLS: SchoolDef[] = [
  ["iit-bombay", "IIT Bombay", "IIT", "Mumbai", /\b(iit[\s-]*(bombay|b\b|mumbai)|iitb\b|indian institute of technology,?\s*(bombay|mumbai))/i],
  ["iit-delhi", "IIT Delhi", "IIT", "Delhi", /\b(iit[\s-]*(delhi|d\b)|iitd\b|indian institute of technology,?\s*delhi)/i],
  ["iit-madras", "IIT Madras", "IIT", "Chennai", /\b(iit[\s-]*(madras|m\b|chennai)|iitm\b|indian institute of technology,?\s*(madras|chennai))/i],
  ["iit-kanpur", "IIT Kanpur", "IIT", "Kanpur", /\b(iit[\s-]*(kanpur|k\b)|iitk\b|indian institute of technology,?\s*kanpur)/i],
  ["iit-kharagpur", "IIT Kharagpur", "IIT", "Kharagpur", /\b(iit[\s-]*(kharagpur|kgp)|iitkgp\b|indian institute of technology,?\s*kharagpur)/i],
  ["iit-roorkee", "IIT Roorkee", "IIT", "Roorkee", /\b(iit[\s-]*(roorkee|r\b)|iitr\b|indian institute of technology,?\s*roorkee|university of roorkee)/i],
  ["iit-guwahati", "IIT Guwahati", "IIT", "Guwahati", /\b(iit[\s-]*(guwahati|g\b)|iitg\b|indian institute of technology,?\s*guwahati)/i],
  ["iit-hyderabad", "IIT Hyderabad", "IIT", "Hyderabad", /\b(iit[\s-]*hyderabad|iith\b|indian institute of technology,?\s*hyderabad)/i],
  ["iit-bhu", "IIT (BHU) Varanasi", "IIT", "Varanasi", /\b(iit[\s-]*\(?bhu\)?|iit[\s-]*varanasi|indian institute of technology,?\s*\(?bhu\)?|institute of technology,?\s*banaras hindu university|it[\s-]*bhu)/i],
  ["iit-ism", "IIT (ISM) Dhanbad", "IIT", "Dhanbad", /\b(iit[\s-]*\(?ism\)?|ism dhanbad|indian school of mines|iit dhanbad)/i],
  ["iit-indore", "IIT Indore", "IIT", "Indore", /\b(iit[\s-]*indore|indian institute of technology,?\s*indore)/i],
  ["iit-ropar", "IIT Ropar", "IIT", "Rupnagar", /\b(iit[\s-]*(ropar|rupnagar)|indian institute of technology,?\s*(ropar|rupnagar))/i],
  ["iit-gandhinagar", "IIT Gandhinagar", "IIT", "Gandhinagar", /\b(iit[\s-]*gandhinagar|indian institute of technology,?\s*gandhinagar)/i],
  ["iit-patna", "IIT Patna", "IIT", "Patna", /\b(iit[\s-]*patna|indian institute of technology,?\s*patna)/i],
  ["iit-mandi", "IIT Mandi", "IIT", "Mandi", /\b(iit[\s-]*mandi|indian institute of technology,?\s*mandi)/i],
  ["iit-jodhpur", "IIT Jodhpur", "IIT", "Jodhpur", /\b(iit[\s-]*jodhpur|indian institute of technology,?\s*jodhpur)/i],
  ["iit-bhubaneswar", "IIT Bhubaneswar", "IIT", "Bhubaneswar", /\b(iit[\s-]*bhubaneswar|indian institute of technology,?\s*bhubaneswar)/i],
  ["bits-pilani", "BITS Pilani", "BITS", "Pilani", /(\bBITS\b|\b[Bb][Ii][Tt][Ss][\s,-]+([Pp]ilani|[Gg]oa|[Hh]yderabad)\b|[Bb]irla [Ii]nstitute of [Tt]echnology (and|&) [Ss]cience)/],
  ["iiit-hyderabad", "IIIT Hyderabad", "IIIT", "Hyderabad", /\b(iiit[\s-]*(hyderabad|h\b)|iiith\b|international institute of information technology,?\s*hyderabad)/i],
  ["iiit-delhi", "IIIT Delhi", "IIIT", "Delhi", /\b(iiit[\s-]*(delhi|d\b)|iiitd\b|indraprastha institute of information technology)/i],
  ["iiit-bangalore", "IIIT Bangalore", "IIIT", "Bengaluru", /\b(iiit[\s-]*(bangalore|bengaluru|b\b)|iiitb\b|international institute of information technology,?\s*(bangalore|bengaluru))/i],
  ["iiit-allahabad", "IIIT Allahabad", "IIIT", "Prayagraj", /\b(iiit[\s-]*(allahabad|prayagraj|a\b)|indian institute of information technology,?\s*allahabad)/i],
  ["nit-trichy", "NIT Trichy", "NIT", "Tiruchirappalli", /\b(nit[\s-]*(trichy|tiruchirappalli|t\b)|national institute of technology,?\s*(trichy|tiruchirappalli)|regional engineering college,?\s*(trichy|tiruchirappalli))/i],
  ["nit-surathkal", "NIT Karnataka, Surathkal", "NIT", "Surathkal", /\b(nitk\b|nit[\s-]*(surathkal|karnataka)|national institute of technology,?\s*karnataka|kreC\b)/i],
  ["nit-warangal", "NIT Warangal", "NIT", "Warangal", /\b(nit[\s-]*warangal|nitw\b|national institute of technology,?\s*warangal)/i],
  ["nit-calicut", "NIT Calicut", "NIT", "Kozhikode", /\b(nit[\s-]*(calicut|kozhikode)|nitc\b|national institute of technology,?\s*calicut)/i],
  ["nit-rourkela", "NIT Rourkela", "NIT", "Rourkela", /\b(nit[\s-]*rourkela|national institute of technology,?\s*rourkela)/i],
  ["nit-kurukshetra", "NIT Kurukshetra", "NIT", "Kurukshetra", /\b(nit[\s-]*kurukshetra|national institute of technology,?\s*kurukshetra)/i],
  ["mnnit", "MNNIT Allahabad", "NIT", "Prayagraj", /\b(mnnit|motilal nehru national institute of technology|nit[\s-]*allahabad)/i],
  ["mnit-jaipur", "MNIT Jaipur", "NIT", "Jaipur", /\b(mnit\b|malaviya national institute of technology|nit[\s-]*jaipur)/i],
  ["vnit", "VNIT Nagpur", "NIT", "Nagpur", /\b(vnit|visvesvaraya national institute of technology|nit[\s-]*nagpur)/i],
  ["nit-durgapur", "NIT Durgapur", "NIT", "Durgapur", /\b(nit[\s-]*durgapur|national institute of technology,?\s*durgapur)/i],
  ["nit-jamshedpur", "NIT Jamshedpur", "NIT", "Jamshedpur", /\b(nit[\s-]*jamshedpur|national institute of technology,?\s*jamshedpur)/i],
  ["nit-silchar", "NIT Silchar", "NIT", "Silchar", /\b(nit[\s-]*silchar|national institute of technology,?\s*silchar)/i],
  ["dtu", "Delhi Technological University", null, "Delhi", /\b(dtu\b|delhi technological university|delhi college of engineering|\bdce\b)/i],
  ["nsut", "NSUT (formerly NSIT)", null, "Delhi", /\b(nsut\b|nsit\b|netaji subhas (university|institute) of technology)/i],
  ["iisc", "Indian Institute of Science", null, "Bengaluru", /\b(iisc\b|indian institute of science)/i],
  ["iim-ahmedabad", "IIM Ahmedabad", "IIM", "Ahmedabad", /\b(iim[\s-]*(ahmedabad|a\b)|iima\b|indian institute of management,?\s*ahmedabad)/i],
  ["iim-bangalore", "IIM Bangalore", "IIM", "Bengaluru", /\b(iim[\s-]*(bangalore|bengaluru|b\b)|iimb\b|indian institute of management,?\s*(bangalore|bengaluru))/i],
  ["iim-calcutta", "IIM Calcutta", "IIM", "Kolkata", /\b(iim[\s-]*(calcutta|kolkata|c\b)|iimc\b|indian institute of management,?\s*(calcutta|kolkata))/i],
  ["iim-lucknow", "IIM Lucknow", "IIM", "Lucknow", /\b(iim[\s-]*lucknow|iiml\b|indian institute of management,?\s*lucknow)/i],
  ["iim-kozhikode", "IIM Kozhikode", "IIM", "Kozhikode", /\b(iim[\s-]*kozhikode|iimk\b|indian institute of management,?\s*kozhikode)/i],
  ["iim-indore", "IIM Indore", "IIM", "Indore", /\b(iim[\s-]*indore|indian institute of management,?\s*indore)/i],
  ["isb", "Indian School of Business", null, "Hyderabad", /\b(isb\b|indian school of business)/i],
  ["xlri", "XLRI Jamshedpur", null, "Jamshedpur", /\bxlri\b/i],
  ["fms-delhi", "FMS Delhi", null, "Delhi", /\b(faculty of management studies|fms delhi)/i],
  ["jbims", "JBIMS Mumbai", null, "Mumbai", /\b(jbims|jamnalal bajaj institute)/i],
  ["srcc", "SRCC, University of Delhi", "DU", "Delhi", /\b(srcc\b|shri ram college of commerce)/i],
  ["st-stephens", "St. Stephen's College, Delhi", "DU", "Delhi", /\bst\.?\s*stephen'?s college/i],
  ["du", "University of Delhi", "DU", "Delhi", /\b(university of delhi|delhi university)\b/i],
  ["jadavpur", "Jadavpur University", null, "Kolkata", /\bjadavpur university/i],
  ["anna-university", "Anna University", null, "Chennai", /\b(anna university|college of engineering,?\s*guindy|ceg\b)/i],
  ["vit", "VIT Vellore", null, "Vellore", /\b(vit\b|vellore institute of technology)/i],
  ["manipal", "Manipal Institute of Technology", null, "Manipal", /\b(manipal (institute of technology|academy|university)|\bmit manipal)/i],
  ["srm", "SRM Institute of Science and Technology", null, "Chennai", /\b(srm\b|srm institute|srm university)/i],
  ["thapar", "Thapar Institute", null, "Patiala", /\bthapar/i],
  ["pec", "Punjab Engineering College", null, "Chandigarh", /\b(punjab engineering college|pec chandigarh)/i],
  ["coep", "COEP Technological University", null, "Pune", /\b(coep\b|college of engineering,?\s*pune)/i],
  ["vjti", "VJTI Mumbai", null, "Mumbai", /\b(vjti|veermata jijabai)/i],
  ["pict", "PICT Pune", null, "Pune", /\b(pict\b|pune institute of computer technology)/i],
  ["mumbai-university", "University of Mumbai", null, "Mumbai", /\b(university of mumbai|mumbai university)/i],
  ["pune-university", "Savitribai Phule Pune University", null, "Pune", /\b(savitribai phule pune university|university of pune|pune university)/i],
  ["rvce", "RV College of Engineering", null, "Bengaluru", /\b(rvce|r\.?\s*v\.? college of engineering)/i],
  ["bmsce", "BMS College of Engineering", null, "Bengaluru", /\b(bmsce|b\.?m\.?s\.? college of engineering)/i],
  ["pes", "PES University", null, "Bengaluru", /\bpes (university|institute)/i],
  ["lnmiit", "LNMIIT Jaipur", null, "Jaipur", /\blnmiit\b/i],
  ["amity", "Amity University", null, "Noida", /\bamity university/i],
  ["christ", "Christ University", null, "Bengaluru", /\bchrist (university|college)/i],
  ["wilson", "Wilson College, Mumbai", null, "Mumbai", /\bwilson college/i],
  ["nmims", "NMIMS", null, "Mumbai", /\b(nmims|narsee monjee)/i],
  ["kiit", "KIIT University", null, "Bhubaneswar", /\bkiit\b/i],
  ["juet", "Jaypee University of Engineering and Technology", null, "Guna", /\b(juet|jaypee university of engineering)/i],
  ["jiit", "Jaypee Institute of Information Technology", null, "Noida", /\b(jiit|jaypee institute of information technology)/i],
  ["bit-mesra", "BIT Mesra", null, "Ranchi", /\b(bit mesra|birla institute of technology,?\s*mesra)/i],
  ["nift", "NIFT", null, null, /\b(nift|national institute of fashion technology)/i],
  ["nid", "National Institute of Design", null, "Ahmedabad", /\b(nid\b|national institute of design)/i],
  ["stanford", "Stanford University", null, "Stanford", /\bstanford\b/i],
  ["mit", "MIT", null, "Cambridge, MA", /([Mm]assachusetts [Ii]nstitute of [Tt]echnology|\bMIT\b(?!\s*([Ll]icen[cs]e|[Mm]anipal|[Pp]une|WPU|[Ww]orld|ADT|[Aa]urangabad)))/],
  ["harvard", "Harvard University", null, "Cambridge, MA", /\bharvard\b/i],
  ["cmu", "Carnegie Mellon University", null, "Pittsburgh", /\b(carnegie mellon|\bcmu\b)/i],
  ["berkeley", "UC Berkeley", null, "Berkeley", /\b(uc berkeley|university of california,?\s*berkeley)/i],
  ["georgia-tech", "Georgia Tech", null, "Atlanta", /\b(georgia tech|georgia institute of technology)/i],
  ["columbia", "Columbia University", null, "New York", /\bcolumbia university/i],
  ["wharton", "Wharton (UPenn)", null, "Philadelphia", /\b(wharton|university of pennsylvania)/i],
  ["insead", "INSEAD", null, null, /\binsead\b/i],
  ["oxford", "University of Oxford", null, "Oxford", /\b(university of oxford|oxford university)/i],
  ["cambridge", "University of Cambridge", null, "Cambridge", /\b(university of cambridge|cambridge university)/i],
  ["usc", "University of Southern California", null, "Los Angeles", /\b(university of southern california|\busc\b)/i],
  ["umich", "University of Michigan", null, "Ann Arbor", /\buniversity of michigan/i],
  ["uiuc", "UIUC", null, "Urbana-Champaign", /\b(uiuc|university of illinois)/i],
  ["ut-austin", "UT Austin", null, "Austin", /\b(ut austin|university of texas at austin)/i],
  ["nus", "National University of Singapore", null, "Singapore", /\b(national university of singapore|\bnus\b)/i],
  ["lse", "London School of Economics", null, "London", /\b(london school of economics|\blse\b)/i],
];

export function resolveSchool(text: string | null | undefined): SchoolInfo | null {
  if (!text) return null;
  for (const [id, name, group, city, re] of SCHOOLS) {
    if (re.test(text)) return { id, name, group, city };
  }
  return null;
}

export function findSchools(text: string): SchoolInfo[] {
  const found = new Map<string, SchoolInfo>();
  for (const [id, name, group, city, re] of SCHOOLS) {
    if (re.test(text)) found.set(id, { id, name, group, city });
  }
  return [...found.values()];
}

export function schoolKey(text: string): string {
  return resolveSchool(text)?.id ?? companyKey(text);
}

// ---------------------------------------------------------------- employers

const COMPANY_ALIASES: [key: string, name: string, re: RegExp][] = [
  ["google", "Google", /\b(google|alphabet|deepmind|youtube)\b/i],
  ["microsoft", "Microsoft", /\bmicrosoft\b/i],
  ["amazon", "Amazon", /\b(amazon|aws|amazon web services)\b/i],
  ["meta", "Meta", /\b(meta platforms|facebook|instagram|whatsapp)\b/i],
  ["apple", "Apple", /\bapple\b/i],
  ["flipkart", "Flipkart", /\bflipkart\b/i],
  ["myntra", "Myntra", /\bmyntra\b/i],
  ["walmart", "Walmart Global Tech", /\bwalmart\b/i],
  ["uber", "Uber", /\buber\b/i],
  ["ola", "Ola", /\b(ola cabs|ani technologies|\bola\b)/i],
  ["swiggy", "Swiggy", /\bswiggy\b/i],
  ["zomato", "Zomato", /\b(zomato|eternal ltd)\b/i],
  ["paytm", "Paytm", /\b(paytm|one97)\b/i],
  ["phonepe", "PhonePe", /\bphonepe\b/i],
  ["razorpay", "Razorpay", /\brazorpay\b/i],
  ["cred", "CRED", /\bcred\b/i],
  ["zerodha", "Zerodha", /\bzerodha\b/i],
  ["infosys", "Infosys", /\binfosys\b/i],
  ["tcs", "TCS", /\b(tcs|tata consultancy services)\b/i],
  ["wipro", "Wipro", /\bwipro\b/i],
  ["hcl", "HCLTech", /\bhcl\b/i],
  ["accenture", "Accenture", /\baccenture\b/i],
  ["deloitte", "Deloitte", /\bdeloitte\b/i],
  ["mckinsey", "McKinsey & Company", /\bmckinsey\b/i],
  ["bcg", "Boston Consulting Group", /\b(bcg|boston consulting group)\b/i],
  ["bain", "Bain & Company", /\bbain\b/i],
  ["goldman-sachs", "Goldman Sachs", /\bgoldman sachs\b/i],
  ["morgan-stanley", "Morgan Stanley", /\bmorgan stanley\b/i],
  ["jpmorgan", "J.P. Morgan", /\b(j\.?\s*p\.?\s*morgan|jpmorgan)\b/i],
  ["directi", "Directi", /\b(directi|media\.net|radix)\b/i],
  ["inmobi", "InMobi", /\binmobi\b/i],
  ["yahoo", "Yahoo", /\byahoo\b/i],
  ["adobe", "Adobe", /\badobe\b/i],
  ["oracle", "Oracle", /\boracle\b/i],
  ["sap", "SAP", /\bsap\b/i],
  ["samsung", "Samsung", /\bsamsung\b/i],
  ["intel", "Intel", /\bintel\b/i],
  ["qualcomm", "Qualcomm", /\bqualcomm\b/i],
  ["nvidia", "NVIDIA", /\bnvidia\b/i],
  ["ibm", "IBM", /\bibm\b/i],
  ["cisco", "Cisco", /\bcisco\b/i],
  ["atlassian", "Atlassian", /\batlassian\b/i],
  ["salesforce", "Salesforce", /\bsalesforce\b/i],
  ["freshworks", "Freshworks", /\b(freshworks|freshdesk)\b/i],
  ["zoho", "Zoho", /\bzoho\b/i],
  ["isro", "ISRO", /\b(isro|indian space research organisation)\b/i],
  ["drdo", "DRDO", /\bdrdo\b/i],
  ["tesla", "Tesla", /\btesla\b/i],
  ["twitter", "Twitter / X", /\b(twitter|x corp)\b/i],
  ["oyo", "OYO", /\boyo\b/i],
  ["byjus", "BYJU'S", /\bbyju'?s\b/i],
  ["unacademy", "Unacademy", /\bunacademy\b/i],
  ["ather", "Ather Energy", /\bather\b/i],
  ["thoughtworks", "Thoughtworks", /\bthoughtworks\b/i],
  ["sprinklr", "Sprinklr", /\bsprinklr\b/i],
  ["housing", "Housing.com", /\bhousing\.com\b/i],
  ["snapdeal", "Snapdeal", /\bsnapdeal\b/i],
  ["schlumberger", "Schlumberger (SLB)", /\b(schlumberger|\bslb\b)/i],
  ["sequoia", "Sequoia / Peak XV", /\b(sequoia|peak xv)\b/i],
  ["y-combinator", "Y Combinator", /\b(y combinator|\byc\b)/i],
];

export function companyKey(name: string): string {
  for (const [key, , re] of COMPANY_ALIASES) if (re.test(name)) return key;
  return name
    .toLowerCase()
    .replace(/\(.*?\)/g, " ")
    .replace(/\b(pvt|private|ltd|limited|inc|llc|llp|corp|corporation|technologies|technology|tech|labs|solutions|software|systems|services|india|global|group|co)\b\.?/g, " ")
    .replace(/[^a-z0-9]+/g, "")
    .trim();
}

export function findKnownCompanies(text: string): string[] {
  return COMPANY_ALIASES.filter(([, , re]) => re.test(text)).map(([, name]) => name);
}

export function companyDisplay(name: string): string {
  for (const [, display, re] of COMPANY_ALIASES) if (re.test(name)) return display;
  return name.trim();
}

// ---------------------------------------------------------------- roles

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

// Whether a CV role is still going on at `year` (fractional: 2026.9 = late
// 2026). "May 2025 - Jul 2025" has ended; "Jun 2026 - Present" has not. A
// role without an end date cannot be dated, so it counts as current.
export function isOngoing(period: string | null, year: number): boolean {
  if (!period) return true;
  const parts = period.trim().split(/\s*(?:[-–—]|\bto\b)\s*/i);
  const end = parts.length > 1 ? parts[parts.length - 1] : "";
  if (!end || /present|current|now|ongoing|till date|today/i.test(end)) return true;
  const y = Number(end.match(/\b(19|20)\d{2}\b/)?.[0] ?? (end.match(/'(\d{2})\b/) ? `20${end.match(/'(\d{2})\b/)![1]}` : 0));
  if (!y) return true;
  const m = MONTHS.findIndex((name) => end.toLowerCase().includes(name));
  return y + (m >= 0 ? (m + 1) / 12 : 1) > year;
}

// ---------------------------------------------------------------- skills

// [name, category, pattern safe anywhere in a CV, extra aliases that are only
// trusted inside a skills section because they are also ordinary words].
type SkillDef = [name: string, category: string, re: RegExp, loose?: RegExp];

const SKILLS: SkillDef[] = [
  ["JavaScript", "language", /\b(javascript|es6)\b/i, /(?<!\.)\bjs\b/i],
  ["TypeScript", "language", /\btypescript\b/i, /(?<!\.)\bts\b/i],
  ["Python", "language", /\bpython\b/i],
  ["Java", "language", /\bjava\b(?!script)/i],
  ["Go", "language", /\b(golang|go lang)\b/i, /(^|[\s,(/|•])go(?=[\s,)/|•]|$)/i],
  ["Rust", "language", /\brust(lang)?\b/i],
  ["C++", "language", /c\+\+|\bcpp\b/i],
  ["C", "language", /\bC programming\b/i, /(^|[\s,(/|•])c(?=[\s,)/|•]|$)(?!\+|#)/i],
  ["C#", "language", /c#|\bcsharp\b|\.net\b/i],
  ["Kotlin", "language", /\bkotlin\b/i],
  ["Swift", "language", /\bswift\b/i],
  ["Dart", "language", /\bdart\b/i],
  ["Ruby", "language", /\bruby\b/i],
  ["PHP", "language", /\bphp\b/i],
  ["Scala", "language", /\bscala\b/i],
  ["Elixir", "language", /\belixir\b/i],
  ["Haskell", "language", /\bhaskell\b/i],
  ["Solidity", "language", /\bsolidity\b/i],
  ["SQL", "data", /\bsql\b/i],
  ["R", "language", /\bR programming\b/, /(^|[\s,(/|•])R(?=[\s,)/|•]|$)/],
  ["MATLAB", "language", /\bmatlab\b/i],
  ["React", "frontend", /\breact(\.?js)?\b(?! native)/i],
  ["React Native", "mobile", /\breact[\s-]?native\b/i],
  ["Next.js", "frontend", /\bnext\.?js\b/i],
  ["Vue", "frontend", /\bvue(\.?js)?\b/i],
  ["Angular", "frontend", /\bangular(js)?\b/i],
  ["Svelte", "frontend", /\bsvelte(kit)?\b/i],
  ["Tailwind CSS", "frontend", /\btailwind(\s?css)?\b/i],
  ["Redux", "frontend", /\bredux\b/i],
  ["HTML/CSS", "frontend", /\b(html5?|css3?)\b/i],
  ["Node.js", "backend", /\bnode(\.?js)\b|\bnodejs\b/i, /\bnode\b/i],
  ["Express", "backend", /\bexpress\.?js\b/i, /\bexpress\b/i],
  ["NestJS", "backend", /\bnest\.?js\b/i],
  ["Django", "backend", /\bdjango\b/i],
  ["Flask", "backend", /\bflask\b/i],
  ["FastAPI", "backend", /\bfastapi\b/i],
  ["Spring Boot", "backend", /\bspring\s?boot\b/i, /\bspring\b/i],
  ["Ruby on Rails", "backend", /\bruby on rails\b/i, /\brails\b/i],
  ["GraphQL", "backend", /\bgraphql\b/i],
  ["REST APIs", "backend", /\brest(ful)?\s?apis?\b|\brestful\b/i, /\brest\b/i],
  ["gRPC", "backend", /\bgrpc\b/i],
  ["Microservices", "backend", /\bmicro-?services\b/i],
  ["Kafka", "backend", /\bkafka\b/i],
  ["RabbitMQ", "backend", /\brabbitmq\b/i],
  ["Redis", "data", /\bredis\b/i],
  ["PostgreSQL", "data", /\b(postgres(ql)?|psql)\b/i],
  ["MySQL", "data", /\bmysql\b/i],
  ["MongoDB", "data", /\bmongo(db)?\b/i],
  ["Elasticsearch", "data", /\belastic(search)?\b/i],
  ["ClickHouse", "data", /\bclickhouse\b/i],
  ["Firebase", "backend", /\bfirebase\b/i],
  ["Supabase", "backend", /\bsupabase\b/i],
  ["Prisma", "backend", /\bprisma\b/i],
  ["AWS", "cloud", /\b(aws|amazon web services|ec2|s3|lambda)\b/i],
  ["GCP", "cloud", /\b(gcp|google cloud)\b/i],
  ["Azure", "cloud", /\bazure\b/i],
  ["Docker", "devops", /\bdocker\b/i],
  ["Kubernetes", "devops", /\b(kubernetes|k8s)\b/i],
  ["Terraform", "devops", /\bterraform\b/i],
  ["CI/CD", "devops", /\b(ci\/cd|github actions|jenkins|gitlab ci)\b/i],
  ["Linux", "devops", /\blinux\b/i],
  ["Git", "devops", /\bgit\b(?!hub)/i],
  ["Vercel", "cloud", /\bvercel\b/i],
  ["Machine Learning", "ml", /\bmachine learning\b/i, /\bml\b/i],
  ["Deep Learning", "ml", /\bdeep learning\b/i],
  ["LLMs", "ml", /\b(llms?|large language models?|gpt|genai|generative ai)\b/i],
  ["RAG", "ml", /\b(rag|retrieval[\s-]augmented)\b/i],
  ["AI agents", "ml", /\b(ai agents?|agentic|langchain|llamaindex|langgraph)\b/i],
  ["NLP", "ml", /\b(nlp|natural language processing)\b/i],
  ["Computer Vision", "ml", /\b(computer vision|opencv|\bcv\b(?= model))/i],
  ["PyTorch", "ml", /\bpytorch\b/i],
  ["TensorFlow", "ml", /\btensorflow\b/i],
  ["scikit-learn", "ml", /\b(scikit[\s-]?learn|sklearn)\b/i],
  ["Pandas", "data", /\bpandas\b/i],
  ["NumPy", "data", /\bnumpy\b/i],
  ["Data Analysis", "data", /\b(data analysis|data analytics)\b/i],
  ["Spark", "data", /\b(apache spark|pyspark|\bspark\b)/i],
  ["Airflow", "data", /\bairflow\b/i],
  ["dbt", "data", /\bdbt\b/i],
  ["Power BI", "data", /\bpower\s?bi\b/i],
  ["Tableau", "data", /\btableau\b/i],
  ["Excel", "data", /\b(ms|microsoft) excel\b/i, /\bexcel\b/i],
  ["Android", "mobile", /\bandroid\b/i],
  ["iOS", "mobile", /\biOS\b/],
  ["Flutter", "mobile", /\bflutter\b/i],
  ["Figma", "design", /\bfigma\b/i],
  ["UI/UX", "design", /\b(ui\/ux|ux design|ui design|user experience)\b/i],
  ["Product Management", "product", /\b(product management|product manager|prd|roadmap)\b/i],
  ["System Design", "backend", /\bsystem design\b/i],
  ["Data Structures & Algorithms", "cs", /\b(dsa|data structures|algorithms|competitive programming|leetcode|codeforces)\b/i],
  ["Web3", "backend", /\b(web3|blockchain|ethereum)\b/i],
  ["Embedded Systems", "hardware", /\b(embedded|microcontroller|arduino|raspberry pi|stm32)\b/i],
  ["Robotics", "hardware", /\b(robotics|ros\b)/i],
  ["CAD", "hardware", /\b(solidworks|autocad|fusion 360)\b/i, /\bcad\b/i],
  ["Growth Marketing", "growth", /\b(growth marketing|performance marketing|content marketing)\b/i, /\bseo\b/i],
  ["Sales", "growth", /\bb2b sales\b/i, /\bsales\b/i],
];

export function findSkills(text: string, { loose = false }: { loose?: boolean } = {}): string[] {
  const out: string[] = [];
  for (const [name, , re, looseRe] of SKILLS) {
    if (re.test(text) || (loose && looseRe?.test(text))) out.push(name);
  }
  return out;
}

export function skillCategory(name: string): string | null {
  return SKILLS.find(([n]) => n === name)?.[1] ?? null;
}

export function canonicalSkill(name: string): string {
  for (const [n, , re, looseRe] of SKILLS) {
    if (n.toLowerCase() === name.toLowerCase() || re.test(name) || looseRe?.test(name)) return n;
  }
  return name.trim();
}

// GitHub language names -> skill names.
export const LANGUAGE_TO_SKILL: Record<string, string> = {
  JavaScript: "JavaScript",
  TypeScript: "TypeScript",
  Python: "Python",
  Java: "Java",
  Go: "Go",
  Rust: "Rust",
  "C++": "C++",
  C: "C",
  "C#": "C#",
  Kotlin: "Kotlin",
  Swift: "Swift",
  Dart: "Dart",
  Ruby: "Ruby",
  PHP: "PHP",
  Scala: "Scala",
  Elixir: "Elixir",
  Haskell: "Haskell",
  Shell: "Linux",
  HCL: "Terraform",
  Dockerfile: "Docker",
  Vue: "Vue",
  Svelte: "Svelte",
  "Jupyter Notebook": "Python",
  HTML: "HTML/CSS",
  CSS: "HTML/CSS",
  SCSS: "HTML/CSS",
  Solidity: "Solidity",
  MATLAB: "MATLAB",
  "Objective-C": "iOS",
};

// ---------------------------------------------------------------- sectors

export const SECTORS = {
  ai: "AI",
  devtools: "Developer tools",
  saas: "B2B SaaS",
  fintech: "Fintech",
  consumer: "Consumer",
  edtech: "Edtech",
  health: "Health",
  deeptech: "Deeptech & space",
  climate: "Climate & EV",
} as const;

export type Sector = keyof typeof SECTORS;

// How a sector reads inside a sentence ("I want to work in AI").
export const SECTOR_PHRASE: Record<Sector, string> = {
  ai: "AI",
  devtools: "developer tools",
  saas: "B2B software",
  fintech: "fintech",
  consumer: "consumer tech",
  edtech: "edtech",
  health: "health tech",
  deeptech: "deeptech and space",
  climate: "climate and EVs",
};

const SECTOR_WORDS: [Sector, RegExp][] = [
  ["ai", /\b(ai|artificial intelligence|machine learning|ml|llms?|genai|generative|agents?|nlp|speech|voice ai|computer vision|deep learning)\b/i],
  ["devtools", /\b(developer tools?|devtools|open[\s-]source|apis?|sdks?|infrastructure|infra|observability|databases?|devops|cloud|platform engineering|testing tools?|low[\s-]code)\b/i],
  ["saas", /\b(saas|b2b|enterprise software|crm|hr tech|workflow|productivity)\b/i],
  ["fintech", /\b(fintech|payments?|upi|banking|lending|credit|investing|investments?|stock|trading|wealth|insurance|finance|personal finance|crypto)\b/i],
  ["consumer", /\b(consumer|social|creators?|content|music|audio|podcasts?|gaming|games|entertainment|e-?commerce|shopping|quick commerce|food|mobility|travel|media|community)\b/i],
  ["edtech", /\b(edtech|education|teaching|tutoring|learning|students?|upskilling|courses?)\b/i],
  ["health", /\b(health|healthcare|medical|fitness|wellness|biotech|hospital|diagnostics|mental health|wearables?)\b/i],
  ["deeptech", /\b(space|rockets?|satellites?|aerospace|robotics|drones?|semiconductors?|hardware|deeptech|deep tech|defence|defense)\b/i],
  ["climate", /\b(climate|ev|electric vehicles?|batter(y|ies)|energy|solar|sustainability|clean ?tech|carbon)\b/i],
];

export function findSectors(text: string): Sector[] {
  return SECTOR_WORDS.filter(([, re]) => re.test(text)).map(([s]) => s);
}

// ---------------------------------------------------------------- places

const CITY_ALIASES: [city: string, state: string, re: RegExp][] = [
  ["Bengaluru", "Karnataka", /\b(bengaluru|bangalore|blr)\b/i],
  ["Mumbai", "Maharashtra", /\b(mumbai|bombay|navi mumbai|thane)\b/i],
  ["Delhi NCR", "Delhi", /\b(new delhi|delhi|ncr)\b/i],
  ["Delhi NCR", "Haryana", /\b(gurugram|gurgaon|faridabad)\b/i],
  ["Delhi NCR", "Uttar Pradesh", /\b(noida|greater noida|ghaziabad)\b/i],
  ["Pune", "Maharashtra", /\bpune\b/i],
  ["Hyderabad", "Telangana", /\b(hyderabad|secunderabad)\b/i],
  ["Chennai", "Tamil Nadu", /\b(chennai|madras)\b/i],
  ["Kolkata", "West Bengal", /\b(kolkata|calcutta)\b/i],
  ["Ahmedabad", "Gujarat", /\bahmedabad\b/i],
  ["Jaipur", "Rajasthan", /\bjaipur\b/i],
  ["Chandigarh", "Chandigarh", /\bchandigarh|mohali|panchkula\b/i],
  ["Kochi", "Kerala", /\b(kochi|cochin)\b/i],
  ["Thiruvananthapuram", "Kerala", /\b(thiruvananthapuram|trivandrum)\b/i],
  ["Indore", "Madhya Pradesh", /\bindore\b/i],
  ["Bhopal", "Madhya Pradesh", /\bbhopal\b/i],
  ["Lucknow", "Uttar Pradesh", /\blucknow\b/i],
  ["Kanpur", "Uttar Pradesh", /\bkanpur\b/i],
  ["Varanasi", "Uttar Pradesh", /\bvaranasi|banaras\b/i],
  ["Prayagraj", "Uttar Pradesh", /\b(prayagraj|allahabad)\b/i],
  ["Patna", "Bihar", /\bpatna\b/i],
  ["Ranchi", "Jharkhand", /\branchi\b/i],
  ["Jamshedpur", "Jharkhand", /\bjamshedpur\b/i],
  ["Bhubaneswar", "Odisha", /\bbhubaneswar\b/i],
  ["Guwahati", "Assam", /\bguwahati\b/i],
  ["Nagpur", "Maharashtra", /\bnagpur\b/i],
  ["Nashik", "Maharashtra", /\bnashik\b/i],
  ["Surat", "Gujarat", /\bsurat\b/i],
  ["Vadodara", "Gujarat", /\b(vadodara|baroda)\b/i],
  ["Coimbatore", "Tamil Nadu", /\bcoimbatore\b/i],
  ["Madurai", "Tamil Nadu", /\bmadurai\b/i],
  ["Mysuru", "Karnataka", /\b(mysuru|mysore)\b/i],
  ["Mangaluru", "Karnataka", /\b(mangaluru|mangalore)\b/i],
  ["Visakhapatnam", "Andhra Pradesh", /\b(visakhapatnam|vizag)\b/i],
  ["Vijayawada", "Andhra Pradesh", /\bvijayawada\b/i],
  ["Dehradun", "Uttarakhand", /\bdehradun\b/i],
  ["Ludhiana", "Punjab", /\bludhiana\b/i],
  ["Amritsar", "Punjab", /\bamritsar\b/i],
  ["Jodhpur", "Rajasthan", /\bjodhpur\b/i],
  ["Udaipur", "Rajasthan", /\budaipur\b/i],
  ["Kota", "Rajasthan", /\bkota\b/i],
  ["Raipur", "Chhattisgarh", /\braipur\b/i],
  ["Goa", "Goa", /\b(goa|panaji)\b/i],
  ["Srinagar", "Jammu and Kashmir", /\bsrinagar\b/i],
  ["Jammu", "Jammu and Kashmir", /\bjammu\b/i],
  ["Shimla", "Himachal Pradesh", /\bshimla\b/i],
];

const STATES = [
  "Andhra Pradesh", "Arunachal Pradesh", "Assam", "Bihar", "Chhattisgarh", "Goa", "Gujarat", "Haryana", "Himachal Pradesh",
  "Jharkhand", "Karnataka", "Kerala", "Madhya Pradesh", "Maharashtra", "Manipur", "Meghalaya", "Mizoram", "Nagaland", "Odisha",
  "Punjab", "Rajasthan", "Sikkim", "Tamil Nadu", "Telangana", "Tripura", "Uttar Pradesh", "Uttarakhand", "West Bengal", "Delhi",
  "Jammu and Kashmir", "Ladakh", "Chandigarh", "Puducherry",
];

export function resolvePlace(text: string | null | undefined): { city: string | null; state: string | null } {
  if (!text) return { city: null, state: null };
  for (const [city, state, re] of CITY_ALIASES) if (re.test(text)) return { city, state };
  const state = STATES.find((s) => new RegExp(`\\b${s}\\b`, "i").test(text)) ?? null;
  return { city: null, state };
}

export const PREFERRED_CITIES = ["Bengaluru", "Mumbai", "Delhi NCR", "Pune", "Hyderabad", "Chennai", "Remote"] as const;

export function cityOf(text: string | null | undefined): string | null {
  return resolvePlace(text).city;
}
