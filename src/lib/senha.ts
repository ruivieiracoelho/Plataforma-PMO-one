import bcrypt from "bcryptjs";

export const hashPalavraPasse = (p: string) => bcrypt.hash(p, 12);
export const verificarPalavraPasse = (p: string, h: string) => bcrypt.compare(p, h);
