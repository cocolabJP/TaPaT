import { en } from './en'
import { ja } from './ja'
import type { Messages } from './types'

export type Locale = 'ja' | 'en'

export const locale: Locale = import.meta.env.TAPAT_LOCALE === 'en' ? 'en' : 'ja'

export const t: Messages = locale === 'en' ? en : ja
