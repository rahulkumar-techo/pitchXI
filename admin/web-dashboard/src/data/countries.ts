export interface CountryInfo {
  iso: string;
  cricketCode: string;
  name: string;
  flag: string;
}

const CRICKET_CODE_TO_ISO: Record<string, string> = {
  IND: 'IN', AUS: 'AU', ENG: 'GB', SA: 'ZA', NZ: 'NZ', PAK: 'PK', SL: 'LK',
  BAN: 'BD', AFG: 'AF', WI: 'JM', IRE: 'IE', ZIM: 'ZW', NED: 'NL', SCO: 'GB',
  NEP: 'NP', UAE: 'AE', USA: 'US', NAM: 'NA', OMA: 'OM', CAN: 'CA', KEN: 'KE',
  PNG: 'PG', HK: 'CN', SGP: 'SG', UGA: 'UG', MI: 'IN', CSK: 'IN', RCB: 'IN',
  KKR: 'IN', SRH: 'IN', DC: 'IN', RR: 'IN', PBKS: 'IN', GT: 'IN', LSG: 'IN',
};

const RAW_COUNTRIES: [string, string, string][] = [
  ['AF', 'AFG', 'Afghanistan'], ['AL', 'ALB', 'Albania'], ['DZ', 'ALG', 'Algeria'], ['AD', 'AND', 'Andorra'],
  ['AO', 'ANG', 'Angola'], ['AG', 'ANT', 'Antigua and Barbuda'], ['AR', 'ARG', 'Argentina'], ['AM', 'ARM', 'Armenia'],
  ['AU', 'AUS', 'Australia'], ['AT', 'AUT', 'Austria'], ['AZ', 'AZE', 'Azerbaijan'], ['BS', 'BAH', 'Bahamas'],
  ['BH', 'BRN', 'Bahrain'], ['BD', 'BAN', 'Bangladesh'], ['BB', 'BAR', 'Barbados'], ['BY', 'BLR', 'Belarus'],
  ['BE', 'BEL', 'Belgium'], ['BZ', 'BIZ', 'Belize'], ['BJ', 'BEN', 'Benin'], ['BT', 'BHU', 'Bhutan'],
  ['BO', 'BOL', 'Bolivia'], ['BA', 'BIH', 'Bosnia and Herzegovina'], ['BW', 'BOT', 'Botswana'], ['BR', 'BRA', 'Brazil'],
  ['BN', 'BRU', 'Brunei'], ['BG', 'BUL', 'Bulgaria'], ['BF', 'BUR', 'Burkina Faso'], ['BI', 'BDI', 'Burundi'],
  ['CV', 'CPV', 'Cabo Verde'], ['KH', 'CAM', 'Cambodia'], ['CM', 'CMR', 'Cameroon'], ['CA', 'CAN', 'Canada'],
  ['CF', 'CAF', 'Central African Republic'], ['TD', 'CHA', 'Chad'], ['CL', 'CHI', 'Chile'], ['CN', 'CHN', 'China'],
  ['CO', 'COL', 'Colombia'], ['KM', 'COM', 'Comoros'], ['CG', 'CGO', 'Congo'], ['CD', 'COD', 'Congo (DRC)'],
  ['CR', 'CRC', 'Costa Rica'], ['CI', 'CIV', "Côte d'Ivoire"], ['HR', 'CRO', 'Croatia'], ['CU', 'CUB', 'Cuba'],
  ['CY', 'CYP', 'Cyprus'], ['CZ', 'CZE', 'Czechia'], ['DK', 'DEN', 'Denmark'], ['DJ', 'DJI', 'Djibouti'],
  ['DM', 'DMA', 'Dominica'], ['DO', 'DOM', 'Dominican Republic'], ['EC', 'ECU', 'Ecuador'], ['EG', 'EGY', 'Egypt'],
  ['SV', 'ESA', 'El Salvador'], ['GQ', 'GEQ', 'Equatorial Guinea'], ['ER', 'ERI', 'Eritrea'], ['EE', 'EST', 'Estonia'],
  ['SZ', 'SWZ', 'Eswatini'], ['ET', 'ETH', 'Ethiopia'], ['FJ', 'FIJ', 'Fiji'], ['FI', 'FIN', 'Finland'],
  ['FR', 'FRA', 'France'], ['GA', 'GAB', 'Gabon'], ['GM', 'GAM', 'Gambia'], ['GE', 'GEO', 'Georgia'],
  ['DE', 'GER', 'Germany'], ['GH', 'GHA', 'Ghana'], ['GR', 'GRE', 'Greece'], ['GD', 'GRN', 'Grenada'],
  ['GT', 'GUA', 'Guatemala'], ['GN', 'GUI', 'Guinea'], ['GW', 'GBS', 'Guinea-Bissau'], ['GY', 'GUY', 'Guyana'],
  ['HT', 'HAI', 'Haiti'], ['HN', 'HON', 'Honduras'], ['HU', 'HUN', 'Hungary'], ['IS', 'ISL', 'Iceland'],
  ['IN', 'IND', 'India'], ['ID', 'INA', 'Indonesia'], ['IR', 'IRI', 'Iran'], ['IQ', 'IRQ', 'Iraq'],
  ['IE', 'IRE', 'Ireland'], ['IL', 'ISR', 'Israel'], ['IT', 'ITA', 'Italy'], ['JM', 'JAM', 'Jamaica'],
  ['JP', 'JPN', 'Japan'], ['JO', 'JOR', 'Jordan'], ['KZ', 'KAZ', 'Kazakhstan'], ['KE', 'KEN', 'Kenya'],
  ['KI', 'KIR', 'Kiribati'], ['KP', 'PRK', 'Korea (North)'], ['KR', 'KOR', 'Korea (South)'], ['KW', 'KUW', 'Kuwait'],
  ['KG', 'KGZ', 'Kyrgyzstan'], ['LA', 'LAO', 'Laos'], ['LV', 'LAT', 'Latvia'], ['LB', 'LIB', 'Lebanon'],
  ['LS', 'LES', 'Lesotho'], ['LR', 'LBR', 'Liberia'], ['LY', 'LBA', 'Libya'], ['LI', 'LIE', 'Liechtenstein'],
  ['LT', 'LTU', 'Lithuania'], ['LU', 'LUX', 'Luxembourg'], ['MG', 'MAD', 'Madagascar'], ['MW', 'MAW', 'Malawi'],
  ['MY', 'MAS', 'Malaysia'], ['MV', 'MDV', 'Maldives'], ['ML', 'MLI', 'Mali'], ['MT', 'MLT', 'Malta'],
  ['MH', 'MHL', 'Marshall Islands'], ['MR', 'MTN', 'Mauritania'], ['MU', 'MRI', 'Mauritius'], ['MX', 'MEX', 'Mexico'],
  ['FM', 'FSM', 'Micronesia'], ['MD', 'MDA', 'Moldova'], ['MC', 'MON', 'Monaco'], ['MN', 'MGL', 'Mongolia'],
  ['ME', 'MNE', 'Montenegro'], ['MA', 'MAR', 'Morocco'], ['MZ', 'MOZ', 'Mozambique'], ['MM', 'MYA', 'Myanmar'],
  ['NA', 'NAM', 'Namibia'], ['NR', 'NRU', 'Nauru'], ['NP', 'NEP', 'Nepal'], ['NL', 'NED', 'Netherlands'],
  ['NZ', 'NZ', 'New Zealand'], ['NI', 'NCA', 'Nicaragua'], ['NE', 'NIG', 'Niger'], ['NG', 'NGA', 'Nigeria'],
  ['MK', 'MKD', 'North Macedonia'], ['NO', 'NOR', 'Norway'], ['OM', 'OMA', 'Oman'], ['PK', 'PAK', 'Pakistan'],
  ['PW', 'PLW', 'Palau'], ['PS', 'PLE', 'Palestine'], ['PA', 'PAN', 'Panama'], ['PG', 'PNG', 'Papua New Guinea'],
  ['PY', 'PAR', 'Paraguay'], ['PE', 'PER', 'Peru'], ['PH', 'PHI', 'Philippines'], ['PL', 'POL', 'Poland'],
  ['PT', 'POR', 'Portugal'], ['QA', 'QAT', 'Qatar'], ['RO', 'ROU', 'Romania'], ['RU', 'RUS', 'Russia'],
  ['RW', 'RWA', 'Rwanda'], ['KN', 'SKN', 'Saint Kitts and Nevis'], ['LC', 'LCA', 'Saint Lucia'], ['VC', 'VIN', 'Saint Vincent'],
  ['WS', 'SAM', 'Samoa'], ['SM', 'SMR', 'San Marino'], ['ST', 'STP', 'São Tomé and Príncipe'], ['SA', 'KSA', 'Saudi Arabia'],
  ['SN', 'SEN', 'Senegal'], ['RS', 'SRB', 'Serbia'], ['SC', 'SEY', 'Seychelles'], ['SL', 'SLE', 'Sierra Leone'],
  ['SG', 'SGP', 'Singapore'], ['SK', 'SVK', 'Slovakia'], ['SI', 'SLO', 'Slovenia'], ['SB', 'SOL', 'Solomon Islands'],
  ['SO', 'SOM', 'Somalia'], ['ZA', 'SA', 'South Africa'], ['SS', 'SSD', 'South Sudan'], ['ES', 'ESP', 'Spain'],
  ['LK', 'SL', 'Sri Lanka'], ['SD', 'SDN', 'Sudan'], ['SR', 'SUR', 'Suriname'], ['SE', 'SWE', 'Sweden'],
  ['CH', 'SUI', 'Switzerland'], ['SY', 'SYR', 'Syria'], ['TW', 'TPE', 'Taiwan'], ['TJ', 'TJK', 'Tajikistan'],
  ['TZ', 'TAN', 'Tanzania'], ['TH', 'THA', 'Thailand'], ['TL', 'TLS', 'Timor-Leste'], ['TG', 'TOG', 'Togo'],
  ['TO', 'TGA', 'Tonga'], ['TT', 'TTO', 'Trinidad and Tobago'], ['TN', 'TUN', 'Tunisia'], ['TR', 'TUR', 'Türkiye'],
  ['TM', 'TKM', 'Turkmenistan'], ['TV', 'TUV', 'Tuvalu'], ['UG', 'UGA', 'Uganda'], ['UA', 'UKR', 'Ukraine'],
  ['AE', 'UAE', 'United Arab Emirates'], ['GB', 'ENG', 'United Kingdom / England'], ['US', 'USA', 'United States'],
  ['UY', 'URU', 'Uruguay'], ['UZ', 'UZB', 'Uzbekistan'], ['VU', 'VAN', 'Vanuatu'], ['VA', 'VAT', 'Vatican City'],
  ['VE', 'VEN', 'Venezuela'], ['VN', 'VIE', 'Vietnam'], ['YE', 'YEM', 'Yemen'], ['ZM', 'ZAM', 'Zambia'],
  ['ZW', 'ZIM', 'Zimbabwe'],
];

export function isoToFlagEmoji(iso: string): string {
  const clean = iso.trim().toUpperCase();
  if (clean.length !== 2) return '🏳️';
  return String.fromCodePoint(...[...clean].map((ch) => 127397 + ch.charCodeAt(0)));
}

export const ALL_COUNTRIES: CountryInfo[] = RAW_COUNTRIES.map(([iso, cricketCode, name]) => ({
  iso,
  cricketCode,
  name,
  flag: isoToFlagEmoji(iso),
}));

export function resolveCountry(codeOrIso?: string | null): CountryInfo | null {
  if (!codeOrIso) return null;
  const upper = codeOrIso.trim().toUpperCase();
  const mappedIso = CRICKET_CODE_TO_ISO[upper] ?? upper;
  return ALL_COUNTRIES.find((c) => c.iso === mappedIso || c.cricketCode === upper) ?? null;
}
