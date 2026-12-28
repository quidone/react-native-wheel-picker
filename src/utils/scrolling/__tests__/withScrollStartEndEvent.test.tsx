import React, {forwardRef} from 'react';
import renderer, {act, type ReactTestRenderer} from 'react-test-renderer';
import {Animated} from 'react-native';
import withScrollStartEndEvent from '../withScrollStartEndEvent';

type CapturedProps = Record<string, any>;

let latestProps: CapturedProps | null = null;

const MockScrollComponent = forwardRef<any, CapturedProps>((props, _ref) => {
  latestProps = props;
  return null;
});

const WrappedScrollComponent = withScrollStartEndEvent(MockScrollComponent);

const flushTimers = (time?: number) => {
  act(() => {
    if (time == null) {
      jest.runOnlyPendingTimers();
      return;
    }

    jest.advanceTimersByTime(time);
  });
};

describe('withScrollStartEndEvent', () => {
  let root: ReactTestRenderer;
  let scrollOffset: Animated.Value;
  let onScrollStart: jest.Mock;
  let onScrollEnd: jest.Mock;

  beforeEach(() => {
    jest.useFakeTimers();
    latestProps = null;
    scrollOffset = new Animated.Value(0);
    onScrollStart = jest.fn();
    onScrollEnd = jest.fn();

    act(() => {
      root = renderer.create(
        <WrappedScrollComponent
          scrollOffset={scrollOffset}
          onScrollStart={onScrollStart}
          onScrollEnd={onScrollEnd}
        />,
      );
    });
  });

  afterEach(() => {
    flushTimers();
    act(() => {
      root.unmount();
    });
    jest.useRealTimers();
  });

  test('fires scroll end after the last implicit offset update', () => {
    act(() => {
      scrollOffset.setValue(10);
      scrollOffset.setValue(20);
      scrollOffset.setValue(30);
    });

    expect(onScrollStart).toHaveBeenCalledTimes(1);
    expect(onScrollEnd).not.toHaveBeenCalled();

    flushTimers(99);
    expect(onScrollEnd).not.toHaveBeenCalled();

    flushTimers(1);
    expect(onScrollEnd).toHaveBeenCalledTimes(1);
  });

  test('does not emit scroll end from offset updates while native scrolling is active', () => {
    act(() => {
      latestProps?.onScrollBeginDrag?.({nativeEvent: {}} as any);
      scrollOffset.setValue(10);
      scrollOffset.setValue(20);
    });

    flushTimers(200);
    expect(onScrollStart).toHaveBeenCalledTimes(1);
    expect(onScrollEnd).not.toHaveBeenCalled();

    act(() => {
      latestProps?.onMomentumScrollEnd?.({nativeEvent: {}} as any);
    });

    flushTimers(99);
    expect(onScrollEnd).not.toHaveBeenCalled();

    flushTimers(1);
    expect(onScrollEnd).toHaveBeenCalledTimes(1);
  });

  test.each([
    ['a drag', ['onScrollBeginDrag', 'onScrollEndDrag']],
    [
      'momentum',
      [
        'onScrollBeginDrag',
        'onScrollEndDrag',
        'onMomentumScrollBegin',
        'onMomentumScrollEnd',
      ],
    ],
  ])(
    'fires scroll end when the offset still changes after the end of %s',
    (_, nativeEvents) => {
      act(() => {
        nativeEvents.forEach((name) => {
          latestProps?.[name]?.({nativeEvent: {}} as any);
        });
      });

      flushTimers(50);
      act(() => {
        scrollOffset.setValue(20);
      });

      flushTimers(99);
      expect(onScrollEnd).not.toHaveBeenCalled();

      flushTimers(1);
      expect(onScrollStart).toHaveBeenCalledTimes(1);
      expect(onScrollEnd).toHaveBeenCalledTimes(1);
    },
  );

  test.each([
    ['onScrollBeginDrag', 'onScrollEndDrag'],
    ['onMomentumScrollBegin', 'onMomentumScrollEnd'],
  ])(
    'waits for the next native scroll end when %s follows a native scroll end',
    (nativeStartEvent, nativeEndEvent) => {
      act(() => {
        latestProps?.onScrollBeginDrag?.({nativeEvent: {}} as any);
        latestProps?.onScrollEndDrag?.({nativeEvent: {}} as any);
      });

      flushTimers(50);
      act(() => {
        latestProps?.[nativeStartEvent]?.({nativeEvent: {}} as any);
      });

      flushTimers(200);
      expect(onScrollEnd).not.toHaveBeenCalled();

      act(() => {
        scrollOffset.setValue(10);
      });

      flushTimers(200);
      expect(onScrollEnd).not.toHaveBeenCalled();

      act(() => {
        latestProps?.[nativeEndEvent]?.({nativeEvent: {}} as any);
      });

      flushTimers(100);
      expect(onScrollStart).toHaveBeenCalledTimes(1);
      expect(onScrollEnd).toHaveBeenCalledTimes(1);
    },
  );

  test('does not end a drag when the momentum it interrupted ends late', () => {
    act(() => {
      latestProps?.onMomentumScrollBegin?.({nativeEvent: {}} as any);
      latestProps?.onScrollBeginDrag?.({nativeEvent: {}} as any);
      latestProps?.onMomentumScrollEnd?.({nativeEvent: {}} as any);
      scrollOffset.setValue(10);
    });

    flushTimers(200);
    expect(onScrollEnd).not.toHaveBeenCalled();

    act(() => {
      latestProps?.onScrollEndDrag?.({nativeEvent: {}} as any);
    });

    flushTimers(100);
    expect(onScrollStart).toHaveBeenCalledTimes(1);
    expect(onScrollEnd).toHaveBeenCalledTimes(1);
  });

  test('does not end a drag when a programmatic scroll runs during it', () => {
    act(() => {
      latestProps?.onScrollBeginDrag?.({nativeEvent: {}} as any);
      latestProps?.onMomentumScrollEnd?.({nativeEvent: {}} as any);
    });
    flushTimers(100);
    onScrollEnd.mockClear();

    act(() => {
      latestProps?.onMomentumScrollBegin?.({nativeEvent: {}} as any);
      latestProps?.onMomentumScrollEnd?.({nativeEvent: {}} as any);
      scrollOffset.setValue(10);
    });

    flushTimers(200);
    expect(onScrollEnd).not.toHaveBeenCalled();
  });

  test('fires scroll end for the next scroll after a drag without onScrollEndDrag', () => {
    act(() => {
      latestProps?.onScrollBeginDrag?.({nativeEvent: {}} as any);
      latestProps?.onMomentumScrollEnd?.({nativeEvent: {}} as any);
    });
    flushTimers(100);
    expect(onScrollEnd).toHaveBeenCalledTimes(1);

    act(() => {
      scrollOffset.setValue(10);
      latestProps?.onMomentumScrollEnd?.({nativeEvent: {}} as any);
      scrollOffset.setValue(20);
    });
    flushTimers(100);
    expect(onScrollStart).toHaveBeenCalledTimes(2);
    expect(onScrollEnd).toHaveBeenCalledTimes(2);
  });

  test('cancels pending debounced scroll end on unmount after native scroll end', () => {
    act(() => {
      latestProps?.onScrollBeginDrag?.({nativeEvent: {}} as any);
      latestProps?.onMomentumScrollEnd?.({nativeEvent: {}} as any);
    });

    flushTimers(50);
    act(() => {
      root.unmount();
    });

    flushTimers(200);
    expect(onScrollEnd).not.toHaveBeenCalled();
  });

  test('cancels pending debounced scroll end on unmount after implicit offset update', () => {
    act(() => {
      scrollOffset.setValue(10);
    });

    expect(onScrollStart).toHaveBeenCalledTimes(1);

    act(() => {
      root.unmount();
    });

    flushTimers(200);
    expect(onScrollEnd).not.toHaveBeenCalled();
  });

  test('preserves pending debounced scroll end when scrollOffset changes', () => {
    act(() => {
      latestProps?.onScrollBeginDrag?.({nativeEvent: {}} as any);
      latestProps?.onMomentumScrollEnd?.({nativeEvent: {}} as any);
    });

    flushTimers(50);

    const nextScrollOffset = new Animated.Value(0);
    act(() => {
      root.update(
        <WrappedScrollComponent
          scrollOffset={nextScrollOffset}
          onScrollStart={onScrollStart}
          onScrollEnd={onScrollEnd}
        />,
      );
    });

    flushTimers(50);
    expect(onScrollEnd).toHaveBeenCalledTimes(1);
  });
});
