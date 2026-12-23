import { StyleSheet } from 'react-native';

import { COLORS, RADII, SPACING, TOUCH_TARGET } from './tokens';
import { FONT_FAMILIES, FONT_SIZES } from './typography';

/**
 * Style objects shared by more than one screen. `screen` and `error` were
 * independently, byte-identically defined in both `LoftPicker.tsx` (`M1-03`)
 * and `ComposeScreen.tsx` (`M1-07`) — pulled out here once a second copy made
 * it a real duplication rather than a coincidence, per `docs/LOOP.md` §6.
 * `title` and `line` were copied by five more screens, two sizes of title among
 * them, before they came here too.
 * `button` followed when `ReleasedScreen` (`M5-02`) needed `ComposeScreen`'s.
 */
export const sharedStyles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: COLORS.paper,
    padding: SPACING.md,
  },
  /** What a screen is called, at the top of it: use `ScreenTitle`, not this. */
  title: {
    color: COLORS.ink,
    fontFamily: FONT_FAMILIES.dispatch,
    fontSize: FONT_SIZES.title2,
    marginBottom: SPACING.md,
  },
  /** One sentence of the dispatch, on its own line. */
  line: {
    color: COLORS.ink,
    fontFamily: FONT_FAMILIES.dispatch,
    fontSize: FONT_SIZES.body,
    marginBottom: SPACING.sm,
  },
  /** A button that is neither the primary one nor the irreversible one. */
  button: {
    minHeight: TOUCH_TARGET,
    justifyContent: 'center',
    paddingVertical: SPACING.sm,
    paddingHorizontal: SPACING.md,
    borderRadius: RADII.md,
    borderColor: COLORS.controlBorder,
    borderWidth: 1,
    alignItems: 'center',
    marginBottom: SPACING.sm,
  },
  buttonLabel: {
    color: COLORS.ink,
    fontFamily: FONT_FAMILIES.dispatch,
    fontSize: FONT_SIZES.body,
  },
  /** With `button`: the safe one of two, where a reflex lands (`[M5-06]`). */
  buttonPrimary: {
    backgroundColor: COLORS.ink,
    borderColor: COLORS.ink,
  },
  buttonLabelPrimary: {
    color: COLORS.paper,
  },
  /** With `button`: what cannot be taken back. */
  buttonIrreversible: {
    borderColor: COLORS.alarm,
  },
  buttonLabelIrreversible: {
    color: COLORS.alarm,
  },
  /** A field to write in. */
  input: {
    color: COLORS.ink,
    fontFamily: FONT_FAMILIES.dispatch,
    fontSize: FONT_SIZES.body,
    borderColor: COLORS.controlBorder,
    borderWidth: 1,
    borderRadius: RADII.md,
    minHeight: TOUCH_TARGET,
    padding: SPACING.sm,
    marginBottom: SPACING.sm,
  },
  error: {
    color: COLORS.alarm,
    fontFamily: FONT_FAMILIES.dispatch,
    fontSize: FONT_SIZES.footnote,
    marginBottom: SPACING.sm,
  },
});
