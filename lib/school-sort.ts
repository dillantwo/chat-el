// Orders school names by Hanyu Pinyin (拔萃 → 德望 → 皇仁 → 聖保羅 …), which
// works for Traditional characters too. Latin-only names sort after Chinese.
const pinyinCollator = new Intl.Collator("zh-u-co-pinyin", { numeric: true });

export function sortByPinyinName<T extends { name: string }>(items: T[]): T[] {
  return items.sort((a, b) => pinyinCollator.compare(a.name, b.name));
}
