import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { DEFAULT_CONDITIONS, durationMs, effectiveSpeedKmh, formatAboutDuration } from '@pidge/flight-sim';

import { ReleaseFailure, type ReleaseFailureReason } from '../../data/release-failure';
import { ALERT } from '../alert';
import { t } from '../copy/strings';
import { moveFocus } from '../move-focus';
import { COLORS, DURATIONS_MS, SPACING } from '../theme/tokens';
import { FONT_FAMILIES, FONT_SIZES } from '../theme/typography';
import { sharedStyles } from '../theme/styles';
import { useDismiss } from '../use-dismiss';

/**
 * PRODUCT.md §6: "Message length | 280 chars". Mirrored in
 * `supabase/functions/release-pigeon/handler.ts`'s own `MAX_MESSAGE_LENGTH` —
 * kept here too so the field itself refuses a 281st character on the device,
 * rather than only after a round trip tells the user their note was too long.
 */
const MAX_NOTE_LENGTH = 280;

export interface ComposeReleaseResult {
  readonly flightId: string;
  /** Both from the server's own clock, never the device's. */
  readonly departsAtMs: number;
  readonly arrivesAtMs: number;
}

export interface ComposeDeps {
  /**
   * Calls the release Edge Function (`M1-02`) with the note's text. Every
   * other field the handler needs — conversation, sender, recipient — is
   * the caller's own closure over this contract, not something this screen
   * ever decides or sends. Rejects with a `ReleaseFailure` when it knows the
   * bird did not leave; with anything else, this screen says it may have.
   */
  release(body: string): Promise<ComposeReleaseResult>;
}

export interface ComposeScreenProps {
  readonly deps: ComposeDeps;
  readonly recipientName: string;
  /**
   * The great-circle distance to the recipient's loft, used only to preview
   * the due time shown in the pre-release confirmation with the same
   * `effectiveSpeedKmh`/`durationMs` physics the server will actually apply.
   * The real flight's own arrival time is still rolled server-side at
   * release (ADR-001) — this preview never reaches `deps.release` and never
   * gates it.
   */
  readonly distanceKm: number;
  /**
   * Called once release has actually succeeded and the ~1.2s ceremony has
   * finished — the caller's cue to show what it came to (`ReleasedScreen`).
   * Never called on failure.
   */
  readonly onReleased: (result: ComposeReleaseResult) => void;
  /**
   * `[M5-02]` Offered when a release went unanswered and nobody knows whether
   * the bird left: the one place to find out before releasing it again.
   */
  readonly onSeeInFlight?: () => void;
}

type Phase = 'composing' | 'confirming' | 'releasing';

/** What to tell the writer after a release that did not go through. */
type Failure = ReleaseFailureReason | 'unanswered';

/** Preview only — see `ComposeScreenProps.distanceKm`. Conditions default to
 * `DEFAULT_CONDITIONS` because no wind/storm roll exists for a flight that
 * has not been released yet; the server plans the real thing at release. */
function previewDueIn(distanceKm: number): string {
  const speedKmh = effectiveSpeedKmh({
    windComponentKmh: DEFAULT_CONDITIONS.windComponentKmh,
    stormIntensity: DEFAULT_CONDITIONS.stormIntensity,
    distanceKm,
  });
  return formatAboutDuration(durationMs(distanceKm, speedKmh));
}

/**
 * `[M1-07]` Composing a note and releasing a bird. Per `docs/PRODUCT.md` §1
 * and pillar 3, releasing is written as a decision, not a reflex: a
 * pre-release confirmation states the previewed due time and that the bird
 * cannot be called back, and only a tap on *that* screen's own release
 * button calls `deps.release` — guarded by `releasingRef` so it is called
 * exactly once no matter how many times a nervous or over-eager finger taps
 * it, and so that guard holds even against two taps landing in the same
 * render pass, not only against React re-rendering the button away.
 *
 * There is no recall, cancel, unsend or edit anywhere in this flow —
 * `docs/PRODUCT.md` §8 forbids undo outright. The confirmation's own
 * "keep writing" affordance only ever returns to the still-unsent note; it
 * never touches a bird already released, because nothing in this component
 * can — `deps.release` is the one and only call it ever makes.
 *
 * `[M5-06]` Because release has no way back, the confirmation is built so that
 * a reflex lands on the safe side: "keep writing" comes first and is the one
 * filled button, the focus goes to the sentence and not to a button, and
 * Escape or the system's back button returns to the note.
 */
export function ComposeScreen({ deps, recipientName, distanceKm, onReleased, onSeeInFlight }: ComposeScreenProps) {
  const [note, setNote] = useState('');
  const [phase, setPhase] = useState<Phase>('composing');
  const [failure, setFailure] = useState<Failure | null>(null);
  // A plain ref, not state: the guard must take effect synchronously, before
  // any re-render, so two taps arriving in the same event-handling pass (a
  // real double-tap, not just two taps separated by a render) still only
  // ever let the first one through.
  const releasingRef = useRef(false);

  const noteRef = useRef<TextInput>(null);
  const statementRef = useRef<View>(null);

  // Each phase takes away the button that was just pressed, and the focus
  // with it. Put it where the reader now is — but not on arrival: nothing has
  // been taken away yet, and a screen that grabs the focus is its own problem.
  const lastPhaseRef = useRef(phase);
  useEffect(() => {
    if (lastPhaseRef.current === phase) return;
    lastPhaseRef.current = phase;
    moveFocus(phase === 'composing' ? noteRef.current : statementRef.current);
  }, [phase]);

  const remaining = MAX_NOTE_LENGTH - note.length;
  // `distanceKm` never changes for the life of this screen — no need to
  // redo the speed/duration physics on every keystroke in the note field.
  const dueIn = useMemo(() => previewDueIn(distanceKm), [distanceKm]);
  const canRelease = note.trim().length > 0;

  const handleChangeNote = (text: string): void => {
    setNote(text.slice(0, MAX_NOTE_LENGTH));
  };

  const openConfirm = (): void => {
    setFailure(null);
    setPhase('confirming');
  };

  const dismissConfirm = (): void => {
    setPhase('composing');
  };

  useDismiss(phase === 'confirming', dismissConfirm);

  const startRelease = (): void => {
    if (releasingRef.current) return;
    releasingRef.current = true;
    setPhase('releasing');

    const ceremony = new Promise<void>((resolve) => setTimeout(resolve, DURATIONS_MS.release));
    Promise.all([deps.release(note), ceremony])
      .then(([result]) => onReleased(result))
      .catch((error: unknown) => {
        releasingRef.current = false;
        setFailure(error instanceof ReleaseFailure ? error.reason : 'unanswered');
        setPhase('composing');
      });
  };

  return (
    <View style={sharedStyles.screen}>
      <Text style={styles.title}>{t({ key: 'composeTitle', recipientName })}</Text>
      {failure !== null ? (
        <View {...ALERT}>
          {failure === 'refused' ? (
            <Text style={sharedStyles.error}>{t({ key: 'composeRefused' })}</Text>
          ) : (
            <>
              <Text style={sharedStyles.error}>{t({ key: 'offline' })}</Text>
              <Text style={sharedStyles.error}>
                {t({ key: failure === 'notReached' ? 'composeNotReached' : 'composeUnanswered' })}
              </Text>
            </>
          )}
        </View>
      ) : null}
      {failure === 'unanswered' && onSeeInFlight !== undefined ? (
        <Pressable accessibilityRole="button" onPress={onSeeInFlight} style={sharedStyles.button}>
          <Text style={sharedStyles.buttonLabel}>{t({ key: 'seeInFlight' })}</Text>
        </Pressable>
      ) : null}
      <TextInput
        ref={noteRef}
        style={styles.input}
        value={note}
        onChangeText={handleChangeNote}
        placeholder={t({ key: 'composeNotePlaceholder' })}
        accessibilityLabel={t({ key: 'composeNotePlaceholder' })}
        editable={phase === 'composing'}
        multiline
        maxLength={MAX_NOTE_LENGTH}
      />
      <Text style={styles.counter}>{remaining}</Text>
      {phase === 'composing' ? (
        <Pressable
          accessibilityRole="button"
          disabled={!canRelease}
          onPress={openConfirm}
          style={[sharedStyles.button, !canRelease && styles.buttonDisabled]}
        >
          <Text style={sharedStyles.buttonLabel}>{t({ key: 'composeReleaseLabel' })}</Text>
        </Pressable>
      ) : null}
      {phase !== 'composing' ? (
        <View style={styles.confirm} onAccessibilityEscape={phase === 'confirming' ? dismissConfirm : undefined}>
          <View ref={statementRef} tabIndex={-1} accessible style={styles.statement}>
            <Text style={styles.confirmCopy}>
              {phase === 'confirming' ? t({ key: 'composeConfirm', dueIn }) : t({ key: 'composeReleasing' })}
            </Text>
          </View>
          {phase === 'confirming' ? (
            <>
              <Pressable
                accessibilityRole="button"
                onPress={dismissConfirm}
                style={[sharedStyles.button, styles.buttonPrimary]}
              >
                <Text style={[sharedStyles.buttonLabel, styles.buttonLabelPrimary]}>
                  {t({ key: 'composeKeepWritingLabel' })}
                </Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                onPress={startRelease}
                style={[sharedStyles.button, styles.buttonIrreversible]}
              >
                <Text style={[sharedStyles.buttonLabel, styles.buttonLabelIrreversible]}>
                  {t({ key: 'composeReleaseLabel' })}
                </Text>
              </Pressable>
            </>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  title: {
    color: COLORS.ink,
    fontFamily: FONT_FAMILIES.dispatch,
    fontSize: FONT_SIZES.title2,
    marginBottom: SPACING.md,
  },
  input: {
    color: COLORS.ink,
    fontFamily: FONT_FAMILIES.dispatch,
    fontSize: FONT_SIZES.body,
    borderColor: COLORS.controlBorder,
    borderWidth: 1,
    borderRadius: 8,
    padding: SPACING.sm,
    minHeight: 96,
  },
  counter: {
    color: COLORS.ink,
    fontFamily: FONT_FAMILIES.numeric,
    fontSize: FONT_SIZES.footnote,
    textAlign: 'right',
    marginBottom: SPACING.md,
  },
  buttonPrimary: {
    backgroundColor: COLORS.ink,
    borderColor: COLORS.ink,
  },
  buttonIrreversible: {
    borderColor: COLORS.alarm,
  },
  buttonDisabled: {
    opacity: 0.5,
  },
  buttonLabelPrimary: {
    color: COLORS.paper,
  },
  buttonLabelIrreversible: {
    color: COLORS.alarm,
  },
  confirm: {
    marginTop: SPACING.md,
  },
  // On the box that takes the focus, not on the text inside it, so the ring a
  // browser draws around it does not run into the button below.
  statement: {
    marginBottom: SPACING.md,
  },
  confirmCopy: {
    color: COLORS.alarm,
    fontFamily: FONT_FAMILIES.dispatch,
    fontSize: FONT_SIZES.body,
  },
});
