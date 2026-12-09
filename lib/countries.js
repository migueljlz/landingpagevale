export const COUNTRIES = {
  MX: "México", US: "Estados Unidos", ES: "España", CO: "Colombia", AR: "Argentina", CL: "Chile", PE: "Perú",
  VE: "Venezuela", BR: "Brasil", CU: "Cuba", DO: "Rep. Dominicana", PR: "Puerto Rico", UY: "Uruguay",
  CA: "Canadá", GB: "Reino Unido", FR: "Francia", IT: "Italia", DE: "Alemania", PT: "Portugal", NL: "Países Bajos",
  SE: "Suecia", PL: "Polonia", UA: "Ucrania", RU: "Rusia", RO: "Rumania", CZ: "Chequia", TR: "Turquía",
  JP: "Japón", KR: "Corea del Sur", CN: "China", TH: "Tailandia", PH: "Filipinas", VN: "Vietnam", IN: "India",
  AU: "Australia", ZA: "Sudáfrica", NG: "Nigeria", MA: "Marruecos", AE: "Emiratos Árabes",
};

export function flag(code) {
  if (!code || code.length !== 2) return "";
  return String.fromCodePoint(...[...code.toUpperCase()].map((c) => 0x1f1a5 + c.charCodeAt(0)));
}
