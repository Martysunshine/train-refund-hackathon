/** English name for the operator's country (the config stores the German name). */
export function countryEn(country: string): string {
  return country === "Deutschland" ? "Germany" : country;
}
