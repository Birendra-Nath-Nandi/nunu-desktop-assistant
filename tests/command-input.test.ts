import { describe, expect, it } from 'vitest'
import { parseCommandInput } from '../src/shared/command-input'

describe('parseCommandInput', () => {
  it('returns null for empty, plain text, slash-only, and spaced slash input', () => {
    expect(parseCommandInput('')).toBeNull()
    expect(parseCommandInput('   ')).toBeNull()
    expect(parseCommandInput('hello')).toBeNull()
    expect(parseCommandInput('/')).toBeNull()
    expect(parseCommandInput('/ note')).toBeNull()
    expect(parseCommandInput('  /   note')).toBeNull()
    expect(parseCommandInput('//note')).toBeNull()
  })

  it('parses no-argument commands', () => {
    expect(parseCommandInput('/help')).toEqual({ name: '/help', raw: '/help', args: '' })
    expect(parseCommandInput('  /status  ')).toEqual({
      name: '/status',
      raw: '/status',
      args: '',
    })
  })

  it('trims the raw input and arguments', () => {
    expect(parseCommandInput('  /note   hello world   ')).toEqual({
      name: '/note',
      raw: '/note   hello world',
      args: 'hello world',
    })
    expect(parseCommandInput('/note    hello   world')).toEqual({
      name: '/note',
      raw: '/note    hello   world',
      args: 'hello   world',
    })
  })

  it('preserves command name case and internal argument whitespace', () => {
    expect(parseCommandInput('/NoTe  a  b')).toEqual({
      name: '/NoTe',
      raw: '/NoTe  a  b',
      args: 'a  b',
    })
  })

  it('treats a token containing slashes after the leading slash as the command name', () => {
    expect(parseCommandInput('/foo/bar baz')).toEqual({
      name: '/foo/bar',
      raw: '/foo/bar baz',
      args: 'baz',
    })
  })
})
