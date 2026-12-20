import { create } from 'zustand'
import type { ActionProposal } from '@shared/chat'

export interface ActionState {
  proposal: ActionProposal | null
  setProposal(proposal: ActionProposal): void
  clearProposal(actionId?: string): void
}

export const useActionStore = create<ActionState>()((set) => ({
  proposal: null,
  setProposal: (proposal) => set({ proposal }),
  clearProposal: (actionId) =>
    set((state) => {
      if (actionId !== undefined && state.proposal?.actionId !== actionId) return state
      return { proposal: null }
    }),
}))
