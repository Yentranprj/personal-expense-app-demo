import { GraduationCap, Repeat, FilmSlate, UsersThree, Sparkle, House, DotsThree, Tag, type Icon } from '@phosphor-icons/react'

const ICONS: Record<string, Icon> = {
  Education: GraduationCap,
  Subscription: Repeat,
  Entertainment: FilmSlate,
  Social: UsersThree,
  'Beauty & care': Sparkle,
  Home: House,
  Miscellaneous: DotsThree,
  Others: DotsThree,
}

export function getCategoryIcon(name: string): Icon {
  return Object.hasOwn(ICONS, name) ? ICONS[name] : Tag
}
