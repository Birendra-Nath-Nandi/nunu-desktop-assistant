import clsx from 'clsx'
import {
  Bell,
  BrainCircuit,
  ListTodo,
  MessageSquare,
  Settings,
  StickyNote,
  Trophy,
  type LucideIcon,
} from 'lucide-react'
import type { JSX } from 'react'
import type { CoreState } from '@shared/theme'
import { VIEWS, type ViewId } from '@shared/view'
import { useUiStore } from '../stores/uiStore'
import { CoreOrb } from './CoreOrb'

const VIEW_ICONS: Record<ViewId, LucideIcon> = {
  chat: MessageSquare,
  notes: StickyNote,
  todos: ListTodo,
  reminders: Bell,
  memory: BrainCircuit,
  vault: Trophy,
  settings: Settings,
}

export interface NavRailProps {
  coreState: CoreState
}

export function NavRail({ coreState }: NavRailProps): JSX.Element {
  const activeView = useUiStore((state) => state.activeView)
  const setActiveView = useUiStore((state) => state.setActiveView)
  const primaryViews = VIEWS.filter((view) => view.id !== 'settings')
  const settingsView = VIEWS.find((view) => view.id === 'settings')

  function renderNavButton(view: (typeof VIEWS)[number]): JSX.Element {
    const Icon = VIEW_ICONS[view.id]
    const active = activeView === view.id
    return (
      <button
        key={view.id}
        type="button"
        className={clsx('nav-rail__button', active && 'nav-rail__button--active')}
        aria-label={view.label}
        title={view.label}
        aria-current={active ? 'page' : undefined}
        onClick={() => setActiveView(view.id)}
      >
        <Icon size={20} aria-hidden="true" />
      </button>
    )
  }

  return (
    <nav className="nav-rail" aria-label="Views">
      <div className="nav-rail__orb" title="NUNU core (click responsibly)">
        <CoreOrb state={coreState} size="sm" />
      </div>
      <div className="nav-rail__group">{primaryViews.map(renderNavButton)}</div>
      <div className="nav-rail__spacer" />
      {settingsView ? <div className="nav-rail__group">{renderNavButton(settingsView)}</div> : null}
    </nav>
  )
}
