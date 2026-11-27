import type { Member } from '../db/db'

export const AVATAR_COLORS = [
  'bg-indigo-500/15 text-indigo-700 dark:text-indigo-300',
  'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
  'bg-orange-500/15 text-orange-700 dark:text-orange-300',
  'bg-pink-500/15 text-pink-700 dark:text-pink-300',
  'bg-sky-500/15 text-sky-700 dark:text-sky-300',
  'bg-amber-500/20 text-amber-700 dark:text-amber-300',
  'bg-violet-500/15 text-violet-700 dark:text-violet-300',
  'bg-teal-500/15 text-teal-700 dark:text-teal-300',
] as const

/** Solid swatches for the colour picker. */
export const AVATAR_SWATCHES = [
  'bg-indigo-500',
  'bg-emerald-500',
  'bg-orange-500',
  'bg-pink-500',
  'bg-sky-500',
  'bg-amber-500',
  'bg-violet-500',
  'bg-teal-500',
] as const

const wrap = (index: number, length: number) => ((index % length) + length) % length

export function avatarColor(index: number): string {
  return AVATAR_COLORS[wrap(index, AVATAR_COLORS.length)]
}

export function avatarSwatch(index: number): string {
  return AVATAR_SWATCHES[wrap(index, AVATAR_SWATCHES.length)]
}

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return '?'
  if (parts.length === 1) return parts[0].slice(0, 1).toUpperCase()
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
}

/** "You" for the phone's owner, their name for everyone else. */
export function displayName(member: Pick<Member, 'name' | 'isMe'> | undefined): string {
  if (!member) return 'Someone'
  return member.isMe ? 'You' : member.name
}

export function firstName(member: Pick<Member, 'name' | 'isMe'> | undefined): string {
  if (!member) return 'Someone'
  return member.isMe ? 'You' : member.name.trim().split(/\s+/)[0]
}

/** "Rahul paid you", "You paid Rahul", "Rahul paid Amit". */
export function paymentSentence(
  from: Pick<Member, 'name' | 'isMe'> | undefined,
  to: Pick<Member, 'name' | 'isMe'> | undefined,
): string {
  const toName = to?.isMe ? 'you' : firstName(to)
  return `${firstName(from)} paid ${toName}`
}
