/**
 * Numbers the reads of one thing, so one that answers late writes nothing: call `next()` as a read starts, and the
 * function it returns says, when the answer is in, whether no newer read has started since.
 */
export function latestOnly(): { next(): () => boolean } {
  let latest = 0;
  return {
    next: () => {
      const token = ++latest;
      return () => token === latest;
    },
  };
}
