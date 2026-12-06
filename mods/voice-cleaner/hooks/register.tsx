import { atom, read, update } from 'claude-code'
import type { Register } from 'claude-code'

import type { Cleaned } from '../types'
import { clean, summaryOf } from './clean'

const cleanedAtom = atom({ plugin: 'voice-cleaner', key: 'cleaned' } as const, {} as Record<string, Cleaned>)
const expandedAtom = atom({ plugin: 'voice-cleaner', key: 'expanded' } as const, {} as Record<string, boolean>)
const lastAtom = atom({ plugin: 'voice-cleaner', key: 'last' } as const, null as (Cleaned & { key: string }) | null)

// How many cleaned prompts are remembered for their line under the message.
const KEEP = 40

export const register: Register = on => {
  on('prompt.submit', async ($, e, next) => {
    // Slash commands and prompts the person never typed pass as they are.
    if (e.command !== undefined || e.isMeta === true || e.text.trimStart().startsWith('/')) return next(e)

    const { text, counts } = clean(e.text)
    if (counts.fillers + counts.repeats + counts.fixes === 0 || text === '') {
      await update($, lastAtom, () => null)
      return next(e)
    }

    const record: Cleaned = { original: e.text, summary: summaryOf(counts) }
    await update($, cleanedAtom, all => {
      const kept = Object.entries(all).slice(-(KEEP * 2 - 2))
      return { ...Object.fromEntries(kept), [text]: record, [e.text.trim()]: record }
    })
    await update($, lastAtom, () => ({ ...record, key: text }))

    return next({ ...e, text })
  })

  // The desktop and mobile apps draw the person's messages themselves, so there the
  // note sits above the prompt, for the latest prompt only.
  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    if (e.surface === 'terminal' || e.props.hasSurvey) return next(e)
    const last = await read($, lastAtom)
    if (last === null) return next(e)

    const { Box, Button, Text } = $.ui.resolve(e)
    const isOpen = (await read($, expandedAtom))[last.key] === true

    return (
      <Box flexDirection="column" paddingX={1}>
        <Box flexDirection="row" columnGap={1} alignItems="center">
          <Text dimColor>{`✎ ${last.summary}`}</Text>
          <Button
            key="original"
            label={isOpen ? 'hide original' : 'show original'}
            plain
            dimColor
            onPress={() => update($, expandedAtom, all => ({ ...all, [last.key]: !isOpen }))}
          />
          <Button key="dismiss" label="×" role="dismiss" plain dimColor onPress={() => update($, lastAtom, () => null)} />
        </Box>
        {isOpen ? <Text dimColor>{last.original}</Text> : null}
      </Box>
    )
  })

  // The terminal draws the transcript's rows from hooks, so there the note goes
  // under the message itself.
  on('ui.render', { component: 'UserMessage' }, async ($, e, next) => {
    if (e.surface !== 'terminal') return next(e)
    const key = e.props.text.trim()
    const record = (await read($, cleanedAtom))[key]
    if (record === undefined) return next(e)

    const { Box, Button, Text } = $.ui.resolve(e)
    const isOpen = (await read($, expandedAtom))[key] === true

    return (
      <Box flexDirection="column">
        {await next(e)}
        <Box flexDirection="row" columnGap={1} alignItems="center">
          <Text dimColor>{`✎ ${record.summary}`}</Text>
          <Button
            key="original"
            label={isOpen ? 'hide original' : 'show original'}
            plain
            dimColor
            onPress={() => update($, expandedAtom, all => ({ ...all, [key]: !isOpen }))}
          />
        </Box>
        {isOpen ? <Text dimColor>{record.original}</Text> : null}
      </Box>
    )
  })
}
