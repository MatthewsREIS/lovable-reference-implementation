export function requiredEnv(name: string): string {
  const v = import.meta.env[name];
  if (!v) {
    throw new Error(
      `[matthews-auth-graphql] Missing required env var ${name}. See README → Local setup.`,
    );
  }
  return v;
}
