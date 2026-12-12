// Texto sin acentos, adornos ni mayúsculas: "Sofía" y "𝓢𝓸𝓯𝓲𝓪" → "sofia"
export const norm = (t) => String(t || "").normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase();
