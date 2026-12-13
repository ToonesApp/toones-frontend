import { useEffect } from 'react'
import { LookAvatar } from '../../characters/LookAvatar'
import { DEFAULT_LOOK } from '../../characters/avatar'
import type { ApiChallenge } from '../../lib/api'
import { useGo } from '../../lib/pageNav'
import { ClayButton, PaperChip } from '../../ui'
import { ago } from '../home/format'
import { useChallenges } from './challenges'
import { findGame } from './games'

function line(c: ApiChallenge) {
  const who = c.other?.displayName ?? 'Someone'
  const game = findGame(c.game)?.title ?? 'a game'

  if (c.direction === 'received') {
    if (c.status === 'open') return `${who} challenged you in ${game}. Beat ${c.fromScore}.`
    const mine = c.toScore ?? 0
    return mine > c.fromScore ? `You beat ${who} in ${game}, ${mine} to ${c.fromScore}.` : mine === c.fromScore ? `You tied ${who} in ${game}, ${mine} each.` : `${who} won in ${game}, ${c.fromScore} to ${mine}.`
  }

  if (c.status === 'open') return `Waiting for ${who} to take your ${game} challenge.`
  const theirs = c.toScore ?? 0
  return theirs > c.fromScore ? `${who} beat your ${game} score, ${theirs} to ${c.fromScore}.` : theirs === c.fromScore ? `${who} tied your ${game} score, ${theirs} each.` : `You won against ${who} in ${game}, ${c.fromScore} to ${theirs}.`
}

/** Game challenges in the Inbox: ones from friends to play, and how your own turned out. */
export function ChallengeRows() {
  const list = useChallenges((s) => s.list)
  const go = useGo()

  useEffect(() => {
    void useChallenges.getState().load()
  }, [])

  return list.filter((c) => c.direction === 'received').slice(0, 10).map((c) => {
    const todo = c.direction === 'received' && c.status === 'open'
    return (
      <PaperChip key={c.id} radius="well" className={todo ? 'msg is-unread' : 'msg'}>
        <LookAvatar look={c.other?.look ?? DEFAULT_LOOK} size={52} />
        <span className="msg__body">
          <span className="msg__text">{line(c)}</span>
          <span className="msg__time">{ago(new Date(c.createdAt).getTime())}</span>
        </span>
        {todo && (
          <ClayButton onClick={() => go(`/games/${c.game}?challenge=${c.id}`)}>Play</ClayButton>
        )}
      </PaperChip>
    )
  })
}
