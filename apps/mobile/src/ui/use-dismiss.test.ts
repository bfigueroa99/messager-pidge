import { renderHook } from '@testing-library/react';
import { BackHandler, Platform, type HardwareBackPressEvent } from 'react-native';

import { useDismiss } from './use-dismiss';

describe('useDismiss', () => {
  afterEach(() => jest.restoreAllMocks());

  it('[M5-06] the system back button closes the confirmation, and only while it is open', () => {
    jest.replaceProperty(Platform, 'OS', 'android' as typeof Platform.OS);
    let press: Parameters<typeof BackHandler.addEventListener>[1] | undefined;
    const remove = jest.fn();
    const listen = jest.spyOn(BackHandler, 'addEventListener').mockImplementation((_event, handler) => {
      press = handler;
      return { remove };
    });
    const onDismiss = jest.fn();

    const { rerender } = renderHook(({ open }) => useDismiss(open, onDismiss), { initialProps: { open: false } });
    // Nothing is listening, so back still leaves the screen.
    expect(listen).not.toHaveBeenCalled();

    rerender({ open: true });
    // `true` means handled: the system must not also leave the screen.
    expect(press!({ timeStamp: 0 } as HardwareBackPressEvent)).toBe(true);
    expect(onDismiss).toHaveBeenCalledTimes(1);

    rerender({ open: false });
    expect(remove).toHaveBeenCalledTimes(1);
  });
});
