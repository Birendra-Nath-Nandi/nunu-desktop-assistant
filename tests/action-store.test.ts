import { beforeEach, describe, expect, it } from 'vitest'
import type { ActionProposal } from '@shared/chat'
import { useActionStore } from '../src/renderer/src/stores/actionStore'

function proposal(actionId: string): ActionProposal {
  return {
    actionId,
    streamId: 'stream-1',
    tool: 'open_app',
    title: 'Open Notepad',
    details: 'Launch notepad.exe',
    risk: 'confirm',
  }
}

describe('useActionStore', () => {
  beforeEach(() => {
    useActionStore.setState({ proposal: null })
  })

  it('starts with no pending proposal', () => {
    expect(useActionStore.getState().proposal).toBeNull()
  })

  it('sets a proposal', () => {
    const next = proposal('action-1')
    useActionStore.getState().setProposal(next)
    expect(useActionStore.getState().proposal).toEqual(next)
  })

  it('clears with a matching action id', () => {
    useActionStore.getState().setProposal(proposal('action-1'))
    useActionStore.getState().clearProposal('action-1')
    expect(useActionStore.getState().proposal).toBeNull()
  })

  it('keeps the proposal when the action id differs', () => {
    const next = proposal('action-1')
    useActionStore.getState().setProposal(next)
    useActionStore.getState().clearProposal('action-2')
    expect(useActionStore.getState().proposal).toEqual(next)
  })

  it('clears with no action id', () => {
    useActionStore.getState().setProposal(proposal('action-1'))
    useActionStore.getState().clearProposal()
    expect(useActionStore.getState().proposal).toBeNull()
  })
})
