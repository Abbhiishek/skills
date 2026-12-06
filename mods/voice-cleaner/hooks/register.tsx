import { atom, read, update } from 'claude-code'
import type { Register } from 'claude-code'

import type { Cleaned } from '../types'
import { clean, summaryOf } from './clean'

const cleanedAtom = atom({ plugin: 'voice-cleaner', key: 'cleaned' } as const, {} as Record<string, Cleaned>)
const expandedAtom = atom({ plugin: 'voice-cleaner', key: 'expanded' } as const, {} as Record<string, boolean>)

// How many cleaned prompts are remembered for their line under the message.
const KEEP = 40

export const register: Register = on => {
  on('prompt.submit', async ($, e, next) => {
    // Slash commands and prompts the person never typed pass as they are.
    if (e.command !== undefined || e.isMeta === true || e.text.trimStart().startsWith('/')) return next(e)

    const { text, counts } = clean(e.text)
    if (counts.fillers + counts.repeats + counts.fixes === 0 || text === '') return next(e)

    const record: Cleaned = { original: e.text, summary: summaryOf(counts) }
    await update($, cleanedAtom, all => {
      const kept = Object.entries(all).slice(-(KEEP * 2 - 2))
      return { ...Object.fromEntries(kept), [text]: record, [e.text.trim()]: record }
    })

    return next({ ...e, text })
  })

  on('ui.render', { component: 'UserMessage' }, async ($, e, next) => {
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
