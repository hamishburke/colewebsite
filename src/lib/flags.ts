/**
 * Build-time feature flags. Each is read once here so a page never parses an
 * env string itself.
 */
import { isLiveRoute as isLiveRouteFor } from './live-routes';

/**
 * Production ships a coming-soon homepage while the real site carries on in
 * test. deploy.yml turns this on for production unless the environment's
 * `COMING_SOON` variable says otherwise, so flipping it is a settings change.
 */
export const COMING_SOON = import.meta.env.PUBLIC_COMING_SOON === 'true';

export const isLiveRoute = (pathname: string): boolean =>
  isLiveRouteFor(pathname, COMING_SOON);
