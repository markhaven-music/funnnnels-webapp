import { isSupportedCountry, parsePhoneNumberFromString } from "libphonenumber-js/max";

export function biblePhone(input: unknown, region?: unknown) {
  if (typeof input !== "string" || input.length > 40 || !/^[+\d\s().-]+$/.test(input)) return null;
  const country = typeof region === "string" && isSupportedCountry(region) ? region : undefined;
  const parsed = parsePhoneNumberFromString(input.trim(), { defaultCountry: country, extract: false });
  if (!parsed?.country || !parsed.isValid() || parsed.ext) return null;
  return { number: parsed.number, country: parsed.country };
}
