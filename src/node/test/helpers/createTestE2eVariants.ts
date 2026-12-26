import {
  createTestVariants,
  type TestVariantsSetArgs,
} from '@flemist/test-variants'
import type { Obj } from 'src/common/types/common'
import {
  createTestE2e,
  type TestE2eArgs,
  type TestE2ePageFunc,
} from './createTestE2e'

/**
 * Like createTestVariants of test-variants, but each variant is a test of a page, which createTestE2e runs. A variant
 * has the arguments of TestE2eArgs and those of Args. When a variant fails, the variants beside it end too
 */
export function createTestE2eVariants<Args extends Obj = object>(
  testPageFunc: TestE2ePageFunc<Args>,
): TestVariantsSetArgs<TestE2eArgs & Args> {
  const testE2e = createTestE2e(testPageFunc)
  return createTestVariants<TestE2eArgs & Args>((args, { abortSignal }) =>
    testE2e(args, abortSignal),
  )
}
