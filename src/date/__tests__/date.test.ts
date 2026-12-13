import {DateUtils} from '../date';

describe('DateUtils.parseOnlyDate', () => {
  it('parses YYYY-MM-DD as the same local calendar day', () => {
    const date = DateUtils.parseOnlyDate('2000-06-15');
    expect(date.getFullYear()).toBe(2000);
    expect(date.getMonth()).toBe(5);
    expect(date.getDate()).toBe(15);
    expect(date.getHours()).toBe(0);
  });

  it('keeps the first of a month in its own month', () => {
    const date = DateUtils.parseOnlyDate('2000-07-01');
    expect(date.getMonth()).toBe(6);
    expect(date.getDate()).toBe(1);
  });

  it('round-trips through toUnits and toOnlyDateFormat', () => {
    const units = DateUtils.toUnits('2024-02-29');
    expect(units).toEqual({year: 2024, month: 1, date: 29});
    expect(DateUtils.toOnlyDateFormat(units)).toBe('2024-02-29');
  });

  it('passes Date objects and other strings through like new Date', () => {
    const now = new Date(2020, 0, 2, 3, 4, 5);
    expect(DateUtils.parseOnlyDate(now).getTime()).toBe(now.getTime());
    const iso = '2020-01-02T03:04:05Z';
    expect(DateUtils.parseOnlyDate(iso).getTime()).toBe(
      new Date(iso).getTime(),
    );
  });
});
