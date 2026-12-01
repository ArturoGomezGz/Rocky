/**
 * El perfil lo crea un trigger al registrarse con full_name = email/teléfono/"Usuario".
 * Mientras full_name siga siendo ese valor por defecto, el perfil se considera incompleto.
 */
export function needsProfile(
  fullName: string | null | undefined,
  user: { email?: string | null; phone?: string | null },
): boolean {
  const n = (fullName ?? "").trim();
  if (!n || n === "Usuario") return true;
  return n === (user.email ?? "").trim() || n === (user.phone ?? "").trim();
}
