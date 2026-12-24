const ENV = (import.meta as unknown as { env?: Record<string, unknown> }).env ?? {};

/**
 * Prototype mode enables the local simulation demo behavior (instant sign-in
 * with any credentials, demo accounts, and automatic backend seeding).
 *
 * It is ON by default for the Vite dev server and OFF for production builds
 * unless VITE_PROTOTYPE_MODE=true is explicitly set. Production builds must
 * authenticate against the real backend, which is the single source of truth
 * for credentials and roles.
 */
export const PROTOTYPE_MODE: boolean =
  typeof ENV.VITE_PROTOTYPE_MODE === 'string'
    ? ENV.VITE_PROTOTYPE_MODE === 'true'
    : Boolean(ENV.DEV);