import clsx from 'classnames';

/**
 * 合并 CSS 类名
 * @example cn('btn', 'btn-primary') => 'btn btn-primary'
 */
export function cn(...inputs: Array<string | number | bigint | undefined | null | false>) {
  return clsx(inputs);
}
