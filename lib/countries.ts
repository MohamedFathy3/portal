export type CountryOption = {
  name: string;
  code: string;
  dial: string;
  aliases?: string[];
};

export const COUNTRY_OPTIONS: CountryOption[] = [
  { name: "Egypt", code: "EG", dial: "+20" },
  { name: "UAE", code: "AE", dial: "+971", aliases: ["United Arab Emirates"] },
  { name: "Saudi Arabia", code: "SA", dial: "+966" },
  { name: "China", code: "CN", dial: "+86" },
  { name: "Nigeria", code: "NG", dial: "+234" },
  { name: "Turkey", code: "TR", dial: "+90" },
  { name: "United Kingdom", code: "GB", dial: "+44", aliases: ["UK", "Britain"] },
  { name: "United States", code: "US", dial: "+1", aliases: ["USA", "US"] },
];

function normalizeCountry(value: string) {
  return value.trim().toLowerCase();
}

export function getCountryOptionByCode(code: string) {
  return COUNTRY_OPTIONS.find((country) => country.code === code) ?? COUNTRY_OPTIONS[0];
}

export function matchesCountryName(option: CountryOption, candidate: string) {
  const normalizedCandidate = normalizeCountry(candidate);
  const names = [option.name, option.code, ...(option.aliases ?? [])].map(normalizeCountry);
  return names.includes(normalizedCandidate);
}
