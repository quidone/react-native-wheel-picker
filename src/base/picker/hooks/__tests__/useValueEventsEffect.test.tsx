import React from 'react';
import {Animated} from 'react-native';
import renderer, {act, type ReactTestRenderer} from 'react-test-renderer';
import useValueEventsEffect from '../useValueEventsEffect';

type Item = {value: number};
type HookParams = Parameters<typeof useValueEventsEffect<Item>>[0];
type HookHandlers = ReturnType<typeof useValueEventsEffect<Item>>;
type HookProps = HookParams & {
  onValueChanged: jest.Mock;
};

const ITEM_HEIGHT = 48;

const createData = (length: number): Item[] =>
  Array.from({length}, (_, value) => ({value}));

let latestHandlers: HookHandlers;

const HookHost = ({onValueChanged, ...params}: HookProps) => {
  latestHandlers = useValueEventsEffect(params, {
    onValueChanging: undefined,
    onValueChanged,
  });
  return null;
};

const renderHook = (overrides: Partial<HookProps> = {}) => {
  const offsetYAv = new Animated.Value(0);
  const onValueChanged = jest.fn();

  let props: HookProps = {
    valueIndex: 0,
    data: createData(31),
    itemHeight: ITEM_HEIGHT,
    offsetYAv,
    onValueChanged,
    ...overrides,
  };

  let root: ReactTestRenderer;

  act(() => {
    root = renderer.create(<HookHost {...props} />);
  });

  return {
    offsetYAv,
    onValueChanged,
    scrollTo(index: number) {
      act(() => {
        offsetYAv.setValue(index * ITEM_HEIGHT);
      });
    },
    update(nextProps: Partial<HookProps>) {
      props = {...props, ...nextProps};
      act(() => {
        root.update(<HookHost {...props} />);
      });
    },
  };
};

describe('useValueEventsEffect', () => {
  test('emits the item under the highlight on scroll end', () => {
    const hook = renderHook();

    hook.scrollTo(5);
    latestHandlers.onScrollEnd();

    expect(hook.onValueChanged).toHaveBeenCalledWith({
      index: 5,
      item: {value: 5},
    });
  });

  test('does not emit on scroll end when the data shrank under the active index', () => {
    const hook = renderHook();

    hook.scrollTo(30);
    hook.update({data: createData(28), valueIndex: 27});
    latestHandlers.onScrollEnd();

    expect(hook.onValueChanged).not.toHaveBeenCalled();
  });
});
