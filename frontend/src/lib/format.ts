const COUNT = new Intl.NumberFormat("en-US");
const DATE = new Intl.DateTimeFormat("en-GB", { dateStyle: "long", timeZone: "UTC" });

export const formatCount = (value: number) => COUNT.format(value);

/** "2026-12-28" becomes "28 December 2026". */
export const formatDate = (isoDate: string) => DATE.format(new Date(isoDate));

export const plural = (count: number, one: string, many = `${one}s`) =>
  `${formatCount(count)} ${count === 1 ? one : many}`;
