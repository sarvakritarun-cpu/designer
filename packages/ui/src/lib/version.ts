// Single source of truth for the version; the bundler inlines it at build time.
import pkg from '../../package.json'

/**
 * Package version marker for @serplens/ui.
 *
 * Scaffold placeholder (APP-434) that exercises the `@serplens/ui/lib/*` subpath
 * export + alias wiring before the design-system primitives, icons, and shared
 * theme land in APP-556 / APP-437.
 */
export const SERPLENS_UI_VERSION = pkg.version
